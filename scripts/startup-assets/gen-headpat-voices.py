#!/usr/bin/env python3
"""
使用字节火山引擎 Seed-Audio-1.0（参考音频零样本生成）为 Gemineko Hive 5 位角色批量生成
「点击摸头」专属短促反应语音，经 ffmpeg 去首尾静音与 -16 LUFS 母带统一后入库至
assets/audio/headpat/<role>-<1|2|3>.mp3。

安全约定：
- 严禁打印 API Key 明文，仅读取 DOUBAO_API_KEY 或 tmp/startup-assets/doubao.key；
- 严禁调用会激活音色克隆槽位计费的 /api/v3/tts/voice_clone 接口。
"""

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KEY_FILE = ROOT / "tmp" / "startup-assets" / "doubao.key"
REF_DIR = ROOT / "tmp" / "startup-assets" / "clone-refs"
WORK_DIR = ROOT / "tmp" / "headpat-voices"
ASSETS_OUT_DIR = ROOT / "assets" / "audio" / "headpat"

# 5 位角色 × 3 条摸头短促反应剧本与自然语言导演词
HEADPAT_SCRIPTS: dict[str, dict] = {
    "neon": {
        "ref": "neon-prompt.mp3",
        "persona": (
            "保持与@音频1完全一致的甜美软萌二次元少女猫娘音色，纯净近距离录音棚干声，无杂音无背景音乐。"
            "正在被人温柔地摸头，发出非常惬意、软糯撒娇、尾音微微上扬的短促猫叫与满足轻吟，"
            "节奏轻快自然、简短不过分拖长"
        ),
        "lines": [
            ("1", "喵呜~ 呼噜噜……", "请像被主人温柔揉耳朵的小猫一样，先发出一声软糯拉长一点点的惬意猫叫“喵呜~”，接着轻轻软软地撒娇发出“呼噜噜……”，语气幸福陶醉。"),
            ("2", "嗯喵~ 好舒服喵~", "请先发出一声满足放松的软糯轻吟“嗯喵~”，再甜甜软软地说“好舒服喵~”，自然亲近像被顺毛的软萌猫娘。"),
            ("3", "喵~ 再摸一下嘛~", "请发出一声清脆撒娇的软萌猫叫“喵~”，然后带着点甜甜的黏人语气说“再摸一下嘛~”，短促可爱。"),
        ],
    },
    "hydrogen": {
        "ref": "hydrogen-prompt.mp3",
        "persona": (
            "保持与@音频1完全一致的元气明亮、语速偏快清脆的二次元猫娘少女音色，纯净近距离干声，无背景音乐。"
            "被摸头后开心得耳朵直抖、元气满满，发出清脆活泼的惬意猫叫与雀跃短语，节奏轻快干脆"
        ),
        "lines": [
            ("1", "喵哇~ 好舒服呀！", "请带着开心惊喜又惬意的语气发出一声清脆可爱的猫叫“喵哇~”，紧接着元气明亮地说“好舒服呀！”，轻快有活力。"),
            ("2", "呼噜噜~ 元气满格喵！", "请先发出一声俏皮惬意的“呼噜噜~”，然后元气满满、语速轻快地说“元气满格喵！”，元气值爆棚。"),
            ("3", "呜喵~ 耳朵都要揉软啦！", "请先发出一声软乎乎又有点害羞开心的猫叫“呜喵~”，紧接着元气活泼地说“耳朵都要揉软啦！”，自然灵动。"),
        ],
    },
    "carbon": {
        "ref": "carbon-prompt.mp3",
        "persona": (
            "保持与@音频1完全一致的清脆少女黑猫音色，纯净近距离干声，无背景音乐。"
            "表面故意压稳装酷、嘴硬傲娇，其实被摸头后忍不住泄露出一点惬意舒服的猫叫，奶凶又傲娇"
        ),
        "lines": [
            ("1", "唔喵……哼，就摸一下。", "先忍不住发出一声压着嗓子却很惬意软糯的“唔喵……”，立刻反应过来轻哼一声嘴硬地说“哼，就摸一下。”，傲娇反差萌。"),
            ("2", "呼噜……别、别太得意了喵。", "先下意识放松发出轻轻的惬意“呼噜……”，然后有点不好意思、带点奶凶傲娇地小声说“别、别太得意了喵。”。"),
            ("3", "喵呜……仅限三秒钟。", "被摸得太舒服不小心溜出一声软绵绵的“喵呜……”，马上清了清嗓子板着小脸认真地说“仅限三秒钟。”，傲娇可爱。"),
        ],
    },
    "claude": {
        "ref": "claude-prompt.mp3",
        "persona": (
            "保持与@音频1完全一致的21岁清冷知性理性御姐中低女声，声带放松带柔和丝绒质感，纯净近距离干声，无背景音乐。"
            "绝对不要发出猫叫声！她是优雅冷静的橘发大小姐，被摸头时先微微一顿，语气冷静克制中带着一丝无奈与温柔纵容"
        ),
        "lines": [
            ("1", "……别把蝴蝶结弄歪了。", "不要猫叫。先极其自然轻柔地微微一顿或极轻呼气，然后用清冷温润、带着一丝无奈纵容的平稳御姐语气说“别把蝴蝶结弄歪了。”。"),
            ("2", "嗯……真拿你没办法。", "不要猫叫。先发出一声低柔松弛、带着轻微无奈笑意的气声“嗯……”，随后温润从容地说“真拿你没办法。”。"),
            ("3", "好啦，就允许摸一下。", "不要猫叫。用清冷知性、平静克制但藏着一丝温柔宠溺的语气自然地说“好啦，就允许摸一下。”，语速平稳舒缓。"),
        ],
    },
    "gpt": {
        "ref": "gpt-prompt.mp3",
        "persona": (
            "保持与@音频1完全一致的25岁高贵威严白龙御姐音色，音色饱满大气、从容自信又带着一点被顺毛后的傲娇暗爽，纯净近距离干声，无背景音乐。"
            "绝对不要发出猫叫声！她是高贵的白紫小龙娘，被摸头和龙角时会先傲娇轻咳或低哼，随后颇为受用地勉强准许"
        ),
        "lines": [
            ("1", "咳，龙角可别乱揉~", "不要猫叫。先带点威严又略显不好意思地轻轻清嗓“咳”，再用大气从容带一丝傲娇暗爽的御姐语气说“龙角可别乱揉~”。"),
            ("2", "唔嗯……勉强准你摸一下~", "不要猫叫。被揉到舒服处发出低柔傲娇的一声鼻音轻哼“唔嗯……”，随即高贵端庄又很受用地说“勉强准你摸一下~”。"),
            ("3", "哼，看你这么诚恳，准了~", "不要猫叫。先发出高贵又藏不住笑意的轻哼“哼”，然后大度傲气又带着点宠溺地说“看你这么诚恳，准了~”。"),
        ],
    },
}


