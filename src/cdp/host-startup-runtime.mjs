/**
 * @file Gemineko Hive 剧场级反重力启动动画引擎。
 * 1. starlight-sketch（「2K/4K 满帧矢量 · 巨型哈基米星座觉醒」）：
 *    流动深空银河星云 + 472 颗原画采样炫彩星光由潜伏星海骤然点亮成巨型双子女神星座 +
 *    电影级「深空脉冲 × 结晶破碎 × 神圣空灵吟唱」同步音效 BGM + 1254px 无损原画显影 → 星钻旋正对接首页；
 * 2. custom-video（「自定义有声 MP4/WebM 开机视频」）：
 *    直连 Sidecar 206 Range 流媒体接口 /api/startup/video，全屏播完丝滑淡出，未配置时自动回退 starlight-sketch。
 */

import { STARTUP_RELAY_VOICES } from '../theme/voice-catalog.mjs';
import { SISTER_GEM_ANCHOR, STARTUP_CONSTELLATION_MAP } from './twin-constellation.mjs';
import { buildCanvasPerfHelpersSnippet } from './theme/canvas-perf-helpers.mjs';

/**
 * 构建主窗口 CDP 可直接执行的三合一启动动画引擎片段（定义 initHostStartupEngine）。
 * @returns {string}
 */
