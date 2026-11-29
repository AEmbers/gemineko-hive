#!/usr/bin/env python3
"""
构建首页全屏巨型「侧身仰望星空哈基米」双层高保真星图资产（源自用户定稿参考图 A）：
1. 底层透明无损星轨与银河发流层（assets/sprites/home-constellation-trails.webp，1920×1080）：
   - 精准剥离深空纯黑底色为透明 Alpha 通道，100% 完整保留猫耳、呆毛、绝美侧颜、眼睫、
     四角星钻发饰、胸口星钻以及横扫全屏的幻彩银河发浪与星轨，深色模式 screen 叠加零黑边、
     浅色模式亦可自动滤镜着色；
2. 表层动态活星与天文几何骨架拓扑（src/cdp/home-constellation-map.mjs，1600×900 逻辑坐标）：
   - 精准采样 540+ 颗多星等炫彩活星（34 颗 1 等四角星钻光芒主星 + 150 颗 2 等炫彩节点星 +
     220 颗 3 等发海微星 + 140 颗深空远景繁星），在运行时错峰呼吸闪烁，并在启动动画落阵时
     同步共振点亮；
   - 构造精选天文几何星图骨架连线（Delaunay 受控过滤，突出星图几何美感而不杂乱）；
3. 渲染 1920×1080 纯全屏背景高保真图 + Antigravity 深色首页真实融合高保真图供验收。
"""

import json
import math
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial import Delaunay
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("d:/dev/gemineko-hive")
REF_A = Path(
    "C:/Users/Administrator/.gemini/antigravity/brain/"
    "59d631e5-1643-4a50-b33c-c2eb98a9c08e/"
    "home_constellation_ref_a_1795965294547.jpg"
)
TRAILS_WEBP_OUT = ROOT / "assets/sprites/home-constellation-trails.webp"
JS_OUT = ROOT / "src/cdp/home-constellation-map.mjs"

PREVIEW_PURE_OUT = Path(
    "C:/Users/Administrator/.gemini/antigravity/brain/"
    "59d631e5-1643-4a50-b33c-c2eb98a9c08e/"
    "home-constellation-pure-preview.png"
)
PREVIEW_HOME_OUT = Path(
    "C:/Users/Administrator/.gemini/antigravity/brain/"
    "59d631e5-1643-4a50-b33c-c2eb98a9c08e/"
    "home-constellation-hifi-preview.png"
)

PALETTE_HEX = [
    "#84C6FF",  # 0: 极光星蓝
    "#76ECFF",  # 1: 天青冰蓝
    "#C4A2FF",  # 2: 薰衣草星紫
    "#E298FF",  # 3: 梦幻紫罗兰
    "#FFA2D6",  # 4: 樱花星粉
    "#FFBCA8",  # 5: 珊瑚玫瑰金
    "#FFE49E",  # 6: 香槟暖星金
    "#8AF6D8",  # 7: 翡翠薄荷青
    "#FFD486",  # 8: 琥珀琉璃黄
    "#EAF2FF",  # 9: 月华虹彩白
]
PALETTE_RGB = np.array(
    [[int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)] for h in PALETTE_HEX],
    dtype=np.float32,
)

# =====================================================================
# 1. 提取 1920×1080 透明底星轨与幻彩银河发流层（零黑底灰雾，纯净发光）
# =====================================================================
RW, RH = 1920, 1080
img_hd = Image.open(REF_A).convert("RGB").resize((RW, RH), Image.Resampling.LANCZOS)
rgb_hd = np.array(img_hd, dtype=np.float32)

# 估算背景暗基色（参考图 A 暗部约 RGB(6, 10, 26)）
bg_floor = np.array([7.0, 11.0, 28.0], dtype=np.float32)
delta = np.clip(rgb_hd - bg_floor[None, None, :], 0.0, 255.0)
max_d = delta.max(axis=2)

