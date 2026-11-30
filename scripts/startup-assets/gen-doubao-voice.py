#!/usr/bin/env python3
"""
豆包语音 3.0 & Seed-Audio-1.0 开机星穹觉醒语音生成脚本

严格遵循《火山引擎豆包语音 API 参考》官方协议：
1. 通道 A（seed-audio-1.0 参考音频零样本生成）：
   POST https://openspeech.bytedance.com/api/v3/tts/create
   支持上传原版哈基米（Neon）参考音频 @音频1，并通过自然语言导演词演出
   「平时嘻嘻哈哈的人突然收起玩闹、罕见正经神秘」的反差感。
2. 通道 B（语音合成大模型 3.0 单向流式 HTTP）：
   POST https://voice.cn-beijing.volces.com/api/v3/text-to-speech/{voice_id}/streaming
   model_id = doubao-seed-tts-3.0，支持 voice_settings.instructions 导演指令。

安全约定：
- API Key 仅从本地被 .gitignore 忽略的 tmp/startup-assets/doubao.key 或环境变量 DOUBAO_API_KEY 读取，严禁打印明文。
- 严禁未经用户明确同意调用会激活音色槽位计费的 /api/v3/tts/voice_clone 接口。
"""

import argparse
import base64
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KEY_FILE = ROOT / "tmp" / "startup-assets" / "doubao.key"
OUT_DIR = ROOT / "tmp" / "startup-assets" / "doubao-out"


def load_api_key() -> str:
    env_key = os.environ.get("DOUBAO_API_KEY", "").strip()
    if env_key:
        return env_key
    if KEY_FILE.exists():
        key = KEY_FILE.read_text(encoding="utf-8").strip()
        if key:
            return key
    raise RuntimeError(f"未找到豆包 API Key，请配置环境变量 DOUBAO_API_KEY 或写入 {KEY_FILE}")


def call_seed_audio(
    api_key: str,
    text_prompt: str,
    ref_paths: list[Path],
    out_path: Path,
    fmt: str = "mp3",
    sample_rate: int = 48000,
    speech_rate: int = 0,
    pitch_rate: int = 0,
) -> dict:
    """调用 seed-audio-1.0 参考音频生成接口"""
    url = "https://openspeech.bytedance.com/api/v3/tts/create"
    references = []
    for p in ref_paths:
        raw = p.read_bytes()
        references.append({"audio_data": base64.b64encode(raw).decode("ascii")})

    payload = {
        "model": "seed-audio-1.0",
        "text_prompt": text_prompt,
        "audio_config": {
            "format": fmt,
            "sample_rate": sample_rate,
            "speech_rate": speech_rate,
            "loudness_rate": 0,
            "pitch_rate": pitch_rate,
            "enable_subtitle": False,
        },
    }
    if references:
        payload["references"] = references
        payload["audio_config"]["enable_subtitle"] = True

    req = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "X-Api-Key": api_key,
            "Content-Type": "application/json",
            "X-Api-Request-Id": str(uuid.uuid4()),
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            logid = resp.headers.get("X-Tt-Logid", "")
            body = resp.read().decode("utf-8", errors="replace")
            data = json.loads(body)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        logid = e.headers.get("X-Tt-Logid", "") if e.headers else ""
        return {
            "ok": False,
            "status": e.code,
            "logid": logid,
            "error": err_body[:1000],
        }

    audio_b64 = data.get("audio")
    if not audio_b64:
        return {
            "ok": False,
            "status": 200,
            "logid": logid,
            "code": data.get("code"),
            "message": data.get("message"),
            "raw_keys": list(data.keys()),
        }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    audio_bytes = base64.b64decode(audio_b64)
    out_path.write_bytes(audio_bytes)
    return {
        "ok": True,
        "status": 200,
        "logid": logid,
        "file": str(out_path),
        "bytes": len(audio_bytes),
        "duration": data.get("duration"),
        "original_duration": data.get("original_duration"),
        "subtitle": data.get("subtitle"),
    }


