#!/usr/bin/env python3
"""
使用 Gemini 3.8 Flash TTS (Voice Design + Interactions API) 为「巨型哈基米星座觉醒」开机动画
生成「双子星穹女神」空灵神圣中文降临台词，并通过 ffmpeg 施加电影级星穹殿堂轻混响母带。

用法：
  python scripts/startup-assets/gen-goddess-voice.py
  python scripts/startup-assets/gen-goddess-voice.py --apply oracle_gravity
"""

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path("d:/dev/gemineko-hive")
KEY_FILE = ROOT / "tmp/startup-assets/gemini.key"
AUDITION_DIR = ROOT / "tmp/startup-assets/goddess-audition"
ASSETS_RELAY_DIR = ROOT / "assets/audio/startup-relay"
VOICE_CACHE_FILE = AUDITION_DIR / "designed-voice.json"

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
ROLES = ["neon", "hydrogen", "carbon", "claude", "gpt"]

# 3 句精选神圣神秘降临台词（紧扣「流动银河 -> 群星汇聚双子女神 -> 重塑引力」画面）
LINES = [
    {
        "id": "oracle_gravity",
        "zh": "群星已归位。这一次，由我为你重塑引力。",
        "en": "The stars have aligned. This time, I shall reshape gravity for you.",
        "tts_text": "群星已归位。这一次，由我为你重塑引力。",
        "style": (
            "Speak in pure, crisp, natural Mandarin Chinese at a poised, smooth, flowing pace "
            "(complete the whole line naturally in around 4 seconds, no drawn-out pauses or heavy gasping breaths). "
            "Serene, crystalline, sacred celestial goddess voice—graceful, gently mysterious, with quiet cosmic majesty."
        ),
    },
    {
        "id": "oracle_orbit",
        "zh": "星海既醒，万千星轨，皆听你号令。",
        "en": "The astral sea awakens; every starlight orbit answers your call.",
        "tts_text": "星海既醒，万千星轨，皆听你号令。",
        "style": (
            "Speak in pure, crisp, natural Mandarin Chinese at a poised, smooth, flowing pace "
            "(complete the whole line naturally in around 3.5 seconds, no drawn-out pauses or heavy gasping breaths). "
            "Serene, luminous, sacred celestial goddess voice—calm, noble, mysterious, with solemn gentle authority."
        ),
    },
    {
        "id": "oracle_reunion",
        "zh": "穿越漫长星河，终于，再次回应你的呼唤。",
        "en": "Across the endless nebula, at last, I answer your call once more.",
        "tts_text": "穿越漫长星河，终于，再次回应你的呼唤。",
        "style": (
            "Speak in pure, crisp, natural Mandarin Chinese at a poised, smooth, flowing pace "
            "(complete the whole line naturally in around 4 seconds, no drawn-out pauses or heavy gasping breaths). "
            "Ethereal, tender, sacred celestial goddess voice—luminous, gently mysterious, and warm with quiet reverence."
        ),
    },
]


def load_api_key() -> str:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key
    if KEY_FILE.exists():
        raw = KEY_FILE.read_text(encoding="utf-8").strip()
        if raw:
            return raw
    raise RuntimeError("未找到 GEMINI_API_KEY 环境变量或 tmp/startup-assets/gemini.key")


def api_post(path: str, payload: dict, api_key: str, timeout: int = 90) -> dict:
    url = f"{API_BASE}{path}"
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "x-goog-api-key": api_key,
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Gemini API HTTP {e.code} on {path}: {err_body[:800]}") from e