export function buildHostStartupRuntimeSnippet() {
  const relayVoicesJson = JSON.stringify(STARTUP_RELAY_VOICES);
  const gemAnchorJson = JSON.stringify(SISTER_GEM_ANCHOR);
  const constellationMapJson = JSON.stringify(STARTUP_CONSTELLATION_MAP);
  const canvasPerfSnippet = buildCanvasPerfHelpersSnippet();

  return `
  function initHostStartupEngine(ctx) {
${canvasPerfSnippet}
    const canvasPerf = createGkCanvasPerfHelpers();
    const STAGE_ID = 'gemineko-startup-stage';
    const STYLE_ID = 'gemineko-startup-style';
    const STYLE_VERSION = '2026-12-06-startup-4k-perf-v5';
    const DOCK_FX_CLASS = 'gk-st-dock-fx';
    const SESSION_KEY = '__gemineko_startup_played_v1__';
    let stopDockOpticalFx = null;
    const ZERO_MS_ID = 'gemineko-0ms-splash';
    const RELAY_VOICES = ${relayVoicesJson};
    const SISTER_GEM_ANCHOR = ${gemAnchorJson};
    const CONSTELLATION_MAP = ${constellationMapJson};
    const VALID_ROLES = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'];
    const VALID_STYLES = ['starlight-sketch', 'custom-video'];

    let cfg = ctx?.initialConfig || {};
    let activeRun = null;
    let unmounted = false;
    let cancelPendingWait = null;
    let cachedNebulaByTheme = { indigo: null, obsidian: null };
    let cachedStarSprites = null;

    function nowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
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

    function resolveActiveRole(overrideRole) {
      const candidates = [
        overrideRole,
        cfg?.voice?.lastRole,
        ctx?.getActivity?.()?.role,
        cfg?.accentMode,
      ];
      for (const r of candidates) {
        if (VALID_ROLES.includes(r)) return r;
      }
      return 'neon';
    }

    function normalizeStyle(raw) {
      if (raw === 'twin-goddess' || raw === 'role-awakening') return 'starlight-sketch';
      return VALID_STYLES.includes(raw) ? raw : '';
    }

    function resolveStartupStyle(overrideStyle) {
      return normalizeStyle(overrideStyle) || normalizeStyle(cfg?.startup?.style) || 'starlight-sketch';
    }

    function resolveStartupStageRenderer() {
      const pack = cfg?.activeWidgetPacks?.['startup-stage'];
      const rawId = String(pack?.id || cfg?.widgetSlots?.['startup-stage'] || '').trim().toLowerCase();
      if (rawId === 'native') return 'native';
      if (pack && typeof pack.renderer === 'string' && pack.renderer) return pack.renderer;
      if (rawId === 'official-ss-quick-flash') return 'quick-flash';
      return 'starlight-sketch';
    }

    function shouldAutoPlay() {
      if (unmounted) return false;
      if (cfg?.enabled === false) return false;
      if (cfg?.focusMode === true) return false;
      if (cfg?.motionLevel === 'off') return false;
      if (cfg?.startup?.enabled === false) return false;
      if (resolveStartupStageRenderer() === 'native') return false;
      try {
        if (sessionStorage.getItem(SESSION_KEY) === '1') return false;
      } catch {}
      return true;
    }

    function ensureStyle() {
      const existing = document.getElementById(STYLE_ID);
      if (existing && existing.getAttribute?.('data-gk-v') === STYLE_VERSION) return;
      const st = existing || document.createElement('style');
      st.id = STYLE_ID;
      st.setAttribute?.('data-gk-v', STYLE_VERSION);
      st.textContent = \`
#\${STAGE_ID} {
  position: fixed;
  inset: 0;
  z-index: var(--gk-z-stage, 2147483645);
  isolation: isolate;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  user-select: none;
  cursor: pointer;
  pointer-events: auto;
  opacity: 0;
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1);
  --gk-hero-size: min(700px, 84vh, 92vw);
}
#\${STAGE_ID}.is-visible {
  opacity: 1;
}
#\${STAGE_ID}.is-skipped {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 220ms ease !important;
}

/* ================================================================
   预设一：starlight-sketch（2K/4K 满帧矢量「巨型哈基米星座觉醒」→ 无损原画显影）
   ================================================================ */
#\${STAGE_ID} .gk-sk-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(72% 66% at 50% 48%, #0e132d 0%, #070a1a 56%, #03050d 100%);
  transition: opacity 620ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID}[data-gk-sky="obsidian"] .gk-sk-backdrop {
  background: radial-gradient(64% 60% at 50% 48%, #070b17 0%, #02040a 60%, #010205 100%);
}
#\${STAGE_ID} .gk-sk-bg-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
  transition: opacity 560ms ease;
}
#\${STAGE_ID} .gk-st-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 4;
  transition: opacity 560ms ease;
}
#\${STAGE_ID} .gk-sk-hero {
  position: relative;
  width: var(--gk-hero-size);
  height: var(--gk-hero-size);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 2;
  will-change: transform;
  transform-origin: 50% 50%;
}
#\${STAGE_ID} .gk-sk-lineart {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  pointer-events: none;
  will-change: opacity;
}
#\${STAGE_ID}.is-illuminated .gk-sk-lineart {
  opacity: 0 !important;
  transition: opacity 420ms ease;
}
#\${STAGE_ID} .gk-sk-color {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}
#\${STAGE_ID}.is-illuminated .gk-sk-color {
  opacity: 1;
  animation: gkSkHeroBreath 3.2s ease-in-out infinite;
}
#\${STAGE_ID}.is-docking .gk-sk-color,
#\${STAGE_ID}.is-disperse .gk-sk-color {
  animation: none;
}
@keyframes gkSkHeroBreath {
  0%, 100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(0, -4px, 0) scale(1.009);
  }
}
#\${STAGE_ID} .gk-st-gem-overlay {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  height: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(1);
  opacity: 0;
  pointer-events: none;
  z-index: 6;
  will-change: transform, opacity;
  transition: opacity 160ms ease, transform 520ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID} .gk-st-gem-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

/* 保留温和柔光核心节点（克制、通透，不再使用刺眼长条硬光束） */
#\${STAGE_ID} .gk-sk-cross-flare {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: 10px;
  height: 10px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 5;
}
#\${STAGE_ID} .gk-sk-flare-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 380px;
  height: 380px;
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(0.12);
  opacity: 0;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.88) 0%, rgba(224, 231, 255, 0.52) 26%, rgba(167, 139, 250, 0.18) 54%, transparent 76%);
}
#\${STAGE_ID}.is-illuminated .gk-sk-flare-core {
  animation: gkCrossCore 780ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

/* 电影级思源宋体居中双语字幕（纯正剧场版质感，无廉价胶囊边框） */
#\${STAGE_ID} .gk-sk-subtitles {
  position: fixed;
  left: 50%;
  bottom: clamp(58px, 10.5vh, 114px);
  transform: translateX(-50%) translateY(14px);
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  width: min(900px, 90vw);
  pointer-events: none;
  opacity: 0;
  transition: opacity 640ms ease, transform 720ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-sub-on .gk-sk-subtitles {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
#\${STAGE_ID} .gk-sk-sub-zh {
  font-family: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif;
  font-size: clamp(22px, 2.6vw, 31px);
  font-weight: 600;
  letter-spacing: 0.16em;
  line-height: 1.4;
  color: #f8fafc;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.92), 0 0 18px rgba(147, 197, 253, 0.45);
}
#\${STAGE_ID} .gk-sk-sub-en {
  font-family: "Noto Serif SC", Georgia, "Times New Roman", serif;
  font-size: clamp(12px, 1.15vw, 14.5px);
  font-weight: 400;
  letter-spacing: 0.14em;
  color: rgba(203, 213, 225, 0.84);
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.9);
}

/* 预设一双轨收尾 */
#\${STAGE_ID}.is-docking .gk-sk-backdrop,
#\${STAGE_ID}.is-docking .gk-sk-bg-canvas,
#\${STAGE_ID}.is-docking .gk-st-canvas,
#\${STAGE_ID}.is-docking .gk-sk-subtitles,
#\${STAGE_ID}.is-docking .gk-st-skip-hint {
  opacity: 0 !important;
}
#\${STAGE_ID}.is-docking .gk-sk-color,
#\${STAGE_ID}.is-docking .gk-sk-lineart {
  opacity: 0 !important;
  transform: translate3d(0, 0, 0) scale(0.985);
  transition: opacity 360ms ease, transform 360ms cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${STAGE_ID}.is-disperse .gk-sk-backdrop,
#\${STAGE_ID}.is-disperse .gk-sk-bg-canvas,
#\${STAGE_ID}.is-disperse .gk-st-canvas,
#\${STAGE_ID}.is-disperse .gk-sk-hero,
#\${STAGE_ID}.is-disperse .gk-sk-subtitles,
#\${STAGE_ID}.is-disperse .gk-st-skip-hint {
  opacity: 0 !important;
  transition: opacity 540ms ease !important;
}

/* ================================================================
   custom-video（自定义有声 MP4/WebM 开机视频）
   ================================================================ */
#\${STAGE_ID} .gk-cv-wrap {
  position: absolute;
  inset: 0;
  background: #020308;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 420ms ease;
}
#\${STAGE_ID} .gk-cv-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
#\${STAGE_ID}.is-disperse .gk-cv-wrap {
  opacity: 0;
}

#\${STAGE_ID} .gk-st-skip-hint {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  font-size: 11px;
  letter-spacing: 0.06em;
  padding: 3px 12px;
  border-radius: 999px;
  color: rgba(226, 232, 240, 0.78);
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(165, 180, 252, 0.22);
  transition: opacity 240ms ease;
}

@keyframes gkLineartBreath {
  0%, 100% { opacity: 0.86; }
  50% { opacity: 1; }
}
@keyframes gkCrossBeamH {
  0% { opacity: 0; transform: translate(-50%, -50%) scaleX(0.02) scaleY(0.5); }
  18% { opacity: 1; transform: translate(-50%, -50%) scaleX(1.0) scaleY(1.8); }
  45% { opacity: 0.85; transform: translate(-50%, -50%) scaleX(1.05) scaleY(0.9); }
  100% { opacity: 0; transform: translate(-50%, -50%) scaleX(1.2) scaleY(0.1); }
}
@keyframes gkCrossBeamV {
  0% { opacity: 0; transform: translate(-50%, -50%) scaleY(0.02) scaleX(0.5); }
  18% { opacity: 1; transform: translate(-50%, -50%) scaleY(1.0) scaleX(1.8); }
  45% { opacity: 0.85; transform: translate(-50%, -50%) scaleY(1.05) scaleX(0.9); }
  100% { opacity: 0; transform: translate(-50%, -50%) scaleY(1.2) scaleX(0.1); }
}
@keyframes gkCrossCore {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.15); }
  18% { opacity: 1; transform: translate(-50%, -50%) scale(1.25); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(2.1); }
}
@keyframes gkRhSpinCw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes gkRhSpinCcw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }

/* ================================================================
   星钻落地极简光学收尾（单层轻量全屏 Canvas 矢量引擎，零大纹理光栅化卡顿）
   ================================================================ */
.gk-st-dock-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: var(--gk-z-stage, 2147483645);
  display: block;
}
html[data-gk-startup-playing="1"] #gemineko-reasoning-pill-trigger,
html[data-gk-startup-playing="1"] #gemineko-reasoning-slider-pop,
html[data-gk-startup-playing="1"] #gemineko-cdp-composer-dock,
html[data-gk-startup-playing="1"] #gemineko-dock-minibar {
  visibility: hidden !important;
}
html[data-gk-motion="off"] .gk-st-dock-fx {
  display: none !important;
}
@media (prefers-reduced-motion: reduce) {
  #\${STAGE_ID},
  #\${STAGE_ID} .gk-sk-backdrop,
  #\${STAGE_ID} .gk-sk-bg-canvas,
  #\${STAGE_ID} .gk-st-canvas,
  #\${STAGE_ID} .gk-sk-lineart,
  #\${STAGE_ID} .gk-sk-color,
  #\${STAGE_ID} .gk-st-gem-overlay,
  #\${STAGE_ID} .gk-sk-flare-core,
  #\${STAGE_ID} .gk-sk-subtitles,
  #\${STAGE_ID} .gk-cv-wrap,
  #\${STAGE_ID} .gk-st-skip-hint {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0.01ms !important;
  }
}
\`;
      if (!existing) document.head?.appendChild(st);
    }

    /** 清理尚未散尽的启动对接光学特效节点与动画帧 */
    function clearDockingOpticalFx() {
      if (typeof stopDockOpticalFx === 'function') {
        try { stopDockOpticalFx(); } catch {}
        stopDockOpticalFx = null;
      }
      try {
        document.querySelectorAll('.' + DOCK_FX_CLASS).forEach((el) => {
          try { el.remove(); } catch {}
        });
      } catch {}
    }

    /** 解析十六进制或 rgb 颜色为 [r, g, b]，便于 Canvas 高精度透明渐变绘制 */
    function parseDockColorRgb(raw, fallback) {
      const s = String(raw || '').trim();
      const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (hex) {
        const h = hex[1];
        if (h.length === 3) {
          return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
        }
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      }
      const rgb = s.match(/rgba?\\(\\s*([0-9.]+)\\s*,\\s*([0-9.]+)\\s*,\\s*([0-9.]+)/i);
      if (rgb) return [Math.round(Number(rgb[1])), Math.round(Number(rgb[2])), Math.round(Number(rgb[3]))];
      return fallback;
    }

    /**
     * 星钻落位极简光学特效（Canvas 120fps 矢量引擎，彻底消除超大 DOM 纹理卡顿）：
     * 1. 阶梯接力扫屏液态涟漪：纤细毛细初波轻快掠过 + 主折射波与柔和余波一前一后充沛扫出屏幕四角外；
     * 2. 极细横向棱镜眩光（Anamorphic Flare），呼应星钻两侧微细光针；
     * 3. 9 颗 360° 柔和飘散的极细腻光学微尘与针状四芒星芒。
     */
    function spawnStartupDockingOpticalFx(cx, cy) {
      if (typeof document === 'undefined' || !document.body) return;
      if (document.documentElement?.getAttribute('data-gk-motion') === 'off') return;
      ensureStyle();
      clearDockingOpticalFx();

      const vw = Math.max(320, window.innerWidth || 1280);
      const vh = Math.max(240, window.innerHeight || 800);
      const dark = isDarkScheme();
      // 限制 DPR 上限 1.5 且受 1080p 像素预算封顶：4K 125% 下避免全屏 3840x2160 逐帧填充
      const cappedDpr = Math.min(1.5, canvasPerf.clampCanvasDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1));
      const dockMetrics = canvasPerf.computeBoundedCanvasSize(vw, vh, cappedDpr, {
        maxDpr: 1.5,
        maxPixels: canvasPerf.MAX_STAGE_CANVAS_PIXELS,
      });

      // 联动星钻背后双环光晕，模拟晶石轻点水面的受压回弹波源（放进 rAF 避免第 0ms 同步强回流）
      const haloEl = document.querySelector('#gemineko-home-emblem .gk-he-constellation');
      if (haloEl) {
        haloEl.classList.remove('gk-halo-ripple-pulse');
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            try { haloEl.classList.add('gk-halo-ripple-pulse'); } catch {}
          });
        } else {
          haloEl.classList.add('gk-halo-ripple-pulse');
        }
        setTimeout(() => { try { haloEl.classList.remove('gk-halo-ripple-pulse'); } catch {} }, 860);
      }

      // 读取当前角色主题色板，确保涟漪与角色极光气质完全统一
      let cPrimary = [56, 189, 248];
      let cAccent2 = [139, 92, 246];
      let cAccent3 = dark ? [244, 63, 142] : [244, 114, 182];
      try {
        const cs = window.getComputedStyle?.(document.documentElement);
        if (cs) {
          cPrimary = parseDockColorRgb(cs.getPropertyValue('--gk-role-primary'), cPrimary);
          cAccent2 = parseDockColorRgb(cs.getPropertyValue('--gk-role-accent2'), cAccent2);
          cAccent3 = parseDockColorRgb(cs.getPropertyValue('--gk-role-accent3'), cAccent3);
        }
      } catch {}
      const rgba = (rgb, a) => \`rgba(\${rgb[0]}, \${rgb[1]}, \${rgb[2]}, \${Math.max(0, Math.min(1, a)).toFixed(4)})\`;

      const canvas = document.createElement('canvas');
      canvas.className = 'gk-st-dock-canvas ' + DOCK_FX_CLASS;
      canvas.width = dockMetrics.bufferWidth;
      canvas.height = dockMetrics.bufferHeight;
      document.body.appendChild(canvas);

      const g = canvas.getContext ? canvas.getContext('2d') : null;
      if (!g) {
        canvas.remove();
        return;
      }

      const farthestR = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
      const fullExitR = farthestR * 1.18 + 90;
      const impactEndR = farthestR * 0.80 + 40;

      // 三道阶梯接力扫屏波纹：撞击瞬间充沛起波（零发涩），中后段采用优雅柔和的慢扩阻尼与清透长余韵缓缓荡出四角
      const ripples = [
        { kind: 'impact', delay: 0, dur: 1280, r0: 28, r1: impactEndR, band: 34, peak: dark ? 0.74 : 0.62, exp: 2.05 },
        { kind: 'primary', delay: 130, dur: 2180, r0: 32, r1: fullExitR, band: 92, peak: dark ? 0.78 : 0.66, exp: 1.92 },
        { kind: 'trailing', delay: 340, dur: 2580, r0: 30, r1: fullExitR * 1.05, band: 134, peak: dark ? 0.58 : 0.48, exp: 1.80 },
      ];

      // 9 颗 360° 极细腻光学微尘与针状四芒微闪（离屏预烘焙微尘光晕 Sprite，消除主循环渐变分配）
      const motePalette = [cPrimary, cAccent2, cAccent3];
      const moteGlowSprites = motePalette.map((col) => {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
        const sc = document.createElement('canvas');
        sc.width = 32;
        sc.height = 32;
        const sctx = sc.getContext && sc.getContext('2d');
        if (!sctx || typeof sctx.createRadialGradient !== 'function') return null;
        const mg = sctx.createRadialGradient(16, 16, 0, 16, 16, 15);
        mg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        mg.addColorStop(0.42, rgba(col, 0.62));
        mg.addColorStop(1, rgba(col, 0));
        sctx.fillStyle = mg;
        sctx.fillRect(0, 0, 32, 32);
        return sc;
      });
      const motes = [];
      const moteCount = 9;
      for (let i = 0; i < moteCount; i++) {
        const isGlint = i % 3 === 0;
        const ang = (Math.PI * 2 * i) / moteCount + (Math.random() - 0.5) * 0.42;
        const colIdx = i % motePalette.length;
        motes.push({
          isGlint,
          ang,
          r0: 24 + Math.random() * 12,
          r1: 112 + Math.random() * 76,
          size: isGlint ? 5.2 + Math.random() * 2.2 : 1.7 + Math.random() * 1.2,
          dur: 1350 + Math.random() * 480,
          delay: 30 + Math.random() * 110,
          colIdx,
          col: motePalette[colIdx],
          peak: isGlint ? (dark ? 0.90 : 0.82) : (dark ? 0.80 : 0.70),
        });
      }

      const totalDur = 2960;
      let prevTs = null;
      let elapsed = 0;
      let rafId = 0;
      let stopped = false;
      const dockPacing = canvasPerf.createFramePacingGuard();
      const isDockHidden = () => typeof document !== 'undefined' && Boolean(document.hidden);

      const onDockVisibility = () => {
        if (stopped) return;
        if (isDockHidden()) {
          if (rafId) {
            try { cancelAnimationFrame(rafId); } catch {}
            rafId = 0;
          }
          prevTs = null;
          dockPacing.reset();
        } else if (!rafId && typeof requestAnimationFrame === 'function') {
          prevTs = null;
          dockPacing.reset();
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      const cleanup = () => {
        if (stopped) return;
        stopped = true;
        if (rafId) {
          try { cancelAnimationFrame(rafId); } catch {}
          rafId = 0;
        }
        try { document.removeEventListener?.('visibilitychange', onDockVisibility); } catch {}
        if (canvas.isConnected) {
          try { canvas.remove(); } catch {}
        }
        if (stopDockOpticalFx === cleanup) stopDockOpticalFx = null;
      };
      stopDockOpticalFx = cleanup;
      try { document.addEventListener?.('visibilitychange', onDockVisibility); } catch {}

      // 真实镜面水波慢扩曲线（exp ≈ 1.8~2.05）：u=0 初速约为均速 2 倍零顿挫，中后段从容舒展缓缓荡向屏幕边缘
      const evalRippleProgress = (u, exp = 1.92) => {
        if (u <= 0) return 0;
        if (u >= 1) return 1;
        return 1 - Math.pow(1 - u, exp);
      };

      const smoothStep = (t) => {
        const x = Math.max(0, Math.min(1, t));
        return x * x * (3 - 2 * x);
      };

      // 迅捷点亮 + 中段清透平台保持 + 破界温柔收隐：确保主波与余波在缓缓扩散全程清晰优雅，绝不半路突然消失
      const evalRippleAlpha = (u, kind, peak) => {
        if (u <= 0 || u >= 1) return 0;
        const attack = kind === 'impact' ? 0.06 : 0.09;
        if (u < attack) return peak * smoothStep(u / attack);
        if (kind === 'impact') {
          const tail = (u - attack) / (1 - attack);
          return peak * Math.pow(1 - tail, 1.45);
        }
        if (u < 0.68) {
          const mid = (u - attack) / (0.68 - attack);
          return peak * (1 - 0.26 * mid);
        }
        const tail = (u - 0.68) / 0.32;
        return peak * 0.74 * (1 - smoothStep(tail));
      };

      const renderFrame = (ts) => {
        if (stopped || !canvas.isConnected) return;
        if (isDockHidden()) {
          rafId = 0;
          prevTs = null;
          return;
        }
        const curTs = Number.isFinite(ts) ? ts : nowMs();
        if (!dockPacing.shouldRender(curTs)) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
        const frameStartTs = nowMs();
        const dtMs = prevTs === null ? 0 : canvasPerf.clampFrameDt((curTs - prevTs) * 0.001) * 1000;
        prevTs = curTs;
        elapsed += dtMs;
        if (elapsed >= totalDur) {
          cleanup();
          return;
        }

        g.setTransform(dockMetrics.scaleX, 0, 0, dockMetrics.scaleY, 0, 0);
        g.clearRect(0, 0, vw, vh);
        g.globalCompositeOperation = dark ? 'lighter' : 'source-over';

        // 1. 阶梯接力液态光学涟漪（evenodd 环形填充：只渲染波带本身，零圆心无效像素开销）
        for (let i = 0; i < ripples.length; i++) {
          const w = ripples[i];
          const localMs = elapsed - w.delay;
          if (localMs <= 0 || localMs >= w.dur) continue;
          const u = localMs / w.dur;
          const ease = evalRippleProgress(u, w.exp);
          const rOuter = w.r0 + (w.r1 - w.r0) * ease;
          const alpha = evalRippleAlpha(u, w.kind, w.peak);
          if (alpha <= 0.004 || rOuter <= 6) continue;

          const band = w.band * (0.55 + 0.65 * Math.pow(ease, 0.65));
          const rInner = Math.max(0, rOuter - band);
          const rPaintOuter = rOuter + 10;
          const grad = g.createRadialGradient(cx, cy, rInner, cx, cy, rPaintOuter);

          if (w.kind === 'impact') {
            grad.addColorStop(0, rgba(cPrimary, 0));
            grad.addColorStop(0.56, rgba(cPrimary, 0.15 * alpha));
            grad.addColorStop(0.82, rgba(cPrimary, 0.44 * alpha));
            grad.addColorStop(0.92, \`rgba(255, 255, 255, \${(0.72 * alpha).toFixed(4)})\`);
            grad.addColorStop(1, rgba(cPrimary, 0));
          } else {
            const softMul = w.kind === 'trailing' ? 0.78 : 1.0;
            grad.addColorStop(0, rgba(cAccent2, 0));
            grad.addColorStop(0.28, rgba(cAccent2, 0.10 * alpha * softMul));
            grad.addColorStop(0.56, rgba(cAccent3, 0.22 * alpha * softMul));
            grad.addColorStop(0.80, rgba(cPrimary, 0.34 * alpha * softMul));
            grad.addColorStop(0.90, \`rgba(255, 255, 255, \${(0.50 * alpha * softMul).toFixed(4)})\`);
            grad.addColorStop(1, rgba(cPrimary, 0));
          }

          g.fillStyle = grad;
          g.beginPath();
          g.arc(cx, cy, rPaintOuter, 0, Math.PI * 2, false);
          if (rInner > 2) {
            g.moveTo(cx + rInner, cy);
            g.arc(cx, cy, rInner, 0, Math.PI * 2, true);
          }
          g.fill('evenodd');

          // 纤细高光折射液面刃（初波锐利白刃、主波清透主色刃、余波极细柔光尾刃，增强缓慢扩散层次感）
          if (w.kind !== 'trailing') {
            g.strokeStyle = w.kind === 'impact'
              ? \`rgba(255, 255, 255, \${(0.64 * alpha).toFixed(4)})\`
              : rgba(cPrimary, (dark ? 0.58 : 0.50) * alpha);
            g.lineWidth = w.kind === 'impact' ? 1.35 : 1.65;
            g.beginPath();
            g.arc(cx, cy, rOuter, 0, Math.PI * 2);
            g.stroke();
          } else {
            g.strokeStyle = rgba(cAccent2, (dark ? 0.34 : 0.28) * alpha);
            g.lineWidth = 1.05;
            g.beginPath();
            g.arc(cx, cy, rOuter, 0, Math.PI * 2);
            g.stroke();
          }
        }

        // 2. 极细横向棱镜眩光（与冲击瞬间同步点亮，流畅舒展收束）
        const flareDur = 760;
        if (elapsed < flareDur) {
          const fu = elapsed / flareDur;
          const fEase = evalRippleProgress(fu, 3.0);
          const fAlpha = fu < 0.10 ? smoothStep(fu / 0.10) : Math.pow(1 - (fu - 0.10) / 0.90, 1.6);
          const halfW = Math.min(280, vw * 0.29) * (0.08 + 1.02 * fEase);

          // 柔光椭圆棱镜核心
          const coreR = 72 * (0.38 + 0.78 * fEase);
          g.save();
          g.translate(cx, cy);
          g.scale(1.8, 0.26);
          const coreGrad = g.createRadialGradient(0, 0, 0, 0, 0, coreR);
          coreGrad.addColorStop(0, \`rgba(255, 255, 255, \${(0.74 * fAlpha).toFixed(4)})\`);
          coreGrad.addColorStop(0.38, rgba(cPrimary, 0.34 * fAlpha));
          coreGrad.addColorStop(0.72, rgba(cAccent2, 0.15 * fAlpha));
          coreGrad.addColorStop(1, rgba(cAccent2, 0));
          g.fillStyle = coreGrad;
          g.beginPath();
          g.arc(0, 0, coreR, 0, Math.PI * 2);
          g.fill();
          g.restore();

          // 1.5~2px 极细虹彩横向光刃
          const beamGrad = g.createLinearGradient(cx - halfW, cy, cx + halfW, cy);
          beamGrad.addColorStop(0, rgba(cPrimary, 0));
          beamGrad.addColorStop(0.24, rgba(cPrimary, 0.44 * fAlpha));
          beamGrad.addColorStop(0.45, rgba(cPrimary, 0.84 * fAlpha));
          beamGrad.addColorStop(0.50, \`rgba(255, 255, 255, \${(0.94 * fAlpha).toFixed(4)})\`);
          beamGrad.addColorStop(0.55, rgba(cAccent3, 0.80 * fAlpha));
          beamGrad.addColorStop(0.76, rgba(cAccent2, 0.42 * fAlpha));
          beamGrad.addColorStop(1, rgba(cAccent2, 0));
          g.strokeStyle = beamGrad;
          g.lineWidth = dark ? 2.0 : 1.5;
          g.beginPath();
          g.moveTo(cx - halfW, cy);
          g.lineTo(cx + halfW, cy);
          g.stroke();
        }

        // 3. 9 颗 360° 极细腻光学微尘 + 针状四芒星芒（同样柔和启停）
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          const ml = elapsed - m.delay;
          if (ml <= 0 || ml >= m.dur) continue;
          const mu = ml / m.dur;
          const mEase = evalRippleProgress(mu, 1.55, 1.3);
          const mAlpha = mu < 0.26 ? (m.peak * smoothStep(mu / 0.26)) : (m.peak * (1 - smoothStep((mu - 0.26) / 0.74)));
          const dist = m.r0 + (m.r1 - m.r0) * mEase;
          const mx = cx + Math.cos(m.ang) * dist;
          const my = cy + Math.sin(m.ang) * dist - 12 * mEase;

          if (m.isGlint) {
            const len = m.size * (0.65 + 0.45 * mEase);
            g.strokeStyle = rgba(m.col, 0.88 * mAlpha);
            g.lineWidth = 1.15;
            g.beginPath();
            g.moveTo(mx - len, my);
            g.lineTo(mx + len, my);
            g.moveTo(mx, my - len);
            g.lineTo(mx, my + len);
            g.stroke();
            g.fillStyle = \`rgba(255, 255, 255, \${(0.92 * mAlpha).toFixed(4)})\`;
            g.beginPath();
            g.arc(mx, my, 1.35, 0, Math.PI * 2);
            g.fill();
          } else {
            const rGlow = m.size * 2.6;
            const mSprite = moteGlowSprites[m.colIdx];
            if (mSprite) {
              const drawHalf = rGlow * (16 / 15);
              const prevA = g.globalAlpha;
              g.globalAlpha = prevA * Math.max(0, Math.min(1, mAlpha));
              g.drawImage(mSprite, mx - drawHalf, my - drawHalf, drawHalf * 2, drawHalf * 2);
              g.globalAlpha = prevA;
            } else {
              g.fillStyle = rgba(m.col, 0.72 * mAlpha);
              g.beginPath();
              g.arc(mx, my, m.size, 0, Math.PI * 2);
              g.fill();
            }
          }
        }

        dockPacing.recordFrame(curTs, nowMs() - frameStartTs);
        rafId = requestAnimationFrame(renderFrame);
      };

      if (typeof requestAnimationFrame === 'function') {
        if (!isDockHidden()) rafId = requestAnimationFrame(renderFrame);
      } else {
        cleanup();
      }
    }

    function createAudioContextSafe() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        return new AudioCtx();
      } catch {
        return null;
      }
    }

    function closeAudioContextGracefully(ac, delayMs = 0) {
      if (!ac) return;
      const doClose = () => {
        try {
          if (ac.state !== 'closed' && typeof ac.close === 'function') {
            const p = ac.close();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        } catch {}
      };
      if (delayMs > 0) setTimeout(doClose, delayMs);
      else doClose();
    }

    /** 预设一专用：极清澈的星晶点亮和弦（1.95s 十字星芒爆闪瞬间敲响） */
    function playCrystalIlluminateTone(vol = 0.55) {
      const ac = createAudioContextSafe();
      if (!ac) return null;
      try {
        if (ac.state === 'suspended') { try { ac.resume?.(); } catch {} }
        const now = ac.currentTime;
        const freqs = [587.33, 880.0, 1174.66, 1479.98, 1760.0];
        freqs.forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, now + idx * 0.025);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.025);
          gain.gain.exponentialRampToValueAtTime(Math.max(0.01, 0.045 * vol), now + idx * 0.025 + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.025 + 1.35);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now + idx * 0.025);
          osc.stop(now + idx * 0.025 + 1.42);
        });
        return ac;
      } catch {
        closeAudioContextGracefully(ac, 0);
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
          el.style.transition = 'opacity 180ms ease';
          el.style.opacity = '0';
          setTimeout(() => { try { el.remove(); } catch {} }, 200);
          return { hadSplash: true, elapsedMs: 180 };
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
          try { audio.volume = Math.max(0, startVol * (1 - p)); } catch {}
          if (p < 1 && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(step);
          } else {
            try { audio.pause(); audio.src = ''; } catch {}
          }
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(step);
        else { try { audio.pause(); audio.src = ''; } catch {} }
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

    /** 预设一专用：单颗启明星点亮时的轻柔玻璃竖琴高音星鸣（五声音阶，克制不吵耳） */
    function playStarChimePing(acRef, noteIdx, vol = 0.4) {
      if (!acRef || acRef.failed) return;
      try {
        if (!acRef.current) {
          const created = createAudioContextSafe();
          if (!created) {
            acRef.failed = true;
            return;
          }
          acRef.current = created;
        }
        const ac = acRef.current;
        if (!ac || ac.state === 'closed') return;
        if (ac.state === 'suspended') { try { ac.resume?.(); } catch {} }
        const scale = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32];
        const freq = scale[noteIdx % scale.length];
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(Math.max(0.004, 0.024 * vol), now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.46);
      } catch {}
    }

    /**
     * 预设一核心引擎：2K/4K 满帧 DPR 原生矢量 3D 摄像机「巨型哈基米星座觉醒」。
     * 完整闭环：
     * 1. [0 → earHold] 4.5x 极近微距锁定右猫耳与四角星发饰，恒星逐颗点亮并用纤细星轨连出局部轮廓；
     * 2. [earHold → earHold + pullDur] 对数变焦丝滑宇宙级大拉远 + 620 颗 3 层深度视差星海 + 极细占星坐标盘浮现，
     *    72 颗精确对齐原画的恒星与 110 条定向星轨按骨架瀑布蔓延，揭示巨型哈基米星座全貌；
     * 3. [tPulse] 全星座所有星点与星轨齐声共振脉冲闪亮一下，从星晶匣中心荡开一圈通透柔光星环；
     * 4. [tReveal → end] 0 像素错位径向柔光羽化显影 1254px 无损高清原画，星座化作细腻微尘呼吸环绕。
     */
    function startConstellationAwakeningEngine(canvas, domRefs, timeline, tuner, audioOpts) {
      if (!canvas || typeof canvas.getContext !== 'function') return () => {};
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return () => {};

      // 限制单层 DPR <= 2 并按 1080p 级像素预算封顶，避免 4K 125% 全屏 3840x2160 逐帧重算
      const cappedDpr = canvasPerf.clampCanvasDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1);
      let w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      let h = (typeof window !== 'undefined' && window.innerHeight) || 720;
      let heroSize = Math.min(740, h * 0.84, w * 0.92);
      let canvasMetrics = canvasPerf.computeBoundedCanvasSize(w, h, cappedDpr, {
        maxPixels: canvasPerf.MAX_STAGE_CANVAS_PIXELS,
      });

      const { bgCanvas, heroEl, lineartEl, colorEl } = domRefs || {};
      const hasBgCanvas = Boolean(bgCanvas && typeof bgCanvas.getContext === 'function');
      const bgCtx = hasBgCanvas ? (bgCanvas.getContext('2d') || ctx2d) : ctx2d;
      const separateBg = bgCtx !== ctx2d;

      const focus = CONSTELLATION_MAP.focus || { x: 0.562, y: 0.102 };
      const mapStars = CONSTELLATION_MAP.stars || [];
      const mapEdges = CONSTELLATION_MAP.edges || [];

      // 10 色哈基米天文级炫彩星光调色盘（高明度克制粉彩 + 纯白热核，拒绝廉价 RGB 霓虹）
      const defaultPalette = [
        '132,198,255', // 0: 极光星蓝
        '118,236,255', // 1: 天青冰蓝
        '196,162,255', // 2: 薰衣草星紫
        '226,152,255', // 3: 梦幻紫罗兰
        '255,162,214', // 4: 樱花星粉
        '255,188,168', // 5: 珊瑚玫瑰金
        '255,228,158', // 6: 香槟暖星金
        '138,246,216', // 7: 翡翠薄荷青
        '255,212,134', // 8: 琥珀琉璃黄
        '234,242,255', // 9: 月华虹彩白
      ];
      const starPalette = Array.isArray(CONSTELLATION_MAP.palette) && CONSTELLATION_MAP.palette.length >= 10
        ? CONSTELLATION_MAP.palette
        : defaultPalette;
      const paletteRgb = starPalette.map((s) => {
        const parts = String(s).split(',').map((n) => Math.max(0, Math.min(255, Number(n) || 220)));
        return [parts[0] ?? 220, parts[1] ?? 230, parts[2] ?? 255];
      });
      const mixRgbStr = (a, b, whiteRatio) => {
        const wr = whiteRatio || 0;
        const mr = Math.round(((a[0] + b[0]) * 0.5) * (1 - wr) + 255 * wr);
        const mg = Math.round(((a[1] + b[1]) * 0.5) * (1 - wr) + 255 * wr);
        const mb = Math.round(((a[2] + b[2]) * 0.5) * (1 - wr) + 255 * wr);
        return \`\${mr},\${mg},\${mb}\`;
      };
      const paletteCore = paletteRgb.map((c) => mixRgbStr(c, c, 0.44));

      const clampScale = Math.max(0.3, Math.min(1, Number(tuner?.timeScale) || 1));
      const startZoom = Math.max(2.2, Math.min(6.5, Number(tuner?.startZoom) || 4.5));
      const earHoldSec = Math.max(0.6 * clampScale, Math.min(2.4, Number(tuner?.earHoldSec) || 1.15));
      const pullDurSec = Math.max(0.7 * clampScale, Math.min(2.8, Number(tuner?.pullDurSec) || 1.10));
      const burstDurSec = Math.max(0.7 * clampScale, Math.min(2.6, Number(tuner?.burstDurSec) || 1.35));
      const lineGlow = Math.max(0.4, Math.min(2.0, Number(tuner?.lineGlow) || 1.0));
      const starScale = Math.max(0.5, Math.min(2.0, Number(tuner?.starScale) || 1.0));
      const pulsePower = Math.max(0.4, Math.min(2.0, Number(tuner?.pulsePower) || 1.0));
      const nebulaDensity = Math.max(0.2, Math.min(1.8, Number(tuner?.nebulaDensity) || 1.0));
      const isObsidian = tuner?.skyTheme === 'obsidian';

      const tPullStart = earHoldSec;
      const tPullEnd = earHoldSec + pullDurSec;
      // 视野拉远过 65%（整片星域完全展开）才点燃 8 路万星齐连，彻底杜绝屏幕外偷偷提前连完！
      const tBurstStart = tPullStart + pullDurSec * 0.65;
      const tBurstEnd = tPullEnd + burstDurSec;
      const tPulse = timeline.tPulseSec;
      const tReveal = timeline.tRevealSec;
      const tDock = timeline.tDockSec;
      const dockControl = timeline.dockControl || null;

      const syncHeroBox = () => {
        heroSize = Math.min(740, h * 0.84, w * 0.92);
        if (heroEl) {
          heroEl.style.width = \`\${Math.round(heroSize)}px\`;
          heroEl.style.height = \`\${Math.round(heroSize)}px\`;
        }
      };

      const resize = () => {
        w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
        h = (typeof window !== 'undefined' && window.innerHeight) || 720;
        const liveDpr = canvasPerf.clampCanvasDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1);
        canvasMetrics = canvasPerf.computeBoundedCanvasSize(w, h, liveDpr, {
          maxPixels: canvasPerf.MAX_STAGE_CANVAS_PIXELS,
        });
        if (canvas.width !== canvasMetrics.bufferWidth) canvas.width = canvasMetrics.bufferWidth;
        if (canvas.height !== canvasMetrics.bufferHeight) canvas.height = canvasMetrics.bufferHeight;
        ctx2d.setTransform(canvasMetrics.scaleX, 0, 0, canvasMetrics.scaleY, 0, 0);
        if (separateBg && bgCanvas) {
          if (bgCanvas.width !== canvasMetrics.bufferWidth) bgCanvas.width = canvasMetrics.bufferWidth;
          if (bgCanvas.height !== canvasMetrics.bufferHeight) bgCanvas.height = canvasMetrics.bufferHeight;
          bgCtx.setTransform(canvasMetrics.scaleX, 0, 0, canvasMetrics.scaleY, 0, 0);
        }
        syncHeroBox();
      };
      resize();
      window.addEventListener?.('resize', resize);

      // === 程序化离屏璀璨银河 + 流动炫彩星云贴图（仅初始化绘制 ~5ms，主循环 0 掉帧丝滑流动！） ===
      const buildNebulaTextures = () => {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
          return { milky: null, flow: null };
        }
        const nw = 960;
        const nh = 540;
        let seed = 20291129;
        const rand = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };

        // 1) 主银河大斜带贴图（斜贯 -24° 的深邃绚烂星云带 + 尘埃暗缝 + 银河尘埃光斑）
        const milky = document.createElement('canvas');
        milky.width = nw;
        milky.height = nh;
        const mctx = milky.getContext && milky.getContext('2d');
        if (!mctx) return { milky: null, flow: null };

        mctx.save();
        mctx.translate(nw * 0.5, nh * 0.5);
        mctx.rotate(-0.40);

        // 底层宏大银河深空雾带
        const bandPuffs = [
          [-380, -25, 290, 125, '38,76,178', 0.24],
          [-210, 14, 270, 130, '109,52,218', 0.26],
          [-40, -16, 320, 145, '66,138,245', 0.24],
          [145, 18, 290, 135, '168,78,236', 0.25],
          [320, -18, 275, 120, '219,78,168', 0.20],
          [-110, 35, 240, 110, '34,176,204', 0.17],
          [240, -34, 230, 105, '244,126,184', 0.17],
          [40, 26, 260, 105, '124,96,248', 0.22],
        ];
        mctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < bandPuffs.length; i++) {
          const [px, py, rx, ry, rgb, op] = bandPuffs[i];
          mctx.save();
          mctx.translate(px, py);
          mctx.scale(1, ry / rx);
          const g = mctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx);
          g.addColorStop(0, \`rgba(\${rgb},\${op})\`);
          g.addColorStop(0.45, \`rgba(\${rgb},\${(op * 0.48).toFixed(3)})\`);
          g.addColorStop(1, \`rgba(\${rgb},0)\`);
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(0, 0, rx, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        }

        // 中层 34 团炫彩星云云团（冰蓝/天青/星紫/樱粉/玫瑰金/香槟星金自然交融）
        const nebulaColors = [
          '76,162,255',
          '56,216,248',
          '156,104,255',
          '216,106,246',
          '248,118,192',
          '255,168,148',
          '255,212,132',
          '72,226,200',
        ];
        for (let i = 0; i < 34; i++) {
          const u = (rand() - 0.5) * nw * 1.15;
          const v = (rand() + rand() - 1) * nh * 0.25;
          const rx = 62 + rand() * 140;
          const ry = rx * (0.38 + rand() * 0.45);
          const rot = (rand() - 0.5) * 0.85;
          const rgb = nebulaColors[i % nebulaColors.length];
          const op = (0.065 + rand() * 0.095) * (isObsidian ? 0.58 : 1.0);
          mctx.save();
          mctx.translate(u, v);
          mctx.rotate(rot);
          mctx.scale(1, ry / rx);
          const g = mctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, \`rgba(\${rgb},\${op.toFixed(3)})\`);
          g.addColorStop(0.5, \`rgba(\${rgb},\${(op * 0.36).toFixed(3)})\`);
          g.addColorStop(1, \`rgba(\${rgb},0)\`);
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(0, 0, rx, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        }

        // 天文级银河暗尘脊梁（极克制 destination-out 刻出星云立体明暗纹理）
        mctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 8; i++) {
          const u = -360 + i * 105 + (rand() - 0.5) * 35;
          const v = (rand() - 0.5) * 44;
          const rx = 75 + rand() * 70;
          const ry = 18 + rand() * 22;
          mctx.save();
          mctx.translate(u, v);
          mctx.rotate((rand() - 0.5) * 0.35);
          mctx.scale(1, ry / rx);
          const g = mctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, 'rgba(0,0,0,0.28)');
          g.addColorStop(0.65, 'rgba(0,0,0,0.10)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(0, 0, rx, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        }

        // 360 粒极细腻微光银河尘埃光斑，铺出实拍级星河肌理
        mctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 360; i++) {
          const u = (rand() - 0.5) * nw * 1.18;
          const v = (rand() + rand() + rand() - 1.5) * nh * 0.24;
          const r = 0.6 + rand() * 2.2;
          const rgb = starPalette[i % starPalette.length];
          const op = 0.08 + rand() * 0.22;
          mctx.fillStyle = \`rgba(\${rgb},\${op.toFixed(3)})\`;
          mctx.beginPath();
          mctx.arc(u, v, r, 0, Math.PI * 2);
          mctx.fill();
        }
        mctx.restore();

        // 2) 流动星云极光光缕层（在主循环里缓慢漂移 + 呼吸旋转，让整片星云真正活起来！）
        const flow = document.createElement('canvas');
        flow.width = nw;
        flow.height = nh;
        const fctx = flow.getContext && flow.getContext('2d');
        if (fctx) {
          fctx.save();
          fctx.translate(nw * 0.5, nh * 0.5);
          fctx.rotate(-0.34);
          fctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 16; i++) {
            const u = (rand() - 0.5) * nw * 0.95;
            const v = (rand() - 0.5) * nh * 0.62;
            const rx = 110 + rand() * 170;
            const ry = 28 + rand() * 52;
            const rgb = nebulaColors[(i * 3 + 1) % nebulaColors.length];
            const op = (0.075 + rand() * 0.085) * (isObsidian ? 0.50 : 1.0);
            fctx.save();
            fctx.translate(u, v);
            fctx.rotate((rand() - 0.5) * 0.55);
            fctx.scale(1, ry / rx);
            const g = fctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            g.addColorStop(0, \`rgba(\${rgb},\${op.toFixed(3)})\`);
            g.addColorStop(0.55, \`rgba(\${rgb},\${(op * 0.34).toFixed(3)})\`);
            g.addColorStop(1, \`rgba(\${rgb},0)\`);
            fctx.fillStyle = g;
            fctx.beginPath();
            fctx.arc(0, 0, rx, 0, Math.PI * 2);
            fctx.fill();
            fctx.restore();
          }
          fctx.restore();
        }
        // 3) 预渲染 3 团炫彩极光柔光斑（每帧 1 次 drawImage 代替每帧重建 3 个全屏 createRadialGradient）
        const auroraColors = ['96,165,250', '244,114,182', '52,211,196'];
        const auroraBlobs = auroraColors.map((rgb) => {
          const bc = document.createElement('canvas');
          bc.width = 256;
          bc.height = 256;
          const bctx = bc.getContext && bc.getContext('2d');
          if (bctx) {
            const g = bctx.createRadialGradient(128, 128, 0, 128, 128, 128);
            g.addColorStop(0, \`rgba(\${rgb},1)\`);
            g.addColorStop(0.55, \`rgba(\${rgb},0.34)\`);
            g.addColorStop(1, \`rgba(\${rgb},0)\`);
            bctx.fillStyle = g;
            bctx.fillRect(0, 0, 256, 256);
          }
          return bc;
        });
        return { milky, flow, auroraBlobs };
      };
      const skyCacheKey = isObsidian ? 'obsidian' : 'indigo';
      const nebulaTex = cachedNebulaByTheme[skyCacheKey] || (cachedNebulaByTheme[skyCacheKey] = buildNebulaTextures());

      // === 离屏预烘焙 1 等灵魂主星光晕 + 八芒星芒 Sprite（按 10 色调色板缓存，主循环零渐变分配） ===
      const STAR_HALO_SPRITE_SIZE = 96;
      const STAR_HALO_HALF = 48;
      const STAR_HALO_REF_R = 44;
      const STAR_SPIKE_SPRITE_SIZE = 128;
      const STAR_SPIKE_HALF = 64;
      const STAR_SPIKE_REF_LEN = 58;
      const buildStarSprites = () => {
        if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
          return { haloSprites: [], spikeSprites: [] };
        }
        const haloSprites = starPalette.map((tint) => {
          const hc = document.createElement('canvas');
          hc.width = STAR_HALO_SPRITE_SIZE;
          hc.height = STAR_HALO_SPRITE_SIZE;
          const hctx = hc.getContext && hc.getContext('2d');
          if (!hctx || typeof hctx.createRadialGradient !== 'function') return null;
          const grad = hctx.createRadialGradient(
            STAR_HALO_HALF,
            STAR_HALO_HALF,
            0,
            STAR_HALO_HALF,
            STAR_HALO_HALF,
            STAR_HALO_REF_R,
          );
          grad.addColorStop(0, 'rgba(255,255,255,0.95)');
          grad.addColorStop(0.24, \`rgba(\${tint},0.52)\`);
          grad.addColorStop(0.62, \`rgba(\${tint},0.16)\`);
          grad.addColorStop(1, \`rgba(\${tint},0)\`);
          hctx.fillStyle = grad;
          hctx.beginPath();
          hctx.arc(STAR_HALO_HALF, STAR_HALO_HALF, STAR_HALO_REF_R, 0, Math.PI * 2);
          hctx.fill();
          return hc;
        });

        const spikeSprites = starPalette.map((tint) => {
          const sc = document.createElement('canvas');
          sc.width = STAR_SPIKE_SPRITE_SIZE;
          sc.height = STAR_SPIKE_SPRITE_SIZE;
          const sctx = sc.getContext && sc.getContext('2d');
          if (!sctx || typeof sctx.createLinearGradient !== 'function') return null;
          sctx.lineCap = 'round';
          const bakeSpike = (dx, dy, len, lw, op) => {
            const g = sctx.createLinearGradient(
              STAR_SPIKE_HALF - dx * len,
              STAR_SPIKE_HALF - dy * len,
              STAR_SPIKE_HALF + dx * len,
              STAR_SPIKE_HALF + dy * len,
            );
            g.addColorStop(0, \`rgba(\${tint},0)\`);
            g.addColorStop(0.36, \`rgba(\${tint},\${(op * 0.58).toFixed(3)})\`);
            g.addColorStop(0.5, \`rgba(255,255,255,\${op.toFixed(3)})\`);
            g.addColorStop(0.64, \`rgba(\${tint},\${(op * 0.58).toFixed(3)})\`);
            g.addColorStop(1, \`rgba(\${tint},0)\`);
            sctx.strokeStyle = g;
            sctx.lineWidth = lw;
            sctx.beginPath();
            sctx.moveTo(STAR_SPIKE_HALF - dx * len, STAR_SPIKE_HALF - dy * len);
            sctx.lineTo(STAR_SPIKE_HALF + dx * len, STAR_SPIKE_HALF + dy * len);
            sctx.stroke();
          };
          bakeSpike(1, 0, STAR_SPIKE_REF_LEN, 4.6, 1);
          bakeSpike(0, 1, STAR_SPIKE_REF_LEN * 0.88, 4.6, 1);
          bakeSpike(0.707, 0.707, STAR_SPIKE_REF_LEN * 0.44, 2.6, 0.62);
          bakeSpike(0.707, -0.707, STAR_SPIKE_REF_LEN * 0.44, 2.6, 0.62);
          return sc;
        });

        return { haloSprites, spikeSprites };
      };
      const starSprites = cachedStarSprites || (cachedStarSprites = buildStarSprites());

      // === 1250 颗真实星河级多彩深空繁星（每颗星亮度不一、颜色各异，56% 沿银河带绵密汇聚） ===
      const bgStars = Array.from({ length: 1250 }, (_, i) => {
        const layer = i % 4; // 0:极远尘星 1:远景微星 2:中景炫彩星 3:近景璀璨星
        const depth = layer === 0 ? 0.12 : (layer === 1 ? 0.28 : (layer === 2 ? 0.54 : 0.88));
        let gx, gy;
        if (i % 16 < 9) {
          // 沿斜向 -24° 银河主带呈类高斯聚集
          const u = (Math.random() - 0.5) * 2.55;
          const v = (Math.random() + Math.random() + Math.random() - 1.5) * 0.44;
          const ang = -0.40;
          gx = u * Math.cos(ang) - v * Math.sin(ang);
          gy = u * Math.sin(ang) + v * Math.cos(ang);
        } else {
          gx = (Math.random() - 0.5) * 2.75;
          gy = (Math.random() - 0.5) * 2.35;
        }
        // 真实天文幂律星等：大量柔和微星 + 错落中亮星 + ~48 颗带纤细微芒的璀璨星河亮星
        const mag = Math.pow(Math.random(), 2.55);
        const isHeroBg = layer >= 2 && mag > 0.72;
        const cIdx = (i * 7 + Math.floor(Math.random() * 10)) % starPalette.length;
        const rBase = isHeroBg
          ? (1.28 + mag * 0.85)
          : (layer === 0 ? (0.36 + mag * 0.52) : (0.52 + mag * 0.92));
        return {
          gx,
          gy,
          depth,
          r: rBase,
          phase: Math.random() * Math.PI * 2,
          twinkle: 0.9 + Math.random() * 2.9,
          cIdx,
          tint: starPalette[cIdx],
          coreTint: paletteCore[cIdx],
          baseAlpha: isHeroBg
            ? (0.72 + mag * 0.26)
            : (0.16 + mag * 0.62 + (layer === 3 ? 0.12 : 0)),
          isHeroBg,
        };
      });

      // 共振脉冲后逸出的 72 粒绚丽多色二次元浮游微光星尘
      const bloomMotes = Array.from({ length: 72 }, (_, i) => {
        const ang = (i / 72) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const spd = 48 + Math.random() * 160;
        return {
          ang,
          spd,
          r: 0.9 + Math.random() * 1.7,
          driftY: -(12 + Math.random() * 28),
          tint: starPalette[i % starPalette.length],
          phase: Math.random() * Math.PI * 2,
        };
      });

      // 外围 6 组极淡宇宙伴星小星座（拉远后整片 2K 天穹都是连绵不绝的活星图，彻底消除四周空旷感）
      const outerClusters = [
        [[-1.18, -0.58], [-1.02, -0.66], [-0.88, -0.54], [-0.94, -0.36], [-1.14, -0.40]],
        [[0.92, -0.62], [1.10, -0.54], [1.22, -0.38], [1.05, -0.32], [0.88, -0.44]],
        [[-1.24, 0.24], [-1.06, 0.16], [-0.92, 0.34], [-1.08, 0.52], [-1.26, 0.44]],
        [[0.96, 0.22], [1.14, 0.14], [1.28, 0.32], [1.12, 0.48], [0.94, 0.40]],
        [[-0.64, -0.82], [-0.46, -0.88], [-0.30, -0.76], [-0.48, -0.68]],
        [[0.46, 0.78], [0.68, 0.84], [0.86, 0.72], [0.66, 0.66]],
      ];

      // 预计算每颗星的：原画色相索引、自然星等亮度微扰、以及到星晶匣中心的归一化径向距离
      const starCount = mapStars.length;
      const starGemDist = new Float32Array(starCount);
      const starColorIdx = new Uint8Array(starCount);
      const starMagJitter = new Float32Array(starCount);
      const starDormantPhase = new Float32Array(starCount);
      for (let i = 0; i < starCount; i++) {
        const s = mapStars[i];
        starGemDist[i] = Math.hypot(s[0] - SISTER_GEM_ANCHOR.cx, s[1] - SISTER_GEM_ANCHOR.cy);
        const ci = typeof s[4] === 'number' ? (s[4] % starPalette.length) : (i % starPalette.length);
        starColorIdx[i] = ci;
        // 每颗星拥有各自微妙的自然亮暗星等起伏（0.82~1.18），杜绝死板均一亮度
        starMagJitter[i] = 0.82 + (((i * 53 + 17) % 100) / 100) * 0.36;
        starDormantPhase[i] = ((i * 29) % 628) * 0.01;
      }

      // 预计算每条星轨的两端炫彩混色（主循环 0 字符串拼接开销，144Hz 极速渲染）
      const edgeTint = new Array(mapEdges.length);
      const edgeCore = new Array(mapEdges.length);
      for (let i = 0; i < mapEdges.length; i++) {
        const e = mapEdges[i];
        const ca = paletteRgb[starColorIdx[e[0]]] || [200, 220, 255];
        const cb = paletteRgb[starColorIdx[e[1]]] || [200, 220, 255];
        edgeTint[i] = mixRgbStr(ca, cb, 0.06);
        edgeCore[i] = mixRgbStr(ca, cb, e[2] === 2 ? 0.46 : 0.30);
      }

      // === 多源并发波前时序算法（Multi-Seed Concurrent Wavefront） ===
      // 1) 猫耳微距组 (tn <= 0.27)：只在 [0.10s, earHoldSec - 0.08s] 从流动星海中逐星骤亮连完猫耳；
      // 2) 全身其余 431 颗星：原本安静隐匿在璀璨银河繁星里，绝不在拉远前偷跑！
      //    等视野拉远铺开到全景瞬间，从全身 8 大星域枢纽同时骤然变亮，多源 BFS 并发蔓延连成哈基米！
      const starTimes = new Float32Array(starCount);
      const isEarStar = new Uint8Array(starCount);
      for (let i = 0; i < starCount; i++) {
        if (mapStars[i][3] <= 0.27) {
          isEarStar[i] = 1;
          starTimes[i] = 0.10 * clampScale + (mapStars[i][3] / 0.27) * Math.max(0.35 * clampScale, earHoldSec - 0.18 * clampScale);
        }
      }

      // 构建无向邻接表用于 8 源并行 BFS
      const adjList = Array.from({ length: starCount }, () => []);
      for (let i = 0; i < mapEdges.length; i++) {
        const a = mapEdges[i][0], b = mapEdges[i][1];
        adjList[a].push(b);
        adjList[b].push(a);
      }

      // 选出分布于全身 8 个核心方位的引爆种子主星
      const seedTargets = [
        [0.486, 0.342], // 怀中星晶匣核心
        [0.145, 0.365], // 左羽翼彩虹长发
        [0.885, 0.340], // 右羽翼彩虹长发
        [0.125, 0.655], // 左星纱衣袖/星坠
        [0.845, 0.640], // 右星纱大袖/星坠
        [0.375, 0.595], // 蜷起双腿弧心
        [0.525, 0.895], // 蝴蝶结短靴/飘带
        [0.185, 0.855], // 毛茸茸彩虹大猫尾
      ];
      const seedIndices = [];
      for (let k = 0; k < seedTargets.length; k++) {
        const tx = seedTargets[k][0], ty = seedTargets[k][1];
        let bestIdx = -1;
        let bestD = 999;
        for (let i = 0; i < starCount; i++) {
          if (isEarStar[i]) continue;
          const d = Math.hypot(mapStars[i][0] - tx, mapStars[i][1] - ty) * (mapStars[i][2] <= 2 ? 0.72 : 1.0);
          if (d < bestD) { bestD = d; bestIdx = i; }
        }
        if (bestIdx >= 0 && !seedIndices.includes(bestIdx)) seedIndices.push(bestIdx);
      }

      const bfsHop = new Int16Array(starCount);
      bfsHop.fill(-1);
      const seedOwner = new Int8Array(starCount);
      seedOwner.fill(-1);
      const bfsQ = [];
      for (let sIdx = 0; sIdx < seedIndices.length; sIdx++) {
        const u = seedIndices[sIdx];
        bfsHop[u] = 0;
        seedOwner[u] = sIdx;
        bfsQ.push(u);
      }
      let qHead = 0;
      let maxHop = 1;
      while (qHead < bfsQ.length) {
        const u = bfsQ[qHead++];
        const nextH = bfsHop[u] + 1;
        const nbrs = adjList[u];
        for (let k = 0; k < nbrs.length; k++) {
          const v = nbrs[k];
          if (isEarStar[v] || bfsHop[v] !== -1) continue;
          bfsHop[v] = nextH;
          seedOwner[v] = seedOwner[u];
          if (nextH > maxHop) maxHop = nextH;
          bfsQ.push(v);
        }
      }

      // 将 8 源扩散进度精准映射到全景万星齐连爆发窗口 [tBurstStart, tBurstEnd - 0.14s]
      const burstWindow = Math.max(0.45 * clampScale, (tBurstEnd - tBurstStart) - 0.16 * clampScale);
      for (let i = 0; i < starCount; i++) {
        if (isEarStar[i]) continue;
        let prog;
        if (bfsHop[i] >= 0) {
          const own = seedOwner[i] >= 0 ? seedOwner[i] : 0;
          const seedStagger = (own % 4) * 0.055; // 8 个星区极短错峰点燃，既有节奏又万星齐发！
          // 大骨架主星(tier<=2)略早领跑撑起立体骨架，柔和边缘小星紧随勾勒炫彩剪影
          const layerDelay = mapStars[i][2] <= 2 ? 0.0 : 0.065;
          prog = Math.min(1, (bfsHop[i] / Math.max(1, maxHop)) * 0.84 + seedStagger + layerDelay);
        } else {
          let minD = 1;
          for (let k = 0; k < seedIndices.length; k++) {
            const si = seedIndices[k];
            const d = Math.hypot(mapStars[i][0] - mapStars[si][0], mapStars[i][1] - mapStars[si][1]);
            if (d < minD) minD = d;
          }
          prog = Math.min(1, 0.25 + minD * 1.4);
        }
        starTimes[i] = tBurstStart + prog * burstWindow;
      }

      // 预计算触发轻柔星鸣的精选主星索引（仅猫耳阶段前 7 颗星，清脆不刷屏）
      const pingedStars = new Set();
      let pingCount = 0;

      const clamp01 = (v) => (v <= 0 ? 0 : (v >= 1 ? 1 : v));
      const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
      const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

      // 绘制一颗真正刀锋锐利的炫彩光学衍射矢量恒星（收窄 4 阶星等亮度差，平滑过渡且星光各异！）
      const drawOpticalStar = (px, py, tier, cIdx, magJit, birthAge, localPulse, alphaMul, sec) => {
        if (alphaMul <= 0.012) return;
        const tint = starPalette[cIdx] || '224,238,255';
        const coreCol = paletteCore[cIdx] || '248,250,255';
        const twinkle = 0.86 + 0.14 * Math.sin(sec * (2.2 + tier * 0.65) + px * 0.028 + cIdx * 1.1);
        const aBase = Math.min(1, alphaMul * twinkle * magJit);

        // 3/4 等边缘轮廓星：收窄与大骨架的亮度差（0.82 / 0.70），带各自炫彩柔光晕 + 纤巧微芒！
        if (tier >= 3) {
          const pop3 = birthAge < 0.24 ? (1 + 0.52 * Math.sin((birthAge / 0.24) * Math.PI)) : 1;
          const r3 = (tier === 3 ? 1.12 : 0.90) * starScale * (0.9 + magJit * 0.14) * (1 + localPulse * 0.45) * pop3;
          const dimOp = tier === 3 ? 0.84 : 0.72;
          const a3 = Math.min(1, aBase * dimOp * (1 + localPulse * 0.65));

          // 柔和炫彩外光晕
          ctx2d.fillStyle = \`rgba(\${tint},\${(a3 * 0.28).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, r3 * (tier === 3 ? 3.2 : 2.6), 0, Math.PI * 2);
          ctx2d.fill();

          // 3 等外轮廓星带极纤细炫彩微芒，让边缘星同样熠熠生辉、与大骨架自然衔接
          if (tier === 3 || localPulse > 0.22) {
            const ray3 = (tier === 3 ? 4.0 : 2.6) * starScale * pop3 * (1 + localPulse * 0.65);
            ctx2d.strokeStyle = \`rgba(\${tint},\${(a3 * 0.52).toFixed(3)})\`;
            ctx2d.lineWidth = 0.62;
            ctx2d.beginPath();
            ctx2d.moveTo(px - ray3, py);
            ctx2d.lineTo(px + ray3, py);
            ctx2d.moveTo(px, py - ray3 * 0.9);
            ctx2d.lineTo(px, py + ray3 * 0.9);
            ctx2d.stroke();
          }

          // 明亮炫彩星芯 + 白热中心微点
          ctx2d.fillStyle = \`rgba(\${coreCol},\${a3.toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, r3, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.fillStyle = \`rgba(255,255,255,\${Math.min(1, a3 * 0.92).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, r3 * 0.56, 0, Math.PI * 2);
          ctx2d.fill();
          return;
        }

        // 2 等骨架亮星：双层炫彩柔晕 + 锋利炫彩十字星芒 + 白热星核
        if (tier === 2) {
          const pop = birthAge < 0.24 ? (1 + 0.55 * Math.sin((birthAge / 0.24) * Math.PI)) : 1;
          const r2 = 1.36 * starScale * (0.9 + magJit * 0.14) * (1 + localPulse * 0.42);
          const haloR = r2 * 4.3 * pop;
          const ray = (7.6 + localPulse * 6.5) * starScale * pop;
          ctx2d.fillStyle = \`rgba(\${tint},\${(aBase * 0.26).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, haloR, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.strokeStyle = \`rgba(\${tint},\${Math.min(1, aBase * (0.74 + localPulse * 0.35)).toFixed(3)})\`;
          ctx2d.lineWidth = 0.78;
          ctx2d.beginPath();
          ctx2d.moveTo(px - ray, py);
          ctx2d.lineTo(px + ray, py);
          ctx2d.moveTo(px, py - ray * 0.9);
          ctx2d.lineTo(px, py + ray * 0.9);
          ctx2d.stroke();
          ctx2d.fillStyle = \`rgba(\${coreCol},\${Math.min(1, aBase * 0.94).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, r2 * 1.15, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.fillStyle = \`rgba(255,255,255,\${Math.min(1, aBase * (0.96 + localPulse * 0.15)).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, r2 * 0.78, 0, Math.PI * 2);
          ctx2d.fill();
          return;
        }

        // 1 等灵魂主星：离屏预烘焙光晕 + 八芒星芒 drawImage + 纯白星核 + 扩散星环
        const pop = birthAge < 0.26 ? (1 + 0.62 * Math.sin((birthAge / 0.26) * Math.PI)) : 1;
        const coreR = 1.88 * starScale * (0.92 + magJit * 0.12) * (1 + localPulse * 0.44);
        const haloR = coreR * 6.0 * pop;
        const rayLen = 14.5 * starScale * pop * (1 + localPulse * 0.88);
        const haloSprite = starSprites.haloSprites[cIdx];
        const spikeSprite = starSprites.spikeSprites[cIdx];

        if (haloSprite) {
          const prevAlpha = ctx2d.globalAlpha;
          const haloDrawHalf = haloR * (STAR_HALO_HALF / STAR_HALO_REF_R);
          ctx2d.globalAlpha = prevAlpha * aBase;
          ctx2d.drawImage(
            haloSprite,
            px - haloDrawHalf,
            py - haloDrawHalf,
            haloDrawHalf * 2,
            haloDrawHalf * 2,
          );
          if (rayLen > 2.2 && spikeSprite) {
            const spikeOp = Math.min(1, 0.88 * aBase * (1 + localPulse * 0.52));
            const spikeDrawHalf = rayLen * (STAR_SPIKE_HALF / STAR_SPIKE_REF_LEN);
            ctx2d.globalAlpha = prevAlpha * spikeOp;
            ctx2d.drawImage(
              spikeSprite,
              px - spikeDrawHalf,
              py - spikeDrawHalf,
              spikeDrawHalf * 2,
              spikeDrawHalf * 2,
            );
          }
          ctx2d.globalAlpha = prevAlpha;
        } else {
          ctx2d.fillStyle = \`rgba(\${tint},\${(0.32 * aBase).toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(px, py, haloR * 0.72, 0, Math.PI * 2);
          ctx2d.fill();
        }

        ctx2d.fillStyle = \`rgba(255,255,255,\${Math.min(1, aBase * (0.96 + localPulse * 0.18)).toFixed(3)})\`;
        ctx2d.beginPath();
        ctx2d.arc(px, py, coreR, 0, Math.PI * 2);
        ctx2d.fill();

        if (birthAge >= 0 && birthAge < 0.34) {
          const rp = easeOutCubic(birthAge / 0.34);
          const ringR = (coreR * 2 + 24 * starScale) * rp;
          ctx2d.strokeStyle = \`rgba(\${tint},\${((1 - rp) * 0.58 * alphaMul).toFixed(3)})\`;
          ctx2d.lineWidth = 0.85;
          ctx2d.beginPath();
          ctx2d.arc(px, py, ringR, 0, Math.PI * 2);
          ctx2d.stroke();
        }
      };

      const BG_ALPHA_LEVELS = [0.18, 0.38, 0.62, 0.86];
      const bgStarBuckets = Array.from({ length: starPalette.length * 4 }, () => []);
      const DORMANT_ALPHA_LEVELS = [0.22, 0.38];
      const dormantStarBuckets = Array.from({ length: starPalette.length * 2 }, () => []);
      // 预分配每帧投影坐标与脉冲缓冲，消除 472 颗星每帧临时数组 GC 抖动
      const projX = new Float32Array(starCount);
      const projY = new Float32Array(starCount);
      const starPulse = new Float32Array(starCount);
      const auroraNodes = [
        { x: 0, y: 0, r: 0, op: 0.11 },
        { x: 0, y: 0, r: 0, op: 0.095 },
        { x: 0, y: 0, r: 0, op: 0.08 },
      ];

      let stopped = false;
      let rafId = 0;
      let prevZoom = startZoom;
      // 零跳帧时钟：跳过首帧 GPU 纹理上传热身后再锚定，并对单帧 dt 做 <= 0.05s 钳位、高刷步进护栏与切后台暂停
      let warmupLeft = 1;
      let prevTs = null;
      let sec = 0;
      let lastMaskStr = '';
      const stagePacing = canvasPerf.createFramePacingGuard();
      const isStageHidden = () => typeof document !== 'undefined' && Boolean(document.hidden);

      const tick = (now) => {
        if (stopped) return;
        if (isStageHidden()) {
          rafId = 0;
          prevTs = null;
          stagePacing.reset();
          return;
        }
        const curTs = Number.isFinite(now) ? now : nowMs();
        if (warmupLeft > 0) {
          warmupLeft -= 1;
          prevTs = curTs;
          if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
          return;
        }
        if (!stagePacing.shouldRender(curTs)) {
          if (typeof requestAnimationFrame === 'function' && !isStageHidden()) rafId = requestAnimationFrame(tick);
          return;
        }
        const frameStartTs = nowMs();
        const dtSec = prevTs === null ? 0 : canvasPerf.clampFrameDt((curTs - prevTs) * 0.001);
        prevTs = curTs;
        sec += dtSec;

        // === 1. 计算对数焦距 3D 摄像机 (camX, camY, camZoom) ===
        const fx = (focus.x - 0.5) * heroSize;
        const fy = (focus.y - 0.5) * heroSize;
        let camZoom = startZoom;
        let camX = fx;
        let camY = fy;

        if (sec < tPullStart) {
          const p = clamp01(sec / Math.max(0.1, tPullStart));
          camZoom = startZoom * (1 - 0.07 * easeInOutCubic(p));
          camX = fx + Math.sin(p * Math.PI * 0.5) * 4;
          camY = fy + p * 8;
        } else if (sec < tPullEnd) {
          const p = clamp01((sec - tPullStart) / Math.max(0.1, pullDurSec));
          const zp = easeInOutCubic(p);
          const zStart = startZoom * 0.93;
          camZoom = Math.exp(Math.log(zStart) + (Math.log(1.0) - Math.log(zStart)) * zp);
          const posP = easeOutCubic(p);
          camX = (fx + 4) * (1 - posP);
          camY = (fy + 8) * (1 - posP);
        } else {
          const afterP = clamp01((sec - tPullEnd) / 2.2);
          camZoom = 1.0 + 0.024 * easeOutCubic(afterP);
          camX = 0;
          camY = 0;
        }
        const zoomVel = Math.max(0, (prevZoom - camZoom) * 18);
        prevZoom = camZoom;

        // 0 像素错位同步 .gk-sk-hero（1254px 线稿 + 1254px 无损原画）
        if (heroEl && sec < tDock) {
          const tx = -camX * camZoom;
          const ty = -camY * camZoom;
          heroEl.style.transform = \`translate3d(\${tx.toFixed(2)}px, \${ty.toFixed(2)}px, 0) scale(\${camZoom.toFixed(4)})\`;
        }

        // === 2. 计算全星座共振脉冲 & 原画径向无损显影进度 ===
        let pulseBoost = 0;
        if (sec >= tPulse && sec < tPulse + 0.72) {
          const pp = (sec - tPulse) / 0.72;
          pulseBoost = Math.sin(Math.min(1, pp / 0.26) * Math.PI * 0.5) * Math.pow(1 - pp, 1.45) * 1.45 * pulsePower;
        }

        // 1254px 精细星辉线稿推迟到万星齐连后半段才柔和透出（绝不在拉远前提前剧透轮廓）
        if (lineartEl && sec < tReveal) {
          const lineStart = tBurstStart + (tBurstEnd - tBurstStart) * 0.52;
          const lp = clamp01((sec - lineStart) / Math.max(0.3, (tBurstEnd - lineStart) + 0.12));
          const baseLineOp = easeOutCubic(lp) * 0.42 + pulseBoost * 0.34;
          lineartEl.style.opacity = Math.min(0.95, baseLineOp).toFixed(3);
        }

        // 1254px 无损原画通过径向羽化光罩从星晶匣中心丝滑无损点亮（0 像素错位、0 模糊）
        if (colorEl && sec >= tReveal && sec < tDock) {
          const rp = clamp01((sec - tReveal) / 0.72);
          const re = easeOutCubic(rp);
          if (colorEl.style.opacity !== '1') colorEl.style.opacity = '1';
          if (rp < 0.995) {
            const inner = (re * 112).toFixed(1);
            const outer = (re * 145 + 14).toFixed(1);
            const maskStr = \`radial-gradient(circle at \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(1)}% \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(1)}%, #000 0%, #000 \${inner}%, rgba(0,0,0,0) \${outer}%)\`;
            if (maskStr !== lastMaskStr) {
              lastMaskStr = maskStr;
              colorEl.style.webkitMaskImage = maskStr;
              colorEl.style.maskImage = maskStr;
            }
          } else if (lastMaskStr || colorEl.style.maskImage) {
            lastMaskStr = '';
            colorEl.style.webkitMaskImage = '';
            colorEl.style.maskImage = '';
          }
        }

        const revealFade = sec >= tReveal ? clamp01((sec - tReveal) / 0.62) : 0;
        const constellationLineFade = 1 - easeOutCubic(revealFade);
        const constellationStarFade = 1 - easeOutCubic(revealFade) * 0.70;
        if (dockControl) dockControl.lastSec = sec;
        const dockFade = dockControl
          ? (dockControl.triggered
              ? (1 - clamp01((sec - (dockControl.triggeredAtSec ?? sec)) / 0.36))
              : 1)
          : (sec >= tDock ? (1 - clamp01((sec - tDock) / 0.36)) : 1);

        ctx2d.clearRect(0, 0, w, h);
        if (separateBg) bgCtx.clearRect(0, 0, w, h);
        const cx = w * 0.5;
        const cy = h * 0.5;
        const span = Math.max(w, h) * 0.64;

        // === 3a. 渲染底层浩瀚流动银河与炫彩星云（置于原画背后 z-index:1，人物永远清晰锐利！） ===
        if (dockFade > 0.01) {
          const nebBase = (isObsidian ? 0.52 : 0.96) * nebulaDensity * dockFade * (1 + pulseBoost * 0.18);
          if (nebulaTex.milky) {
            const nScale = (1.16 + (camZoom - 1) * 0.15) * (Math.max(w / 960, h / 540));
            const driftX = Math.sin(sec * 0.26) * 26 + sec * 7.5;
            const driftY = Math.cos(sec * 0.21) * 18 - sec * 4.2;
            bgCtx.save();
            bgCtx.globalAlpha = Math.min(1, nebBase * (0.88 + 0.12 * Math.sin(sec * 0.65)));
            bgCtx.translate(cx - camX * 0.14 + driftX, cy - camY * 0.14 + driftY);
            bgCtx.rotate(Math.sin(sec * 0.14) * 0.025);
            bgCtx.scale(nScale, nScale);
            bgCtx.drawImage(nebulaTex.milky, -480, -270, 960, 540);
            bgCtx.restore();
          }
          if (nebulaTex.flow) {
            const fScale = (1.24 + (camZoom - 1) * 0.24) * (Math.max(w / 960, h / 540));
            const flowX = Math.cos(sec * 0.32 + 0.8) * 44 - sec * 13;
            const flowY = Math.sin(sec * 0.27) * 28 + sec * 6.5;
            bgCtx.save();
            bgCtx.globalCompositeOperation = 'screen';
            bgCtx.globalAlpha = Math.min(1, nebBase * 0.84 * (0.82 + 0.18 * Math.cos(sec * 0.9)));
            bgCtx.translate(cx - camX * 0.24 + flowX, cy - camY * 0.24 + flowY);
            bgCtx.rotate(sec * 0.012);
            bgCtx.scale(fScale, fScale);
            bgCtx.drawImage(nebulaTex.flow, -480, -270, 960, 540);
            bgCtx.restore();
          }

          // 三团大尺度实时游走的炫彩流光极光云（复用预分配节点与离屏光斑 drawImage，零每帧分配）
          bgCtx.save();
          bgCtx.globalCompositeOperation = 'screen';
          const maxWH = Math.max(w, h);
          auroraNodes[0].x = cx + Math.sin(sec * 0.42) * w * 0.22;
          auroraNodes[0].y = cy + Math.cos(sec * 0.33) * h * 0.18;
          auroraNodes[0].r = maxWH * 0.34;
          auroraNodes[1].x = cx + Math.cos(sec * 0.36 + 1.5) * w * 0.26;
          auroraNodes[1].y = cy + Math.sin(sec * 0.29 + 0.7) * h * 0.20;
          auroraNodes[1].r = maxWH * 0.30;
          auroraNodes[2].x = cx + Math.sin(sec * 0.31 + 3.1) * w * 0.24;
          auroraNodes[2].y = cy - Math.cos(sec * 0.38) * h * 0.19;
          auroraNodes[2].r = maxWH * 0.28;
          const blobs = nebulaTex.auroraBlobs || [];
          for (let k = 0; k < auroraNodes.length; k++) {
            const an = auroraNodes[k];
            const blob = blobs[k];
            const op = an.op * nebBase;
            if (!blob || op <= 0.005) continue;
            bgCtx.globalAlpha = op;
            bgCtx.drawImage(blob, an.x - an.r, an.y - an.r, an.r * 2, an.r * 2);
          }
          bgCtx.restore();
        }

        // === 3b. 渲染 1250 颗 4 层深度 3D 视差多彩银河繁星（按色板与亮度档合批 beginPath/arc） ===
        for (let b = 0; b < bgStarBuckets.length; b++) bgStarBuckets[b].length = 0;
        for (let i = 0; i < bgStars.length; i++) {
          const s = bgStars[i];
          const pScale = 1 + (camZoom - 1) * s.depth * 0.50;
          const sx = cx + (s.gx * span - camX * s.depth * 0.72) * pScale;
          const sy = cy + (s.gy * span - camY * s.depth * 0.72) * pScale;
          if (sx < -22 || sx > w + 22 || sy < -22 || sy > h + 22) continue;
          const tw = 0.52 + 0.48 * Math.sin(sec * s.twinkle + s.phase);
          const a = s.baseAlpha * tw * dockFade;
          if (a <= 0.02) continue;

          // 高速宇宙拉远时给近景炫彩星加对应星色的径向微拖尾
          if (s.depth > 0.50 && zoomVel > 0.08) {
            const vx = sx - cx;
            const vy = sy - cy;
            const vlen = Math.hypot(vx, vy) || 1;
            const streak = Math.min(8, zoomVel * 6.8 * (vlen / span));
            bgCtx.strokeStyle = \`rgba(\${s.tint},\${(a * 0.68).toFixed(3)})\`;
            bgCtx.lineWidth = s.r * 0.85;
            bgCtx.beginPath();
            bgCtx.moveTo(sx, sy);
            bgCtx.lineTo(sx + (vx / vlen) * streak, sy + (vy / vlen) * streak);
            bgCtx.stroke();
          }

          // 银河中自带微芒的 48 颗璀璨背景亮星
          if (s.isHeroBg) {
            bgCtx.fillStyle = \`rgba(\${s.tint},\${(a * 0.24).toFixed(3)})\`;
            bgCtx.beginPath();
            bgCtx.arc(sx, sy, s.r * 3.1, 0, Math.PI * 2);
            bgCtx.fill();
            const br = s.r * 3.4;
            bgCtx.strokeStyle = \`rgba(\${s.tint},\${(a * 0.52).toFixed(3)})\`;
            bgCtx.lineWidth = 0.6;
            bgCtx.beginPath();
            bgCtx.moveTo(sx - br, sy);
            bgCtx.lineTo(sx + br, sy);
            bgCtx.moveTo(sx, sy - br * 0.9);
            bgCtx.lineTo(sx, sy + br * 0.9);
            bgCtx.stroke();
            bgCtx.fillStyle = \`rgba(\${s.coreTint},\${a.toFixed(3)})\`;
            bgCtx.beginPath();
            bgCtx.arc(sx, sy, s.r * 0.92, 0, Math.PI * 2);
            bgCtx.fill();
          } else {
            const aIdx = a < 0.28 ? 0 : (a < 0.50 ? 1 : (a < 0.74 ? 2 : 3));
            const bucket = bgStarBuckets[s.cIdx * 4 + aIdx];
            bucket.push(sx, sy, s.r);
          }
        }
        for (let ci = 0; ci < starPalette.length; ci++) {
          const tint = starPalette[ci];
          for (let ai = 0; ai < 4; ai++) {
            const bucket = bgStarBuckets[ci * 4 + ai];
            if (!bucket.length) continue;
            bgCtx.fillStyle = \`rgba(\${tint},\${(BG_ALPHA_LEVELS[ai] * dockFade).toFixed(3)})\`;
            bgCtx.beginPath();
            for (let j = 0; j < bucket.length; j += 3) {
              const bx = bucket[j];
              const by = bucket[j + 1];
              const br = bucket[j + 2];
              bgCtx.moveTo(bx + br, by);
              bgCtx.arc(bx, by, br, 0, Math.PI * 2);
            }
            bgCtx.fill();
          }
        }

        // === 4. 随着镜头拉远，优雅浮现极细占星坐标星盘（呼应首页 640px 旋转占星法阵） ===
        if (camZoom < 2.35 && dockFade > 0.02) {
          const astroOp = clamp01((2.35 - camZoom) / 1.25) * (0.14 + pulseBoost * 0.14) * (1 - revealFade * 0.45) * dockFade;
          if (astroOp > 0.008) {
            const gemWx = (SISTER_GEM_ANCHOR.cx - 0.5) * heroSize;
            const gemWy = (SISTER_GEM_ANCHOR.cy - 0.5) * heroSize;
            const ax = cx + (gemWx - camX) * camZoom;
            const ay = cy + (gemWy - camY) * camZoom;
            const rOuter = heroSize * 0.54 * camZoom;
            const rMid = heroSize * 0.41 * camZoom;
            bgCtx.save();
            bgCtx.translate(ax, ay);
            bgCtx.rotate(sec * 0.045);
            bgCtx.strokeStyle = \`rgba(196,181,253,\${astroOp.toFixed(3)})\`;
            bgCtx.lineWidth = 0.85;
            bgCtx.beginPath();
            bgCtx.arc(0, 0, rOuter, 0, Math.PI * 2);
            bgCtx.stroke();
            bgCtx.setLineDash([3, 8]);
            bgCtx.strokeStyle = \`rgba(253,230,138,\${(astroOp * 0.85).toFixed(3)})\`;
            bgCtx.beginPath();
            bgCtx.arc(0, 0, rMid, 0, Math.PI * 2);
            bgCtx.stroke();
            bgCtx.setLineDash([]);
            bgCtx.strokeStyle = \`rgba(224,231,255,\${(astroOp * 1.1).toFixed(3)})\`;
            bgCtx.beginPath();
            for (let k = 0; k < 24; k += 6) {
              const rad = (k * 15 * Math.PI) / 180;
              bgCtx.moveTo(Math.cos(rad) * (rOuter - 14), Math.sin(rad) * (rOuter - 14));
              bgCtx.lineTo(Math.cos(rad) * rOuter, Math.sin(rad) * rOuter);
            }
            bgCtx.stroke();
            bgCtx.strokeStyle = \`rgba(224,231,255,\${(astroOp * 0.65).toFixed(3)})\`;
            bgCtx.beginPath();
            for (let k = 0; k < 24; k++) {
              if (k % 6 === 0) continue;
              const rad = (k * 15 * Math.PI) / 180;
              bgCtx.moveTo(Math.cos(rad) * (rOuter - 6), Math.sin(rad) * (rOuter - 6));
              bgCtx.lineTo(Math.cos(rad) * rOuter, Math.sin(rad) * rOuter);
            }
            bgCtx.stroke();
            bgCtx.restore();
          }
        }

        // === 4b. 外围 6 组极淡宇宙伴星小星座（拉远后整片 2K 天穹都是连绵星图） ===
        if (camZoom < 2.6 && dockFade > 0.02) {
          const clusterOp = clamp01((2.6 - camZoom) / 1.45) * (0.14 + pulseBoost * 0.11) * (1 - revealFade * 0.55) * dockFade;
          if (clusterOp > 0.01) {
            const pScale = 1 + (camZoom - 1) * 0.34;
            bgCtx.save();
            bgCtx.lineWidth = 0.65;
            for (let cIdx = 0; cIdx < outerClusters.length; cIdx++) {
              const pts = outerClusters[cIdx];
              const ctint = starPalette[(cIdx * 2) % starPalette.length];
              bgCtx.strokeStyle = \`rgba(\${ctint},\${clusterOp.toFixed(3)})\`;
              bgCtx.fillStyle = \`rgba(\${ctint},\${(clusterOp * 2.2).toFixed(3)})\`;
              bgCtx.beginPath();
              for (let k = 0; k < pts.length; k++) {
                const px = cx + (pts[k][0] * heroSize * 0.88 - camX * 0.42) * pScale;
                const py = cy + (pts[k][1] * heroSize * 0.88 - camY * 0.42) * pScale;
                if (k === 0) bgCtx.moveTo(px, py);
                else bgCtx.lineTo(px, py);
              }
              bgCtx.stroke();
              bgCtx.beginPath();
              for (let k = 0; k < pts.length; k++) {
                const px = cx + (pts[k][0] * heroSize * 0.88 - camX * 0.42) * pScale;
                const py = cy + (pts[k][1] * heroSize * 0.88 - camY * 0.42) * pScale;
                const pr = k % 2 === 0 ? 1.55 : 1.05;
                bgCtx.moveTo(px + pr, py);
                bgCtx.arc(px, py, pr, 0, Math.PI * 2);
              }
              bgCtx.fill();
            }
            bgCtx.restore();
          }
        }

        // === 5. 投影全部 472 颗星座星点到屏幕坐标，并计算每颗星的径向星潮共振脉冲 ===
        starPulse.fill(0);
        const pAgeGlobal = sec >= tPulse ? (sec - tPulse) : -1;
        const waveFront = pAgeGlobal >= 0 ? (pAgeGlobal / 0.32) * 0.82 : -1;
        for (let i = 0; i < mapStars.length; i++) {
          const s = mapStars[i];
          const wx = (s[0] - 0.5) * heroSize;
          const wy = (s[1] - 0.5) * heroSize;
          projX[i] = cx + (wx - camX) * camZoom;
          projY[i] = cy + (wy - camY) * camZoom;
          if (pAgeGlobal >= 0 && pAgeGlobal < 0.82) {
            const distDelta = Math.abs(starGemDist[i] - waveFront);
            const ripple = Math.exp(-(distDelta * distDelta) / 0.016) * Math.max(0, 1 - pAgeGlobal / 0.68) * 1.45 * pulsePower;
            starPulse[i] = pulseBoost * 0.65 + ripple;
          }
        }

        // === 6. 「一明一暗 · 和谐立体」双遍分层绘制 582 条炫彩星轨（明暗比收窄至 ~1.5x~1.8x，丝滑通透！） ===
        if (constellationLineFade > 0.01 && dockFade > 0.01) {
          ctx2d.save();
          ctx2d.lineCap = 'round';
          for (let pass = 0; pass < 2; pass++) {
            const drawBrightMacro = pass === 1;
            for (let i = 0; i < mapEdges.length; i++) {
              const e = mapEdges[i];
              const kind = e[2]; // 2=明层璀璨主体大骨架, 1=暗层外轮廓小骨架, 0=暗层内边缘星丝
              if (drawBrightMacro ? (kind !== 2) : (kind === 2)) continue;
              const rawA = e[0];
              const rawB = e[1];
              const aIdx = starTimes[rawA] <= starTimes[rawB] ? rawA : rawB;
              const bIdx = aIdx === rawA ? rawB : rawA;
              const tA = starTimes[aIdx];
              const tB = starTimes[bIdx];
              // 猫耳区与全身区的交界边推迟至全景爆发期再合拢，绝不在微距期向屏幕外提前剧透！
              const effectiveStart = (isEarStar[aIdx] && !isEarStar[bIdx]) ? Math.max(tA, tBurstStart) : tA;
              if (sec < effectiveStart) continue;

              const growDur = Math.max(0.20, Math.min(0.32, Math.abs(tB - effectiveStart) + 0.12));
              const grow = clamp01((sec - effectiveStart) / growDur);
              const ge = easeOutCubic(grow);
              const x1 = projX[aIdx], y1 = projY[aIdx];
              const x2 = x1 + (projX[bIdx] - x1) * ge;
              const y2 = y1 + (projY[bIdx] - y1) * ge;
              if (Math.max(x1, x2) < -30 || Math.min(x1, x2) > w + 30 || Math.max(y1, y2) < -30 || Math.min(y1, y2) > h + 30) {
                continue;
              }

              const localP = Math.max(starPulse[aIdx], starPulse[bIdx]);
              // 收窄明暗差距：明层大骨架(0.78) vs 暗层外轮廓(0.56) vs 内星丝(0.44)，立体层次自然不割裂！
              const kindBase = kind === 2 ? 0.78 : (kind === 1 ? 0.56 : 0.44);
              const finalOp = Math.min(1, kindBase * lineGlow * constellationLineFade * dockFade * (1 + localP * 1.15));
              if (finalOp <= 0.01) continue;

              const eTint = edgeTint[i];
              const eCore = edgeCore[i];

              if (drawBrightMacro) {
                ctx2d.strokeStyle = \`rgba(\${eTint},\${(finalOp * 0.30).toFixed(3)})\`;
                ctx2d.lineWidth = (2.5 + localP * 1.6) * Math.min(1.25, 0.85 + lineGlow * 0.25);
                ctx2d.beginPath();
                ctx2d.moveTo(x1, y1);
                ctx2d.lineTo(x2, y2);
                ctx2d.stroke();

                ctx2d.strokeStyle = \`rgba(\${eCore},\${finalOp.toFixed(3)})\`;
                ctx2d.lineWidth = 1.12 * Math.min(1.38, 0.72 + lineGlow * 0.28) * (1 + localP * 0.38);
                ctx2d.beginPath();
                ctx2d.moveTo(x1, y1);
                ctx2d.lineTo(x2, y2);
                ctx2d.stroke();
              } else {
                if (kind === 1) {
                  ctx2d.strokeStyle = \`rgba(\${eTint},\${(finalOp * 0.24).toFixed(3)})\`;
                  ctx2d.lineWidth = 1.85 * Math.min(1.25, 0.8 + lineGlow * 0.2);
                  ctx2d.beginPath();
                  ctx2d.moveTo(x1, y1);
                  ctx2d.lineTo(x2, y2);
                  ctx2d.stroke();
                }
                ctx2d.strokeStyle = \`rgba(\${eCore},\${finalOp.toFixed(3)})\`;
                ctx2d.lineWidth = (kind === 1 ? 0.86 : 0.68) * Math.min(1.35, 0.72 + lineGlow * 0.28) * (1 + localP * 0.34);
                ctx2d.beginPath();
                ctx2d.moveTo(x1, y1);
                ctx2d.lineTo(x2, y2);
                ctx2d.stroke();
              }

              // 正在生长的星轨笔尖带一颗对应炫彩星光的流星亮头
              if (grow > 0.04 && grow < 0.96) {
                ctx2d.fillStyle = \`rgba(\${eTint},\${((drawBrightMacro ? 0.55 : 0.38) * constellationLineFade * dockFade).toFixed(3)})\`;
                ctx2d.beginPath();
                ctx2d.arc(x2, y2, drawBrightMacro ? 3.4 : 2.2, 0, Math.PI * 2);
                ctx2d.fill();
                ctx2d.fillStyle = \`rgba(255,255,255,\${((drawBrightMacro ? 0.95 : 0.78) * constellationLineFade * dockFade).toFixed(3)})\`;
                ctx2d.beginPath();
                ctx2d.arc(x2, y2, drawBrightMacro ? 1.65 : 1.05, 0, Math.PI * 2);
                ctx2d.fill();
              }
            }
          }
          ctx2d.restore();
        }

        // === 7. 渲染 472 颗星座恒星：「原本隐匿于流动星海 → 骤然变亮成炫彩哈基米星座！」 ===
        if (constellationStarFade > 0.01 && dockFade > 0.01) {
          // 7a. 潜伏星海态：尚未被点燃的星座星按色板合批 beginPath/arc 隐匿在银河繁星中
          if (revealFade < 0.25) {
            const dormVis = (1 - revealFade * 4) * dockFade;
            for (let b = 0; b < dormantStarBuckets.length; b++) dormantStarBuckets[b].length = 0;
            for (let i = 0; i < mapStars.length; i++) {
              if (sec >= starTimes[i]) continue;
              const px0 = projX[i];
              const py0 = projY[i];
              if (px0 < -16 || px0 > w + 16 || py0 < -16 || py0 > h + 16) continue;
              const ci = starColorIdx[i];
              const tw = 0.55 + 0.45 * Math.sin(sec * (1.8 + (i % 5) * 0.45) + starDormantPhase[i]);
              const da = (0.20 + (i % 6) * 0.028) * tw;
              const dr = (0.58 + (i % 5) * 0.13) * Math.min(1.25, starScale);
              const ai = da < 0.26 ? 0 : 1;
              dormantStarBuckets[ci * 2 + ai].push(px0, py0, dr);
            }
            for (let ci = 0; ci < starPalette.length; ci++) {
              const tint = starPalette[ci];
              for (let ai = 0; ai < 2; ai++) {
                const bucket = dormantStarBuckets[ci * 2 + ai];
                if (!bucket.length) continue;
                ctx2d.fillStyle = \`rgba(\${tint},\${(DORMANT_ALPHA_LEVELS[ai] * dormVis).toFixed(3)})\`;
                ctx2d.beginPath();
                for (let j = 0; j < bucket.length; j += 3) {
                  const dx = bucket[j];
                  const dy = bucket[j + 1];
                  const dr = bucket[j + 2];
                  ctx2d.moveTo(dx + dr, dy);
                  ctx2d.arc(dx, dy, dr, 0, Math.PI * 2);
                }
                ctx2d.fill();
              }
            }
          }

          // 7b. 已苏醒星座恒星：先画 3/4 等柔彩轮廓星，再画 1/2 等璀璨骨架主星
          const canPlayStarSound = typeof audioOpts?.playSound === 'function'
            ? Boolean(audioOpts.playSound())
            : Boolean(audioOpts?.playSound);
          for (let pass = 0; pass < 2; pass++) {
            const drawBrightStars = pass === 1;
            for (let i = 0; i < mapStars.length; i++) {
              const tier = mapStars[i][2];
              if (drawBrightStars ? (tier >= 3) : (tier < 3)) continue;
              const tOn = starTimes[i];
              if (sec < tOn) continue;
              const birthAge = sec - tOn;

              if (drawBrightStars && canPlayStarSound && !pingedStars.has(i) && i < 12 && pingCount < 7) {
                pingedStars.add(i);
                playStarChimePing(audioOpts.acRef, pingCount++, audioOpts.vol);
              }

              const px0 = projX[i];
              const py0 = projY[i];
              if (px0 < -40 || px0 > w + 40 || py0 < -40 || py0 > h + 40) continue;
              const appear = clamp01(birthAge / 0.14);
              const tierMul = revealFade > 0.04 && tier >= 3 ? Math.max(0, 1 - revealFade * 1.45) : 1;
              const drift = revealFade > 0.01 ? (revealFade * 8 * Math.sin(sec * 1.4 + i)) : 0;
              drawOpticalStar(
                px0 + drift * 0.4,
                py0 - revealFade * 10 * (0.4 + (i % 5) * 0.12),
                tier,
                starColorIdx[i],
                starMagJitter[i],
                birthAge,
                starPulse[i],
                appear * constellationStarFade * tierMul * dockFade,
                sec,
              );
            }
          }
        }

        // === 8. 共振高潮：从星晶匣中心荡开的虹彩星辉波环 + 72 粒绚丽多色浮游星尘 ===
        if (sec >= tPulse && dockFade > 0.01) {
          const pAge = sec - tPulse;
          const gemWx = (SISTER_GEM_ANCHOR.cx - 0.5) * heroSize;
          const gemWy = (SISTER_GEM_ANCHOR.cy - 0.5) * heroSize;
          const gx = cx + (gemWx - camX) * camZoom;
          const gy = cy + (gemWy - camY) * camZoom;

          if (pAge < 1.05) {
            const rp = easeOutCubic(pAge / 1.05);
            const ringR = heroSize * 0.72 * rp;
            const ringOp = (1 - rp) * 0.58 * pulsePower * dockFade;
            ctx2d.save();
            ctx2d.strokeStyle = \`rgba(226,200,255,\${ringOp.toFixed(3)})\`;
            ctx2d.lineWidth = 1.6 * (1 - rp * 0.6);
            ctx2d.beginPath();
            ctx2d.arc(gx, gy, ringR, 0, Math.PI * 2);
            ctx2d.stroke();
            ctx2d.strokeStyle = \`rgba(132,216,255,\${(ringOp * 0.65).toFixed(3)})\`;
            ctx2d.lineWidth = 0.9 * (1 - rp * 0.5);
            ctx2d.beginPath();
            ctx2d.arc(gx, gy, ringR * 0.92, 0, Math.PI * 2);
            ctx2d.stroke();
            ctx2d.restore();
          }

          if (pAge < 2.2) {
            const mp = pAge / 2.2;
            const moteOp = Math.sin(Math.min(1, pAge / 0.25) * Math.PI * 0.5) * (1 - mp * 0.75) * dockFade;
            for (let i = 0; i < bloomMotes.length; i++) {
              const m = bloomMotes[i];
              const d = m.spd * easeOutCubic(Math.min(1, pAge / 1.35)) + 16;
              const mx = gx + Math.cos(m.ang) * d;
              const my = gy + Math.sin(m.ang) * d + m.driftY * pAge;
              const tw = 0.6 + 0.4 * Math.sin(sec * 4.5 + m.phase);
              ctx2d.fillStyle = \`rgba(\${m.tint},\${(moteOp * tw * 0.88).toFixed(3)})\`;
              ctx2d.beginPath();
              ctx2d.arc(mx, my, m.r * (1 - mp * 0.35), 0, Math.PI * 2);
              ctx2d.fill();
            }
          }
        }

        stagePacing.recordFrame(curTs, nowMs() - frameStartTs);
        if (typeof requestAnimationFrame === 'function' && !isStageHidden()) rafId = requestAnimationFrame(tick);
      };
      const onVisibility = () => {
        if (stopped) return;
        if (isStageHidden()) {
          if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
          rafId = 0;
          prevTs = null;
          stagePacing.reset();
        } else if (!rafId && typeof requestAnimationFrame === 'function') {
          prevTs = null;
          stagePacing.reset();
          rafId = requestAnimationFrame(tick);
        }
      };
      try { document.addEventListener?.('visibilitychange', onVisibility); } catch {}
      if (typeof requestAnimationFrame === 'function' && !isStageHidden()) rafId = requestAnimationFrame(tick);

      return () => {
        stopped = true;
        if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        rafId = 0;
        try { document.removeEventListener?.('visibilitychange', onVisibility); } catch {}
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
      window.__GEMINEKO_COLD_STARTUP_ACTIVE__ = false;
      try { delete document.documentElement.dataset.gkStartupPlaying; } catch {}
      for (const tid of run.timers) clearTimeout(tid);
      run.timers.length = 0;
      run.stopCanvas?.();
      if (run.videoEl) {
        try { run.videoEl.pause(); run.videoEl.src = ''; } catch {}
        run.videoEl = null;
      }
      window.removeEventListener('keydown', run.onKeyDown, true);
      if (run.hiddenHomeEl) {
        try { run.hiddenHomeEl.style.visibility = ''; } catch {}
        run.hiddenHomeEl = null;
      }
      const synthCtxToClose = run.synthCtx;
      run.synthCtx = null;
      const rhineCtxToClose = run.rhineAudioRef?.current || null;
      if (run.rhineAudioRef) run.rhineAudioRef.current = null;
      if (immediate && !preserveVoice) {
        try { run.chimeAudio?.pause(); } catch {}
        try { run.voiceAudio?.pause(); } catch {}
        closeAudioContextGracefully(synthCtxToClose, 0);
        closeAudioContextGracefully(rhineCtxToClose, 0);
      } else if (preserveVoice) {
        fadeOutAudio(run.chimeAudio, 360);
        closeAudioContextGracefully(synthCtxToClose, 260);
        closeAudioContextGracefully(rhineCtxToClose, 260);
      } else {
        fadeOutAudio(run.chimeAudio, 180);
        fadeOutAudio(run.voiceAudio, 180);
        closeAudioContextGracefully(synthCtxToClose, 220);
        closeAudioContextGracefully(rhineCtxToClose, 220);
      }
      if (immediate) {
        try { run.stage?.remove(); } catch {}
      } else if (run.stage) {
        run.stage.classList.add('is-skipped');
        setTimeout(() => { try { run.stage.remove(); } catch {} }, 240);
      }
      try {
        const endCbs = Array.isArray(window.__GEMINEKO_ON_STARTUP_END_QUEUE__)
          ? window.__GEMINEKO_ON_STARTUP_END_QUEUE__.splice(0)
          : [];
        for (const fn of endCbs) {
          try { if (typeof fn === 'function') fn(); } catch {}
        }
        if (typeof window.__GEMINEKO_ON_STARTUP_END__ === 'function') {
          const singleCb = window.__GEMINEKO_ON_STARTUP_END__;
          window.__GEMINEKO_ON_STARTUP_END__ = null;
          singleCb();
        }
      } catch {}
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
      try { if (document.documentElement) document.documentElement.dataset.gkStartupPlaying = '1'; } catch {}
      ensureStyle();
      const dark = isDarkScheme();
      const activeRole = resolveActiveRole(opts?.role);
      let startupStyle = resolveStartupStyle(opts?.style);
      const hasCustomVideo = Boolean(cfg?.startup?.customVideoPath && ctx?.server);
      if (startupStyle === 'custom-video' && !hasCustomVideo) {
        startupStyle = 'starlight-sketch';
      }

      const isSubtle = cfg?.motionLevel === 'subtle';
      const isEnglish = cfg?.i18n?.mode === 'off';
      const zeroInfo = handoffZeroMsSplash();
      const relayEntry = RELAY_VOICES[activeRole] || RELAY_VOICES.neon;
      const skipText = isEnglish ? 'Click anywhere or press Esc to skip' : '点击任意位置或按 Esc 跳过';

      const stage = document.createElement('div');
      stage.id = STAGE_ID;
      stage.setAttribute?.('data-gk-startup-style', startupStyle);
      if (dark) stage.classList.add('is-dark');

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
        stopCanvas: null,
        videoEl: null,
        stopped: false,
        manual,
        playedMarked: false,
        chimeAudio: null,
        voiceAudio: null,
        synthCtx: null,
        rhineAudioRef: { current: null },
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

      const masterSound = cfg?.easterEggs?.soundEnabled !== false && cfg?.voice?.enabled !== false;
      const vpPack = cfg?.activeWidgetPacks?.['voice-pack'];
      const vpId = String(vpPack?.id || cfg?.widgetSlots?.['voice-pack'] || '').trim().toLowerCase();
      const vpRenderer = vpId === 'native' ? 'native' : String(vpPack?.renderer || '').trim().toLowerCase();
      const voicePackMuted = vpId === 'native' || vpId === 'official-vp-subtitle-only' || vpRenderer === 'native' || vpRenderer === 'subtitle-only';
      const playSound = !voicePackMuted && cfg?.easterEggs?.soundEnabled !== false && cfg?.startup?.soundEnabled !== false;
      const playVoice = masterSound && cfg?.startup?.voiceEnabled !== false && cfg?.voice?.startup !== false;
      const rawVol = Number.isFinite(Number(cfg?.voice?.volume)) ? Math.max(0, Math.min(1, Number(cfg.voice.volume))) : 0.85;
      const curHr = new Date().getHours();
      const nightMul = (curHr >= 23 || curHr < 5) ? 0.45 : 1;

      const isStarlightSketch = startupStyle !== 'custom-video';
      const bgmFile = 'startup-awakening-bgm.mp3?v=1.2.0';
      let preloadedBgm = null;
      if (isStarlightSketch && playSound && ctx?.server && typeof Audio === 'function') {
        try {
          const bgmSrc = \`\${ctx.server}/gemineko-audio/\${bgmFile}\`;
          preloadedBgm = new Audio(bgmSrc);
          preloadedBgm.preload = 'auto';
          preloadedBgm.volume = Math.max(0.08, Math.min(1, rawVol * nightMul));
        } catch {}
      }

      stage.addEventListener('pointerdown', () => {
        stopActiveRun(false, false);
      });
      window.addEventListener('keydown', run.onKeyDown, true);

      // ================================================================
      // 分支 A：自定义有声 MP4/WebM 开机视频 (custom-video)
      // ================================================================
      if (startupStyle === 'custom-video') {
        const videoUrl = \`\${ctx.server}/api/startup/video?v=\${encodeURIComponent(String(cfg?.updatedAt || Date.now()))}\`;
        stage.innerHTML = \`
          <div class="gk-cv-wrap">
            <video class="gk-cv-video" playsinline preload="auto"></video>
          </div>
          <div class="gk-st-skip-hint">\${skipText}</div>
        \`;
        (document.body || document.documentElement)?.appendChild(stage);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => { if (!run.stopped) stage.classList.add('is-visible'); });
        } else {
          stage.classList.add('is-visible');
        }
        addTimer(() => markSessionPlayed(run), 420);

        const vid = stage.querySelector('.gk-cv-video');
        run.videoEl = vid;
        const finishVideo = () => {
          if (run.stopped || activeRun !== run) return;
          stage.classList.add('is-disperse');
          addTimer(() => {
            if (activeRun !== run) return;
            stopActiveRun(true, true);
            markSessionPlayed(run);
          }, 460);
        };
        if (vid) {
          vid.volume = Math.max(0.05, Math.min(1, rawVol * nightMul));
          vid.muted = !playSound;
          vid.addEventListener?.('ended', finishVideo, { once: true });
          vid.addEventListener?.('error', () => {
            if (!run.stopped && activeRun === run) {
              play({ ...opts, style: 'starlight-sketch' });
            }
          }, { once: true });
          vid.src = videoUrl;
          const p = vid.play?.();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              try {
                vid.muted = true;
                vid.play?.().catch(() => finishVideo());
              } catch { finishVideo(); }
            });
          }
        }
        addTimer(finishVideo, 15000);
        return true;
      }

      // ================================================================
      // 分支 B（唯一官方剧场版）：2K/4K 满帧矢量「巨型哈基米星座觉醒」→ 无损原画显影 (starlight-sketch)
      // ================================================================
      const tuner = opts?.tuner && typeof opts.tuner === 'object' ? opts.tuner : {};
      const skyTheme = tuner.skyTheme === 'obsidian' ? 'obsidian' : 'indigo';
      stage.setAttribute?.('data-gk-sky', skyTheme);

      const lineartSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister-lineart.png?v=0.9.6\`;
      const sisterSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister.png?v=0.9.6\`;
      const gemFile = dark ? 'home-star-gem-dark.png' : 'home-star-gem-light.png';
      const gemSrc = \`\${ctx.server}/gemineko-sprites/\${gemFile}?v=0.9.6\`;

      stage.innerHTML = \`
        <div class="gk-sk-backdrop"></div>
        <canvas class="gk-sk-bg-canvas"></canvas>
        <canvas class="gk-st-canvas"></canvas>
        <div class="gk-sk-hero">
          <img class="gk-sk-lineart" alt="" decoding="async" style="visibility:hidden;" />
          <img class="gk-sk-color" alt="Gemineko Twin Sister" decoding="async" style="visibility:hidden;" />
          <div class="gk-st-gem-overlay">
            <img class="gk-st-gem-img" alt="Gemineko Star Gem" decoding="async" style="visibility:hidden;" />
          </div>
          <div class="gk-sk-cross-flare">
            <div class="gk-sk-flare-core"></div>
          </div>
        </div>
        <div class="gk-sk-subtitles">
          <div class="gk-sk-sub-zh">\${relayEntry?.zh || '双星，再临。'}</div>
          <div class="gk-sk-sub-en">\${relayEntry?.en || 'Twin Stars, Descend Again.'}</div>
        </div>
        <div class="gk-st-skip-hint">\${skipText}</div>
      \`;

      (document.body || document.documentElement)?.appendChild(stage);
      // 错峰后台异步解码 4.5MB 三张高清原画：先让星穹 Canvas 0ms 丝滑起飞，再依次解码上传 GPU，彻底消除首帧掉帧
      const hydrateHeroImage = (selector, srcUrl, delayMs) => {
        if (!srcUrl) return;
        addTimer(() => {
          if (run.stopped || activeRun !== run) return;
          const el = stage.querySelector(selector);
          if (!el) return;
          const showEl = () => {
            if (run.stopped || activeRun !== run) return;
            if (typeof el.getAttribute !== 'function' || el.getAttribute('src') !== srcUrl) el.src = srcUrl;
            if (el.style) el.style.visibility = '';
          };
          if (typeof Image === 'function') {
            try {
              const pre = new Image();
              pre.decoding = 'async';
              pre.onload = () => {
                if (typeof pre.decode === 'function') pre.decode().catch(() => {}).finally(showEl);
                else showEl();
              };
              pre.onerror = showEl;
              pre.src = srcUrl;
              return;
            } catch {}
          }
          showEl();
        }, delayMs);
      };
      hydrateHeroImage('.gk-sk-lineart', lineartSrc, manual ? 70 : 180);
      hydrateHeroImage('.gk-sk-color', sisterSrc, manual ? 280 : 460);
      hydrateHeroImage('.gk-st-gem-img', gemSrc, manual ? 520 : 760);

      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => { if (!run.stopped) stage.classList.add('is-visible'); });
      } else {
        stage.classList.add('is-visible');
      }

      const startupStageRenderer = resolveStartupStageRenderer();
      const isQuickFlash = startupStageRenderer === 'quick-flash';
      stage.setAttribute?.('data-gk-startup-mode', startupStageRenderer);

      const mul = isQuickFlash ? (isSubtle ? 0.36 : 0.42) : (isSubtle ? 0.68 : 1.0);
      const earHoldSec = Math.max(0.6, Math.min(2.4, Number(tuner?.earHoldSec) || 1.15)) * mul;
      const pullDurSec = Math.max(0.7, Math.min(2.8, Number(tuner?.pullDurSec) || 1.10)) * mul;
      const burstDurSec = Math.max(0.7, Math.min(2.6, Number(tuner?.burstDurSec) || 1.35)) * mul;
      const tPulseSec = earHoldSec + pullDurSec + burstDurSec + 0.06 * mul;
      const tRevealSec = tPulseSec + 0.14 * mul;
      const tDockSec = tRevealSec + 2.06 * mul;
      const tEndSec = tDockSec + 0.88 * mul;

      const tSketchIn = Math.max(80, Math.round(220 * mul));
      const tPulseMs = Math.round(tPulseSec * 1000);
      const tIlluminate = Math.round(tRevealSec * 1000);
      const tSubReveal = Math.max(120, Math.round((tPulseSec + 0.04 * mul) * 1000));
      const tDock = Math.round(tDockSec * 1000);
      const tEnd = Math.round(tEndSec * 1000);

      const beginStarlightTimeline = () => {
        if (run.stopped || activeRun !== run) return;

        const bgCanvas = stage.querySelector('.gk-sk-bg-canvas');
        const canvas = stage.querySelector('.gk-st-canvas');
        const heroEl = stage.querySelector('.gk-sk-hero');
        const lineartEl = stage.querySelector('.gk-sk-lineart');
        const colorEl = stage.querySelector('.gk-sk-color');

        // 零延迟同步奏响电影级星穹 BGM + 空间音效（取代开机人声配音，动态锁死 3.66s 爆发点）
        let bgmStarted = false;
        if (playSound && ctx?.server && typeof Audio === 'function') {
          try {
            const bgmSrc = \`\${ctx.server}/gemineko-audio/\${bgmFile}\`;
            const bgm = preloadedBgm || new Audio(bgmSrc);
            preloadedBgm = null;
            bgm.volume = Math.max(0.08, Math.min(1, rawVol * nightMul));
            bgm.playbackRate = Math.max(0.75, Math.min(1.48, 3.66 / Math.max(1.2, tPulseSec)));
            attachAudioAutoRelease(bgm);
            run.chimeAudio = bgm;
            window.__geminekoVoice?.registerExternalAudio?.(bgm);
            bgmStarted = true;
            bgm.play().catch(() => {
              bgmStarted = false;
            });
          } catch {
            bgmStarted = false;
          }
        }

        const dockControl = { triggered: false, triggeredAtSec: null, lastSec: 0 };
        run.stopCanvas = startConstellationAwakeningEngine(
          canvas,
          { bgCanvas, heroEl, lineartEl, colorEl },
          { tPulseSec, tRevealSec, tDockSec, dockControl },
          { ...tuner, earHoldSec, pullDurSec, burstDurSec, skyTheme, timeScale: mul },
          { playSound: () => playSound && !bgmStarted, acRef: run.rhineAudioRef, vol: rawVol * nightMul },
        );

        addTimer(() => markSessionPlayed(run), 420);
        addTimer(() => stage.classList.add('is-sketch-in'), tSketchIn);

        // 仅当外部 BGM 不可用时，使用 Web Audio 星晶和弦兜底
        addTimer(() => {
          if (playSound && !bgmStarted) {
            run.synthCtx = playCrystalIlluminateTone(rawVol * nightMul);
          }
        }, tPulseMs);

        // 0 像素错位径向柔光显影 1254px 无损原画
        addTimer(() => {
          stage.classList.add('is-illuminated');
        }, tIlluminate);

        // 无声电影级居中双语标题字幕浮现（全程交由星穹 BGM 与空间音效演绎，不再触发人声台词）
        addTimer(() => {
          stage.classList.add('is-sub-on');
        }, tSubReveal);

        // 双轨优雅收尾（高潮银河呼吸无缝等待主界面与图腾完全就绪，绝不提前撤幕露出官方 loading 屏）
        const executeSeamlessDock = () => {
          if (run.stopped || activeRun !== run) return;
          dockControl.triggered = true;
          dockControl.triggeredAtSec = Number.isFinite(dockControl.lastSec) ? dockControl.lastSec : tDockSec;
          try { delete document.documentElement.dataset.gkStartupPlaying; } catch {}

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

          const finishTailMs = Math.max(480, tEnd - tDock);
          if (isHomeTargetVisible && gemOverlay && targetEmblem) {
            const srcRect = gemOverlay.getBoundingClientRect();
            const srcCx = srcRect.left + srcRect.width / 2;
            const srcCy = srcRect.top + srcRect.height / 2;
            const dstCx = targetRect.left + targetRect.width / 2;
            const dstCy = targetRect.top + targetRect.height / 2;
            const dx = Math.round(dstCx - srcCx);
            const dy = Math.round(dstCy - srcCy);
            const scale = Number((targetRect.width / Math.max(60, srcRect.width)).toFixed(3));

            run.hiddenHomeEl = targetEmblem;
            targetEmblem.style.visibility = 'hidden';
            stage.classList.add('is-docking');

            // 动量加速入水曲线：星钻带着流光动能滑入图腾中心，触碰瞬间无缝转化为冲击涟漪初速
            const flyDur = Math.max(420, finishTailMs - 180);
            gemOverlay.style.transition = \`transform \${flyDur}ms cubic-bezier(0.32, 0.08, 0.24, 1), opacity 120ms ease\`;
            gemOverlay.style.opacity = '1';
            gemOverlay.style.transform = \`translate(calc(-50% + \${dx}px), calc(-50% + \${dy}px)) rotate(0deg) scale(\${scale})\`;

            addTimer(() => {
              if (run.hiddenHomeEl) {
                run.hiddenHomeEl.style.visibility = '';
                run.hiddenHomeEl = null;
              }
              gemOverlay.style.opacity = '0';
              targetEmblem.classList.add('is-sparkling');
              try { window.__GEMINEKO_CONSTELLATION_HANDOFF__?.(); } catch {}
              spawnStartupDockingOpticalFx(dstCx, dstCy);
              setTimeout(() => { try { targetEmblem.classList.remove('is-sparkling'); } catch {} }, 640);
            }, Math.max(280, flyDur - 35));
          } else {
            stage.classList.add('is-disperse');
          }

          // 正常收尾仅拆除舞台，绝不切断仍在播放的角色专属开机语音
          addTimer(() => {
            if (activeRun !== run) return;
            stopActiveRun(true, true);
            markSessionPlayed(run);
          }, finishTailMs + 60);
        };

        const runDockAndFinish = (dockAttempt = 0) => {
          if (run.stopped || activeRun !== run) return;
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
          const isConvView = Boolean(document.querySelector('[data-testid="conversation-view"]'));
          const isHomeRoute = Boolean(document.querySelector('.agy-home, [data-testid="home-greeting"]'));
          const rootEl = document.getElementById?.('root') || document.getElementById?.('app');
          const hasRenderedApp = Boolean(!rootEl || Number(rootEl.childElementCount || 0) > 0);
          const homeEmblemSlotOff = String(cfg?.widgetSlots?.['home-emblem'] || '').toLowerCase() === 'native';
          const hostOverlayReady = Boolean(window.__GEMINEKO_CDP_OVERLAY_V7__);
          const hostVisualReady = Boolean(window.__GEMINEKO_HOST_VISUAL_READY__);
          const isCold = Boolean(window.__GEMINEKO_COLD_STARTUP_ACTIVE__);

          // 冷启动时等待幕布下主题与首页图腾就位（上限压缩至 2.2s，非首页/禁星钻场景就绪后立刻放行，绝不死等卡屏）
          if (isCold && dockAttempt < 28) {
            const visualReady = hostOverlayReady && hostVisualReady;
            const needWaitEmblem = isHomeRoute && !isConvView && !homeEmblemSlotOff;
            const readyToReveal = visualReady && (isHomeTargetVisible || isConvView || (!needWaitEmblem && hasRenderedApp));
            if (!readyToReveal) {
              addTimer(() => runDockAndFinish(dockAttempt + 1), 80);
              return;
            }
            addTimer(executeSeamlessDock, 100);
            return;
          }
          executeSeamlessDock();
        };

        addTimer(() => runDockAndFinish(0), tDock);
      };

      // 0ms 立即启动 60fps 星空 Canvas，不再阻塞黑屏等待 4.5MB 大图解码
      beginStarlightTimeline();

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
        if (pollId) { clearTimeout(pollId); pollId = null; }
        try { document.removeEventListener?.('visibilitychange', onReadySignal); } catch {}
        try { document.removeEventListener?.('DOMContentLoaded', onReadySignal); } catch {}
        try { window.removeEventListener?.('hashchange', onReadySignal); } catch {}
        if (cancelPendingWait === cleanupWait) cancelPendingWait = null;
      };
      const onReadySignal = () => {
        if (unmounted) { cleanupWait(); return; }
        if (!shouldAutoPlay()) { cleanupWait(); return; }
        const elapsed = Date.now() - waitStartedAt;
        const hiddenNow = typeof document.visibilityState === 'string' && document.visibilityState === 'hidden';
        const authTransition = /^#t=/i.test(String(window.location?.hash || ''));
        if (isHostReadyForStartup() || (elapsed >= 4500 && !hiddenNow && !authTransition)) {
          cleanupWait();
          play({ manual: false });
          return;
        }
        if (elapsed >= 8000) { cleanupWait(); return; }
        if (pollId) { clearTimeout(pollId); pollId = null; }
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
      clearDockingOpticalFx();
      cachedNebulaByTheme = { indigo: null, obsidian: null };
      cachedStarSprites = null;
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
      play,
      replay,
      unmount,
    };
  }
  `;
}

