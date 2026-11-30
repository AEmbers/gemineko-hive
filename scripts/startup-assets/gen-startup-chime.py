#!/usr/bin/env python3
"""
生成 Gemineko Hive「反重力觉醒 · 破壁染屏」4.60s 电影级卡点开机音效 (assets/audio/startup-chime.mp3)。

精准声学卡点设计（48kHz 立体声）：
  0.00s - 0.62s: 冷淡原版科技底噪与星盘脉冲点击（反差蓄力）
  0.62s - 0.94s: 极速反向吸气 Riser + 金属张力升频
  0.94s - 1.00s: 60ms 抽空静默（Pre-Drop Vacuum 制造震撼反差）
  1.00s        : 电影级 Sub Bass Boom + 玻璃棱镜碎裂飞溅 + 宏大 Dmaj9 圣光和弦轰鸣
  1.75s - 3.10s: 中频平滑侧链闪避，让 1.80s 切入的 5 角色专属开机人声极其清脆突出
  3.10s - 3.80s: 能量波纹横扫全屏立体声 Woosh（严丝合缝卡掀屏光波）
  3.60s - 4.55s: 星钻落定清脆星芒风铃尾音
"""

from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, lfilter, sosfilt, iirpeak

SR = 48000
DUR = 4.60
N = int(SR * DUR)
t = np.arange(N, dtype=np.float64) / SR
rng = np.random.default_rng(20261129)

L = np.zeros(N, dtype=np.float64)
R = np.zeros(N, dtype=np.float64)


def add_stereo(sig_l, sig_r, start_s=0.0):
    i0 = int(round(start_s * SR))
    if i0 >= N:
        return
    ln = min(len(sig_l), N - i0)
    if ln <= 0:
        return
    L[i0:i0 + ln] += sig_l[:ln]
    R[i0:i0 + ln] += sig_r[:ln]


def add_panned(sig, pan=0.0, start_s=0.0):
    """等功率声像放置，pan ∈ [-1, 1]。"""
    ang = (pan + 1.0) * 0.25 * np.pi
    add_stereo(sig * np.cos(ang), sig * np.sin(ang), start_s)


def lowpass(x, cutoff, order=3):
    sos = butter(order, min(cutoff, SR * 0.45) / (SR * 0.5), btype='low', output='sos')
    return sosfilt(sos, x)


def bandpass(x, lo, hi, order=2):
    sos = butter(order, [max(20.0, lo) / (SR * 0.5), min(hi, SR * 0.46) / (SR * 0.5)], btype='band', output='sos')
    return sosfilt(sos, x)


# =========================================================
# 1) 0.00s - 0.94s: 冷酷原版低频科技脉冲 + 反向吸气 Riser
# =========================================================
n_pre = int(0.94 * SR)
tp = np.arange(n_pre) / SR
# 冷淡低频嗡鸣 (55Hz + 110Hz) 随时间略微变亮
hum_env = np.minimum(1.0, tp / 0.14) * np.exp(-np.maximum(0.0, tp - 0.88) / 0.025)
hum_l = (0.28 * np.sin(2 * np.pi * 55.0 * tp) + 0.12 * np.sin(2 * np.pi * 110.2 * tp)) * hum_env
hum_r = (0.28 * np.sin(2 * np.pi * 55.0 * tp + 0.15) + 0.12 * np.sin(2 * np.pi * 109.8 * tp)) * hum_env
add_stereo(hum_l, hum_r, 0.0)

# 3 声星盘极简科技脉冲点击 (0.10s, 0.30s, 0.48s)
for idx, click_t in enumerate([0.10, 0.30, 0.48]):
    cn = int(0.14 * SR)
    tc = np.arange(cn) / SR
    f0 = 880.0 * (1.18 ** idx)
    click = (
        np.sin(2 * np.pi * f0 * tc) * np.exp(-tc * 34.0)
        + 0.45 * np.sin(2 * np.pi * f0 * 2.01 * tc) * np.exp(-tc * 58.0)
    ) * 0.24
    add_panned(click, pan=(-0.35 + idx * 0.35), start_s=click_t)

