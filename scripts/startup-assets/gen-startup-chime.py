"""
程序化合成「双子化形」启动动画专用星辉汇聚音效（48 kHz 立体声 WAV）。

时间轴对应：
  - 0.0–0.5s：漫天星空高音闪烁 ping（E 大调五声音阶，2.8–5.5 kHz）
  - 0.5–1.5s：双子星流两组失谐正弦 pad 上滑纯四度 + 1 Hz 环绕声像
  - 1.5–2.6s：双星向中央汇合并升入 A5 音簇 + 2k→8k Hz 带通噪声上扫
  - 2.6s：化形定格水晶铃（E6 非谐分音 + A3 低频绽放）
  - 3.0–4.6s：星座守护余音闪烁与 RT60=1.8s 空间混响自然衰减
"""

from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
DURATION = 4.6
N_SAMPLES = int(SR * DURATION)


def db_to_lin(db: np.ndarray | float) -> np.ndarray | float:
    """将分贝转换为线性振幅。"""
    return np.power(10.0, np.asarray(db) / 20.0) if isinstance(db, np.ndarray) else float(10.0 ** (db / 20.0))


def equal_power_pan(pan: np.ndarray | float) -> tuple[np.ndarray | float, np.ndarray | float]:
    """恒功率声像分配，pan 取值 [-1.0, 1.0]。"""
    clipped = np.clip(pan, -1.0, 1.0)
    angle = (clipped + 1.0) * (np.pi / 4.0)
    return np.cos(angle), np.sin(angle)


def add_stereo_ping(buf: np.ndarray, t0: float, freq: float, amp: float, tau: float, pan: float) -> None:
    """在指定起始时刻叠加一颗带有指数包络的立体声星点 ping。"""
    start = int(t0 * SR)
    length = min(int(0.45 * SR), N_SAMPLES - start)
    if length <= 16:
        return
    t = np.arange(length, dtype=np.float64) / SR
    attack = np.minimum(1.0, t / 0.004)
    env = attack * np.exp(-t / tau)
    sig = amp * env * np.sin(2.0 * np.pi * freq * t)
    g_l, g_r = equal_power_pan(pan)
    buf[start : start + length, 0] += sig * g_l
    buf[start : start + length, 1] += sig * g_r


def synth_twinkle_stars(buf: np.ndarray, rng: np.random.Generator) -> None:
    """0.0–0.5s：漫天星空高音闪烁（E 大调五声音阶，2.8–5.5 kHz）。"""
    # E7 五声音阶附近频点：E7(2637) 向上涵盖 F#7, G#7, B7, C#8, E8 等
    scale_freqs = np.array([2960.0, 3322.4, 3951.1, 4434.9, 5274.0])
    times = np.linspace(0.02, 0.44, 10) + rng.uniform(-0.015, 0.015, 10)
    amp = db_to_lin(-24.0)
    for idx, t0 in enumerate(sorted(np.clip(times, 0.0, 0.46))):
        freq = float(scale_freqs[(idx + rng.integers(0, 2)) % len(scale_freqs)] * rng.uniform(0.996, 1.004))
        pan = float(rng.uniform(-0.85, 0.85))
        # 120ms 指数衰减（-60dB 约在 120ms 或 tau=0.045s，按约 120ms 主体衰减取 tau=0.055s）
        add_stereo_ping(buf, float(t0), freq, amp, tau=0.055, pan=pan)


