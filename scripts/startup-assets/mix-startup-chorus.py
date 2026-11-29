"""
将 5 位美少女干声对拍混音为合唱团级迎宾语音（startup-chorus.mp3），并整理各角色接力尾句（relay/<role>.mp3）。

处理管线：
  1. 使用 ffmpeg silenceremove (-40 dB) 去除所有 take 的首尾静音并测算时长；
  2. 每个角色选出最接近全体中位数的齐声 take；
  3. 用 ffmpeg atempo 将 5 条齐声时间拉伸至中位基准时长并重采样到 48 kHz；
  4. 对短时音量包络做互相关对齐起音（±80 ms），再叠加自然微差偏移 [0, +8, -6, +12, -10] ms；
  5. 120 Hz 高通 + 增益平衡 + 弧形恒功率声像 (C, L25, R25, L55, R55) + 柔和空间混响 (RT60=0.9s, wet 18%)；
  6. 使用 ffmpeg loudnorm (I=-16, TP=-1.5) 输出 48 kHz 立体声 startup-chorus.mp3 及各角色单声道接力尾句。
"""

from pathlib import Path
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
BASE_DIR = Path("tmp/startup-assets")
VOICES_DIR = BASE_DIR / "voices"
WORK_DIR = BASE_DIR / "mix-work"
RELAY_OUT_DIR = BASE_DIR / "relay"

ROLES = ["neon", "hydrogen", "carbon", "claude", "gpt"]
# 弧形五人声像位置（顺序：neon, hydrogen, carbon, claude, gpt）
PANS = {
    "neon": 0.0,
    "hydrogen": -0.25,
    "carbon": 0.25,
    "claude": -0.55,
    "gpt": 0.55,
}
GAINS_DB = {
    "neon": 0.0,
    "hydrogen": -2.0,
    "carbon": 0.0,
    "claude": -1.0,
    "gpt": -1.0,
}
NATURAL_OFFSETS_MS = {
    "neon": 0.0,
    "hydrogen": 8.0,
    "carbon": -6.0,
    "claude": 12.0,
    "gpt": -10.0,
}


def db_to_lin(db: float) -> float:
    """将分贝转换为线性增益。"""
    return float(10.0 ** (db / 20.0))


def equal_power_pan(pan: float) -> tuple[float, float]:
    """恒功率立体声声像分配。"""
    angle = (np.clip(pan, -1.0, 1.0) + 1.0) * (np.pi / 4.0)
    return float(np.cos(angle)), float(np.sin(angle))


def run_cmd(cmd: list[str]) -> str:
    """执行外部命令行工具并在失败时抛出详细异常。"""
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"命令执行失败 ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr}")
    return proc.stdout.strip()


def probe_duration(media_path: Path) -> float:
    """使用 ffprobe 获取音频精确时长（秒）。"""
    out = run_cmd([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ])
    return float(out)


def trim_silence(src_wav: Path, dst_wav: Path) -> float:
    """使用 ffmpeg silenceremove (-40 dB) 切除首尾静音，并返回有效时长。"""
    dst_wav.parent.mkdir(parents=True, exist_ok=True)
    # 先转成 48k 单声道再首尾静音切除（reverse 法切尾部最干净）
    af = (
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-40dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-40dB,"
        "areverse"
    )
    run_cmd([
        "ffmpeg", "-y", "-i", str(src_wav),
        "-af", af,
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
        str(dst_wav),
    ])
    return probe_duration(dst_wav)


def build_atempo_filter(ratio: float) -> str:
    """构造满足 ffmpeg [0.5, 2.0] 限制的链式 atempo 滤镜。"""
    factors = []
    r = ratio
    while r > 2.0:
        factors.append("atempo=2.0")
        r /= 2.0
    while r < 0.5:
        factors.append("atempo=0.5")
        r *= 2.0
    factors.append(f"atempo={r:.6f}")
    return ",".join(factors)


def stretch_to_duration(src_wav: Path, dst_wav: Path, src_dur: float, target_dur: float) -> None:
    """保持音高将干声时间拉伸到基准时长并重采样到 48 kHz。"""
    ratio = max(0.25, min(4.0, src_dur / max(0.1, target_dur)))
    af = build_atempo_filter(ratio)
    run_cmd([
        "ffmpeg", "-y", "-i", str(src_wav),
        "-af", af,
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
        str(dst_wav),
    ])