# 用平滑黑电平抠出极干净的发光 Alpha（压掉暗背景残雾，完整保住纤细星轨、发丝与极光）
alpha_f = np.clip((max_d - 8.0) / 185.0, 0.0, 1.0)
# 温和 gamma 提亮细线条与极光发丝的可读性，同时保持纯黑区域完全透明
alpha_f = np.power(alpha_f, 0.78)
# 反推非预乘高纯度发光 RGB，避免边缘暗灰发脏
out_rgb = np.zeros_like(rgb_hd)
nz = alpha_f > 0.008
out_rgb[nz] = np.clip(delta[nz] / np.maximum(0.28, alpha_f[nz, None]), 0.0, 255.0)
# 轻微提亮星光色彩通透度
out_rgb = np.clip(out_rgb * 1.08, 0.0, 255.0)

# 四周边缘极轻柔渐隐（仅最外 24px 防止在非 16:9 极端视口边缘切硬边）
edge_mask = np.ones((RH, RW), dtype=np.float32)
fade_x = 18
fade_y = 14
for i in range(fade_x):
    t = i / fade_x
    edge_mask[:, i] *= t
    edge_mask[:, RW - 1 - i] *= t
for j in range(fade_y):
    t = j / fade_y
    edge_mask[j, :] *= t
    # 底部保留发丝胸口饱满延伸，不刻意淡出
alpha_u8 = np.clip(alpha_f * edge_mask * 255.0, 0, 255).astype(np.uint8)

rgba_trails = np.dstack([out_rgb.astype(np.uint8), alpha_u8])
trails_pil = Image.fromarray(rgba_trails, mode="RGBA")
TRAILS_WEBP_OUT.parent.mkdir(parents=True, exist_ok=True)
trails_pil.save(TRAILS_WEBP_OUT, format="WEBP", quality=88, method=6)
print(f"Saved {TRAILS_WEBP_OUT} ({TRAILS_WEBP_OUT.stat().st_size:,} bytes)")

# =====================================================================
# 2. 在 1600×900 逻辑坐标系采样 540+ 颗原位炫彩活星与精选天文骨架连线
# =====================================================================
VW, VH = 1600, 900
img_v = img_hd.resize((VW, VH), Image.Resampling.LANCZOS)
rgb_v = np.array(img_v, dtype=np.float32)
lum_v = 0.2126 * rgb_v[:, :, 0] + 0.7152 * rgb_v[:, :, 1] + 0.0722 * rgb_v[:, :, 2]
sat_v = (rgb_v.max(axis=2) - rgb_v.min(axis=2)) / np.maximum(1.0, rgb_v.max(axis=2))


def sample_color_idx(x: float, y: float, radius: int = 6) -> int:
    ix, iy = int(round(x)), int(round(y))
    x0, x1 = max(0, ix - radius), min(VW, ix + radius + 1)
    y0, y1 = max(0, iy - radius), min(VH, iy + radius + 1)
    patch = rgb_v[y0:y1, x0:x1].reshape(-1, 3)
    p_lum = lum_v[y0:y1, x0:x1].reshape(-1)
    p_sat = sat_v[y0:y1, x0:x1].reshape(-1)
    if patch.shape[0] == 0:
        return 9
    w = np.clip((p_lum - 24.0) / 180.0, 0.05, 1.0) * (0.4 + 2.1 * p_sat)
    mean_rgb = (patch * w[:, None]).sum(axis=0) / max(1e-5, w.sum())
    mx, mn = float(mean_rgb.max()), float(mean_rgb.min())
    if mx > 218 and (mx - mn) < 22:
        return 9
    boosted = np.clip(mean_rgb * (245.0 / max(1.0, mx)), 0, 255)
    return int(np.argmin(np.linalg.norm(PALETTE_RGB - boosted[None, :], axis=1)))


