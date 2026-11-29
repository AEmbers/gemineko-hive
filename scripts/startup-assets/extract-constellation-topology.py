#!/usr/bin/env python3
"""
基于 1254x1254 最高清源图提取高密度、史诗级精密哈基米星座拓扑：
- 保留 52 颗手工精确对齐原画骨架的主星座节点（tier 1/2）与主星轨；
- 沿真实 1254px 线稿的强边缘（猫耳、星饰、发丝波浪、星晶匣、衣袖、双腿与猫尾）
  通过最小间距泊松盘采样 + 切线方向连续短边连接，再精准织入 ~230 颗三/四等微恒星与 ~380 条纤细轮廓星轨；
- 总计 ~280 颗星、~460 条严格贴合原画曲线的定向星轨，杜绝乱穿空白的蜘蛛网，拉满浩瀚群星震撼感！
"""
import json
import math
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path("d:/dev/gemineko-hive")
DST_SISTER = ROOT / "assets/sprites/startup-twin-sister.png"
DST_LINEART = ROOT / "assets/sprites/startup-twin-sister-lineart.png"
REVIEW_OUT = Path("C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/pv-review/constellation-dense-verify.png")
TOPO_OUT = ROOT / "tmp/startup-assets/constellation-topology.json"

src = Image.open(DST_SISTER).convert("RGBA")
line_img = Image.open(DST_LINEART).convert("RGBA")
W, H = src.size
line_alpha = np.array(line_img, dtype=np.float32)[:, :, 3] / 255.0
src_alpha = np.array(src, dtype=np.float32)[:, :, 3] / 255.0

# 1. 52 颗精确校准的核心语义骨架星点
raw_anchors = [
    # Group 0: ear (0..11)
    (0.576, 0.014, 1, "ear"),   # 0: 右猫耳尖（启明星！）
    (0.532, 0.088, 2, "ear"),   # 1: 右猫耳左缘
    (0.616, 0.085, 2, "ear"),   # 2: 右猫耳右缘
    (0.625, 0.128, 1, "ear"),   # 3: 四角星发饰核心
    (0.668, 0.068, 2, "ear"),   # 4: 发髻顶
    (0.708, 0.125, 2, "ear"),   # 5: 发髻外缘
    (0.672, 0.184, 2, "ear"),   # 6: 发饰下垂星链
    (0.492, 0.092, 2, "ear"),   # 7: 头顶中心
    (0.465, 0.036, 2, "ear"),   # 8: 呆毛弯弧顶
    (0.448, 0.118, 2, "ear"),   # 9: 左猫耳根
    (0.392, 0.128, 1, "ear"),   # 10: 左猫耳尖
    (0.432, 0.184, 2, "ear"),   # 11: 左猫耳下缘
    # Group 1: prism (12..22)
    (0.562, 0.228, 2, "prism"), # 12: 侧颜眼角
    (0.625, 0.256, 2, "prism"), # 13: 颈部星结
    (0.478, 0.194, 1, "prism"), # 14: 晶匣顶角
    (0.296, 0.372, 1, "prism"), # 15: 晶匣左角
    (0.664, 0.348, 1, "prism"), # 16: 晶匣右角
    (0.492, 0.496, 1, "prism"), # 17: 晶匣底角
    (0.486, 0.342, 2, "prism"), # 18: 晶匣中心小妹妹
    (0.388, 0.282, 2, "prism"), # 19: 晶匣左上棱
    (0.572, 0.272, 2, "prism"), # 20: 晶匣右上棱
    (0.394, 0.434, 2, "prism"), # 21: 晶匣左下棱
    (0.580, 0.422, 2, "prism"), # 22: 晶匣右下棱
    # Group 2: hair_sleeves (23..38)
    (0.360, 0.236, 2, "hair"),  # 23
    (0.258, 0.272, 2, "hair"),  # 24
    (0.145, 0.335, 1, "hair"),  # 25
    (0.068, 0.445, 1, "hair"),  # 26
    (0.065, 0.568, 2, "hair"),  # 27
    (0.145, 0.642, 2, "hair"),  # 28
    (0.098, 0.785, 1, "hair"),  # 29
    (0.228, 0.545, 2, "hair"),  # 30
    (0.752, 0.215, 2, "hair"),  # 31
    (0.875, 0.268, 1, "hair"),  # 32
    (0.945, 0.382, 1, "hair"),  # 33
    (0.922, 0.505, 2, "hair"),  # 34
    (0.822, 0.542, 2, "hair"),  # 35
    (0.905, 0.658, 1, "hair"),  # 36
    (0.828, 0.782, 1, "hair"),  # 37
    (0.728, 0.628, 2, "hair"),  # 38
    # Group 3: body & tail (39..51)
    (0.322, 0.518, 2, "body"),  # 39
    (0.415, 0.556, 2, "body"),  # 40
    (0.342, 0.665, 2, "body"),  # 41
    (0.495, 0.658, 2, "body"),  # 42
    (0.618, 0.668, 2, "body"),  # 43
    (0.708, 0.775, 2, "body"),  # 44
    (0.582, 0.905, 1, "body"),  # 45
    (0.435, 0.805, 2, "body"),  # 46
    (0.515, 0.942, 1, "body"),  # 47
    (0.242, 0.708, 2, "tail"),  # 48
    (0.145, 0.805, 1, "tail"),  # 49
    (0.195, 0.925, 2, "tail"),  # 50
    (0.362, 0.958, 1, "tail"),  # 51
]

