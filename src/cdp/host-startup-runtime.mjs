/**
 * @file Gemineko Hive v0.9.5 抖音爆款级三合一启动动画引擎。
 * 三大高审美预设：
 * 1. starlight-sketch（「纯黑星穹 × 双子线稿十字星芒点亮」）：
 *    极简纯黑微星夜空 + 1024px 白炽蓝紫发光线稿温柔浮现 + 思源宋体电影居中双语字幕 + 角色专属开机语音
 *    → 1.95s 锐利冰蓝十字星芒劈亮屏幕，0.18s 内线稿瞬间点亮着色为高清全彩真身 → 星钻旋正对接首页占星法阵；
 * 2. rhine-terminal（「反重力科研终端 · 莱茵生命 PV 六幕开机」）：
 *    暖象牙白纸感底板 + 极细建筑分栏网格 + 左上角冷峻工业厂牌 + 六幕系统自检/访问授权/本地连接确立动效
 *    + 清脆机械终端音效与角色语音 → 过曝洗白 + 液态玻璃幕帘丝滑揭幕；
 * 3. custom-video（「自定义有声 MP4/WebM 开机视频」）：
 *    直连 Sidecar 206 Range 流媒体接口 /api/startup/video，全屏播完丝滑淡出，未配置时自动回退 starlight-sketch。
 */

import { STARTUP_RELAY_VOICES } from '../theme/voice-catalog.mjs';
import { SISTER_GEM_ANCHOR } from './twin-constellation.mjs';

/**
 * 构建主窗口 CDP 可直接执行的三合一启动动画引擎片段（定义 initHostStartupEngine）。
 * @returns {string}
 */
