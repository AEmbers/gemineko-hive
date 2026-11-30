"""
清理候选立绘 sister-b 的低 Alpha 雾底，居中留白并缩放到 1024×1024 透明 PNG，同时生成深/浅背景预览图。
"""

import argparse
from pathlib import Path
import numpy as np
from PIL import Image

DEFAULT_SRC = Path(
    r"C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/startup-candidates/sister-b.png"
)
DEFAULT_OUT = Path(r"d:/dev/gemineko-hive/assets/sprites/startup-twin-sister.png")
PREVIEW_DIR = Path(
    r"C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/startup-candidates"
)


def clean_alpha(rgba: np.ndarray, low_th: int, high_th: int) -> np.ndarray:
    """清理透明边缘雾底：低阈值以下置 0，高低阈值之间平滑重映射，保留星尘闪点。"""
    out = rgba.copy()
    alpha = out[:, :, 3].astype(np.float32)

    cleaned = np.zeros_like(alpha)
    mid_mask = (alpha >= low_th) & (alpha < high_th)
    high_mask = alpha >= high_th

    cleaned[mid_mask] = ((alpha[mid_mask] - low_th) / float(high_th - low_th)) * float(high_th)
    cleaned[high_mask] = alpha[high_mask]

    alpha_u8 = np.clip(np.round(cleaned), 0, 255).astype(np.uint8)
    out[:, :, 3] = alpha_u8
    # 完全透明像素 RGB 清零，避免双线性/LANCZOS 缩放渗出底色并优化 PNG 压缩体积
    out[alpha_u8 == 0, :3] = 0
    return out


def make_preview(fg: Image.Image, hex_color: str, dst: Path) -> None:
    """将透明前景图合成到纯色背景预览图上。"""
    rgb = tuple(int(hex_color.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    bg = Image.new("RGBA", fg.size, rgb + (255,))
    composed = Image.alpha_composite(bg, fg).convert("RGB")
    dst.parent.mkdir(parents=True, exist_ok=True)
    composed.save(dst, format="PNG", optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="清理双子姐姐立绘透明雾底并生成 1024px 正式资产")
    parser.add_argument("--src", type=Path, default=DEFAULT_SRC)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--low", type=int, default=12)
    parser.add_argument("--high", type=int, default=40)
    args = parser.parse_args()

    src_img = Image.open(args.src).convert("RGBA")
    arr = np.array(src_img)
    cleaned_arr = clean_alpha(arr, args.low, args.high)
    cleaned_img = Image.fromarray(cleaned_arr, mode="RGBA")

    # 居中放入 1254 / 0.92 ≈ 1363 透明方形画布，四周留约 4% 边距
    side = int(round(max(cleaned_img.size) / 0.92))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    offset_x = (side - cleaned_img.width) // 2
    offset_y = (side - cleaned_img.height) // 2
    canvas.paste(cleaned_img, (offset_x, offset_y))

    final_img = canvas.resize((1024, 1024), Image.Resampling.LANCZOS)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(args.out, format="PNG", optimize=True)

    # 输出清理与缩放后的 alpha 统计
    final_alpha = np.array(final_img)[:, :, 3]
    transparent_pct = float((final_alpha == 0).mean() * 100.0)
    semi_pct = float(((final_alpha > 0) & (final_alpha < 255)).mean() * 100.0)
    opaque_pct = float((final_alpha == 255).mean() * 100.0)
    size_bytes = args.out.stat().st_size

    dark_preview = PREVIEW_DIR / "sister-b-preview-dark.png"
    light_preview = PREVIEW_DIR / "sister-b-preview-light.png"
    make_preview(final_img, "#0B0E1C", dark_preview)
    make_preview(final_img, "#F4F7FF", light_preview)

    print(f"已输出立绘: {args.out} ({final_img.size[0]}x{final_img.size[1]}, {size_bytes / 1024:.1f} KiB)")
    print(f"Alpha 统计 (low={args.low}, high={args.high}): 全透明 {transparent_pct:.2f}% | 半透明 {semi_pct:.2f}% | 不透明 {opaque_pct:.2f}%")
    print(f"预览图: {dark_preview} | {light_preview}")


if __name__ == "__main__":
    main()