# 0.54s - 0.94s: 极速反向吸气 Riser + 指数升频张力音
n_rise = int(0.40 * SR)
tr = np.arange(n_rise) / SR
u_rise = tr / 0.40
# 指数升频 FM 紧绷啸叫 (220Hz -> 1980Hz)
freq_sweep = 220.0 * (9.0 ** (u_rise ** 1.35))
phase_sweep = 2.0 * np.pi * np.cumsum(freq_sweep) / SR
fm_mod = 1.6 * (u_rise ** 1.6) * np.sin(phase_sweep * 1.503)
riser_tone = np.sin(phase_sweep + fm_mod) * (u_rise ** 2.1) * 0.34
# 反向空气吸气噪声（逐渐聚向中央）
noise_r = rng.standard_normal(n_rise)
noise_r_f = bandpass(noise_r, 380.0, 6800.0, order=2) * (u_rise ** 2.6) * 0.48
# 尾部在 0.94s 干脆截断进入 60ms 静默真空
cut_fade = np.where(u_rise > 0.93, (1.0 - u_rise) / 0.07, 1.0)
add_stereo((riser_tone + noise_r_f) * cut_fade, (riser_tone * 0.96 - noise_r_f * 0.92) * cut_fade, 0.54)


# =========================================================
# 2) 1.00s: 电影级裂屏 Drop (Sub Boom + 玻璃棱镜崩裂 + 圣光和弦)
# =========================================================
# 2a. Sub Bass 重击冲拳 (120Hz -> 38Hz 指数下潜 + 暖饱和泛音保证小音箱也有劲)
n_boom = int(1.65 * SR)
tb = np.arange(n_boom) / SR
f_boom = 38.0 + 96.0 * np.exp(-tb * 14.5)
ph_boom = 2.0 * np.pi * np.cumsum(f_boom) / SR
sub_raw = np.sin(ph_boom) * (1.0 - np.exp(-tb * 320.0)) * np.exp(-tb * 2.55)
# 轻度 tanh 饱和产生 2/3 次谐波，增强笔记本扬声器可听冲击感
sub_punch = np.tanh(sub_raw * 1.65) * 0.82
# 极短瞬态打击头 (1.00s 精确一击)
transient = lowpass(rng.standard_normal(int(0.06 * SR)), 1600.0) * np.exp(-np.arange(int(0.06 * SR)) / SR * 85.0) * 0.55
sub_punch[:len(transient)] += transient
add_stereo(sub_punch, sub_punch, 1.00)

# 2b. 玻璃/水晶棱镜碎裂飞溅 (36 枚清脆高频泛音在 1.00s - 1.46s 立体声四散)
shatter_ratios = [1.0, 1.189, 1.335, 1.498, 1.782, 2.0, 2.378, 2.669]
for k in range(36):
    delay = 1.00 + (k ** 1.25) * 0.0042 + float(rng.uniform(0.0, 0.014))
    dur_s = float(rng.uniform(0.14, 0.42))
    ns = int(dur_s * SR)
    ts = np.arange(ns) / SR
    base_f = 1760.0 * shatter_ratios[k % len(shatter_ratios)] * float(rng.uniform(0.97, 1.04))
    # 金属/水晶双频 FM 叮当碎响
    sh = (
        np.sin(2 * np.pi * base_f * ts + 1.4 * np.sin(2 * np.pi * base_f * 2.41 * ts) * np.exp(-ts * 22.0))
        * (1.0 - np.exp(-ts * 900.0))
        * np.exp(-ts * float(rng.uniform(9.0, 20.0)))
    )
    amp = (0.15 if k < 10 else 0.095) * float(rng.uniform(0.75, 1.2))
    pan = float(np.sin(k * 1.73) * 0.92)
    add_panned(sh * amp, pan=pan, start_s=delay)

