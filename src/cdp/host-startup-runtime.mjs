/**
 * @file Gemineko Hive v0.9.5「双子化形 × 专属迎宾」60fps 反重力启动动画引擎。
 * 特性：
 * 1. 全程 5 阶段星辰叙事：漫天星空 → 蓝紫/粉金双子星流 → 3300 粒子螺旋化形双子姐姐 → 定格绽放并触发角色专属开机语音 → 化作守护星座退居首页或粒子浮散退场；
 * 2. 使用现成 home-star-gem-{dark,light}.png 精准叠盖于姐姐怀中星钻位置，收尾平滑飞落并旋正融合到 #gemineko-home-emblem；
 * 3. 自动接力 0ms app.asar 深色夜空预热幕布 (#gemineko-0ms-splash)，消除冷启明暗闪屏；
 * 4. 内建前 10 帧帧率检测自动降级与 subtle/off 动效档位适配；正常跨场收尾绝不切断专属开机语音，仅手动跳过/卸载时 180ms 淡出。
 */

import { ROLE_PALETTES } from '../theme/host-theme-config.mjs';
import {
  SISTER_GEM_ANCHOR,
  TWIN_CONSTELLATION_STARS,
  TWIN_CONSTELLATION_EDGES,
} from './twin-constellation.mjs';

/**
 * 构建主窗口 CDP 可直接执行的启动动画引擎片段（定义 initHostStartupEngine）。
 * @returns {string}
 */
