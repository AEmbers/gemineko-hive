"""
为 5 位角色的专属开机语音去静音、做响度规范化并输出，同时同步入库至 assets/audio/startup-relay/。
"""

from pathlib import Path
import shutil
import subprocess

SR = 48000
BASE_DIR = Path("tmp/startup-assets")
VOICES_DIR = BASE_DIR / "voices"
WORK_DIR = BASE_DIR / "mix-work"
RELAY_OUT_DIR = BASE_DIR / "relay"
ASSETS_RELAY_DIR = Path("assets/audio/startup-relay")

ROLES = ["neon", "hydrogen", "carbon", "claude", "gpt"]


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


def process_relays() -> list[tuple[str, Path, float]]:
    """为 5 位角色各自挑选完整、时长适中的专属开机语音并输出单声道 128k MP3。"""
    RELAY_OUT_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_RELAY_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    for role in ROLES:
        takes = []
        for idx in range(1, 3):
            raw = VOICES_DIR / f"{role}-relay-{idx}.wav"
            if not raw.exists():
                raise FileNotFoundError(f"缺少专属干声文件: {raw}")
            trimmed = WORK_DIR / f"{role}-relay-{idx}-trim.wav"
            dur = trim_silence(raw, trimmed)
            takes.append((trimmed, dur))

        # 过滤掉异常截断（<0.45s），并在正常候选里取中位时长者
        valid = [t for t in takes if t[1] >= 0.45] or takes
        best_path, _ = sorted(valid, key=lambda item: item[1])[len(valid) // 2]

        out_mp3 = RELAY_OUT_DIR / f"{role}.mp3"
        run_cmd([
            "ffmpeg", "-y", "-i", str(best_path),
            "-af", "loudnorm=I=-16:TP=-1.5",
            "-ar", str(SR), "-ac", "1", "-b:a", "128k",
            str(out_mp3),
        ])
        asset_mp3 = ASSETS_RELAY_DIR / f"{role}.mp3"
        shutil.copy2(out_mp3, asset_mp3)
        dur = probe_duration(asset_mp3)
        results.append((role, asset_mp3, dur))
    return results


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    relays = process_relays()

    print("=== 专属开机语音处理与入库时长汇总 ===")
    for role, path_obj, dur in relays:
        print(f"  专属句 [{role}]: {path_obj} -> {dur:.3f}s (单声道 48kHz 128k)")


if __name__ == "__main__":
    main()
