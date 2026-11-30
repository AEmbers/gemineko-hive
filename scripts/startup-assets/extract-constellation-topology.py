#!/usr/bin/env python3
"""
构建「一明一暗 · 双层立体」史诗哈基米星座拓扑：
- 明层（kind=2，饱满主体大骨架）：~125 颗 1/2 等明亮主星 × ~185 条高亮立体结构星轨，
  通过人体/长发/星晶匣/衣袖/双腿/猫尾的饱满受控三角化（Delaunay 轮廓裁剪 + 核心语义主脊），
  撑起极其饱满、气势磅礴的 3D 立体大骨架，彻底解决之前大骨架太少太单薄的问题；
- 暗层（kind=1/0，柔和边缘小骨架）：保留 OpenCV 提取的 ~320 颗边缘轮廓星 × ~360 条纤细柔暗轮廓星丝，
  退居半层衬托明亮大骨架，形成惊艳的「一明一暗」3D 浮雕立体感！
"""
import colorsys
import json
import math
from collections import deque
from pathlib import Path
import cv2
import numpy as np
from scipy.spatial import Delaunay
from PIL import Image, ImageDraw

ROOT = Path("d:/dev/gemineko-hive")
DST_SISTER = ROOT / "assets/sprites/startup-twin-sister.png"
DST_LINEART = ROOT / "assets/sprites/startup-twin-sister-lineart.png"
REVIEW_OUT = Path("C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/pv-review/constellation-layered-verify.png")
TOPO_OUT = ROOT / "tmp/startup-assets/constellation-topology.json"
JS_MAP_OUT = ROOT / "src/cdp/startup-constellation-map.mjs"

# 10 色哈基米天文炫彩星光调色盘（高明度克制粉彩，白热星核+炫彩晕边，绝非低级霓虹）
STAR_PALETTE = [
    (132, 198, 255),  # 0: 极光星蓝
    (118, 236, 255),  # 1: 天青冰蓝
    (196, 162, 255),  # 2: 薰衣草星紫
    (226, 152, 255),  # 3: 梦幻紫罗兰
    (255, 162, 214),  # 4: 樱花星粉
    (255, 188, 168),  # 5: 珊瑚玫瑰金
    (255, 228, 158),  # 6: 香槟暖星金
    (138, 246, 216),  # 7: 翡翠薄荷青
    (255, 212, 134),  # 8: 琥珀琉璃黄
    (234, 242, 255),  # 9: 月华虹彩白
]

src_pil = Image.open(DST_SISTER).convert("RGBA")
line_pil = Image.open(DST_LINEART).convert("RGBA")
W, H = src_pil.size
src_rgba = np.array(src_pil)
alpha_u8 = src_rgba[:, :, 3]
line_u8 = np.array(line_pil)[:, :, 3]
line_f = line_u8.astype(np.float32) / 255.0


def resample_polyline(pts, closed=False, min_seg=26.0, max_seg=54.0):
    if len(pts) < 2:
        return pts
    merged = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - merged[-1][0], p[1] - merged[-1][1]) >= min_seg:
            merged.append(p)
    if closed and len(merged) > 2:
        if math.hypot(merged[0][0] - merged[-1][0], merged[0][1] - merged[-1][1]) < min_seg * 0.75:
            merged.pop()
    if len(merged) < 2:
        return merged
    out = []
    n = len(merged)
    seg_cnt = n if closed else (n - 1)
    for i in range(seg_cnt):
        a = merged[i]
        b = merged[(i + 1) % n]
        out.append(a)
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        if d > max_seg:
            steps = int(math.ceil(d / max_seg))
            for s in range(1, steps):
                f = s / steps
                out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    if not closed:
        out.append(merged[-1])
    return out


def snap_to_strong_edge(nx, ny, radius=10):
    px = int(round(nx * (W - 1)))
    py = int(round(ny * (H - 1)))
    x0, x1 = max(0, px - radius), min(W, px + radius + 1)
    y0, y1 = max(0, py - radius), min(H, py + radius + 1)
    patch = line_f[y0:y1, x0:x1]
    if patch.size == 0 or float(patch.max()) < 0.18:
        return nx * W, ny * H
    yy, xx = np.mgrid[y0:y1, x0:x1]
    dist = np.hypot(xx - px, yy - py) / max(1.0, radius)
    idx = int(np.argmax(patch - dist * 0.30))
    sy, sx = divmod(idx, patch.shape[1])
    return float(x0 + sx), float(y0 + sy)


