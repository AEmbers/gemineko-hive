"""
在 Colab GPU 上运行 Qwen3-TTS-12Hz-1.7B-Base 声音克隆，基于现有 5 位角色原版配音参考音频
生成高保真同源开机语音（齐声 3 条 ×5 + 接力 2 条 ×5 + 预览 1 条 ×5）。
"""

import argparse
from pathlib import Path
import subprocess
import torch
import soundfile as sf
from qwen_tts import Qwen3TTSModel

CHORUS_TEXT = "欢迎回家，主人~"
PREVIEW_TEXT = "主人，欢迎回家~今天也要一起加油哦。"

ROLES = [
    {
        "id": "neon",
        "seed": 1001,
        "ref_text": "欢迎回窝，反重力星钻已就绪喵~",
        "relay_text": "今天也一起加油喵~",
    },
    {
        "id": "hydrogen",
        "seed": 1102,
        "ref_text": "嗨嗨早呀！Hydrogen 充能百分百开机啦，今天也光速起飞！",
        "relay_text": "充能百分百，光速起飞啦！",
    },
    {
        "id": "carbon",
        "seed": 2201,
        "ref_text": "暗夜大门为你敞开。反重力黑猫已归位，开始今天的征途吧，哼。",
        "relay_text": "黑猫已归位，开始今天的征途吧，哼。",
    },
    {
        "id": "claude",
        "seed": 3301,
        "ref_text": "回来工作区了啊。反重力环境已就绪，先喝口水再看今天的第一项需求。",
        "relay_text": "先喝口水，再看今天的第一项需求吧。",
    },
    {
        "id": "gpt",
        "seed": 1402,
        "ref_text": "欢迎回到星巢！白龙已展开护翼，今天打算写点什么大作？",
        "relay_text": "白龙已展翼，今天打算写点什么大作？",
    },
]


def ensure_wav_ref(mp3_path: Path, wav_path: Path) -> Path:
    """将参考 MP3 转为 24 kHz 单声道 WAV，确保 Qwen3-TTS 解码稳定无损。"""
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        ["ffmpeg", "-y", "-i", str(mp3_path), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", str(wav_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg 转码参考音频失败 ({mp3_path}): {proc.stderr}")
    return wav_path


def set_seed(seed_val: int) -> None:
    """固定随机种子以确保角色稳定与多条 take 轻微差异。"""
    torch.manual_seed(seed_val)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed_val)


def synth_one(model, text: str, ref_wav: Path, ref_text: str, out_wav: Path, seed_val: int) -> None:
    """执行单条克隆合成并保存 WAV，打印精确时长。"""
    set_seed(seed_val)
    wavs, sr = model.generate_voice_clone(
        text=text,
        language="Chinese",
        ref_audio=str(ref_wav),
        ref_text=ref_text,
    )
    audio_arr = wavs[0]
    sf.write(str(out_wav), audio_arr, sr)
    dur = len(audio_arr) / float(sr)
    print(f"[OK] {out_wav.name} | sr={sr} | dur={dur:.3f}s")


def main() -> None:
    parser = argparse.ArgumentParser(description="Qwen3-TTS 原版声线克隆生成脚本")
    parser.add_argument("--refs-dir", type=Path, required=True, help="包含 <role>-prompt.mp3 的目录")
    parser.add_argument("--out-dir", type=Path, required=True, help="输出 WAV 目录")
    args = parser.parse_args()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    wav_refs_dir = args.out_dir / "_refs_wav"
    wav_refs_dir.mkdir(parents=True, exist_ok=True)

    print("正在加载模型 Qwen/Qwen3-TTS-12Hz-1.7B-Base (bfloat16 on cuda:0)...")
    model = Qwen3TTSModel.from_pretrained(
        "Qwen/Qwen3-TTS-12Hz-1.7B-Base",
        device_map="cuda:0",
        dtype=torch.bfloat16,
    )
    print("模型加载完成。")

    for role in ROLES:
        rid = role["id"]
        seed = role["seed"]
        ref_text = role["ref_text"]
        ref_mp3 = args.refs_dir / f"{rid}-prompt.mp3"
        if not ref_mp3.exists():
            raise FileNotFoundError(f"缺少参考音频: {ref_mp3}")
        ref_wav = ensure_wav_ref(ref_mp3, wav_refs_dir / f"{rid}-prompt.wav")
        print(f"\n=== 开始处理角色: {rid} (seed={seed}) ===")

        synth_one(model, PREVIEW_TEXT, ref_wav, ref_text, args.out_dir / f"{rid}-preview.wav", seed)

        for t in range(1, 4):
            synth_one(model, CHORUS_TEXT, ref_wav, ref_text, args.out_dir / f"{rid}-chorus-{t}.wav", seed + t)

        for t in range(1, 3):
            synth_one(model, role["relay_text"], ref_wav, ref_text, args.out_dir / f"{rid}-relay-{t}.wav", seed + 100 + t)

    print("\n全部 30 条 Qwen3-TTS 原声克隆 WAV 生成完成！")


if __name__ == "__main__":
    main()
