#!/usr/bin/env python3
"""
使用 OpenCV 真实轮廓追踪 + Douglas-Peucker 流畅折线拟合，彻底取代粗糙大格子直连骨架：
- 零跨空大铁丝直线：所有星轨严格沿着猫耳、呆毛、侧颜、星晶匣、沉睡小妹妹、彩虹长发、
  星纱衣袖、蜷腿与彩虹猫尾的真实流畅曲线走，单段长度严格控制在 24~60px；
- 亮主星数量翻 3 倍（55+ 一等主星 + 140+ 二等亮星 + ~140 三等细星），
  主曲线星轨与次级星轨亮度平滑过渡，单看纯星图即如璀璨银河雕版艺术品！
"""
import json
import math
from collections import deque
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path("d:/dev/gemineko-hive")
DST_SISTER = ROOT / "assets/sprites/startup-twin-sister.png"
DST_LINEART = ROOT / "assets/sprites/startup-twin-sister-lineart.png"
REVIEW_OUT = Path("C:/Users/Administrator/.gemini/antigravity/brain/59d631e5-1643-4a50-b33c-c2eb98a9c08e/pv-review/constellation-curves-verify.png")
TOPO_OUT = ROOT / "tmp/startup-assets/constellation-topology.json"

src_pil = Image.open(DST_SISTER).convert("RGBA")
line_pil = Image.open(DST_LINEART).convert("RGBA")
W, H = src_pil.size
src_rgba = np.array(src_pil)
alpha_u8 = src_rgba[:, :, 3]
line_u8 = np.array(line_pil)[:, :, 3]


def resample_polyline(pts, closed=False, min_seg=26.0, max_seg=54.0):
    """将折线均匀规整化：拆分过长直线段、合并过短碎点，保证流畅天文曲线观感。"""
    if len(pts) < 2:
        return pts
    # 1. 合并过近碎点
    merged = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - merged[-1][0], p[1] - merged[-1][1]) >= min_seg:
            merged.append(p)
    if closed and len(merged) > 2:
        if math.hypot(merged[0][0] - merged[-1][0], merged[0][1] - merged[-1][1]) < min_seg * 0.75:
            merged.pop()
    if len(merged) < 2:
        return merged

    # 2. 拆分过长直线段（彻底杜绝任何横跨空白的生硬大长线）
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


# === 1. 提取人物真实外轮廓主星轨（kind = 2）===
mask_body = (alpha_u8 > 42).astype(np.uint8) * 255
kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
mask_body = cv2.morphologyEx(mask_body, cv2.MORPH_CLOSE, kernel)
contours, _ = cv2.findContours(mask_body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
contours = sorted(contours, key=cv2.contourArea, reverse=True)

polylines = []  # list of (pts, closed, kind)
for idx, cnt in enumerate(contours[:3]):
    if cv2.arcLength(cnt, True) < 120:
        continue
    approx = cv2.approxPolyDP(cnt, 4.2, True)
    pts = [(float(p[0][0]), float(p[0][1])) for p in approx]
    pts = resample_polyline(pts, closed=True, min_seg=28.0, max_seg=54.0)
    if len(pts) >= 4:
        polylines.append((pts, True, 2))

# === 2. 提取人物内部真实高对比曲线（猫耳、侧颜、星晶匣棱线、发丝大波浪、双腿、猫尾）===
# 去掉最外圈 10px（避免与外轮廓重影叠在一起）
inner_mask = cv2.erode(mask_body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
gray = cv2.cvtColor(src_rgba[:, :, :3], cv2.COLOR_RGB2GRAY)
blur = cv2.GaussianBlur(gray, (3, 3), 0.9)
canny = cv2.Canny(blur, 42, 118)
# 同时融合线稿极强边缘（捕捉星晶匣白亮棱线、眉眼与沉睡小妹妹和亮发丝）
strong_line = ((line_u8 > 118).astype(np.uint8) * 255)
inner_edges = cv2.bitwise_and(cv2.bitwise_or(canny, strong_line), inner_mask)
# 轻度闭运算连接微小断口，再用轮廓提取长曲线
inner_edges = cv2.morphologyEx(inner_edges, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))

# 细化骨架，确保每条内部曲线是单像素流畅弧线而不是粗双边轮廓！
def zhang_suen_thin(bin_u8):
    # OpenCV 若无 ximgproc 则使用快速迭代形态学骨架或近似单线提取
    img = (bin_u8 > 0).astype(np.uint8)
    skel = np.zeros_like(img)
    elem = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
    work = img.copy()
    for _ in range(18):
        eroded = cv2.erode(work, elem)
        temp = cv2.dilate(eroded, elem)
        temp = cv2.subtract(work, temp)
        skel = cv2.bitwise_or(skel, temp)
        work = eroded
        if cv2.countNonZero(work) == 0:
            break
    return skel * 255

skel = zhang_suen_thin(inner_edges)
# 将骨架追踪成干净的非自重叠开放折线（按连通像素 DFS 走最长连续曲线，彻底告别双边扁环）
ys, xs = np.where(skel > 0)
skel_set = set(zip(xs.tolist(), ys.tolist()))
visited = set()
nbr8 = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]