# 2c. 恢弘宽银幕星界和弦 Pad (D major 9: D3, A3, E4, F#4, A4, C#5, D5, F#5)
# 带 1.75s - 3.15s 人声闪避包络，让 1.80s 角色专属开机语音清脆突出
n_pad = int(3.30 * SR)
tpad = np.arange(n_pad) / SR
pad_l = np.zeros(n_pad, dtype=np.float64)
pad_r = np.zeros(n_pad, dtype=np.float64)
chord_freqs = [146.83, 220.00, 293.66, 329.63, 369.99, 440.00, 554.37, 587.33, 739.99]
chord_amps =  [0.24,   0.20,   0.18,   0.14,   0.15,   0.15,   0.11,   0.10,   0.075]
for idx, (cf, ca) in enumerate(zip(chord_freqs, chord_amps)):
    det = 0.0032 * (1 if idx % 2 == 0 else -1)
    # 轻微立体声失谐叠加形成宽广 Chorus 圣光质感
    v_l = np.sin(2 * np.pi * cf * (1.0 + det) * tpad) + 0.35 * np.sin(2 * np.pi * cf * 2.0 * (1.0 - det * 0.6) * tpad)
    v_r = np.sin(2 * np.pi * cf * (1.0 - det) * tpad + 0.4) + 0.35 * np.sin(2 * np.pi * cf * 2.0 * (1.0 + det * 0.6) * tpad + 0.2)
    # 缓慢空气颤动
    lfo = 1.0 + 0.08 * np.sin(2 * np.pi * (0.8 + idx * 0.17) * tpad)
    pad_l += v_l * ca * lfo
    pad_r += v_r * ca * lfo

# 爆发 Attack + 柔和长尾 + 针对 1.80s 人声的平滑中频闪避 (1.72s - 3.15s => 相对于 1.00s 是 0.72s - 2.15s)
pad_env = (1.0 - np.exp(-tpad * 28.0)) * np.exp(-np.maximum(0.0, tpad - 0.65) * 0.92)
duck = np.ones(n_pad, dtype=np.float64)
# 在 pad 时间轴 [0.70s, 2.20s] 平滑降到 0.44，给角色专属人声让出完美中频空间
d_in = np.clip((tpad - 0.62) / 0.16, 0.0, 1.0)
d_out = np.clip((tpad - 2.05) / 0.24, 0.0, 1.0)
duck = 1.0 - 0.56 * d_in * (1.0 - d_out)
pad_l = lowpass(pad_l * pad_env * duck, 4200.0, order=2) * 0.58
pad_r = lowpass(pad_r * pad_env * duck, 4200.0, order=2) * 0.58
add_stereo(pad_l, pad_r, 1.00)

# 1.00s 圣光主星钟敲击 (D5 + A5) 赋予高贵神圣感
for f_bell, amp_b, pan_b in [(587.33, 0.24, -0.18), (880.0, 0.18, 0.18), (1174.66, 0.12, 0.0)]:
    nb = int(1.8 * SR)
    tb2 = np.arange(nb) / SR
    bell = (
        np.sin(2 * np.pi * f_bell * tb2) * np.exp(-tb2 * 2.6)
        + 0.42 * np.sin(2 * np.pi * f_bell * 2.756 * tb2) * np.exp(-tb2 * 6.8)
        + 0.22 * np.sin(2 * np.pi * f_bell * 5.404 * tb2) * np.exp(-tb2 * 13.0)
    ) * (1.0 - np.exp(-tb2 * 500.0)) * amp_b
    add_panned(bell, pan=pan_b, start_s=1.00)


# =========================================================
# 3) 3.06s - 3.88s: 能量波纹横扫全屏立体声 Woosh
# =========================================================
n_woosh = int(0.84 * SR)
tw = np.arange(n_woosh) / SR
uw = tw / 0.84
wn = rng.standard_normal(n_woosh)
# 分 3 段带通串联模拟高频扫过感 (低频冲浪 -> 中高频光刃切割 -> 空气余韵)
w_lo = bandpass(wn, 140.0, 620.0, order=2) * np.sin(np.pi * np.clip(uw * 1.4, 0, 1)) ** 1.6
w_mid = bandpass(wn, 750.0, 3200.0, order=2) * np.sin(np.pi * np.clip((uw - 0.08) * 1.25, 0, 1)) ** 1.8
w_hi = bandpass(wn, 3400.0, 9200.0, order=2) * np.sin(np.pi * np.clip((uw - 0.18) * 1.25, 0, 1)) ** 2.0
# 加一道扫频音律 (320Hz -> 960Hz -> 440Hz) 增添魔法星波质感
w_f = 320.0 + 680.0 * np.sin(np.pi * uw) ** 1.5
w_tone = np.sin(2.0 * np.pi * np.cumsum(w_f) / SR) * (np.sin(np.pi * uw) ** 2.0) * 0.16
woosh_core = (w_lo * 0.52 + w_mid * 0.48 + w_hi * 0.34 + w_tone)
# 立体声声像从中间向双侧展开
wl = woosh_core * (0.85 + 0.25 * np.sin(np.pi * uw))
wr = np.roll(woosh_core, int(0.008 * SR)) * (0.85 + 0.25 * np.sin(np.pi * uw))
add_stereo(wl * 0.72, wr * 0.72, 3.06)


