"""
从现有 5 位角色 Qwen3-TTS 配音中筛选干净对白并拼接 50–90 秒克隆参考音频（clone-refs/<role>.mp3），
同时在 startup-welcome 时长小于 8 秒时生成 <role>-prompt.mp3 供 MiniMax voice_clone 提示增强。
"""

import os
from pathlib import Path
import subprocess
import numpy as np
from scipy.io import wavfile

SR = 44100
GAP_SEC = 0.35
MIN_TOTAL_SEC = 50.0
MAX_TOTAL_SEC = 90.0

ROLES = ["neon", "hydrogen", "carbon", "claude", "gpt"]
EXCLUDE_SUBSTRS = (
    "chorus",
    "egg-",
    "spinosaurus",
    "mambo",
    "maodie",
    "claw",
    "liquid",
    "chubby",
    "dried",
    "crystal",
)

OUT_DIR = Path("tmp/startup-assets/clone-refs")
WORK_DIR = OUT_DIR / "_work"


def run_cmd(cmd: list[str]) -> str:
    """运行子进程命令并在失败时抛出详细报错。"""
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"命令失败 ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr}")
    return proc.stdout.strip()


def probe_duration(media_path: Path) -> float:
    """获取音频文件时长（秒）。"""
    out = run_cmd([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ])
    return float(out)


def collect_role_sources(role: str) -> list[Path]:
    """按优先级收集某位角色的候选配音文件路径（startup-welcome 置顶，排除彩蛋/合唱）。"""
    if role == "neon":
        welcome = Path("assets/audio/startup-welcome.mp3")
        voice_dir = Path("assets/audio/voices/neon")
    else:
        base_pack = Path(os.environ.get("USERPROFILE", str(Path.home()))) / ".gemineko-hive" / "voice-packs" / "v0.9" / role
        welcome = base_pack / "startup-welcome.mp3"
        voice_dir = base_pack

    if not voice_dir.exists():
        raise FileNotFoundError(f"找不到角色 {role} 的配音目录: {voice_dir}")

    candidates: list[Path] = []
    if welcome.exists():
        candidates.append(welcome)

    rest = []
    for p in sorted(voice_dir.glob("*.mp3"), key=lambda x: x.name.lower()):
        name_low = p.name.lower()
        if p.resolve() == welcome.resolve():
            continue
        if any(bad in name_low for bad in EXCLUDE_SUBSTRS):
            continue
        rest.append(p)
    candidates.extend(rest)
    return candidates


def trim_to_wav(src_mp3: Path, dst_wav: Path) -> np.ndarray:
    """将输入音频转为 44.1kHz 单声道 WAV 并切除首尾静音，返回 int16 样本数组。"""
    dst_wav.parent.mkdir(parents=True, exist_ok=True)
    af = (
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-40dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-40dB,"
        "areverse"
    )
    run_cmd([
        "ffmpeg", "-y", "-i", str(src_mp3),
        "-af", af,
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
        str(dst_wav),
    ])
    sr, data = wavfile.read(dst_wav)
    if sr != SR:
        raise ValueError(f"采样率不匹配: {dst_wav} ({sr} != {SR})")
    if data.ndim > 1:
        data = data[:, 0]
    return data.astype(np.int16)


def build_role_ref(role: str) -> None:
    """拼接单角色克隆参考音频（50–90s）并按需生成 <8s prompt 音频。"""
    sources = collect_role_sources(role)
    role_work = WORK_DIR / role
    role_work.mkdir(parents=True, exist_ok=True)

    gap_samples = np.zeros(int(round(GAP_SEC * SR)), dtype=np.int16)
    chunks: list[np.ndarray] = []
    total_samples = 0
    max_samples = int(round(MAX_TOTAL_SEC * SR))
    min_samples = int(round(MIN_TOTAL_SEC * SR))
    used_count = 0
    has_prompt = False

    for idx, src in enumerate(sources):
        trimmed_wav = role_work / f"seg_{idx:03d}_{src.stem}.wav"
        samples = trim_to_wav(src, trimmed_wav)
        seg_sec = len(samples) / float(SR)

        if idx == 0 and src.name.lower() == "startup-welcome.mp3" and 0.3 < seg_sec < 8.0:
            prompt_mp3 = OUT_DIR / f"{role}-prompt.mp3"
            run_cmd([
                "ffmpeg", "-y", "-i", str(trimmed_wav),
                "-ar", str(SR), "-ac", "1", "-b:a", "128k",
                str(prompt_mp3),
            ])
            has_prompt = True

        if len(samples) < int(0.2 * SR):
            continue

        sep = gap_samples if chunks else np.empty(0, dtype=np.int16)
        projected = total_samples + len(sep) + len(samples)
        if chunks and projected > max_samples:
            if total_samples >= min_samples:
                break
            remain = max_samples - total_samples - len(sep)
            if remain > int(0.5 * SR):
                if len(sep) > 0:
                    chunks.append(sep)
                chunks.append(samples[:remain])
                total_samples += len(sep) + remain
                used_count += 1
            break

        if len(sep) > 0:
            chunks.append(sep)
        chunks.append(samples)
        total_samples += len(sep) + len(samples)
        used_count += 1

        if total_samples >= min_samples:
            break

    if total_samples < int(10.0 * SR):
        raise RuntimeError(f"角色 {role} 有效参考音频总长不足 10s ({total_samples / SR:.2f}s)")

    merged = np.concatenate(chunks)
    merged_wav = role_work / f"{role}-merged.wav"
    wavfile.write(merged_wav, SR, merged)

    out_mp3 = OUT_DIR / f"{role}.mp3"
    run_cmd([
        "ffmpeg", "-y", "-i", str(merged_wav),
        "-af", "loudnorm=I=-18:TP=-1.5",
        "-ar", str(SR), "-ac", "1", "-b:a", "128k",
        str(out_mp3),
    ])
    final_dur = probe_duration(out_mp3)
    print(f"[{role}] 使用 {used_count} 条素材 | 总长: {final_dur:.2f}s | prompt(<8s): {'有' if has_prompt else '无'} -> {out_mp3}")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    for role in ROLES:
        build_role_ref(role)


if __name__ == "__main__":
    main()
