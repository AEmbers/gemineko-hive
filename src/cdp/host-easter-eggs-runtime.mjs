/**
 * @file Antigravity 主窗口 10 大自研控件专属「哈基米热梗」彩蛋与 WebAudio 合成音效引擎（CDP 宿主侧注入，不占 dist/gemineko-hive.js 包体）。
 * 1. 每个控件配备独立机制 + 防误触手势，且全收集（13/13）解锁终极「👑 至尊圆头耄耋·哈基米星河大阅兵」；
 * 2. 所有彩蛋自动遵守 cfg.enabled 与 cfg.focusMode（专注 0fps 下全量静默），音效受 cfg.easterEggs.soundEnabled 控制；
 * 3. unmount() 全量回收样式、浮层节点、定时器和事件监听。
 */

import {
  CRYSTAL_STORY_CHAPTERS,
  CRYSTAL_STORY_CURRENT_CHAPTER,
  EASTER_EGG_CATALOG,
} from '../theme/host-theme-config.mjs';
import {
  MOTION_TOKENS,
  OVERLAY_Z_TOKENS,
  buildHostOverlayHelpersSnippet,
} from './theme/overlay-motion-tokens.mjs';
import { buildHostAudioHelpersSnippet } from './theme/audio-engine-helpers.mjs';

/**
 * 构造注入宿主 Renderer 的彩蛋引擎源码片段（定义 initHostEasterEggs）。
 * @returns {string}
 */
