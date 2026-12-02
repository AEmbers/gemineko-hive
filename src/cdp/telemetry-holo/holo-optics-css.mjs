/**
 * @file Gemineko Hive 第 14 号槽位 `telemetry-deck` 离轴全息光学样式底座。
 * 包含：
 * 1. 输入框右上角星芒发射器 (#trigger) 与常驻锁定光环；
 * 2. 离轴体积光束投影层 (#beam-canvas，固定全视口且 pointer-events: none)；
 * 3. 高通透暗室光学滤光膜主视界 (#panel，暗/浅双明暗高对比度可读性 + >=11px 现代排版)；
 * 4. 3 套全息范式（holo-cone / holo-prism / holo-nebula）、锁相微缩浮标 (Pin) 与档案馆抽屉。
 */

/**
 * 构建第 14 号槽位全息光学注入样式表。
 * @param {{
 *   TRIGGER_ID: string,
 *   PANEL_ID: string,
 *   PIN_ID: string,
 *   ARCHIVE_DRAWER_ID: string,
 *   TOOLTIP_ID: string,
 *   BEAM_CANVAS_ID?: string,
 * }} ids
 * @returns {string}
 */
export function buildHoloOpticsCss(ids) {
  const {
    TRIGGER_ID,
    PANEL_ID,
    PIN_ID,
    ARCHIVE_DRAWER_ID,
    TOOLTIP_ID,
    BEAM_CANVAS_ID = 'gemineko-telemetry-beam-canvas',
  } = ids || {};

  return `
/* Gemineko Hive · Off-Axis Holographic Telemetry Deck (holo-cone / holo-prism / holo-nebula) */
[data-gk-td-native-hidden="1"] {
  display: none !important;
}
html[data-gk-td-corner-star="1"] .surface-composer-card {
  overflow: visible !important;
}
html[data-gk-td-corner-star="1"] .surface-composer-card::after {
  opacity: 0 !important;
}

@keyframes gkHoloSpinSlow {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes gkHoloSpinRev {
  0% { transform: rotate(360deg); }
  100% { transform: rotate(0deg); }
}
@keyframes gkHoloPhasePulse {
  0%, 100% { opacity: 0.72; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.07); }
}
@keyframes gkHoloStageEnter {
  from { opacity: 0; transform: translate3d(10px, 14px, 0) scale(0.94); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes gkHoloStageExit {
  from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  to { opacity: 0; transform: translate3d(10px, 12px, 0) scale(0.94); }
}
@keyframes gkHoloLaserSweep {
  0% { transform: translate3d(0, -100%, 0); opacity: 0; }
  18% { opacity: 0.92; }
  82% { opacity: 0.85; }
  100% { transform: translate3d(0, 260%, 0); opacity: 0; }
}
@keyframes gkHoloSyncRipple {
  0% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0.42); }
  70% { box-shadow: 0 0 0 7px rgba(56, 189, 248, 0); }
  100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0); }
}
@keyframes gkHoloGhostFloat {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -4px, 0); }
}
@keyframes gkHoloTipIn {
  from { opacity: 0; transform: scale(0.96); }
  to { opacity: 1; transform: scale(1); }
}

html[data-gk-hidden="1"] #${TRIGGER_ID} *,
html[data-gk-hidden="1"] #${PANEL_ID} *,
html[data-gk-hidden="1"] #${PIN_ID} * {
  animation-play-state: paused !important;
}

/* ---------- 1. 输入框右上角星芒发射器 (#${TRIGGER_ID}) ---------- */
#${TRIGGER_ID} {
  --holo-font-sans: 'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif;
  --holo-font-mono: 'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace;
  --holo-cyan: #38BDF8;
  --holo-cyan-soft: rgba(56, 189, 248, 0.42);
  --holo-violet: #A78BFA;
  --holo-magenta: #F472B6;
  --holo-amber: #F59E0B;
  --holo-rose: #FB7185;
  --holo-ink: #E2E8F0;
  --holo-ink-muted: rgba(203, 213, 225, 0.84);
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 24px;
  padding: 0 4px;
  margin: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  box-shadow: none;
  color: var(--holo-ink);
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  vertical-align: middle;
  overflow: visible;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-mount="corner-star"] {
  position: absolute;
  top: 5px;
  right: 8px;
  z-index: 8;
  height: 22px;
  padding: 0 3px;
}
/* 宽大隐形感应热区（覆盖输入框右上角附近约 102x56px，鼠标顺手一划即触达，不遮挡左侧输入区） */
#${TRIGGER_ID}[data-gk-td-mount="corner-star"]::before {
  content: "";
  position: absolute;
  top: -18px;
  right: -16px;
  bottom: -16px;
  left: -34px;
  border-radius: 14px;
  background: transparent;
  pointer-events: auto;
}
#${TRIGGER_ID}[data-gk-td-mount="fallback"] {
  margin: 0 4px;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] {
  --holo-cyan: #0284C7;
  --holo-cyan-soft: rgba(2, 132, 199, 0.34);
  --holo-violet: #6366F1;
  --holo-magenta: #C026D3;
  --holo-amber: #D97706;
  --holo-rose: #E11D48;
  --holo-ink: #0F172A;
  --holo-ink-muted: #334155;
}
#${TRIGGER_ID}:hover,
#${TRIGGER_ID}.is-open {
  transform: translateY(-0.5px);
}
#${TRIGGER_ID}:focus-visible {
  outline: 1.5px solid var(--holo-cyan);
  outline-offset: 2px;
}
#${TRIGGER_ID} .gk-td-trig-num {
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  letter-spacing: -0.02em;
  color: var(--holo-ink-muted);
  transition: color var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}:hover .gk-td-trig-num,
#${TRIGGER_ID}.is-open .gk-td-trig-num,
#${TRIGGER_ID}.is-pinned .gk-td-trig-num {
  color: var(--holo-ink);
}
#${TRIGGER_ID}.is-alert .gk-td-trig-num {
  color: var(--holo-rose);
}
#${TRIGGER_ID} .gk-td-trig-emitter {
  position: relative;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  flex-shrink: 0;
  overflow: visible;
}
#${TRIGGER_ID} .gk-td-trig-emitter::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 999px;
  border: 1.5px solid var(--holo-cyan);
  box-shadow: 0 0 10px var(--holo-cyan-soft), inset 0 0 5px var(--holo-cyan-soft);
  opacity: 0;
  transform: scale(0.76);
  pointer-events: none;
  transition: opacity var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
#${TRIGGER_ID}.is-pinned .gk-td-trig-emitter::after {
  opacity: 1;
  transform: scale(1);
}
#${TRIGGER_ID} .gk-td-trig-svg {
  width: 22px;
  height: 22px;
  display: block;
  overflow: visible;
  filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.44));
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), filter var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-svg {
  filter: drop-shadow(0 1px 3px rgba(2, 132, 199, 0.32));
}
#${TRIGGER_ID}:hover .gk-td-trig-svg,
#${TRIGGER_ID}.is-open .gk-td-trig-svg,
#${TRIGGER_ID}.is-pinned .gk-td-trig-svg {
  transform: scale(1.12);
  filter: drop-shadow(0 0 9px rgba(125, 211, 252, 0.80));
}
#${TRIGGER_ID}[data-gk-td-scheme="light"]:hover .gk-td-trig-svg,
#${TRIGGER_ID}[data-gk-td-scheme="light"].is-open .gk-td-trig-svg,
#${TRIGGER_ID}[data-gk-td-scheme="light"].is-pinned .gk-td-trig-svg {
  filter: drop-shadow(0 0 7px rgba(2, 132, 199, 0.52));
}
#${TRIGGER_ID} .gk-td-trig-beam {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  margin-left: -14px;
  margin-top: -26px;
  pointer-events: none;
  transform-origin: 50% 92%;
  transform: rotate(-42deg) scaleY(0.15);
  opacity: 0;
  background: conic-gradient(from 154deg at 50% 100%, transparent 0deg, rgba(56, 189, 248, 0.46) 18deg, rgba(167, 139, 250, 0.42) 34deg, transparent 54deg);
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-beam {
  background: conic-gradient(from 154deg at 50% 100%, transparent 0deg, rgba(2, 132, 199, 0.32) 18deg, rgba(99, 102, 241, 0.28) 34deg, transparent 54deg);
}
#${TRIGGER_ID}:hover .gk-td-trig-beam,
#${TRIGGER_ID}.is-open .gk-td-trig-beam {
  transform: rotate(-42deg) scaleY(1);
  opacity: 0.92;
}
#${TRIGGER_ID}.is-alert .gk-td-trig-svg {
  animation: gkHoloPhasePulse 1.6s ease-in-out infinite;
}
#${TRIGGER_ID}.is-streaming .gk-holo-spin {
  transform-origin: 12px 12px;
  animation: gkHoloSpinSlow 2.8s linear infinite;
}
#${TRIGGER_ID} .gk-td-offline-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--holo-amber);
  box-shadow: 0 0 6px var(--holo-amber);
  flex-shrink: 0;
}

/* ---------- 2. 离轴斜角体积光束投影层 (#${BEAM_CANVAS_ID}) ---------- */
#${BEAM_CANVAS_ID} {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: calc(var(--gk-z-popover, 2147483610) - 1);
  display: none;
  opacity: 0;
  transition: opacity var(--gk-dur-fast, 180ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
#${BEAM_CANVAS_ID}.is-open {
  display: block;
  opacity: 1;
}
#${BEAM_CANVAS_ID}.is-closing {
  display: block;
  opacity: 0;
}

/* ---------- 3. 光学色彩变量（暗室高对比度滤光膜 vs 浅色雪泉棱镜） ---------- */
#${PANEL_ID},
#${PIN_ID},
#${ARCHIVE_DRAWER_ID} {
  --holo-font-sans: 'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif;
  --holo-font-mono: 'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace;
  --holo-cyan: #38BDF8;
  --holo-cyan-soft: rgba(56, 189, 248, 0.32);
  --holo-violet: #A78BFA;
  --holo-violet-soft: rgba(167, 139, 250, 0.30);
  --holo-emerald: #34D399;
  --holo-amber: #FBBF24;
  --holo-rose: #FB7185;
  --holo-ink: #F8FAFC;
  --holo-ink-sub: #CBD5E1;
  --holo-ink-dim: #94A3B8;
  --holo-hairline: rgba(148, 163, 184, 0.18);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.72) 24%, rgba(196, 181, 253, 0.80) 54%, rgba(244, 114, 182, 0.52) 82%, transparent 100%);
  --holo-surface: linear-gradient(155deg, rgba(8, 14, 30, 0.90) 0%, rgba(12, 20, 42, 0.86) 55%, rgba(10, 16, 34, 0.92) 100%);
  --holo-surface-border: rgba(125, 211, 252, 0.24);
  --holo-surface-shadow: inset 0 1px 0 rgba(186, 230, 253, 0.28), inset 0 -1px 0 rgba(167, 139, 250, 0.20), 0 24px 60px -16px rgba(2, 6, 23, 0.82), 0 0 32px -12px rgba(56, 189, 248, 0.26);
  --holo-seg-bg: rgba(15, 23, 42, 0.72);
  --holo-btn-hover: rgba(56, 189, 248, 0.16);
  --holo-btn-active: linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(167, 139, 250, 0.28));
  --holo-prism-facet: linear-gradient(155deg, rgba(10, 17, 36, 0.94) 0%, rgba(16, 22, 48, 0.92) 55%, rgba(10, 19, 38, 0.95) 100%);
  --holo-prism-edge: rgba(125, 211, 252, 0.56);
  --holo-prism-chroma: inset 1px 0 0 rgba(56, 189, 248, 0.45), inset -1px 0 0 rgba(167, 139, 250, 0.40), 0 16px 36px -14px rgba(2, 6, 23, 0.68);
  font-family: var(--holo-font-sans);
  color: var(--holo-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}
#${PANEL_ID} *,
#${PIN_ID} *,
#${ARCHIVE_DRAWER_ID} * {
  box-sizing: border-box;
}
#${PANEL_ID}[data-gk-td-scheme="light"],
#${PIN_ID}[data-gk-td-scheme="light"],
#${ARCHIVE_DRAWER_ID}[data-gk-td-scheme="light"] {
  --holo-cyan: #0284C7;
  --holo-cyan-soft: rgba(2, 132, 199, 0.28);
  --holo-violet: #6366F1;
  --holo-violet-soft: rgba(99, 102, 241, 0.26);
  --holo-emerald: #059669;
  --holo-amber: #D97706;
  --holo-rose: #E11D48;
  --holo-ink: #0F172A;
  --holo-ink-sub: #334155;
  --holo-ink-dim: #475569;
  --holo-hairline: rgba(15, 23, 42, 0.11);
  --holo-rail: linear-gradient(90deg, transparent 2%, rgba(2, 132, 199, 0.58) 24%, rgba(99, 102, 241, 0.56) 56%, rgba(217, 119, 6, 0.42) 84%, transparent 98%);
  --holo-surface: linear-gradient(155deg, rgba(248, 251, 255, 0.93) 0%, rgba(240, 247, 255, 0.89) 100%);
  --holo-surface-border: rgba(14, 165, 233, 0.26);
  --holo-surface-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), inset 1px 0 0 rgba(56, 189, 248, 0.24), inset -1px 0 0 rgba(139, 92, 246, 0.20), 0 20px 48px -16px rgba(15, 23, 42, 0.18), 0 0 24px -10px rgba(14, 165, 233, 0.22);
  --holo-seg-bg: rgba(226, 232, 240, 0.65);
  --holo-btn-hover: rgba(2, 132, 199, 0.11);
  --holo-btn-active: linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(99, 102, 241, 0.16));
  --holo-prism-facet: linear-gradient(148deg, rgba(255, 255, 255, 0.96) 0%, rgba(240, 247, 255, 0.94) 55%, rgba(245, 243, 255, 0.95) 100%);
  --holo-prism-edge: rgba(2, 132, 199, 0.48);
  --holo-prism-chroma: inset 1px 0 0 rgba(14, 165, 233, 0.42), inset -1px 0 0 rgba(139, 92, 246, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 14px 30px -14px rgba(15, 23, 42, 0.16);
}
#${PANEL_ID}[data-gk-td-role="neon"],
#${PIN_ID}[data-gk-td-role="neon"],
#${TRIGGER_ID}[data-gk-td-role="neon"] {
  --holo-cyan: #A855F7;
  --holo-cyan-soft: rgba(168, 85, 247, 0.36);
  --holo-violet: #38BDF8;
  --holo-violet-soft: rgba(56, 189, 248, 0.32);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(168, 85, 247, 0.78) 24%, rgba(56, 189, 248, 0.82) 56%, rgba(244, 114, 182, 0.56) 84%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-role="hydrogen"],
#${PIN_ID}[data-gk-td-role="hydrogen"],
#${TRIGGER_ID}[data-gk-td-role="hydrogen"] {
  --holo-cyan: #38BDF8;
  --holo-cyan-soft: rgba(56, 189, 248, 0.38);
  --holo-violet: #67E8F9;
  --holo-violet-soft: rgba(103, 232, 249, 0.30);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(14, 165, 233, 0.78) 24%, rgba(103, 232, 249, 0.84) 56%, rgba(56, 189, 248, 0.52) 84%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-role="carbon"],
#${PIN_ID}[data-gk-td-role="carbon"],
#${TRIGGER_ID}[data-gk-td-role="carbon"] {
  --holo-cyan: #60A5FA;
  --holo-cyan-soft: rgba(96, 165, 250, 0.36);
  --holo-violet: #818CF8;
  --holo-violet-soft: rgba(129, 140, 248, 0.32);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(59, 130, 246, 0.78) 24%, rgba(129, 140, 248, 0.82) 56%, rgba(96, 165, 250, 0.52) 84%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-role="claude"],
#${PIN_ID}[data-gk-td-role="claude"],
#${TRIGGER_ID}[data-gk-td-role="claude"] {
  --holo-cyan: #FB923C;
  --holo-cyan-soft: rgba(251, 146, 60, 0.36);
  --holo-violet: #FBBF24;
  --holo-violet-soft: rgba(251, 191, 36, 0.32);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(249, 115, 22, 0.78) 24%, rgba(251, 191, 36, 0.84) 56%, rgba(251, 146, 60, 0.52) 84%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-role="gpt"],
#${PIN_ID}[data-gk-td-role="gpt"],
#${TRIGGER_ID}[data-gk-td-role="gpt"] {
  --holo-cyan: #34D399;
  --holo-cyan-soft: rgba(52, 211, 153, 0.36);
  --holo-violet: #2DD4BF;
  --holo-violet-soft: rgba(45, 212, 191, 0.32);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(16, 185, 129, 0.78) 24%, rgba(45, 212, 191, 0.82) 56%, rgba(52, 211, 153, 0.52) 84%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-scheme="light"][data-gk-td-role="neon"],
#${PIN_ID}[data-gk-td-scheme="light"][data-gk-td-role="neon"],
#${TRIGGER_ID}[data-gk-td-scheme="light"][data-gk-td-role="neon"] {
  --holo-cyan: #7C3AED;
  --holo-violet: #0284C7;
}
#${PANEL_ID}[data-gk-td-scheme="light"][data-gk-td-role="claude"],
#${PIN_ID}[data-gk-td-scheme="light"][data-gk-td-role="claude"],
#${TRIGGER_ID}[data-gk-td-scheme="light"][data-gk-td-role="claude"] {
  --holo-cyan: #EA580C;
  --holo-violet: #D97706;
}
#${PANEL_ID}[data-gk-td-scheme="light"][data-gk-td-role="gpt"],
#${PIN_ID}[data-gk-td-scheme="light"][data-gk-td-role="gpt"],
#${TRIGGER_ID}[data-gk-td-scheme="light"][data-gk-td-role="gpt"] {
  --holo-cyan: #059669;
  --holo-violet: #0D9488;
}
#${PANEL_ID}[data-gk-td-offline="1"],
#${PIN_ID}[data-gk-td-offline="1"] {
  --holo-cyan: #F59E0B;
  --holo-cyan-soft: rgba(245, 158, 11, 0.34);
  --holo-violet: #D97706;
  --holo-violet-soft: rgba(217, 119, 6, 0.28);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(245, 158, 11, 0.72) 28%, rgba(253, 224, 71, 0.76) 54%, rgba(217, 119, 6, 0.55) 78%, transparent 100%);
}

/* ---------- 4. 空中无框羽化全息成像主视界 (#${PANEL_ID}) ---------- */
#${PANEL_ID} {
  --holo-origin-x: 86%;
  --holo-rx: 0deg;
  --holo-ry: 0deg;
  position: fixed;
  z-index: var(--gk-z-popover, 2147483610);
  width: min(748px, calc(100vw - 24px));
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  padding: 6px 10px 10px;
  display: none;
  pointer-events: auto;
  transform-origin: var(--holo-origin-x) calc(100% + 22px);
}
/* 四周径向羽化光学暗室柔焦场：中心压死底字穿透，四周自然消融无矩形容器边 */
#${PANEL_ID}::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background: radial-gradient(ellipse 78% 76% at 50% 50%, rgba(6, 12, 28, 0.90) 0%, rgba(9, 17, 38, 0.82) 56%, rgba(8, 15, 34, 0.42) 80%, transparent 100%);
  backdrop-filter: blur(24px) saturate(165%);
  -webkit-backdrop-filter: blur(24px) saturate(165%);
  -webkit-mask-image: radial-gradient(ellipse 76% 74% at 50% 50%, #000 58%, rgba(0, 0, 0, 0.78) 78%, transparent 100%);
  mask-image: radial-gradient(ellipse 76% 74% at 50% 50%, #000 58%, rgba(0, 0, 0, 0.78) 78%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-scheme="light"]::before {
  background: radial-gradient(ellipse 78% 76% at 50% 50%, rgba(248, 251, 255, 0.94) 0%, rgba(240, 247, 255, 0.86) 58%, rgba(240, 247, 255, 0.44) 82%, transparent 100%);
  backdrop-filter: blur(24px) saturate(185%);
  -webkit-backdrop-filter: blur(24px) saturate(185%);
}
/* 全息相干扫描光栅 + 四隅悬空 L 形光学准星（四边完全敞开，绝非封闭方框） */
#${PANEL_ID}::after {
  content: "";
  position: absolute;
  inset: 6px 8px;
  pointer-events: none;
  z-index: 1;
  background-image:
    repeating-linear-gradient(0deg, rgba(56, 189, 248, 0.042) 0px, rgba(56, 189, 248, 0.042) 1px, transparent 1px, transparent 4px),
    linear-gradient(90deg, var(--holo-cyan) 0, var(--holo-cyan) 18px, transparent 18px),
    linear-gradient(180deg, var(--holo-cyan) 0, var(--holo-cyan) 18px, transparent 18px),
    linear-gradient(270deg, var(--holo-violet) 0, var(--holo-violet) 18px, transparent 18px),
    linear-gradient(180deg, var(--holo-violet) 0, var(--holo-violet) 18px, transparent 18px),
    linear-gradient(90deg, var(--holo-violet) 0, var(--holo-violet) 18px, transparent 18px),
    linear-gradient(0deg, var(--holo-violet) 0, var(--holo-violet) 18px, transparent 18px),
    linear-gradient(270deg, var(--holo-cyan) 0, var(--holo-cyan) 18px, transparent 18px),
    linear-gradient(0deg, var(--holo-cyan) 0, var(--holo-cyan) 18px, transparent 18px);
  background-size:
    100% 100%,
    18px 1.5px, 1.5px 18px,
    18px 1.5px, 1.5px 18px,
    18px 1.5px, 1.5px 18px,
    18px 1.5px, 1.5px 18px;
  background-position:
    0 0,
    left top, left top,
    right top, right top,
    left bottom, left bottom,
    right bottom, right bottom;
  background-repeat: repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat;
  opacity: 0.82;
}
#${PANEL_ID}[data-gk-td-scheme="light"]::after {
  opacity: 0.56;
}
#${PANEL_ID}.is-open {
  display: block;
  animation: gkHoloStageEnter var(--gk-dur-base, 210ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${PANEL_ID}.is-closing {
  display: block;
  pointer-events: none;
  animation: gkHoloStageExit 170ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
.gk-holo-bar-slot,
.gk-holo-body-slot {
  position: relative;
  z-index: 2;
}

/* 顶部极简去噪光束工具栏 */
.gk-holo-bar {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 18px 10px;
}
.gk-holo-bar::after {
  content: "";
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 0;
  height: 1px;
  background: var(--holo-hairline);
  pointer-events: none;
}
.gk-holo-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.gk-holo-title {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--holo-ink);
  white-space: nowrap;
  text-shadow: -0.7px 0 rgba(56, 189, 248, 0.45), 0.7px 0 rgba(244, 114, 182, 0.32), 0 0 10px rgba(56, 189, 248, 0.24);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-title {
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.9);
}
.gk-holo-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--holo-cyan);
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.24);
  white-space: nowrap;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-tag {
  background: rgba(2, 132, 199, 0.10);
  border-color: rgba(2, 132, 199, 0.24);
}
.gk-holo-tag.is-warn {
  color: var(--holo-rose);
  background: rgba(251, 113, 133, 0.14);
  border-color: rgba(251, 113, 133, 0.32);
}
.gk-holo-tag.is-offline {
  color: var(--holo-amber);
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.30);
}
.gk-holo-tools {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.gk-holo-lock-badge {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--holo-ink-dim);
  padding: 3px 8px;
  border-radius: 999px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-lock-badge:hover {
  color: var(--holo-ink);
  background: var(--holo-btn-hover);
}
.gk-holo-lock-badge.is-locked {
  color: var(--holo-cyan);
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.32);
}
.gk-holo-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: var(--holo-seg-bg);
  border: 1px solid var(--holo-hairline);
}
.gk-holo-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--holo-ink-dim);
  padding: 4px 10px;
  border-radius: 999px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-seg-btn:hover {
  color: var(--holo-ink);
}
.gk-holo-seg-btn.is-active {
  color: var(--holo-ink);
  background: var(--holo-btn-active);
  box-shadow: inset 0 0 0 1px var(--holo-cyan-soft);
}
.gk-holo-icon-group {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.gk-holo-btn {
  appearance: none;
  position: relative;
  border: 1px solid transparent;
  background: transparent;
  color: var(--holo-ink-sub);
  padding: 5px 9px;
  border-radius: 8px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-btn.is-icon {
  width: 28px;
  height: 28px;
  padding: 0;
  font-size: 13px;
}
.gk-holo-btn:hover {
  color: var(--holo-ink);
  background: var(--holo-btn-hover);
  border-color: var(--holo-cyan-soft);
  transform: translateY(-1px);
}
.gk-holo-btn:focus-visible {
  outline: 1.5px solid var(--holo-cyan);
  outline-offset: 1px;
}
.gk-holo-btn.is-active {
  color: var(--holo-cyan);
  background: var(--holo-btn-active);
  border-color: var(--holo-cyan-soft);
}
.gk-holo-btn.is-sync-pulse {
  color: var(--holo-cyan);
  border-color: var(--holo-cyan);
  background: rgba(56, 189, 248, 0.14);
  animation: gkHoloSyncRipple 2.2s ease-in-out infinite;
}
.gk-holo-sync-cta {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--holo-cyan);
  background: rgba(56, 189, 248, 0.16);
  color: var(--holo-ink);
  font-family: var(--holo-font-sans);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  animation: gkHoloSyncRipple 2.2s ease-in-out infinite;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), background var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-sync-cta:hover {
  background: rgba(56, 189, 248, 0.26);
  transform: translateY(-1px);
}
.gk-holo-sep {
  width: 1px;
  height: 14px;
  background: var(--holo-hairline);
  margin: 0 2px;
}

/* ---------- 5. 共享排版与 0.5 秒决策友好数据组件（字号底线 >=11px） ---------- */
.gk-holo-kicker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: var(--holo-ink);
  margin-bottom: 10px;
}
.gk-holo-kicker-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--holo-ink);
}
.gk-holo-kicker-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--holo-cyan);
  flex-shrink: 0;
}
.gk-holo-gtabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.gk-holo-gtab {
  appearance: none;
  border: none;
  border-bottom: 1.5px solid transparent;
  background: transparent;
  color: var(--holo-ink-dim);
  padding: 2px 6px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-gtab:hover,
.gk-holo-gtab.is-on {
  color: var(--holo-cyan);
  border-bottom-color: var(--holo-cyan);
}
.gk-holo-num-xl {
  font-family: var(--holo-font-mono);
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--holo-ink);
  text-shadow: -0.9px 0 rgba(56, 189, 248, 0.52), 0.9px 0 rgba(244, 114, 182, 0.38), 0 0 16px rgba(56, 189, 248, 0.34);
}
.gk-holo-num-md {
  font-family: var(--holo-font-mono);
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  color: var(--holo-ink);
  text-shadow: -0.5px 0 rgba(56, 189, 248, 0.34), 0.5px 0 rgba(167, 139, 250, 0.28);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-num-xl,
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-num-md {
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.92);
}
.gk-holo-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--holo-ink);
  line-height: 1.3;
}
.gk-holo-sub {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--holo-ink-dim);
}
.gk-holo-mono {
  font-family: var(--holo-font-mono);
  font-variant-numeric: tabular-nums;
}

/* 干涉双池配额 */
.gk-holo-ring-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
}
.gk-holo-ring-svg {
  width: 118px;
  height: 118px;
  flex-shrink: 0;
  overflow: visible;
}
.gk-holo-ring-svg .gk-holo-phase-drift {
  transform-origin: 64px 64px;
  animation: gkHoloSpinSlow 18s linear infinite;
}
.gk-holo-ring-svg .gk-holo-phase-rev {
  transform-origin: 64px 64px;
  animation: gkHoloSpinRev 24s linear infinite;
}
.gk-holo-pool-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  flex: 1 1 auto;
}
.gk-holo-pool-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding-left: 10px;
  border-left: 2px solid var(--holo-cyan);
}
.gk-holo-pool-line.is-week {
  border-left-color: var(--holo-violet);
}

/* 上下文健康度 + 离压缩余量 + 缓存省流（高清晰排版，零微缩糊字） */
.gk-holo-ctx-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.gk-holo-ctx-hero {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.gk-holo-ctx-headroom {
  font-size: 11px;
  font-weight: 600;
  color: var(--holo-ink-sub);
  text-align: right;
  white-space: nowrap;
}
.gk-holo-ctx-headroom.is-warn {
  color: var(--holo-rose);
}
/* 离散激光脉冲分光刻度光带（替代普通横向进度条） */
.gk-holo-ctx-segs {
  position: relative;
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 3px;
  align-items: center;
  height: 12px;
  padding: 2px 0;
}
.gk-holo-ctx-seg {
  height: 7px;
  border-radius: 1.5px;
  background: var(--holo-hairline);
  opacity: 0.42;
  transform: skewX(-16deg);
  transition: opacity var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-ctx-seg.is-lit {
  opacity: 0.96;
  box-shadow: 0 0 8px var(--holo-cyan-soft);
}
.gk-holo-ctx-seg.is-mid {
  box-shadow: 0 0 8px var(--holo-violet-soft);
}
.gk-holo-ctx-seg.is-hot {
  box-shadow: 0 0 9px rgba(251, 113, 133, 0.56);
}
.gk-holo-ctx-mark {
  position: absolute;
  left: 85%;
  top: -2px;
  bottom: -2px;
  width: 1.5px;
  background: var(--holo-rose);
  box-shadow: 0 0 8px rgba(251, 113, 133, 0.72);
  opacity: 0.86;
  pointer-events: none;
}
.gk-holo-ctx-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding-top: 2px;
}
.gk-holo-ctx-stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-left: 10px;
  border-left: 2px solid var(--holo-emerald);
}
.gk-holo-ctx-stat.is-throughput {
  border-left-color: var(--holo-amber);
}
.gk-holo-ctx-stat-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

/* 5 角色光谱轨道 */
.gk-holo-spec-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.gk-holo-spec-ray {
  display: grid;
  grid-template-columns: 82px 1fr 68px;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.gk-holo-spec-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 600;
  color: var(--holo-ink);
}
.gk-holo-spec-beam-wrap {
  position: relative;
  height: 12px;
  display: flex;
  align-items: center;
}
.gk-holo-spec-rail {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: var(--holo-hairline);
}
.gk-holo-spec-laser {
  position: relative;
  width: 100%;
  height: 3.5px;
  transform-origin: left center;
  border-radius: 999px;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-holo-spec-bead {
  position: absolute;
  right: -3px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  transform: translateY(-50%);
}
.gk-holo-spec-val {
  text-align: right;
  font-family: var(--holo-font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--holo-ink-sub);
  white-space: nowrap;
}

/* 18 周星云活跃点阵 */
.gk-holo-terrain-stage {
  padding: 4px 0 2px;
}
.gk-holo-terrain-plane {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 3px;
  padding: 8px 6px;
  border-top: 1px solid var(--holo-hairline);
  border-bottom: 1px solid var(--holo-hairline);
  background: radial-gradient(75% 70% at 50% 50%, rgba(56, 189, 248, 0.08), transparent 82%);
}
.gk-holo-terrain-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
}
.gk-holo-star-node {
  position: relative;
  width: 13px;
  height: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-holo-star-node:hover {
  transform: scale(1.42);
}

/* ---------- 6. 范式 ① holo-cone（正面空中全息主控台 + 内部体积干涉光场） ---------- */
.gk-hc-stage {
  position: relative;
  padding: 14px 18px 14px;
  overflow: hidden;
}
.gk-holo-cone-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
  opacity: 0.72;
}
.gk-hc-layers {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 14px;
  transform: perspective(1400px) rotateX(var(--holo-rx, 0deg)) rotateY(var(--holo-ry, 0deg));
  transition: transform 200ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hc-layer-back {
  position: absolute;
  right: 4px;
  bottom: 2px;
  width: 108px;
  height: 108px;
  pointer-events: none;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  opacity: 0.22;
}
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-hc-layer-back,
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-holo-ghost-wrap {
  display: none !important;
}
.gk-holo-ghost-img {
  width: 104px;
  height: 104px;
  object-fit: contain;
  filter: hue-rotate(10deg) saturate(1.15) drop-shadow(0 0 8px rgba(56, 189, 248, 0.44));
  mask-image: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.90) 0px, rgba(0, 0, 0, 0.90) 2px, rgba(0, 0, 0, 0.30) 2px, rgba(0, 0, 0, 0.30) 4px);
  -webkit-mask-image: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.90) 0px, rgba(0, 0, 0, 0.90) 2px, rgba(0, 0, 0, 0.30) 2px, rgba(0, 0, 0, 0.30) 4px);
  animation: gkHoloGhostFloat 4.8s ease-in-out infinite;
}
.gk-hc-layer-front {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: 1.08fr 1fr;
  gap: 20px;
}
.gk-hc-layer-mid {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: 1.15fr 0.95fr;
  gap: 20px;
  padding-top: 14px;
  border-top: 1px solid var(--holo-hairline);
}
.gk-hc-zone {
  position: relative;
  min-width: 0;
}
.gk-hc-zone + .gk-hc-zone {
  padding-left: 20px;
  border-left: 1px solid var(--holo-hairline);
}
.gk-hc-pedestal {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--holo-hairline);
}
.gk-hc-comment {
  font-size: 12px;
  line-height: 1.45;
  color: var(--holo-ink-sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1 1 auto;
}

/* ---------- 7. 范式 ② holo-prism（佩珀尔全息四面晶棱锥 · 高对比度切面旋转） ---------- */
.gk-hp-stage {
  position: relative;
  min-height: 368px;
  padding: 12px 18px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  user-select: none;
  cursor: ew-resize;
}
.gk-hp-stage.is-dragging {
  cursor: ew-resize;
}
.gk-hp-viewport {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 276px;
  perspective: 1280px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}
.gk-hp-pyramid-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 220px;
  height: 220px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 1;
  opacity: 0.45;
}
.gk-hp-carousel {
  position: relative;
  z-index: 2;
  width: min(490px, 90%);
  height: 244px;
  transform-style: preserve-3d;
  transform: translateZ(-245px) rotateY(var(--prism-rot, 0deg));
  transition: transform var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hp-stage.is-dragging .gk-hp-carousel {
  transition: none;
}
.gk-hp-facet {
  position: absolute;
  inset: 0;
  padding: 16px 20px;
  border-radius: 12px;
  background: var(--holo-prism-facet);
  border: 1px solid var(--holo-prism-edge);
  box-shadow: var(--holo-prism-chroma);
  opacity: 0.24;
  transition: opacity var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
  backface-visibility: visible;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.gk-hp-facet[data-facet-idx="0"] { transform: rotateY(0deg) translateZ(245px); }
.gk-hp-facet[data-facet-idx="1"] { transform: rotateY(90deg) translateZ(245px); }
.gk-hp-facet[data-facet-idx="2"] { transform: rotateY(180deg) translateZ(245px); }
.gk-hp-facet[data-facet-idx="3"] { transform: rotateY(270deg) translateZ(245px); }
.gk-hp-facet.is-front {
  opacity: 1;
}
.gk-hp-facet:not(.is-front) {
  cursor: pointer;
}
.gk-hp-facet:not(.is-front) > * {
  pointer-events: none;
}
.gk-hp-facet.is-back {
  opacity: 0.03;
  pointer-events: none;
}
.gk-hp-facet.is-back > * {
  visibility: hidden;
}
.gk-hp-reflection {
  position: relative;
  z-index: 2;
  width: min(360px, 78%);
  height: 18px;
  margin-top: -6px;
  pointer-events: none;
  background: radial-gradient(50% 65% at 50% 30%, var(--holo-cyan-soft) 0%, var(--holo-violet-soft) 42%, transparent 80%);
  opacity: 0.48;
  transform: scaleY(0.6);
}
.gk-hp-controls {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 6px;
}
.gk-hp-dot {
  appearance: none;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--holo-ink-sub);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-hp-dot:hover {
  color: var(--holo-ink);
  background: var(--holo-btn-hover);
}
.gk-hp-dot.is-active {
  color: var(--holo-cyan);
  background: rgba(56, 189, 248, 0.14);
  border-color: var(--holo-cyan-soft);
}
.gk-hp-dot-gem {
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  border: 1.5px solid var(--holo-cyan-soft);
  transition: background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-hp-dot.is-active .gk-hp-dot-gem {
  background: var(--holo-cyan);
  border-color: var(--holo-ink);
}

/* ---------- 8. 范式 ③ holo-nebula（激光干涉星云场 · 激光牵引直连读数） ---------- */
.gk-hn-stage {
  position: relative;
  padding: 14px 18px 14px;
  overflow: visible;
}
.gk-hn-tether-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 5;
  overflow: visible;
}
.gk-hn-tether-line {
  stroke: var(--holo-cyan);
  stroke-width: 1.35;
  stroke-dasharray: 4 3;
  opacity: 0;
  transition: opacity var(--gk-dur-fast, 160ms) ease;
}
.gk-hn-tether-line.is-live {
  opacity: 0.92;
}
.gk-hn-tether-ring {
  fill: none;
  stroke: var(--holo-violet);
  stroke-width: 1.4;
  opacity: 0;
  transition: opacity var(--gk-dur-fast, 160ms) ease;
}
.gk-hn-tether-ring.is-live {
  opacity: 0.95;
}
.gk-hn-upper {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: 1fr 0.96fr 1fr;
  gap: 16px;
  align-items: start;
}
.gk-hn-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-left: 1px solid var(--holo-hairline);
  border-right: 1px solid var(--holo-hairline);
}
.gk-hn-wing-left,
.gk-hn-wing-right {
  position: relative;
  min-width: 0;
}
.gk-hn-field-wrap {
  position: relative;
  z-index: 2;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--holo-hairline);
}
.gk-hn-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.gk-hn-reticle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--holo-ink-sub);
  border-left: 2px solid var(--holo-cyan);
  min-height: 22px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 58%;
}
.gk-hn-cloud {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 4px;
  padding: 6px 4px;
}
.gk-hn-cloud-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
}
.gk-hn-node {
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: crosshair;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hn-node:hover,
.gk-hn-node.is-locked {
  transform: scale(1.48);
}

/* 激光扫频加载态 */
.gk-holo-loading {
  position: relative;
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  overflow: hidden;
}
.gk-holo-sweep-line {
  position: absolute;
  left: 8%;
  right: 8%;
  top: 0;
  height: 2px;
  background: var(--holo-rail);
  box-shadow: 0 0 12px var(--holo-cyan);
  animation: gkHoloLaserSweep 1.6s linear infinite;
}

/* ---------- 9. 锁相微缩浮标 (#${PIN_ID} · 高对比光学玻璃、可拖拽) ---------- */
#${PIN_ID} {
  position: fixed;
  z-index: var(--gk-z-drawer, 2147483600);
  display: none;
  align-items: center;
  gap: 9px;
  padding: 7px 11px 7px 9px;
  border-radius: 12px;
  background: var(--holo-surface);
  backdrop-filter: blur(20px) saturate(165%);
  -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 1px solid var(--holo-surface-border);
  box-shadow: var(--holo-surface-shadow);
  cursor: move;
  user-select: none;
  touch-action: none;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${PIN_ID}.is-open {
  display: inline-flex;
  animation: gkHoloStageEnter var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${PIN_ID}.is-dragging {
  cursor: move;
}
.gk-pin-metrics {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.gk-pin-ray {
  width: 68px;
  height: 3.5px;
  background: var(--holo-hairline);
  border-radius: 999px;
  overflow: hidden;
  position: relative;
}
.gk-pin-ray-fill {
  position: absolute;
  inset: 0;
  transform-origin: left center;
  background: linear-gradient(90deg, var(--holo-cyan), var(--holo-violet), var(--holo-amber));
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-pin-close {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--holo-ink-dim);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
}
.gk-pin-close:hover {
  color: var(--holo-rose);
}

/* ---------- 10. 档案馆抽屉 & 悬浮光学 Tooltip ---------- */
#${ARCHIVE_DRAWER_ID} {
  position: fixed;
  top: 44px;
  right: 12px;
  bottom: 12px;
  width: min(560px, calc(100vw - 48px));
  z-index: var(--gk-z-drawer, 2147483600);
  border-radius: 14px;
  background: rgba(10, 14, 34, 0.94);
  border: 1px solid var(--holo-surface-border);
  box-shadow: 0 24px 56px -18px rgba(2, 6, 23, 0.72);
  display: none;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
}
#${ARCHIVE_DRAWER_ID}[data-gk-td-scheme="light"] {
  background: rgba(248, 251, 255, 0.96);
  box-shadow: 0 20px 46px -16px rgba(15, 23, 42, 0.20);
}
#${ARCHIVE_DRAWER_ID}.is-open {
  display: flex;
  animation: gkHoloStageEnter var(--gk-dur-base, 210ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
.gk-td-drawer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--holo-hairline);
  font-size: 12px;
  font-weight: 700;
}
#${ARCHIVE_DRAWER_ID} iframe {
  flex: 1 1 auto;
  width: 100%;
  border: none;
  background: transparent;
  overscroll-behavior: contain;
}

#${TOOLTIP_ID} {
  position: fixed;
  z-index: var(--gk-z-tooltip, 2147483620);
  pointer-events: none;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(8, 14, 32, 0.95);
  border: 1px solid rgba(125, 211, 252, 0.28);
  border-left: 2.5px solid #38BDF8;
  color: #F8FAFC;
  font-family: 'JetBrains Mono', 'Cascadia Mono', 'Consolas', 'PingFang SC', ui-monospace, monospace;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45);
  display: none;
  width: max-content;
  max-width: min(320px, calc(100vw - 16px));
  white-space: normal;
  animation: gkHoloTipIn var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${TOOLTIP_ID}[data-gk-td-scheme="light"] {
  background: rgba(255, 255, 255, 0.97);
  border-color: rgba(2, 132, 199, 0.24);
  border-left-color: #0284C7;
  color: #0F172A;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
}

@media (max-width: 680px) {
  .gk-hc-layer-front,
  .gk-hc-layer-mid,
  .gk-hn-upper {
    grid-template-columns: 1fr;
    gap: 14px;
  }
  .gk-hc-zone + .gk-hc-zone {
    padding-left: 0;
    padding-top: 14px;
    border-left: none;
    border-top: 1px solid var(--holo-hairline);
  }
  .gk-hn-center {
    padding: 12px 0;
    border-left: none;
    border-right: none;
    border-top: 1px solid var(--holo-hairline);
    border-bottom: 1px solid var(--holo-hairline);
  }
}

/* ---------- 11. 减弱动态降级 ---------- */
@media (prefers-reduced-motion: reduce) {
  #${TRIGGER_ID},
  #${TRIGGER_ID} *,
  #${BEAM_CANVAS_ID},
  #${PANEL_ID},
  #${PANEL_ID} *,
  #${PIN_ID},
  #${PIN_ID} *,
  #${ARCHIVE_DRAWER_ID},
  #${ARCHIVE_DRAWER_ID} *,
  #${TOOLTIP_ID} {
    animation: none !important;
    transition: none !important;
  }
  .gk-hc-layers {
    transform: none !important;
  }
}
html[data-gk-motion="off"] #${TRIGGER_ID} *,
html[data-gk-motion="off"] #${BEAM_CANVAS_ID},
html[data-gk-motion="off"] #${PANEL_ID},
html[data-gk-motion="off"] #${PANEL_ID} *,
html[data-gk-motion="off"] #${PIN_ID},
html[data-gk-motion="off"] #${PIN_ID} * {
  animation: none !important;
  transition: none !important;
}
html[data-gk-motion="off"] .gk-hc-layers {
  transform: none !important;
}
`;
}