def ensure_designed_voice(api_key: str, recreate: bool = False) -> str:
    AUDITION_DIR.mkdir(parents=True, exist_ok=True)
    if not recreate and VOICE_CACHE_FILE.exists():
        cached = json.loads(VOICE_CACHE_FILE.read_text(encoding="utf-8"))
        vid = str(cached.get("id") or "").strip()
        if vid.startswith("voice_"):
            print(f"[Voice Design] 复用已定制空灵女神声线: {vid}")
            return vid

    print("[Voice Design] 正在使用 Gemini 3.8 Flash TTS 定制「双子星穹女神」空灵声线...")
    payload = {
        "store": True,
        "voice": {
            "model": "gemini-3.8-flash-tts",
            "type": "prompted",
            "display_name": "Gemineko Astral Twin Goddess",
            "gender": "female",
            "language_code": "zh-CN",
            "prompted": {
                "input": (
                    "A serene, ethereal young Chinese celestial goddess in her early 20s speaking pure, standard Mandarin Chinese. "
                    "Her voice is crystalline, gentle, lightly breathy, and deeply sacred with quiet cosmic elegance and mystery—"
                    "reminiscent of a divine astral maiden awakening amid a flowing galaxy. "
                    "Poised, graceful, unhurried, and resonant, never childish, squeaky, or overly energetic."
                )
            },
        },
    }
    res = api_post("/voices", payload, api_key)
    vid = res.get("id") or ""
    if not vid:
        raise RuntimeError(f"voices.create 未返回 voice id: {json.dumps(res, ensure_ascii=False)[:400]}")

    sample = res.get("sample_audio") or {}
    if sample.get("data"):
        (AUDITION_DIR / "voice-design-sample.wav").write_bytes(base64.b64decode(sample["data"]))

    VOICE_CACHE_FILE.write_text(
        json.dumps({"id": vid, "display_name": res.get("display_name")}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[Voice Design] 定制完成: {vid}")
    return vid


def extract_audio_b64(interaction: dict) -> bytes:
    # 兼容 output_audio 与 steps[].content[] 两种结构
    out_audio = interaction.get("output_audio")
    if isinstance(out_audio, dict) and out_audio.get("data"):
        return base64.b64decode(out_audio["data"])
    for key in ("outputs", "steps"):
        items = interaction.get(key) or []
        for item in reversed(items):
            if isinstance(item, dict):
                if item.get("type") == "audio" and item.get("data"):
                    return base64.b64decode(item["data"])
                for part in reversed(item.get("content") or []):
                    if isinstance(part, dict) and part.get("type") == "audio" and part.get("data"):
                        return base64.b64decode(part["data"])
    raise RuntimeError(f"未在响应中找到音频数据: {json.dumps(interaction, ensure_ascii=False)[:600]}")


def synth_line(api_key: str, voice_id: str, text: str, style: str, out_wav: Path) -> None:
    payload = {
        "model": "gemini-3.8-flash-tts",
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": text,
                        "annotations": [
                            {
                                "type": "speech_metadata",
                                "style": style,
                            }
                        ],
                    }
                ],
            }
        ],
        "response_format": {"type": "audio"},
        "generation_config": {
            "speech_config": [{"voice": voice_id}],
        },
    }
    res = api_post("/interactions", payload, api_key)
    wav_bytes = extract_audio_b64(res)
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    out_wav.write_bytes(wav_bytes)


def probe_duration(path: Path) -> float:
    proc = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(proc.stdout.strip())