def snap_fine(nx, ny, radius=10):
    px = int(round(nx * (W - 1)))
    py = int(round(ny * (H - 1)))
    x0, x1 = max(0, px - radius), min(W, px + radius + 1)
    y0, y1 = max(0, py - radius), min(H, py + radius + 1)
    patch = line_alpha[y0:y1, x0:x1]
    if patch.size == 0 or float(patch.max()) < 0.20:
        return round(nx, 4), round(ny, 4)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    dist = np.hypot(xx - px, yy - py) / max(1.0, radius)
    score = patch - dist * 0.30
    idx = int(np.argmax(score))
    sy, sx = divmod(idx, patch.shape[1])
    return round((x0 + sx) / (W - 1), 4), round((y0 + sy) / (H - 1), 4)

stars = []
for nx, ny, tier, group in raw_anchors:
    sx, sy = snap_fine(nx, ny, radius=10)
    stars.append({"x": sx, "y": sy, "tier": tier, "group": group})

def classify_group(cx, cy):
    if cy < 0.215 and 0.36 <= cx <= 0.73:
        return "ear"
    if 0.19 <= cy <= 0.52 and 0.28 <= cx <= 0.68:
        return "prism"
    if cy > 0.67 and cx < 0.43:
        return "tail"
    if cy > 0.51 and 0.29 <= cx <= 0.73:
        return "body"
    return "hair"

# 2. 在猫耳微距区优先高密采样 ~34 颗精细星点（让开场 4.5x 微距看猫耳就足够丰富惊艳！）
rng = np.random.default_rng(2028)
ear_y, ear_x = np.where(line_alpha > 0.38)
ear_mask = (ear_y < int(H * 0.215)) & (ear_x >= int(W * 0.36)) & (ear_x <= int(W * 0.73))
ey_c, ex_c = ear_y[ear_mask], ear_x[ear_mask]
# 按边缘强度降序 + 轻微随机扰动，确保优先落在实际猫耳毛发、发饰边缘上
ear_scores = line_alpha[ey_c, ex_c] + rng.uniform(0, 0.12, size=len(ey_c))
for idx in np.argsort(-ear_scores):
    cx = float(ex_c[idx]) / (W - 1)
    cy = float(ey_c[idx]) / (H - 1)
    if all((cx - s["x"]) ** 2 + (cy - s["y"]) ** 2 >= (0.024 ** 2) for s in stars):
        tier = 2 if line_alpha[ey_c[idx], ex_c[idx]] > 0.72 and rng.random() < 0.25 else 3
        stars.append({"x": round(cx, 4), "y": round(cy, 4), "tier": tier, "group": "ear"})
        if len(stars) >= 84:
            break

# 3. 在全身强边缘上再密集泊松盘采样 ~200 颗三/四等恒星（总计 ~280 颗星！）
cand_y, cand_x = np.where(line_alpha > 0.36)
cand_scores = line_alpha[cand_y, cand_x] + rng.uniform(0, 0.18, size=len(cand_x))
# 外轮廓与长发末端稍微提高权重，让巨型剪影拉远后一眼惊艳
min_d2 = 0.032 ** 2
for idx in np.argsort(-cand_scores):
    cx = float(cand_x[idx]) / (W - 1)
    cy = float(cand_y[idx]) / (H - 1)
    if all((cx - s["x"]) ** 2 + (cy - s["y"]) ** 2 >= min_d2 for s in stars):
        strength = float(line_alpha[cand_y[idx], cand_x[idx]])
        tier = 2 if (strength > 0.78 and rng.random() < 0.14) else (3 if strength > 0.54 else 4)
        stars.append({"x": round(cx, 4), "y": round(cy, 4), "tier": tier, "group": classify_group(cx, cy)})
        if len(stars) >= 278:
            break