# ====================================================================
# 第一层（明层）：饱满立体主体大骨架（~115 颗亮主星 × ~185 条明亮主星轨）
# ====================================================================
# 1.1 先放入 56 颗手工精校的核心灵魂骨架点（确保猫耳/发饰/侧颜/星晶匣/双发/袖/腿/尾 100% 精准）
soul_anchors_norm = [
    # 猫耳 & 发饰 & 头顶（0..11）
    (0.5778, 0.014, 1),  # 0: 右猫耳尖（启明星！）
    (0.532, 0.088, 1),   # 1: 右猫耳左缘
    (0.616, 0.085, 2),   # 2: 右猫耳右缘
    (0.625, 0.128, 1),   # 3: 四角星发饰中心
    (0.668, 0.068, 2),   # 4: 发髻顶
    (0.708, 0.125, 1),   # 5: 发髻外缘
    (0.672, 0.184, 2),   # 6: 发饰下垂星
    (0.492, 0.092, 2),   # 7: 头顶中心
    (0.465, 0.036, 1),   # 8: 呆毛顶
    (0.448, 0.118, 2),   # 9: 左猫耳根
    (0.392, 0.128, 1),   # 10: 左猫耳尖
    (0.432, 0.184, 2),   # 11: 左猫耳下缘
    # 侧颜 & 颈饰 & 立体星晶匣（12..22）
    (0.562, 0.228, 1),   # 12: 柔美眼角/侧颜
    (0.625, 0.256, 2),   # 13: 颈饰星结
    (0.479, 0.194, 1),   # 14: 晶匣顶角
    (0.296, 0.372, 1),   # 15: 晶匣左角
    (0.662, 0.346, 1),   # 16: 晶匣右角
    (0.490, 0.496, 1),   # 17: 晶匣底角
    (0.486, 0.342, 1),   # 18: 晶匣中心沉睡小妹妹星核
    (0.388, 0.282, 2),   # 19: 晶匣左上棱
    (0.572, 0.272, 2),   # 20: 晶匣右上棱
    (0.394, 0.434, 2),   # 21: 晶匣左下棱
    (0.580, 0.422, 2),   # 22: 晶匣右下棱
    # 左侧彩虹羽翼长发与星纱袖（23..32）
    (0.360, 0.236, 2),   # 23
    (0.258, 0.272, 1),   # 24
    (0.145, 0.335, 1),   # 25
    (0.068, 0.445, 1),   # 26
    (0.065, 0.568, 2),   # 27
    (0.145, 0.642, 1),   # 28
    (0.098, 0.785, 1),   # 29
    (0.228, 0.545, 2),   # 30
    (0.195, 0.438, 2),   # 31: 左发中层枢纽
    (0.265, 0.458, 2),   # 32: 左袖中层枢纽
    # 右侧彩虹长发与星纱大衣袖（33..42）
    (0.752, 0.215, 1),   # 33
    (0.875, 0.268, 1),   # 34
    (0.945, 0.382, 1),   # 35
    (0.922, 0.505, 2),   # 36
    (0.822, 0.542, 1),   # 37
    (0.905, 0.658, 1),   # 38
    (0.828, 0.782, 1),   # 39
    (0.728, 0.628, 1),   # 40
    (0.798, 0.375, 2),   # 41: 右发中层枢纽
    (0.732, 0.468, 2),   # 42: 右臂星纱中层枢纽
    # 躯干 + 蜷起双腿 + 蝴蝶结短靴 + 彩虹大猫尾（43..55）
    (0.322, 0.518, 1),   # 43: 左膝弧顶
    (0.415, 0.556, 2),   # 44: 右膝弧顶
    (0.342, 0.665, 1),   # 45: 大腿下缘
    (0.495, 0.658, 1),   # 46: 腿环星坠
    (0.618, 0.668, 1),   # 47: 裙摆蕾丝
    (0.708, 0.775, 2),   # 48: 右下飘带
    (0.582, 0.905, 1),   # 49: 右下飘带尾尖
    (0.435, 0.805, 1),   # 50: 短靴蝴蝶结
    (0.515, 0.942, 1),   # 51: 鞋尖主星
    (0.242, 0.708, 1),   # 52: 彩虹猫尾上弧
    (0.145, 0.805, 1),   # 53: 猫尾外弧顶
    (0.195, 0.925, 1),   # 54: 猫尾下弧
    (0.362, 0.958, 1),   # 55: 彩虹猫尾尖
]