/**
 * 构建完全自包含的冷启动独立开屏缓存脚本，供 host-asar 在 Sidecar 尚未启动前的 dom-ready 0ms 直播。
 * @param {object} [opts]
 * @param {object} [opts.themeConfig]
 */
export function buildColdStartupCacheScript(opts = {}) {
  const snippet = buildHostStartupRuntimeSnippet();
  const safeCfg = opts?.themeConfig && typeof opts.themeConfig === 'object' ? opts.themeConfig : {};
  const minimalCfg = {
    enabled: safeCfg.enabled !== false,
    focusMode: Boolean(safeCfg.focusMode),
    motionLevel: safeCfg.motionLevel || 'full',
    preset: safeCfg.preset || 'auto',
    accentMode: safeCfg.accentMode || 'neon',
    i18n: safeCfg.i18n && typeof safeCfg.i18n === 'object' ? { mode: safeCfg.i18n.mode } : {},
    voice: safeCfg.voice && typeof safeCfg.voice === 'object'
      ? { enabled: safeCfg.voice.enabled, volume: safeCfg.voice.volume, lastRole: safeCfg.voice.lastRole }
      : {},
    startup: safeCfg.startup && typeof safeCfg.startup === 'object' ? { ...safeCfg.startup } : { enabled: true },
    widgetSlots: safeCfg.widgetSlots && typeof safeCfg.widgetSlots === 'object'
      ? { 'startup-stage': safeCfg.widgetSlots['startup-stage'] }
      : {},
    activeWidgetPacks: safeCfg.activeWidgetPacks && safeCfg.activeWidgetPacks['startup-stage']
      ? { 'startup-stage': safeCfg.activeWidgetPacks['startup-stage'] }
      : {},
  };

  return `(() => {
  try {
    if (window.__GEMINEKO_CDP_OVERLAY_V7__ || window.__GEMINEKO_STARTUP_PLAYING__ || window.__GEMINEKO_COLD_STARTUP_BOOTED__) return;
    if (window.__GEMINEKO_SIDECAR_MODE__) return;
    try {
      if (window.sessionStorage && window.sessionStorage.getItem('__gemineko_startup_played_v1__') === '1') return;
    } catch {}
    const SERVER = String(window.__GEMINEKO_COLD_ASSET_SERVER__ || '').replace(/\\/+$/, '');
    if (!SERVER) return;
    const INITIAL_CFG = ${JSON.stringify(minimalCfg)};
    ${snippet}
    const engine = initHostStartupEngine({
      server: SERVER,
      initialConfig: INITIAL_CFG,
    });
    const launchNow = () => {
      if (window.__GEMINEKO_CDP_OVERLAY_V7__ || window.__GEMINEKO_STARTUP_PLAYING__) return;
      const ok = engine.play({ manual: false });
      window.__GEMINEKO_COLD_STARTUP_ACTIVE__ = Boolean(ok);
    };
    window.__GEMINEKO_COLD_STARTUP_BOOTED__ = true;
    window.__GEMINEKO_COLD_STARTUP_ENGINE__ = engine;
    if (document.body) {
      launchNow();
    } else if (document.addEventListener) {
      document.addEventListener('DOMContentLoaded', launchNow, { once: true });
    }
  } catch {}
})();`;
}
