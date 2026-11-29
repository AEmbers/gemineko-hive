/**
 * @file Gemineko Hive v0.9.5 电影级「反重力觉醒 · 破壁染屏」WebGL 启动动画引擎（双方案赛马 PK 版）。
 * 核心演出架构（4.3s 黄金大招节奏）：
 * 1. 0.00s - 0.65s：冷酷原版假象（极简暗灰界面 + 冰冷 A 标 + 科技脉冲蓄力）；
 * 2. 0.65s - 1.00s：8 向维度棱镜裂纹急剧蔓延 + RGB 故障抖动 + 爆前 60ms 抽空蓄能；
 * 3. 1.00s        ：裂屏 Drop 引爆！震屏 + 强光闪白 + 色散冲击波 + 3D 纵深星海隧道 + 旋转体积光柱 + 3D 透视占星法阵轰然展开；
 * 4. 1.05s - 3.10s：双方案 PK 高潮演出（1.80s 同步触发当前角色专属开机语音 + 电影字幕）：
 *      - 方案一 role-awakening：5 角色专属高饱和变身大招（切 5 个模型解锁 5 套不同色系宇宙/法阵 + 真动态角色冲屏特写 + 金属扫光名牌）；
 *      - 方案二 twin-goddess  ：双子星神姐姐 2.5D GPU 流体飘动降临（发丝星纱随风浪实时翻涌 + 怀中旋转星钻 + 星金霸屏大字）；
 * 5. 3.10s - 4.30s：真实能量波纹掀屏（WebGL Shader 径向透明镂空 + 灼热光刃边）横扫全屏“染出”二次元星巢界面，首页无缝对接星钻与旋转占星法阵。
 */

import { ROLE_PALETTES } from '../theme/host-theme-config.mjs';
import { STARTUP_RELAY_VOICES } from '../theme/voice-catalog.mjs';
import {
  SISTER_GEM_ANCHOR,
  buildConstellationSvgMarkup,
} from './twin-constellation.mjs';

/**
 * 构建主窗口 CDP 可直接执行的电影级启动动画引擎片段（定义 initHostStartupEngine）。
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
  const relayVoicesJson = JSON.stringify(STARTUP_RELAY_VOICES);
  const gemAnchorJson = JSON.stringify(SISTER_GEM_ANCHOR);
  const astroSvgJson = JSON.stringify(buildConstellationSvgMarkup('gk-aw-ac'));

  return `
  function initHostStartupEngine(ctx) {
    const STAGE_ID = 'gemineko-startup-stage';
    const STYLE_ID = 'gemineko-startup-style';
    const SESSION_KEY = '__gemineko_startup_played_v1__';
    const ZERO_MS_ID = 'gemineko-0ms-splash';
    const STARTUP_PALETTES = ${palettesJson};
    const RELAY_VOICES = ${relayVoicesJson};
    const SISTER_GEM_ANCHOR = ${gemAnchorJson};
    const ASTRO_CIRCLE_SVG = ${astroSvgJson};
    const VALID_ROLES = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];
    const VALID_STYLES = ['role-awakening', 'twin-goddess'];

    const ROLE_SHOWCASE = {
      neon: {
        name: 'NEON · 氖基米',
        title: 'STARLIGHT OVERDRIVE',
        sprite: 'neon-thinking.png',
        c1: [0.28, 0.56, 1.00],
        c2: [0.95, 0.34, 0.72],
        c3: [0.16, 0.88, 0.98],
        hex1: '#3B82F6',
        hex2: '#F472B6',
        hex3: '#22D3EE',
      },
      hydrogen: {
        name: 'HYDROGEN · 氢基米',
        title: 'LIGHTSPEED IGNITION',
        sprite: 'hydrogen-editing.png',
        c1: [0.22, 0.82, 0.98],
        c2: [0.96, 0.45, 0.78],
        c3: [0.76, 0.65, 1.00],
        hex1: '#38BDF8',
        hex2: '#F472B6',
        hex3: '#C084FC',
      },
      carbon: {
        name: 'CARBON · 碳基米',
        title: 'OBSIDIAN ECLIPSE',
        sprite: 'carbon-thinking.png',
        c1: [0.58, 0.24, 0.98],
        c2: [0.98, 0.72, 0.20],
        c3: [0.85, 0.24, 0.58],
        hex1: '#9333EA',
        hex2: '#F59E0B',
        hex3: '#EC4899',
      },
      claude: {
        name: 'CLAUDE · 克劳德',
        title: 'SOLARIS RESONANCE',
        sprite: 'claude-reading.png',
        c1: [0.96, 0.62, 0.24],
        c2: [0.96, 0.44, 0.52],
        c3: [0.99, 0.86, 0.52],
        hex1: '#F59E0B',
        hex2: '#FB7185',
        hex3: '#FDE68A',
      },
      gpt: {
        name: 'GPT · 白龙御姐',
        title: 'ASTRAL DRAGON WING',
        sprite: 'gpt-running.png',
        c1: [0.70, 0.78, 1.00],
        c2: [0.68, 0.42, 0.99],
        c3: [0.32, 0.84, 1.00],
        hex1: '#A5B4FC',
        hex2: '#A855F7',
        hex3: '#38BDF8',
      },
    };

    const TWIN_THEME = {
      name: 'ANTIGRAVITY × GEMINEKO HIVE',
      title: 'TWIN STARLIGHT AWAKENED',
      c1: [0.36, 0.58, 1.00],
      c2: [0.95, 0.44, 0.76],
      c3: [0.99, 0.82, 0.46],
      hex1: '#60A5FA',
      hex2: '#F472B6',
      hex3: '#FDE68A',
    };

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

    function resolveStartupStyle(overrideStyle) {
      if (VALID_STYLES.includes(overrideStyle)) return overrideStyle;
      if (VALID_STYLES.includes(cfg?.startup?.style)) return cfg.startup.style;
      return 'role-awakening';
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
  transition: opacity 160ms ease;
  --gk-st-c1: #3B82F6;
  --gk-st-c2: #F472B6;
  --gk-st-c3: #22D3EE;
  --gk-hero-size: min(560px, 70vh, 88vw);
}
#\${STAGE_ID}.is-visible {
  opacity: 1;
}
#\${STAGE_ID} .gk-st-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* 阶段 1：冷酷原版 Antigravity 极简暗灰假象（0.0s - 1.0s） */
#\${STAGE_ID} .gk-aw-cold-core {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  pointer-events: none;
  opacity: 1;
  transform: scale(1);
  transition: opacity 140ms ease, transform 180ms cubic-bezier(0.2, 0.9, 0.3, 1);
}
#\${STAGE_ID} .gk-aw-cold-logo {
  width: 78px;
  height: 78px;
  color: rgba(203, 213, 225, 0.86);
  filter: drop-shadow(0 0 12px rgba(148, 163, 184, 0.16));
}
#\${STAGE_ID} .gk-aw-cold-text {
  font: 600 11.5px/1 "JetBrains Mono", "Cascadia Code", Consolas, monospace;
  letter-spacing: 0.28em;
  color: rgba(148, 163, 184, 0.72);
}
#\${STAGE_ID} .gk-aw-cold-bar {
  width: 156px;
  height: 2px;
  border-radius: 99px;
  background: rgba(148, 163, 184, 0.18);
  overflow: hidden;
  position: relative;
}
#\${STAGE_ID} .gk-aw-cold-bar::after {
  content: "";
  position: absolute;
  inset: 0;
  width: 100%;
  background: linear-gradient(90deg, rgba(148,163,184,0.2), #E2E8F0, var(--gk-st-c1));
  transform-origin: left;
  animation: gkColdBarFill 960ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
}
#\${STAGE_ID}.is-glitch .gk-aw-cold-core {
  animation: gkColdGlitch 120ms steps(2) infinite;
}
#\${STAGE_ID}.is-glitch .gk-aw-cold-logo {
  filter: drop-shadow(-4px 0 0 rgba(56, 189, 248, 0.85)) drop-shadow(4px 0 0 rgba(244, 114, 182, 0.85));
}
#\${STAGE_ID}.is-awakened .gk-aw-cold-core {
  opacity: 0;
  transform: scale(2.1);
}