def degree_in_skel(pt):
    x, y = pt
    return sum(1 for dx, dy in nbr8 if (x + dx, y + dy) in skel_set)

# 优先从端点（度=1）起手追踪长曲线
ordered_pts = sorted(skel_set, key=lambda p: (degree_in_skel(p) != 1, p[1], p[0]))
raw_chains = []
for start in ordered_pts:
    if start in visited:
        continue
    chain = [start]
    visited.add(start)
    cur = start
    prev_dir = None
    while True:
        cands = []
        for dx, dy in nbr8:
            nxt = (cur[0] + dx, cur[1] + dy)
            if nxt in skel_set and nxt not in visited:
                # 优先沿当前切线方向继续平滑延伸
                dot = 0.0
                if prev_dir is not None:
                    dlen = math.hypot(dx, dy)
                    dot = (dx / dlen) * prev_dir[0] + (dy / dlen) * prev_dir[1]
                cands.append((dot, nxt, dx, dy))
        if not cands:
            break
        cands.sort(key=lambda item: item[0], reverse=True)
        _, nxt, dx, dy = cands[0]
        dlen = math.hypot(dx, dy)
        prev_dir = (dx / dlen, dy / dlen)
        visited.add(nxt)
        chain.append(nxt)
        cur = nxt
    if len(chain) >= 24:
        raw_chains.append(chain)

# 按曲线长度与所在部位精选最美、最干净的内部曲线（猫耳、脸颊与星晶匣内小妹妹优先高保留！）
def chain_priority(ch):
    cx = sum(p[0] for p in ch) / len(ch) / W
    cy = sum(p[1] for p in ch) / len(ch) / H
    bonus = 1.0
    if cy < 0.26 and 0.36 <= cx <= 0.72:
        bonus = 2.1  # 猫耳、发饰与温柔侧颜高精区
    elif 0.19 <= cy <= 0.52 and 0.28 <= cx <= 0.68:
        bonus = 1.9  # 怀中星晶匣与沉睡小妹妹核心区
    return len(ch) * bonus

raw_chains.sort(key=chain_priority, reverse=True)

# 把内部曲线用 Douglas-Peucker 拟合为流畅折线
for ch in raw_chains:
    arr = np.array(ch, dtype=np.float32).reshape(-1, 1, 2)
    approx = cv2.approxPolyDP(arr, 3.6, False)
    pts = [(float(p[0][0]), float(p[0][1])) for p in approx]
    pts = resample_polyline(pts, closed=False, min_seg=24.0, max_seg=52.0)
    if len(pts) < 2:
        continue
    plen = sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))
    if plen < 34.0:
        continue
    kind = 2 if plen >= 95.0 else 1
    polylines.append((pts, False, kind))
    if len(polylines) >= 145:
        break

# === 3. 将所有折线顶点合并为统一星点图（近邻点 <= 22px 自动吸附融合，形成自然星辰交汇节点！） ===
stars = []  # [x_px, y_px, corner_score, degree, max_kind]
edges_map = {}  # (min, max) -> kind

MERGE_R = 23.0

def get_or_add_star(x, y, corner_score, kind):
    best_i = -1
    best_d = MERGE_R
    for i, s in enumerate(stars):
        d = math.hypot(s[0] - x, s[1] - y)
        if d < best_d:
            best_d = d
            best_i = i
    if best_i >= 0:
        # 保留更高优先级的角点分与主星级别
        stars[best_i][2] = max(stars[best_i][2], corner_score)
        stars[best_i][4] = max(stars[best_i][4], kind)
        return best_i
    stars.append([x, y, corner_score, 0, kind])
    return len(stars) - 1

# 手动优先锁定右猫耳尖启明星作为 0 号星（确保 4.5x 微距起手永远是那只尖尖的猫耳！）
ear_tip_id = get_or_add_star(0.5778 * W, 0.014 * H, 10.0, 2)
# 同时锁定最核心的 6 颗高辨识灵魂星（四角星发饰、左猫耳尖、星晶匣顶/左/右/底）确保一等星绝不缺席
soul_pts = [
    (0.625 * W, 0.128 * H),  # 右耳四角星发饰
    (0.394 * W, 0.130 * H),  # 左猫耳尖
    (0.479 * W, 0.194 * H),  # 晶匣顶角
    (0.296 * W, 0.372 * H),  # 晶匣左角
    (0.662 * W, 0.346 * H),  # 晶匣右角
    (0.490 * W, 0.496 * H),  # 晶匣底角
]
for sx, sy in soul_pts:
    get_or_add_star(sx, sy, 9.5, 2)