# =========================================================
# 4) 3.56s - 4.55s: 星钻落定清脆星芒风铃尾音 (A5 -> D6 -> E6 -> F#6)
# =========================================================
spark_notes = [
    (3.56, 880.00, -0.36, 0.14),
    (3.66, 1174.66, 0.28, 0.16),
    (3.76, 1318.51, -0.22, 0.15),
    (3.86, 1479.98, 0.18, 0.18),
]
for st_t, nf, npan, namp in spark_notes:
    nn = int(0.75 * SR)
    tn = np.arange(nn) / SR
    chime = (
        np.sin(2 * np.pi * nf * tn) * np.exp(-tn * 4.5)
        + 0.38 * np.sin(2 * np.pi * nf * 2.0 * tn) * np.exp(-tn * 8.5)
        + 0.18 * np.sin(2 * np.pi * nf * 3.01 * tn) * np.exp(-tn * 14.0)
    ) * (1.0 - np.exp(-tn * 600.0)) * namp
    add_panned(chime, pan=npan, start_s=st_t)


# =========================================================
# 5) 轻量宽空间 Schroeder 混响 + 柔和总母带限幅
# =========================================================
def simple_reverb(x_l, x_r, mix=0.22):
    out_l = x_l.copy()
    out_r = x_r.copy()
    delays_l = [int(SR * d) for d in (0.029, 0.043, 0.067, 0.097)]
    delays_r = [int(SR * d) for d in (0.031, 0.047, 0.071, 0.103)]
    gains = [0.42, 0.34, 0.26, 0.18]
    wet_l = np.zeros_like(x_l)
    wet_r = np.zeros_like(x_r)
    for dl, dr, g in zip(delays_l, delays_r, gains):
        wet_l[dl:] += x_l[:-dl] * g
        wet_r[dr:] += x_r[:-dr] * g
    # 二次交叉扩散营造巨厅星穹感
    cross_d = int(SR * 0.053)
    wet_l2 = wet_l.copy()
    wet_r2 = wet_r.copy()
    wet_l2[cross_d:] += wet_r[:-cross_d] * 0.35
    wet_r2[cross_d:] += wet_l[:-cross_d] * 0.35
    wet_l2 = lowpass(wet_l2, 6500.0, order=2)
    wet_r2 = lowpass(wet_r2, 6500.0, order=2)
    return out_l * (1.0 - mix * 0.35) + wet_l2 * mix, out_r * (1.0 - mix * 0.35) + wet_r2 * mix


L, R = simple_reverb(L, R, mix=0.26)

# 尾部 80ms 柔化淡出，避免截断咔哒声
fade_n = int(0.08 * SR)
fade_curve = np.linspace(1.0, 0.0, fade_n)
L[-fade_n:] *= fade_curve
R[-fade_n:] *= fade_curve

# 软限幅与峰值对齐至 -1.0 dBFS (0.891)
stereo = np.stack([L, R], axis=1)
peak = float(np.max(np.abs(stereo))) + 1e-12
stereo = stereo / peak * 0.96
stereo = np.tanh(stereo * 1.15) / np.tanh(1.15) * 0.891

repo_root = Path(__file__).resolve().parents[2]
tmp_wav = repo_root / 'tmp' / 'startup-assets' / 'startup-chime-epic.wav'
tmp_wav.parent.mkdir(parents=True, exist_ok=True)
out_mp3 = repo_root / 'assets' / 'audio' / 'startup-chime.mp3'

pcm16 = np.clip(np.round(stereo * 32767.0), -32768, 32767).astype('<i2')
import wave
with wave.open(str(tmp_wav), 'wb') as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm16.tobytes())

subprocess.run(
    [
        'ffmpeg', '-y', '-loglevel', 'error',
        '-i', str(tmp_wav),
        '-af', 'loudnorm=I=-15:TP=-1.0:LRA=9',
        '-ar', str(SR), '-ac', '2', '-b:a', '192k',
        str(out_mp3),
    ],
    check=True,
)
print(f'[gen-startup-chime] Generated {out_mp3} ({out_mp3.stat().st_size} bytes, {DUR:.2f}s)')