lum_s = cv2.GaussianBlur(lum_v, (0, 0), 1.6)
dil = cv2.dilate(lum_s, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
is_peak = (lum_s >= dil - 0.5) & (lum_s > 118.0)
py_list, px_list = np.where(is_peak)
peak_vals = lum_s[py_list, px_list]

rng = np.random.default_rng(20261129)
stars = []  # [x, y, tier(1..4), colorIdx, r, phase]

# Tier 1: 30 颗最璀璨 1 等星钻主锚星（精确落在猫耳尖、四角星发饰、胸口星钻、右上仰望双星团等）
for idx in np.argsort(-peak_vals):
    x, y, val = float(px_list[idx]), float(py_list[idx]), float(peak_vals[idx])
    if val < 172.0:
        break
    if all(math.hypot(x - s[0], y - s[1]) >= 40.0 for s in stars):
        cidx = sample_color_idx(x, y, radius=9)
        r = round(float(2.4 + min(2.0, (val - 172.0) / 42.0)), 2)
        stars.append([round(x, 1), round(y, 1), 1, cidx, r, round(float(rng.uniform(0, 6.28)), 2)])
        if len(stars) >= 32:
            break

# Tier 2: 150 颗 2 等亮星（沿高光星轨与发浪主峰分布）
for idx in np.argsort(-peak_vals):
    x, y, val = float(px_list[idx]), float(py_list[idx]), float(peak_vals[idx])
    if all(math.hypot(x - s[0], y - s[1]) >= 22.0 for s in stars):
        cidx = sample_color_idx(x, y, radius=6)
        r = round(float(1.35 + rng.uniform(0.0, 0.75)), 2)
        stars.append([round(x, 1), round(y, 1), 2, cidx, r, round(float(rng.uniform(0, 6.28)), 2)])
        if sum(1 for s in stars if s[2] == 2) >= 150:
            break

# Tier 3: 240 颗 3 等多彩细星（沿发丝银河与轮廓分布，形成无数闪烁星尘）
hair_prob = np.clip((lum_v - 22.0) / 140.0, 0.0, 1.0) ** 1.3
hair_prob = np.where(lum_v > 25.0, hair_prob, 0.0)
flat_p = hair_prob.reshape(-1)
flat_p /= flat_p.sum()
sampled_idx = rng.choice(flat_p.size, size=2400, replace=False, p=flat_p)
t3_count = 0
for flat_i in sampled_idx:
    y, x = divmod(int(flat_i), VW)
    if all(math.hypot(x - s[0], y - s[1]) >= 14.0 for s in stars):
        cidx = sample_color_idx(x, y, radius=4)
        r = round(float(0.85 + rng.uniform(0.0, 0.55)), 2)
        stars.append([float(x), float(y), 3, cidx, r, round(float(rng.uniform(0, 6.28)), 2)])
        t3_count += 1
        if t3_count >= 240:
            break

# Tier 4: 150 颗深空远景繁星（铺满全画布，营造深邃无垠宇宙）
t4_count = 0
for _ in range(1400):
    x = float(rng.uniform(10, VW - 10))
    y = float(rng.uniform(10, VH - 10))
    if all(math.hypot(x - s[0], y - s[1]) >= 18.0 for s in stars):
        cidx = int(rng.choice([0, 1, 2, 4, 6, 9], p=[0.24, 0.16, 0.18, 0.10, 0.12, 0.20]))
        r = round(float(0.60 + rng.uniform(0.0, 0.55)), 2)
        stars.append([round(x, 1), round(y, 1), 4, cidx, r, round(float(rng.uniform(0, 6.28)), 2)])
        t4_count += 1
        if t4_count >= 150:
            break

# 构造精选天文几何星图连线（仅在 Tier 1 + 前 65 颗 Tier 2 之间，通过中点亮度验证，只连在发光发浪/轮廓内部的优雅星轨！）
anchor_idx = [i for i, s in enumerate(stars) if s[2] == 1] + [i for i, s in enumerate(stars) if s[2] == 2][:65]
anchor_pts = np.array([[stars[i][0], stars[i][1]] for i in anchor_idx], dtype=np.float32)
tri = Delaunay(anchor_pts)
edge_set = set()
edges = []
for simplex in tri.simplices:
    for a_k, b_k in ((0, 1), (1, 2), (2, 0)):
        u, v = anchor_idx[int(simplex[a_k])], anchor_idx[int(simplex[b_k])]
        if u > v:
            u, v = v, u
        if (u, v) in edge_set:
            continue
        edge_set.add((u, v))
        x1, y1 = stars[u][0], stars[u][1]
        x2, y2 = stars[v][0], stars[v][1]
        d = math.hypot(x2 - x1, y2 - y1)
        if d < 28.0 or d > 175.0:
            continue
        # 采样连线路径平均亮度，只保留真正沿着哈基米星体/长发/星团内部的优雅几何连线
        ts = np.linspace(0.15, 0.85, 7)
        xs_s = np.clip((x1 + (x2 - x1) * ts).astype(np.int32), 0, VW - 1)
        ys_s = np.clip((y1 + (y2 - y1) * ts).astype(np.int32), 0, VH - 1)
        path_lum = float(lum_v[ys_s, xs_s].mean())
        min_lum = float(lum_v[ys_s, xs_s].min())
        if path_lum > 34.0 and min_lum > 18.0:
            edges.append([u, v])

print(
    f"Live stars: {len(stars)} (T1={sum(1 for s in stars if s[2]==1)}, "
    f"T2={sum(1 for s in stars if s[2]==2)}, T3={sum(1 for s in stars if s[2]==3)}, "
    f"T4={sum(1 for s in stars if s[2]==4)}), Constellation geometric edges: {len(edges)}"
)

payload = {
    "vw": VW,
    "vh": VH,
    "palette": PALETTE_HEX,
    "stars": stars,
    "edges": edges,
}
js_text = (
    "/**\n"
    " * @file 首页全屏巨型「侧身仰望星空哈基米」活星与几何星轨拓扑（源自参考图 A）。\n"
    " * 与 assets/sprites/home-constellation-trails.webp 1:1 像素对齐叠加，\n"
    " * 提供 570+ 颗错峰闪烁炫彩星辰、光学四芒星钻与受控天文几何连线。\n"
    " */\n\n"
    f"export const HOME_CONSTELLATION_MAP = Object.freeze({json.dumps(payload, separators=(',', ':'))});\n"
)
JS_OUT.write_text(js_text, encoding="utf-8")
print(f"Wrote {JS_OUT} ({len(js_text):,} bytes)")

# =====================================================================
# 3. 高保真合成 1920×1080 实机验收图（纯全屏星图 + 真实深色首页 UI 合成）
# =====================================================================
def render_final_preview(with_home_ui: bool) -> Image.Image:
    sx, sy = RW / VW, RH / VH
    # Antigravity 深色首页深空渐变底板
    yy, xx = np.mgrid[0:RH, 0:RW].astype(np.float32)
    dx = (xx / RW - 0.58) * 1.25
    dy = (yy / RH - 0.36) * 1.25
    rad = np.sqrt(dx * dx + dy * dy)
    bg = np.zeros((RH, RW, 3), dtype=np.float32)
    bg[:, :, 0] = np.clip(7.0 + 11.0 * np.exp(-rad * 1.6), 0, 255)
    bg[:, :, 1] = np.clip(9.0 + 14.0 * np.exp(-rad * 1.5), 0, 255)
    bg[:, :, 2] = np.clip(21.0 + 28.0 * np.exp(-rad * 1.4), 0, 255)

    # Screen 混合模式叠加透明无损星轨与银河发流层（模拟浏览器 mix-blend-mode: screen）
    t_rgb = out_rgb * (alpha_f[:, :, None] * edge_mask[:, :, None]) * (0.72 if with_home_ui else 0.96)
    comp = 255.0 - (255.0 - bg) * (255.0 - np.clip(t_rgb, 0, 255)) / 255.0
    base = Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8), mode="RGB").convert("RGBA")

    # 叠加表层天文几何连线 + 572 颗璀璨动态活星
    edge_layer = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
    star_glow = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
    star_core = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
    de = ImageDraw.Draw(edge_layer)
    dsg = ImageDraw.Draw(star_glow)
    dsc = ImageDraw.Draw(star_core)

    op_mul = 0.78 if with_home_ui else 1.0

    for u, v in edges:
        x1, y1 = stars[u][0] * sx, stars[u][1] * sy
        x2, y2 = stars[v][0] * sx, stars[v][1] * sy
        col = tuple(int(c) for c in PALETTE_RGB[stars[u][3]])
        de.line((x1, y1, x2, y2), fill=(col[0], col[1], col[2], int(72 * op_mul)), width=1)

    for x, y, tier, cidx, r, _ in stars:
        px, py = x * sx, y * sy
        col = tuple(int(c) for c in PALETTE_RGB[cidx])
        if tier == 1:
            hr = r * 4.5
            dsg.ellipse((px - hr, py - hr, px + hr, py + hr), fill=(col[0], col[1], col[2], int(135 * op_mul)))
            arm = r * 7.6
            arm_in = r * 0.52
            poly = [
                (px, py - arm), (px + arm_in, py - arm_in),
                (px + arm, py), (px + arm_in, py + arm_in),
                (px, py + arm), (px - arm_in, py + arm_in),
                (px - arm, py), (px - arm_in, py - arm_in),
            ]
            dsc.polygon(poly, fill=(col[0], col[1], col[2], int(210 * op_mul)))
            arm_w = arm * 0.56
            arm_wi = arm_in * 0.7
            poly_w = [
                (px, py - arm_w), (px + arm_wi, py - arm_wi),
                (px + arm_w, py), (px + arm_wi, py + arm_wi),
                (px, py + arm_w), (px - arm_wi, py + arm_wi),
                (px - arm_w, py), (px - arm_wi, py - arm_wi),
            ]
            dsc.polygon(poly_w, fill=(255, 255, 255, int(245 * op_mul)))
            cr = r * 0.9
            dsc.ellipse((px - cr, py - cr, px + cr, py + cr), fill=(255, 255, 255, int(255 * op_mul)))
        elif tier == 2:
            hr = r * 3.0
            dsg.ellipse((px - hr, py - hr, px + hr, py + hr), fill=(col[0], col[1], col[2], int(95 * op_mul)))
            arm = r * 3.2
            dsc.line((px - arm, py, px + arm, py), fill=(col[0], col[1], col[2], int(145 * op_mul)), width=1)
            dsc.line((px, py - arm, px, py + arm), fill=(col[0], col[1], col[2], int(145 * op_mul)), width=1)
            cr = r * 0.9
            dsc.ellipse((px - cr, py - cr, px + cr, py + cr), fill=(255, 255, 255, int(235 * op_mul)))
        elif tier == 3:
            hr = r * 2.1
            dsg.ellipse((px - hr, py - hr, px + hr, py + hr), fill=(col[0], col[1], col[2], int(65 * op_mul)))
            cr = max(0.85, r * 0.85)
            dsc.ellipse(
                (px - cr, py - cr, px + cr, py + cr),
                fill=(min(255, col[0] + 55), min(255, col[1] + 55), min(255, col[2] + 55), int(205 * op_mul)),
            )
        else:
            cr = max(0.75, r * 0.85)
            dsc.ellipse((px - cr, py - cr, px + cr, py + cr), fill=(col[0], col[1], col[2], int(150 * op_mul)))

    star_glow = star_glow.filter(ImageFilter.GaussianBlur(radius=4.0))
    base = Image.alpha_composite(base, edge_layer)
    base = Image.alpha_composite(base, star_glow)
    base = Image.alpha_composite(base, star_core)

    if with_home_ui:
        # 居中悬浮真实首页星钻 + 玻璃输入框（真实还原 Antigravity 深色首页布局）
        ui = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
        du = ImageDraw.Draw(ui)
        gem_path = ROOT / "assets/sprites/home-star-gem-dark.png"
        if gem_path.exists():
            gem = Image.open(gem_path).convert("RGBA").resize((190, 190), Image.Resampling.LANCZOS)
            gx = (RW - 190) // 2
            gy = int(RH * 0.23)
            halo = Image.new("RGBA", (RW, RH), (0, 0, 0, 0))
            dh = ImageDraw.Draw(halo)
            dh.ellipse((gx - 56, gy - 56, gx + 246, gy + 246), fill=(116, 178, 255, 62))
            halo = halo.filter(ImageFilter.GaussianBlur(radius=40))
            base = Image.alpha_composite(base, halo)
            ui.paste(gem, (gx, gy), gem)
        # 磨砂玻璃输入框
        bx0, by0, bx1, by1 = RW // 2 - 410, int(RH * 0.58), RW // 2 + 410, int(RH * 0.58) + 124
        du.rounded_rectangle((bx0, by0, bx1, by1), radius=20, fill=(11, 15, 34, 178), outline=(148, 163, 255, 96), width=2)
        base = Image.alpha_composite(base, ui)

    return base.convert("RGB")


render_final_preview(with_home_ui=False).save(PREVIEW_PURE_OUT, optimize=True)
render_final_preview(with_home_ui=True).save(PREVIEW_HOME_OUT, optimize=True)
print("Saved final hi-fi previews:", PREVIEW_PURE_OUT, PREVIEW_HOME_OUT)