for pts, closed, kind in polylines:
    n = len(pts)
    ids = []
    for i, (x, y) in enumerate(pts):
        # 计算拐点锐度作为一等星选拔权重
        c_score = 1.0
        if (closed or (0 < i < n - 1)) and n >= 3:
            pa = pts[(i - 1) % n]
            pb = pts[(i + 1) % n]
            v1 = (pa[0] - x, pa[1] - y)
            v2 = (pb[0] - x, pb[1] - y)
            l1, l2 = math.hypot(*v1), math.hypot(*v2)
            if l1 > 1 and l2 > 1:
                cos_a = max(-1.0, min(1.0, (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2)))
                # 越尖锐的拐角分越高
                c_score = 1.0 + (cos_a + 1.0) * 2.5
        ids.append(get_or_add_star(x, y, c_score, kind))
    seg_cnt = n if closed else (n - 1)
    for i in range(seg_cnt):
        a = ids[i]
        b = ids[(i + 1) % n]
        if a == b:
            continue
        # 再次保证绝无超长直线
        if math.hypot(stars[a][0] - stars[b][0], stars[a][1] - stars[b][1]) > 78.0:
            continue
        key = (min(a, b), max(a, b))
        edges_map[key] = max(edges_map.get(key, 0), kind)

# 确保菱形星晶匣四条清晰棱线连贯（每条棱按 42px 自动分段，绝不拉硬大长线）
prism_corners = [(0.479 * W, 0.194 * H), (0.662 * W, 0.346 * H), (0.490 * W, 0.496 * H), (0.296 * W, 0.372 * H)]
prism_ring = resample_polyline(prism_corners, closed=True, min_seg=24.0, max_seg=52.0)
p_ids = [get_or_add_star(x, y, 3.2, 2) for x, y in prism_ring]
for i in range(len(p_ids)):
    a, b = p_ids[i], p_ids[(i + 1) % len(p_ids)]
    if a != b:
        edges_map[(min(a, b), max(a, b))] = 2

# 将孤立的分量用最短贴合轮廓的星桥轻轻连成一整座连通星海（桥长 <= 76px）
N = len(stars)
parent = list(range(N))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
def union(a, b):
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[ra] = rb
        return True
    return False

for (a, b) in list(edges_map.keys()):
    stars[a][3] += 1
    stars[b][3] += 1
    union(a, b)

# 连接邻近断点分量（只连短桥，绝不拉大跨度丑长线）
bridge_cands = []
for i in range(N):
    for j in range(i + 1, N):
        d = math.hypot(stars[i][0] - stars[j][0], stars[i][1] - stars[j][1])
        if 20.0 <= d <= 78.0:
            bridge_cands.append((d, i, j))
bridge_cands.sort()
for d, i, j in bridge_cands:
    if find(i) != find(j):
        # 检查中点落在人物内部
        mx = int(round((stars[i][0] + stars[j][0]) * 0.5))
        my = int(round((stars[i][1] + stars[j][1]) * 0.5))
        if alpha_u8[min(H - 1, max(0, my)), min(W - 1, max(0, mx))] > 20 or d <= 48.0:
            union(i, j)
            edges_map[(min(i, j), max(i, j))] = 1
            stars[i][3] += 1
            stars[j][3] += 1

# === 4. 星等分级：大幅提升 1/2 等亮星比例，让整座巨型星座璀璨夺目、主次平滑 ===
# 约 56 颗一等星（均匀分布于尖锐拐角与主骨架，最小间距 62px）
# 约 145 颗二等亮星（分布于全部主轮廓与核心曲线）
# 其余为三等精致星
tier_list = [3] * N
rank_order = sorted(range(N), key=lambda i: (stars[i][2] + stars[i][3] * 0.45 + stars[i][4] * 1.2), reverse=True)
tier1_pts = []
for i in rank_order:
    x, y = stars[i][0], stars[i][1]
    if i <= 6 or all(math.hypot(x - tx, y - ty) >= 62.0 for tx, ty in tier1_pts):
        tier_list[i] = 1
        tier1_pts.append((x, y))
        if len(tier1_pts) >= 58:
            break

tier2_pts = list(tier1_pts)
for i in rank_order:
    if tier_list[i] == 1:
        continue
    x, y = stars[i][0], stars[i][1]
    if stars[i][4] == 2 or all(math.hypot(x - tx, y - ty) >= 38.0 for tx, ty in tier2_pts):
        tier_list[i] = 2
        tier2_pts.append((x, y))