def synth_twin_orbit_and_merge(buf: np.ndarray, rng: np.random.Generator) -> None:
    """0.5–1.5s 双子星流环绕 + 1.5–2.6s 向中央汇合与带通噪声上扫。"""
    # 0.5–1.5s：A4(440Hz) -> D5(586.67Hz), E5(659.25Hz) -> A5(880Hz)
    s1, e1 = int(0.5 * SR), int(1.5 * SR)
    t1 = np.arange(e1 - s1, dtype=np.float64) / SR
    u1 = t1 / 1.0  # 0..1

    # 平滑上滑纯四度 + 6Hz 颤音（深度约 ±4.5Hz）
    vib1 = 4.5 * np.sin(2.0 * np.pi * 6.0 * t1)
    f_a = 440.0 * ((4.0 / 3.0) ** u1) + vib1
    f_b = 659.25 * ((4.0 / 3.0) ** u1) + vib1 * 1.2

    phase_a1 = 2.0 * np.pi * np.cumsum(f_a) / SR
    phase_a2 = 2.0 * np.pi * np.cumsum(f_a * 1.0045) / SR
    phase_b1 = 2.0 * np.pi * np.cumsum(f_b) / SR
    phase_b2 = 2.0 * np.pi * np.cumsum(f_b * 0.9955) / SR

    pad_a = 0.5 * (np.sin(phase_a1) + 0.7 * np.sin(phase_a2))
    pad_b = 0.5 * (np.sin(phase_b1) + 0.7 * np.sin(phase_b2))

    # 音量从 -30 dB 渐强到 -18 dB
    fade_in_1 = np.minimum(1.0, t1 / 0.08)
    gain_1 = db_to_lin(-30.0 + 12.0 * u1) * fade_in_1

    # 左右各 30° 声像（±0.48），并用 1Hz 反相 LFO 绕圈
    pan_a = -0.48 + 0.34 * np.sin(2.0 * np.pi * 1.0 * t1)
    pan_b = 0.48 - 0.34 * np.sin(2.0 * np.pi * 1.0 * t1)
    al, ar = equal_power_pan(pan_a)
    bl, br = equal_power_pan(pan_b)

    buf[s1:e1, 0] += gain_1 * (pad_a * al + pad_b * bl)
    buf[s1:e1, 1] += gain_1 * (pad_a * ar + pad_b * br)

    # 1.5–2.6s：向中央汇合，升入 A5 (880Hz) 闪烁音簇
    s2, e2 = int(1.5 * SR), int(2.6 * SR)
    t2 = np.arange(e2 - s2, dtype=np.float64) / SR
    u2 = t2 / 1.1

    # 从 D5->A5 与 A5->A5/C#6/E6 闪耀音簇，末段微收束（20ms 顺滑衔接）
    f_merge_a = 586.67 + (880.0 - 586.67) * (u2 ** 0.85)
    f_merge_b = 880.0 + (1108.73 - 880.0) * (u2 ** 1.1)  # A5 -> C#6
    f_shimmer = 1318.51  # E6 隐约铺垫

    # 保持相位连续起始
    p_ma = phase_a1[-1] + 2.0 * np.pi * np.cumsum(f_merge_a) / SR
    p_mb = phase_b1[-1] + 2.0 * np.pi * np.cumsum(f_merge_b) / SR
    p_sh = 2.0 * np.pi * f_shimmer * t2

    cluster = (
        0.48 * np.sin(p_ma)
        + 0.42 * np.sin(p_mb)
        + 0.25 * (u2 ** 1.4) * np.sin(p_sh)
    )
    # 两团从外侧往中央 0 收拢
    pan_m_a = -0.42 * (1.0 - u2) * np.cos(2.0 * np.pi * 1.3 * t2)
    pan_m_b = 0.42 * (1.0 - u2) * np.cos(2.0 * np.pi * 1.3 * t2)
    mal, mar = equal_power_pan(pan_m_a)
    mbl, mbr = equal_power_pan(pan_m_b)

    gain_2 = db_to_lin(-18.0 + 4.0 * u2)
    # 末尾 30ms 快速渐隐避开脉冲爆音
    tail_taper = np.where(t2 > 1.07, np.maximum(0.0, 1.0 - (t2 - 1.07) / 0.03), 1.0)
    buf[s2:e2, 0] += gain_2 * tail_taper * (0.55 * np.sin(p_ma) * mal + 0.55 * np.sin(p_mb) * mbl + 0.22 * cluster)
    buf[s2:e2, 1] += gain_2 * tail_taper * (0.55 * np.sin(p_ma) * mar + 0.55 * np.sin(p_mb) * mbr + 0.22 * cluster)

    # 1.5–2.6s 叠加带通噪声上扫（2k → 8k Hz）
    n_len = e2 - s2
    white_l = rng.standard_normal(n_len)
    white_r = rng.standard_normal(n_len)
    # 分 22 段窄带步进混合交叉，保证时变滤波丝滑且无断层
    n_hops = 22
    hop = n_len // n_hops
    sweep_l = np.zeros(n_len, dtype=np.float64)
    sweep_r = np.zeros(n_len, dtype=np.float64)
    for k in range(n_hops):
        frac = k / max(1, n_hops - 1)
        fc = 2000.0 * ((8000.0 / 2000.0) ** frac)
        lo = max(300.0, fc * 0.72)
        hi = min(SR * 0.45, fc * 1.35)
        sos = butter(3, [lo, hi], btype="bandpass", fs=SR, output="sos")
        fl = sosfilt(sos, white_l)
        fr = sosfilt(sos, white_r)
        i0 = max(0, k * hop - hop // 2)
        i1 = min(n_len, (k + 1) * hop + hop // 2)
        win = np.hanning(i1 - i0)
        sweep_l[i0:i1] += fl[i0:i1] * win
        sweep_r[i0:i1] += fr[i0:i1] * win

    sweep_env = (u2 ** 1.5) * np.where(t2 > 1.04, np.maximum(0.0, 1.0 - (t2 - 1.04) / 0.06), 1.0)
    noise_gain = db_to_lin(-23.0)
    buf[s2:e2, 0] += sweep_l * sweep_env * noise_gain
    buf[s2:e2, 1] += sweep_r * sweep_env * noise_gain


def synth_crystal_bell_and_afterglow(buf: np.ndarray, rng: np.random.Generator) -> None:
    """2.6s 化形定格水晶铃 + A3 低频绽放，3.0–4.6s 零星闪烁余音。"""
    s0 = int(2.6 * SR)
    length = N_SAMPLES - s0
    t = np.arange(length, dtype=np.float64) / SR

    # 水晶铃：基频 E6 (1318.5 Hz)，非谐分音比 [1, 2.76, 5.40, 8.93]
    ratios = [1.0, 2.76, 5.40, 8.93]
    amps = [1.0, 0.5, 0.25, 0.12]
    taus = [1.6, 0.9, 0.5, 0.3]
    attack = np.minimum(1.0, t / 0.0025)

    bell_l = np.zeros(length, dtype=np.float64)
    bell_r = np.zeros(length, dtype=np.float64)
    for idx, (r, a, tau) in enumerate(zip(ratios, amps, taus)):
        freq = 1318.5 * r
        env = attack * np.exp(-t / tau)
        # 微小左右声道分频差营造水晶立体宽度
        bell_l += a * env * np.sin(2.0 * np.pi * freq * t)
        bell_r += a * env * np.sin(2.0 * np.pi * (freq * (1.0 + 0.0008 * (idx + 1))) * t + 0.12 * idx)

    # A3 (220 Hz) 低频绽放 0.8s
    bloom_env = np.minimum(1.0, t / 0.015) * np.exp(-t / 0.32) * np.where(t < 0.85, 1.0, np.exp(-(t - 0.85) / 0.1))
    bloom = 0.55 * bloom_env * (np.sin(2.0 * np.pi * 220.0 * t) + 0.35 * np.sin(2.0 * np.pi * 440.0 * t))

    peak_scale = db_to_lin(-6.0) / max(1e-6, np.max(np.abs(bell_l + bloom)))
    buf[s0:, 0] += (bell_l + bloom) * peak_scale
    buf[s0:, 1] += (bell_r + bloom) * peak_scale

    # 3.0–4.6s：零星闪烁余音（逐渐减弱消散）
    after_times = [3.05, 3.24, 3.48, 3.74, 4.02]
    after_freqs = [3951.1, 5274.0, 4434.9, 3322.4, 5274.0]
    for i, (at, af) in enumerate(zip(after_times, after_freqs)):
        fade_amp = db_to_lin(-28.0 - i * 2.5)
        add_stereo_ping(buf, at, af, fade_amp, tau=0.06, pan=float(rng.uniform(-0.7, 0.7)))


def apply_stereo_reverb(dry: np.ndarray, rng: np.random.Generator, rt60: float = 1.8, wet_mix: float = 0.25) -> np.ndarray:
    """使用去相关指数衰减立体声脉冲响应叠加空间混响，湿声比例 25%。"""
    ir_len = int(rt60 * SR)
    t_ir = np.arange(ir_len, dtype=np.float64) / SR
    # RT60 对应 -60dB 衰减：exp(-6.907755 * t / rt60)
    decay = np.exp(-6.907755 * t_ir / rt60)
    # 轻微 pre-delay 18ms，前段加入稀疏早反射
    pre = int(0.018 * SR)
    ir = np.zeros((ir_len, 2), dtype=np.float64)
    ir[pre:, 0] = rng.standard_normal(ir_len - pre) * decay[pre:]
    ir[pre:, 1] = rng.standard_normal(ir_len - pre) * decay[pre:]

    # 高频微吸收滤波，让混响尾音更温润
    sos_lp = butter(2, 6500.0, btype="lowpass", fs=SR, output="sos")
    ir[:, 0] = sosfilt(sos_lp, ir[:, 0])
    ir[:, 1] = sosfilt(sos_lp, ir[:, 1])

    # 能量归一化 IR
    ir_energy = np.sqrt(np.sum(ir[:, 0] ** 2) + 1e-12)
    ir /= ir_energy

    wet_l = fftconvolve(dry[:, 0], ir[:, 0], mode="full")[:N_SAMPLES]
    wet_r = fftconvolve(dry[:, 1], ir[:, 1], mode="full")[:N_SAMPLES]
    wet = np.column_stack([wet_l, wet_r])

    out = (1.0 - wet_mix) * dry + wet_mix * wet
    # 末尾 80ms 淡出保证无任何 DC/截断余噪
    tail_len = int(0.08 * SR)
    out[-tail_len:] *= np.linspace(1.0, 0.0, tail_len)[:, None]

    # 峰值归一化到 -1 dBFS
    peak = float(np.max(np.abs(out)))
    if peak > 1e-8:
        out *= db_to_lin(-1.0) / peak
    return out


def main() -> None:
    rng = np.random.default_rng(20261129)
    dry = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    synth_twinkle_stars(dry, rng)
    synth_twin_orbit_and_merge(dry, rng)
    synth_crystal_bell_and_afterglow(dry, rng)

    stereo = apply_stereo_reverb(dry, rng, rt60=1.8, wet_mix=0.25)

    out_path = Path("tmp/startup-assets/startup-chime.wav")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = np.clip(np.round(stereo * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(out_path, SR, pcm16)
    print(f"已生成 {out_path} ({SR} Hz, 2 ch, {DURATION:.2f}s)")


if __name__ == "__main__":
    main()