/* 3D 透视旋转占星法阵（裂屏瞬间轰然抬升展开） */
#\${STAGE_ID} .gk-aw-astro-wrap {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  perspective: 960px;
  opacity: 0;
  transition: opacity 320ms ease;
}
#\${STAGE_ID}.is-awakened .gk-aw-astro-wrap {
  opacity: 1;
}
#\${STAGE_ID} .gk-aw-astro {
  width: min(860px, 118vh, 118vw);
  height: min(860px, 118vh, 118vw);
  --gk-tc-line-1: var(--gk-st-c1);
  --gk-tc-line-2: var(--gk-st-c2);
  --gk-tc-line-3: var(--gk-st-c3);
  --gk-tc-gold-1: #FEF08A;
  --gk-tc-gold-2: var(--gk-st-c1);
  --gk-tc-star-1: #FFFFFF;
  --gk-tc-star-2: var(--gk-st-c3);
  --gk-tc-star-3: var(--gk-st-c2);
  --gk-tc-void: #080B18;
  transform: rotateX(64deg) scale(0.42) rotate(-32deg);
  opacity: 0.78;
  mix-blend-mode: screen;
  filter: drop-shadow(0 0 18px var(--gk-st-c1)) drop-shadow(0 0 8px var(--gk-st-c2));
  transition: transform 980ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease;
}
#\${STAGE_ID}.is-awakened .gk-aw-astro {
  transform: rotateX(20deg) scale(1.06) rotate(0deg);
}
#\${STAGE_ID} .gk-aw-astro .gk-tc-svg {
  width: 100%;
  height: 100%;
  display: block;
}
#\${STAGE_ID} .gk-aw-astro .gk-ac-outer {
  transform-origin: 500px 500px;
  animation: gkAwSpinCw 16s linear infinite;
}
#\${STAGE_ID} .gk-aw-astro .gk-ac-mid {
  transform-origin: 500px 500px;
  animation: gkAwSpinCcw 11s linear infinite;
}

/* 电影感斜切对冲能量光幕（方案一专用大招冲击条） */
#\${STAGE_ID} .gk-aw-slash-band {
  position: absolute;
  left: -15%;
  right: -15%;
  top: 50%;
  height: min(320px, 44vh);
  transform: translateY(-50%) skewY(-6deg) scaleY(0.02);
  background: linear-gradient(
    90deg,
    transparent 0%,
    color-mix(in srgb, var(--gk-st-c1) 42%, transparent) 18%,
    rgba(10, 14, 30, 0.72) 50%,
    color-mix(in srgb, var(--gk-st-c2) 42%, transparent) 82%,
    transparent 100%
  );
  border-top: 2px solid rgba(255, 255, 255, 0.72);
  border-bottom: 2px solid rgba(255, 255, 255, 0.72);
  box-shadow: 0 0 42px var(--gk-st-c1), inset 0 0 36px var(--gk-st-c2);
  opacity: 0;
  pointer-events: none;
  transition: transform 420ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease;
}
#\${STAGE_ID}.is-awakened .gk-aw-slash-band {
  opacity: 0.92;
  transform: translateY(-50%) skewY(-6deg) scaleY(1);
}

/* 方案一：5 角色专属破壁大招舞台 */
#\${STAGE_ID} .gk-aw-role-stage {
  position: relative;
  width: min(680px, 92vw);
  height: min(500px, 74vh);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transform: scale(1.48) translate3d(0, 18px, 0);
  transition: transform 540ms cubic-bezier(0.16, 1, 0.3, 1), opacity 240ms ease;
}
#\${STAGE_ID}.is-awakened .gk-aw-role-stage {
  opacity: 1;
  transform: scale(1) translate3d(0, -14px, 0);
}
#\${STAGE_ID} .gk-aw-role-hero {
  position: relative;
  width: min(320px, 42vh);
  height: min(320px, 42vh);
  display: flex;
  align-items: center;
  justify-content: center;
}
#\${STAGE_ID} .gk-aw-role-echo {
  position: absolute;
  inset: -14%;
  width: 128%;
  height: 128%;
  object-fit: contain;
  opacity: 0;
  filter: blur(8px) saturate(180%) brightness(1.35);
  mix-blend-mode: screen;
  transform: scale(1.22);
  pointer-events: none;
}
#\${STAGE_ID}.is-awakened .gk-aw-role-echo {
  animation: gkRoleEchoBurst 1.6s ease-out forwards;
}
#\${STAGE_ID} .gk-aw-role-img {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 0 26px var(--gk-st-c1)) drop-shadow(0 12px 34px rgba(0, 0, 0, 0.55));
  animation: gkHeroFloat 2.8s ease-in-out infinite;
}
#\${STAGE_ID} .gk-aw-role-gem-badge {
  position: absolute;
  right: -12px;
  top: -8px;
  z-index: 3;
  width: 96px;
  height: 96px;
  pointer-events: none;
  will-change: transform, opacity;
  filter: drop-shadow(0 0 18px var(--gk-st-c3)) drop-shadow(0 0 26px var(--gk-st-c2));
  animation: gkGemSpinPulse 3.2s ease-in-out infinite;
}
#\${STAGE_ID} .gk-aw-role-gem-badge img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