macro_pts = []  # (x_px, y_px, tier)
for nx, ny, tier in soul_anchors_norm:
    px, py = snap_to_strong_edge(nx, ny, radius=9)
    macro_pts.append([px, py, tier])

# 1.2 在人物主体内部与强骨架边缘再按 76px 泊松盘均匀补足 ~62 颗大骨架主星（共 ~118 颗明层大骨架星！）
rng = np.random.default_rng(2029)
# 优先采样真实高强度线稿节点，同时覆盖主体内部立体体块
cand_y, cand_x = np.where((line_u8 > 95) & (alpha_u8 > 55))
scores = line_f[cand_y, cand_x] + rng.uniform(0, 0.20, size=len(cand_x))
for idx in np.argsort(-scores):
    px, py = float(cand_x[idx]), float(cand_y[idx])
    if all(math.hypot(px - mx, py - my) >= 72.0 for mx, my, _ in macro_pts):
        tier = 1 if (len(macro_pts) % 3 == 0 and all(math.hypot(px - mx, py - my) >= 92.0 for mx, my, t in macro_pts if t == 1)) else 2
        macro_pts.append([px, py, tier])
        if len(macro_pts) >= 118:
            break

# 1.3 对这 118 颗明层大骨架星做「受控 Delaunay 立体星座三角网 + 轮廓裁剪」，
# 自动生成极其均衡饱满、充满 3D 雕塑立体感的 ~190 条明亮主体大骨架星轨（每条长度控制在 48~148px，彻底杜绝穿空长废线！）
pts_arr = np.array([[p[0], p[1]] for p in macro_pts], dtype=np.float64)
tri = Delaunay(pts_arr)
macro_edge_cands = {}

def check_macro_edge_inside(pa, pb):
    """检查大骨架边沿途必须走在人物实体内部（绝不跨越外部透明夜空），且不能过长。"""
    d = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
    if d < 28.0 or d > 152.0:
        return False, 0.0
    hits = 0
    edge_sum = 0.0
    for frac in (0.18, 0.35, 0.50, 0.65, 0.82):
        mx = int(round(pa[0] + (pb[0] - pa[0]) * frac))
        my = int(round(pa[1] + (pb[1] - pa[1]) * frac))
        mx = min(W - 1, max(0, mx))
        my = min(H - 1, max(0, my))
        if alpha_u8[my, mx] < 24:
            return False, 0.0
        x0, x1 = max(0, mx - 3), min(W, mx + 4)
        y0, y1 = max(0, my - 3), min(H, my + 4)
        edge_sum += float(line_f[y0:y1, x0:x1].max())
        hits += 1
    return True, edge_sum / max(1, hits)

for simplex in tri.simplices:
    for u_i, v_i in ((simplex[0], simplex[1]), (simplex[1], simplex[2]), (simplex[2], simplex[0])):
        a, b = min(int(u_i), int(v_i)), max(int(u_i), int(v_i))
        if (a, b) in macro_edge_cands:
            continue
        ok, hit = check_macro_edge_inside(macro_pts[a], macro_pts[b])
        if ok:
            d = math.hypot(macro_pts[a][0] - macro_pts[b][0], macro_pts[a][1] - macro_pts[b][1])
            # 优先保留：贴合真实线条 + 长度适中(60~120px)构成优雅星座立体多面体的边
            score = hit * 1.15 - abs(d - 88.0) / 160.0
            macro_edge_cands[(a, b)] = score