export function buildHostEasterEggsRuntimeSnippet() {
  const catalogJson = JSON.stringify(EASTER_EGG_CATALOG);
  const storyChaptersJson = JSON.stringify(CRYSTAL_STORY_CHAPTERS);
  const currentStoryChapterJson = JSON.stringify(CRYSTAL_STORY_CURRENT_CHAPTER);
  const overlayHelpersSnippet = buildHostOverlayHelpersSnippet();
  const audioHelpersSnippet = buildHostAudioHelpersSnippet();
  return `
  function initHostEasterEggs(ctx) {
    const STYLE_ID = 'gemineko-host-eggs-style-v1';
    const STYLE_VERSION = '0.8.7-audio-motion-audit';
    const TOAST_ID = 'gemineko-egg-unlock-toast';
    const OVERLAY_CLASS = 'gk-egg-temp-fx';
    const CATALOG = ${catalogJson};
    const CATALOG_MAP = new Map(CATALOG.map((it) => [it.id, it]));
    const PUBLIC_CATALOG = CATALOG.filter((it) => !it.secret);
    const PUBLIC_ID_SET = new Set(PUBLIC_CATALOG.map((it) => it.id));
    const CRYSTAL_CHAPTERS = ${storyChaptersJson};
    const CRYSTAL_CURRENT_CH = Number(${currentStoryChapterJson}) || 1;
    const activeCrystalStory = CRYSTAL_CHAPTERS.find((c) => c.chapter === CRYSTAL_CURRENT_CH) || CRYSTAL_CHAPTERS[0];

${overlayHelpersSnippet}
    const overlayHelpers = window.__GEMINEKO_OVERLAY_HELPERS__ || createGkOverlayHelpers();
${audioHelpersSnippet}
    const audioHelpers = (window.__GEMINEKO_AUDIO_HELPERS__ || createGkAudioHelpers()).retain('host-easter-eggs-runtime');

    let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? ctx.initialConfig : {};
    audioHelpers.syncConfig(cfg);
    let stopped = false;
    const timers = new Set();
    const intervals = new Set();
    const activeAudios = new Set();
    const activeAudioCleanups = new Map();
    const activeSfxPoolHandles = new Set();
    const activeChubbyEls = new Set();
    const chubbyResetTimers = new WeakMap();
    let unlockedSet = new Set(Array.isArray(cfg.easterEggs?.unlocked) ? cfg.easterEggs.unlocked : []);

    // 各控件交互状态记录
    let mamboHits = [];
    let minibarTitleHits = [];
    let crystalTapCount = 0;
    let crystalLastTapAt = 0;
    let crystalRescuing = false;
    const inlineClickState = new WeakMap();
    let spinoTimer = null;
    let maodieTimer = null;
    let activeCrystalBubbleCleanup = null;
    let activeToastCleanup = null;

    const FORTUNE_QUOTES = [
      '上上签：今日代码零报错，南北绿豆浆管饱 🫛',
      '大吉签：圆头耄耋护体，Strict Review 一遍通过 👑',
      '中吉签：遇到玄学 Bug 先哈一口气再重构，灵感自来 ⚡',
      '欧皇签：缓存命中率 99%，TypeScript 全绿过关 ✨',
      '摸鱼签：踩奶三下再提交 PR，合并绝无冲突 🐾',
      '战猫签：有人敢乱改核心架构？直接开脊背龙形态吓退他 🦖',
      '曼波签：哈基米曼波！不管报啥错，先喝口水喘口气再修 🎵',
      '液体签：心思如液体猫一样灵活，再刁钻的布局也能塞进去 💧',
      '小鱼干签：今天适合犒劳自己一顿，Swarm 全员为你打工 🐟',
      '星钻签：既见哈基，为何不咪？需求明确清晰不返工 💎',
    ];

    const STAMP_TEXTS = [
      '耄耋已阅 · 零BUG',
      '南北绿豆认证 🫛',
      '哈气退散 · 稳如老狗',
      '哈基米踩奶质检 ✓',
    ];

    function setManagedTimeout(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!stopped) fn();
      }, ms);
      timers.add(id);
      return id;
    }

    function setManagedInterval(fn, ms) {
      const id = setInterval(() => {
        if (!stopped) fn();
      }, ms);
      intervals.add(id);
      return id;
    }

    function clearManagedInterval(id) {
      if (!id) return;
      clearInterval(id);
      intervals.delete(id);
    }

    function isAllowed() {
      return !stopped && cfg.enabled !== false && cfg.focusMode !== true;
    }

    function isSoundOn() {
      if (document.hidden) return false;
      const vpPack = cfg?.activeWidgetPacks?.['voice-pack'];
      const vpId = String(vpPack?.id || cfg?.widgetSlots?.['voice-pack'] || '').trim().toLowerCase();
      const vpRenderer = vpId === 'native' ? 'native' : String(vpPack?.renderer || '').trim().toLowerCase();
      if (vpId === 'native' || vpId === 'official-vp-subtitle-only' || vpRenderer === 'native' || vpRenderer === 'subtitle-only') {
        return false;
      }
      return isAllowed() && cfg.easterEggs?.soundEnabled !== false;
    }

    function ensureStyle() {
      if (!document.head) return;
      let st = document.getElementById(STYLE_ID);
      if (st && st.dataset.gkEggStyleVer === STYLE_VERSION) return;
      if (!st) {
        st = document.createElement('style');
        st.id = STYLE_ID;
      }
      st.dataset.gkEggStyleVer = STYLE_VERSION;
      st.textContent = \`
#\${TOAST_ID} {
  position: fixed;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: var(--gk-z-toast, ${OVERLAY_Z_TOKENS.toast});
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: 999px;
  background: var(--gk-popover-bg, rgba(16, 18, 34, 0.92));
  color: var(--foreground, #f8fafc);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 58%, #fbbf24);
  box-shadow: 0 18px 42px -12px rgba(139, 92, 246, 0.45), 0 0 0 1px rgba(255,255,255,0.12);
  backdrop-filter: blur(16px);
  font-size: calc(12.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  pointer-events: auto;
  animation: gkEggToastIn var(--gk-dur-base, ${MOTION_TOKENS.durBase}) var(--gk-ease-spring, ${MOTION_TOKENS.easeSpring});
}
@keyframes gkEggToastIn {
  0% { opacity: 0; transform: translate(-50%, -12px) scale(0.95); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}
/* 1. 脊背龙形态：原地变身 Dock（零叠罗汉） */
#\${ctx.dockId}.gk-egg-spino-active .gk-dock-cat {
  filter: drop-shadow(0 0 18px rgba(236, 72, 153, 0.85)) !important;
  transform: scale(1.12);
  transition: transform 0.25s cubic-bezier(.22,1.5,.4,1), filter 0.25s ease;
}
#\${ctx.dockId}.gk-egg-spino-active .gk-dock-badge {
  border-color: rgba(244, 63, 94, 0.85) !important;
  box-shadow: 0 0 0 2px rgba(244, 63, 94, 0.35), 0 14px 32px -10px rgba(244, 63, 94, 0.55) !important;
  animation: gkSpinoJitter 0.14s infinite alternate !important;
}
#\${ctx.dockId}.gk-egg-spino-active .gk-phase {
  background: linear-gradient(120deg, #be123c, #ef4444, #f97316) !important;
  color: #fff !important;
}
@keyframes gkSpinoJitter {
  0% { transform: translate3d(-1.5px, 0, 0) rotate(-0.8deg); }
  100% { transform: translate3d(1.5px, -1.5px, 0) rotate(0.8deg); }
}
.gk-egg-spino-wave {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(90deg, #e11d48, #9333ea);
  box-shadow: 0 4px 14px rgba(225, 29, 72, 0.45);
  animation: gkHissWaveOut 0.9s ease-out forwards;
}
@keyframes gkSpinoBurst {
  0% { transform: scale(0.45) translateY(16px); opacity: 0; }
  100% { transform: scale(1) translateY(0); opacity: 1; }
}
@keyframes gkHissWaveOut {
  0% { transform: translate(0, 0) scale(0.75); opacity: 1; }
  100% { transform: translate(var(--wx, 38px), var(--wy, -44px)) scale(1.25); opacity: 0; }
}
/* 2. 首页沉睡水晶哈基米 · 液态光学水面涟漪 + 晶中梦呓 */
#gemineko-home-emblem.gk-egg-crystal-nudge .gk-he-stage {
  animation: gkCrystalNudge 0.44s cubic-bezier(.22, 1.28, .36, 1) !important;
}
#gemineko-home-emblem.gk-egg-crystal-shake .gk-he-stage {
  animation: gkCrystalRattleShake 0.68s cubic-bezier(.36,.07,.19,.97) !important;
  filter: drop-shadow(0 0 22px rgba(96, 165, 250, 0.85)) brightness(1.12);
}
@keyframes gkCrystalNudge {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  22% { transform: translate3d(0, 3px, 0) scale(0.945); }
  58% { transform: translate3d(0, -2px, 0) scale(1.032); }
  100% { transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes gkCrystalRattleShake {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
  12% { transform: translate3d(-6px, -2px, 0) rotate(-6deg) scale(1.06); }
  25% { transform: translate3d(7px, 2px, 0) rotate(6deg) scale(1.08); }
  38% { transform: translate3d(-7px, 1px, 0) rotate(-5deg) scale(1.07); }
  52% { transform: translate3d(6px, -2px, 0) rotate(5deg) scale(1.06); }
  66% { transform: translate3d(-4px, 1px, 0) rotate(-3deg) scale(1.04); }
  82% { transform: translate3d(3px, 0, 0) rotate(2deg) scale(1.02); }
}
/* 全屏液态光学水面波纹（先快后慢物理阻尼 + 波列节律：入水微澜 → 主波峰 → 紧随次波 → 缓拍余波） */
.gk-liquid-ripple-wave {
  position: fixed;
  left: 0;
  top: 0;
  width: var(--lr-size, 240px);
  height: var(--lr-size, 240px);
  margin-left: calc(var(--lr-size, 240px) * -0.5);
  margin-top: calc(var(--lr-size, 240px) * -0.5);
  border-radius: 50%;
  pointer-events: none;
  z-index: var(--gk-z-drawer, ${OVERLAY_Z_TOKENS.drawer});
  will-change: transform, opacity;
  mix-blend-mode: normal;
  /* 浅色模式默认：波谷微压 + 棱镜亮峰 + 外缘柔晕，模拟真实清透水面折射 */
  border: var(--lr-bw, 1.8px) solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 48%, color-mix(in srgb, var(--gk-role-accent3, #F472B6) 40%, transparent));
  background: radial-gradient(
    circle,
    transparent 64%,
    color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, transparent) 74%,
    color-mix(in srgb, var(--gk-role-accent3, #F472B6) 13%, transparent) 84%,
    color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent) 93.5%,
    rgba(255, 255, 255, 0.34) 97%,
    transparent 100%
  );
  box-shadow:
    0 0 18px 4px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent),
    inset 0 0 16px 3px color-mix(in srgb, var(--gk-role-accent3, #F472B6) 20%, transparent);
  backdrop-filter: blur(0.9px) saturate(1.14);
  -webkit-backdrop-filter: blur(0.9px) saturate(1.14);
  opacity: 0;
  transform: translate3d(var(--lr-x, 50vw), var(--lr-y, 36vh), 0) scale(var(--lr-s0, 0.42));
  /* 拆离位移曲线与透明度曲线：位移走强指数阻尼（先快冲出、中段明显减速、远端悠缓停驻），透明度走自然渐隐 */
  animation:
    gkLiquidRippleMotion var(--lr-dur, 2.35s) var(--lr-ease, cubic-bezier(0.07, 0.78, 0.14, 1)) var(--lr-delay, 0s) forwards,
    gkLiquidRippleFade var(--lr-dur, 2.35s) linear var(--lr-delay, 0s) forwards;
}
html[data-gk-scheme="dark"] .gk-liquid-ripple-wave {
  /* 深色模式：深空液态星核光学水波纹（screen 通透色散 + 纤细液面高光刃） */
  mix-blend-mode: screen;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 46%, color-mix(in srgb, var(--gk-role-accent3, #F43F8E) 44%, transparent));
  background: radial-gradient(
    circle,
    transparent 62%,
    color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 9%, transparent) 73%,
    color-mix(in srgb, var(--gk-role-accent3, #F43F8E) 17%, transparent) 84%,
    color-mix(in srgb, var(--gk-role-primary, #38BDF8) 26%, transparent) 93.5%,
    rgba(224, 242, 254, 0.36) 97%,
    transparent 100%
  );
  box-shadow:
    0 0 24px 6px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 30%, transparent),
    inset 0 0 20px 4px color-mix(in srgb, var(--gk-role-accent3, #F43F8E) 26%, transparent);
}
.gk-liquid-ripple-wave.is-impact {
  /* 指尖点水瞬间的高频毛细初波：紧致锐利、快出快收 */
  filter: blur(0.4px);
  box-shadow:
    0 0 14px 2px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, transparent),
    inset 0 0 10px 2px rgba(255, 255, 255, 0.28);
}
.gk-liquid-ripple-wave.is-secondary {
  filter: blur(2.6px);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.gk-liquid-ripple-wave.is-trailing {
  filter: blur(5.4px);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
@keyframes gkLiquidRippleMotion {
  0% {
    transform: translate3d(var(--lr-x, 50vw), var(--lr-y, 36vh), 0) scale(var(--lr-s0, 0.42));
  }
  100% {
    transform: translate3d(var(--lr-x, 50vw), var(--lr-y, 36vh), 0) scale(var(--lr-s1, 5.1));
  }
}
@keyframes gkLiquidRippleFade {
  0% {
    opacity: 0;
  }
  7% {
    opacity: var(--lr-op, 0.62);
  }
  26% {
    opacity: calc(var(--lr-op, 0.62) * 0.78);
  }
  58% {
    opacity: calc(var(--lr-op, 0.62) * 0.36);
  }
  84% {
    opacity: calc(var(--lr-op, 0.62) * 0.11);
  }
  100% {
    opacity: 0;
  }
}
html[data-gk-motion="off"] .gk-liquid-ripple-wave {
  display: none !important;
}
.gk-egg-crystal-bubble {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  box-sizing: border-box;
  width: max-content;
  min-width: 196px;
  max-width: min(300px, calc(100vw - 24px));
  padding: 10px 14px 11px;
  border-radius: 16px;
  border: 1.5px solid rgba(167, 139, 250, 0.72);
  background: linear-gradient(145deg, rgba(19, 24, 52, 0.94), rgba(49, 28, 78, 0.92));
  color: #f5f3ff;
  opacity: 1;
  word-break: break-word;
  overflow-wrap: anywhere;
  box-shadow: 0 16px 38px rgba(59, 130, 246, 0.42), 0 0 24px rgba(167, 139, 250, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(14px);
  animation: gkCrystalBubbleIn 0.36s cubic-bezier(.22,1.3,.36,1) forwards;
}
.gk-egg-crystal-bubble::after {
  content: '';
  position: absolute;
  left: var(--gk-tail-x, 50%);
  bottom: -7px;
  width: 12px;
  height: 12px;
  background: rgba(39, 27, 68, 0.94);
  border-right: 1.5px solid rgba(167, 139, 250, 0.72);
  border-bottom: 1.5px solid rgba(167, 139, 250, 0.72);
  transform: translateX(-50%) rotate(45deg);
}
.gk-egg-crystal-bubble.is-below::after {
  bottom: auto;
  top: -7px;
  border-right: none;
  border-bottom: none;
  border-left: 1.5px solid rgba(167, 139, 250, 0.72);
  border-top: 1.5px solid rgba(167, 139, 250, 0.72);
}
.gk-egg-crystal-ch {
  font-size: calc(10px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #93c5fd;
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.gk-egg-crystal-line {
  font-size: calc(14px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #fdf4ff;
  text-shadow: 0 0 12px rgba(236, 72, 153, 0.45);
  line-height: 1.45;
}
.gk-egg-crystal-ch-char {
  display: inline-block;
  opacity: 0;
  transform: translateY(4px);
  animation: gkCrystalCharIn 0.28s ease forwards;
}
@keyframes gkCrystalBubbleIn {
  0% { opacity: 0; transform: translateY(10px) scale(0.88); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes gkCrystalCharIn {
  to { opacity: 1; transform: translateY(0); }
}
.gk-egg-crystal-spark {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  font-size: 13px;
  color: #bae6fd;
  text-shadow: 0 0 10px rgba(96, 165, 250, 0.9);
  animation: gkCrystalSparkFly var(--sdur, 1s) ease-out forwards;
}
@keyframes gkCrystalSparkFly {
  0% { opacity: 1; transform: translate(0, 0) scale(0.7); }
  100% { opacity: 0; transform: translate(var(--sx, 40px), var(--sy, -50px)) scale(1.25); }
}
.gk-egg-bean-banner {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  color: #ecfdf5;
  background: linear-gradient(90deg, #059669, #10b981, #84cc16);
  box-shadow: 0 8px 20px rgba(16, 185, 129, 0.4);
  white-space: nowrap;
}
.gk-egg-fortune-bean {
  display: flex;
  align-items: center;
  gap: 10px;
}
.gk-egg-fortune-bean img {
  width: 52px;
  height: 52px;
  object-fit: contain;
  flex-shrink: 0;
  filter: drop-shadow(0 4px 10px rgba(16, 185, 129, 0.45));
}
/* 3. 首页舞台曼波舞 */
#gemineko-home-stage .gk-home-actor.gk-egg-note-lit {
  box-shadow: 0 0 0 2px var(--gk-role-primary, #8b5cf6), 0 0 16px rgba(139, 92, 246, 0.45) !important;
  transform: translateY(-4px) scale(1.06);
}
#gemineko-home-stage.gk-egg-mambo-dance .gk-home-actor {
  animation: gkMamboWiggle 0.42s ease-in-out infinite alternate !important;
}
#gemineko-home-stage.gk-egg-mambo-dance .gk-home-actor:nth-child(even) {
  animation-direction: alternate-reverse !important;
}
@keyframes gkMamboWiggle {
  0% { transform: translate(-5px, 0) rotate(-6deg); }
  100% { transform: translate(5px, -6px) rotate(6deg); }
}
/* 4. 圆头耄耋：博古架降临 */
#gemineko-corner-watermark.gk-egg-maodie-active {
  opacity: 0.96 !important;
  transform: scale(1.12) translate(-14px, -16px);
  transition: transform 0.35s cubic-bezier(.34,1.5,.64,1), opacity 0.25s ease;
}
.gk-egg-maodie-card {
  position: fixed;
  right: 26px;
  bottom: 92px;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  animation: gkMaodieAscend 0.35s cubic-bezier(.34,1.4,.64,1);
}
.gk-egg-maodie-card img {
  width: 132px;
  height: 132px;
  object-fit: contain;
  filter: drop-shadow(0 0 22px rgba(245, 158, 11, 0.72));
}
.gk-egg-maodie-halo {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  color: #451a03;
  background: linear-gradient(90deg, #fde047, #f59e0b, #fbbf24);
  box-shadow: 0 8px 24px rgba(245, 158, 11, 0.45);
}
@keyframes gkMaodieAscend {
  0% { opacity: 0; transform: translateY(28px) scale(0.65); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
/* 5. 液体猫：左侧对话轮次导航栏 */
[data-testid="conversation-navigator"] ol.gk-egg-liquid-stretch,
.gk-egg-liquid-stretch {
  animation: gkLiquidCat 1.05s cubic-bezier(.28,1.5,.42,1) !important;
}
@keyframes gkLiquidCat {
  0% { transform: scale(1, 1); }
  22% { transform: scale(0.66, 1.95); }
  46% { transform: scale(1.28, 0.72); }
  70% { transform: scale(0.86, 1.24); }
  100% { transform: scale(1, 1); }
}
.gk-egg-paw-step {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  font-size: 16px;
  filter: drop-shadow(0 0 8px var(--gk-role-primary, #8b5cf6));
  animation: gkPawStepFade 1.5s ease-out forwards;
}
@keyframes gkPawStepFade {
  0% { opacity: 0.95; transform: scale(0.75) translateX(0); }
  100% { opacity: 0; transform: scale(1.1) translateX(-18px); }
}
/* 6. 提问舞台抓阄 */
.gk-ask-ponder-img, .gk-ask-thought-bubble { cursor: pointer; }
.gk-egg-lottery-pick {
  outline: 2.5px solid #f59e0b !important;
  box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.25), 0 10px 26px -8px rgba(245, 158, 11, 0.45) !important;
  transition: box-shadow 0.2s ease;
}
/* 7. 长代码块踩奶质检印章 */
.gk-code-sticky-bar > span { cursor: pointer; }
.gk-egg-code-stamp {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  margin-right: 8px;
  padding: 1px 8px;
  border-radius: 6px;
  border: 1.5px solid #ef4444;
  color: #ef4444;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  transform: rotate(-3.5deg);
  background: rgba(239, 68, 68, 0.08);
  animation: gkStampSlam 0.3s cubic-bezier(.22,1.6,.4,1);
}
@keyframes gkStampSlam {
  0% { opacity: 0; transform: scale(2.1) rotate(-14deg); }
  100% { opacity: 1; transform: scale(1) rotate(-3.5deg); }
}
/* 8. 快切浮层私人电音霓虹秀 */
#gemineko-dock-minibar.gk-egg-rave-mode {
  border: 2px solid transparent !important;
  background-image: linear-gradient(var(--gk-popover-bg, rgba(16,18,34,0.95)), var(--gk-popover-bg, rgba(16,18,34,0.95))),
    linear-gradient(90deg, #3b82f6, #ec4899, #fbbf24, #10b981, #3b82f6) !important;
  background-origin: border-box !important;
  background-clip: padding-box, border-box !important;
  animation: gkRavePulse 0.45s ease-in-out infinite alternate !important;
}
@keyframes gkRavePulse {
  0% { box-shadow: 0 0 22px rgba(236, 72, 153, 0.45); }
  100% { box-shadow: 0 0 34px rgba(59, 130, 246, 0.65); }
}
.gk-egg-eq-bars {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  height: 20px;
  margin-top: 4px;
}
.gk-egg-eq-bars i {
  display: block;
  width: 6px;
  height: 19px;
  transform-origin: bottom center;
  border-radius: 3px;
  background: linear-gradient(180deg, #22d3ee, #ec4899);
  animation: gkEqDance 0.42s ease-in-out infinite alternate;
}
@keyframes gkEqDance {
  0% { transform: scaleY(0.22); opacity: 0.6; }
  100% { transform: scaleY(1); opacity: 1; }
}
/* 9. 叮咚鸡运势签筒浮层 */
.gk-egg-fortune-card {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  max-width: min(320px, calc(100vw - 24px));
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--gk-popover-bg, rgba(18, 20, 38, 0.94));
  color: var(--foreground, #f8fafc);
  border: 1.5px solid color-mix(in srgb, #f59e0b 65%, transparent);
  box-shadow: 0 18px 42px -10px rgba(245, 158, 11, 0.42), var(--glass-shadow);
  backdrop-filter: blur(16px);
  cursor: pointer;
  animation: gkFortuneShake 0.48s ease;
}
@keyframes gkFortuneShake {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
  20% { transform: translate3d(0, 0, 0) rotate(-5deg) scale(1.03); }
  45% { transform: translate3d(0, 0, 0) rotate(5deg) scale(1.04); }
  70% { transform: translate3d(0, 0, 0) rotate(-3deg) scale(1.02); }
}
/* 10. 胖宝宝充气膨胀 */
.gk-inline-meme-card {
  cursor: pointer;
  position: relative;
}
.gk-egg-chubby-badge {
  position: fixed;
  z-index: var(--gk-z-popover, ${OVERLAY_Z_TOKENS.popover});
  pointer-events: none;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(90deg, #f472b6, #fb7185);
  box-shadow: 0 4px 12px rgba(244, 114, 182, 0.45);
  animation: gkBubblePop 0.25s ease;
}
/* 终极全收集大阅兵 */
.gk-egg-supreme-stage {
  position: fixed;
  inset: 0;
  z-index: var(--gk-z-stage, ${OVERLAY_Z_TOKENS.stage});
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.20), rgba(139, 92, 246, 0.14), transparent 72%);
  animation: gkSupremeFade 4.8s ease forwards;
}
.gk-egg-supreme-trio {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 22px;
}
.gk-egg-supreme-trio img {
  width: 132px;
  height: 132px;
  object-fit: contain;
  filter: drop-shadow(0 10px 28px rgba(245, 158, 11, 0.65));
}
.gk-egg-supreme-trio img.is-king {
  width: 168px;
  height: 168px;
  transform: translateY(-10px);
}
@keyframes gkSupremeFade {
  0% { opacity: 0; }
  10% { opacity: 1; }
  88% { opacity: 1; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  #\${TOAST_ID},
  #\${ctx.dockId}.gk-egg-spino-active .gk-dock-cat,
  #\${ctx.dockId}.gk-egg-spino-active .gk-dock-badge,
  .gk-egg-spino-wave,
  #gemineko-home-emblem.gk-egg-crystal-nudge .gk-he-stage,
  #gemineko-home-emblem.gk-egg-crystal-shake .gk-he-stage,
  .gk-egg-crystal-bubble,
  .gk-egg-crystal-spark,
  #gemineko-home-stage.gk-egg-mambo-dance .gk-home-actor,
  #gemineko-corner-watermark.gk-egg-maodie-active,
  .gk-egg-maodie-card,
  .gk-egg-liquid-stretch,
  .gk-egg-paw-step,
  .gk-egg-code-stamp,
  #gemineko-dock-minibar.gk-egg-rave-mode,
  .gk-egg-eq-bars i,
  .gk-egg-fortune-card,
  .gk-egg-chubby-badge,
  .gk-egg-supreme-stage {
    animation: none !important;
    transition: none !important;
  }
  .gk-liquid-ripple-wave {
    display: none !important;
    animation: none !important;
  }
  .gk-egg-crystal-ch-char {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}
      \`;
      if (!st.isConnected) document.head.appendChild(st);
    }

    function playEggSfx(kind, step = 0) {
      if (!isSoundOn() || document.hidden || !audioHelpers.isTrackEnabled('sfx')) return;
      const sfxKey = 'egg-sfx:' + String(kind || 'default');
      const poolHandle = { kind: 'sfx', key: sfxKey };
      if (!audioHelpers.pool.acquire(sfxKey, poolHandle)) return;
      activeSfxPoolHandles.add(poolHandle);
      const releasePool = () => {
        if (activeSfxPoolHandles.delete(poolHandle)) {
          audioHelpers.pool.release(poolHandle);
        }
      };
      try {
        const ac = audioHelpers.getAudioContext();
        const outNode = audioHelpers.getSfxOutputNode();
        if (!ac || !outNode) {
          releasePool();
          return;
        }
        if (ac.state === 'suspended') ac.resume().catch(() => {});
        const now = ac.currentTime;
        // 短 UI / 彩蛋合成音效注入 ±8% 随机微变调（人声台词绝不调用此变调）
        const pitchRate = audioHelpers.computeSfxPlaybackRate(1);
        let maxEndSec = 0.2;

        const playTone = (freq, endFreq, dur, type = 'sine', gainPeak = 0.08, delay = 0) => {
          const t0 = now + delay;
          const fStart = Math.max(20, freq * pitchRate);
          const fEnd = Math.max(20, endFreq * pitchRate);
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(fStart, t0);
          if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          osc.connect(gain);
          gain.connect(outNode);
          osc.start(t0);
          osc.stop(t0 + dur + 0.02);
          maxEndSec = Math.max(maxEndSec, delay + dur + 0.04);
        };

        if (kind === 'hiss') {
          const dur = 0.38;
          const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.7;
          const src = ac.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = pitchRate;
          const bp = ac.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1900 * pitchRate, now);
          bp.frequency.exponentialRampToValueAtTime(3800 * pitchRate, now + dur);
          bp.Q.value = 2.4;
          const g = ac.createGain();
          g.gain.setValueAtTime(0.001, now);
          g.gain.exponentialRampToValueAtTime(0.14, now + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          src.connect(bp); bp.connect(g); g.connect(outNode);
          src.start(now);
          maxEndSec = Math.max(maxEndSec, dur + 0.04);
          playTone(210, 120, 0.22, 'sawtooth', 0.05, 0.02);
        } else if (kind === 'crystal-tap') {
          // 物理水滴入水咚声 + 晶石清澈泛音（随连击轻升音阶）
          const dropBase = 560 + Math.min(9, step) * 42;
          playTone(dropBase, dropBase * 1.92, 0.085, 'sine', 0.068, 0);
          playTone(dropBase * 2.1, dropBase * 2.35, 0.16, 'triangle', 0.026, 0.018);
        } else if (kind === 'crystal-rattle') {
          [2140, 2290, 2080].forEach((f, i) => {
            playTone(f, f * 0.96, 0.16, 'sine', 0.075, i * 0.12);
            playTone(f * 1.62, f * 1.58, 0.14, 'triangle', 0.045, i * 0.12 + 0.02);
          });
        } else if (kind === 'crystal-whisper') {
          [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
            playTone(f, f * 1.01, 0.36, 'sine', 0.055, i * 0.14);
          });
        } else if (kind === 'mambo-note') {
          const notes = [523.25, 587.33, 659.25, 783.99, 880];
          const f = notes[Math.abs(step) % notes.length];
          playTone(f, f * 1.03, 0.16, 'triangle', 0.08, 0);
        } else if (kind === 'mambo-choir') {
          [523.25, 659.25, 783.99, 880, 783.99, 1046.5, 880, 1046.5].forEach((f, i) => {
            playTone(f, f, 0.14, 'square', 0.045, i * 0.12);
          });
        } else if (kind === 'maodie') {
          playTone(130, 72, 0.55, 'sawtooth', 0.1, 0);
          playTone(260, 140, 0.42, 'triangle', 0.08, 0.04);
        } else if (kind === 'boing') {
          playTone(220, 620, 0.16, 'sine', 0.08, 0);
          playTone(620, 260, 0.22, 'sine', 0.07, 0.14);
        } else if (kind === 'lottery-tick') {
          playTone(920, 760, 0.04, 'square', 0.035, 0);
        } else if (kind === 'lottery-win') {
          playTone(784, 784, 0.12, 'triangle', 0.08, 0);
          playTone(1046.5, 1174.6, 0.26, 'triangle', 0.09, 0.11);
        } else if (kind === 'stamp') {
          playTone(340, 440, 0.07, 'sine', 0.06, 0);
          playTone(380, 480, 0.07, 'sine', 0.06, 0.12);
          playTone(180, 82, 0.16, 'triangle', 0.11, 0.26);
        } else if (kind === 'rave') {
          [440, 554, 659, 880, 659, 880, 987, 1174].forEach((f, i) => {
            playTone(f, f * 0.98, 0.11, 'sawtooth', 0.04, i * 0.11);
          });
        } else if (kind === 'bamboo') {
          [0, 0.11, 0.22].forEach((d, idx) => playTone(620 + idx * 90, 420, 0.06, 'square', 0.05, d));
          playTone(880, 1046, 0.2, 'triangle', 0.07, 0.36);
        } else if (kind === 'inflate') {
          const baseF = 340 + Math.min(4, step) * 95;
          playTone(baseF, baseF * 1.28, 0.13, 'sine', 0.08, 0);
        } else if (kind === 'pop') {
          playTone(980, 240, 0.1, 'sine', 0.12, 0);
          playTone(1320, 1760, 0.16, 'triangle', 0.07, 0.06);
        } else if (kind === 'unlock') {
          playTone(659.25, 783.99, 0.11, 'triangle', 0.06, 0);
          playTone(987.77, 1318.5, 0.2, 'sine', 0.065, 0.08);
        } else if (kind === 'supreme') {
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
            playTone(f, f * 1.01, 0.45, 'triangle', 0.07, i * 0.09);
          });
        }
        setManagedTimeout(releasePool, Math.ceil(maxEndSec * 1000) + 40);
      } catch {
        releasePool();
        /* 忽略 autoplay 限制 */
      }
    }

    function stopAllEggAudios() {
      for (const oldAudio of Array.from(activeAudios)) {
        try { oldAudio.pause(); oldAudio.currentTime = 0; } catch {}
        const cleanupFn = activeAudioCleanups.get(oldAudio);
        if (typeof cleanupFn === 'function') {
          try { cleanupFn(); } catch {}
        } else {
          activeAudios.delete(oldAudio);
        }
      }
    }

    /** 优先播放 Sidecar 克隆配音/物理音效 MP3，受限或离线时无缝回退至 WebAudio 合成音效 */
    function playEggAudio(fileName, opts = {}) {
      if (!isSoundOn() || document.hidden) return;
      const isSfxTrack = Boolean(opts?.isSfx);
      const trackName = isSfxTrack ? 'sfx' : 'voice';
      if (!audioHelpers.isTrackEnabled(trackName)) return;
      const fallbackSfx = opts?.fallbackSfx || null;
      const fallbackStep = opts?.fallbackStep || 0;
      if (!fileName || !ctx.server) {
        if (fallbackSfx) playEggSfx(fallbackSfx, fallbackStep);
        return;
      }
      const audioKey = (isSfxTrack ? 'egg-sfx-file:' : 'egg-voice:') + String(fileName);
      if (!audioHelpers.pool.canPlay(audioKey)) return;
      try {
        if (!isSfxTrack) {
          stopAllEggAudios();
        }
        const poolHandle = { kind: trackName, key: audioKey };
        if (!audioHelpers.pool.acquire(audioKey, poolHandle)) return;
        activeSfxPoolHandles.add(poolHandle);

        const baseVol = typeof opts.volume === 'number' ? Math.max(0.05, Math.min(1, opts.volume)) : 0.92;
        const audio = new Audio(\`\${ctx.server}/gemineko-audio/\${encodeURIComponent(fileName)}?v=1.0.3-sleep\`);
        // 短 SFX 接入 ±8% 随机微变调；人声/角色台词恒定原调 1.0
        audio.playbackRate = isSfxTrack ? audioHelpers.computeSfxPlaybackRate(1) : 1;
        audio.volume = baseVol;

        let untrackAudio = null;
        let duckToken = null;
        let cleaned = false;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          activeAudios.delete(audio);
          activeAudioCleanups.delete(audio);
          try {
            audio.removeEventListener('ended', cleanup);
            audio.removeEventListener('pause', cleanup);
            audio.removeEventListener('error', onAudioError);
          } catch {}
          if (typeof untrackAudio === 'function') {
            try { untrackAudio(); } catch {}
            untrackAudio = null;
          }
          if (duckToken) {
            try { audioHelpers.endVoiceDuck(duckToken); } catch {}
            duckToken = null;
          }
          if (activeSfxPoolHandles.delete(poolHandle)) {
            audioHelpers.pool.release(poolHandle);
          }
        };
        const onAudioError = () => {
          cleanup();
          if (fallbackSfx) playEggSfx(fallbackSfx, fallbackStep);
        };

        if (isSfxTrack) {
          untrackAudio = audioHelpers.registerSfxAudio(audio, baseVol);
        } else if (window.__geminekoVoice?.registerExternalAudio) {
          window.__geminekoVoice.registerExternalAudio(audio, cleanup);
        } else {
          untrackAudio = audioHelpers.registerVoiceAudio(audio);
          duckToken = audioHelpers.beginVoiceDuck('egg-voice-' + Date.now());
        }

        activeAudios.add(audio);
        activeAudioCleanups.set(audio, cleanup);

        audio.addEventListener('ended', cleanup, { once: true });
        audio.addEventListener('pause', cleanup, { once: true });
        audio.addEventListener('error', onAudioError, { once: true });
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            cleanup();
            if (fallbackSfx) playEggSfx(fallbackSfx, fallbackStep);
          });
        }
      } catch {
        if (fallbackSfx) playEggSfx(fallbackSfx, fallbackStep);
      }
    }

    /** 优先走 v0.9 当前活跃角色配音+字幕气泡；不可用时平滑回退原版单角色配音/物理音效 */
    function playRoleEggVoice(eggId, legacyFile, opts = {}) {
      const voiceApi = window.__geminekoVoice;
      if (voiceApi && typeof voiceApi.playEgg === 'function') {
        const res = voiceApi.playEgg(eggId);
        if (res) {
          if (opts.alsoSfx && isSoundOn()) playEggSfx(opts.alsoSfx, opts.fallbackStep || 0);
          return;
        }
      }
      if (legacyFile) {
        playEggAudio(legacyFile, opts);
      } else if (opts.fallbackSfx) {
        playEggSfx(opts.fallbackSfx, opts.fallbackStep || 0);
      }
    }

    function showUnlockToast(text) {
      ensureStyle();
      if (typeof activeToastCleanup === 'function') {
        try { activeToastCleanup(true); } catch {}
        activeToastCleanup = null;
      }
      const old = document.getElementById(TOAST_ID);
      if (old) old.remove();
      const toast = document.createElement('div');
      toast.id = TOAST_ID;
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.textContent = text;
      document.body?.appendChild(toast);

      let disposed = false;
      const toastTimer = overlayHelpers.createPausableTimer(() => {
        dismissToast(false);
      }, ${MOTION_TOKENS.toastDurationMs});

      const onMouseEnter = () => {
        if (!disposed) toastTimer.pause();
      };
      const onMouseLeave = () => {
        if (!disposed) toastTimer.resume();
      };

      function dismissToast(immediate = false) {
        if (disposed) return;
        disposed = true;
        toastTimer.cancel();
        try { toast.removeEventListener('mouseenter', onMouseEnter); } catch {}
        try { toast.removeEventListener('mouseleave', onMouseLeave); } catch {}
        if (activeToastCleanup === dismissToast) activeToastCleanup = null;
        if (!toast.isConnected) return;
        if (immediate || stopped) {
          toast.remove();
          return;
        }
        overlayHelpers.removeWithExitAnimation(toast, {
          duration: 200,
          easing: '${MOTION_TOKENS.easeOut}',
          keyframes: [
            { opacity: 1, transform: 'translateX(-50%) scale(1)' },
            { opacity: 0, transform: 'translateX(-50%) translateY(-8px) scale(0.95)' },
          ],
        });
      }

      toast.addEventListener('mouseenter', onMouseEnter);
      toast.addEventListener('mouseleave', onMouseLeave);
      activeToastCleanup = dismissToast;
      toastTimer.start();
    }

    function unlockEgg(eggId) {
      if (!isAllowed() || !CATALOG_MAP.has(eggId)) return;
      const meta = CATALOG_MAP.get(eggId);
      const localFirst = !unlockedSet.has(eggId);
      unlockedSet.add(eggId);
      if (localFirst && !meta.secret) {
        const publicUnlockedCount = Array.from(unlockedSet).filter((id) => PUBLIC_ID_SET.has(id)).length;
        showUnlockToast(\`🥚 发现新彩蛋（\${publicUnlockedCount}/\${PUBLIC_CATALOG.length}）：\${meta.title}\`);
      }
      fetch(\`\${ctx.server}/api/theme/egg/unlock\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify({ id: eggId }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d || !d.ok) return;
          if (Array.isArray(d.unlocked)) unlockedSet = new Set(d.unlocked);
          if (d.completedAll && d.newlyUnlocked) {
            setManagedTimeout(() => triggerSupremeParade('host'), 900);
          }
        })
        .catch(() => {});
    }

    function spawnFloatingMsg(x, y, text, role = 'neon', el = null) {
      ctx.showSpeechBubble?.(text, 2800, { el, x, y, role });
    }

    function restoreDockSpinosaurus() {
      const dock = document.getElementById(ctx.dockId);
      if (!dock) return;
      dock.classList.remove('gk-egg-spino-active');
      const badge = dock.querySelector('.gk-dock-badge');
      const cat = dock.querySelector('.gk-dock-cat');
      if (badge) badge.style.transform = '';
      if (cat) cat.style.transform = '';
      const img = dock.querySelector('img.gk-dock-sprite');
      const phase = dock.querySelector('.gk-phase');
      const action = dock.querySelector('.gk-action');
      if (img && img.dataset.gkOrigSrc) {
        img.setAttribute('data-src', img.dataset.gkOrigDataSrc || img.dataset.gkOrigSrc);
        img.src = img.dataset.gkOrigSrc;
        delete img.dataset.gkOrigSrc;
        delete img.dataset.gkOrigDataSrc;
      }
      if (phase && phase.dataset.gkSavedTxt !== undefined) {
        phase.textContent = phase.dataset.gkSavedTxt;
        delete phase.dataset.gkSavedTxt;
      }
      if (action && action.dataset.gkSavedTxt !== undefined) {
        action.textContent = action.dataset.gkSavedTxt;
        delete action.dataset.gkSavedTxt;
      }
    }

    function restoreWatermarkMaodie() {
      const wm = document.getElementById('gemineko-corner-watermark');
      if (!wm) return;
      wm.classList.remove('gk-egg-maodie-active');
      const img = wm.querySelector('img.gk-wm-sprite');
      const tag = wm.querySelector('.gk-wm-tag');
      if (img && img.dataset.gkOrigWmSrc) {
        img.setAttribute('data-src', img.dataset.gkOrigWmDataSrc || img.dataset.gkOrigWmSrc);
        img.src = img.dataset.gkOrigWmSrc;
        delete img.dataset.gkOrigWmSrc;
        delete img.dataset.gkOrigWmDataSrc;
      }
      if (tag && tag.dataset.gkOrigWmTag !== undefined) {
        tag.textContent = tag.dataset.gkOrigWmTag;
        delete tag.dataset.gkOrigWmTag;
      }
    }

    // ========================================================
    // 10 个主窗口自研控件专属哈基米热梗彩蛋
    // ========================================================

    function runDockSpinosaurus(anchor) {
      window.__geminekoVoice?.stopHeadpat?.();
      ensureStyle();
      const dock = document.getElementById(ctx.dockId);
      const catEl = dock && !dock.classList.contains('is-hidden') ? (dock.querySelector('.gk-dock-cat') || dock) : null;
      const rawR = catEl ? catEl.getBoundingClientRect() : null;
      const r = rawR && rawR.width > 12 && rawR.height > 12 ? rawR : { left: 80, top: window.innerHeight - 130, width: 100 };
      const x = anchor?.x || r.left + r.width / 2;
      const y = anchor?.y || r.top;

      if (dock) {
        const img = dock.querySelector('img.gk-dock-sprite');
        const phase = dock.querySelector('.gk-phase');
        const action = dock.querySelector('.gk-action');
        if (img && !img.dataset.gkOrigSrc) {
          img.dataset.gkOrigSrc = img.src || '';
          img.dataset.gkOrigDataSrc = img.getAttribute('data-src') || '';
        }
        if (phase && phase.dataset.gkSavedTxt === undefined) phase.dataset.gkSavedTxt = phase.textContent || '';
        if (action && action.dataset.gkSavedTxt === undefined) action.dataset.gkSavedTxt = action.textContent || '';
        dock.classList.add('gk-egg-spino-active');
        if (img) {
          const spinoUrl = \`\${ctx.server}/gemineko-sprites/egg-spinosaurus-hiss.png?v=0.8.1\`;
          img.setAttribute('data-src', spinoUrl);
          img.src = spinoUrl;
        }
        if (phase) phase.textContent = '⚡ 脊背龙形态';
        if (action) action.textContent = '极怒哈气戒备';
        if (spinoTimer) clearTimeout(spinoTimer);
        spinoTimer = setManagedTimeout(() => {
          spinoTimer = null;
          restoreDockSpinosaurus();
        }, 3600);
      }

      document.querySelectorAll('.gk-egg-spino-wave').forEach((n) => n.remove());
      const waveDirs = [
        ['嘶哈——！！', -52, -48],
        ['脊背龙形态！', 44, -64],
        ['哈基米炸毛！！', 84, -30],
      ];
      waveDirs.forEach(([txt, wx, wy], idx) => {
        setManagedTimeout(() => {
          const w = document.createElement('div');
          w.className = 'gk-egg-spino-wave ' + OVERLAY_CLASS;
          w.textContent = txt;
          w.style.left = Math.round(x) + 'px';
          w.style.top = Math.round(y - 18) + 'px';
          w.style.setProperty('--wx', wx + 'px');
          w.style.setProperty('--wy', wy + 'px');
          document.body?.appendChild(w);
          setManagedTimeout(() => { if (w.isConnected) w.remove(); }, 950);
        }, idx * 140);
      });

      playRoleEggVoice('dock-spinosaurus', 'egg-spinosaurus-hiss.mp3', { volume: 0.92, fallbackSfx: 'hiss', alsoSfx: 'hiss' });
      unlockEgg('dock-spinosaurus');
    }

    function spawnCrystalSparks(cx, cy, count = 12) {
      if (document.hidden || document.documentElement?.getAttribute('data-gk-motion') === 'off') return;
      try {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
      } catch {}
      const existing = document.querySelectorAll('.gk-egg-crystal-spark');
      if (existing.length > 24) {
        for (let i = 0; i < existing.length - 18; i++) {
          try { existing[i].remove(); } catch {}
        }
      }
      const symbols = ['✦', '✧', '❄', '⋆'];
      const safeCount = Math.min(14, Math.max(1, Number(count) || 8));
      for (let i = 0; i < safeCount; i++) {
        const s = document.createElement('div');
        s.className = 'gk-egg-crystal-spark ' + OVERLAY_CLASS;
        s.textContent = symbols[i % symbols.length];
        const ang = (Math.PI * 2 * i) / safeCount + (Math.random() - 0.5) * 0.35;
        const dist = 48 + Math.random() * 88;
        s.style.left = Math.round(cx - 6) + 'px';
        s.style.top = Math.round(cy - 6) + 'px';
        s.style.setProperty('--sx', Math.round(Math.cos(ang) * dist) + 'px');
        s.style.setProperty('--sy', Math.round(Math.sin(ang) * dist) + 'px');
        s.style.setProperty('--sdur', (0.75 + Math.random() * 0.5).toFixed(2) + 's');
        document.body?.appendChild(s);
        setManagedTimeout(() => { if (s.isConnected) s.remove(); }, 1350);
      }
    }

    function spawnLiquidOpticalRipples(cx, cy, opts = {}) {
      if (document.hidden || document.documentElement?.getAttribute('data-gk-motion') === 'off') return;
      try {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
      } catch {}
      const isGrand = Boolean(opts?.grand);
      const baseSize = 240;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      // 以点击点到屏幕最远角落的真实距离为准，确保整段“爆发冲出 → 明显减速 → 悠缓停驻”都在可视屏内完整呈现
      const farthestR = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
      const maxSpan = Math.max(vw * 0.96, farthestR * (isGrand ? 2.12 : 1.88));
      const targetScale = Math.max(3.2, Number((maxSpan / baseSize).toFixed(2)));
      // 控制并发波纹上限防快速连点堆积 DOM
      const existing = document.querySelectorAll('.gk-liquid-ripple-wave');
      if (existing.length > 22) {
        for (let i = 0; i < existing.length - 18; i++) {
          try { existing[i].remove(); } catch {}
        }
      }
      // 星钻背后的浅薄羽化光晕同步受压蓄力再缓弹，宛如水面波源
      const haloEl = document.querySelector('#gemineko-home-emblem .gk-he-constellation');
      if (haloEl) {
        haloEl.classList.remove('gk-halo-ripple-pulse');
        void haloEl.offsetWidth;
        haloEl.classList.add('gk-halo-ripple-pulse');
        setManagedTimeout(() => { try { haloEl.classList.remove('gk-halo-ripple-pulse'); } catch {} }, 860);
      }
      // 非等距波列节律（前紧后疏、先快后慢、振幅与半径逐浪柔缓衰减）
      const waves = isGrand
        ? [
            { cls: 'is-impact', delay: 0, dur: 1.25, s0: 0.30, s1: Math.min(2.4, targetScale * 0.44), op: 0.78, bw: '1.4px', ease: 'cubic-bezier(0.05, 0.88, 0.14, 1)' },
            { cls: '', delay: 0.02, dur: 2.55, s0: 0.42, s1: targetScale, op: 0.70, bw: '1.9px', ease: 'cubic-bezier(0.06, 0.82, 0.14, 1)' },
            { cls: 'is-secondary', delay: 0.16, dur: 2.80, s0: 0.40, s1: targetScale * 0.88, op: 0.56, bw: '4.2px', ease: 'cubic-bezier(0.08, 0.78, 0.16, 1)' },
            { cls: 'is-trailing', delay: 0.38, dur: 3.05, s0: 0.38, s1: targetScale * 0.74, op: 0.44, bw: '7px', ease: 'cubic-bezier(0.10, 0.74, 0.18, 1)' },
            { cls: 'is-secondary', delay: 0.68, dur: 2.95, s0: 0.42, s1: targetScale * 0.62, op: 0.40, bw: '3.6px', ease: 'cubic-bezier(0.12, 0.72, 0.20, 1)' },
            { cls: 'is-trailing', delay: 1.08, dur: 3.15, s0: 0.40, s1: targetScale * 0.50, op: 0.28, bw: '6px', ease: 'cubic-bezier(0.14, 0.68, 0.22, 1)' },
          ]
        : [
            { cls: 'is-impact', delay: 0, dur: 1.15, s0: 0.32, s1: Math.min(2.15, targetScale * 0.40), op: 0.68, bw: '1.3px', ease: 'cubic-bezier(0.05, 0.88, 0.14, 1)' },
            { cls: '', delay: 0.03, dur: 2.35, s0: 0.44, s1: targetScale, op: 0.58, bw: '1.8px', ease: 'cubic-bezier(0.06, 0.82, 0.14, 1)' },
            { cls: 'is-secondary', delay: 0.19, dur: 2.65, s0: 0.42, s1: targetScale * 0.82, op: 0.44, bw: '4.2px', ease: 'cubic-bezier(0.09, 0.76, 0.16, 1)' },
            { cls: 'is-trailing', delay: 0.46, dur: 2.95, s0: 0.40, s1: targetScale * 0.62, op: 0.30, bw: '6.8px', ease: 'cubic-bezier(0.12, 0.70, 0.20, 1)' },
          ];
      waves.forEach((w) => {
        const el = document.createElement('div');
        el.className = 'gk-liquid-ripple-wave ' + (w.cls ? w.cls + ' ' : '') + OVERLAY_CLASS;
        el.style.setProperty('--lr-size', baseSize + 'px');
        el.style.setProperty('--lr-x', Math.round(cx) + 'px');
        el.style.setProperty('--lr-y', Math.round(cy) + 'px');
        el.style.setProperty('--lr-s0', String(w.s0));
        el.style.setProperty('--lr-s1', String(w.s1));
        el.style.setProperty('--lr-op', String(w.op));
        el.style.setProperty('--lr-bw', w.bw);
        el.style.setProperty('--lr-dur', w.dur + 's');
        el.style.setProperty('--lr-delay', w.delay + 's');
        if (w.ease) el.style.setProperty('--lr-ease', w.ease);
        document.body?.appendChild(el);
        setManagedTimeout(() => { if (el.isConnected) el.remove(); }, Math.round((w.dur + w.delay) * 1000 + 160));
      });
    }

    function resolveCrystalStageTarget(preferredEl = null) {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const emblem = (preferredEl && preferredEl.isConnected ? preferredEl : null) || document.getElementById('gemineko-home-emblem');
      if (!emblem || !emblem.isConnected || emblem.classList?.contains('is-hidden')) return null;
      const stageEl = emblem.querySelector?.('.gk-he-stage') || emblem;
      const rect = stageEl.getBoundingClientRect ? stageEl.getBoundingClientRect() : null;
      if (!rect || rect.width <= 16 || rect.height <= 16) return null;
      if (rect.right <= 2 || rect.left >= vw - 2 || rect.bottom <= 2 || rect.top >= vh - 2) return null;
      return { emblem, stageEl, rect };
    }

    function runEmblemCrystalRescue(anchor = {}) {
      ensureStyle();
      const ch = activeCrystalStory || {
        chapter: 1,
        title: '第 1 章 · 晶中梦呓',
        bubbleText: '主人，喵喵在睡觉呀',
        rattleAudio: 'crystal-rattle.mp3',
        voiceAudio: 'crystal-ch1-help.mp3',
        voiceAudios: ['crystal-ch1-help.mp3', 'crystal-ch1-sleep-pout.mp3'],
      };
      const initTarget = resolveCrystalStageTarget(anchor?.el || null);
      const emblem = initTarget?.emblem || ((anchor?.el && anchor.el.isConnected ? anchor.el : null) || document.getElementById('gemineko-home-emblem'));
      const er = initTarget?.rect || (emblem ? emblem.getBoundingClientRect() : null);
      const hasValidEr = Boolean(er && er.width > 16 && er.height > 16);
      const cx = Math.max(80, Math.min((window.innerWidth || 1280) - 80, Math.round(hasValidEr ? er.left + er.width / 2 : (anchor?.x || window.innerWidth / 2))));
      const coreCy = Math.round(hasValidEr ? er.top + er.height / 2 : (anchor?.y || window.innerHeight * 0.36));

      crystalRescuing = true;
      if (typeof activeCrystalBubbleCleanup === 'function') {
        try { activeCrystalBubbleCleanup(); } catch {}
        activeCrystalBubbleCleanup = null;
      }
      document.querySelectorAll('.gk-egg-crystal-bubble').forEach((n) => n.remove());

      // 第一拍：水晶轻颤（仅作用于彩蛋自身 .gk-he-stage，动画结束严格归零）+ 宏大液态光学共鸣水波纹
      if (emblem) {
        emblem.classList.remove('gk-egg-crystal-nudge', 'gk-egg-crystal-shake');
        void emblem.offsetWidth;
        emblem.classList.add('gk-egg-crystal-shake');
        setManagedTimeout(() => {
          emblem.classList.remove('gk-egg-crystal-shake');
          const stageEl = emblem.querySelector?.('.gk-he-stage');
          if (stageEl) stageEl.style.transform = '';
        }, 720);
      }
      spawnLiquidOpticalRipples(cx, coreCy, { grand: true });
      spawnCrystalSparks(cx, coreCy, 10);
      playEggAudio(ch.rattleAudio || 'crystal-rattle.mp3', { volume: 0.90, fallbackSfx: 'crystal-rattle', isSfx: true });

      // 第二拍（480ms 后）：实时重测星钻实体坐标，柔和气泡与逐字梦呓「主人，喵喵在睡觉呀」+ 双变体困倦语音随机播放
      setManagedTimeout(() => {
        if (stopped) return;
        const liveTarget = resolveCrystalStageTarget(emblem);
        const isReplayFallback = !emblem && Number.isFinite(anchor?.x) && Number.isFinite(anchor?.y);
        if (!liveTarget && !isReplayFallback) {
          // 480ms 内用户已切离首页，不再弹出孤儿气泡
          crystalRescuing = false;
          return;
        }

        const bubble = document.createElement('div');
        bubble.className = 'gk-egg-crystal-bubble ' + OVERLAY_CLASS;
        bubble.style.visibility = 'hidden';
        bubble.style.left = '0px';
        bubble.style.top = '0px';

        const header = document.createElement('div');
        header.className = 'gk-egg-crystal-ch';
        header.innerHTML = '<span>💎 晶中梦呓</span>';

        const lineEl = document.createElement('div');
        lineEl.className = 'gk-egg-crystal-line';
        const chars = Array.from(String(ch.bubbleText || '主人，喵喵在睡觉呀'));
        chars.forEach((c, idx) => {
          const sp = document.createElement('span');
          sp.className = 'gk-egg-crystal-ch-char';
          sp.textContent = c;
          sp.style.animationDelay = (idx * 210) + 'ms';
          lineEl.appendChild(sp);
        });

        bubble.appendChild(header);
        bubble.appendChild(lineEl);
        document.body?.appendChild(bubble);

        let bubbleDisposed = false;
        let syncRaf = 0;

        function positionCrystalBubble() {
          if (bubbleDisposed || !bubble.isConnected) return false;
          const vw = window.innerWidth || 1280;
          const vh = window.innerHeight || 800;
          const padX = 12;
          const topSafe = 44;
          const bottomSafe = 14;
          const gap = 12;

          const curTarget = resolveCrystalStageTarget(emblem);
          if (!curTarget && !isReplayFallback) {
            cleanupCrystalBubble();
            return false;
          }
          const tr = curTarget
            ? curTarget.rect
            : { left: (anchor?.x || vw / 2) - 40, right: (anchor?.x || vw / 2) + 40, top: (anchor?.y || vh * 0.36) - 40, bottom: (anchor?.y || vh * 0.36) + 40, width: 80, height: 80 };

          bubble.style.left = '0px';
          bubble.style.top = '0px';
          const r1 = bubble.getBoundingClientRect ? bubble.getBoundingClientRect() : null;
          let bw = Math.ceil((r1 && r1.width) || bubble.offsetWidth || 210);
          let bh = Math.ceil((r1 && r1.height) || bubble.offsetHeight || 62);
          bw = Math.min(Math.max(120, bw), Math.max(120, vw - padX * 2));

          const targetCx = Math.max(padX, Math.min(vw - padX, tr.left + tr.width / 2));
          let left = Math.max(padX, Math.min(Math.max(padX, vw - bw - padX), Math.round(targetCx - bw / 2)));
          bubble.style.left = left + 'px';

          const r2 = bubble.getBoundingClientRect ? bubble.getBoundingClientRect() : null;
          const finalW = Math.ceil((r2 && r2.width) || bubble.offsetWidth || bw);
          const finalH = Math.ceil((r2 && r2.height) || bubble.offsetHeight || bh);
          if (finalW !== bw || left + finalW > vw - padX) {
            left = Math.max(padX, Math.min(Math.max(padX, vw - finalW - padX), Math.round(targetCx - finalW / 2)));
            bubble.style.left = left + 'px';
          }

          let top = Math.round(tr.top - finalH - gap);
          let placeBelow = false;
          if (top < topSafe) {
            const belowTop = Math.round(tr.bottom + gap + 2);
            if (belowTop + finalH <= vh - bottomSafe || (vh - belowTop) >= (tr.top - topSafe)) {
              top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), belowTop));
              placeBelow = true;
            } else {
              top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), top));
            }
          } else if (top + finalH > vh - bottomSafe) {
            top = Math.max(topSafe, vh - finalH - bottomSafe);
          }

          bubble.classList.toggle('is-below', placeBelow);
          const tailX = Math.max(18, Math.min(Math.max(18, finalW - 18), Math.round(targetCx - left)));
          bubble.style.top = top + 'px';
          bubble.style.setProperty('--gk-tail-x', tailX + 'px');
          return true;
        }

        function onViewportMove() {
          if (bubbleDisposed || syncRaf) return;
          if (typeof requestAnimationFrame === 'function') {
            syncRaf = requestAnimationFrame(() => {
              syncRaf = 0;
              positionCrystalBubble();
            });
          } else {
            positionCrystalBubble();
          }
        }

        function cleanupCrystalBubble() {
          if (bubbleDisposed) return;
          bubbleDisposed = true;
          if (syncRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(syncRaf);
          try { window.removeEventListener('resize', onViewportMove); } catch {}
          try { window.removeEventListener('scroll', onViewportMove, true); } catch {}
          if (bubble.isConnected) bubble.remove();
          if (activeCrystalBubbleCleanup === cleanupCrystalBubble) activeCrystalBubbleCleanup = null;
        }

        activeCrystalBubbleCleanup = cleanupCrystalBubble;
        if (positionCrystalBubble()) {
          bubble.style.visibility = '';
          try { window.addEventListener('resize', onViewportMove, { passive: true }); } catch {}
          try { window.addEventListener('scroll', onViewportMove, { capture: true, passive: true }); } catch {}
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => { if (!bubbleDisposed) positionCrystalBubble(); });
          }
        }

        const sparkCx = liveTarget ? Math.round(liveTarget.rect.left + liveTarget.rect.width / 2) : cx;
        const sparkCy = liveTarget ? Math.round(liveTarget.rect.top + liveTarget.rect.height / 2) : coreCy;
        spawnCrystalSparks(sparkCx, sparkCy, 12);
        const voicePool = Array.isArray(ch.voiceAudios) && ch.voiceAudios.length > 0
          ? ch.voiceAudios.filter(Boolean)
          : [ch.voiceAudio || 'crystal-ch1-help.mp3'];
        const pickedVoice = voicePool[Math.floor(Math.random() * voicePool.length)] || 'crystal-ch1-help.mp3';
        playEggAudio(pickedVoice, { volume: 0.96, fallbackSfx: 'crystal-whisper' });
        unlockEgg('emblem-crystal-rescue');

        setManagedTimeout(() => {
          cleanupCrystalBubble();
          crystalRescuing = false;
        }, 6800);
      }, 480);
    }

    function onHomeEmblemTap(anchor = {}) {
      if (!isAllowed()) return false;
      ensureStyle();
      const ch = activeCrystalStory || { requiredClicks: 10 };
      const needed = Number(ch.requiredClicks) || 10;
      const now = Date.now();
      if (now - crystalLastTapAt > 1800) {
        crystalTapCount = 0;
      }
      crystalLastTapAt = now;

      const target = resolveCrystalStageTarget(anchor?.el || null);
      const emblem = target?.emblem || ((anchor?.el && anchor.el.isConnected ? anchor.el : null) || document.getElementById('gemineko-home-emblem'));
      const er = target?.rect || (emblem ? emblem.getBoundingClientRect() : null);
      const hasValidEr = Boolean(er && er.width > 16 && er.height > 16);
      const centerX = hasValidEr ? er.left + er.width / 2 : (anchor?.x || window.innerWidth / 2);
      const centerY = hasValidEr ? er.top + er.height / 2 : (anchor?.y || window.innerHeight * 0.36);

      // 即使在彩蛋播报冷却期内，轻戳星钻也始终回应全屏液态光学水面涟漪
      if (crystalRescuing) {
        spawnLiquidOpticalRipples(centerX, centerY, { grand: false });
        playEggSfx('crystal-tap', 2);
        return true;
      }

      crystalTapCount += 1;

      if (crystalTapCount < needed) {
        if (emblem) {
          emblem.classList.remove('gk-egg-crystal-nudge');
          void emblem.offsetWidth;
          emblem.classList.add('gk-egg-crystal-nudge');
          setManagedTimeout(() => emblem.classList.remove('gk-egg-crystal-nudge'), 460);
        }
        spawnLiquidOpticalRipples(centerX, centerY, { grand: false });
        spawnCrystalSparks(centerX, centerY, Math.min(8, 2 + Math.floor(crystalTapCount / 2)));
        playEggSfx('crystal-tap', crystalTapCount);
        return true;
      }

      crystalTapCount = 0;
      runEmblemCrystalRescue({ x: centerX, y: centerY, el: emblem });
      return true;
    }

    function runStageMamboChoir() {
      ensureStyle();
      const stage = document.getElementById('gemineko-home-stage');
      if (stage) {
        stage.classList.remove('gk-egg-mambo-dance');
        void stage.offsetWidth;
        stage.classList.add('gk-egg-mambo-dance');
        setManagedTimeout(() => stage.classList.remove('gk-egg-mambo-dance'), 3300);
      }
      const sr = stage ? stage.getBoundingClientRect() : null;
      const hasStage = Boolean(sr && sr.width > 12 && sr.height > 12);
      const sx = hasStage ? sr.left + sr.width / 2 : window.innerWidth / 2;
      const sy = hasStage ? sr.top : window.innerHeight * 0.55;
      spawnFloatingMsg(sx, sy, '🎵 曼波~ 哈基米曼波~ 阿西嘎！（全员合唱模式开启）', 'hydrogen', hasStage ? stage : null);
      ctx.spawnStardust?.(sx, sy, 22, 'confetti', 'hydrogen');
      playRoleEggVoice('stage-mambo-choir', 'egg-mambo-choir.mp3', { volume: 0.88, fallbackSfx: 'mambo-choir' });
      unlockEgg('stage-mambo-choir');
    }

    function onHomeStageActorClick(roleId, idx, clientX, clientY, btn) {
      if (!isAllowed()) return;
      ensureStyle();
      const syllables = ['哈♪', '基♪', '米♪', '曼♪', '波♪'];
      const note = syllables[Math.abs(idx) % syllables.length];
      playEggSfx('mambo-note', idx);
      if (btn) {
        btn.classList.add('gk-egg-note-lit');
        setManagedTimeout(() => btn.classList.remove('gk-egg-note-lit'), 700);
      }
      spawnFloatingMsg(clientX, clientY, \`\${note} \${String(roleId || 'neon').toUpperCase()} 入列曼波合唱团\`, roleId || 'neon', btn || null);
      const now = Date.now();
      mamboHits = mamboHits.filter((it) => now - it.ts <= 6000);
      mamboHits.push({ role: roleId, ts: now });
      const distinct = new Set(mamboHits.map((it) => it.role));
      if (distinct.size >= 3) {
        mamboHits = [];
        setManagedTimeout(() => runStageMamboChoir(), 220);
      }
    }

    function runWatermarkMaodie() {
      ensureStyle();
      const wm = document.getElementById('gemineko-corner-watermark');
      document.querySelectorAll('.gk-egg-maodie-card').forEach((n) => n.remove());

      if (wm && wm.isConnected) {
        const img = wm.querySelector('img.gk-wm-sprite');
        const tag = wm.querySelector('.gk-wm-tag');
        if (img && !img.dataset.gkOrigWmSrc) {
          img.dataset.gkOrigWmSrc = img.src || '';
          img.dataset.gkOrigWmDataSrc = img.getAttribute('data-src') || '';
        }
        if (tag && tag.dataset.gkOrigWmTag === undefined) {
          tag.dataset.gkOrigWmTag = tag.textContent || '';
        }
        wm.classList.add('gk-egg-maodie-active');
        if (img) {
          const bossUrl = \`\${ctx.server}/gemineko-sprites/egg-maodie-boss.png?v=0.8.1\`;
          img.setAttribute('data-src', bossUrl);
          img.src = bossUrl;
        }
        if (tag) tag.textContent = '👑 圆头耄耋 · 哈基米护主';
        if (maodieTimer) clearTimeout(maodieTimer);
        maodieTimer = setManagedTimeout(() => {
          maodieTimer = null;
          restoreWatermarkMaodie();
        }, 3400);
        const wr = wm.getBoundingClientRect();
        const hasWm = wr && wr.width > 12 && wr.height > 12;
        spawnFloatingMsg(hasWm ? wr.left + wr.width / 2 : null, hasWm ? wr.top : null, '阁下也是来挑战博古架的？哈气预警！😾', 'claude', hasWm ? wm : null);
      } else {
        const card = document.createElement('div');
        card.className = 'gk-egg-maodie-card ' + OVERLAY_CLASS;
        card.innerHTML = \`
          <img src="\${ctx.server}/gemineko-sprites/egg-maodie-boss.png?v=0.8.1" alt="圆头耄耋" />
          <div class="gk-egg-maodie-halo">👑 圆头耄耋 · 博古架护主降临</div>
        \`;
        document.body?.appendChild(card);
        setManagedTimeout(() => { if (card.isConnected) card.remove(); }, 3400);
        spawnFloatingMsg(window.innerWidth - 130, window.innerHeight - 235, '阁下也是来挑战博古架的？哈气预警！😾', 'claude', card);
      }
      playRoleEggVoice('watermark-maodie', 'egg-maodie-boss.mp3', { volume: 0.9, fallbackSfx: 'maodie' });
      unlockEgg('watermark-maodie');
    }

    function runOutlineLiquidCat() {
      ensureStyle();
      const navTarget = document.querySelector('[data-testid="conversation-navigator"] ol')
        || document.querySelector('[data-testid="conversation-navigator"]');
      const rawFr = navTarget && navTarget.isConnected ? navTarget.getBoundingClientRect() : null;
      const hasNav = Boolean(rawFr && rawFr.width > 4 && rawFr.height > 8);
      const fr = hasNav ? rawFr : { left: 48, right: 80, top: window.innerHeight * 0.48, width: 32, height: 64 };
      if (navTarget) {
        navTarget.classList.remove('gk-egg-liquid-stretch');
        void navTarget.offsetWidth;
        navTarget.classList.add('gk-egg-liquid-stretch');
        setManagedTimeout(() => navTarget.classList.remove('gk-egg-liquid-stretch'), 1100);
      }
      const baseLeft = hasNav ? (fr.right + 10) : (window.innerWidth - 70);
      const baseTop = fr.top + (fr.height || 0) * 0.5;
      for (let i = 0; i < 6; i++) {
        setManagedTimeout(() => {
          const paw = document.createElement('div');
          paw.className = 'gk-egg-paw-step ' + OVERLAY_CLASS;
          paw.textContent = '🐾';
          paw.style.left = Math.round(baseLeft + i * 8) + 'px';
          paw.style.top = Math.round(baseTop + (i - 2.5) * 24) + 'px';
          document.body?.appendChild(paw);
          setManagedTimeout(() => { if (paw.isConnected) paw.remove(); }, 1550);
        }, i * 70);
      }
      spawnFloatingMsg(hasNav ? fr.right + 16 : null, hasNav ? baseTop : null, '别拽啦！哈基米已经流成一滩液体猫了喵💧', 'neon', hasNav ? navTarget : null);
      playRoleEggVoice('outline-liquid-cat', 'egg-liquid-cat.mp3', { volume: 0.88, fallbackSfx: 'boing' });
      unlockEgg('outline-liquid-cat');
    }

    function runAskClawLottery() {
      ensureStyle();
      const stage = document.querySelector('[data-gk-ask-stage="1"]');
      const bubble = stage?.querySelector('.gk-ask-thought-bubble');
      const optEls = stage
        ? [...stage.querySelectorAll('label[data-testid="ask-question-option"], [data-testid="ask-question-writein"]')].map(
            (el) => el.closest('label') || el,
          )
        : [];

      if (stage && bubble && optEls.length > 0) {
        const letters = optEls.map((el, i) => {
          const b = el.querySelector('[data-testid="ask-question-shortcut-badge"], [data-testid="ask-question-writein-shortcut-badge"]');
          return (b?.textContent || '').trim() || 'ABCDEF'[i] || String(i + 1);
        });
        const finalIdx = Math.floor(Math.random() * letters.length);
        const totalSteps = 10 + (finalIdx % 3);
        let step = 0;
        const iv = setManagedInterval(() => {
          const curIdx = step < totalSteps ? (step % letters.length) : finalIdx;
          bubble.querySelectorAll('.gk-ask-opt-letter').forEach((n, i) => n.classList.toggle('is-lit', i === curIdx));
          optEls.forEach((n, i) => n.classList.toggle('gk-egg-lottery-pick', i === curIdx));
          playEggSfx('lottery-tick');
          step += 1;
          if (step > totalSteps) {
            clearManagedInterval(iv);
            const br = bubble.getBoundingClientRect();
            spawnFloatingMsg(br.left + br.width / 2, br.top, \`🐾 哈基米抓阄就选「\${letters[finalIdx]}」啦！（仅供参考不代点）\`, 'carbon', bubble);
            playRoleEggVoice('ask-claw-lottery', 'egg-claw-lottery.mp3', { volume: 0.88, fallbackSfx: 'lottery-win' });
            setManagedTimeout(() => optEls.forEach((n) => n.classList.remove('gk-egg-lottery-pick')), 3500);
          }
        }, 95);
        unlockEgg('ask-claw-lottery');
        return;
      }

      // 离线图鉴回放迷你抓阄卡片
      const demo = document.createElement('div');
      demo.className = 'gk-egg-fortune-card ' + OVERLAY_CLASS;
      demo.style.left = Math.round(window.innerWidth / 2 - 130) + 'px';
      demo.style.top = '110px';
      const opts = ['A', 'B', 'C', 'D'];
      const pick = opts[Math.floor(Math.random() * opts.length)];
      demo.innerHTML = '<div style="font-weight:800;margin-bottom:4px;">🐾 哈基米抓阄模拟盘</div><div class="gk-demo-spin" style="font-size:13px;">正在摇签…</div>';
      document.body?.appendChild(demo);
      let s = 0;
      const iv2 = setManagedInterval(() => {
        const spin = demo.querySelector('.gk-demo-spin');
        if (!spin) { clearManagedInterval(iv2); return; }
        if (s < 8) {
          spin.textContent = '轮盘滚动中：' + opts[s % opts.length] + ' ?';
          playEggSfx('lottery-tick');
          s += 1;
        } else {
          clearManagedInterval(iv2);
          spin.textContent = \`🐾 猫爪拍板锁定：「\${pick}」号选项（绝不代点提交）\`;
          playRoleEggVoice('ask-claw-lottery', 'egg-claw-lottery.mp3', { volume: 0.88, fallbackSfx: 'lottery-win' });
        }
      }, 95);
      demo.addEventListener('click', () => demo.remove());
      setManagedTimeout(() => { if (demo.isConnected) demo.remove(); }, 3400);
      unlockEgg('ask-claw-lottery');
    }

    function runCodeKneadStamp(anchorEl) {
      ensureStyle();
      const targetBar = anchorEl?.closest?.('.gk-code-sticky-bar') || document.querySelector('.gk-code-sticky-bar');
      const stampText = STAMP_TEXTS[Math.floor(Math.random() * STAMP_TEXTS.length)];

      if (targetBar) {
        const br = targetBar.getBoundingClientRect();
        const hasBar = br && br.width > 12 && br.height > 8;
        spawnFloatingMsg(hasBar ? br.left + 80 : null, hasBar ? br.top : null, '🐾 哈基米正在踩奶质检代码…', 'claude', hasBar ? targetBar : null);
        targetBar.querySelectorAll('.gk-egg-code-stamp').forEach((s) => s.remove());
        setManagedTimeout(() => {
          if (!targetBar.isConnected) return;
          const badge = document.createElement('span');
          badge.className = 'gk-egg-code-stamp';
          badge.textContent = stampText;
          const foldBtn = targetBar.querySelector('.gk-code-fold-btn');
          if (foldBtn) targetBar.insertBefore(badge, foldBtn);
          else targetBar.appendChild(badge);
        }, 550);
        playRoleEggVoice('code-knead-stamp', '', { fallbackSfx: 'stamp', alsoSfx: 'stamp' });
        unlockEgg('code-knead-stamp');
        return;
      }

      // 回放兜底浮层
      const demo = document.createElement('div');
      demo.className = 'gk-egg-fortune-card ' + OVERLAY_CLASS;
      demo.style.left = Math.round(window.innerWidth / 2 - 140) + 'px';
      demo.style.top = '120px';
      demo.innerHTML = \`<div style="font-weight:800;">🐾 代码踩奶质检台</div><div style="margin-top:6px;" class="gk-egg-code-stamp">\${stampText}</div>\`;
      document.body?.appendChild(demo);
      demo.addEventListener('click', () => demo.remove());
      setManagedTimeout(() => { if (demo.isConnected) demo.remove(); }, 3000);
      playRoleEggVoice('code-knead-stamp', '', { fallbackSfx: 'stamp', alsoSfx: 'stamp' });
      unlockEgg('code-knead-stamp');
    }

    function runMinibarCyberRave() {
      ensureStyle();
      let bar = document.getElementById('gemineko-dock-minibar');
      if (!bar || !bar.classList.contains('is-open')) {
        const anchorBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
        window.__GEMINEKO_THEME_API__?.toggleMiniBar?.(anchorBtn);
        bar = document.getElementById('gemineko-dock-minibar');
      }
      if (!bar) return;

      bar.classList.add('gk-egg-rave-mode');
      const titleSpan = bar.querySelector('[data-egg-rave-title="1"]');
      const origTitle = titleSpan?.textContent || '';
      if (titleSpan) titleSpan.textContent = '🎧 哈基米电音工坊 · 阿西嘎！';

      bar.querySelectorAll('.gk-egg-eq-bars').forEach((n) => n.remove());
      const eq = document.createElement('div');
      eq.className = 'gk-egg-eq-bars ' + OVERLAY_CLASS;
      for (let i = 0; i < 12; i++) {
        const b = document.createElement('i');
        b.style.animationDelay = (i * 0.05).toFixed(2) + 's';
        eq.appendChild(b);
      }
      bar.appendChild(eq);

      setManagedTimeout(() => {
        bar.classList.remove('gk-egg-rave-mode');
        if (titleSpan && origTitle) titleSpan.textContent = origTitle;
        if (eq.isConnected) eq.remove();
      }, 3600);

      playRoleEggVoice('minibar-cyber-rave', '', { fallbackSfx: 'rave', alsoSfx: 'rave' });
      unlockEgg('minibar-cyber-rave');
    }

    function runCtxDingdongBox(anchor) {
      ensureStyle();
      document.querySelectorAll('.gk-egg-fortune-card').forEach((n) => n.remove());
      const quote = FORTUNE_QUOTES[Math.floor(Math.random() * FORTUNE_QUOTES.length)];
      const card = document.createElement('div');
      card.className = 'gk-egg-fortune-card ' + OVERLAY_CLASS;
      card.innerHTML = \`
        <div class="gk-egg-fortune-bean">
          <img src="\${ctx.server}/gemineko-sprites/egg-greenbean-soy.png?v=0.8.2" alt="南北绿豆浆" />
          <div>
            <div style="font-weight:800;font-size:13px;color:#fbbf24;margin-bottom:4px;">🎋 叮咚鸡 · 哈基米运势盲盒</div>
            <div style="font-size:12px;line-height:1.55;">\${quote}</div>
            <div style="font-size:10px;opacity:0.68;margin-top:5px;">附赠：南北绿豆浆今日份特调 · 点击收起</div>
          </div>
        </div>
      \`;
      const x = Math.max(16, Math.min(window.innerWidth - 340, Math.round(anchor?.x || window.innerWidth * 0.45)));
      const y = Math.max(24, Math.min(window.innerHeight - 140, Math.round(anchor?.y || window.innerHeight * 0.45)));
      card.style.left = x + 'px';
      card.style.top = y + 'px';
      card.addEventListener('click', () => card.remove());
      document.body?.appendChild(card);
      setManagedTimeout(() => { if (card.isConnected) card.remove(); }, 5200);

      playRoleEggVoice('ctx-dingdong-box', '', { fallbackSfx: 'bamboo', alsoSfx: 'bamboo' });
      unlockEgg('ctx-dingdong-box');
    }

    function runChubbyPopOnTarget(targetEl, clientX, clientY) {
      ensureStyle();
      const el = targetEl && targetEl.isConnected ? targetEl : null;
      const rect = el ? el.getBoundingClientRect() : null;
      const cx = clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
      const cy = clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight * 0.5);

      if (!el) {
        // 图鉴回放：临时胖宝宝演示卡片自动 4 连膨胀爆小鱼干
        const demo = document.createElement('div');
        demo.className = 'gk-egg-fortune-card ' + OVERLAY_CLASS;
        demo.style.left = Math.round(window.innerWidth / 2 - 110) + 'px';
        demo.style.top = '120px';
        demo.style.textAlign = 'center';
        demo.innerHTML = '<div style="font-size:36px;" class="gk-chubby-emoji">🐱</div><div style="font-size:12px;font-weight:800;margin-top:4px;">胖宝宝充气蓄力中…</div>';
        document.body?.appendChild(demo);
        [1, 2, 3, 4].forEach((step, idx) => {
          setManagedTimeout(() => {
            if (!demo.isConnected) return;
            const em = demo.querySelector('.gk-chubby-emoji');
            if (step < 4) {
              if (em) em.style.transform = \`scale(\${1 + step * 0.2})\`;
              playEggSfx('inflate', step);
            } else {
              if (em) em.style.transform = 'scale(1)';
              playRoleEggVoice('meme-chubby-pop', 'egg-chubby-pop.mp3', { volume: 0.9, fallbackSfx: 'pop' });
              spawnFishExplosion(window.innerWidth / 2, 160);
              spawnFloatingMsg(window.innerWidth / 2, 120, '💥 啵！胖宝宝充气爆出一地小鱼干啦🐟', 'claude');
              setManagedTimeout(() => demo.remove(), 1100);
            }
          }, idx * 320);
        });
        unlockEgg('meme-chubby-pop');
        return;
      }

      const prev = inlineClickState.get(el) || { count: 0, ts: 0 };
      const now = Date.now();
      const count = now - prev.ts <= 3000 ? prev.count + 1 : 1;
      inlineClickState.set(el, { count, ts: now });

      if (count < 4) {
        const sc = (1 + count * 0.14).toFixed(2);
        el.style.transform = \`scale(\${sc})\`;
        activeChubbyEls.add(el);
        const prevResetTimer = chubbyResetTimers.get(el);
        if (prevResetTimer) {
          clearTimeout(prevResetTimer);
          timers.delete(prevResetTimer);
        }
        const resetId = setManagedTimeout(() => {
          chubbyResetTimers.delete(el);
          activeChubbyEls.delete(el);
          inlineClickState.set(el, { count: 0, ts: 0 });
          if (el.isConnected) el.style.transform = '';
        }, 3200);
        chubbyResetTimers.set(el, resetId);
        const b = document.createElement('div');
        b.className = 'gk-egg-chubby-badge ' + OVERLAY_CLASS;
        b.textContent = \`胖宝宝 +\${count}\`;
        b.style.left = Math.round(cx - 26) + 'px';
        b.style.top = Math.round(cy - 34) + 'px';
        document.body?.appendChild(b);
        setManagedTimeout(() => { if (b.isConnected) b.remove(); }, 900);
        playEggSfx('inflate', count);
      } else {
        const prevResetTimer = chubbyResetTimers.get(el);
        if (prevResetTimer) {
          clearTimeout(prevResetTimer);
          timers.delete(prevResetTimer);
          chubbyResetTimers.delete(el);
        }
        activeChubbyEls.delete(el);
        inlineClickState.set(el, { count: 0, ts: 0 });
        el.style.transform = '';
        spawnFishExplosion(cx, cy);
        spawnFloatingMsg(cx, cy, '💥 啵！胖宝宝充气爆出一地小鱼干啦🐟', 'claude');
        playRoleEggVoice('meme-chubby-pop', 'egg-chubby-pop.mp3', { volume: 0.9, fallbackSfx: 'pop' });
        unlockEgg('meme-chubby-pop');
      }
    }

    function spawnFishExplosion(cx, cy) {
      if (document.hidden) return;
      const existing = document.querySelectorAll('.gk-egg-paw-step');
      if (existing.length > 28) {
        for (let i = 0; i < existing.length - 20; i++) {
          try { existing[i].remove(); } catch {}
        }
      }
      for (let i = 0; i < 14; i++) {
        const f = document.createElement('div');
        f.className = 'gk-egg-paw-step ' + OVERLAY_CLASS;
        f.textContent = i % 2 === 0 ? '🐟' : '✨';
        const ang = (Math.PI * 2 * i) / 14;
        const r = 45 + Math.random() * 65;
        f.style.left = Math.round(cx + Math.cos(ang) * r) + 'px';
        f.style.top = Math.round(cy + Math.sin(ang) * r) + 'px';
        document.body?.appendChild(f);
        setManagedTimeout(() => { if (f.isConnected) f.remove(); }, 1400);
      }
    }

    function triggerSupremeParade(source = 'host') {
      if (!isAllowed() && source === 'auto') return;
      ensureStyle();
      document.querySelectorAll('.gk-egg-supreme-stage').forEach((n) => n.remove());
      const stage = document.createElement('div');
      stage.className = 'gk-egg-supreme-stage ' + OVERLAY_CLASS;
      stage.innerHTML = \`
        <div class="gk-egg-bean-banner" style="background:linear-gradient(90deg,#f59e0b,#ec4899,#8b5cf6);font-size:14px !important;padding:7px 18px;">
          👑 12/12 全彩蛋收集完成 · 至尊圆头耄耋星河大阅兵 👑
        </div>
        <div class="gk-egg-supreme-trio">
          <img src="\${ctx.server}/gemineko-sprites/egg-spinosaurus-hiss.png?v=0.8.1" alt="脊背龙" />
          <img class="is-king" src="\${ctx.server}/gemineko-sprites/egg-maodie-boss.png?v=0.8.1" alt="至尊圆头耄耋" />
          <img src="\${ctx.server}/gemineko-sprites/egg-greenbean-soy.png?v=0.8.1" alt="南北绿豆浆" />
        </div>
      \`;
      document.body?.appendChild(stage);
      setManagedTimeout(() => { if (stage.isConnected) stage.remove(); }, 4800);
      ctx.triggerHiveParadeBurst?.('neon', source === 'sidecar' ? 'sidecar' : 'auto');
      ctx.spawnStardust?.(window.innerWidth / 2, 0, 40, 'paw');
      playEggSfx('supreme');
    }

    function triggerById(eggId, anchor = {}) {
      if (!isAllowed()) return false;
      switch (eggId) {
        case 'dock-spinosaurus': runDockSpinosaurus(anchor); return true;
        case 'emblem-crystal-rescue': runEmblemCrystalRescue(anchor); return true;
        case 'stage-mambo-choir': runStageMamboChoir(); return true;
        case 'watermark-maodie': runWatermarkMaodie(); return true;
        case 'outline-liquid-cat': runOutlineLiquidCat(); return true;
        case 'ask-claw-lottery': runAskClawLottery(); return true;
        case 'code-knead-stamp': runCodeKneadStamp(anchor.el || null); return true;
        case 'minibar-cyber-rave': runMinibarCyberRave(); return true;
        case 'ctx-dingdong-box': runCtxDingdongBox(anchor); return true;
        case 'meme-chubby-pop': runChubbyPopOnTarget(anchor.el || null, anchor.x, anchor.y); return true;
        default: return false;
      }
    }

    // 统一主窗口双击/甩动委托监听
    function onDocDblClick(e) {
      if (!isAllowed()) return;
      const t = e.target;
      if (!t || !t.closest) return;

      // 1. 输入栏小猫双击 → 脊背龙形态
      if (t.closest('#' + ctx.dockId + ' .gk-dock-cat')) {
        e.stopPropagation();
        runDockSpinosaurus({ x: e.clientX, y: e.clientY, el: t });
        return;
      }
      // 3. 首页舞台标题双击 → 曼波大合唱
      if (t.closest('#gemineko-home-stage .gk-home-stage-sub')) {
        e.stopPropagation();
        runStageMamboChoir();
        return;
      }
      // 5. 左侧对话轮次导航栏双击 → 液体猫回弹
      if (t.closest('[data-testid="conversation-navigator"]')) {
        e.stopPropagation();
        runOutlineLiquidCat();
        return;
      }
      // 7. 代码块吸顶条左侧文字双击 → 踩奶质检盖章
      const stickyLabel = t.closest('.gk-code-sticky-bar > span');
      if (stickyLabel) {
        e.stopPropagation();
        runCodeKneadStamp(stickyLabel);
        return;
      }
      // 4. 右下角角色水印坐标命中双击（watermark 本身 pointer-events: none）
      if (t.closest('input, textarea, button, a, pre, code, .monaco-editor, #gemineko-cdp-composer-dock, #gemineko-dock-minibar')) return;
      const sel = String(window.getSelection?.()?.toString() || '').trim();
      if (sel) return;
      const wm = document.getElementById('gemineko-corner-watermark');
      if (wm) {
        const r = wm.getBoundingClientRect();
        if (r.width > 12 && e.clientX >= r.left - 16 && e.clientX <= r.right + 16 && e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16) {
          runWatermarkMaodie();
        }
      }
    }

    function onDocClick(e) {
      if (!isAllowed()) return;
      const t = e.target;
      if (!t || !t.closest) return;
      // 6. 提问选择舞台沉思猫或思考气泡点击 → 哈基米抓阄
      if (t.closest('.gk-ask-ponder-img, .gk-ask-thought-bubble')) {
        e.stopPropagation();
        runAskClawLottery();
        return;
      }
      // 8. 快切浮层标题 2 秒内 3 连点 → 电音霓虹秀
      if (t.closest('#gemineko-dock-minibar [data-egg-rave-title="1"]')) {
        const now = Date.now();
        minibarTitleHits = minibarTitleHits.filter((ts) => now - ts <= 2000);
        minibarTitleHits.push(now);
        if (minibarTitleHits.length >= 3) {
          minibarTitleHits = [];
          runMinibarCyberRave();
        }
        return;
      }
      // 10. 行内活跃小猫点击 → 胖宝宝充气膨胀
      const inlineWrap = t.closest('.gk-live-inline-wrap');
      if (inlineWrap) {
        runChubbyPopOnTarget(inlineWrap, e.clientX, e.clientY);
      }
    }

    function onInlineMemeClick(card, x, y) {
      if (!isAllowed()) return;
      runChubbyPopOnTarget(card, x, y);
    }

    function applyConfig(nextCfg) {
      cfg = nextCfg && typeof nextCfg === 'object' ? nextCfg : {};
      audioHelpers.syncConfig(cfg);
      if (Array.isArray(cfg.easterEggs?.unlocked)) {
        unlockedSet = new Set(cfg.easterEggs.unlocked);
      }
      if (!isSoundOn()) {
        stopAllEggAudios();
      }
    }

    function onEggVisibilityChange() {
      if (stopped) return;
      if (document.hidden) {
        stopAllEggAudios();
      }
    }

    function unmount() {
      stopped = true;
      crystalRescuing = false;
      if (typeof activeCrystalBubbleCleanup === 'function') {
        try { activeCrystalBubbleCleanup(); } catch {}
        activeCrystalBubbleCleanup = null;
      }
      if (typeof activeToastCleanup === 'function') {
        try { activeToastCleanup(true); } catch {}
        activeToastCleanup = null;
      }
      stopAllEggAudios();
      for (const h of Array.from(activeSfxPoolHandles)) {
        try { audioHelpers.pool.release(h); } catch {}
      }
      activeSfxPoolHandles.clear();
      for (const el of Array.from(activeChubbyEls)) {
        try { el.style.transform = ''; } catch {}
      }
      activeChubbyEls.clear();
      for (const id of timers) clearTimeout(id);
      timers.clear();
      for (const id of intervals) clearInterval(id);
      intervals.clear();
      document.removeEventListener('dblclick', onDocDblClick, true);
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('visibilitychange', onEggVisibilityChange);
      restoreDockSpinosaurus();
      restoreWatermarkMaodie();
      const emblemEl = document.getElementById('gemineko-home-emblem');
      if (emblemEl) {
        emblemEl.classList.remove('gk-egg-crystal-shake', 'gk-egg-crystal-nudge');
        const stageEl = emblemEl.querySelector?.('.gk-he-stage');
        if (stageEl) stageEl.style.transform = '';
      }
      document.getElementById('gemineko-home-stage')?.classList.remove('gk-egg-mambo-dance');
      document.querySelectorAll('.gk-egg-liquid-stretch').forEach((n) => n.classList.remove('gk-egg-liquid-stretch'));
      document.querySelectorAll('.' + OVERLAY_CLASS + ', #' + TOAST_ID + ', .gk-egg-code-stamp').forEach((n) => n.remove());
      document.getElementById(STYLE_ID)?.remove();
      document.getElementById('gemineko-dock-minibar')?.classList.remove('gk-egg-rave-mode');
      audioHelpers.releaseOwner('host-easter-eggs-runtime');
      window.__GEMINEKO_EGG_API__ = null;
    }

    document.addEventListener('dblclick', onDocDblClick, true);
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('visibilitychange', onEggVisibilityChange);

    const api = {
      applyConfig,
      triggerById,
      triggerSupremeParade,
      onHomeEmblemTap,
      onHomeStageActorClick,
      onInlineMemeClick,
      isAllowed,
      playSound: playEggSfx,
      unlockEgg,
      unmount,
    };
    window.__GEMINEKO_EGG_API__ = api;
    return api;
  }
  `;
}