/* 方案二：双子星神姐姐 2.5D GPU 流体飘动舞台 */
#\${STAGE_ID} .gk-aw-twin-stage {
  position: relative;
  width: var(--gk-hero-size);
  height: var(--gk-hero-size);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transform: scale(1.38) translate3d(0, 12px, 0);
  transition: transform 620ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease;
}
#\${STAGE_ID}.is-awakened .gk-aw-twin-stage {
  opacity: 1;
  transform: scale(1) translate3d(0, -24px, 0);
}
#\${STAGE_ID} .gk-aw-sister-gl {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  filter: drop-shadow(0 0 32px rgba(129, 140, 248, 0.58)) drop-shadow(0 0 18px rgba(244, 114, 182, 0.42));
}
#\${STAGE_ID} .gk-aw-sister-fallback {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  opacity: 0;
  pointer-events: none;
  filter: drop-shadow(0 0 28px rgba(129, 140, 248, 0.52));
}
#\${STAGE_ID} .gk-aw-sister-fallback.is-active {
  opacity: 1;
  animation: gkHeroFloat 3.0s ease-in-out infinite;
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
  transition: opacity 340ms ease, transform 520ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-awakened .gk-st-gem-overlay {
  opacity: 1;
  transform: translate(-50%, -50%) rotate(\${SISTER_GEM_ANCHOR.rotateDeg}deg) scale(1);
}
#\${STAGE_ID} .gk-st-gem-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 0 24px rgba(96, 165, 250, 0.78)) drop-shadow(0 0 16px rgba(244, 114, 182, 0.62));
}

/* 电影级金属扫光大字名牌 + 语音字幕条 */
#\${STAGE_ID} .gk-aw-hud {
  position: fixed;
  left: 50%;
  bottom: clamp(54px, 9.5vh, 108px);
  transform: translateX(-50%) translateY(24px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  opacity: 0;
  text-align: center;
  transition: transform 480ms cubic-bezier(0.16, 1, 0.3, 1) 120ms, opacity 320ms ease 120ms;
}
#\${STAGE_ID}.is-awakened .gk-aw-hud {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
#\${STAGE_ID} .gk-aw-kicker {
  font: 700 11px/1 "JetBrains Mono", "Segoe UI", sans-serif;
  letter-spacing: 0.34em;
  color: rgba(254, 240, 138, 0.92);
  text-shadow: 0 0 14px var(--gk-st-c2);
}
#\${STAGE_ID} .gk-aw-headline {
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: clamp(24px, 3.6vw, 40px);
  font-weight: 900;
  letter-spacing: 0.14em;
  line-height: 1.15;
  white-space: nowrap;
  background: linear-gradient(108deg, #FFFFFF 0%, var(--gk-st-c1) 24%, #FFFFFF 48%, var(--gk-st-c2) 72%, var(--gk-st-c3) 100%);
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 4px 20px rgba(0, 0, 0, 0.65)) drop-shadow(0 0 16px var(--gk-st-c1));
  animation: gkAwShimmer 2.1s linear infinite;
}
#\${STAGE_ID} .gk-aw-subtitle {
  margin-top: 2px;
  padding: 5px 18px;
  border-radius: 999px;
  font: 600 14px/1.45 "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
  letter-spacing: 0.06em;
  color: #F8FAFC;
  background: linear-gradient(90deg, rgba(15, 23, 42, 0.25), rgba(15, 23, 42, 0.78) 20%, rgba(15, 23, 42, 0.78) 80%, rgba(15, 23, 42, 0.25));
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 0 22px rgba(99, 102, 241, 0.35);
  opacity: 0;
  transform: translateY(10px) scale(0.96);
  transition: opacity 320ms ease, transform 380ms cubic-bezier(0.16, 1, 0.3, 1);
}
#\${STAGE_ID}.is-voice-on .gk-aw-subtitle {
  opacity: 1;
  transform: translateY(0) scale(1);
}

#\${STAGE_ID} .gk-st-skip-hint {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  letter-spacing: 0.06em;
  padding: 3px 12px;
  border-radius: 999px;
  color: rgba(226, 232, 240, 0.76);
  background: rgba(15, 23, 42, 0.48);
  border: 1px solid rgba(165, 180, 252, 0.22);
  backdrop-filter: blur(8px);
  transition: opacity 220ms ease;
}

/* 阶段 5：能量波纹掀屏收尾（is-docking 首页对接 / is-disperse 对话页浮散） */
#\${STAGE_ID}.is-docking .gk-aw-astro-wrap,
#\${STAGE_ID}.is-docking .gk-aw-slash-band,
#\${STAGE_ID}.is-docking .gk-aw-hud,
#\${STAGE_ID}.is-docking .gk-st-skip-hint,
#\${STAGE_ID}.is-docking .gk-aw-role-img,
#\${STAGE_ID}.is-docking .gk-aw-role-echo,
#\${STAGE_ID}.is-docking .gk-aw-sister-gl,
#\${STAGE_ID}.is-docking .gk-aw-sister-fallback {
  opacity: 0 !important;
  transform: scale(1.16);
  transition: opacity 340ms ease, transform 480ms cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${STAGE_ID}.is-disperse .gk-aw-astro-wrap,
#\${STAGE_ID}.is-disperse .gk-aw-slash-band,
#\${STAGE_ID}.is-disperse .gk-aw-role-stage,
#\${STAGE_ID}.is-disperse .gk-aw-twin-stage,
#\${STAGE_ID}.is-disperse .gk-aw-hud,
#\${STAGE_ID}.is-disperse .gk-st-skip-hint {
  opacity: 0 !important;
  transform: scale(1.14);
  transition: opacity 360ms ease, transform 480ms cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${STAGE_ID}.is-skipped {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 220ms ease !important;
}