def load_mono_float(wav_path: Path) -> np.ndarray:
    """读取单声道 WAV 为 [-1, 1] 浮点数组。"""
    sr, data = wavfile.read(wav_path)
    if sr != SR:
        raise ValueError(f"采样率异常: {wav_path} ({sr} != {SR})")
    if data.ndim > 1:
        data = data[:, 0]
    if data.dtype == np.int16:
        return data.astype(np.float64) / 32768.0
    if data.dtype == np.int32:
        return data.astype(np.float64) / 2147483648.0
    return data.astype(np.float64)


def compute_envelope(sig: np.ndarray, hop_ms: float = 4.0) -> tuple[np.ndarray, int]:
    """提取平滑 RMS 音量包络用于互相关起音对齐。"""
    hop = max(1, int(SR * hop_ms / 1000.0))
    n_frames = max(1, len(sig) // hop)
    trimmed = sig[: n_frames * hop].reshape(n_frames, hop)
    env = np.sqrt(np.mean(trimmed ** 2, axis=1) + 1e-10)
    # 轻量移动平均平滑
    kernel = np.ones(5) / 5.0
    env = np.convolve(env, kernel, mode="same")
    return env, hop


def find_onset_shift_samples(ref_sig: np.ndarray, target_sig: np.ndarray, max_shift_ms: float = 80.0) -> int:
    """对两段信号的音量包络做互相关，返回使 target 对齐到 ref 所需的样本平移量（正值表示延后）。"""
    ref_env, hop = compute_envelope(ref_sig)
    tgt_env, _ = compute_envelope(target_sig)
    max_lag = int(max_shift_ms / 4.0)  # hop=4ms

    best_lag = 0
    best_score = -1.0
    for lag in range(-max_lag, max_lag + 1):
        if lag >= 0:
            r = ref_env[lag:]
            t = tgt_env[: len(r)]
        else:
            t = tgt_env[-lag:]
            r = ref_env[: len(t)]
        m = min(len(r), len(t))
        if m < 8:
            continue
        score = float(np.dot(r[:m], t[:m]))
        if score > best_score:
            best_score = score
            best_lag = lag
    return best_lag * hop


def apply_reverb(dry: np.ndarray, rt60: float = 0.9, wet_mix: float = 0.18) -> np.ndarray:
    """使用合成立体声脉冲响应叠加轻柔合唱空间混响。"""
    rng = np.random.default_rng(20261130)
    ir_len = int(rt60 * SR)
    t_ir = np.arange(ir_len, dtype=np.float64) / SR
    decay = np.exp(-6.907755 * t_ir / rt60)
    pre = int(0.014 * SR)

    ir = np.zeros((ir_len, 2), dtype=np.float64)
    ir[pre:, 0] = rng.standard_normal(ir_len - pre) * decay[pre:]
    ir[pre:, 1] = rng.standard_normal(ir_len - pre) * decay[pre:]
    sos_lp = butter(2, 5800.0, btype="lowpass", fs=SR, output="sos")
    ir[:, 0] = sosfilt(sos_lp, ir[:, 0])
    ir[:, 1] = sosfilt(sos_lp, ir[:, 1])
    ir /= np.sqrt(np.sum(ir[:, 0] ** 2) + 1e-12)

    total_len = len(dry) + int(0.35 * SR)
    padded = np.zeros((total_len, 2), dtype=np.float64)
    padded[: len(dry)] = dry

    wet_l = fftconvolve(padded[:, 0], ir[:, 0], mode="full")[:total_len]
    wet_r = fftconvolve(padded[:, 1], ir[:, 1], mode="full")[:total_len]
    out = (1.0 - wet_mix) * padded + wet_mix * np.column_stack([wet_l, wet_r])

    fade_len = int(0.06 * SR)
    out[-fade_len:] *= np.linspace(1.0, 0.0, fade_len)[:, None]
    peak = float(np.max(np.abs(out)))
    if peak > 1e-8:
        out *= db_to_lin(-1.0) / peak
    return out


def mix_chorus() -> Path:
    """选片、对拍、声像混音并导出 48 kHz 立体声 startup-chorus.mp3。"""
    trimmed_takes: dict[str, list[tuple[Path, float]]] = {}
    all_durations = []

    for role in ROLES:
        role_takes = []
        for idx in range(1, 4):
            raw = VOICES_DIR / f"{role}-chorus-{idx}.wav"
            if not raw.exists():
                raise FileNotFoundError(f"缺少齐声干声文件: {raw}")
            trimmed = WORK_DIR / f"{role}-chorus-{idx}-trim.wav"
            dur = trim_silence(raw, trimmed)
            role_takes.append((trimmed, dur))
            all_durations.append(dur)
        trimmed_takes[role] = role_takes

    median_dur = float(np.median(all_durations))
    print(f"全体齐声 take 时长中位数基准: {median_dur:.3f}s")

    chosen: dict[str, Path] = {}
    for role in ROLES:
        best_path, best_dur = min(trimmed_takes[role], key=lambda item: abs(item[1] - median_dur))
        stretched = WORK_DIR / f"{role}-chorus-sync.wav"
        stretch_to_duration(best_path, stretched, best_dur, median_dur)
        chosen[role] = stretched
        print(f"  [{role}] 选用 {best_path.name} ({best_dur:.3f}s -> {median_dur:.3f}s)")

    tracks = {role: load_mono_float(chosen[role]) for role in ROLES}
    ref_sig = tracks["neon"]

    # 120 Hz 高通滤波器
    sos_hp = butter(2, 120.0, btype="highpass", fs=SR, output="sos")

    base_len = max(len(sig) for sig in tracks.values())
    pad_margin = int(0.12 * SR)  # 前后各留 120ms 缓冲用于对齐偏移
    canvas = np.zeros((base_len + 2 * pad_margin, 2), dtype=np.float64)

    for role in ROLES:
        sig = sosfilt(sos_hp, tracks[role])
        # 各自归一化 RMS 避免单人声量过小或爆音后再叠加角色增益
        rms = float(np.sqrt(np.mean(sig ** 2) + 1e-12))
        sig = (sig / rms) * 0.14 * db_to_lin(GAINS_DB[role])

        shift = 0 if role == "neon" else find_onset_shift_samples(ref_sig, tracks[role], max_shift_ms=80.0)
        natural = int(NATURAL_OFFSETS_MS[role] * SR / 1000.0)
        start_idx = max(0, pad_margin + shift + natural)
        end_idx = min(len(canvas), start_idx + len(sig))
        seg_len = end_idx - start_idx

        gl, gr = equal_power_pan(PANS[role])
        canvas[start_idx:end_idx, 0] += sig[:seg_len] * gl
        canvas[start_idx:end_idx, 1] += sig[:seg_len] * gr

    # 裁剪前后多余静音区并施加柔和混响
    wet = apply_reverb(canvas[pad_margin // 2 :], rt60=0.9, wet_mix=0.18)
    raw_mix_wav = WORK_DIR / "startup-chorus-raw.wav"
    pcm16 = np.clip(np.round(wet * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(raw_mix_wav, SR, pcm16)

    out_mp3 = BASE_DIR / "startup-chorus.mp3"
    run_cmd([
        "ffmpeg", "-y", "-i", str(raw_mix_wav),
        "-af", "loudnorm=I=-16:TP=-1.5",
        "-ar", str(SR), "-ac", "2", "-b:a", "192k",
        str(out_mp3),
    ])
    return out_mp3


def process_relays() -> list[tuple[str, Path, float]]:
    """为 5 位角色各自挑选完整、时长适中的接力尾句并输出单声道 128k MP3。"""
    RELAY_OUT_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    for role in ROLES:
        takes = []
        for idx in range(1, 3):
            raw = VOICES_DIR / f"{role}-relay-{idx}.wav"
            if not raw.exists():
                raise FileNotFoundError(f"缺少接力干声文件: {raw}")
            trimmed = WORK_DIR / f"{role}-relay-{idx}-trim.wav"
            dur = trim_silence(raw, trimmed)
            takes.append((trimmed, dur))

        # 过滤掉异常截断（<0.4s），并在正常候选里优先取不过长也不过短者
        valid = [t for t in takes if t[1] >= 0.45] or takes
        best_path, _ = sorted(valid, key=lambda item: item[1])[len(valid) // 2]

        out_mp3 = RELAY_OUT_DIR / f"{role}.mp3"
        run_cmd([
            "ffmpeg", "-y", "-i", str(best_path),
            "-af", "loudnorm=I=-16:TP=-1.5",
            "-ar", str(SR), "-ac", "1", "-b:a", "128k",
            str(out_mp3),
        ])
        dur = probe_duration(out_mp3)
        results.append((role, out_mp3, dur))
    return results


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    chorus_mp3 = mix_chorus()
    chorus_dur = probe_duration(chorus_mp3)
    relays = process_relays()

    print("\n=== 混音与转码时长汇总 ===")
    print(f"  合唱团齐声: {chorus_mp3} -> {chorus_dur:.3f}s (立体声 192k)")
    for role, path_obj, dur in relays:
        print(f"  接力尾句 [{role}]: {path_obj} -> {dur:.3f}s (单声道 128k)")


if __name__ == "__main__":
    main()
