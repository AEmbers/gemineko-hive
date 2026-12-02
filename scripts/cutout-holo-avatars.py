#!/usr/bin/env python3
"""
规范化处理 assets/sprites/holo/<role>.png 5 角色星轨光雕纯光学全息立绘：
1. 保留原生 32-bit RGBA 丝滑发光羽化，平滑清除 alpha <= 6 的极微弱背景雾噪（防深色界面露出矩形边界）；
2. 按有效主体包围盒居中对齐至统一 512x768 (2:3) 画幅，底部保留 2.5% 优雅悬浮留白；
3. 校验四角 alpha == 0 与文件体积，按需输出 5 角色深空底预览拼贴用于视觉验收。
"""

from __future__ import annotations

import argparse
import glob
import os
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_HOLO_DIR = REPO_ROOT / "assets" / "sprites" / "holo"

TARGET_W = 512
TARGET_H = 768
NOISE_FLOOR = 6
PAD_X = 0.04
PAD_TOP = 0.025
PAD_BOTTOM = 0.025
ROLE_ORDER = ["neon", "hydrogen", "carbon", "claude", "gpt"]


def clean_alpha_mist(im: Image.Image, noise_floor: int = NOISE_FLOOR) -> Image.Image:
    """平滑消除极低 alpha 的不可见白雾噪点，保留纤细发光线稿羽化过渡。"""
    rgba = im.convert("RGBA")
    r, g, b, a = rgba.split()
    soft_hi = min(255, noise_floor * 2 + 6)
    span = max(1, soft_hi - noise_floor)
    lut = []
    for v in range(256):
        if v <= noise_floor:
            lut.append(0)
        elif v < soft_hi:
            t = (v - noise_floor) / span
            lut.append(int(round(v * t)))
        else:
            lut.append(v)
    a_clean = a.point(lut)
    mask_nonzero = a_clean.point(lambda v: 255 if v > 0 else 0)
    zero_l = Image.new("L", rgba.size, 0)
    r_clean = Image.composite(r, zero_l, mask_nonzero)
    g_clean = Image.composite(g, zero_l, mask_nonzero)
    b_clean = Image.composite(b, zero_l, mask_nonzero)
    return Image.merge("RGBA", (r_clean, g_clean, b_clean, a_clean))


def normalize_canvas(im: Image.Image) -> Image.Image:
    cleaned = clean_alpha_mist(im, NOISE_FLOOR)
    a = cleaned.getchannel("A")
    tight_bbox = a.point(lambda v: 255 if v >= 16 else 0).getbbox()
    bbox = tight_bbox or a.getbbox()
    if not bbox:
        return Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0))

    x0, y0, x1, y1 = bbox
    margin = max(6, int(round(min(cleaned.width, cleaned.height) * 0.012)))
    crop_box = (
        max(0, x0 - margin),
        max(0, y0 - margin),
        min(cleaned.width, x1 + margin),
        min(cleaned.height, y1 + margin),
    )
    cropped = cleaned.crop(crop_box)
    cw, ch = cropped.size

    usable_w = int(round(TARGET_W * (1.0 - PAD_X * 2)))
    usable_h = int(round(TARGET_H * (1.0 - PAD_TOP - PAD_BOTTOM)))
    scale = min(usable_w / max(1, cw), usable_h / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0))
    paste_x = (TARGET_W - nw) // 2
    paste_y = TARGET_H - int(round(TARGET_H * PAD_BOTTOM)) - nh
    paste_y = max(int(round(TARGET_H * PAD_TOP)), paste_y)
    out.paste(resized, (paste_x, paste_y), resized)
    return out


def sort_holo_files(files: list[str]) -> list[str]:
    def key_fn(fp: str) -> tuple[int, str]:
        stem = Path(fp).stem.lower()
        return (ROLE_ORDER.index(stem) if stem in ROLE_ORDER else 99, stem)

    return sorted(files, key=key_fn)


def build_dark_preview(holo_dir: Path, preview_path: Path) -> None:
    files = sort_holo_files(glob.glob(str(holo_dir / "*.png")))
    if not files:
        return
    cols = len(files)
    cell_w, cell_h = 260, 390
    pad = 16
    board = Image.new("RGB", (cols * cell_w + (cols + 1) * pad, cell_h + pad * 2), (10, 14, 30))
    for idx, fpath in enumerate(files):
        im = Image.open(fpath).convert("RGBA")
        im.thumbnail((cell_w - 14, cell_h - 14), Image.Resampling.LANCZOS)
        bx = pad + idx * (cell_w + pad) + (cell_w - im.width) // 2
        by = pad + (cell_h - im.height) // 2
        board.paste(im, (bx, by), im)
    preview_path.parent.mkdir(parents=True, exist_ok=True)
    board.save(preview_path, "PNG")


def main() -> None:
    parser = argparse.ArgumentParser(description="Normalize 5-role holographic wireframe RGBA PNG assets.")
    parser.add_argument("--dir", default=str(DEFAULT_HOLO_DIR), help="Holo sprites root directory")
    parser.add_argument("--preview", default="", help="Optional dark-bg 5-role contact sheet output path")
    args = parser.parse_args()

    holo_dir = Path(args.dir)
    files = sort_holo_files(glob.glob(str(holo_dir / "*.png")))
    if not files:
        print("[cutout-holo-avatars] No PNG files found.")
        return

    for fpath in files:
        p = Path(fpath)
        with Image.open(p) as src:
            out = normalize_canvas(src)
        out.save(p, "PNG", optimize=True)
        px = out.load()
        corners = [px[0, 0][3], px[TARGET_W - 1, 0][3], px[0, TARGET_H - 1][3], px[TARGET_W - 1, TARGET_H - 1][3]]
        a = out.getchannel("A")
        hist = a.histogram()
        alpha0 = hist[0] / (TARGET_W * TARGET_H) * 100
        size_kb = os.path.getsize(p) // 1024
        print(f"{p.name}: {TARGET_W}x{TARGET_H} RGBA corners={corners} alpha0={alpha0:.1f}% size={size_kb}KB")

    if args.preview:
        build_dark_preview(holo_dir, Path(args.preview))
        print(f"[cutout-holo-avatars] Dark preview saved to {args.preview}")


if __name__ == "__main__":
    main()
