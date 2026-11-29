#!/usr/bin/env python3
"""
基于 1254x1254 最高清源图精确对齐 74 颗哈基米星座星点与连线拓扑，并输出叠加核验图。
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
REVIEW_OUT = Path("C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/pv-review/constellation-topology-verify.png")
TOPO_OUT = ROOT / "tmp/startup-assets/constellation-topology.json"

src = Image.open(DST_SISTER).convert("RGBA")
line_img = Image.open(DST_LINEART).convert("RGBA")
W, H = src.size
line_alpha = np.array(line_img, dtype=np.float32)[:, :, 3] / 255.0

# 精确对照 1254x1254 原画位置标定核心语义星点（不乱跳偏）
# 坐标系：[0, 1] x [0, 1]
raw_anchors = [
    # --- Group 0: ear (微距特写起笔：完整尖锐右猫耳 + 四角星发饰 + 左猫耳 + 呆毛) ---
    (0.576, 0.014, 1, "ear"),   # 0: 右猫耳尖（第 1 颗启明星！）
    (0.532, 0.088, 2, "ear"),   # 1: 右猫耳左缘
    (0.616, 0.085, 2, "ear"),   # 2: 右猫耳右缘
    (0.625, 0.128, 1, "ear"),   # 3: 右耳旁四角星发饰核心
    (0.668, 0.068, 2, "ear"),   # 4: 发髻顶
    (0.708, 0.125, 2, "ear"),   # 5: 发髻外缘
    (0.672, 0.184, 2, "ear"),   # 6: 发饰下垂星链
    (0.492, 0.092, 2, "ear"),   # 7: 头顶中心
    (0.465, 0.036, 2, "ear"),   # 8: 呆毛弯弧顶
    (0.448, 0.118, 2, "ear"),   # 9: 左猫耳根
    (0.392, 0.128, 1, "ear"),   # 10: 左猫耳尖
    (0.432, 0.184, 2, "ear"),   # 11: 左猫耳下缘
    # --- Group 1: prism (侧颜 + 怀中菱形星晶匣四角 + 沉睡小妹妹核心) ---
    (0.562, 0.228, 2, "prism"), # 12: 柔美眼角/侧颜
    (0.625, 0.256, 2, "prism"), # 13: 颈部星结
    (0.478, 0.194, 1, "prism"), # 14: 菱形星晶匣顶角
    (0.296, 0.372, 1, "prism"), # 15: 菱形星晶匣左角
    (0.664, 0.348, 1, "prism"), # 16: 菱形星晶匣右角
    (0.492, 0.496, 1, "prism"), # 17: 菱形星晶匣底角
    (0.486, 0.342, 2, "prism"), # 18: 晶匣中央（沉睡小妹妹）
    (0.388, 0.282, 2, "prism"), # 19: 晶匣左上棱
    (0.572, 0.272, 2, "prism"), # 20: 晶匣右上棱
    (0.394, 0.434, 2, "prism"), # 21: 晶匣左下棱
    (0.580, 0.422, 2, "prism"), # 22: 晶匣右下棱
    # --- Group 2: hair_sleeves (左右如羽翼般展开的彩虹长发与星纱大衣袖) ---
    (0.360, 0.236, 2, "hair"),  # 23: 左上轻托晶匣的手
    (0.258, 0.272, 2, "hair"),  # 24: 左侧上发卷
    (0.145, 0.335, 1, "hair"),  # 25: 左侧外发尖
    (0.068, 0.445, 1, "hair"),  # 26: 最左长发波峰
    (0.065, 0.568, 2, "hair"),  # 27: 左下飘纱外弧
    (0.145, 0.642, 2, "hair"),  # 28: 左袖下摆
    (0.098, 0.785, 1, "hair"),  # 29: 左下四角星流苏挂坠
    (0.228, 0.545, 2, "hair"),  # 30: 左飘纱内折
    (0.752, 0.215, 2, "hair"),  # 31: 右上长发波
    (0.875, 0.268, 1, "hair"),  # 32: 右上外发尖
    (0.945, 0.382, 1, "hair"),  # 33: 最右大发卷尖
    (0.922, 0.505, 2, "hair"),  # 34: 右侧下发卷
    (0.822, 0.542, 2, "hair"),  # 35: 右星纱大袖外缘
    (0.905, 0.658, 1, "hair"),  # 36: 右袖星纱尾尖
    (0.828, 0.782, 1, "hair"),  # 37: 右下四角星流苏挂坠
    (0.728, 0.628, 2, "hair"),  # 38: 右腰纱摆
    # --- Group 3: body & tail (蜷起双腿、长靴与毛茸茸彩虹猫尾) ---
    (0.322, 0.518, 2, "body"),  # 39: 左膝弧顶
    (0.415, 0.556, 2, "body"),  # 40: 右膝弧顶
    (0.342, 0.665, 2, "body"),  # 41: 大腿下缘
    (0.495, 0.658, 2, "body"),  # 42: 腿环星坠
    (0.618, 0.668, 2, "body"),  # 43: 裙摆蕾丝
    (0.708, 0.775, 2, "body"),  # 44: 右下飘带
    (0.582, 0.905, 1, "body"),  # 45: 右下飘带尾尖
    (0.435, 0.805, 2, "body"),  # 46: 短靴蝴蝶结
    (0.515, 0.942, 1, "body"),  # 47: 鞋尖主星
    (0.242, 0.708, 2, "tail"),  # 48: 彩虹猫尾上弧
    (0.145, 0.805, 1, "tail"),  # 49: 猫尾外弧顶
    (0.195, 0.925, 2, "tail"),  # 50: 猫尾下弧
    (0.362, 0.958, 1, "tail"),  # 51: 彩虹猫尾尖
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

# 再精准补充 20 颗次级细星落在真实外轮廓/发丝亮点上，凑成 72 颗平衡疏密的精密星图
cand_y, cand_x = np.where(line_alpha > 0.50)
rng = np.random.default_rng(2027)
order = rng.permutation(len(cand_x))
min_d2 = 0.068 ** 2
for idx in order:
    cx = float(cand_x[idx]) / (W - 1)
    cy = float(cand_y[idx]) / (H - 1)
    if all((cx - s["x"]) ** 2 + (cy - s["y"]) ** 2 >= min_d2 for s in stars):
        if cy < 0.21 and 0.37 <= cx <= 0.72:
            grp = "ear"
        elif 0.20 <= cy <= 0.52 and 0.28 <= cx <= 0.68:
            grp = "prism"
        elif cy > 0.68 and cx < 0.42:
            grp = "tail"
        elif cy > 0.52 and 0.30 <= cx <= 0.72:
            grp = "body"
        else:
            grp = "hair"
        stars.append({"x": round(cx, 4), "y": round(cy, 4), "tier": 3, "group": grp})
        if len(stars) >= 72:
            break

semantic_edges = [
    # 猫耳 & 发饰（0..11）：线条极其干净锐利，微距一看就是一对猫耳 + 四角星发饰！
    (0, 1), (0, 2), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (3, 6),
    (1, 7), (7, 8), (8, 9), (9, 10), (10, 11), (11, 9), (7, 9),
    # 侧颜 + 菱形星晶匣（12..22）
    (3, 12), (12, 13), (11, 14), (12, 14),
    (14, 19), (19, 15), (14, 20), (20, 16),
    (15, 21), (21, 17), (16, 22), (22, 17),
    (14, 18), (15, 18), (16, 18), (17, 18), (13, 20),
    # 左侧长发与飘纱（23..30）
    (11, 23), (23, 19), (23, 24), (24, 25), (25, 26), (26, 27), (27, 28), (28, 29),
    (28, 30), (30, 15), (25, 30),
    # 右侧长发与星纱袖（31..38）
    (5, 31), (6, 31), (31, 32), (32, 33), (33, 34), (34, 35), (35, 36), (36, 37),
    (35, 38), (38, 16), (38, 22), (31, 35),
    # 蜷腿、短靴与彩虹猫尾（39..51）
    (15, 39), (39, 40), (40, 17), (39, 41), (41, 42), (42, 40), (42, 43), (43, 38),
    (43, 44), (44, 45), (42, 46), (46, 47), (43, 46), (44, 47),
    (39, 48), (41, 48), (48, 49), (49, 50), (50, 51), (51, 47), (48, 51),
]

edge_set = set()
edges = []
def add_edge(a, b, kind="main"):
    if a == b:
        return
    key = (min(a, b), max(a, b))
    if key in edge_set:
        return
    edge_set.add(key)
    edges.append((a, b, kind))

for a, b in semantic_edges:
    add_edge(a, b, "main")

# 补充次级星仅连 2 条最短边（<= 0.13），保持画面通透绝不杂乱
for i in range(len(raw_anchors), len(stars)):
    dists = []
    for j in range(len(stars)):
        if i == j:
            continue
        d = math.hypot(stars[i]["x"] - stars[j]["x"], stars[i]["y"] - stars[j]["y"])
        if d <= 0.135:
            dists.append((d, j))
    dists.sort()
    for _, j in dists[:2]:
        add_edge(i, j, "sub")

# BFS 计算从右猫耳尖启明星(0)开始的逐颗点亮时间
adj = {i: [] for i in range(len(stars))}
for a, b, _ in edges:
    adj[a].append(b)
    adj[b].append(a)

dist_hop = [-1] * len(stars)
dist_hop[0] = 0
q = deque([0])
while q:
    u = q.popleft()
    for v in adj[u]:
        if dist_hop[v] == -1:
            dist_hop[v] = dist_hop[u] + 1
            q.append(v)

ear_idx = [i for i, s in enumerate(stars) if s["group"] == "ear"]
ear_idx.sort(key=lambda i: (dist_hop[i] if dist_hop[i] >= 0 else 99, math.hypot(stars[i]["x"] - stars[0]["x"], stars[i]["y"] - stars[0]["y"])))
rest_idx = [i for i, s in enumerate(stars) if s["group"] != "ear"]
rest_idx.sort(key=lambda i: (
    {"prism": 0, "hair": 1, "body": 2, "tail": 3}.get(stars[i]["group"], 2) * 0.30
    + (dist_hop[i] if dist_hop[i] >= 0 else 12) * 0.15
    + math.hypot(stars[i]["x"] - stars[0]["x"], stars[i]["y"] - stars[0]["y"]) * 1.35
))

for rank, i in enumerate(ear_idx):
    stars[i]["t"] = round(0.0 + 0.28 * (rank / max(1, len(ear_idx) - 1)), 4)
for rank, i in enumerate(rest_idx):
    stars[i]["t"] = round(0.30 + 0.70 * (rank / max(1, len(rest_idx) - 1)), 4)

oriented_edges = []
for a, b, kind in edges:
    if stars[a]["t"] <= stars[b]["t"]:
        oriented_edges.append([a, b, 1 if kind == "main" else 0])
    else:
        oriented_edges.append([b, a, 1 if kind == "main" else 0])
oriented_edges.sort(key=lambda e: (stars[e[0]]["t"], stars[e[1]]["t"]))

# 微距初始焦点：精确对准右猫耳 + 四角星发饰的黄金视觉中心
focus_x = round((stars[0]["x"] + stars[3]["x"] + stars[7]["x"]) / 3.0, 4)
focus_y = round((stars[0]["y"] + stars[3]["y"] + stars[7]["y"]) / 3.0 + 0.025, 4)

topo = {
    "focus": {"x": focus_x, "y": focus_y},
    "stars": [[s["x"], s["y"], s["tier"], s["t"]] for s in stars],
    "edges": oriented_edges,
}
TOPO_OUT.write_text(json.dumps(topo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"calibrated topology: {len(stars)} stars, {len(oriented_edges)} edges, focus=({focus_x}, {focus_y})")

# 叠加核验图
bg_left = Image.new("RGBA", (W, H), (7, 9, 23, 255))
dim_src = Image.fromarray((np.array(src) * np.array([0.48, 0.48, 0.52, 0.65])).astype(np.uint8), "RGBA")
bg_left.alpha_composite(dim_src)

bg_right = Image.new("RGBA", (W, H), (7, 9, 23, 255))
bg_right.alpha_composite(line_img)

for canvas in (bg_left, bg_right):
    dr = ImageDraw.Draw(canvas, "RGBA")
    for a, b, is_main in oriented_edges:
        sa, sb = stars[a], stars[b]
        x1, y1 = sa["x"] * W, sa["y"] * H
        x2, y2 = sb["x"] * W, sb["y"] * H
        col = (205, 222, 255, 220) if is_main else (165, 185, 255, 110)
        dr.line([(x1, y1), (x2, y2)], fill=col, width=2 if is_main else 1)
    for i, s in enumerate(stars):
        px, py = s["x"] * W, s["y"] * H
        r = 6 if s["tier"] == 1 else (4 if s["tier"] == 2 else 2.5)
        col = (255, 240, 195, 255) if s["group"] == "ear" else (240, 248, 255, 255)
        if s["tier"] == 1:
            dr.line([(px - 16, py), (px + 16, py)], fill=col, width=2)
            dr.line([(px, py - 16), (px, py + 16)], fill=col, width=2)
        dr.ellipse([px - r, py - r, px + r, py + r], fill=col)

pair = Image.new("RGB", (W, H // 2), (7, 9, 23))
pair.paste(bg_left.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (0, 0))
pair.paste(bg_right.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (W // 2, H // 2))
pair.save(REVIEW_OUT)
print(f"updated visual verification -> {REVIEW_OUT}")