export function buildHostStartupRuntimeSnippet() {
  const relayVoicesJson = JSON.stringify(STARTUP_RELAY_VOICES);
  const gemAnchorJson = JSON.stringify(SISTER_GEM_ANCHOR);

  return `
  function initHostStartupEngine(ctx) {
    const STAGE_ID = 'gemineko-startup-stage';
    const STYLE_ID = 'gemineko-startup-style';
    const SESSION_KEY = '__gemineko_startup_played_v1__';
    const ZERO_MS_ID = 'gemineko-0ms-splash';
    const RELAY_VOICES = ${relayVoicesJson};
    const SISTER_GEM_ANCHOR = ${gemAnchorJson};
    const VALID_ROLES = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];
    const VALID_STYLES = ['starlight-sketch', 'rhine-terminal', 'custom-video'];

    let cfg = ctx?.initialConfig || {};
    let activeRun = null;
    let unmounted = false;
    let cancelPendingWait = null;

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
      if (raw === 'twin-goddess') return 'starlight-sketch';
      if (raw === 'role-awakening') return 'rhine-terminal';
      return VALID_STYLES.includes(raw) ? raw : '';
    }

    function resolveStartupStyle(overrideStyle) {
      return normalizeStyle(overrideStyle) || normalizeStyle(cfg?.startup?.style) || 'starlight-sketch';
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
   预设一：starlight-sketch（纯黑星穹 × 双子星辉线稿 → 十字星芒点亮）
   ================================================================ */
#\${STAGE_ID} .gk-sk-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(62% 58% at 50% 48%, #0a0f22 0%, #04060d 62%, #020308 100%);
  transition: opacity 560ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID} .gk-st-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  transition: opacity 520ms ease;
}
#\${STAGE_ID} .gk-sk-hero {
  position: relative;
  width: var(--gk-hero-size);
  height: var(--gk-hero-size);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transform: scale(0.955);
  transition: transform 2.4s cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-sketch-in .gk-sk-hero {
  transform: scale(1.015);
}
#\${STAGE_ID} .gk-sk-lineart {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  filter: drop-shadow(0 0 14px rgba(129, 140, 248, 0.72)) drop-shadow(0 0 28px rgba(96, 165, 250, 0.38));
  transition: opacity 640ms cubic-bezier(0.22, 1, 0.36, 1), filter 420ms ease;
}
#\${STAGE_ID}.is-sketch-in .gk-sk-lineart {
  opacity: 1;
  animation: gkLineartBreath 2.4s ease-in-out infinite;
}
#\${STAGE_ID}.is-illuminated .gk-sk-lineart {
  opacity: 0;
  transition: opacity 320ms ease 60ms;
}
#\${STAGE_ID} .gk-sk-color {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  filter: brightness(1.45) contrast(1.06) drop-shadow(0 0 28px rgba(147, 197, 253, 0.62));
  transition: opacity 220ms cubic-bezier(0.16, 1, 0.3, 1), filter 680ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID}.is-illuminated .gk-sk-color {
  opacity: 1;
  filter: brightness(1.02) contrast(1.02) drop-shadow(0 0 24px rgba(129, 140, 248, 0.38));
}
#\${STAGE_ID} .gk-st-gem-overlay {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  height: \${(SISTER_GEM_ANCHOR.sizeRatio * 100).toFixed(2)}%;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(0.92);
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
  transition: opacity 220ms ease, transform 480ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-illuminated .gk-st-gem-overlay {
  opacity: 1;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(1);
}
#\${STAGE_ID} .gk-st-gem-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 0 22px rgba(147, 197, 253, 0.78)) drop-shadow(0 0 12px rgba(244, 114, 182, 0.45));
}

/* 1.95s 锐利冰蓝白炽十字星芒爆闪（锚定星钻中心） */
#\${STAGE_ID} .gk-sk-cross-flare {
  position: absolute;
  left: \${(SISTER_GEM_ANCHOR.cx * 100).toFixed(2)}%;
  top: \${(SISTER_GEM_ANCHOR.cy * 100).toFixed(2)}%;
  width: 10px;
  height: 10px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 6;
}
#\${STAGE_ID} .gk-sk-flare-h,
#\${STAGE_ID} .gk-sk-flare-v,
#\${STAGE_ID} .gk-sk-flare-core {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%) scale(0);
  opacity: 0;
}
#\${STAGE_ID} .gk-sk-flare-h {
  width: 150vw;
  height: 4px;
  background: linear-gradient(90deg, transparent 0%, rgba(96, 165, 250, 0.65) 34%, #ffffff 50%, rgba(167, 139, 250, 0.65) 66%, transparent 100%);
  box-shadow: 0 0 22px #93c5fd, 0 0 46px rgba(129, 140, 248, 0.85);
}
#\${STAGE_ID} .gk-sk-flare-v {
  width: 4px;
  height: 130vh;
  background: linear-gradient(180deg, transparent 0%, rgba(96, 165, 250, 0.65) 34%, #ffffff 50%, rgba(167, 139, 250, 0.65) 66%, transparent 100%);
  box-shadow: 0 0 22px #93c5fd, 0 0 46px rgba(129, 140, 248, 0.85);
}
#\${STAGE_ID} .gk-sk-flare-core {
  width: 340px;
  height: 340px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(186, 230, 253, 0.72) 26%, rgba(129, 140, 248, 0.28) 54%, transparent 76%);
}
#\${STAGE_ID}.is-illuminated .gk-sk-flare-h {
  animation: gkCrossBeamH 880ms cubic-bezier(0.12, 0.9, 0.25, 1) forwards;
}
#\${STAGE_ID}.is-illuminated .gk-sk-flare-v {
  animation: gkCrossBeamV 880ms cubic-bezier(0.12, 0.9, 0.25, 1) forwards;
}
#\${STAGE_ID}.is-illuminated .gk-sk-flare-core {
  animation: gkCrossCore 820ms cubic-bezier(0.12, 0.9, 0.25, 1) forwards;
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
#\${STAGE_ID}.is-docking .gk-st-canvas,
#\${STAGE_ID}.is-docking .gk-sk-subtitles,
#\${STAGE_ID}.is-docking .gk-st-skip-hint {
  opacity: 0 !important;
}
#\${STAGE_ID}.is-docking .gk-sk-color,
#\${STAGE_ID}.is-docking .gk-sk-lineart {
  opacity: 0 !important;
  filter: blur(6px) brightness(1.2);
  transition: opacity 420ms ease, filter 420ms ease !important;
}
#\${STAGE_ID}.is-disperse .gk-sk-backdrop,
#\${STAGE_ID}.is-disperse .gk-st-canvas,
#\${STAGE_ID}.is-disperse .gk-sk-hero,
#\${STAGE_ID}.is-disperse .gk-sk-subtitles,
#\${STAGE_ID}.is-disperse .gk-st-skip-hint {
  opacity: 0 !important;
  transition: opacity 540ms ease !important;
}

/* ================================================================
   预设二：rhine-terminal（反重力科研终端 · 莱茵生命 PV 六幕开机）
   ================================================================ */
#\${STAGE_ID} .gk-rh-shell {
  position: absolute;
  inset: 0;
  background: #f4f2ec;
  color: #161a22;
  font-family: "Segoe UI", "Microsoft YaHei UI", system-ui, sans-serif;
  overflow: hidden;
  transition: opacity 420ms ease;
}
#\${STAGE_ID} .gk-rh-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(22, 26, 34, 0.065) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(22, 26, 34, 0.045) 1px, transparent 1px);
  background-size: 16.666% 100%, 100% 25%;
}
#\${STAGE_ID} .gk-rh-top {
  position: absolute;
  top: 28px;
  left: 36px;
  right: 36px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  pointer-events: none;
}
#\${STAGE_ID} .gk-rh-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
#\${STAGE_ID} .gk-rh-b1 {
  font-size: 21px;
  font-weight: 900;
  letter-spacing: 0.08em;
  line-height: 1.05;
  color: #161a22;
}
#\${STAGE_ID} .gk-rh-b2 {
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.24em;
  color: #64748b;
}
#\${STAGE_ID} .gk-rh-b3 {
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #161a22;
}
#\${STAGE_ID} .gk-rh-rev {
  margin-top: 10px;
  font-family: "JetBrains Mono", "Cascadia Code", Consolas, monospace;
  font-size: 10.5px;
  letter-spacing: 0.16em;
  color: #d95d2b;
}
#\${STAGE_ID} .gk-rh-skip {
  font-family: "JetBrains Mono", Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.2em;
  color: rgba(22, 26, 34, 0.56);
}
#\${STAGE_ID} .gk-rh-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  pointer-events: none;
}
#\${STAGE_ID} .gk-rh-reticle {
  width: 240px;
  height: 240px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
#\${STAGE_ID} .gk-rh-reticle svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
#\${STAGE_ID} .gk-rh-ring-cw {
  transform-origin: 120px 120px;
  animation: gkRhSpinCw 18s linear infinite;
}
#\${STAGE_ID} .gk-rh-ring-ccw {
  transform-origin: 120px 120px;
  animation: gkRhSpinCcw 12s linear infinite;
}
#\${STAGE_ID} .gk-rh-emblem {
  transform-origin: 120px 120px;
  opacity: 0;
  transform: scale(0.72);
  transition: opacity 320ms ease, transform 420ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-rh-linked .gk-rh-emblem {
  opacity: 1;
  transform: scale(1);
}
#\${STAGE_ID} .gk-rh-stage-zh {
  font-family: "Noto Serif SC", "Microsoft YaHei UI", "Segoe UI", sans-serif;
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 700;
  letter-spacing: 0.22em;
  color: #161a22;
  text-align: center;
  transition: opacity 160ms ease, transform 220ms ease;
}
#\${STAGE_ID} .gk-rh-stage-en {
  font-family: "JetBrains Mono", Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.34em;
  color: #64748b;
  text-align: center;
}
#\${STAGE_ID} .gk-rh-stamp {
  margin-top: 6px;
  padding: 4px 12px;
  border: 1px solid #d95d2b;
  font-family: "JetBrains Mono", Consolas, monospace;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: #d95d2b;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity 220ms ease, transform 260ms ease;
}
#\${STAGE_ID}.is-rh-id .gk-rh-stamp {
  opacity: 1;
  transform: translateY(0);
}
#\${STAGE_ID} .gk-rh-bottom {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 24px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  font-family: "JetBrains Mono", Consolas, monospace;
  font-size: 10.5px;
  letter-spacing: 0.16em;
  color: #475569;
  pointer-events: none;
}
#\${STAGE_ID} .gk-rh-step-note {
  text-align: center;
  font-family: "Microsoft YaHei UI", "Segoe UI", sans-serif;
  font-size: 11.5px;
  letter-spacing: 0.12em;
  color: #334155;
}
#\${STAGE_ID} .gk-rh-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: rgba(22, 26, 34, 0.10);
}
#\${STAGE_ID} .gk-rh-progress-bar {
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, #161a22 0%, #161a22 86%, #d95d2b 100%);
  transform-origin: left;
  transform: scaleX(0.05);
  transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
#\${STAGE_ID} .gk-rh-overexpose {
  position: absolute;
  inset: 0;
  background: #ffffff;
  opacity: 0;
  pointer-events: none;
  z-index: 12;
  transition: opacity 240ms ease;
}
#\${STAGE_ID}.is-rh-reveal .gk-rh-overexpose {
  opacity: 0.96;
}
#\${STAGE_ID}.is-rh-open .gk-rh-shell,
#\${STAGE_ID}.is-rh-open .gk-rh-overexpose {
  opacity: 0;
  transform: scale(1.03);
  transition: opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms ease;
}

/* ================================================================
   预设三：custom-video（自定义有声 MP4/WebM 开机视频）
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
  color: rgba(226, 232, 240, 0.72);
  background: rgba(15, 23, 42, 0.42);
  border: 1px solid rgba(165, 180, 252, 0.18);
  backdrop-filter: blur(8px);
  transition: opacity 240ms ease;
}

@keyframes gkLineartBreath {
  0%, 100% { filter: drop-shadow(0 0 12px rgba(129, 140, 248, 0.68)) drop-shadow(0 0 24px rgba(96, 165, 250, 0.32)); }
  50% { filter: drop-shadow(0 0 18px rgba(165, 180, 252, 0.92)) drop-shadow(0 0 36px rgba(96, 165, 250, 0.56)); }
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
\`;
      document.head?.appendChild(st);
    }

    /** 预设一专用：极清澈的星晶点亮和弦（1.95s 十字星芒爆闪瞬间敲响） */
    function playCrystalIlluminateTone(vol = 0.55) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ac = new AudioCtx();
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
        return null;
      }
    }

    /** 预设二专用：莱茵生命科研终端清脆机械滴答 / 授权确认提示音 */
    function playRhineUiBeep(acRef, kind = 'tick', vol = 0.5) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!acRef.current) acRef.current = new AudioCtx();
        const ac = acRef.current;
        const now = ac.currentTime;
        const playPulse = (freq, delay, dur, gainPeak, type = 'sine') => {
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + delay);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.exponentialRampToValueAtTime(Math.max(0.005, gainPeak * vol), now + delay + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          osc.connect(g);
          g.connect(ac.destination);
          osc.start(now + delay);
          osc.stop(now + delay + dur + 0.02);
        };
        if (kind === 'tick') {
          playPulse(1320, 0, 0.055, 0.06, 'triangle');
        } else if (kind === 'confirm') {
          playPulse(987.77, 0, 0.08, 0.065, 'sine');
          playPulse(1479.98, 0.075, 0.16, 0.075, 'sine');
        } else if (kind === 'reveal') {
          playPulse(587.33, 0, 0.45, 0.05, 'sine');
          playPulse(1174.66, 0.03, 0.55, 0.055, 'triangle');
        }
      } catch {}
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

    /** 预设一专用：极简纯净星穹微星 Canvas（干净高级、零花哨彩虹雾） */
    function startMinimalStarfieldCanvas(canvas) {
      if (!canvas || typeof canvas.getContext !== 'function') return () => {};
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return () => {};
      const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
      let w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      let h = (typeof window !== 'undefined' && window.innerHeight) || 720;

      const resize = () => {
        w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
        h = (typeof window !== 'undefined' && window.innerHeight) || 720;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener?.('resize', resize);

      const stars = Array.from({ length: 150 }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: i % 11 === 0 ? 1.65 : (0.55 + Math.random() * 0.9),
        vy: i % 4 === 0 ? -(0.14 + Math.random() * 0.28) : -0.04,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.0,
        tint: i % 5 === 0 ? '147,197,253' : (i % 7 === 0 ? '196,181,253' : '241,245,249'),
      }));

      let stopped = false;
      let rafId = 0;
      const startAt = nowMs();

      const tick = (now) => {
        if (stopped) return;
        const sec = ((Number.isFinite(now) ? now : nowMs()) - startAt) * 0.001;
        ctx2d.clearRect(0, 0, w, h);
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.y += s.vy;
          if (s.y < -6) { s.y = h + 6; s.x = Math.random() * w; }
          const a = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(sec * s.speed + s.phase));
          ctx2d.fillStyle = \`rgba(\${s.tint},\${a.toFixed(3)})\`;
          ctx2d.beginPath();
          ctx2d.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx2d.fill();
        }
        if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
      };
      if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);

      return () => {
        stopped = true;
        if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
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
      if (run.videoEl) {
        try { run.videoEl.pause(); run.videoEl.src = ''; } catch {}
        run.videoEl = null;
      }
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
          try { run.rhineAudioRef?.current?.close?.(); } catch {}
        } else {
          fadeOutAudio(run.chimeAudio, 180);
          fadeOutAudio(run.voiceAudio, 180);
          try { run.rhineAudioRef?.current?.close?.(); } catch {}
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
      const playSound = masterSound && cfg?.startup?.soundEnabled !== false;
      const playVoice = masterSound && cfg?.startup?.voiceEnabled !== false && cfg?.voice?.startup !== false;
      const rawVol = Number.isFinite(Number(cfg?.voice?.volume)) ? Math.max(0, Math.min(1, Number(cfg.voice.volume))) : 0.85;
      const curHr = new Date().getHours();
      const nightMul = (curHr >= 23 || curHr < 5) ? 0.45 : 1;

      const triggerRoleVoice = () => {
        if (!playVoice || !ctx?.server) return;
        try {
          const voiceSrc = \`\${ctx.server}/gemineko-audio/startup-relay/\${activeRole}.mp3?v=0.9.5\`;
          const v = new Audio(voiceSrc);
          v.volume = Math.max(0.05, Math.min(1, rawVol * nightMul));
          attachAudioAutoRelease(v);
          run.voiceAudio = v;
          window.__geminekoVoice?.registerExternalAudio?.(v);
          v.play().catch(() => {});
        } catch {}
      };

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
      // 分支 B：反重力科研终端 · 莱茵生命 PV 六幕开机 (rhine-terminal)
      // ================================================================
      if (startupStyle === 'rhine-terminal') {
        const nowStr = new Date().toTimeString().slice(0, 8);
        stage.innerHTML = \`
          <div class="gk-rh-shell">
            <div class="gk-rh-grid"></div>
            <div class="gk-rh-top">
              <div class="gk-rh-brand">
                <div class="gk-rh-b1">ANTIGRAVITY</div>
                <div class="gk-rh-b2">SYNTHESIZE INTELLIGENCE</div>
                <div class="gk-rh-b3">GEMINEKO OS</div>
                <div class="gk-rh-rev">REV 0.9.5 · CORE PROFILE · \${nowStr}</div>
              </div>
              <div class="gk-rh-skip">SKIP ▸</div>
            </div>
            <div class="gk-rh-center">
              <div class="gk-rh-reticle">
                <svg viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <g class="gk-rh-ring-cw">
                    <circle cx="120" cy="120" r="102" stroke="#161A22" stroke-opacity="0.22" stroke-width="1"/>
                    <circle cx="120" cy="120" r="94" stroke="#161A22" stroke-opacity="0.42" stroke-width="1" stroke-dasharray="3 9"/>
                    <line x1="120" y1="8" x2="120" y2="24" stroke="#D95D2B" stroke-width="1.8"/>
                    <line x1="120" y1="216" x2="120" y2="232" stroke="#161A22" stroke-width="1.2"/>
                    <line x1="8" y1="120" x2="24" y2="120" stroke="#161A22" stroke-width="1.2"/>
                    <line x1="216" y1="120" x2="232" y2="120" stroke="#161A22" stroke-width="1.2"/>
                  </g>
                  <g class="gk-rh-ring-ccw">
                    <circle cx="120" cy="120" r="68" stroke="#161A22" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="16 12"/>
                  </g>
                  <g class="gk-rh-emblem">
                    <polygon points="120,66 168,150 72,150" stroke="#161A22" stroke-width="2" fill="rgba(22,26,34,0.04)"/>
                    <path d="M120 92 L126 116 L150 122 L126 128 L120 152 L114 128 L90 122 L114 116 Z" fill="#161A22"/>
                    <circle cx="120" cy="122" r="4.5" fill="#D95D2B"/>
                  </g>
                </svg>
              </div>
              <div class="gk-rh-stage-zh">反重力核心初始化</div>
              <div class="gk-rh-stage-en">ANTIGRAVITY KERNEL BOOT</div>
              <div class="gk-rh-stamp">ID CONFIRMED · OPERATOR // \${activeRole.toUpperCase()}</div>
            </div>
            <div class="gk-rh-bottom">
              <div class="gk-rh-idx">[ 01 / 06 ] BOOT</div>
              <div class="gk-rh-step-note">正在加载核心环境…</div>
              <div>POWERED BY GEMINEKO ■</div>
            </div>
            <div class="gk-rh-progress"><div class="gk-rh-progress-bar"></div></div>
          </div>
          <div class="gk-rh-overexpose"></div>
        \`;
        (document.body || document.documentElement)?.appendChild(stage);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => { if (!run.stopped) stage.classList.add('is-visible'); });
        } else {
          stage.classList.add('is-visible');
        }

        const zhEl = stage.querySelector('.gk-rh-stage-zh');
        const enEl = stage.querySelector('.gk-rh-stage-en');
        const idxEl = stage.querySelector('.gk-rh-idx');
        const noteEl = stage.querySelector('.gk-rh-step-note');
        const barEl = stage.querySelector('.gk-rh-progress-bar');

        const setStep = (idxTxt, zh, en, note, prog, beepKind) => {
          if (idxEl) idxEl.textContent = idxTxt;
          if (zhEl) zhEl.textContent = zh;
          if (enEl) enEl.textContent = en;
          if (noteEl) noteEl.textContent = note;
          if (barEl) barEl.style.transform = \`scaleX(\${prog})\`;
          if (playSound && beepKind) playRhineUiBeep(run.rhineAudioRef, beepKind, rawVol * nightMul);
        };

        const mul = isSubtle ? 0.65 : 1.0;
        addTimer(() => markSessionPlayed(run), 420);
        addTimer(() => setStep('[ 01 / 06 ] BOOT', '反重力核心初始化', 'ANTIGRAVITY KERNEL BOOT', '正在初始化星巢运行时…', 0.16, 'tick'), 40);
        addTimer(() => setStep('[ 02 / 06 ] CHECK', '系统自检中…', 'SYSTEM SELF-CHECK', '校验核心模块与渲染链路…', 0.36, 'tick'), Math.round(520 * mul));
        addTimer(() => {
          stage.classList.add('is-rh-id');
          setStep('[ 03 / 06 ] REQUEST', '接收访问需求', 'ACCESS REQUEST RECEIVED', '接收访问需求，验证操作员身份…', 0.58, 'confirm');
        }, Math.round(1150 * mul));
        addTimer(() => {
          stage.classList.add('is-rh-linked');
          setStep('[ 04 / 06 ] LINK', '本地连接已建立', 'LOCAL LINK ESTABLISHED', '反重力星核握手成功', 0.80, 'confirm');
          triggerRoleVoice();
        }, Math.round(1800 * mul));
        addTimer(() => {
          setStep('[ 05 / 06 ] SYNC', '神经链路已就绪', 'ANTIGRAVITY CORE ONLINE', \`操作员 \${activeRole.toUpperCase()} 权限已授出\`, 1.0, 'tick');
        }, Math.round(2550 * mul));
        addTimer(() => {
          setStep('[ 06 / 06 ] REVEAL', '欢迎回来', 'WELCOME BACK', '正在揭幕工作区…', 1.0, 'reveal');
          stage.classList.add('is-rh-reveal');
        }, Math.round(3250 * mul));
        addTimer(() => {
          stage.classList.add('is-rh-open');
          try { window.__GEMINEKO_CONSTELLATION_HANDOFF__?.(); } catch {}
        }, Math.round(3550 * mul));
        addTimer(() => {
          if (activeRun !== run) return;
          stopActiveRun(true, true);
          markSessionPlayed(run);
        }, Math.round(4180 * mul));

        return true;
      }

      // ================================================================
      // 分支 C（默认）：纯黑星穹 × 双子线稿十字星芒点亮 (starlight-sketch)
      // ================================================================
      const lineartSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister-lineart.png?v=0.9.5\`;
      const sisterSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister.png?v=0.9.5\`;
      const gemFile = dark ? 'home-star-gem-dark.png' : 'home-star-gem-light.png';
      const gemSrc = \`\${ctx.server}/gemineko-sprites/\${gemFile}?v=0.9.5\`;

      stage.innerHTML = \`
        <div class="gk-sk-backdrop"></div>
        <canvas class="gk-st-canvas"></canvas>
        <div class="gk-sk-hero">
          <img class="gk-sk-lineart" src="\${lineartSrc}" alt="" decoding="async" />
          <img class="gk-sk-color" src="\${sisterSrc}" alt="Gemineko Twin Sister" decoding="async" />
          <div class="gk-st-gem-overlay">
            <img class="gk-st-gem-img" src="\${gemSrc}" alt="Gemineko Star Gem" decoding="async" />
          </div>
          <div class="gk-sk-cross-flare">
            <div class="gk-sk-flare-h"></div>
            <div class="gk-sk-flare-v"></div>
            <div class="gk-sk-flare-core"></div>
          </div>
        </div>
        <div class="gk-sk-subtitles">
          <div class="gk-sk-sub-zh">\${relayEntry?.zh || '今天也一起加油喵~'}</div>
          <div class="gk-sk-sub-en">\${relayEntry?.en || "Let's do our best together today, meow~"}</div>
        </div>
        <div class="gk-st-skip-hint">\${skipText}</div>
      \`;

      (document.body || document.documentElement)?.appendChild(stage);
      const canvas = stage.querySelector('.gk-st-canvas');
      run.stopCanvas = startMinimalStarfieldCanvas(canvas);

      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => { if (!run.stopped) stage.classList.add('is-visible'); });
      } else {
        stage.classList.add('is-visible');
      }

      const headOffset = zeroInfo.hadSplash ? 120 : 0;
      const mul = isSubtle ? 0.64 : 1.0;
      const tSketchIn = Math.max(80, Math.round((240 - headOffset * 0.5) * mul));
      const tSubVoice = Math.max(380, Math.round((720 - headOffset * 0.5) * mul));
      const tIlluminate = Math.max(1150, Math.round((1950 - headOffset) * mul));
      const tDock = Math.max(2050, Math.round((3300 - headOffset) * mul));
      const tEnd = tDock + Math.round(880 * mul);

      const beginStarlightTimeline = () => {
        if (run.stopped || activeRun !== run) return;

        addTimer(() => markSessionPlayed(run), 420);
        // 0.24s：白炽蓝紫发光线稿温柔浮现
        addTimer(() => stage.classList.add('is-sketch-in'), tSketchIn);
        // 0.72s：思源宋体居中双语字幕浮现 + 角色专属开机语音清脆响起
        addTimer(() => {
          stage.classList.add('is-sub-on');
          triggerRoleVoice();
        }, tSubVoice);
        // 1.95s：核爆高潮！锐利冰蓝白炽十字星芒劈亮屏幕，0.18s 内线稿瞬间点亮着色成全彩高清真身！
        addTimer(() => {
          stage.classList.add('is-illuminated');
          if (playSound) {
            run.synthCtx = playCrystalIlluminateTone(rawVol * nightMul);
          }
        }, tIlluminate);

        // 3.30s：双轨优雅收尾（首页星钻对接 + 占星法阵亮起 / 对话页星尘淡出）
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

            run.hiddenHomeEl = targetEmblem;
            targetEmblem.style.visibility = 'hidden';
            stage.classList.add('is-docking');

            const flyDur = Math.max(480, tEnd - tDock - 160);
            gemOverlay.style.transition = \`transform \${flyDur}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease \${Math.max(220, flyDur - 120)}ms\`;
            gemOverlay.style.transform = \`translate(calc(-50% + \${dx}px), calc(-50% + \${dy}px)) rotate(0deg) scale(\${scale})\`;
            gemOverlay.style.opacity = '0.98';

            addTimer(() => {
              if (run.hiddenHomeEl) {
                run.hiddenHomeEl.style.visibility = '';
                run.hiddenHomeEl = null;
              }
              targetEmblem.classList.add('is-sparkling');
              try { window.__GEMINEKO_CONSTELLATION_HANDOFF__?.(); } catch {}
              ctx.spawnStardust?.(dstCx, dstCy, 24, 'spark');
              setTimeout(() => { try { targetEmblem.classList.remove('is-sparkling'); } catch {} }, 640);
            }, Math.max(360, flyDur - 60));
          } else {
            stage.classList.add('is-disperse');
          }
        }, tDock);

        // 正常收尾仅拆除舞台，绝不切断仍在播放的角色专属开机语音
        addTimer(() => {
          if (activeRun !== run) return;
          stopActiveRun(true, true);
          markSessionPlayed(run);
        }, tEnd + 60);
      };

      // 预加载线稿、全彩立绘与星钻（最长等待 480ms 兜底）
      if (manual || typeof Image !== 'function' || !ctx?.server) {
        beginStarlightTimeline();
      } else {
        let started = false;
        let readyCount = 0;
        const preloadList = [lineartSrc, sisterSrc, gemSrc];
        const startOnce = () => {
          if (started || run.stopped) return;
          started = true;
          beginStarlightTimeline();
        };
        const markOneReady = () => {
          readyCount += 1;
          if (readyCount >= preloadList.length) startOnce();
        };
        addTimer(startOnce, 480);
        for (const srcUrl of preloadList) {
          try {
            let itemDone = false;
            const onceReady = () => {
              if (itemDone) return;
              itemDone = true;
              markOneReady();
            };
            const imgPre = new Image();
            imgPre.onload = () => {
              if (typeof imgPre.decode === 'function') imgPre.decode().catch(() => {}).finally(onceReady);
              else onceReady();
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