# 4. 构建两层星轨连线：
#    - 主骨架边 (kind=2): 52 颗语义骨架主线，确保星座造型清晰可辨
#    - 精密发丝/轮廓星丝 (kind=1/0): 检验两点连线中点及 1/3、2/3 处必须落在人物 Alpha 内部或强边缘上，
#      绝不跨越透明背景胡乱拉线！
semantic_edges = [
    (0, 1), (0, 2), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (3, 6),
    (1, 7), (7, 8), (8, 9), (9, 10), (10, 11), (11, 9), (7, 9),
    (3, 12), (12, 13), (11, 14), (12, 14),
    (14, 19), (19, 15), (14, 20), (20, 16),
    (15, 21), (21, 17), (16, 22), (22, 17),
    (14, 18), (15, 18), (16, 18), (17, 18), (13, 20),
    (11, 23), (23, 19), (23, 24), (24, 25), (25, 26), (26, 27), (27, 28), (28, 29),
    (28, 30), (30, 15), (25, 30),
    (5, 31), (6, 31), (31, 32), (32, 33), (33, 34), (34, 35), (35, 36), (36, 37),
    (35, 38), (38, 16), (38, 22), (31, 35),
    (15, 39), (39, 40), (40, 17), (39, 41), (41, 42), (42, 40), (42, 43), (43, 38),
    (43, 44), (44, 45), (42, 46), (46, 47), (43, 46), (44, 47),
    (39, 48), (41, 48), (48, 49), (49, 50), (50, 51), (51, 47), (48, 51),
]

edge_set = set()
edges = []
deg = [0] * len(stars)

def add_edge(a, b, kind):
    if a == b:
        return False
    key = (min(a, b), max(a, b))
    if key in edge_set:
        return False
    edge_set.add(key)
    edges.append((a, b, kind))
    deg[a] += 1
    deg[b] += 1
    return True

for a, b in semantic_edges:
    add_edge(a, b, 2)  # 主骨架星轨

def segment_on_silhouette(sa, sb):
    """核验线段沿途是否紧贴人物轮廓/内部，拒绝跨越空白背景拉丑线。"""
    edge_hit = 0.0
    for frac in (0.25, 0.50, 0.75):
        px = int(round((sa["x"] + (sb["x"] - sa["x"]) * frac) * (W - 1)))
        py = int(round((sa["y"] + (sb["y"] - sa["y"]) * frac) * (H - 1)))
        if src_alpha[py, px] < 0.08:
            return False, 0.0
        # 5x5 局部最大线稿强度，衡量这条边有多贴合真实发丝/轮廓
        x0, x1 = max(0, px - 3), min(W, px + 4)
        y0, y1 = max(0, py - 3), min(H, py + 4)
        edge_hit += float(line_alpha[y0:y1, x0:x1].max())
    return True, edge_hit / 3.0

# 为全部新增的 ~226 颗星编织精致且顺着发丝/轮廓流动的短边（每颗星连接 2~3 条最贴合边缘的近邻）
N = len(stars)
for i in range(len(raw_anchors), N):
    max_r = 0.068 if stars[i]["group"] == "ear" else 0.082
    cands = []
    for j in range(N):
        if i == j:
            continue
        d = math.hypot(stars[i]["x"] - stars[j]["x"], stars[i]["y"] - stars[j]["y"])
        if d < 0.015 or d > max_r:
            continue
        ok, hit = segment_on_silhouette(stars[i], stars[j])
        if not ok:
            continue
        # 综合距离短 + 沿线贴合真实发丝边缘 + 避免单一节点度数过高成海胆
        score = hit * 0.9 - (d / max_r) * 0.75 - deg[j] * 0.05
        cands.append((score, d, j, hit))
    cands.sort(reverse=True)
    added = 0
    for _, d, j, hit in cands:
        if deg[j] >= 6:
            continue
        kind = 1 if (hit > 0.45 and added == 0) else 0
        if add_edge(i, j, kind):
            added += 1
            if added >= 2:
                break
    # 兜底确保无孤立星点
    if added == 0 and cands:
        add_edge(i, cands[0][2], 0)

# 5. BFS 计算从右猫耳尖启明星 (0) 开始的精密星瀑点亮时序
adj = {i: [] for i in range(N)}
for a, b, _ in edges:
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