@keyframes gkColdBarFill {
  0% { transform: scaleX(0.06); }
  75% { transform: scaleX(0.84); }
  100% { transform: scaleX(1); }
}
@keyframes gkColdGlitch {
  0% { transform: translate(-3px, 1px) skewX(-4deg); }
  50% { transform: translate(3px, -2px) skewX(5deg); }
  100% { transform: translate(-2px, 0) skewX(-2deg); }
}
@keyframes gkAwSpinCw {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes gkAwSpinCcw {
  from { transform: rotate(360deg); }
  to { transform: rotate(0deg); }
}
@keyframes gkHeroFloat {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -8px, 0); }
}
@keyframes gkGemSpinPulse {
  0%, 100% { transform: scale(0.96) rotate(-4deg); }
  50% { transform: scale(1.06) rotate(4deg); }
}
@keyframes gkRoleEchoBurst {
  0% { opacity: 0.72; transform: scale(0.96); }
  35% { opacity: 0.42; transform: scale(1.26); }
  100% { opacity: 0; transform: scale(1.52); }
}
@keyframes gkAwShimmer {
  0% { background-position: 0% 50%; }
  100% { background-position: 240% 50%; }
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
        const notes = [293.66, 440.0, 587.33, 880.0, 1174.66];
        notes.forEach((freq, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + 0.95 + idx * 0.06);
          gain.gain.setValueAtTime(0.0001, now + 0.95 + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.97 + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 + idx * 0.06);
          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(now + 0.95 + idx * 0.06);
          osc.stop(now + 2.3 + idx * 0.06);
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

    function compileWebGlProgram(gl, vsSrc, fsSrc) {
      const compile = (type, src) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          try { gl.deleteShader(s); } catch {}
          return null;
        }
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      if (!prog) return null;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        try { gl.deleteProgram(prog); } catch {}
        return null;
      }
      return prog;
    }

    /**
     * 启动全屏 WebGL 电影级「冷淡原生 → 维度裂屏 → 3D 星海隧道 + 体积光柱 → 能量波纹掀屏」着色器。
     * 若环境无 WebGL 支持则自动无缝退回 Canvas 2D 高速粒子/光波降级渲染器。
     */
    function startCosmicWebGlEngine(canvas, themeColors, timing, isSubtle, stateRef) {
      if (!canvas || typeof canvas.getContext !== 'function') return () => {};

      const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false })
        || canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });

      if (!gl) {
        return startFallback2dCanvas(canvas, themeColors, timing, stateRef);
      }

      const vsSrc = [
        'attribute vec2 a_pos;',
        'varying vec2 v_uv;',
        'void main() {',
        '  v_uv = a_pos * 0.5 + 0.5;',
        '  gl_Position = vec4(a_pos, 0.0, 1.0);',
        '}',
      ].join('\\n');

      const fsSrc = [
        'precision highp float;',
        'varying vec2 v_uv;',
        'uniform vec2 u_res;',
        'uniform float u_time;',
        'uniform float u_drop;',
        'uniform float u_wipe;',
        'uniform float u_wipeDur;',
        'uniform float u_subtle;',
        'uniform vec3 u_c1;',
        'uniform vec3 u_c2;',
        'uniform vec3 u_c3;',
        '',
        'float hash21(vec2 p) {',
        '  p = fract(p * vec2(123.34, 456.21));',
        '  p += dot(p, p + 45.32);',
        '  return fract(p.x * p.y);',
        '}',
        '',
        'float noise(vec2 p) {',
        '  vec2 i = floor(p);',
        '  vec2 f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float a = hash21(i);',
        '  float b = hash21(i + vec2(1.0, 0.0));',
        '  float c = hash21(i + vec2(0.0, 1.0));',
        '  float d = hash21(i + vec2(1.0, 1.0));',
        '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
        '}',
        '',
        'float fbm(vec2 p) {',
        '  float v = 0.0;',
        '  float a = 0.5;',
        '  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);',
        '  for (int i = 0; i < 4; i++) {',
        '    v += a * noise(p);',
        '    p = rot * p * 2.05;',
        '    a *= 0.5;',
        '  }',
        '  return v;',
        '}',
        '',
        'void main() {',
        '  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);',
        '  float t = u_time;',
        '  float bt = max(0.0, t - u_drop);',
        '',
        '  // 裂屏瞬间震屏 UV 抖动',
        '  float shakeAmp = step(u_drop, t) * exp(-bt * 8.2) * 0.024 * (1.0 - 0.65 * u_subtle);',
        '  vec2 shakeOff = vec2(sin(t * 78.0), cos(t * 92.0)) * shakeAmp;',
        '  vec2 p = uv + shakeOff;',
        '  float r = length(p);',
        '  float ang = atan(p.y, p.x);',
        '',
        '  vec3 col = vec3(0.0);',
        '  float alpha = 1.0;',
        '',
        '  if (t < u_drop) {',
        '    // 幕 1：冷淡极简暗灰原生底 + 细网格 + 扫描线',
        '    col = vec3(0.068, 0.074, 0.095) * (1.12 - r * 0.42);',
        '    vec2 g = abs(fract(uv * 16.0 - 0.5) - 0.5) / 0.03;',
        '    float grid = 1.0 - min(min(g.x, g.y), 1.0);',
        '    col += vec3(0.16, 0.19, 0.25) * grid * 0.16;',
        '    float scanY = fract(t * 0.85) * 1.4 - 0.7;',
        '    float scanLine = exp(-abs(uv.y - scanY) * 28.0);',
        '    col += mix(vec3(0.45, 0.55, 0.72), u_c1, 0.45) * scanLine * 0.18;',
        '',
        '    // 0.60s 起：8 向维度棱镜能量裂纹从中心急剧撕开蔓延',
        '    float crackStart = u_drop * 0.56;',
        '    float cu = clamp((t - crackStart) / max(0.01, u_drop - crackStart - 0.055), 0.0, 1.0);',
        '    if (cu > 0.0) {',
        '      float zig = sin(r * 26.0 + ang * 4.0) * 0.14 + sin(r * 54.0 - ang * 3.0) * 0.05;',
        '      float sector = abs(sin((ang + zig) * 4.0));',
        '      float crackMask = smoothstep(0.095 * (1.0 - cu * 0.3), 0.0, sector);',
        '      float reach = smoothstep(cu * 1.15 + 0.06, cu * 1.15 - 0.12, r);',
        '      float crackGlow = crackMask * reach * (0.45 + 1.55 * cu);',
        '      // 爆前 60ms 极速向中心抽空吸能',
        '      float vac = smoothstep(u_drop - 0.06, u_drop, t);',
        '      float coreImplode = exp(-r * (6.0 + vac * 18.0)) * (0.4 + 1.8 * cu);',
        '      col += mix(u_c1, u_c2, fract(ang * 0.6 + r)) * crackGlow * (1.0 - vac * 0.55);',
        '      col += vec3(1.0, 0.98, 1.0) * (crackGlow * 0.55 + coreImplode * (1.0 + vac * 1.2));',
        '    }',
        '  } else {',
        '    // 幕 2 & 3：反重力觉醒深空 + 3D 星海隧道 + 旋转体积光柱 + 极光星云 + 逆流光粒',
        '    vec2 nUv = p * 1.65;',
        '    float n1 = fbm(nUv + vec2(bt * 0.18, -bt * 0.24));',
        '    float n2 = fbm(nUv * 1.8 - vec2(bt * 0.22, bt * 0.15) + n1 * 1.4);',
        '    vec3 deepBg = vec3(0.025, 0.032, 0.075);',
        '    vec3 neb = mix(u_c1, u_c2, n1) * smoothstep(0.24, 0.86, n2) * 0.68;',
        '    neb += u_c3 * smoothstep(0.54, 0.94, n1 * n2 * 1.8) * 0.52;',
        '    col = deepBg + neb * (0.85 - r * 0.28);',
        '',
        '    // 3D 纵深星海隧道高速飞梭（3 层拉丝速度线）',
        '    float warpAccum = 0.0;',
        '    for (int k = 0; k < 3; k++) {',
        '      float fk = float(k);',
        '      float seg = floor((ang + 3.1415926) * (14.0 + fk * 9.0));',
        '      float z = 0.32 / (r + 0.045) - bt * (2.6 + fk * 1.15) + hash21(vec2(seg, fk)) * 6.0;',
        '      float streak = smoothstep(0.86, 0.99, sin(z * 3.1415926)) * smoothstep(0.04, 0.45, r);',
        '      float angThin = smoothstep(0.42, 0.98, abs(sin((ang + fk * 0.7) * (14.0 + fk * 9.0))));',
        '      warpAccum += streak * angThin * (0.34 - fk * 0.07);',
        '    }',
        '    col += mix(u_c3, vec3(1.0), 0.55) * warpAccum * (1.25 - 0.45 * u_subtle);',
        '',
        '    // 旋转体积神光柱 (Volumetric God Rays)',
        '    float rays = pow(0.5 + 0.5 * sin(ang * 12.0 + bt * 1.15), 4.0) * 0.55',
        '               + pow(0.5 + 0.5 * sin(ang * 7.0 - bt * 0.85), 5.0) * 0.45;',
        '    float rayFalloff = exp(-r * 1.45) * (0.55 + 0.45 * smoothstep(0.0, 0.35, bt));',
        '    col += mix(u_c1, u_c2, 0.5 + 0.5 * sin(ang * 2.0 + bt)) * rays * rayFalloff * 0.85;',
        '',
        '    // 反重力逆流上升发光星屑',
        '    for (int j = 0; j < 2; j++) {',
        '      float fj = float(j);',
        '      vec2 ep = uv * (7.0 + fj * 5.0) - vec2(sin(bt * 0.6 + fj) * 0.4, bt * (2.2 + fj * 1.5));',
        '      vec2 ei = floor(ep);',
        '      vec2 ef = fract(ep) - 0.5;',
        '      float rnd = hash21(ei + fj * 19.3);',
        '      if (rnd > 0.72) {',
        '        vec2 off = vec2(rnd - 0.85, fract(rnd * 13.7) - 0.5) * 0.55;',
        '        float dStar = length(ef - off);',
        '        float sp = smoothstep(0.11, 0.0, dStar) * (0.6 + 0.4 * sin(bt * 9.0 + rnd * 20.0));',
        '        col += mix(u_c2, u_c3, fract(rnd * 7.1)) * sp * 0.92;',
        '      }',
        '    }',
        '',
        '    // 1.00s 裂屏冲击波环（带 RGB 色散三环分离）',
        '    float ringBase = bt * 2.15;',
        '    float ringFade = exp(-bt * 2.2);',
        '    float ringR = exp(-abs(r - ringBase) * 34.0);',
        '    float ringG = exp(-abs(r - (ringBase - 0.022)) * 34.0);',
        '    float ringB = exp(-abs(r - (ringBase - 0.044)) * 34.0);',
        '    col += vec3(ringR, ringG, ringB) * mix(vec3(1.0), u_c2, 0.35) * ringFade * 1.45;',
        '',
        '    // 中央星核圣光 + 裂屏瞬间强光闪白',
        '    float coreGlow = exp(-r * 3.4) * (0.45 + 0.25 * sin(bt * 3.5));',
        '    col += mix(u_c1, vec3(1.0), 0.65) * coreGlow;',
        '    float flash = exp(-bt * 6.6) * (0.94 - 0.48 * u_subtle);',
        '    col += vec3(1.0, 0.98, 1.0) * flash;',
        '  }',
        '',
        '  // 幕 4：3.10s 真实能量波纹掀屏（内侧透明镂空露出真实二次元界面 + 灼热光刃冲击环）',
        '  if (t >= u_wipe) {',
        '    float wt = clamp((t - u_wipe) / max(0.01, u_wipeDur), 0.0, 1.0);',
        '    float maxR = length(0.5 * u_res) / min(u_res.x, u_res.y) + 0.22;',
        '    float wipeR = pow(wt, 1.42) * maxR;',
        '    float arcWarp = (sin(ang * 10.0 + t * 11.0) * 0.012 + sin(ang * 23.0 - t * 16.0) * 0.006) * (1.0 - wt);',
        '    float distEdge = r - (wipeR + arcWarp);',
        '    float maskOut = smoothstep(-0.025, 0.028, distEdge);',
        '    float bladeCore = exp(-abs(distEdge) * 52.0) * (1.0 - wt * 0.45);',
        '    float bladeAura = exp(-abs(distEdge) * 16.0) * (1.0 - wt * 0.55);',
        '    vec3 bladeCol = vec3(1.0, 0.99, 1.0) * bladeCore * 1.6 + mix(u_c1, u_c2, 0.5 + 0.5 * sin(ang * 3.0 + t * 5.0)) * bladeAura * 1.35 + u_c3 * bladeAura * 0.55;',
        '    col = col * maskOut + bladeCol;',
        '    alpha = clamp(maskOut + bladeCore * 0.95 + bladeAura * 0.65, 0.0, 1.0) * (1.0 - smoothstep(0.90, 1.0, wt));',
        '  }',
        '',
        '  gl_FragColor = vec4(col, alpha);',
        '}',
      ].join('\\n');

      const prog = compileWebGlProgram(gl, vsSrc, fsSrc);
      if (!prog) {
        return startFallback2dCanvas(canvas, themeColors, timing, stateRef);
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const uRes = gl.getUniformLocation(prog, 'u_res');
      const uTime = gl.getUniformLocation(prog, 'u_time');
      const uDrop = gl.getUniformLocation(prog, 'u_drop');
      const uWipe = gl.getUniformLocation(prog, 'u_wipe');
      const uWipeDur = gl.getUniformLocation(prog, 'u_wipeDur');
      const uSubtle = gl.getUniformLocation(prog, 'u_subtle');
      const uC1 = gl.getUniformLocation(prog, 'u_c1');
      const uC2 = gl.getUniformLocation(prog, 'u_c2');
      const uC3 = gl.getUniformLocation(prog, 'u_c3');

      const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 1.75);
      const resize = () => {
        const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
        const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      resize();
      window.addEventListener?.('resize', resize);

      let stopped = false;
      let rafId = 0;

      const render = (now) => {
        if (stopped) return;
        const ts = Number.isFinite(now) ? now : nowMs();
        const elapsedSec = Math.max(0, (ts - stateRef.timelineStartTs) * 0.001);

        gl.useProgram(prog);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsedSec);
        gl.uniform1f(uDrop, timing.tDrop * 0.001);
        gl.uniform1f(uWipe, timing.tWipe * 0.001);
        gl.uniform1f(uWipeDur, Math.max(0.55, (timing.tEnd - timing.tWipe) * 0.001));
        gl.uniform1f(uSubtle, isSubtle ? 1.0 : 0.0);
        gl.uniform3f(uC1, themeColors.c1[0], themeColors.c1[1], themeColors.c1[2]);
        gl.uniform3f(uC2, themeColors.c2[0], themeColors.c2[1], themeColors.c2[2]);
        gl.uniform3f(uC3, themeColors.c3[0], themeColors.c3[1], themeColors.c3[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(render);
        }
      };

      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(render);
      }

      return () => {
        stopped = true;
        if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        window.removeEventListener?.('resize', resize);
        try {
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
        } catch {}
      };
    }

    /**
     * 方案二专用：双子星神姐姐 2.5D GPU 活体流体飘动引擎。
     * 在保持面部与星钻绝对稳定不变形的前提下，对长发、星纱与猫尾施加双频风浪流体扰动与虹彩全息扫光。
     */
    function startSisterFluidWebGl(canvas, fallbackImg, imgSrc, timing, stateRef) {
      if (!canvas || typeof canvas.getContext !== 'function') {
        fallbackImg?.classList?.add('is-active');
        return () => {};
      }
      const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false })
        || canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
      if (!gl) {
        fallbackImg?.classList?.add('is-active');
        return () => {};
      }

      const vsSrc = [
        'attribute vec2 a_pos;',
        'varying vec2 v_uv;',
        'void main() {',
        '  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);',
        '  gl_Position = vec4(a_pos, 0.0, 1.0);',
        '}',
      ].join('\\n');

      const fsSrc = [
        'precision highp float;',
        'varying vec2 v_uv;',
        'uniform sampler2D u_tex;',
        'uniform float u_time;',
        'uniform float u_burst;',
        '',
        'void main() {',
        '  // 面部与怀抱星钻核心区保护权重（稳定不变形），外围长发/星纱/猫尾自由随星界风浪翻涌',
        '  float dFace = length(v_uv - vec2(0.53, 0.27));',
        '  float dGem  = length(v_uv - vec2(0.48, 0.374));',
        '  float coreProtect = min(smoothstep(0.11, 0.25, dFace), smoothstep(0.14, 0.28, dGem));',
        '  float windPower = (0.0085 + 0.016 * u_burst) * coreProtect;',
        '  float waveX = sin(v_uv.y * 10.5 - u_time * 4.2 + v_uv.x * 3.0) * windPower',
        '              + sin(v_uv.y * 21.0 - u_time * 7.4) * windPower * 0.35;',
        '  float waveY = cos(v_uv.x * 9.0 - u_time * 3.4) * windPower * 0.55;',
        '  // 柔和反重力悬浮呼吸',
        '  float floatY = sin(u_time * 2.4) * 0.009;',
        '  vec2 uv = v_uv + vec2(waveX, waveY + floatY);',
        '  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {',
        '    gl_FragColor = vec4(0.0);',
        '    return;',
        '  }',
        '  vec4 tex = texture2D(u_tex, uv);',
        '  if (tex.a < 0.01) {',
        '    gl_FragColor = vec4(0.0);',
        '    return;',
        '  }',
        '  // 全息棱镜虹彩扫光 + 爆发圣光高光',
        '  float sweepPos = fract(u_time * 0.42) * 2.2 - 0.6;',
        '  float sweep = exp(-abs((uv.x * 0.8 + uv.y * 0.55) - sweepPos) * 14.0);',
        '  vec3 iri = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + uv.x * 5.0 + u_time * 2.5);',
        '  vec3 col = tex.rgb + iri * sweep * 0.28 + vec3(0.95, 0.92, 1.0) * u_burst * 0.36;',
        '  gl_FragColor = vec4(col, tex.a);',
        '}',
      ].join('\\n');

      const prog = compileWebGlProgram(gl, vsSrc, fsSrc);
      if (!prog) {
        fallbackImg?.classList?.add('is-active');
        return () => {};
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      let texReady = false;
      const uploadTex = (imgEl) => {
        try {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgEl);
          texReady = true;
        } catch {
          fallbackImg?.classList?.add('is-active');
        }
      };

      if (typeof Image === 'function' && imgSrc) {
        const loader = new Image();
        loader.crossOrigin = 'anonymous';
        loader.onload = () => uploadTex(loader);
        loader.onerror = () => fallbackImg?.classList?.add('is-active');
        loader.src = imgSrc;
        if (loader.complete && loader.naturalWidth > 0) uploadTex(loader);
      } else {
        fallbackImg?.classList?.add('is-active');
      }

      const uTime = gl.getUniformLocation(prog, 'u_time');
      const uBurst = gl.getUniformLocation(prog, 'u_burst');
      const uTex = gl.getUniformLocation(prog, 'u_tex');

      const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
      const sz = Math.round(560 * dpr);
      canvas.width = sz;
      canvas.height = sz;
      gl.viewport(0, 0, sz, sz);

      let stopped = false;
      let rafId = 0;

      const tick = (now) => {
        if (stopped) return;
        const ts = Number.isFinite(now) ? now : nowMs();
        const sec = Math.max(0, (ts - stateRef.timelineStartTs) * 0.001);
        const bt = Math.max(0, sec - timing.tDrop * 0.001);
        const burst = Math.exp(-bt * 3.8);

        if (texReady) {
          gl.useProgram(prog);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.uniform1i(uTex, 0);
          gl.uniform1f(uTime, sec);
          gl.uniform1f(uBurst, burst);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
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
        if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        try {
          gl.deleteTexture(tex);
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
        } catch {}
      };
    }

    /**
     * WebGL 不可用时的 Canvas 2D 降级兜底渲染器（保留冷灰蓄力、裂屏爆发与径向掀屏波纹）。
     */
    function startFallback2dCanvas(canvas, themeColors, timing, stateRef) {
      const ctx2d = canvas.getContext && canvas.getContext('2d');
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

      let stopped = false;
      let rafId = 0;
      const tick = (now) => {
        if (stopped) return;
        const ts = Number.isFinite(now) ? now : nowMs();
        const elapsed = Math.max(0, ts - stateRef.timelineStartTs);
        ctx2d.clearRect(0, 0, w, h);

        if (elapsed < timing.tDrop) {
          ctx2d.fillStyle = '#111319';
          ctx2d.fillRect(0, 0, w, h);
        } else if (elapsed < timing.tWipe) {
          const grad = ctx2d.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.72);
          grad.addColorStop(0, themeColors.hex1);
          grad.addColorStop(0.45, '#151934');
          grad.addColorStop(1, '#060812');
          ctx2d.fillStyle = grad;
          ctx2d.fillRect(0, 0, w, h);
        } else {
          const wt = Math.min(1, (elapsed - timing.tWipe) / Math.max(200, timing.tEnd - timing.tWipe));
          const maxR = Math.hypot(w * 0.5, h * 0.5) + 40;
          const holeR = Math.pow(wt, 1.4) * maxR;
          ctx2d.save();
          ctx2d.fillStyle = '#0B0E1C';
          ctx2d.beginPath();
          ctx2d.rect(0, 0, w, h);
          ctx2d.arc(w * 0.5, h * 0.5, holeR, 0, Math.PI * 2, true);
          ctx2d.fill('evenodd');
          ctx2d.strokeStyle = themeColors.hex2;
          ctx2d.lineWidth = 8 * (1 - wt * 0.5);
          ctx2d.beginPath();
          ctx2d.arc(w * 0.5, h * 0.5, holeR, 0, Math.PI * 2);
          ctx2d.stroke();
          ctx2d.restore();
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
      run.stopSisterGl?.();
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
      const activeRole = resolveActiveRole(opts?.role);
      const startupStyle = resolveStartupStyle(opts?.style);
      const isSubtle = cfg?.motionLevel === 'subtle';
      const isEnglish = cfg?.i18n?.mode === 'off';
      const zeroInfo = handoffZeroMsSplash();

      const roleMeta = ROLE_SHOWCASE[activeRole] || ROLE_SHOWCASE.neon;
      const themeSpec = startupStyle === 'twin-goddess' ? TWIN_THEME : roleMeta;
      const relayEntry = RELAY_VOICES[activeRole] || RELAY_VOICES.neon;
      const subtitleText = isEnglish ? (relayEntry?.en || '') : (relayEntry?.zh || '');

      const stage = document.createElement('div');
      stage.id = STAGE_ID;
      stage.setAttribute?.('data-gk-startup-style', startupStyle);
      if (dark) stage.classList.add('is-dark');
      stage.style.setProperty('--gk-st-c1', themeSpec.hex1);
      stage.style.setProperty('--gk-st-c2', themeSpec.hex2);
      stage.style.setProperty('--gk-st-c3', themeSpec.hex3);

      const sisterSrc = \`\${ctx.server}/gemineko-sprites/startup-twin-sister.png?v=0.9.5\`;
      const roleSpriteSrc = \`\${ctx.server}/gemineko-sprites/\${roleMeta.sprite}?q=512&v=0.9.5\`;
      const gemFile = dark ? 'home-star-gem-dark.png' : 'home-star-gem-light.png';
      const gemSrc = \`\${ctx.server}/gemineko-sprites/\${gemFile}?v=0.9.5\`;
      const skipText = isEnglish ? 'Click anywhere or press Esc to skip' : '点击任意位置或按 Esc 跳过';

      const heroMarkup = startupStyle === 'twin-goddess'
        ? \`
          <div class="gk-aw-twin-stage">
            <canvas class="gk-aw-sister-gl"></canvas>
            <img class="gk-aw-sister-fallback" src="\${sisterSrc}" alt="Gemineko Twin Goddess" decoding="async" />
            <div class="gk-st-gem-overlay">
              <img class="gk-st-gem-img" src="\${gemSrc}" alt="Gemineko Star Gem" decoding="async" />
            </div>
          </div>
        \`
        : \`
          <div class="gk-aw-slash-band"></div>
          <div class="gk-aw-role-stage">
            <div class="gk-aw-role-hero">
              <img class="gk-aw-role-echo" src="\${roleSpriteSrc}" alt="" decoding="async" />
              <img class="gk-aw-role-img" src="\${roleSpriteSrc}" alt="\${roleMeta.name}" decoding="async" />
              <div class="gk-aw-role-gem-badge">
                <img src="\${gemSrc}" alt="Gemineko Star Gem" decoding="async" />
              </div>
            </div>
          </div>
        \`;

      stage.innerHTML = \`
        <canvas class="gk-st-canvas"></canvas>
        <div class="gk-aw-cold-core">
          <svg class="gk-aw-cold-logo" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M40 10L66 64H54.5L47.5 49H32.5L25.5 64H14L40 10ZM40 28.5L35.2 40H44.8L40 28.5Z" fill="currentColor"/>
            <circle cx="40" cy="40" r="36" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.5" stroke-dasharray="4 6"/>
          </svg>
          <div class="gk-aw-cold-text">ANTIGRAVITY // WORKSPACE</div>
          <div class="gk-aw-cold-bar"></div>
        </div>
        <div class="gk-aw-astro-wrap">
          <div class="gk-aw-astro">\${ASTRO_CIRCLE_SVG}</div>
        </div>
        \${heroMarkup}
        <div class="gk-aw-hud">
          <div class="gk-aw-kicker">\${themeSpec.title}</div>
          <div class="gk-aw-headline">\${themeSpec.name}</div>
          <div class="gk-aw-subtitle">「\${subtitleText}」</div>
        </div>
        <div class="gk-st-skip-hint">\${skipText}</div>
      \`;

      (document.body || document.documentElement)?.appendChild(stage);

      const headOffset = zeroInfo.hadSplash ? 120 : 0;
      const timing = isSubtle
        ? {
            tGlitch: Math.max(240, 420 - headOffset),
            tDrop: Math.max(460, 620 - headOffset),
            tVoice: Math.max(920, 1120 - headOffset),
            tWipe: Math.max(1760, 1980 - headOffset),
            tEnd: Math.max(2460, 2680 - headOffset),
          }
        : {
            tGlitch: Math.max(520, 650 - headOffset),
            tDrop: Math.max(880, 1000 - headOffset),
            tVoice: Math.max(1680, 1800 - headOffset),
            tWipe: Math.max(2980, 3100 - headOffset),
            tEnd: Math.max(4180, 4300 - headOffset),
          };

      const stateRef = {
        timelineStartTs: nowMs(),
      };
      const canvas = stage.querySelector('.gk-st-canvas');
      const stopCanvas = startCosmicWebGlEngine(canvas, themeSpec, timing, isSubtle, stateRef);
      let stopSisterGl = null;
      if (startupStyle === 'twin-goddess') {
        const sisterGlCanvas = stage.querySelector('.gk-aw-sister-gl');
        const sisterFallback = stage.querySelector('.gk-aw-sister-fallback');
        stopSisterGl = startSisterFluidWebGl(sisterGlCanvas, sisterFallback, sisterSrc, timing, stateRef);
      }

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
        stopSisterGl,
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

        // 0.65s：冷酷原版图标进入 RGB 故障抖动蓄力
        addTimer(() => stage.classList.add('is-glitch'), timing.tGlitch);
        // 1.00s：裂屏引爆！3D 占星法阵与大招主角轰然登场
        addTimer(() => {
          stage.classList.remove('is-glitch');
          stage.classList.add('is-awakened');
        }, timing.tDrop);
        // 确认用户真实观看到演出（>= 420ms）后才锁定 sessionStorage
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
              const a = new Audio(\`\${ctx.server}/gemineko-audio/startup-chime.mp3?v=0.9.5\`);
              a.volume = Math.max(0.05, Math.min(1, 0.82 * rawVol * nightMul));
              attachAudioAutoRelease(a);
              run.chimeAudio = a;
              a.play().catch(() => {
                run.synthCtx = playSynthStartupChime();
              });
            } catch {
              run.synthCtx = playSynthStartupChime();
            }
          }, 10);
        }

        // 1.80s：人声闪避窗口内清脆压出当前角色专属开机语音 + 电影字幕条
        addTimer(() => {
          stage.classList.add('is-voice-on');
          if (playVoice && ctx?.server) {
            try {
              const voiceSrc = \`\${ctx.server}/gemineko-audio/startup-relay/\${activeRole}.mp3?v=0.9.5\`;
              const v = new Audio(voiceSrc);
              v.volume = Math.max(0.05, Math.min(1, rawVol * nightMul));
              attachAudioAutoRelease(v);
              run.voiceAudio = v;
              window.__geminekoVoice?.registerExternalAudio?.(v);
              v.play().catch(() => {});
            } catch {}
          }
        }, timing.tVoice);

        // 3.10s：能量波纹掀屏收尾（落入首页时星钻飞落旋正对接并点亮首页占星法阵）
        addTimer(() => {
          const gemDockEl = stage.querySelector(startupStyle === 'twin-goddess' ? '.gk-st-gem-overlay' : '.gk-aw-role-gem-badge');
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

          if (isHomeTargetVisible && gemDockEl && targetEmblem) {
            const srcRect = gemDockEl.getBoundingClientRect();
            const srcCx = srcRect.left + srcRect.width / 2;
            const srcCy = srcRect.top + srcRect.height / 2;
            const dstCx = targetRect.left + targetRect.width / 2;
            const dstCy = targetRect.top + targetRect.height / 2;
            const dx = Math.round(dstCx - srcCx);
            const dy = Math.round(dstCy - srcCy);
            const scale = Number((targetRect.width / Math.max(56, srcRect.width)).toFixed(3));

            run.hiddenHomeEl = targetEmblem;
            targetEmblem.style.visibility = 'hidden';
            stage.classList.add('is-docking');

            const flyDur = Math.max(520, timing.tEnd - timing.tWipe - 220);
            gemDockEl.style.animation = 'none';
            gemDockEl.style.transition = \`transform \${flyDur}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease \${Math.max(240, flyDur - 140)}ms\`;
            if (startupStyle === 'twin-goddess') {
              gemDockEl.style.transform = \`translate(calc(-50% + \${dx}px), calc(-50% + \${dy}px)) rotate(0deg) scale(\${scale})\`;
            } else {
              gemDockEl.style.transform = \`translate3d(\${dx}px, \${dy}px, 0) scale(\${scale})\`;
            }
            gemDockEl.style.opacity = '0.98';

            addTimer(() => {
              if (run.hiddenHomeEl) {
                run.hiddenHomeEl.style.visibility = '';
                run.hiddenHomeEl = null;
              }
              targetEmblem.classList.add('is-sparkling');
              try { window.__GEMINEKO_CONSTELLATION_HANDOFF__?.(); } catch {}
              ctx.spawnStardust?.(dstCx, dstCy, 28, 'spark');
              setTimeout(() => { try { targetEmblem.classList.remove('is-sparkling'); } catch {} }, 680);
            }, Math.max(400, flyDur - 60));
          } else {
            stage.classList.add('is-disperse');
          }
        }, timing.tWipe);

        // 正常收尾仅拆除舞台与 WebGL 上下文，保留 voiceAudio 跨场自然播完
        addTimer(() => {
          if (activeRun !== run) return;
          stopActiveRun(true, true);
          markSessionPlayed(run);
        }, timing.tEnd + 80);
      };

      // 冷启预加载主视觉图与星钻 PNG（最多 460ms 超时兜底）
      const preloadList = startupStyle === 'twin-goddess' ? [sisterSrc, gemSrc] : [roleSpriteSrc, gemSrc];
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
          if (readyCount >= preloadList.length) startOnce();
        };
        addTimer(startOnce, 460);
        for (const srcUrl of preloadList) {
          try {
            let itemDone = false;
            const onceReady = () => {
              if (itemDone) return;
              itemDone = true;
              markOneReady();
            };
            const imgPre = new Image();
            imgPre.crossOrigin = 'anonymous';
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