def load_api_key() -> str:
    env_key = os.environ.get("DOUBAO_API_KEY", "").strip()
    if env_key:
        return env_key
    if KEY_FILE.exists():
        key = KEY_FILE.read_text(encoding="utf-8").strip()
        if key:
            return key
    raise RuntimeError(f"未找到豆包 API Key，请设置 DOUBAO_API_KEY 或写入 {KEY_FILE}")


def run_cmd(cmd: list[str]) -> str:
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"命令失败 ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr[:600]}")
    return proc.stdout.strip()


def probe_duration(path: Path) -> float:
    out = run_cmd([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ])
    return float(out)


def call_seed_audio(api_key: str, text_prompt: str, ref_path: Path, out_raw: Path) -> dict:
    url = "https://openspeech.bytedance.com/api/v3/tts/create"
    ref_b64 = base64.b64encode(ref_path.read_bytes()).decode("ascii")
    payload = {
        "model": "seed-audio-1.0",
        "text_prompt": text_prompt,
        "references": [{"audio_data": ref_b64}],
        "audio_config": {
            "format": "mp3",
            "sample_rate": 48000,
            "speech_rate": 0,
            "loudness_rate": 0,
            "pitch_rate": 0,
            "enable_subtitle": False,
        },
    }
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
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        return {"ok": False, "status": e.code, "error": err_body[:800]}
    except Exception as e:
        return {"ok": False, "status": 0, "error": str(e)}

    audio_b64 = data.get("audio")
    if not audio_b64:
        return {
            "ok": False,
            "status": 200,
            "logid": logid,
            "code": data.get("code"),
            "message": data.get("message"),
        }

    out_raw.parent.mkdir(parents=True, exist_ok=True)
    raw_bytes = base64.b64decode(audio_b64)
    out_raw.write_bytes(raw_bytes)
    return {
        "ok": True,
        "logid": logid,
        "bytes": len(raw_bytes),
        "api_duration": data.get("duration"),
    }