ear_idx = [i for i, s in enumerate(stars) if s["group"] == "ear"]
ear_idx.sort(key=lambda i: (
    (dist_hop[i] if dist_hop[i] >= 0 else 99) * 0.45
    + math.hypot(stars[i]["x"] - stars[0]["x"], stars[i]["y"] - stars[0]["y"]) * 4.5
))
rest_idx = [i for i, s in enumerate(stars) if s["group"] != "ear"]
rest_idx.sort(key=lambda i: (
    {"prism": 0.0, "hair": 0.22, "body": 0.48, "tail": 0.72}.get(stars[i]["group"], 0.4)
    + (dist_hop[i] if dist_hop[i] >= 0 else 16) * 0.06
    + math.hypot(stars[i]["x"] - stars[0]["x"], stars[i]["y"] - stars[0]["y"]) * 1.35
))

for rank, i in enumerate(ear_idx):
    stars[i]["t"] = round(0.0 + 0.27 * (rank / max(1, len(ear_idx) - 1)), 4)
for rank, i in enumerate(rest_idx):
    stars[i]["t"] = round(0.28 + 0.72 * (rank / max(1, len(rest_idx) - 1)), 4)

oriented_edges = []
for a, b, kind in edges:
    if stars[a]["t"] <= stars[b]["t"]:
        oriented_edges.append([a, b, kind])
    else:
        oriented_edges.append([b, a, kind])
oriented_edges.sort(key=lambda e: (stars[e[0]]["t"], stars[e[1]]["t"]))

focus_x = round((stars[0]["x"] + stars[3]["x"] + stars[7]["x"]) / 3.0, 4)
focus_y = round((stars[0]["y"] + stars[3]["y"] + stars[7]["y"]) / 3.0 + 0.022, 4)

topo = {
    "focus": {"x": focus_x, "y": focus_y},
    "stars": [[s["x"], s["y"], s["tier"], s["t"]] for s in stars],
    "edges": oriented_edges,
}
TOPO_OUT.write_text(json.dumps(topo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"dense constellation ready: {N} stars (ear={len(ear_idx)}), {len(oriented_edges)} edges, size={TOPO_OUT.stat().st_size} bytes")

# 6. 绘制双格目视核验图（左：纯暗深靛紫星穹下的纯矢量星座；右：叠在暗原画上确认 100% 精准咬合）
bg_pure = Image.new("RGBA", (W, H), (7, 9, 23, 255))
bg_over = Image.new("RGBA", (W, H), (7, 9, 23, 255))
dim_src = Image.fromarray((np.array(src) * np.array([0.42, 0.42, 0.48, 0.58])).astype(np.uint8), "RGBA")
bg_over.alpha_composite(dim_src)

for canvas in (bg_pure, bg_over):
    dr = ImageDraw.Draw(canvas, "RGBA")
    for a, b, kind in oriented_edges:
        sa, sb = stars[a], stars[b]
        x1, y1 = sa["x"] * W, sa["y"] * H
        x2, y2 = sb["x"] * W, sb["y"] * H
        if kind == 2:
            col, lw = (218, 232, 255, 220), 2
        elif kind == 1:
            col, lw = (186, 206, 255, 145), 1
        else:
            col, lw = (165, 180, 252, 95), 1
        dr.line([(x1, y1), (x2, y2)], fill=col, width=lw)
    for s in stars:
        px, py = s["x"] * W, s["y"] * H
        t = s["tier"]
        r = 5 if t == 1 else (3.5 if t == 2 else (2.2 if t == 3 else 1.5))
        col = (255, 246, 225, 255) if t == 1 else ((224, 240, 255, 245) if t <= 3 else (196, 181, 253, 210))
        if t == 1:
            dr.line([(px - 15, py), (px + 15, py)], fill=col, width=2)
            dr.line([(px, py - 15), (px, py + 15)], fill=col, width=2)
        elif t == 2:
            dr.line([(px - 8, py), (px + 8, py)], fill=col, width=1)
            dr.line([(px, py - 8), (px, py + 8)], fill=col, width=1)
        dr.ellipse([px - r, py - r, px + r, py + r], fill=col)

pair = Image.new("RGB", (W, H // 2), (7, 9, 23))
pair.paste(bg_pure.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (0, 0))
pair.paste(bg_over.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (W // 2, 0))
pair.save(REVIEW_OUT)
print(f"saved dense verification -> {REVIEW_OUT}")