def call_tts3_streaming(
    api_key: str,
    voice_id: str,
    text: str,
    out_path: Path,
    instructions: list[str] | None = None,
    speed: float = 0.92,
    pitch: int = 0,
    language_code: str = "zh",
    fmt: str = "mp3",
    sample_rate: int = 48000,
    bit_rate: int = 160000,
) -> dict:
    """调用语音合成大模型 3.0 单向流式 HTTP 接口"""
    encoded_voice = urllib.parse.quote(voice_id, safe="")
    url = f"https://voice.cn-beijing.volces.com/api/v3/text-to-speech/{encoded_voice}/streaming"

    voice_settings: dict = {
        "speed": speed,
        "volume": 1.0,
        "pitch": pitch,
    }
    if instructions:
        voice_settings["instructions"] = instructions

    payload = {
        "text": text,
        "model_id": "doubao-seed-tts-3.0",
        "language_code": language_code,
        "output_format": {
            "format": fmt,
            "sample_rate": sample_rate,
            "bit_rate": bit_rate,
        },
        "voice_settings": voice_settings,
        "enable_subtitle": True,
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "X-Api-Key": api_key,
            "Content-Type": "application/json",
            "X-Request-Id": str(uuid.uuid4()),
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            logid = resp.headers.get("X-Tt-Logid", "")
            raw_text = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        logid = e.headers.get("X-Tt-Logid", "") if e.headers else ""
        return {
            "ok": False,
            "status": e.code,
            "voice_id": voice_id,
            "logid": logid,
            "error": err_body[:1000],
        }

    chunks: list[bytes] = []
    events: list[str] = []
    alignments: list[dict] = []
    errors: list[dict] = []

    for line in raw_text.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        ev = obj.get("event", "")
        events.append(ev)
        if ev == "audio" and obj.get("audio"):
            chunks.append(base64.b64decode(obj["audio"]))
        elif ev == "alignment":
            alignments.append(obj)
        elif ev == "error":
            errors.append(obj)

    if errors or not chunks:
        return {
            "ok": False,
            "status": 200,
            "voice_id": voice_id,
            "logid": logid,
            "events": events,
            "errors": errors,
            "raw_preview": raw_text[:600],
        }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    audio_bytes = b"".join(chunks)
    out_path.write_bytes(audio_bytes)
    return {
        "ok": True,
        "status": 200,
        "voice_id": voice_id,
        "logid": logid,
        "file": str(out_path),
        "bytes": len(audio_bytes),
        "chunk_count": len(chunks),
        "alignments": alignments,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="豆包语音 3.0 / Seed-Audio-1.0 语音合成工具")
    parser.add_argument("--mode", choices=["seed-audio", "tts3"], required=True)
    parser.add_argument("--voice-id", default="", help="TTS 3.0 音色 ID")
    parser.add_argument("--text", default="群星已归位。这一次，由我为你重塑引力。")
    parser.add_argument("--prompt", default="", help="seed-audio-1.0 完整提示词")
    parser.add_argument("--instruction", action="append", default=[], help="TTS 3.0 voice_settings.instructions")
    parser.add_argument("--ref", action="append", default=[], help="参考音频路径（可多次传入）")
    parser.add_argument("--speed", type=float, default=0.92)
    parser.add_argument("--speech-rate", type=int, default=0)
    parser.add_argument("--pitch", type=int, default=0)
    parser.add_argument("--out", required=True, help="输出文件路径")
    args = parser.parse_args()

    api_key = load_api_key()
    out_path = Path(args.out)

    if args.mode == "seed-audio":
        ref_paths = [Path(r) for r in args.ref]
        prompt = args.prompt or args.text
        res = call_seed_audio(
            api_key=api_key,
            text_prompt=prompt,
            ref_paths=ref_paths,
            out_path=out_path,
            speech_rate=args.speech_rate,
            pitch_rate=args.pitch,
        )
    else:
        if not args.voice_id:
            print(json.dumps({"ok": False, "error": "tts3 模式必须传入 --voice-id"}, ensure_ascii=False))
            return 2
        res = call_tts3_streaming(
            api_key=api_key,
            voice_id=args.voice_id,
            text=args.text,
            out_path=out_path,
            instructions=args.instruction or None,
            speed=args.speed,
            pitch=args.pitch,
        )

    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0 if res.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