def master_headpat_audio(raw_mp3: Path, out_mp3: Path) -> float:
    """
    精切首尾冗余静音 + 轻度高通去闷 + -16 LUFS 响度统一 + 48kHz 单声道 96kbps MP3。
    """
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    af = (
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-38dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-38dB,"
        "areverse,"
        "highpass=f=75,"
        "loudnorm=I=-16:TP=-1.5:LRA=7"
    )
    run_cmd([
        "ffmpeg", "-y", "-i", str(raw_mp3),
        "-af", af,
        "-ar", "48000", "-ac", "1", "-b:a", "96k",
        str(out_mp3),
    ])
    return probe_duration(out_mp3)


def generate_one(api_key: str, role: str, idx: str, line_text: str, direction: str, force: bool = False) -> dict:
    cfg = HEADPAT_SCRIPTS[role]
    ref_path = REF_DIR / cfg["ref"]
    if not ref_path.exists():
        raise FileNotFoundError(f"缺少角色参考音频: {ref_path}")

    tag = f"{role}-{idx}"
    final_mp3 = ASSETS_OUT_DIR / f"{tag}.mp3"
    if final_mp3.exists() and not force:
        dur = probe_duration(final_mp3)
        if 0.55 <= dur <= 3.8:
            return {"tag": tag, "ok": True, "skipped": True, "duration": round(dur, 2), "bytes": final_mp3.stat().st_size, "text": line_text}

    prompt = (
        f"请以@音频1的说话人音色演绎一句简短的角色被摸头语音反应。\n"
        f"人设与声线要求：{cfg['persona']}。\n"
        f"演出指导：{direction}\n"
        f"只念出下面这句台词，不要加多余解说或旁白，整体控制在1至2.5秒内自然结束：\n"
        f"「{line_text}」"
    )

    last_err = ""
    for attempt in range(1, 4):
        raw_mp3 = WORK_DIR / f"{tag}-raw-try{attempt}.mp3"
        mastered_mp3 = WORK_DIR / f"{tag}-master-try{attempt}.mp3"
        res = call_seed_audio(api_key, prompt, ref_path, raw_mp3)
        if not res.get("ok"):
            last_err = json.dumps(res, ensure_ascii=False)
            time.sleep(1.0 * attempt)
            continue
        dur = master_headpat_audio(raw_mp3, mastered_mp3)
        if 0.55 <= dur <= 4.0:
            ASSETS_OUT_DIR.mkdir(parents=True, exist_ok=True)
            shutil.copy2(mastered_mp3, final_mp3)
            return {
                "tag": tag,
                "ok": True,
                "attempt": attempt,
                "duration": round(dur, 2),
                "bytes": final_mp3.stat().st_size,
                "text": line_text,
            }
        last_err = f"时长异常: {dur:.2f}s (期望 0.55s~4.0s)"
        time.sleep(0.8)

    return {"tag": tag, "ok": False, "error": last_err, "text": line_text}


def main() -> int:
    parser = argparse.ArgumentParser(description="生成 5 角色摸头反应语音（字节 Seed-Audio-1.0）")
    parser.add_argument("--only", default="", help="仅生成指定条目，逗号分隔，如 neon-1,claude-1")
    parser.add_argument("--force", action="store_true", help="强制重新生成已存在条目")
    parser.add_argument("--workers", type=int, default=3, help="并发请求数（默认 3）")
    args = parser.parse_args()

    api_key = load_api_key()
    only_set = {s.strip().lower() for s in args.only.split(",") if s.strip()} if args.only else set()

    tasks: list[tuple[str, str, str, str]] = []
    for role, cfg in HEADPAT_SCRIPTS.items():
        for idx, text, direction in cfg["lines"]:
            tag = f"{role}-{idx}"
            if only_set and tag not in only_set:
                continue
            tasks.append((role, idx, text, direction))

    if not tasks:
        print("没有匹配的生成任务。")
        return 1

    results = []
    with ThreadPoolExecutor(max_workers=max(1, min(args.workers, len(tasks)))) as pool:
        futs = {
            pool.submit(generate_one, api_key, role, idx, text, direction, args.force): f"{role}-{idx}"
            for role, idx, text, direction in tasks
        }
        for fut in as_completed(futs):
            res = fut.result()
            results.append(res)
            status = "OK" if res.get("ok") else "FAIL"
            print(f"[{status}] {res['tag']:12s} | {res.get('duration', 0):4.2f}s | {res.get('bytes', 0):6d}B | {res.get('text', '')} {res.get('error', '')}")

    results.sort(key=lambda r: r["tag"])
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "manifest.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")

    failed = [r for r in results if not r.get("ok")]
    print(f"\n完成: {len(results) - len(failed)}/{len(results)} 条成功。")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
