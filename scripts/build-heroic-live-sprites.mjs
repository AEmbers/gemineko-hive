#!/usr/bin/env node
/**
 * 星穹飒影 2.5D Live2D 级动态立绘构建脚本（12 帧无缝循环 32-bit RGBA 透明 APNG + 透明 GIF 副本）
 *
 * 物理动效分层：
 *  1. 双靴锚定（脚底位移平滑衰减为 0，稳踩地面不漂浮）；
 *  2. 胸腔自然呼吸起伏 + 轻微重心微晃；
 *  3. 头部相位滞后微倾（模拟真实次级惯性）；
 *  4. 长发 / 高马尾 / 虹彩大猫尾 / 宽袖飘带柔风行波（严格保护面部五官与双靴）；
 *  5. 悬浮星穹四芒星微光脉冲粒子（无缝周期循环）；
 *  6. 预乘 Alpha + OpenCV 双三次亚像素重采样（零黑边、零白边、四角全透明）。
 *
 * 用法：
 *   node scripts/build-heroic-live-sprites.mjs --src-dir <staticDir> --out-dir assets/sprites/heroic [--gif-dir assets/sprites/heroic/gif]
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, 'assets', 'sprites', 'heroic');

const PY_LIVE_ANIM = String.raw`
import io
import json
import math
import os
import struct
import sys
import zlib
import cv2
import numpy as np
from PIL import Image, ImageSequence

cfg = json.loads(sys.argv[1])
src_dir = cfg["srcDir"]
out_dir = cfg["outDir"]
gif_dir = cfg["gifDir"]
target_h = int(cfg.get("height", 480))
n_frames = int(cfg.get("frames", 12))
duration_ms = int(cfg.get("duration", 145))
compress_level = int(cfg.get("compressLevel", 9))
preview_out = cfg.get("previewOut", "")


def png_chunk(chunk_type, data):
    return (
        struct.pack(">I", len(data))
        + chunk_type
        + data
        + struct.pack(">I", zlib.crc32(chunk_type + data) & 0xFFFFFFFF)
    )


def extract_png_chunks(pil_im, compress_level=6):
    buf = io.BytesIO()
    pil_im.save(buf, format="PNG", compress_level=compress_level)
    raw = buf.getvalue()
    pos = 8
    ihdr = None
    idats = []
    while pos < len(raw):
        length = struct.unpack(">I", raw[pos : pos + 4])[0]
        ctype = raw[pos + 4 : pos + 8]
        cdata = raw[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            ihdr = cdata
        elif ctype == b"IDAT":
            idats.append(cdata)
    return ihdr, b"".join(idats)


def save_fullframe_apng(frames, dst_path, duration_ms=115, compress_level=6):
    """标准全画布 APNG 写入器：每帧写入完整 w×h（x=0,y=0, dispose_op=1, blend_op=0），彻底杜绝 Pillow 脏矩形裁切导致静止靴底消失或发丝重影。"""
    w, h = frames[0].size
    ihdr0, idat0 = extract_png_chunks(frames[0], compress_level=compress_level)
    out = [b"\x89PNG\r\n\x1a\n", png_chunk(b"IHDR", ihdr0)]
    out.append(png_chunk(b"acTL", struct.pack(">II", len(frames), 0)))
    seq = 0
    # Frame 0: fcTL + IDAT
    fctl0 = struct.pack(">IIIIIHHBB", seq, w, h, 0, 0, duration_ms, 1000, 1, 0)
    seq += 1
    out.append(png_chunk(b"fcTL", fctl0))
    out.append(png_chunk(b"IDAT", idat0))
    # Frame 1..N-1: fcTL + fdAT
    for f in frames[1:]:
        _, idat_k = extract_png_chunks(f, compress_level=compress_level)
        fctl_k = struct.pack(">IIIIIHHBB", seq, w, h, 0, 0, duration_ms, 1000, 1, 0)
        seq += 1
        out.append(png_chunk(b"fcTL", fctl_k))
        out.append(png_chunk(b"fdAT", struct.pack(">I", seq) + idat_k))
        seq += 1
    out.append(png_chunk(b"IEND", b""))
    tmp_path = f"{dst_path}.{os.getpid()}.tmp"
    with open(tmp_path, "wb") as fp:
        fp.write(b"".join(out))
    os.replace(tmp_path, dst_path)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def draw_four_point_star(canvas_f, cx, cy, radius, color_rgb, intensity):
    """在 RGBA float32 (0..1) 画布上叠加一颗精致柔和发光四芒星（预乘加法混合）。"""
    if intensity <= 0.02 or radius < 2.0:
        return
    h, w, _ = canvas_f.shape
    pad = int(math.ceil(radius * 2.2))
    x0 = max(0, int(cx) - pad)
    x1 = min(w, int(cx) + pad + 1)
    y0 = max(0, int(cy) - pad)
    y1 = min(h, int(cy) + pad + 1)
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx = (xx - cx) / radius
    dy = (yy - cy) / radius
    adx = np.abs(dx)
    ady = np.abs(dy)
    dist = np.sqrt(dx * dx + dy * dy)

    # 细长尖锐四芒星光线 + 柔和中心星核光晕
    arm_h = np.exp(-adx * 1.15) * np.exp(-ady * 7.2)
    arm_v = np.exp(-ady * 1.15) * np.exp(-adx * 7.2)
    core = np.exp(-dist * dist * 3.8)
    halo = 0.28 * np.exp(-dist * dist * 1.1)
    star_alpha = np.clip((arm_h + arm_v + core * 0.95 + halo) * intensity, 0.0, 1.0)

    # 中心偏白，外缘带角色星辉色
    white_mix = np.clip(core * 0.85, 0.0, 1.0)[..., None]
    col = np.array(color_rgb, dtype=np.float32)[None, None, :] * (1.0 - white_mix) + white_mix

    region = canvas_f[y0:y1, x0:x1]
    a_s = star_alpha[..., None]
    # Porter-Duff source-over（在非预乘空间内平滑合成，保留透明底纯净度）
    a_d = region[..., 3:4]
    a_out = a_s + a_d * (1.0 - a_s)
    safe_a = np.maximum(a_out, 1e-5)
    rgb_out = (col * a_s + region[..., :3] * a_d * (1.0 - a_s)) / safe_a
    region[..., :3] = np.clip(rgb_out, 0.0, 1.0)
    region[..., 3:4] = np.clip(a_out, 0.0, 1.0)


# 每张立绘的专属星辉配色与 5 颗安全外围星尘锚点（避开脸部，落在指尖/发梢/四周空隙）
SPARKLE_PALETTES = {
    "helium": [(0.13, 0.83, 0.93), (0.65, 0.55, 0.98), (0.40, 0.91, 0.98)],
    "neon": [(0.42, 0.88, 1.0), (0.98, 0.56, 0.94), (1.0, 0.92, 0.55)],
    "hydrogen": [(0.45, 0.82, 1.0), (0.68, 0.55, 1.0), (0.94, 0.62, 0.98)],
    "carbon": [(0.74, 0.56, 1.0), (0.42, 0.86, 1.0), (0.95, 0.72, 1.0)],
    "claude": [(1.0, 0.78, 0.34), (1.0, 0.58, 0.28), (1.0, 0.94, 0.70)],
    "gpt": [(0.82, 0.70, 1.0), (0.62, 0.88, 1.0), (0.98, 0.88, 1.0)],
}

SHADOW_COLORS = {
    "helium": (0.13, 0.62, 0.80),
    "neon": (0.44, 0.36, 0.94),
    "hydrogen": (0.32, 0.46, 0.96),
    "carbon": (0.46, 0.28, 0.86),
    "claude": (0.94, 0.56, 0.22),
    "gpt": (0.58, 0.42, 0.92),
}

SPARKLE_ANCHORS = [
    (0.18, 0.14, 13.0, 0.0),
    (0.84, 0.18, 15.0, 1.3),
    (0.12, 0.44, 10.5, 2.5),
    (0.88, 0.48, 11.5, 3.8),
    (0.20, 0.76, 10.0, 5.0),
    (0.84, 0.78, 11.0, 0.8),
]


def render_live_sprite(src_path, dst_apng, dst_gif):
    name = os.path.basename(src_path)
    role = name.split("-")[0].lower()
    palette = SPARKLE_PALETTES.get(role, SPARKLE_PALETTES["neon"])

    im = Image.open(src_path).convert("RGBA")
    ow, oh = im.size
    if oh != target_h:
        nw = max(1, round(ow * target_h / float(oh)))
        # 预乘 Alpha 高质量缩放，彻底消除缩放白边/黑边
        arr0 = np.asarray(im, dtype=np.float32) / 255.0
        a0 = arr0[..., 3:4]
        pre0 = np.concatenate([arr0[..., :3] * a0, a0], axis=-1)
        pre_s = cv2.resize(pre0, (nw, target_h), interpolation=cv2.INTER_AREA)
        a_s = np.clip(pre_s[..., 3:4], 0.0, 1.0)
        rgb_s = np.where(a_s > 1e-4, pre_s[..., :3] / np.maximum(a_s, 1e-4), 0.0)
        base_f = np.concatenate([np.clip(rgb_s, 0.0, 1.0), a_s], axis=-1)
    else:
        base_f = np.asarray(im, dtype=np.float32) / 255.0

    h, w, _ = base_f.shape
    a_base = base_f[..., 3:4]
    pre_base = np.concatenate([base_f[..., :3] * a_base, a_base], axis=-1).astype(np.float32)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / float(w)
    v = yy / float(h)

    # ---- 预计算平滑连续 2.5D 骨骼权重场 ----
    # 1. 双靴锚定（v >= 0.90 彻底锁死地面，绝不漂浮）
    w_ground = smoothstep(0.91, 0.74, v)
    # 2. 胸腔与上半身呼吸权重
    w_breath = smoothstep(0.90, 0.34, v) * (1.0 - 0.14 * smoothstep(0.24, 0.08, v))
    w_chest = np.exp(-((v - 0.37) / 0.14) ** 2) * smoothstep(0.42, 0.14, np.abs(u - 0.50))
    # 3. 头部微倾（支点在颈部 0.50, 0.25）
    w_head = smoothstep(0.29, 0.19, v) * np.exp(-((u - 0.50) / 0.26) ** 2)
    # 4. 四周飘逸长发 / 高马尾 / 宽袖 / 飘带柔风波浪（严格保护脸部核心椭圆与双靴）
    face_guard = 1.0 - 0.96 * np.exp(-(((u - 0.50) / 0.16) ** 2 + ((v - 0.17) / 0.095) ** 2))
    w_side = smoothstep(0.10, 0.30, np.abs(u - 0.50))
    w_hair_top = smoothstep(0.14, 0.03, v) * smoothstep(0.06, 0.22, np.abs(u - 0.50))
    w_flow = np.clip(w_side + w_hair_top, 0.0, 1.0) * face_guard * smoothstep(0.92, 0.78, v)
    # 5. 左下方大猫尾专属摆动区（避开右腿内侧与靴子）
    w_tail = (
        smoothstep(0.45, 0.22, u)
        * smoothstep(0.50, 0.62, v)
        * smoothstep(0.89, 0.79, v)
    )
    # 6. 跑步动作 (neon-running) 给更轻快的跃动与风速
    is_running = "running" in name
    amp_scale = 1.25 if is_running else 1.0

    # 寻找安全粒子锚点（仅在不覆盖角色高不透明躯干头部核心的位置微调）
    valid_sparkles = []
    for idx, (su, sv, sr, sp) in enumerate(SPARKLE_ANCHORS):
        sx = int(round(su * w))
        sy = int(round(sv * h))
        # 确保不落在脸部中心附近
        if abs(su - 0.50) < 0.22 and 0.08 < sv < 0.30:
            continue
        valid_sparkles.append((su * w, sv * h, sr, sp, palette[idx % len(palette)]))

    pil_frames = []
    gif_frames = []
    key_samples = []
    sample_indices = {0, max(1, n_frames // 4), max(2, n_frames // 2), max(3, (n_frames * 3) // 4)}

    for k in range(n_frames):
        theta = 2.0 * math.pi * k / float(n_frames)
        s1 = math.sin(theta)
        c1 = math.cos(theta)
        s_sway = math.sin(theta - 0.45)
        s_head = math.sin(theta - 0.55)

        # 目标像素 (x, y) 反采原图坐标 (map_x, map_y)
        # 注意：正向移动 (+dx, +dy) 对应反向采样 (xx - dx, yy - dy)
        dx = (
            (2.2 * amp_scale) * s_sway * w_ground
            + (2.4 * amp_scale) * s1 * (u - 0.50) * w_chest
            + (4.8 * amp_scale) * w_flow * np.sin(theta - 7.2 * v + 1.6 * u)
            + (5.2 * amp_scale) * w_tail * np.sin(theta - 0.8 - 4.8 * v)
        )
        dy = (
            -(3.8 * amp_scale) * s1 * w_breath
            + (2.4 * amp_scale) * w_flow * np.cos(theta - 6.6 * v)
        )

        # 头部极克制微倾（约 ±0.85°）
        head_ang = math.radians(0.85 * amp_scale) * s_head
        hx = xx - 0.50 * w
        hy = yy - 0.25 * h
        dx += w_head * (hx * (math.cos(head_ang) - 1.0) - hy * math.sin(head_ang))
        dy += w_head * (hx * math.sin(head_ang) + hy * (math.cos(head_ang) - 1.0))

        map_x = (xx - dx).astype(np.float32)
        map_y = (yy - dy).astype(np.float32)

        warped_pre = cv2.remap(
            pre_base,
            map_x,
            map_y,
            interpolation=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(0.0, 0.0, 0.0, 0.0),
        )
        a_out = np.clip(warped_pre[..., 3:4], 0.0, 1.0)
        # 彻底清空微弱插值噪点与四角边界，保持透明纯洁
        a_out[a_out < 0.015] = 0.0
        rgb_out = np.where(a_out > 1e-4, warped_pre[..., :3] / np.maximum(a_out, 1e-4), 0.0)
        frame_f = np.concatenate([np.clip(rgb_out, 0.0, 1.0), a_out], axis=-1)

        # 离线预烘焙柔和角色主色立体投影（运行时保持 filter: none 零模糊算力，同时拥有电影级悬浮光影）
        shadow_col = SHADOW_COLORS.get(role, SHADOW_COLORS["neon"])
        a_2d = frame_f[..., 3]
        sh_blur = cv2.GaussianBlur(a_2d, (0, 0), sigmaX=6.2, sigmaY=6.2, borderType=cv2.BORDER_CONSTANT)
        sh_shifted = np.zeros_like(sh_blur)
        sh_shift_y = 4
        sh_shifted[sh_shift_y:, :] = sh_blur[:-sh_shift_y, :]
        # 边缘渐隐保护画布四边（防止投影被画布边界硬截断，并确保四角全透明）
        edge_fade = (
            smoothstep(0.0, 0.035, u)
            * smoothstep(1.0, 0.965, u)
            * smoothstep(0.0, 0.025, v)
            * smoothstep(1.0, 0.985, v)
        )
        sh_a = np.clip(sh_shifted * 0.34 * edge_fade, 0.0, 1.0)[..., None]
        sh_rgb = np.array(shadow_col, dtype=np.float32)[None, None, :]
        fg_a = frame_f[..., 3:4]
        out_a = fg_a + sh_a * (1.0 - fg_a)
        safe_out_a = np.maximum(out_a, 1e-5)
        out_rgb = (frame_f[..., :3] * fg_a + sh_rgb * sh_a * (1.0 - fg_a)) / safe_out_a
        frame_f = np.concatenate([np.clip(out_rgb, 0.0, 1.0), np.clip(out_a, 0.0, 1.0)], axis=-1)

        # 叠加无缝循环四芒星微光粒子
        for sx, sy, sr, sp, scol in valid_sparkles:
            pulse = 0.5 * (1.0 + math.sin(theta + sp))
            intensity = (pulse ** 2.2) * 0.85
            drift_y = -6.0 * math.sin(theta + sp)
            drift_x = 2.5 * math.cos(theta + sp)
            draw_four_point_star(frame_f, sx + drift_x, sy + drift_y, sr * (0.72 + 0.35 * pulse), scol, intensity)

        # 强制四角透明
        frame_f[0, 0, :] = 0.0
        frame_f[0, w - 1, :] = 0.0
        frame_f[h - 1, 0, :] = 0.0
        frame_f[h - 1, w - 1, :] = 0.0

        rgba_u8 = np.clip(np.round(frame_f * 255.0), 0, 255).astype(np.uint8)
        # 轻度量化 RGB 至 6-bit 步长（±2/255 肉眼无损）并清零全透明像素 RGB，保留完整 8-bit Alpha，大幅提高 zlib 压缩率
        rgba_u8[..., :3] = ((rgba_u8[..., :3].astype(np.uint16) + 2) // 4 * 4).clip(0, 255).astype(np.uint8)
        rgba_u8[rgba_u8[..., 3] == 0] = 0
        pil_im = Image.fromarray(rgba_u8, mode="RGBA")
        pil_frames.append(pil_im)

        if k in sample_indices:
            key_samples.append(pil_im)

        # 构造干净透明 GIF 帧（255 色自适应调色板 + 255 号透明索引）
        alpha_ch = rgba_u8[..., 3]
        rgb_pil = Image.fromarray(rgba_u8[..., :3], mode="RGB")
        q_im = rgb_pil.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
        q_arr = np.asarray(q_im, dtype=np.uint8).copy()
        q_arr[alpha_ch < 110] = 255
        pal = q_im.getpalette() or []
        if len(pal) < 768:
            pal = pal + [0] * (768 - len(pal))
        pal[255 * 3 : 255 * 3 + 3] = [0, 0, 0]
        gif_f = Image.fromarray(q_arr, mode="P")
        gif_f.putpalette(pal)
        gif_f.info["transparency"] = 255
        gif_frames.append(gif_f)

    os.makedirs(os.path.dirname(os.path.abspath(dst_apng)), exist_ok=True)
    save_fullframe_apng(pil_frames, dst_apng, duration_ms=duration_ms, compress_level=compress_level)

    os.makedirs(os.path.dirname(os.path.abspath(dst_gif)), exist_ok=True)
    tmp_gif = f"{dst_gif}.{os.getpid()}.tmp"
    gif_frames[0].save(
        tmp_gif,
        format="GIF",
        save_all=True,
        append_images=gif_frames[1:],
        duration=duration_ms,
        loop=0,
        disposal=2,
        transparency=255,
        optimize=False,
    )
    os.replace(tmp_gif, dst_gif)

    # 回读验证全部帧均为完整脚底、零裁切（基于角色实体 alpha > 90 检测，避免被外围柔焦烘焙投影干扰）
    verify_im = Image.open(dst_apng)
    bottom_gaps = []
    for vf in ImageSequence.Iterator(verify_im):
        bb = vf.convert("RGBA").getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()
        bottom_gaps.append(h - bb[3] if bb else h)
    if max(bottom_gaps) - min(bottom_gaps) > 4:
        raise RuntimeError(f"APNG 帧底边不一致 ({name}): min={min(bottom_gaps)} max={max(bottom_gaps)}")

    with open(dst_apng, "rb") as fp:
        raw = fp.read()
    has_actl = b"acTL" in raw
    actl_frames = struct.unpack(">II", raw[raw.index(b"acTL") + 4 : raw.index(b"acTL") + 12])[0] if has_actl else 0

    return {
        "file": name,
        "size": [w, h],
        "apngFrames": actl_frames,
        "bottomGapRange": [min(bottom_gaps), max(bottom_gaps)],
        "apngBytes": len(raw),
        "gifBytes": os.path.getsize(dst_gif),
        "samples": key_samples,
    }


files = sorted(f for f in os.listdir(src_dir) if f.lower().endswith(".png"))
summary = []
preview_rows = []
for fn in files:
    stem = os.path.splitext(fn)[0]
    res = render_live_sprite(
        os.path.join(src_dir, fn),
        os.path.join(out_dir, fn),
        os.path.join(gif_dir, f"{stem}.gif"),
    )
    if fn in ("neon-idle.png", "neon-editing.png", "carbon-heroic.png", "gpt-heroic.png"):
        preview_rows.append(res["samples"])
    summary.append({k: v for k, v in res.items() if k != "samples"})

if preview_out and preview_rows:
    # 拼出 4 角色 × 4 关键帧深色底验收板，核验动态过渡与零白边零撕裂
    cell_w = max(im.width for row in preview_rows for im in row)
    cell_h = max(im.height for row in preview_rows for im in row)
    scale_p = 0.45
    pw = int(round(cell_w * scale_p))
    ph = int(round(cell_h * scale_p))
    board = Image.new("RGB", (pw * 4, ph * len(preview_rows)), (16, 20, 36))
    for r_idx, row in enumerate(preview_rows):
        for c_idx, f_im in enumerate(row):
            sm = f_im.resize((pw, ph), Image.Resampling.LANCZOS)
            board.paste(sm, (c_idx * pw, r_idx * ph), sm)
    os.makedirs(os.path.dirname(os.path.abspath(preview_out)), exist_ok=True)
    board.save(preview_out, "PNG")

print(json.dumps(summary, ensure_ascii=False, indent=2))
`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : '1';
    out[k] = v;
  }
  return out;
}

export function buildHeroicLiveSprites({
  srcDir,
  outDir = DEFAULT_OUT_DIR,
  gifDir = path.join(DEFAULT_OUT_DIR, 'gif'),
  height = 480,
  frames = 12,
  duration = 145,
  compressLevel = 9,
  previewOut = '',
}) {
  if (!srcDir || !fs.existsSync(srcDir)) {
    throw new Error(`静态源目录不存在: ${srcDir}`);
  }
  const payload = JSON.stringify({ srcDir, outDir, gifDir, height, frames, duration, compressLevel, previewOut });
  const res = spawnSync('python', ['-c', PY_LIVE_ANIM, payload], {
    encoding: 'utf8',
    timeout: 180_000,
  });
  if (res.status !== 0) {
    throw new Error(`星穹飒影动态立绘生成失败: ${res.stderr || res.stdout}`);
  }
  return JSON.parse(res.stdout.trim());
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = parseArgs(process.argv.slice(2));
  const summary = buildHeroicLiveSprites({
    srcDir: args['src-dir'] || DEFAULT_OUT_DIR,
    outDir: args['out-dir'] || DEFAULT_OUT_DIR,
    gifDir: args['gif-dir'] || path.join(args['out-dir'] || DEFAULT_OUT_DIR, 'gif'),
    height: Number(args.height || 480),
    frames: Number(args.frames || 12),
    duration: Number(args.duration || 145),
    compressLevel: Number(args['compress-level'] || 9),
    previewOut: args['preview-out'] || '',
  });
  console.log(JSON.stringify(summary, null, 2));
}