# 确保核心语义脊梁（双猫耳、发饰、立体星晶匣四棱+中心辐射、腿部与猫尾主干）100% 强制入选明层大骨架
must_macro = [
    (0, 1), (0, 2), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (3, 6),
    (1, 7), (7, 8), (8, 9), (9, 10), (10, 11), (11, 9), (7, 9),
    (3, 12), (12, 13), (12, 14),
    (14, 19), (19, 15), (14, 20), (20, 16), (15, 21), (21, 17), (16, 22), (22, 17),
    (14, 18), (15, 18), (16, 18), (17, 18),
    (43, 44), (43, 45), (45, 46), (46, 50), (50, 51),
    (52, 53), (53, 54), (54, 55), (55, 51),
]
macro_edges = set()
macro_deg = [0] * len(macro_pts)

def add_macro_edge(a, b):
    k = (min(a, b), max(a, b))
    if k in macro_edges:
        return False
    macro_edges.add(k)
    macro_deg[a] += 1
    macro_deg[b] += 1
    return True

for a, b in must_macro:
    add_macro_edge(a, b)

# 从 Delaunay 候选边按美感评分精选，控制单节点度数 <= 5（避免局部变成密密麻麻黑团，保持通透立体多面体！）
sorted_macro = sorted(macro_edge_cands.items(), key=lambda kv: kv[1], reverse=True)
for (a, b), sc in sorted_macro:
    if len(macro_edges) >= 195:
        break
    if macro_deg[a] >= 5 or macro_deg[b] >= 5:
        continue
    add_macro_edge(a, b)

# 确保每颗明层主星至少连 2 条明亮大骨架边（无孤立点）
for i in range(len(macro_pts)):
    if macro_deg[i] < 2:
        cands_i = [((a, b), sc) for (a, b), sc in sorted_macro if a == i or b == i]
        for (a, b), _ in cands_i:
            add_macro_edge(a, b)
            if macro_deg[i] >= 2:
                break

print(f"[Layer 1 - Bright Macro Skeleton] {len(macro_pts)} main stars, {len(macro_edges)} bright macro edges")