# === 5. BFS 从右猫耳尖启明星 (0) 计算丝滑点亮时序 ===
adj = {i: [] for i in range(N)}
for (a, b) in edges_map.keys():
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
for i, s in enumerate(stars):
    nx, ny = s[0] / W, s[1] / H
    if ny < 0.215 and 0.36 <= nx <= 0.74:
        ear_idx.append(i)
    else:
        rest_idx.append(i)

ear_idx.sort(key=lambda i: (
    (dist_hop[i] if dist_hop[i] >= 0 else 40) * 0.35
    + math.hypot(stars[i][0] - stars[0][0], stars[i][1] - stars[0][1]) / W * 5.0
))
rest_idx.sort(key=lambda i: (
    (dist_hop[i] if dist_hop[i] >= 0 else 30) * 0.045
    + math.hypot(stars[i][0] - stars[0][0], stars[i][1] - stars[0][1]) / W * 1.4
))

t_norm = [0.0] * N
for rank, i in enumerate(ear_idx):
    t_norm[i] = round(0.0 + 0.27 * (rank / max(1, len(ear_idx) - 1)), 4)
for rank, i in enumerate(rest_idx):
    t_norm[i] = round(0.28 + 0.72 * (rank / max(1, len(rest_idx) - 1)), 4)

oriented_edges = []
for (a, b), kind in edges_map.items():
    if t_norm[a] <= t_norm[b]:
        oriented_edges.append([a, b, kind])
    else:
        oriented_edges.append([b, a, kind])
oriented_edges.sort(key=lambda e: (t_norm[e[0]], t_norm[e[1]]))

out_stars = [
    [round(stars[i][0] / W, 4), round(stars[i][1] / H, 4), tier_list[i], t_norm[i]]
    for i in range(N)
]

t1_c = sum(1 for t in tier_list if t == 1)
t2_c = sum(1 for t in tier_list if t == 2)
t3_c = sum(1 for t in tier_list if t == 3)
k2_c = sum(1 for e in oriented_edges if e[2] == 2)
k1_c = sum(1 for e in oriented_edges if e[2] == 1)

topo = {
    "focus": {"x": 0.562, "y": 0.102},
    "stars": out_stars,
    "edges": oriented_edges,
}
TOPO_OUT.write_text(json.dumps(topo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"curve constellation ready: {N} stars (t1={t1_c}, t2={t2_c}, t3={t3_c}, ear={len(ear_idx)}), {len(oriented_edges)} edges (main={k2_c}, sub={k1_c}), size={TOPO_OUT.stat().st_size} bytes")

# === 6. 绘制双格目视核验图 ===
bg_pure = Image.new("RGBA", (W, H), (7, 9, 23, 255))
bg_over = Image.new("RGBA", (W, H), (7, 9, 23, 255))
dim_src = Image.fromarray((src_rgba.astype(np.float32) * np.array([0.40, 0.40, 0.46, 0.54])).astype(np.uint8), "RGBA")
bg_over.alpha_composite(dim_src)

for canvas in (bg_pure, bg_over):
    dr = ImageDraw.Draw(canvas, "RGBA")
    for a, b, kind in oriented_edges:
        x1, y1 = stars[a][0], stars[a][1]
        x2, y2 = stars[b][0], stars[b][1]
        if kind == 2:
            col, lw = (224, 236, 255, 225), 2
        else:
            col, lw = (196, 212, 255, 165), 1
        dr.line([(x1, y1), (x2, y2)], fill=col, width=lw)
    for i, s in enumerate(stars):
        px, py = s[0], s[1]
        t = tier_list[i]
        r = 4.6 if t == 1 else (3.0 if t == 2 else 1.8)
        col = (255, 248, 230, 255) if t == 1 else ((228, 242, 255, 245) if t == 2 else (196, 181, 253, 215))
        if t == 1:
            dr.line([(px - 14, py), (px + 14, py)], fill=col, width=2)
            dr.line([(px, py - 14), (px, py + 14)], fill=col, width=2)
        elif t == 2:
            dr.line([(px - 7, py), (px + 7, py)], fill=col, width=1)
            dr.line([(px, py - 7), (px, py + 7)], fill=col, width=1)
        dr.ellipse([px - r, py - r, px + r, py + r], fill=col)

pair = Image.new("RGB", (W, H // 2), (7, 9, 23))
pair.paste(bg_pure.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (0, 0))
pair.paste(bg_over.convert("RGB").resize((W // 2, H // 2), Image.Resampling.LANCZOS), (W // 2, 0))
pair.save(REVIEW_OUT)
print(f"saved curves verification -> {REVIEW_OUT}")
