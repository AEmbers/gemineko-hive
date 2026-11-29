#!/usr/bin/env python3
"""
从 assets/sprites/startup-twin-sister.png (1024x1024 RGBA) 提取极致清晰的
「纯白炽 + 蓝紫星辉」发光动漫线稿透明资产 (assets/sprites/startup-twin-sister-lineart.png)。
用于「纯黑星穹 × 双子线稿十字星芒点亮」启动动画。
"""

from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel

repo_root = Path(__file__).resolve().parents[2]
src_path = repo_root / 'assets' / 'sprites' / 'startup-twin-sister.png'
out_path = repo_root / 'assets' / 'sprites' / 'startup-twin-sister-lineart.png'
preview_path = repo_root / 'tmp' / 'startup-assets' / 'lineart-preview.png'
preview_path.parent.mkdir(parents=True, exist_ok=True)

im = Image.open(src_path).convert('RGBA')
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[:, :, :3]
alpha = arr[:, :, 3]

# 1. 多通道 Scharr/Sobel 边缘强度（兼顾亮度与色彩边界，避免彩色发丝与同亮度衣裙丢失细节）
gray = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

def grad_mag(ch):
    gx = sobel(ch, axis=1)
    gy = sobel(ch, axis=0)
    return np.hypot(gx, gy)

g_lum = grad_mag(gaussian_filter(gray, sigma=0.65))
g_r = grad_mag(gaussian_filter(rgb[:, :, 0], sigma=0.75))
g_g = grad_mag(gaussian_filter(rgb[:, :, 1], sigma=0.75))
g_b = grad_mag(gaussian_filter(rgb[:, :, 2], sigma=0.75))
g_alpha = grad_mag(gaussian_filter(alpha, sigma=0.6))

# DoG 暗线提取（专门把原画里纤细的二次元黑色/深蓝描边精确抠出来！）
blur_fine = gaussian_filter(gray, sigma=0.85)
blur_wide = gaussian_filter(gray, sigma=2.4)
dog_dark = np.clip(blur_wide - blur_fine, 0.0, 1.0)

# 融合梯度与暗线特征，只在有效人物区域内生效
raw_edge = np.maximum.reduce([
    g_lum * 0.85,
    np.maximum.reduce([g_r, g_g, g_b]) * 0.72,
    dog_dark * 4.2,
    g_alpha * 1.15,
])

mask = np.clip((alpha - 0.06) / 0.22, 0.0, 1.0)
raw_edge *= mask

# 归一化并应用 S 曲线锐化，去掉平缓阴影噪点、只留极清晰锐利线条
p985 = float(np.percentile(raw_edge[mask > 0.2], 98.5)) + 1e-6
norm_edge = np.clip(raw_edge / p985, 0.0, 1.0)
# 软阈值去噪：低于 0.14 的平缓面归零，主线条干净利落
line_core = np.clip((norm_edge - 0.13) / 0.62, 0.0, 1.0) ** 1.18

# 2. 轻微保留极淡的半透明星穹体色剪影（约 8% 靛紫微雾，让人物体积感更梦幻立体，像洛琪希爆款帧）
body_tint = mask * 0.11

# 3. 构造双层星辉 Bloom 辉光（近距紧致电光紫 + 远距柔焦冰蓝）
glow_near = gaussian_filter(line_core, sigma=2.6) * 1.15
glow_far = gaussian_filter(line_core, sigma=8.5) * 0.75

# 颜色分层合成（预乘叠加后转标准 RGBA，确保在任何深色背景边缘绝对干净无杂边）
# core: 纯白炽银白 (0.98, 0.98, 1.0)
# near: 梦幻紫蓝 (0.58, 0.56, 1.0)
# far : 冰晶星蓝 (0.36, 0.58, 0.98)
# body: 暗星靛紫 (0.34, 0.30, 0.68)
out_a = np.clip(
    line_core * 0.98 + glow_near * 0.68 + glow_far * 0.45 + body_tint,
    0.0,
    1.0,
)

# 颜色加权混合
w_core = line_core * 1.35
w_near = glow_near * 0.92
w_far = glow_far * 0.65
w_body = body_tint * 0.60
w_sum = w_core + w_near + w_far + w_body + 1e-6

out_r = np.clip((w_core * 0.99 + w_near * 0.64 + w_far * 0.38 + w_body * 0.36) / w_sum, 0.0, 1.0)
out_g = np.clip((w_core * 0.99 + w_near * 0.58 + w_far * 0.56 + w_body * 0.32) / w_sum, 0.0, 1.0)
out_b = np.clip((w_core * 1.00 + w_near * 1.00 + w_far * 1.00 + w_body * 0.74) / w_sum, 0.0, 1.0)

rgba_out = np.stack([out_r, out_g, out_b, out_a], axis=-1)
rgba_u8 = np.clip(np.round(rgba_out * 255.0), 0, 255).astype(np.uint8)
Image.fromarray(rgba_u8, mode='RGBA').save(out_path, optimize=True)

# 合成纯黑星穹预览图供人工视觉验收
bg = np.zeros_like(rgba_out)
bg[:, :, 0] = 3 / 255.0
bg[:, :, 1] = 5 / 255.0
bg[:, :, 2] = 11 / 255.0
bg[:, :, 3] = 1.0
comp_rgb = rgba_out[:, :, :3] * out_a[:, :, None] + bg[:, :, :3] * (1.0 - out_a[:, :, None])
comp_u8 = np.clip(np.round(comp_rgb * 255.0), 0, 255).astype(np.uint8)
Image.fromarray(comp_u8, mode='RGB').save(preview_path)

print(f'[gen-sister-lineart] Saved {out_path} ({out_path.stat().st_size} bytes) & preview {preview_path}')