# ====================================================================
# 第二层（暗层）：柔和精细边缘轮廓小骨架（沿真实外轮廓 + 细腻发丝/衣褶曲线）
# ====================================================================
mask_body = (alpha_u8 > 42).astype(np.uint8) * 255
mask_body = cv2.morphologyEx(mask_body, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
contours, _ = cv2.findContours(mask_body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
contours = sorted(contours, key=cv2.contourArea, reverse=True)

micro_polylines = []  # (pts, closed, kind)  kind: 1=主外轮廓暗星丝, 0=内部精致暗星丝
for cnt in contours[:3]:
    if cv2.arcLength(cnt, True) < 120:
        continue
    approx = cv2.approxPolyDP(cnt, 4.0, True)
    pts = resample_polyline([(float(p[0][0]), float(p[0][1])) for p in approx], closed=True, min_seg=26.0, max_seg=52.0)
    if len(pts) >= 4:
        micro_polylines.append((pts, True, 1))

# 内部细腻边缘暗星丝
inner_mask = cv2.erode(mask_body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
gray = cv2.cvtColor(src_rgba[:, :, :3], cv2.COLOR_RGB2GRAY)
canny = cv2.Canny(cv2.GaussianBlur(gray, (3, 3), 0.9), 48, 128)
strong_line = (line_u8 > 128).astype(np.uint8) * 255
inner_edges = cv2.bitwise_and(cv2.bitwise_or(canny, strong_line), inner_mask)
inner_edges = cv2.morphologyEx(inner_edges, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))

img_b = (inner_edges > 0).astype(np.uint8)
skel = np.zeros_like(img_b)
elem = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
work = img_b.copy()
for _ in range(18):
    er = cv2.erode(work, elem)
    skel = cv2.bitwise_or(skel, cv2.subtract(work, cv2.dilate(er, elem)))
    work = er
    if cv2.countNonZero(work) == 0:
        break

ys, xs = np.where(skel > 0)
skel_set = set(zip(xs.tolist(), ys.tolist()))
visited = set()
nbr8 = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]
def deg_s(pt):
    return sum(1 for dx, dy in nbr8 if (pt[0] + dx, pt[1] + dy) in skel_set)

raw_chains = []
for start in sorted(skel_set, key=lambda p: (deg_s(p) != 1, p[1], p[0])):
    if start in visited:
        continue
    ch = [start]
    visited.add(start)
    cur = start
    prev_dir = None
    while True:
        cands = []
        for dx, dy in nbr8:
            nxt = (cur[0] + dx, cur[1] + dy)
            if nxt in skel_set and nxt not in visited:
                dot = 0.0
                if prev_dir is not None:
                    dl = math.hypot(dx, dy)
                    dot = (dx / dl) * prev_dir[0] + (dy / dl) * prev_dir[1]
                cands.append((dot, nxt, dx, dy))
        if not cands:
            break
        cands.sort(key=lambda it: it[0], reverse=True)
        _, nxt, dx, dy = cands[0]
        dl = math.hypot(dx, dy)
        prev_dir = (dx / dl, dy / dl)
        visited.add(nxt)
        ch.append(nxt)
        cur = nxt
    if len(ch) >= 28:
        raw_chains.append(ch)

raw_chains.sort(key=len, reverse=True)
for ch in raw_chains[:95]:
    arr = np.array(ch, dtype=np.float32).reshape(-1, 1, 2)
    approx = cv2.approxPolyDP(arr, 3.8, False)
    pts = resample_polyline([(float(p[0][0]), float(p[0][1])) for p in approx], closed=False, min_seg=25.0, max_seg=54.0)
    if len(pts) >= 2:
        micro_polylines.append((pts, False, 0))

# ====================================================================
# 合并明暗双层星图（大骨架星在索引 0..M-1，边缘小星自动吸附近邻大骨架节点自然衔接！）
# ====================================================================
all_stars = [[p[0], p[1], p[2]] for p in macro_pts]  # [x_px, y_px, tier(1/2/3/4)]
all_edges = {}  # (a, b) -> kind (2=明层大骨架, 1=暗层外轮廓小骨架, 0=暗层内轮廓星丝)

for a, b in macro_edges:
    all_edges[(a, b)] = 2

def add_micro_vertex(x, y, kind):
    # 若紧贴明层大骨架星（<= 22px）则直接汇合，让小骨架像银丝一样自然锚固在大骨架节点上！
    for i in range(len(macro_pts)):
        if math.hypot(all_stars[i][0] - x, all_stars[i][1] - y) <= 22.0:
            return i
    # 合并过近的小骨架星（<= 19px）
    for i in range(len(macro_pts), len(all_stars)):
        if math.hypot(all_stars[i][0] - x, all_stars[i][1] - y) <= 19.0:
            if kind == 1:
                all_stars[i][2] = min(all_stars[i][2], 3)
            return i
    all_stars.append([x, y, 3 if kind == 1 else 4])
    return len(all_stars) - 1

for pts, closed, kind in micro_polylines:
    ids = [add_micro_vertex(x, y, kind) for x, y in pts]
    n = len(ids)
    seg_cnt = n if closed else (n - 1)
    for i in range(seg_cnt):
        a, b = ids[i], ids[(i + 1) % n]
        if a == b:
            continue
        if math.hypot(all_stars[a][0] - all_stars[b][0], all_stars[a][1] - all_stars[b][1]) > 75.0:
            continue
        k = (min(a, b), max(a, b))
        # 明层大骨架优先级最高，绝不被暗层覆盖
        all_edges[k] = max(all_edges.get(k, -1), kind)

N = len(all_stars)
# === BFS 从右猫耳尖启明星(0)计算丝滑点亮时序 ===
adj = {i: [] for i in range(N)}
for a, b in all_edges.keys():
    adj[a].append(b)
    adj[b].append(a)

dist_hop = [-1] * N
dist_hop[0] = 0
q = deque([0])
while q:
    u = q.popleft()
    for v in adj[u]:
        if dist_hop[v] == -1:
            dist_hop[v] = dist_hop[u] + 1
            q.append(v)

ear_idx = []
rest_idx = []
for i, s in enumerate(all_stars):
    nx, ny = s[0] / W, s[1] / H
    if ny < 0.215 and 0.36 <= nx <= 0.74:
        ear_idx.append(i)
    else:
        rest_idx.append(i)

ear_idx.sort(key=lambda i: (
    (0 if i < len(macro_pts) else 0.15)
    + (dist_hop[i] if dist_hop[i] >= 0 else 40) * 0.30
    + math.hypot(all_stars[i][0] - all_stars[0][0], all_stars[i][1] - all_stars[0][1]) / W * 4.5
))
rest_idx.sort(key=lambda i: (
    (dist_hop[i] if dist_hop[i] >= 0 else 30) * 0.04
    + math.hypot(all_stars[i][0] - all_stars[0][0], all_stars[i][1] - all_stars[0][1]) / W * 1.45
))

t_norm = [0.0] * N
for rank, i in enumerate(ear_idx):
    t_norm[i] = round(0.0 + 0.27 * (rank / max(1, len(ear_idx) - 1)), 4)
for rank, i in enumerate(rest_idx):
    t_norm[i] = round(0.28 + 0.72 * (rank / max(1, len(rest_idx) - 1)), 4)

oriented_edges = []
for (a, b), kind in all_edges.items():
    if t_norm[a] <= t_norm[b]:
        oriented_edges.append([a, b, kind])
    else:
        oriented_edges.append([b, a, kind])
oriented_edges.sort(key=lambda e: (t_norm[e[0]], t_norm[e[1]]))

def sample_star_color_idx(px, py, idx_seed, tier):
    """
    从 1254×1254 原画在 (px, py) 周围 13×13 窗口采样主色调，
    保留原画蓝发/星紫/樱粉/彩虹尾/暖金星饰的真实色相，
    并引入细腻色温微跃迁，避免成片单调同色，呈现出真实星河与炫彩哈基米的星光层次。
    """
    ix = int(round(min(W - 1, max(0, px))))
    iy = int(round(min(H - 1, max(0, py))))
    x0, x1 = max(0, ix - 6), min(W, ix + 7)
    y0, y1 = max(0, iy - 6), min(H, iy + 7)
    patch = src_rgba[y0:y1, x0:x1]
    a = patch[:, :, 3]
    valid = patch[a > 40]
    h_val = 0.62
    s_val = 0.0
    v_val = 0.9
    if valid.shape[0] > 0:
        rgb = valid[:, :3].astype(np.float32) / 255.0
        cmax = rgb.max(axis=1)
        cmin = rgb.min(axis=1)
        sat = np.where(cmax > 1e-4, (cmax - cmin) / np.maximum(cmax, 1e-4), 0.0)
        # 按饱和度与亮度加权，优先捕捉发丝高光、彩虹尾与星饰的炫彩色相
        weights = (sat ** 1.35 + 0.08) * (0.35 + cmax * 0.65)
        wsum = float(weights.sum())
        if wsum > 1e-5:
            avg_rgb = (rgb * weights[:, None]).sum(axis=0) / wsum
            h_val, s_val, v_val = colorsys.rgb_to_hsv(float(avg_rgb[0]), float(avg_rgb[1]), float(avg_rgb[2]))

    # 确定性星温微偏移，让真实同区域星群也像天文星河照片那样错落多彩
    jitter = ((idx_seed * 37 + ix * 13 + iy * 7) % 100) / 100.0
    if s_val < 0.14:
        # 白色蕾丝 / 高光星晶 / 极暗发丝区：错落分配虹彩白、冰蓝、星紫、樱粉、香槟金
        low_sat_pool = [9, 0, 1, 2, 4, 6, 7, 9, 3, 5]
        return low_sat_pool[(idx_seed + (0 if tier <= 2 else 3)) % len(low_sat_pool)]

    deg = (h_val * 360.0 + (jitter - 0.5) * 28.0) % 360.0
    if deg < 26.0 or deg >= 338.0:
        return 5 if jitter < 0.55 else 4   # 珊瑚玫瑰金 / 樱花星粉
    if deg < 64.0:
        return 6 if jitter < 0.65 else 8   # 香槟暖星金 / 琥珀琉璃黄
    if deg < 156.0:
        return 7 if jitter < 0.72 else 1   # 翡翠薄荷青 / 天青冰蓝
    if deg < 204.0:
        return 1 if jitter < 0.68 else 7   # 天青冰蓝 / 薄荷青
    if deg < 248.0:
        # 原画蓝发面积最大：适当散射出星蓝、天青、薰衣草紫与适度暖金/薄荷青/樱粉星辉，模拟真实星河冷暖交响
        if jitter < 0.36:
            return 0  # 极光星蓝
        if jitter < 0.56:
            return 1  # 天青冰蓝
        if jitter < 0.70:
            return 2  # 薰衣草星紫
        if jitter < 0.80:
            return 7  # 翡翠薄荷青
        if jitter < 0.90:
            return 6 if tier <= 2 else 8  # 香槟暖星金 / 琥珀琉璃黄
        return 4  # 樱花星粉点缀
    if deg < 288.0:
        if jitter < 0.44:
            return 2  # 薰衣草星紫
        if jitter < 0.74:
            return 3  # 梦幻紫罗兰
        if jitter < 0.86:
            return 4  # 樱花星粉
        if jitter < 0.94:
            return 6  # 香槟暖星金点缀
        return 9      # 月华虹彩白
    if jitter < 0.58:
        return 4      # 樱花星粉
    if jitter < 0.78:
        return 3      # 梦幻紫罗兰
    if jitter < 0.90:
        return 5      # 珊瑚玫瑰金
    return 6          # 香槟暖星金点缀


out_stars = [
    [
        round(all_stars[i][0] / W, 4),
        round(all_stars[i][1] / H, 4),
        all_stars[i][2],
        t_norm[i],
        sample_star_color_idx(all_stars[i][0], all_stars[i][1], i, all_stars[i][2]),
    ]
    for i in range(N)
]

c_t1 = sum(1 for s in all_stars if s[2] == 1)
c_t2 = sum(1 for s in all_stars if s[2] == 2)
c_t3 = sum(1 for s in all_stars if s[2] == 3)
c_t4 = sum(1 for s in all_stars if s[2] == 4)
c_k2 = sum(1 for e in oriented_edges if e[2] == 2)
c_k1 = sum(1 for e in oriented_edges if e[2] == 1)
c_k0 = sum(1 for e in oriented_edges if e[2] == 0)
color_hist = [sum(1 for s in out_stars if s[4] == ci) for ci in range(len(STAR_PALETTE))]

topo = {
    "focus": {"x": 0.562, "y": 0.102},
    "palette": [f"{r},{g},{b}" for (r, g, b) in STAR_PALETTE],
    "stars": out_stars,
    "edges": oriented_edges,
}
topo_json = json.dumps(topo, ensure_ascii=False, separators=(",", ":"))
TOPO_OUT.parent.mkdir(parents=True, exist_ok=True)
TOPO_OUT.write_text(topo_json, encoding="utf-8")

js_content = (
    "/**\n"
    " * @file 2K/4K 满帧矢量「巨型哈基米星座觉醒」双层立体炫彩星图拓扑数据。\n"
    " * 由 scripts/startup-assets/extract-constellation-topology.py 自动基于 1254×1254 原画生成。\n"
    " * stars: [x, y, tier(1..4), tNorm, colorIdx(0..9)]\n"
    " * edges: [aIdx, bIdx, kind(2=明层大骨架, 1=暗层外轮廓, 0=暗层内星丝)]\n"
    " */\n"
    f"export const STARTUP_CONSTELLATION_MAP = Object.freeze({topo_json});\n"
)
JS_MAP_OUT.write_text(js_content, encoding="utf-8")

print(
    f"layered 3D prism constellation ready: {N} stars (t1={c_t1}, t2={c_t2}, t3={c_t3}, t4={c_t4}, ear={len(ear_idx)}), "
    f"{len(oriented_edges)} edges (bright_macro={c_k2}, dim_outline={c_k1}, dim_inner={c_k0}), "
    f"palette_dist={color_hist}, js_size={JS_MAP_OUT.stat().st_size} bytes"
)

# === 真实「一明一暗 · 炫彩星光」立体视觉核验图 ===
bg_pure = Image.new("RGBA", (W, H), (7, 9, 23, 255))
bg_over = Image.new("RGBA", (W, H), (7, 9, 23, 255))
dim_src = Image.fromarray((src_rgba.astype(np.float32) * np.array([0.38, 0.38, 0.44, 0.52])).astype(np.uint8), "RGBA")
bg_over.alpha_composite(dim_src)

for canvas in (bg_pure, bg_over):
    dr = ImageDraw.Draw(canvas, "RGBA")
    # 先画暗层边缘小骨架（收窄亮度差：柔和炫彩清晰可见）
    for a, b, kind in oriented_edges:
        if kind == 2:
            continue
        x1, y1 = all_stars[a][0], all_stars[a][1]
        x2, y2 = all_stars[b][0], all_stars[b][1]
        ca = STAR_PALETTE[out_stars[a][4]]
        cb = STAR_PALETTE[out_stars[b][4]]
        mr, mg, mb = (ca[0] + cb[0]) // 2, (ca[1] + cb[1]) // 2, (ca[2] + cb[2]) // 2
        col = (mr, mg, mb, 148) if kind == 1 else (mr, mg, mb, 112)
        dr.line([(x1, y1), (x2, y2)], fill=col, width=1)
    # 再画明层主体大骨架（柔彩晕边 + 亮彩星芯）
    for a, b, kind in oriented_edges:
        if kind != 2:
            continue
        x1, y1 = all_stars[a][0], all_stars[a][1]
        x2, y2 = all_stars[b][0], all_stars[b][1]
        ca = STAR_PALETTE[out_stars[a][4]]
        cb = STAR_PALETTE[out_stars[b][4]]
        mr, mg, mb = (ca[0] + cb[0]) // 2, (ca[1] + cb[1]) // 2, (ca[2] + cb[2]) // 2
        dr.line([(x1, y1), (x2, y2)], fill=(mr, mg, mb, 95), width=4)
        cr = min(255, int(mr * 0.52 + 255 * 0.48))
        cg = min(255, int(mg * 0.52 + 255 * 0.48))
        cb_ = min(255, int(mb * 0.52 + 255 * 0.48))
        dr.line([(x1, y1), (x2, y2)], fill=(cr, cg, cb_, 218), width=2)
    # 暗层边缘细星（收窄亮度差 + 彩色星光）
    for i, s in enumerate(all_stars):
        if s[2] < 3:
            continue
        px, py = s[0], s[1]
        c = STAR_PALETTE[out_stars[i][4]]
        r = 2.4 if s[2] == 3 else 1.8
        dr.ellipse([px - r * 2.0, py - r * 2.0, px + r * 2.0, py + r * 2.0], fill=(c[0], c[1], c[2], 78))
        dr.ellipse([px - r, py - r, px + r, py + r], fill=(min(255, c[0] + 45), min(255, c[1] + 45), min(255, c[2] + 45), 220))
    # 明层璀璨主星（炫彩外芒 + 纯白星核）
    for i, s in enumerate(all_stars):
        if s[2] >= 3:
            continue
        px, py = s[0], s[1]
        t = s[2]
        c = STAR_PALETTE[out_stars[i][4]]
        r = 4.2 if t == 1 else 2.8
        if t == 1:
            dr.line([(px - 14, py), (px + 14, py)], fill=(c[0], c[1], c[2], 230), width=2)
            dr.line([(px, py - 14), (px, py + 14)], fill=(c[0], c[1], c[2], 230), width=2)
        else:
            dr.line([(px - 8, py), (px + 8, py)], fill=(c[0], c[1], c[2], 215), width=1)
            dr.line([(px, py - 8), (px, py + 8)], fill=(c[0], c[1], c[2], 215), width=1)
        dr.ellipse([px - r * 1.9, py - r * 1.9, px + r * 1.9, py + r * 1.9], fill=(c[0], c[1], c[2], 105))
        dr.ellipse([px - r, py - r, px + r, py + r], fill=(255, 255, 255, 255))

pair = Image.new("RGB", (W, H // 2), (7, 9, 23))
pair.paste(bg_pure.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (0, 0))
pair.paste(bg_over.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (W // 2, 0))
pair.save(REVIEW_OUT)
print(f"saved layered 3D prism verification -> {REVIEW_OUT}")