export function buildHostStartupRuntimeSnippet() {
  const palettesJson = JSON.stringify(
    Object.fromEntries(
      Object.entries(ROLE_PALETTES).map(([k, v]) => [
        k,
        {
          primary: v.primary,
          accent2: v.accent2,
          accent3: v.accent3,
          sparkColor: v.sparkColor,
          glow: v.glow,
        },
      ]),
    ),
  );
  const gemAnchorJson = JSON.stringify(SISTER_GEM_ANCHOR);
  const starsJson = JSON.stringify(TWIN_CONSTELLATION_STARS);
  const edgesJson = JSON.stringify(TWIN_CONSTELLATION_EDGES);

  return `
  function initHostStartupEngine(ctx) {
    const STAGE_ID = 'gemineko-startup-stage';
    const STYLE_ID = 'gemineko-startup-style';
    const SESSION_KEY = '__gemineko_startup_played_v1__';
    const ZERO_MS_ID = 'gemineko-0ms-splash';
    const STARTUP_PALETTES = ${palettesJson};
    const SISTER_GEM_ANCHOR = ${gemAnchorJson};
    const CONSTELLATION_STARS = ${starsJson};
    const CONSTELLATION_EDGES = ${edgesJson};
    const VALID_ROLES = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];

    let cfg = ctx?.initialConfig || {};
    let activeRun = null;
    let unmounted = false;
    let cancelPendingWait = null;

    function nowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    }

    function clamp01(v) {
      return v <= 0 ? 0 : (v >= 1 ? 1 : v);
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function easeOutCubic(t) {
      const k = 1 - clamp01(t);
      return 1 - k * k * k;
    }

    function easeInOutCubic(t) {
      const x = clamp01(t);
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function isHostReadyForStartup() {
      if (typeof document === 'undefined') return false;
      if (document.readyState === 'loading') return false;
      if (!document.body) return false;
      if (typeof document.visibilityState === 'string' && document.visibilityState === 'hidden') return false;
      const hashStr = String(window.location?.hash || '');
      if (/^#t=/i.test(hashStr)) return false;
      const rootEl = document.getElementById?.('root') || document.getElementById?.('app');
      if (rootEl && Number(rootEl.childElementCount || 0) === 0) return false;
      return true;
    }

    function markSessionPlayed(run) {
      if (!run || run.manual || run.playedMarked) return;
      run.playedMarked = true;
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch {}
    }

    function isDarkScheme() {
      const attr = document.documentElement?.getAttribute('data-gk-scheme');
      if (attr === 'dark') return true;
      if (attr === 'light') return false;
      const cs = document.documentElement?.style?.colorScheme || '';
      if (/dark/i.test(cs)) return true;
      if (/light/i.test(cs)) return false;
      return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }

    function resolvePalette() {
      const accent = cfg?.accentMode;
      const roleKey = accent && STARTUP_PALETTES[accent] ? accent : 'neon';
      return STARTUP_PALETTES[roleKey] || STARTUP_PALETTES.neon;
    }

    function resolveActiveRole() {
      const candidates = [
        cfg?.voice?.lastRole,
        ctx?.getActivity?.()?.role,
        cfg?.accentMode,
      ];
      for (const r of candidates) {
        if (VALID_ROLES.includes(r)) return r;
      }
      return 'neon';
    }

    function shouldAutoPlay() {
      if (unmounted) return false;
      if (cfg?.enabled === false) return false;
      if (cfg?.focusMode === true) return false;
      if (cfg?.motionLevel === 'off') return false;
      if (cfg?.startup?.enabled === false) return false;
      try {
        if (sessionStorage.getItem(SESSION_KEY) === '1') return false;
      } catch {}
      return true;
    }

    function ensureStyle() {
      if (document.getElementById(STYLE_ID)) return;
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = \`
#\${STAGE_ID} {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  cursor: pointer;
  pointer-events: auto;
  opacity: 0;
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
  --gk-st-c1: #3B82F6;
  --gk-st-c2: #A855F7;
  --gk-st-c3: #F472B6;
  --gk-hero-size: min(540px, 68vh, 88vw);
}
#\${STAGE_ID}.is-visible {
  opacity: 1;
}
#\${STAGE_ID} .gk-st-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(64% 60% at 50% 44%, #181D36 0%, #0B0E1C 62%, #060812 100%);
  transition: opacity 560ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID} .gk-st-aurora {
  position: absolute;
  inset: -16%;
  pointer-events: none;
  background:
    radial-gradient(circle at 36% 36%, rgba(96, 165, 250, 0.24), transparent 46%),
    radial-gradient(circle at 64% 42%, rgba(244, 114, 182, 0.20), transparent 44%),
    radial-gradient(circle at 50% 66%, rgba(168, 85, 247, 0.22), transparent 50%);
  opacity: 0.72;
  filter: blur(56px);
  transform: scale(0.94);
  transition: opacity 520ms ease, transform 900ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID}.is-bloom .gk-st-aurora {
  opacity: 0.92;
  transform: scale(1.06);
}
#\${STAGE_ID} .gk-st-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  transition: opacity 420ms ease;
}
#\${STAGE_ID} .gk-st-hero {
  position: relative;
  width: var(--gk-hero-size);
  height: var(--gk-hero-size);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transform: translate3d(0, 0, 0);
}
#\${STAGE_ID} .gk-st-sister-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  transform: scale(0.955);
  filter: drop-shadow(0 0 28px rgba(129, 140, 248, 0.42)) drop-shadow(0 0 18px rgba(244, 114, 182, 0.28));
  will-change: opacity, transform, filter;
  transition:
    opacity 460ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 680ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 460ms ease;
}
#\${STAGE_ID}.is-bloom .gk-st-sister-img {
  opacity: 1;
  transform: scale(1);
}
#\${STAGE_ID} .gk-st-gem-overlay {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  height: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(0.76);
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
  transition:
    opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID}.is-forming .gk-st-gem-overlay {
  opacity: 0.45;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(0.92);
}
#\${STAGE_ID}.is-bloom .gk-st-gem-overlay {
  opacity: 1;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(1);
}
#\${STAGE_ID} .gk-st-gem-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 0 22px rgba(96, 165, 250, 0.65)) drop-shadow(0 0 14px rgba(244, 114, 182, 0.50));
}
#\${STAGE_ID} .gk-st-bloom-flash {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: 64%;
  height: 64%;
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(0.35);
  background: radial-gradient(circle, rgba(255, 255, 255, 0.85) 0%, rgba(165, 180, 252, 0.48) 34%, rgba(244, 114, 182, 0.22) 60%, transparent 78%);
  opacity: 0;
  pointer-events: none;
  filter: blur(8px);
}
#\${STAGE_ID}.is-bloom .gk-st-bloom-flash {
  animation: gkTwinBloomPulse 760ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
#\${STAGE_ID} .gk-st-skip-hint {
  position: fixed;
  bottom: 22px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11.5px;
  letter-spacing: 0.04em;
  padding: 4px 12px;
  border-radius: 999px;
  color: rgba(226, 232, 240, 0.82);
  background: rgba(15, 23, 42, 0.54);
  border: 1px solid rgba(165, 180, 252, 0.24);
  backdrop-filter: blur(8px);
  transition: opacity 260ms ease;
}
#\${STAGE_ID}.is-docking .gk-st-backdrop,
#\${STAGE_ID}.is-docking .gk-st-aurora,
#\${STAGE_ID}.is-docking .gk-st-skip-hint {
  opacity: 0 !important;
}
#\${STAGE_ID}.is-docking .gk-st-sister-img {
  opacity: 0 !important;
  transform: scale(1.03);
  filter: blur(6px) brightness(1.3);
  transition: opacity 380ms ease, transform 460ms ease, filter 420ms ease;
}
#\${STAGE_ID}.is-docking .gk-st-canvas {
  opacity: 0.92;
  transition: opacity 420ms ease 260ms;
}
#\${STAGE_ID}.is-disperse .gk-st-backdrop,
#\${STAGE_ID}.is-disperse .gk-st-aurora,
#\${STAGE_ID}.is-disperse .gk-st-skip-hint {
  opacity: 0 !important;
  transition: opacity 560ms ease;
}
#\${STAGE_ID}.is-disperse .gk-st-sister-img,
#\${STAGE_ID}.is-disperse .gk-st-gem-overlay {
  opacity: 0 !important;
  transform: translate(-50%, -58%) scale(1.05);
  filter: blur(8px);
  transition: opacity 440ms ease, transform 580ms ease, filter 440ms ease;
}
#\${STAGE_ID}.is-disperse .gk-st-sister-img {
  transform: translate3d(0, -14px, 0) scale(1.04);
}
#\${STAGE_ID}.is-disperse .gk-st-canvas {
  opacity: 0;
  transition: opacity 560ms ease 140ms;
}
#\${STAGE_ID}.is-skipped {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 220ms ease !important;
}
@keyframes gkTwinBloomPulse {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.32); }
  28% { opacity: 0.92; transform: translate(-50%, -50%) scale(1.08); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.52); }
}
\`;
      document.head?.appendChild(st);
    }

    function playSynthStartupChime() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ac = new AudioCtx();
        const now = ac.currentTime;
        const notes = [587.33, 739.99, 880.0, 1108.73, 1318.51];
        notes.forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.085);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
          gain.gain.exponentialRampToValueAtTime(0.05, now + idx * 0.085 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 1.1);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now + idx * 0.085);
          osc.stop(now + idx * 0.085 + 1.15);
        });
        return ac;
      } catch {
        return null;
      }
    }

    function handoffZeroMsSplash() {
      try {
        const api = window.__GEMINEKO_0MS_SPLASH__;
        if (api && typeof api.handoff === 'function') {
          const info = api.handoff();
          if (info && Number.isFinite(info.elapsedMs)) return info;
        }
        const el = document.getElementById(ZERO_MS_ID);
        if (el) {
          el.style.transition = 'opacity 220ms ease';
          el.style.opacity = '0';
          setTimeout(() => { try { el.remove(); } catch {} }, 240);
          return { hadSplash: true, elapsedMs: 260 };
        }
      } catch {}
      return { hadSplash: false, elapsedMs: 0 };
    }

    function fadeOutAudio(audio, ms = 180) {
      if (!audio) return;
      try {
        const startVol = Number(audio.volume || 0.85);
        const startAt = nowMs();
        const step = () => {
          const p = Math.min(1, (nowMs() - startAt) / Math.max(40, ms));
          try {
            audio.volume = Math.max(0, startVol * (1 - p));
          } catch {}
          if (p < 1 && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(step);
          } else {
            try { audio.pause(); audio.src = ''; } catch {}
          }
        };
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(step);
        } else {
          try { audio.pause(); audio.src = ''; } catch {}
        }
      } catch {
        try { audio.pause(); } catch {}
      }
    }

    function attachAudioAutoRelease(audio) {
      if (!audio || typeof audio.addEventListener !== 'function') return;
      const cleanup = () => {
        try {
          audio.removeEventListener('ended', cleanup);
          audio.removeEventListener('error', cleanup);
        } catch {}
      };
      audio.addEventListener('ended', cleanup);
      audio.addEventListener('error', cleanup);
    }

    /**
     * 从加载完毕的 sisterImg 采样 3300（或 subtle 1650）个立绘粒子目标点与真实像素色；
     * 若图片尚未完成或处于无 2D context 的测试桩环境，自动退回按双子星座与光弧生成的点阵。
     */
    function buildParticleDeck(totalCount, heroCx, heroCy, heroSize, sisterImg) {
      const blueStreamColors = ['#60A5FA', '#818CF8', '#A855F7', '#C084FC'];
      const pinkGoldColors = ['#F472B6', '#FBBF24', '#FDE68A', '#FB7185'];
      const hexToRgb = (hex) => {
        const h = hex.replace('#', '');
        return [
          parseInt(h.slice(0, 2), 16),
          parseInt(h.slice(2, 4), 16),
          parseInt(h.slice(4, 6), 16),
        ];
      };

      const sampledPoints = [];
      try {
        if (sisterImg && sisterImg.complete && sisterImg.naturalWidth > 0 && typeof document !== 'undefined') {
          const grid = 192;
          const off = document.createElement('canvas');
          off.width = grid;
          off.height = grid;
          const octx = off.getContext && off.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, grid, grid);
            octx.drawImage(sisterImg, 0, 0, grid, grid);
            const imgData = octx.getImageData(0, 0, grid, grid).data;
            const candidates = [];
            for (let py = 0; py < grid; py += 2) {
              for (let px = 0; px < grid; px += 2) {
                const idx = (py * grid + px) * 4;
                const a = imgData[idx + 3];
                if (a > 48) {
                  candidates.push([
                    (px + (Math.random() - 0.5) * 1.6) / grid,
                    (py + (Math.random() - 0.5) * 1.6) / grid,
                    imgData[idx],
                    imgData[idx + 1],
                    imgData[idx + 2],
                  ]);
                }
              }
            }
            if (candidates.length > 60) {
              for (let i = 0; i < totalCount; i++) {
                const pick = candidates[Math.floor((i * 2654435761) % candidates.length)];
                sampledPoints.push(pick);
              }
            }
          }
        }
      } catch {}

      const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
      const particles = new Array(totalCount);

      for (let i = 0; i < totalCount; i++) {
        const group = i % 2; // 0: 蓝紫流, 1: 粉金流
        const streamPalette = group === 0 ? blueStreamColors : pinkGoldColors;
        const [sr, sg, sb] = hexToRgb(streamPalette[i % streamPalette.length]);

        let nx;
        let ny;
        let tr;
        let tg;
        let tb;
        let cIdx = -1;

        if (i < CONSTELLATION_STARS.length) {
          cIdx = i;
          nx = CONSTELLATION_STARS[i].x;
          ny = CONSTELLATION_STARS[i].y;
          tr = 248;
          tg = 250;
          tb = 252;
        } else if (sampledPoints.length > 0) {
          const sp = sampledPoints[i];
          nx = sp[0];
          ny = sp[1];
          tr = sp[2];
          tg = sp[3];
          tb = sp[4];
        } else {
          // 降级兜底目标点：沿星座骨架 + 怀抱星环分布
          const starRef = CONSTELLATION_STARS[i % CONSTELLATION_STARS.length];
          const jitterAngle = (i * 2.39996) % (Math.PI * 2);
          const jitterRad = ((i % 19) / 19) * 0.065;
          nx = clamp01(starRef.x + Math.cos(jitterAngle) * jitterRad);
          ny = clamp01(starRef.y + Math.sin(jitterAngle) * jitterRad);
          tr = sr;
          tg = sg;
          tb = sb;
        }

        const tx = heroCx + (nx - 0.5) * heroSize;
        const ty = heroCy + (ny - 0.5) * heroSize;
        const angle0 = (i * 2.3999632) % (Math.PI * 2);
        const orbitFrac = (i % 120) / 120;

        particles[i] = {
          sx: Math.random() * w,
          sy: Math.random() * h,
          driftX: (Math.random() - 0.5) * 18,
          driftY: (Math.random() - 0.5) * 14,
          tx,
          ty,
          nx,
          ny,
          dx: tx + (Math.random() - 0.5) * 260,
          dy: ty - 45 - Math.random() * 140,
          group,
          sr,
          sg,
          sb,
          tr,
          tg,
          tb,
          r: cIdx >= 0 ? CONSTELLATION_STARS[cIdx].r : (0.95 + (i % 7) * 0.24),
          phase: Math.random() * Math.PI * 2,
          angle0,
          orbitFrac,
          stagger: (i % 37) / 37,
          cIdx,
        };
      }
      return particles;
    }

    function startTwinParticleCanvas(canvas, sisterImg, mode, timing, stateRef) {
      if (!canvas) return () => {};
      const ctx2d = canvas.getContext && canvas.getContext('2d');
      if (!ctx2d) return () => {};

      const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
      let w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      let h = (typeof window !== 'undefined' && window.innerHeight) || 720;
      let heroSize = Math.min(540, h * 0.68, w * 0.88);
      let heroCx = w * 0.5;
      let heroCy = h * 0.5;

      const baseCount = mode === 'subtle' ? 1650 : 3300;
      let particles = buildParticleDeck(baseCount, heroCx, heroCy, heroSize, sisterImg);
      let renderCount = baseCount;
      let sizeMul = 1.0;
      let perfChecked = false;
      const frameDts = [];

      const applySisterSampledTargets = () => {
        if (!sisterImg || !sisterImg.complete || !sisterImg.naturalWidth) return;
        const nextDeck = buildParticleDeck(baseCount, heroCx, heroCy, heroSize, sisterImg);
        for (let i = 0; i < particles.length; i++) {
          particles[i].tx = nextDeck[i].tx;
          particles[i].ty = nextDeck[i].ty;
          particles[i].nx = nextDeck[i].nx;
          particles[i].ny = nextDeck[i].ny;
          particles[i].tr = nextDeck[i].tr;
          particles[i].tg = nextDeck[i].tg;
          particles[i].tb = nextDeck[i].tb;
        }
      };
      if (sisterImg && !sisterImg.complete && typeof sisterImg.addEventListener === 'function') {
        sisterImg.addEventListener('load', applySisterSampledTargets, { once: true });
      }

      const resize = () => {
        w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
        h = (typeof window !== 'undefined' && window.innerHeight) || 720;
        heroSize = Math.min(540, h * 0.68, w * 0.88);
        heroCx = w * 0.5;
        heroCy = h * 0.5;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.tx = heroCx + (p.nx - 0.5) * heroSize;
          p.ty = heroCy + (p.ny - 0.5) * heroSize;
        }
      };
      resize();
      window.addEventListener?.('resize', resize);

      let rafId = 0;
      let stopped = false;
      let lastFrameTs = nowMs();

      const tick = (now) => {
        if (stopped) return;
        const ts = Number.isFinite(now) ? now : nowMs();
        const dtMs = ts - lastFrameTs;
        lastFrameTs = ts;

        // 前 10 帧帧率检测：平均 < 45fps 自动减半粒子保持 60fps 流畅
        if (!perfChecked && dtMs > 1 && dtMs < 120) {
          frameDts.push(dtMs);
          if (frameDts.length >= 10) {
            perfChecked = true;
            const avgDt = frameDts.reduce((a, b) => a + b, 0) / frameDts.length;
            if (avgDt > 22.2) {
              renderCount = Math.max(420, Math.floor(renderCount * 0.5));
              sizeMul = 1.24;
            }
          }
        }

        const elapsed = Math.max(0, ts - stateRef.timelineStartTs);
        const sec = elapsed * 0.001;
        ctx2d.clearRect(0, 0, w, h);

        const isSubtle = mode === 'subtle';
        const orbitRadius = Math.min(w, h) * 0.24;
        const homeCx = stateRef.dockTarget ? stateRef.dockTarget.cx : heroCx;
        const homeCy = stateRef.dockTarget ? stateRef.dockTarget.cy : heroCy;
        const homeCSize = stateRef.dockTarget ? stateRef.dockTarget.constellationSize : 460;

        const constellationPoints = new Array(CONSTELLATION_STARS.length);

        for (let i = 0; i < renderCount; i++) {
          const p = particles[i];
          let x = p.sx;
          let y = p.sy;
          let r = p.sr;
          let g = p.sg;
          let b = p.sb;
          let alpha = 0.78;
          let radius = p.r * sizeMul;

          if (!isSubtle) {
            if (elapsed < timing.tStreamEnd) {
              if (elapsed < timing.tSkyEnd) {
                // 阶段 1 (0 - 500ms)：漫天星空微幅呼吸闪烁
                const skyFade = clamp01(elapsed / 260);
                x = p.sx + Math.sin(sec * 0.9 + p.phase) * p.driftX;
                y = p.sy + Math.cos(sec * 0.8 + p.phase) * p.driftY;
                alpha = skyFade * (0.45 + 0.45 * Math.sin(sec * 3.8 + p.phase));
              } else {
                // 阶段 2 (500 - 1500ms)：蓝紫与粉金双子星流交织环绕旋转
                const u = easeInOutCubic((elapsed - timing.tSkyEnd) / Math.max(1, timing.tStreamEnd - timing.tSkyEnd));
                const armPhase = p.group === 0 ? 0 : Math.PI;
                const spin = sec * 3.4 + p.orbitFrac * Math.PI * 2.4 + armPhase;
                const rad = orbitRadius * (0.48 + 0.56 * p.orbitFrac) * (1.15 - 0.25 * u);
                const ox = heroCx + Math.cos(spin) * rad;
                const oy = heroCy + Math.sin(spin) * rad * 0.78 + Math.sin(spin * 2) * 14;
                const skyX = p.sx + Math.sin(sec * 0.9 + p.phase) * p.driftX;
                const skyY = p.sy + Math.cos(sec * 0.8 + p.phase) * p.driftY;
                x = lerp(skyX, ox, u);
                y = lerp(skyY, oy, u);
                alpha = 0.52 + 0.44 * Math.sin(sec * 5.0 + p.phase);
                radius *= (1 + 0.25 * u);
              }
            } else if (elapsed < timing.tFormEnd) {
              // 阶段 3 (1500 - 2600ms)：两股星尘螺旋合拢并化形落位成双子姐姐
              const rawU = (elapsed - timing.tStreamEnd) / Math.max(1, timing.tFormEnd - timing.tStreamEnd);
              const u = easeOutCubic(clamp01((rawU - p.stagger * 0.22) / 0.78));
              const armPhase = p.group === 0 ? 0 : Math.PI;
              const spin = sec * 3.4 + p.orbitFrac * Math.PI * 2.4 + armPhase;
              const rad = orbitRadius * (0.48 + 0.56 * p.orbitFrac) * 0.9 * (1 - u * 0.7);
              const ox = heroCx + Math.cos(spin) * rad;
              const oy = heroCy + Math.sin(spin) * rad * 0.78;
              x = lerp(ox, p.tx, u);
              y = lerp(oy, p.ty, u);
              r = Math.round(lerp(p.sr, p.tr, u));
              g = Math.round(lerp(p.sg, p.tg, u));
              b = Math.round(lerp(p.sb, p.tb, u));
              alpha = lerp(0.86, 0.82, u);
            } else if (elapsed < timing.tBloomEnd) {
              // 阶段 4 (2600 - 3000ms)：定格绽放，粒子沿立绘轻闪渐隐让位于透明原图
              const u = clamp01((elapsed - timing.tFormEnd) / Math.max(1, timing.tBloomEnd - timing.tFormEnd));
              x = p.tx + Math.sin(sec * 2.4 + p.phase) * 1.4;
              y = p.ty + Math.cos(sec * 2.2 + p.phase) * 1.4;
              r = p.tr;
              g = p.tg;
              b = p.tb;
              alpha = p.cIdx >= 0 ? 0.9 : Math.max(0.18, 0.78 * (1 - u * 0.72));
            } else {
              // 阶段 5 (3000 - 3800ms)：双轨收尾
              const u = easeInOutCubic((elapsed - timing.tBloomEnd) / Math.max(1, timing.tEnd - timing.tBloomEnd));
              if (stateRef.dockMode === 'dock' && p.cIdx >= 0) {
                const targetX = homeCx + (p.nx - SISTER_GEM_ANCHOR.cx) * homeCSize;
                const targetY = homeCy + (p.ny - SISTER_GEM_ANCHOR.cy) * homeCSize;
                x = lerp(p.tx, targetX, u);
                y = lerp(p.ty, targetY, u);
                r = Math.round(lerp(p.tr, 165, u));
                g = Math.round(lerp(p.tg, 180, u));
                b = Math.round(lerp(p.tb, 252, u));
                alpha = 0.95 * (1 - Math.max(0, u - 0.72) / 0.28);
                radius = p.r * (1.1 + 0.3 * (1 - u));
                constellationPoints[p.cIdx] = [x, y, alpha];
              } else {
                const driftU = easeOutCubic(u);
                x = lerp(p.tx, p.dx, driftU);
                y = lerp(p.ty, p.dy, driftU);
                r = p.tr;
                g = p.tg;
                b = p.tb;
                alpha = (1 - driftU) * 0.65;
              }
            }
          } else {
            // subtle 档：省略双子星流（2200ms）
            if (elapsed < timing.tSkyEnd) {
              const skyFade = clamp01(elapsed / 180);
              x = p.sx;
              y = p.sy;
              alpha = skyFade * 0.72;
            } else if (elapsed < timing.tFormEnd) {
              const u = easeOutCubic((elapsed - timing.tSkyEnd) / Math.max(1, timing.tFormEnd - timing.tSkyEnd));
              x = lerp(p.sx, p.tx, u);
              y = lerp(p.sy, p.ty, u);
              r = Math.round(lerp(p.sr, p.tr, u));
              g = Math.round(lerp(p.sg, p.tg, u));
              b = Math.round(lerp(p.sb, p.tb, u));
              alpha = 0.82;
            } else if (elapsed < timing.tBloomEnd) {
              const u = clamp01((elapsed - timing.tFormEnd) / Math.max(1, timing.tBloomEnd - timing.tFormEnd));
              x = p.tx;
              y = p.ty;
              r = p.tr;
              g = p.tg;
              b = p.tb;
              alpha = p.cIdx >= 0 ? 0.9 : Math.max(0.18, 0.75 * (1 - u * 0.72));
            } else {
              const u = easeOutCubic((elapsed - timing.tBloomEnd) / Math.max(1, timing.tEnd - timing.tBloomEnd));
              if (stateRef.dockMode === 'dock' && p.cIdx >= 0) {
                const targetX = homeCx + (p.nx - SISTER_GEM_ANCHOR.cx) * homeCSize;
                const targetY = homeCy + (p.ny - SISTER_GEM_ANCHOR.cy) * homeCSize;
                x = lerp(p.tx, targetX, u);
                y = lerp(p.ty, targetY, u);
                r = 165;
                g = 180;
                b = 252;
                alpha = 0.9 * (1 - Math.max(0, u - 0.72) / 0.28);
                constellationPoints[p.cIdx] = [x, y, alpha];
              } else {
                x = lerp(p.tx, p.dx, u);
                y = lerp(p.ty, p.dy, u);
                r = p.tr;
                g = p.tg;
                b = p.tb;
                alpha = (1 - u) * 0.55;
              }
            }
          }

          if (alpha <= 0.02) continue;
          ctx2d.fillStyle = \`rgba(\${r},\${g},\${b},\${alpha.toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(x, y, radius, 0, Math.PI * 2);
          ctx2d.fill();
        }

        // 在星座守护合拢期绘制星轨连线，与首页常驻守护星座平滑接力
        if (stateRef.dockMode === 'dock' && elapsed >= timing.tBloomEnd) {
          const lineU = clamp01((elapsed - timing.tBloomEnd) / Math.max(1, timing.tEnd - timing.tBloomEnd));
          const lineAlpha = Math.sin(lineU * Math.PI) * 0.42;
          if (lineAlpha > 0.02) {
            ctx2d.save();
            ctx2d.strokeStyle = \`rgba(165, 180, 252, \${lineAlpha.toFixed(3)})\`;
            ctx2d.lineWidth = 1.25;
            ctx2d.beginPath();
            for (let e = 0; e < CONSTELLATION_EDGES.length; e++) {
              const pair = CONSTELLATION_EDGES[e];
              const a = constellationPoints[pair[0]];
              const b = constellationPoints[pair[1]];
              if (a && b) {
                ctx2d.moveTo(a[0], a[1]);
                ctx2d.lineTo(b[0], b[1]);
              }
            }
            ctx2d.stroke();
            ctx2d.restore();
          }
        }

        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(tick);
        }
      };

      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(tick);
      }
      return () => {
        stopped = true;
        if (rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId);
        }
        window.removeEventListener?.('resize', resize);
      };
    }

    function stopActiveRun(immediate = false, preserveVoice = false) {
      if (!activeRun) return;
      const run = activeRun;
      activeRun = null;
      if (!immediate && !run.manual) {
        markSessionPlayed(run);
      }
      run.stopped = true;
      window.__GEMINEKO_STARTUP_PLAYING__ = false;
      for (const tid of run.timers) clearTimeout(tid);
      run.timers.length = 0;
      run.stopCanvas?.();
      window.removeEventListener('keydown', run.onKeyDown, true);
      if (run.hiddenHomeEl) {
        try { run.hiddenHomeEl.style.visibility = ''; } catch {}
        run.hiddenHomeEl = null;
      }
      if (!preserveVoice) {
        if (immediate) {
          try { run.chimeAudio?.pause(); } catch {}
          try { run.voiceAudio?.pause(); } catch {}
          try { run.synthCtx?.close?.(); } catch {}
        } else {
          fadeOutAudio(run.chimeAudio, 180);
          fadeOutAudio(run.voiceAudio, 180);
        }
      }
      if (immediate) {
        try { run.stage?.remove(); } catch {}
      } else if (run.stage) {
        run.stage.classList.add('is-skipped');
        setTimeout(() => { try { run.stage.remove(); } catch {} }, 240);
      }
    }

    function play(opts = {}) {
      if (unmounted) return false;
      const manual = Boolean(opts?.manual);
      if (!manual && !shouldAutoPlay()) return false;

      if (cancelPendingWait) {
        try { cancelPendingWait(); } catch {}
        cancelPendingWait = null;
      }
      if (activeRun) {
        stopActiveRun(true, false);
      }

      window.__GEMINEKO_STARTUP_PLAYING__ = true;
      ensureStyle();
      const dark = isDarkScheme();
      const palette = resolvePalette();
      const activeRole = resolveActiveRole();
      const motionMode = cfg?.motionLevel === 'subtle' ? 'subtle' : 'standard';
      const isEnglish = cfg?.i18n?.mode === 'off';
      const zeroInfo = handoffZeroMsSplash();

      const stage = document.createElement('div');
      stage.id = STAGE_ID;
      if (dark) stage.classList.add('is-dark');
      stage.style.setProperty('--gk-st-c1', palette.primary);
      stage.style.setProperty('--gk-st-c2', palette.accent2);
      stage.style.setProperty('--gk-st-c3', palette.accent3);

      const sisterSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister.png?v=0.9.5\`;
      const gemFile = dark ? 'home-star-gem-dark.png' : 'home-star-gem-light.png';
      const gemSrc = \`\${ctx.server}/gemineko-sprites/\${gemFile}?v=0.9.5\`;
      const skipText = isEnglish ? 'Click anywhere or press Esc to skip' : '点击任意位置或按 Esc 跳过';

      stage.innerHTML = \`
        <div class="gk-st-backdrop"></div>
        <div class="gk-st-aurora"></div>
        <canvas class="gk-st-canvas"></canvas>
        <div class="gk-st-hero">
          <div class="gk-st-bloom-flash"></div>
          <img class="gk-st-sister-img" src="\${sisterSrc}" alt="Gemineko Twin Sister" decoding="async" />
          <div class="gk-st-gem-overlay">
            <img class="gk-st-gem-img" src="\${gemSrc}" alt="Gemineko Star Gem" decoding="async" />
          </div>
        </div>
        <div class="gk-st-skip-hint">\${skipText}</div>
      \`;

      (document.body || document.documentElement)?.appendChild(stage);

      const headOffset = zeroInfo.hadSplash ? 160 : 0;
      const timing = motionMode === 'subtle'
        ? {
            tSkyEnd: Math.max(160, 300 - Math.min(120, headOffset * 0.6)),
            tStreamEnd: Math.max(160, 300 - Math.min(120, headOffset * 0.6)),
            tFormEnd: Math.max(960, 1250 - headOffset),
            tBloomEnd: Math.max(1310, 1600 - headOffset),
            tEnd: Math.max(1910, 2200 - headOffset),
          }
        : {
            tSkyEnd: Math.max(320, 500 - headOffset),
            tStreamEnd: Math.max(1320, 1500 - headOffset),
            tFormEnd: Math.max(2420, 2600 - headOffset),
            tBloomEnd: Math.max(2820, 3000 - headOffset),
            tEnd: Math.max(3620, 3800 - headOffset),
          };

      const stateRef = {
        timelineStartTs: nowMs(),
        dockMode: 'pending',
        dockTarget: null,
      };
      const canvas = stage.querySelector('.gk-st-canvas');
      const sisterImg = stage.querySelector('.gk-st-sister-img');
      const stopCanvas = startTwinParticleCanvas(canvas, sisterImg, motionMode, timing, stateRef);

      const timers = [];
      const addTimer = (fn, ms) => {
        const id = setTimeout(() => {
          if (!run.stopped) fn();
        }, ms);
        timers.push(id);
        return id;
      };

      const run = {
        stage,
        timers,
        stopCanvas,
        stopped: false,
        manual,
        playedMarked: false,
        chimeAudio: null,
        voiceAudio: null,
        synthCtx: null,
        hiddenHomeEl: null,
        onKeyDown: (e) => {
          if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            stopActiveRun(false, false);
          }
        },
      };
      activeRun = run;

      stage.addEventListener('pointerdown', () => {
        stopActiveRun(false, false);
      });
      window.addEventListener('keydown', run.onKeyDown, true);

      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (run.stopped) return;
          stage.classList.add('is-visible');
        });
      } else {
        stage.classList.add('is-visible');
      }

      const beginTimeline = () => {
        if (run.stopped || activeRun !== run) return;
        stateRef.timelineStartTs = nowMs();

        // 怀中星钻在化形末段提前渐显，避免定格突变
        addTimer(() => stage.classList.add('is-forming'), Math.max(180, timing.tFormEnd - 280));
        // 定格绽放：立绘与星钻满清晰度交叉淡入
        addTimer(() => stage.classList.add('is-bloom'), timing.tFormEnd);
        // 确认用户真实观看到演出（>= 420ms）后才锁定 sessionStorage，防止半路重载砍断导致永久失播
        addTimer(() => markSessionPlayed(run), 420);

        const masterSound = cfg?.easterEggs?.soundEnabled !== false && cfg?.voice?.enabled !== false;
        const playChime = masterSound && cfg?.startup?.soundEnabled !== false;
        const playVoice = masterSound && cfg?.startup?.voiceEnabled !== false && cfg?.voice?.startup !== false;
        const rawVol = Number.isFinite(Number(cfg?.voice?.volume)) ? Math.max(0, Math.min(1, Number(cfg.voice.volume))) : 0.85;
        const curHr = new Date().getHours();
        const nightMul = (curHr >= 23 || curHr < 5) ? 0.45 : 1;

        if (playChime && ctx?.server) {
          addTimer(() => {
            try {
              const a = new Audio(\`\${ctx.server}/gemineko-audio/startup-chime.mp3\`);
              a.volume = Math.max(0.05, Math.min(1, 0.72 * rawVol * nightMul));
              attachAudioAutoRelease(a);
              run.chimeAudio = a;
              a.play().catch(() => {
                run.synthCtx = playSynthStartupChime();
              });
            } catch {
              run.synthCtx = playSynthStartupChime();
            }
          }, 30);
        }

        // 定格绽放瞬间触发当前选中角色专属开机语音
        if (playVoice && ctx?.server) {
          addTimer(() => {
            try {
              const voiceSrc = \`\${ctx.server}/gemineko-audio/startup-relay/\${activeRole}.mp3?v=0.9.5\`;
              const v = new Audio(voiceSrc);
              v.volume = Math.max(0.05, Math.min(1, rawVol * nightMul));
              attachAudioAutoRelease(v);
              run.voiceAudio = v;
              window.__geminekoVoice?.registerExternalAudio?.(v);
              v.play().catch(() => {});
            } catch {}
          }, Math.max(380, timing.tFormEnd));
        }

        // 收尾阶段：探测首页星钻可见性决定「守护星座飞落对接」或「粒子浮散退场」
        addTimer(() => {
          const gemOverlay = stage.querySelector('.gk-st-gem-overlay');
          const targetEmblem = document.getElementById('gemineko-home-emblem');
          const targetStage = targetEmblem?.querySelector('.gk-he-stage') || targetEmblem;
          const targetRect = targetStage && typeof targetStage.getBoundingClientRect === 'function'
            ? targetStage.getBoundingClientRect()
            : null;
          const isHomeTargetVisible = Boolean(
            targetRect &&
            targetRect.width > 36 &&
            targetRect.height > 36 &&
            targetRect.top >= -40 &&
            targetRect.bottom <= (window.innerHeight || 1000) + 40
          );

          if (isHomeTargetVisible && gemOverlay && targetEmblem) {
            const srcRect = gemOverlay.getBoundingClientRect();
            const srcCx = srcRect.left + srcRect.width / 2;
            const srcCy = srcRect.top + srcRect.height / 2;
            const dstCx = targetRect.left + targetRect.width / 2;
            const dstCy = targetRect.top + targetRect.height / 2;
            const dx = Math.round(dstCx - srcCx);
            const dy = Math.round(dstCy - srcCy);
            const scale = Number((targetRect.width / Math.max(60, srcRect.width)).toFixed(3));

            const vw = window.innerWidth || 1280;
            const vh = window.innerHeight || 720;
            stateRef.dockMode = 'dock';
            stateRef.dockTarget = {
              cx: dstCx,
              cy: dstCy,
              constellationSize: (vw <= 640 || vh <= 680) ? 330 : 460,
            };

            run.hiddenHomeEl = targetEmblem;
            targetEmblem.style.visibility = 'hidden';
            stage.classList.add('is-docking');

            const flyDur = Math.max(460, timing.tEnd - timing.tBloomEnd - 80);
            gemOverlay.style.transition = \`transform \${flyDur}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease \${Math.max(200, flyDur - 120)}ms\`;
            gemOverlay.style.transform = \`translate(calc(-50% + \${dx}px), calc(-50% + \${dy}px)) rotate(0deg) scale(\${scale})\`;
            gemOverlay.style.opacity = '0.98';

            addTimer(() => {
              if (run.hiddenHomeEl) {
                run.hiddenHomeEl.style.visibility = '';
                run.hiddenHomeEl = null;
              }
              targetEmblem.classList.add('is-sparkling');
              try { window.__GEMINEKO_CONSTELLATION_HANDOFF__?.(); } catch {}
              ctx.spawnStardust?.(dstCx, dstCy, 22, 'spark');
              setTimeout(() => { try { targetEmblem.classList.remove('is-sparkling'); } catch {} }, 640);
            }, Math.max(360, flyDur - 40));
          } else {
            stateRef.dockMode = 'disperse';
            stage.classList.add('is-disperse');
          }
        }, timing.tBloomEnd);

        // 正常收尾仅拆除舞台与视觉定时器，保留 voiceAudio / chimeAudio 跨场自然播完
        addTimer(() => {
          if (activeRun !== run) return;
          stopActiveRun(true, true);
          markSessionPlayed(run);
        }, timing.tEnd + 60);
      };

      // 冷启预加载双子姐姐立绘与星钻 PNG（最多等待 480ms 兜底），防止首帧无图抢跑
      if (manual || typeof Image !== 'function' || !ctx?.server) {
        beginTimeline();
      } else {
        let started = false;
        let readyCount = 0;
        const startOnce = () => {
          if (started || run.stopped) return;
          started = true;
          beginTimeline();
        };
        const markOneReady = () => {
          readyCount += 1;
          if (readyCount >= 2) startOnce();
        };
        addTimer(startOnce, 480);
        for (const srcUrl of [sisterSrc, gemSrc]) {
          try {
            let itemDone = false;
            const onceReady = () => {
              if (itemDone) return;
              itemDone = true;
              markOneReady();
            };
            const imgPre = new Image();
            imgPre.onload = () => {
              if (typeof imgPre.decode === 'function') {
                imgPre.decode().catch(() => {}).finally(onceReady);
              } else {
                onceReady();
              }
            };
            imgPre.onerror = onceReady;
            imgPre.src = srcUrl;
            if (imgPre.complete) onceReady();
          } catch {
            markOneReady();
          }
        }
      }

      return true;
    }

    function applyConfig(nextCfg) {
      if (nextCfg && typeof nextCfg === 'object') {
        cfg = nextCfg;
      }
    }

    function replay(opts = {}) {
      return play({ ...opts, manual: true });
    }

    function maybeAutoPlay() {
      if (!shouldAutoPlay()) return false;
      if (isHostReadyForStartup()) {
        return play({ manual: false });
      }
      if (cancelPendingWait) return true;

      const waitStartedAt = Date.now();
      let pollId = null;
      const cleanupWait = () => {
        if (pollId) {
          clearTimeout(pollId);
          pollId = null;
        }
        try { document.removeEventListener?.('visibilitychange', onReadySignal); } catch {}
        try { document.removeEventListener?.('DOMContentLoaded', onReadySignal); } catch {}
        try { window.removeEventListener?.('hashchange', onReadySignal); } catch {}
        if (cancelPendingWait === cleanupWait) {
          cancelPendingWait = null;
        }
      };
      const onReadySignal = () => {
        if (unmounted) {
          cleanupWait();
          return;
        }
        if (!shouldAutoPlay()) {
          cleanupWait();
          return;
        }
        const elapsed = Date.now() - waitStartedAt;
        const hiddenNow = typeof document.visibilityState === 'string' && document.visibilityState === 'hidden';
        const authTransition = /^#t=/i.test(String(window.location?.hash || ''));
        if (isHostReadyForStartup() || (elapsed >= 4500 && !hiddenNow && !authTransition)) {
          cleanupWait();
          play({ manual: false });
          return;
        }
        if (elapsed >= 8000) {
          cleanupWait();
          return;
        }
        pollId = setTimeout(onReadySignal, 120);
      };

      cancelPendingWait = cleanupWait;
      try { document.addEventListener?.('visibilitychange', onReadySignal); } catch {}
      try { document.addEventListener?.('DOMContentLoaded', onReadySignal); } catch {}
      try { window.addEventListener?.('hashchange', onReadySignal); } catch {}
      pollId = setTimeout(onReadySignal, 120);
      return true;
    }

    function unmount() {
      unmounted = true;
      if (cancelPendingWait) {
        try { cancelPendingWait(); } catch {}
        cancelPendingWait = null;
      }
      stopActiveRun(true, false);
      window.__GEMINEKO_STARTUP_PLAYING__ = false;
      const st = document.getElementById(STYLE_ID);
      if (st) st.remove();
      try {
        if (window.__GEMINEKO_REPLAY_STARTUP__) delete window.__GEMINEKO_REPLAY_STARTUP__;
      } catch {}
    }

    window.__GEMINEKO_REPLAY_STARTUP__ = replay;

    return {
      applyConfig,
      maybeAutoPlay,
      replay,
      unmount,
    };
  }
  `;
}