def master_astral_reverb(raw_wav: Path, out_mp3: Path, tempo: float = 1.16, out_preview_wav: Path | None = None) -> float:
    """
    施加电影级星穹殿堂微混响母带（48kHz 立体声 192kbps）：
    - 精切首尾冗余静音 + 轻度无损保音高节奏收紧（tempo=1.16）+ 补足 1.0s 尾部空间让星穹混响尾韵自然散入星海
    - 高通去闷 + 9.2kHz 轻提晶莹空气感
    - 分离立体声微距空灵殿堂混响（干声居中清澈贴耳，极柔泛音散开至左右声场）
    - -16 LUFS 响度规范化
    """
    tempo_filter = f"atempo={tempo:.3f}," if abs(tempo - 1.0) > 0.005 else ""
    fc = (
        "[0:a]silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-42dB,areverse,"
        f"{tempo_filter}"
        "adelay=45:all=1,apad=pad_dur=1.00,"
        "aresample=48000,aformat=channel_layouts=stereo,"
        "highpass=f=85,equalizer=f=320:t=q:w=1.1:g=-1.5,equalizer=f=9200:t=q:w=1.2:g=2.4,"
        "asplit=2[dry][prewet];"
        "[prewet]lowpass=f=6800,highpass=f=240,"
        "aecho=0.82:0.78:58|126|225|360:0.25|0.16|0.09|0.05,"
        "stereotools=mlev=0.65:slev=1.35,"
        "volume=0.36[wet];"
        "[dry][wet]amix=inputs=2:duration=first:normalize=0,"
        "loudnorm=I=-16:TP=-1.5:LRA=7"
    )
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(raw_wav),
            "-filter_complex", fc,
            "-ar", "48000", "-ac", "2", "-b:a", "192k",
            str(out_mp3),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    if out_preview_wav is not None:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(out_mp3), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_preview_wav)],
            capture_output=True,
            text=True,
            check=True,
        )
    return probe_duration(out_mp3)


def apply_selected(line_id: str, variant: str = "designed") -> None:
    src = AUDITION_DIR / f"{line_id}_{variant}_master.mp3"
    if not src.exists():
        raise FileNotFoundError(f"找不到母带文件: {src}")
    ASSETS_RELAY_DIR.mkdir(parents=True, exist_ok=True)
    for role in ROLES:
        shutil.copy2(src, ASSETS_RELAY_DIR / f"{role}.mp3")
    print(f"[APPLY] 已将 {src.name} 同步部署至全部 5 角色开机语音 ({ASSETS_RELAY_DIR})")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--recreate-voice", action="store_true", help="重新定制 Voice Design 声线")
    parser.add_argument("--remaster-only", action="store_true", help="仅基于已有 raw.wav 重跑母带混响与节拍精修")
    parser.add_argument("--tempo", type=float, default=1.16, help="母带保音高微调倍率（默认 1.16）")
    parser.add_argument("--apply", type=str, default="", help="直接将指定 line_id 应用至 assets/audio/startup-relay/")
    parser.add_argument("--variant", type=str, default="designed", help="配合 --apply 使用的声线变体 (designed / vindemiatrix / aoede)")
    args = parser.parse_args()

    if args.remaster_only:
        for raw_wav in sorted(AUDITION_DIR.glob("*_raw.wav")):
            master_mp3 = raw_wav.with_name(raw_wav.name.replace("_raw.wav", "_master.mp3"))
            dur = master_astral_reverb(raw_wav, master_mp3, tempo=args.tempo)
            print(f"[REMASTER] {master_mp3.name} -> {dur:.2f}s (tempo={args.tempo})")
        if args.apply:
            apply_selected(args.apply, args.variant)
        return

    if args.apply:
        apply_selected(args.apply, args.variant)
        return

    api_key = load_api_key()
    designed_vid = ensure_designed_voice(api_key, recreate=args.recreate_voice)

    # 为 3 句精选神圣降临台词生成定制空灵女神声线，并为首推句额外生成 Aoede 流畅对照版
    jobs = []
    for line in LINES:
        jobs.append((line, "designed", designed_vid))
    jobs.append((LINES[0], "aoede", "Aoede"))

    for line, variant, vid in jobs:
        lid = line["id"]
        raw_wav = AUDITION_DIR / f"{lid}_{variant}_raw.wav"
        master_mp3 = AUDITION_DIR / f"{lid}_{variant}_master.mp3"
        print(f"-> 正在生成 [{lid} / {variant}]：{line['zh']}")
        synth_line(api_key, vid, line["tts_text"], line["style"], raw_wav)
        dur = master_astral_reverb(raw_wav, master_mp3)
        print(f"   [OK] {master_mp3.name} ({master_mp3.stat().st_size} bytes, {dur:.2f}s)")


if __name__ == "__main__":
    main()
