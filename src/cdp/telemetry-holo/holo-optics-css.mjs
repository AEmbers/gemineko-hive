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
    INSPECTOR_MODAL_ID = 'gemineko-telemetry-context-inspector',
  } = ids || {};

  return `
/* Gemineko Hive · Off-Axis Holographic Telemetry Deck (holo-cone / holo-prism / holo-nebula) */
[data-gk-td-native-hidden="1"] {
  display: none !important;
}
html[data-gk-td-corner-star="1"] .surface-composer-card {
  padding-top: 34px !important;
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

/* ---------- 1. 输入框右上角长条圆滑流光显示卡与星芒发射器 (#${TRIGGER_ID}) ---------- */
#${TRIGGER_ID} {
  --holo-font-sans: 'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif;
  --holo-font-mono: 'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace;
  --holo-cyan: #38BDF8;
  --holo-cyan-soft: rgba(56, 189, 248, 0.42);
  --holo-violet: #A78BFA;
  --holo-magenta: #F472B6;
  --holo-amber: #F59E0B;
  --holo-rose: #FB7185;
  --holo-emerald: #34D399;
  --holo-ink: #E2E8F0;
  --holo-ink-muted: rgba(226, 232, 240, 0.88);
  --holo-ink-sub: rgba(203, 213, 225, 0.72);
  --holo-role-c1: #8B5CF6;
  --holo-role-c2: #38BDF8;
  --holo-ribbon-bg: linear-gradient(145deg, rgba(9, 15, 32, 0.80) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(10, 17, 36, 0.84) 100%);
  --holo-ribbon-border: color-mix(in srgb, var(--holo-role-c1) 36%, rgba(148, 163, 184, 0.28));
  --holo-ribbon-border-hover: color-mix(in srgb, var(--holo-role-c2) 64%, rgba(255, 255, 255, 0.32));
  --holo-ribbon-glow: color-mix(in srgb, var(--holo-role-c2) 34%, transparent);
  --holo-ribbon-sep: rgba(148, 163, 184, 0.34);
  --holo-ribbon-val-tok: #F8FAFC;
  --holo-ribbon-lbl: rgba(203, 213, 225, 0.92);
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  max-width: 100%;
  height: 24px;
  padding: 0;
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
#${TRIGGER_ID}[data-gk-td-role="neon"] { --holo-role-c1: #8B5CF6; --holo-role-c2: #38BDF8; }
#${TRIGGER_ID}[data-gk-td-role="hydrogen"] { --holo-role-c1: #0EA5E9; --holo-role-c2: #67E8F9; }
#${TRIGGER_ID}[data-gk-td-role="carbon"] { --holo-role-c1: #3B82F6; --holo-role-c2: #818CF8; }
#${TRIGGER_ID}[data-gk-td-role="claude"] { --holo-role-c1: #F97316; --holo-role-c2: #FBBF24; }
#${TRIGGER_ID}[data-gk-td-role="gpt"] { --holo-role-c1: #10B981; --holo-role-c2: #34D399; }
#${TRIGGER_ID}[data-gk-td-mount="corner-star"] {
  position: absolute;
  top: 6px;
  right: 10px;
  bottom: auto;
  z-index: 8;
  max-width: calc(100% - 20px);
  height: 24px;
  padding: 0;
}
/* 适度隐形感应热区（收束在输入框内部顶部专属槽位内，不外溢压住上方按钮，也不侵入 34px 以下输入文本区） */
#${TRIGGER_ID}[data-gk-td-mount="corner-star"]::before {
  content: "";
  position: absolute;
  top: -4px;
  right: -6px;
  bottom: -3px;
  left: -6px;
  border-radius: 999px;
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
  --holo-emerald: #059669;
  --holo-ink: #0F172A;
  --holo-ink-muted: #1E293B;
  --holo-ink-sub: #475569;
  --holo-ribbon-bg: linear-gradient(145deg, rgba(255, 255, 255, 0.88) 0%, rgba(241, 247, 255, 0.82) 100%);
  --holo-ribbon-border: color-mix(in srgb, var(--holo-role-c1) 34%, rgba(15, 23, 42, 0.14));
  --holo-ribbon-border-hover: color-mix(in srgb, var(--holo-role-c1) 62%, rgba(2, 132, 199, 0.35));
  --holo-ribbon-glow: color-mix(in srgb, var(--holo-role-c1) 24%, transparent);
  --holo-ribbon-sep: rgba(15, 23, 42, 0.16);
  --holo-ribbon-val-tok: #0F172A;
  --holo-ribbon-lbl: #475569;
}
#${TRIGGER_ID}:hover,
#${TRIGGER_ID}.is-open {
  transform: translateY(-0.5px);
}
#${TRIGGER_ID}:focus-visible {
  outline: 1.5px solid var(--holo-cyan);
  outline-offset: 2px;
}
#${TRIGGER_ID} .gk-td-trig-ribbon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  max-width: 100%;
  height: 24px;
  padding: 0 3px 0 9px;
  border-radius: 999px;
  background: var(--holo-ribbon-bg);
  border: 1px solid var(--holo-ribbon-border);
  backdrop-filter: blur(18px) saturate(165%);
  -webkit-backdrop-filter: blur(18px) saturate(165%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(56, 189, 248, 0.10), 0 6px 16px -8px rgba(2, 6, 23, 0.62), 0 0 12px -4px var(--holo-ribbon-glow);
  overflow: visible;
  transition: border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-ribbon {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 12px -6px rgba(15, 23, 42, 0.16), 0 0 10px -4px var(--holo-ribbon-glow);
}
#${TRIGGER_ID} .gk-td-trig-ribbon::before {
  content: "";
  position: absolute;
  left: 12px;
  right: 18px;
  top: 0;
  height: 1px;
  border-radius: 999px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.48) 38%, color-mix(in srgb, var(--holo-role-c2) 72%, #FFFFFF) 68%, transparent 100%);
  opacity: 0.72;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-ribbon::before {
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.92) 42%, color-mix(in srgb, var(--holo-role-c1) 42%, #FFFFFF) 72%, transparent 100%);
  opacity: 0.88;
}
#${TRIGGER_ID}:hover .gk-td-trig-ribbon,
#${TRIGGER_ID}.is-open .gk-td-trig-ribbon,
#${TRIGGER_ID}.is-pinned .gk-td-trig-ribbon {
  border-color: var(--holo-ribbon-border-hover);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.30), 0 8px 20px -8px rgba(2, 6, 23, 0.72), 0 0 16px -3px var(--holo-ribbon-glow);
}
#${TRIGGER_ID}.is-alert .gk-td-trig-ribbon {
  border-color: color-mix(in srgb, var(--holo-rose) 58%, var(--holo-ribbon-border));
}
#${TRIGGER_ID}.is-streaming .gk-td-trig-ribbon {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 6px 18px -6px rgba(2, 6, 23, 0.66), 0 0 16px -2px var(--holo-ribbon-glow);
}
#${TRIGGER_ID} .gk-td-trig-segs {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
#${TRIGGER_ID} .gk-td-seg {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
  line-height: 1;
  color: var(--holo-ink-sub);
  white-space: nowrap;
  flex-shrink: 0;
  transition: color var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID} .gk-td-trig-lbl {
  font-family: var(--holo-font-sans);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--holo-ribbon-lbl);
  opacity: 0.72;
  line-height: 1;
  user-select: none;
  transition: opacity var(--gk-dur-fast, 160ms) ease, color var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID} .gk-td-trig-val {
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1;
  color: var(--holo-ink);
  transition: color var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID} .gk-td-trig-dot {
  font-size: 11px;
  line-height: 1;
  color: var(--holo-ribbon-lbl);
  opacity: 0.56;
  margin: 0 1px;
}
#${TRIGGER_ID} .gk-td-seg-speed,
#${TRIGGER_ID} .gk-td-seg-speed .gk-td-val-speed {
  color: color-mix(in srgb, var(--holo-role-c2) 82%, var(--holo-ink));
}
#${TRIGGER_ID} .gk-td-seg-speed.is-idle,
#${TRIGGER_ID} .gk-td-seg-speed.is-idle .gk-td-val-speed {
  color: var(--holo-ink-sub);
  opacity: 0.80;
}
#${TRIGGER_ID} .gk-td-seg-ico {
  font-size: 11px;
  line-height: 1;
  opacity: 0.92;
}
#${TRIGGER_ID} .gk-td-val-tok {
  color: var(--holo-ribbon-val-tok);
}
#${TRIGGER_ID} .gk-td-val-cache {
  color: var(--holo-emerald);
}
#${TRIGGER_ID} .gk-td-val-quota {
  color: var(--holo-cyan);
}
#${TRIGGER_ID} .gk-td-seg-quota.is-warn,
#${TRIGGER_ID} .gk-td-seg-quota.is-warn .gk-td-val-quota {
  color: var(--holo-rose);
  font-weight: 700;
}
#${TRIGGER_ID} .gk-td-seg-quota.is-unsynced {
  opacity: 0.78;
}
#${TRIGGER_ID} .gk-td-seg-quota.is-unsynced .gk-td-val-quota {
  color: var(--holo-ink-sub);
}
#${TRIGGER_ID} .gk-td-val-ctx {
  color: var(--holo-ink);
}
#${TRIGGER_ID} .gk-td-sep {
  width: 1px;
  height: 10px;
  flex-shrink: 0;
  background: linear-gradient(180deg, transparent 0%, var(--holo-ribbon-sep) 50%, transparent 100%);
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
#${TRIGGER_ID}:hover .gk-td-seg,
#${TRIGGER_ID}.is-open .gk-td-seg,
#${TRIGGER_ID}.is-pinned .gk-td-seg {
  color: var(--holo-ink-muted);
}
#${TRIGGER_ID}:hover .gk-td-trig-lbl,
#${TRIGGER_ID}.is-open .gk-td-trig-lbl,
#${TRIGGER_ID}.is-pinned .gk-td-trig-lbl {
  opacity: 0.88;
}
#${TRIGGER_ID}:hover .gk-td-seg-speed:not(.is-idle) .gk-td-val-speed,
#${TRIGGER_ID}.is-open .gk-td-seg-speed:not(.is-idle) .gk-td-val-speed,
#${TRIGGER_ID}.is-pinned .gk-td-seg-speed:not(.is-idle) .gk-td-val-speed {
  color: color-mix(in srgb, var(--holo-role-c2) 92%, var(--holo-ink));
}
#${TRIGGER_ID}:hover .gk-td-trig-num,
#${TRIGGER_ID}.is-open .gk-td-trig-num,
#${TRIGGER_ID}.is-pinned .gk-td-trig-num {
  color: var(--holo-ink);
}
#${TRIGGER_ID} .gk-td-trig-num.is-warn,
#${TRIGGER_ID} .gk-td-trig-num.is-warn .gk-td-val-ctx,
#${TRIGGER_ID}.is-alert .gk-td-trig-num.is-warn,
#${TRIGGER_ID}.is-alert .gk-td-trig-num.is-warn .gk-td-val-ctx {
  color: var(--holo-rose);
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="tight"] .gk-td-trig-ribbon,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="narrow"] .gk-td-trig-ribbon,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-trig-ribbon,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-trig-ribbon {
  padding: 0 3px 0 6px;
  gap: 3px;
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="tight"] .gk-td-trig-segs,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="narrow"] .gk-td-trig-segs,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-trig-segs,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-trig-segs {
  gap: 3px;
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="tight"] .gk-td-seg,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="narrow"] .gk-td-seg,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-seg,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-seg {
  gap: 2px;
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="narrow"] .gk-td-seg-tok,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="narrow"] .gk-td-sep-tok,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-seg-tok,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-sep-tok,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-seg-tok,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-sep-tok {
  display: none;
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-seg-speed,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="compact"] .gk-td-sep-speed,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-seg-speed,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-sep-speed {
  display: none;
}
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-seg-quota,
#${TRIGGER_ID}[data-gk-td-ribbon-tier="minimal"] .gk-td-sep-quota {
  display: none;
}
@media (max-width: 780px) {
  #${TRIGGER_ID} .gk-td-trig-ribbon {
    padding: 0 3px 0 7px;
    gap: 3px;
  }
  #${TRIGGER_ID} .gk-td-trig-segs {
    gap: 4px;
  }
  #${TRIGGER_ID} .gk-td-seg {
    gap: 2px;
  }
}
@media (max-width: 680px) {
  #${TRIGGER_ID} .gk-td-seg-tok,
  #${TRIGGER_ID} .gk-td-sep-tok {
    display: none;
  }
}
@media (max-width: 480px) {
  #${TRIGGER_ID} .gk-td-seg-speed,
  #${TRIGGER_ID} .gk-td-sep-speed {
    display: none;
  }
}
@media (max-width: 340px) {
  #${TRIGGER_ID} .gk-td-seg-quota,
  #${TRIGGER_ID} .gk-td-sep-quota {
    display: none;
  }
}
#${TRIGGER_ID} .gk-td-trig-emitter {
  position: relative;
  width: 20px;
  height: 20px;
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
  width: 19px;
  height: 19px;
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
  transform: scale(1.10);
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
  --holo-ink-sub: rgba(226, 232, 240, 0.90);
  --holo-ink-dim: rgba(203, 213, 225, 0.82);
  --holo-hairline: rgba(148, 163, 184, 0.16);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.72) 24%, rgba(196, 181, 253, 0.80) 54%, rgba(244, 114, 182, 0.52) 82%, transparent 100%);
  --holo-surface: linear-gradient(155deg, rgba(9, 13, 28, 0.92) 0%, rgba(12, 20, 42, 0.90) 55%, rgba(10, 16, 34, 0.94) 100%);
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
  --holo-ink-sub: #1E293B;
  --holo-ink-dim: #334155;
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

/* ---------- 4. 空中无框羽化带鱼屏全息成像主视界 (#${PANEL_ID}) ---------- */
#${PANEL_ID} {
  --holo-origin-x: 86%;
  --holo-rx: 0deg;
  --holo-ry: 0deg;
  --holo-px: 0;
  --holo-py: 0;
  position: fixed;
  z-index: var(--gk-z-popover, 2147483610);
  width: min(1160px, calc(100vw - 36px));
  max-height: none;
  overflow: visible;
  overscroll-behavior: contain;
  perspective: 1200px;
  background: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  padding: 4px 12px 6px;
  display: none;
  pointer-events: auto;
  transform-origin: var(--holo-origin-x) calc(100% + 22px);
}
#${PANEL_ID}[data-gk-pure-optics="1"] {
  width: min(1000px, calc(100vw - 36px));
}
/* 空气悬浮磨砂光学滤膜：核心阅读区高遮盖力隔绝底字，最外缘柔和羽化渐隐 */
#${PANEL_ID}::before {
  content: "";
  position: absolute;
  inset: -10px -18px;
  border-radius: 0;
  pointer-events: none;
  z-index: 0;
  background: linear-gradient(90deg, transparent 0%, rgba(8, 12, 24, 0.76) 6%, rgba(8, 12, 24, 0.94) 14%, rgba(8, 12, 24, 0.94) 86%, rgba(8, 12, 24, 0.76) 94%, transparent 100%);
  backdrop-filter: blur(26px) saturate(1.2);
  -webkit-backdrop-filter: blur(26px) saturate(1.2);
  -webkit-mask-image:
    linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%),
    linear-gradient(180deg, transparent 0%, #000 8%, #000 92%, transparent 100%);
  -webkit-mask-composite: source-in;
  mask-image:
    linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%),
    linear-gradient(180deg, transparent 0%, #000 8%, #000 92%, transparent 100%);
  mask-composite: intersect;
}
#${PANEL_ID}[data-gk-td-scheme="light"]::before {
  background: linear-gradient(90deg, transparent 0%, rgba(248, 250, 255, 0.82) 6%, rgba(248, 250, 255, 0.96) 14%, rgba(248, 250, 255, 0.96) 86%, rgba(248, 250, 255, 0.82) 94%, transparent 100%);
  backdrop-filter: blur(26px) saturate(1.2);
  -webkit-backdrop-filter: blur(26px) saturate(1.2);
}
/* 纯净光学空气层（克制微光，无光污染） */
#${PANEL_ID}::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  background: radial-gradient(ellipse 68% 48% at 78% 82%, var(--holo-cyan-soft), transparent 72%);
  opacity: 0.08;
}
#${PANEL_ID}[data-gk-td-scheme="light"]::after {
  opacity: 0.06;
}
#${PANEL_ID} .gk-holo-bar-slot:empty {
  display: none;
}
.gk-holo-inline-link {
  position: relative;
  z-index: 5;
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border: none;
  border-bottom: 1px solid color-mix(in srgb, var(--holo-cyan) 48%, transparent);
  border-radius: 4px;
  background: transparent;
  color: var(--holo-cyan);
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-inline-link:hover {
  color: var(--holo-ink);
  background: rgba(56, 189, 248, 0.14);
  border-bottom-color: var(--holo-cyan);
  box-shadow: 0 0 10px var(--holo-cyan-soft);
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
  transform-style: preserve-3d;
}

/* 顶部极简去噪光束工具栏（贴合曲面中轴 translateZ(12px)） */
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
#${PANEL_ID}[data-gk-td-renderer="holo-cone"] .gk-holo-bar {
  transform: translateZ(12px);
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
  text-shadow: none;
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
  flex-shrink: 0;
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
  position: relative;
  z-index: 16;
  transform-style: preserve-3d;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: var(--holo-ink);
  margin-bottom: 6px;
  min-width: 0;
}
.gk-holo-kicker-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--holo-ink);
  white-space: nowrap;
  flex-shrink: 0;
}
.gk-holo-kicker-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--holo-cyan);
  flex-shrink: 0;
}
.gk-holo-gtabs {
  position: relative;
  z-index: 8;
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  flex-shrink: 0;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.34);
  border: 1px solid var(--holo-hairline);
  transform: translateZ(18px);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-gtabs {
  background: rgba(15, 23, 42, 0.06);
}
.gk-holo-gtab {
  appearance: none;
  position: relative;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--holo-ink-dim);
  padding: 3px 7px;
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-gtab:hover,
.gk-holo-gtab.is-on {
  color: var(--holo-ink);
  background: color-mix(in srgb, var(--holo-cyan) 22%, transparent);
  border-color: color-mix(in srgb, var(--holo-cyan) 56%, transparent);
  box-shadow: 0 0 12px color-mix(in srgb, var(--holo-cyan) 26%, transparent);
}
.gk-holo-num-xl {
  font-family: var(--holo-font-mono);
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--holo-ink);
  text-shadow: none;
}
.gk-holo-num-md {
  font-family: var(--holo-font-mono);
  font-size: 14.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
  color: var(--holo-ink);
  text-shadow: none;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-num-xl,
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-num-md {
  text-shadow: none;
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

/* 干涉双池配额（环+双行概况 + 全宽周期明细，确保带鱼屏左列零截断） */
.gk-holo-ring-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 98px;
}
.gk-holo-ring-svg {
  width: 96px;
  height: 96px;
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
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}
.gk-holo-pool-details {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  min-width: 0;
}
.gk-holo-pool-detail-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-left: 8px;
  border-left: 2px solid var(--holo-cyan);
  min-width: 0;
}
.gk-holo-pool-detail-row.is-week {
  border-left-color: var(--holo-violet);
}
.gk-holo-pool-line {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 8px;
  border-left: 2px solid var(--holo-cyan);
  min-width: 0;
}
.gk-holo-pool-line.is-week {
  border-left-color: var(--holo-violet);
}
.gk-holo-pool-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.gk-holo-pool-head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.gk-holo-forecast-pill {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  max-width: 100%;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.32;
  white-space: normal;
  word-break: keep-all;
}
.gk-holo-forecast-pill.is-safe {
  color: var(--holo-emerald);
  background: rgba(52, 211, 153, 0.12);
  border: 1px solid rgba(52, 211, 153, 0.28);
}
.gk-holo-forecast-pill.is-over {
  color: var(--holo-amber);
  background: rgba(251, 113, 133, 0.14);
  border: 1px solid rgba(251, 113, 133, 0.36);
  box-shadow: 0 0 10px rgba(251, 113, 133, 0.18);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-forecast-pill.is-safe {
  color: #047857;
  background: rgba(16, 185, 129, 0.10);
  border-color: rgba(16, 185, 129, 0.30);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-forecast-pill.is-over {
  color: #BE123C;
  background: rgba(244, 63, 94, 0.10);
  border-color: rgba(244, 63, 94, 0.32);
}

/* 科技感近期 Tok 速率折线图 */
.gk-holo-vel-meta-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 5px;
  white-space: nowrap;
}
.gk-holo-vel-stats {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  white-space: nowrap;
}
.gk-holo-vel-unit-tabs {
  position: relative;
  z-index: 16;
  flex-shrink: 0;
  pointer-events: auto;
  transform: translateZ(14px);
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 1px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.34);
  border: 1px solid var(--holo-hairline);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-vel-unit-tabs {
  background: rgba(15, 23, 42, 0.06);
}
.gk-holo-vtab {
  position: relative;
  z-index: 2;
  pointer-events: auto;
  border: 1px solid transparent;
  background: transparent;
  color: var(--holo-ink-dim);
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 999px;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-vtab:hover {
  color: var(--holo-ink);
}
.gk-holo-vtab.is-on {
  color: #FFFFFF;
  background: linear-gradient(135deg, var(--holo-cyan), var(--holo-violet));
  border-color: rgba(255, 255, 255, 0.32);
  box-shadow: 0 0 8px var(--holo-cyan-soft);
}
.gk-holo-vel-stage {
  position: relative;
  height: 54px;
  border-top: 1px solid var(--holo-hairline);
  border-bottom: 1px solid var(--holo-hairline);
  background: radial-gradient(78% 85% at 50% 65%, rgba(56, 189, 248, 0.08), transparent 82%);
  overflow: hidden;
}
.gk-holo-vel-svg {
  display: block;
  width: 100%;
  height: 100%;
}
.gk-holo-vel-pulse {
  transform-box: fill-box;
  transform-origin: center;
  animation: gkHoloVelPulse 2.1s ease-in-out infinite;
}
@keyframes gkHoloVelPulse {
  0%, 100% { transform: scale(0.88); opacity: 0.22; }
  50% { transform: scale(1.42); opacity: 0.56; }
}
.gk-vel-hit-layer {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: stretch;
}
.gk-vel-hit-col {
  height: 100%;
  position: relative;
  cursor: crosshair;
  transition: background-color var(--gk-dur-fast, 160ms) ease;
}
.gk-vel-hit-col:hover {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.10), rgba(56, 189, 248, 0.14));
}
.gk-vel-hit-col:hover::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--holo-cyan);
  opacity: 0.72;
  pointer-events: none;
}
.gk-holo-vel-axis {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 11px;
  color: var(--holo-ink-dim);
}

/* 上下文健康度 + 离压缩余量 + 缓存省流（高清晰排版，零遮挡与零截断） */
.gk-holo-ctx-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.gk-holo-ctx-hero {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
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
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: 3px;
  align-items: center;
  height: 12px;
  padding: 2px 0;
  margin: 2px 0 4px;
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
.gk-holo-cache-toggle {
  appearance: none;
  background: transparent;
  border-top: none;
  border-right: none;
  border-bottom: none;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  padding-top: 2px;
  padding-bottom: 2px;
  padding-right: 4px;
  border-radius: 0 6px 6px 0;
  transition: background-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-cache-toggle:hover {
  background: rgba(52, 211, 153, 0.10);
}
.gk-holo-cache-head {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.gk-holo-cache-mode-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.14);
  color: var(--holo-emerald);
  border: 1px solid rgba(52, 211, 153, 0.30);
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

/* 每日用量活跃（周 / 月 / 3月 悬停光效无缝切换） */
.gk-holo-act-tools {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.gk-holo-range-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.34);
  border: 1px solid var(--holo-hairline);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-range-tabs {
  background: rgba(15, 23, 42, 0.06);
}
.gk-holo-rtab {
  position: relative;
  border: 1px solid transparent;
  background: transparent;
  color: var(--holo-ink-dim);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  padding: 4px 8px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-rtab:hover {
  color: var(--holo-ink);
}
.gk-holo-rtab.is-on {
  color: #FFFFFF;
  background: linear-gradient(135deg, var(--holo-cyan), var(--holo-violet));
  border-color: rgba(255, 255, 255, 0.34);
  box-shadow: 0 0 12px var(--holo-cyan-soft), 0 0 18px var(--holo-violet-soft), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  text-shadow: 0 1px 4px rgba(15, 23, 42, 0.42);
}
.gk-holo-rtab.is-on::after {
  content: '';
  position: absolute;
  left: 22%;
  right: 22%;
  bottom: -2px;
  height: 2px;
  border-radius: 999px;
  background: #FFFFFF;
  box-shadow: 0 0 8px var(--holo-cyan), 0 0 12px var(--holo-violet);
}
.gk-holo-act-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11px;
  color: var(--holo-ink-dim);
  margin-bottom: 5px;
}
/* 周视图：7 根发光能量柱（与月/3月严格等高 118px，切档零上下跳动） */
.gk-holo-week-bars {
  box-sizing: border-box;
  height: 118px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  padding: 8px 6px 6px;
  align-items: stretch;
  border-top: 1px solid var(--holo-hairline);
  border-bottom: 1px solid var(--holo-hairline);
  background: radial-gradient(75% 75% at 50% 60%, rgba(56, 189, 248, 0.07), transparent 84%);
}
.gk-holo-wbar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  cursor: pointer;
  min-width: 0;
}
.gk-holo-wbar-val {
  font-size: 11px;
  color: var(--holo-ink-sub);
  white-space: nowrap;
}
.gk-holo-wbar-col.is-today .gk-holo-wbar-val {
  color: var(--holo-ink);
  font-weight: 700;
}
.gk-holo-wbar-track {
  width: 100%;
  max-width: 24px;
  flex: 1 1 auto;
  min-height: 52px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.10);
  padding: 2px;
}
.gk-holo-wbar-fill {
  width: 100%;
  border-radius: 3px;
  transition: box-shadow var(--gk-dur-fast, 160ms) ease, opacity var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-wbar-col:hover .gk-holo-wbar-fill.is-lit {
  box-shadow: 0 0 16px var(--holo-cyan), inset 0 2px 0 #FFFFFF;
}
.gk-holo-wbar-fill.is-lit {
  box-shadow: 0 0 10px var(--holo-cyan-soft), inset 0 1.5px 0 rgba(255, 255, 255, 0.72);
}
.gk-holo-wbar-col.is-today .gk-holo-wbar-fill.is-lit {
  box-shadow: 0 0 14px var(--holo-violet-soft), 0 0 8px var(--holo-cyan-soft), inset 0 2px 0 #FFFFFF;
}
.gk-holo-wbar-day {
  font-size: 11px;
  font-weight: 600;
  color: var(--holo-ink-dim);
}
.gk-holo-wbar-col.is-today .gk-holo-wbar-day {
  color: var(--holo-cyan);
}
/* 月视图（默认）：30 根高清频谱能量柱（与周/3月严格等高 118px） */
.gk-holo-month-stage {
  box-sizing: border-box;
  height: 118px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0;
}
.gk-holo-month-bars {
  display: grid;
  grid-template-columns: repeat(30, minmax(0, 1fr));
  gap: 3px;
  flex: 1 1 auto;
  min-height: 82px;
  padding: 10px 6px 6px;
  align-items: end;
  border-top: 1px solid var(--holo-hairline);
  border-bottom: 1px solid var(--holo-hairline);
  background: radial-gradient(75% 70% at 50% 60%, rgba(56, 189, 248, 0.07), transparent 82%);
}
.gk-holo-mbar-col {
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  cursor: pointer;
}
.gk-holo-mbar-col:hover .gk-holo-mbar-fill {
  box-shadow: 0 0 12px var(--holo-cyan), inset 0 2px 0 #FFFFFF;
}
.gk-holo-mbar-fill {
  width: 100%;
  border-radius: 2px 2px 1px 1px;
  min-height: 3px;
  transition: box-shadow var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-mbar-fill.is-lit {
  box-shadow: 0 0 8px var(--holo-cyan-soft), inset 0 1px 0 rgba(255, 255, 255, 0.65);
}
.gk-holo-mbar-col.is-today .gk-holo-mbar-fill {
  box-shadow: 0 0 12px var(--holo-violet-soft), inset 0 2px 0 #FFFFFF;
}
.gk-holo-act-axis {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 5px;
  font-size: 11px;
  color: var(--holo-ink-dim);
}
.gk-holo-act-legend {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
}
.gk-holo-act-legend i {
  width: 7px;
  height: 7px;
  border-radius: 2px;
  display: inline-block;
}
/* 3月视图（13 周紧凑星阵，与周/月严格等高 118px） */
.gk-holo-terrain-stage {
  box-sizing: border-box;
  height: 118px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0;
}
.gk-holo-terrain-plane {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 3px;
  flex: 1 1 auto;
  align-content: center;
  padding: 5px 6px;
  border-top: 1px solid var(--holo-hairline);
  border-bottom: 1px solid var(--holo-hairline);
  background: radial-gradient(75% 70% at 50% 50%, rgba(56, 189, 248, 0.08), transparent 82%);
}
.gk-holo-terrain-plane.is-quarter {
  grid-template-columns: repeat(13, minmax(0, 1fr));
  gap: 4px;
}
.gk-holo-terrain-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
}
.gk-holo-star-node {
  position: relative;
  width: 11px;
  height: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-holo-star-node:hover {
  transform: scale(1.42);
}

/* ---------- 6. 范式 ① holo-cone（微曲带鱼屏全息显示器 + 3 列数据舱 + 破框立绘台） ---------- */
.gk-hc-stage {
  position: relative;
  padding: 2px 14px 6px;
  overflow: visible;
  perspective: 1200px;
  transform-style: preserve-3d;
}
.gk-holo-cone-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
  opacity: 0.48;
}
.gk-hc-layers {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transform-style: preserve-3d;
  transform: rotateX(var(--holo-rx, 0deg)) rotateY(var(--holo-ry, 0deg));
  transition: transform 190ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
/* Layer 0（-16px）：克制双焦点微光底色（保留 3D 视差景深基准，杜绝光污染） */
.gk-hc-curved-grid {
  position: absolute;
  inset: 8px 4px 10px;
  pointer-events: none;
  z-index: 0;
  border-radius: 0;
  background:
    radial-gradient(ellipse 46% 52% at 24% 34%, var(--holo-cyan-soft), transparent 72%),
    radial-gradient(ellipse 48% 54% at 74% 64%, var(--holo-violet-soft), transparent 74%);
  opacity: 0.12;
  -webkit-mask-image: radial-gradient(ellipse 86% 80% at 50% 50%, #000 56%, transparent 100%);
  mask-image: radial-gradient(ellipse 86% 80% at 50% 50%, #000 56%, transparent 100%);
  transform: translate3d(calc(var(--holo-px, 0) * -4px), calc(var(--holo-py, 0) * -3px), -16px);
  transition: transform 210ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-curved-grid {
  opacity: 0.09;
}
/* 上下极细 1px 青紫激光扫描光轨（强化带鱼屏无框显示器锚点） */
.gk-hc-curve-arc-top,
.gk-hc-curve-arc-bot {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 12px;
  pointer-events: none;
  overflow: visible;
  display: block;
  transform: translate3d(calc(var(--holo-px, 0) * -2px), calc(var(--holo-py, 0) * -1.5px), -8px);
  transition: transform 200ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hc-curve-arc-svg {
  width: 100%;
  height: 12px;
  display: block;
  overflow: visible;
}
/* 带鱼屏 3 列数据舱 + 最右侧破框 3D 立绘舞台 */
.gk-hc-deck {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) minmax(280px, 1.24fr) minmax(240px, 1.06fr);
  gap: 14px;
  align-items: stretch;
  transform-style: preserve-3d;
}
.gk-hc-deck.has-3d-stage {
  grid-template-columns: minmax(206px, 0.96fr) minmax(268px, 1.22fr) minmax(232px, 1.04fr) 138px;
  gap: 12px;
}
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-hc-deck.has-3d-stage {
  grid-template-columns: minmax(220px, 1fr) minmax(280px, 1.24fr) minmax(240px, 1.06fr);
}
#${PANEL_ID}[data-gk-td-layout="medium"] .gk-hc-deck,
#${PANEL_ID}[data-gk-td-layout="medium"] .gk-hc-deck.has-3d-stage {
  grid-template-columns: 1fr 1.12fr;
  gap: 12px;
}
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-deck,
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-deck.has-3d-stage {
  grid-template-columns: 1fr;
  gap: 10px;
}
/* Layer 1：微曲带鱼屏三轨（左翼 + 中枢 + 右翼） */
.gk-hc-wing-left {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 8px;
  transform-style: preserve-3d;
  transform-origin: right center;
  transform: rotateY(5deg) translateZ(8px);
  backface-visibility: hidden;
}
.gk-hc-wing-center {
  position: relative;
  z-index: 3;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 8px;
  padding-left: 12px;
  border-left: 1px solid var(--holo-hairline);
  transform-style: preserve-3d;
  transform: translateZ(4px);
}
.gk-hc-wing-right {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 8px;
  padding-left: 12px;
  border-left: 1px solid var(--holo-hairline);
  transform-style: preserve-3d;
  transform-origin: left center;
  transform: rotateY(-5deg) translateZ(8px);
  backface-visibility: hidden;
}
#${PANEL_ID}[data-gk-td-layout="medium"] .gk-hc-wing-right {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding-left: 0;
  padding-top: 8px;
  border-left: none;
  border-top: 1px solid var(--holo-hairline);
  transform: none;
}
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-wing-left,
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-wing-center,
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-wing-right {
  transform: none;
  padding-left: 0;
  border-left: none;
}
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-wing-center,
#${PANEL_ID}[data-gk-td-compact="1"] .gk-hc-wing-right {
  padding-top: 8px;
  border-top: 1px solid var(--holo-hairline);
}
/* 极轻透光学玻璃底 + 顶部细光边 + 角落微小定标线（去嵌套黑盒子边框，增强防透字衬底） */
.gk-hc-zone {
  position: relative;
  min-width: 0;
  padding: 6px 9px;
  border-radius: 6px;
  background: linear-gradient(180deg, rgba(56, 189, 248, 0.05) 0%, rgba(13, 19, 36, 0.56) 48%, rgba(10, 16, 34, 0.44) 100%);
  border: none;
  box-shadow: inset 0 1px 0 rgba(125, 211, 252, 0.20);
  transform-style: preserve-3d;
}
.gk-hc-zone::before,
.gk-hc-zone::after {
  content: "";
  position: absolute;
  top: 0;
  width: 9px;
  height: 9px;
  pointer-events: none;
  border-top: 1px solid rgba(125, 211, 252, 0.42);
}
.gk-hc-zone::before {
  left: 0;
  border-left: 1px solid rgba(125, 211, 252, 0.42);
  border-top-left-radius: 5px;
}
.gk-hc-zone::after {
  right: 0;
  border-right: 1px solid rgba(167, 139, 250, 0.38);
  border-top-right-radius: 5px;
}
.gk-hc-zone-full {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 6px;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-zone {
  background: linear-gradient(180deg, rgba(2, 132, 199, 0.05) 0%, rgba(255, 255, 255, 0.72) 100%);
  box-shadow: inset 0 1px 0 rgba(2, 132, 199, 0.20);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-zone::before {
  border-top-color: rgba(2, 132, 199, 0.38);
  border-left-color: rgba(2, 132, 199, 0.38);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-zone::after {
  border-top-color: rgba(99, 102, 241, 0.34);
  border-right-color: rgba(99, 102, 241, 0.34);
}
.gk-hc-wing-left .gk-hc-zone + .gk-hc-zone,
.gk-hc-wing-center .gk-hc-zone + .gk-hc-zone,
.gk-hc-wing-right .gk-hc-zone + .gk-hc-zone {
  margin-top: 0;
}
/* 带鱼屏三列紧凑排布：左翼(双池+光谱) · 中枢(猫脑+缓存) · 右翼(吞吐+活跃)，收敛总高 360~420px */
.gk-hc-stage .gk-holo-vel-stage {
  height: 36px;
}
.gk-hc-stage .gk-holo-vel-meta-row {
  margin-bottom: 3px;
}
.gk-hc-stage .gk-holo-speed-trio {
  gap: 5px;
  margin-top: 4px;
}
.gk-hc-stage .gk-holo-speed-foot {
  margin-top: 3px;
}
.gk-hc-stage .gk-holo-speed-split {
  margin-top: 3px;
  padding: 3px 6px;
}
.gk-hc-stage .gk-holo-act-summary {
  gap: 6px;
  margin-bottom: 3px;
}
.gk-hc-stage .gk-holo-week-bars,
.gk-hc-stage .gk-holo-month-stage,
.gk-hc-stage .gk-holo-terrain-stage {
  height: 58px;
}
.gk-hc-stage .gk-holo-week-bars {
  padding: 4px 4px 3px;
  gap: 4px;
}
.gk-hc-stage .gk-holo-wbar-track {
  min-height: 22px;
}
.gk-hc-stage .gk-holo-month-bars {
  min-height: 40px;
  padding: 5px 4px 3px;
  gap: 2px;
}
.gk-hc-stage .gk-holo-act-axis {
  margin-top: 2px;
}
.gk-hc-stage .gk-holo-terrain-plane {
  padding: 2px 4px;
  gap: 2px;
}
.gk-hc-stage .gk-holo-star-node {
  width: 8px;
  height: 8px;
}
.gk-hc-stage .gk-holo-spec-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.gk-hc-stage .gk-holo-spec-ray {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  grid-template-areas: "name beam val";
  align-items: center;
  gap: 6px;
  font-size: 11px;
}
.gk-hc-stage .gk-holo-spec-name {
  grid-area: name;
  min-width: 0;
  white-space: nowrap;
}
.gk-hc-stage .gk-holo-spec-val {
  grid-area: val;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}
.gk-hc-stage .gk-holo-spec-beam-wrap {
  grid-area: beam;
  height: 6px;
}
/* 双池同屏副池速览条、周期满额反推、速度星穹三列、主/子代理与三栏明账 */
.gk-holo-peer-pool {
  margin-top: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.06);
  border: none;
  border-top: 1px solid var(--holo-hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--holo-ink-sub);
  white-space: nowrap;
  min-width: 0;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-peer-pool {
  background: rgba(2, 132, 199, 0.06);
}
.gk-holo-peer-pool-btn {
  appearance: none;
  border: none;
  background: transparent;
  padding: 0;
  color: inherit;
  font: inherit;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-peer-pool-btn:hover {
  color: var(--holo-ink);
}
.gk-holo-est-full {
  color: var(--holo-cyan);
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.gk-holo-speed-trio {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 7px;
}
.gk-holo-speed-cell {
  min-width: 0;
  overflow: hidden;
  padding: 4px 6px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.30);
  border: none;
  border-top: 1px solid rgba(125, 211, 252, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-speed-cell {
  background: rgba(241, 245, 249, 0.65);
  border-top-color: rgba(2, 132, 199, 0.16);
}
.gk-holo-speed-k {
  font-size: 11px;
  color: var(--holo-ink-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gk-holo-speed-v {
  font-family: var(--holo-font-mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  color: var(--holo-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gk-holo-speed-sub {
  font-family: var(--holo-font-mono);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--holo-ink-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gk-holo-speed-foot {
  margin-top: 5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-family: var(--holo-font-mono);
  font-size: 11px;
  color: var(--holo-ink-dim);
}
.gk-holo-speed-split {
  margin-top: 4px;
  padding: 4px 7px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.26);
  border: none;
  border-top: 1px solid rgba(125, 211, 252, 0.14);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--holo-ink-sub);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-speed-split {
  background: rgba(241, 245, 249, 0.62);
  border-top-color: rgba(2, 132, 199, 0.14);
}
.gk-holo-ctx-comp {
  position: relative;
  z-index: 6;
  margin-top: 2px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.gk-holo-split-bar {
  height: 5px;
  border-radius: 999px;
  overflow: hidden;
  display: flex;
  background: rgba(148, 163, 184, 0.18);
}
.gk-holo-split-seg {
  height: 100%;
  display: block;
}
.gk-holo-split-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--holo-ink-sub);
}
.gk-holo-ledger-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 7px;
}
.gk-holo-ledger-4 {
  position: relative;
  z-index: 6;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.18fr) minmax(0, 0.82fr);
  gap: 5px;
  margin-top: 2px;
}
#${PANEL_ID}[data-gk-td-compact="1"] .gk-holo-ledger-4 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.gk-holo-ledger-cell {
  min-width: 0;
  padding: 4px 5px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.30);
  border: none;
  border-top: 1px solid rgba(125, 211, 252, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.gk-holo-ledger-cell .gk-holo-speed-k,
.gk-holo-ledger-cell .gk-holo-speed-v {
  overflow: visible;
  text-overflow: clip;
  white-space: nowrap;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-ledger-cell {
  background: rgba(241, 245, 249, 0.65);
  border-top-color: rgba(2, 132, 199, 0.16);
}
.gk-holo-agent-strip {
  position: relative;
  z-index: 6;
  margin-top: 2px;
  padding: 5px 7px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.30);
  border: none;
  border-top: 1px solid rgba(125, 211, 252, 0.16);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-agent-strip {
  background: rgba(241, 245, 249, 0.65);
  border-top-color: rgba(2, 132, 199, 0.16);
}
.gk-hc-stage .gk-holo-ring-wrap,
.gk-hc-stage .gk-holo-ctx-wrap,
.gk-hc-stage .gk-holo-ctx-hero,
.gk-hc-stage .gk-holo-terrain-stage {
  transform-style: preserve-3d;
}
.gk-hc-stage .gk-holo-terrain-plane {
  transform: translateZ(6px);
}
/* Layer 2（24px）：立体浮出核心指标层（大数字、双池干涉环、24 格脉冲分光刻度带） */
.gk-hc-stage .gk-holo-num-xl,
.gk-hc-stage .gk-holo-ring-svg,
.gk-hc-stage .gk-holo-ctx-segs {
  transform: translate3d(calc(var(--holo-px, 0) * 5px), calc(var(--holo-py, 0) * 4px), 24px);
  transition: transform 180ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hc-stage .gk-holo-ring-svg {
  filter: drop-shadow(0 10px 14px rgba(2, 6, 23, 0.44)) drop-shadow(0 0 10px var(--holo-cyan-soft));
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-stage .gk-holo-ring-svg {
  filter: drop-shadow(0 8px 12px rgba(15, 23, 42, 0.14)) drop-shadow(0 0 8px var(--holo-cyan-soft));
}
.gk-hc-stage .gk-holo-num-xl {
  text-shadow: none;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-stage .gk-holo-num-xl {
  text-shadow: none;
}
.gk-hc-stage .gk-holo-ctx-segs {
  filter: drop-shadow(0 6px 10px rgba(2, 6, 23, 0.34));
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-hc-stage .gk-holo-ctx-segs {
  filter: drop-shadow(0 4px 8px rgba(15, 23, 42, 0.10));
}
/* Layer 3（46px）：右侧专属破框裸眼 3D 全息立绘台（不遮挡任何数据文字，一键纯光学隐藏） */
.gk-holo-3d-stage {
  position: relative;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-height: 248px;
  padding: 0 4px 4px 12px;
  border-left: 1px solid var(--holo-hairline);
  pointer-events: none;
  overflow: visible;
  transform-style: preserve-3d;
  transform-origin: left center;
  transform: rotateY(-7deg) translateZ(14px);
}
#${PANEL_ID}[data-gk-td-layout="medium"] .gk-holo-3d-stage,
.gk-holo-3d-stage.is-empty,
.gk-holo-3d-stage.is-broken,
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-holo-3d-stage,
#${PANEL_ID}[data-gk-td-compact="1"] .gk-holo-3d-stage,
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-holo-ghost-wrap {
  display: none !important;
}
.gk-holo-3d-aura {
  position: absolute;
  left: 50%;
  bottom: 24px;
  width: 146px;
  height: 210px;
  margin-left: -68px;
  border-radius: 50%;
  background: radial-gradient(ellipse 62% 72% at 50% 54%, var(--holo-cyan-soft) 0%, var(--holo-violet-soft) 44%, transparent 76%);
  opacity: 0.42;
  transform: translate3d(calc(var(--holo-px, 0) * 5px), calc(var(--holo-py, 0) * 3px), 22px);
  transition: transform 200ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
  pointer-events: none;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-aura {
  opacity: 0.28;
}
/* 星轨光雕·纯光学全息立绘：暗色滤色透背+角色双色激光色散 / 浅色高对比深色线雕 */
.gk-hc-stage .gk-holo-3d-pop {
  position: relative;
  z-index: 4;
  width: 142px;
  height: 224px;
  margin-top: -4px;
  margin-right: 0;
  margin-bottom: -4px;
}
.gk-holo-3d-pop {
  position: relative;
  z-index: 4;
  width: 146px;
  height: 220px;
  margin-top: -8px;
  margin-right: 0;
  margin-bottom: -4px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: visible;
  transform-style: preserve-3d;
  transform: translate3d(calc(var(--holo-px, 0) * 11px), calc(var(--holo-py, 0) * 7px), 46px);
  transition: transform 170ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hc-stage .gk-holo-3d-img {
  width: 140px;
  height: 220px;
}
.gk-holo-3d-img {
  width: 144px;
  height: 216px;
  object-fit: contain;
  object-position: center bottom;
  display: block;
  user-select: none;
  mix-blend-mode: screen;
  opacity: 0.96;
  filter: drop-shadow(-1px 0 6px var(--ha-c1, var(--holo-cyan))) drop-shadow(1px 0 10px var(--ha-c2, var(--holo-violet)));
  animation: gkHoloGhostFloat 4.8s ease-in-out infinite;
  transition: opacity 220ms ease, filter 220ms ease;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-img {
  mix-blend-mode: normal;
  opacity: 0.92;
  filter: brightness(0.62) contrast(1.32) drop-shadow(0 0 6px var(--ha-c1, rgba(79, 70, 229, 0.36)));
}
.gk-holo-3d-scanline {
  position: absolute;
  inset: 8px 10px 12px;
  pointer-events: none;
  opacity: 0.16;
  border-radius: 999px;
  background: repeating-linear-gradient(180deg, transparent 0px, transparent 3px, rgba(103, 232, 249, 0.24) 3px, rgba(103, 232, 249, 0.24) 4px);
  mask-image: radial-gradient(ellipse 68% 82% at 50% 52%, #000 0%, rgba(0, 0, 0, 0.55) 60%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 68% 82% at 50% 52%, #000 0%, rgba(0, 0, 0, 0.55) 60%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-scanline {
  opacity: 0.08;
}
.gk-holo-3d-pedestal {
  position: relative;
  z-index: 2;
  width: 118px;
  height: 30px;
  margin-top: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-style: preserve-3d;
  transform: translate3d(calc(var(--holo-px, 0) * 4px), calc(var(--holo-py, 0) * 2px), 18px);
  transition: transform 190ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-holo-3d-pedestal-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.5px solid var(--ha-c1, var(--holo-cyan));
  background: radial-gradient(ellipse 68% 68% at 50% 50%, var(--holo-cyan-soft) 0%, var(--holo-violet-soft) 48%, transparent 78%);
  box-shadow: 0 0 16px var(--holo-cyan-soft), inset 0 0 10px var(--holo-violet-soft);
  transform: rotateX(68deg);
}
.gk-holo-3d-pedestal-ring::after {
  content: "";
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  border: 1px dashed var(--ha-c2, var(--holo-violet));
  opacity: 0.72;
  animation: gkHoloSpinSlow 16s linear infinite;
}
.gk-holo-3d-controls {
  position: relative;
  z-index: 5;
  margin-top: 4px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  pointer-events: auto;
  transform: translateZ(20px);
}
.gk-holo-3d-badge {
  position: relative;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: 0.02em;
  color: var(--holo-ink);
  background: rgba(8, 14, 30, 0.66);
  border: 1px solid var(--holo-cyan-soft);
  white-space: nowrap;
}
.gk-holo-3d-hide-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1;
  color: var(--holo-ink-sub);
  background: rgba(8, 14, 30, 0.56);
  border: 1px solid var(--holo-hairline);
  cursor: pointer;
  opacity: 0.72;
  transition: opacity 160ms ease, border-color 160ms ease, color 160ms ease, transform 160ms ease;
}
.gk-holo-3d-hide-btn:hover {
  opacity: 1;
  color: var(--holo-cyan);
  border-color: var(--holo-cyan-soft);
  transform: scale(1.06);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-badge {
  background: rgba(248, 251, 255, 0.88);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-hide-btn {
  background: rgba(248, 251, 255, 0.82);
}
.gk-holo-3d-restore-btn {
  position: absolute;
  right: 12px;
  bottom: 4px;
  z-index: 8;
  display: none;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--holo-ink-sub);
  background: rgba(8, 14, 30, 0.56);
  border: 1px solid var(--holo-hairline);
  cursor: pointer;
  opacity: 0.62;
  transition: opacity 160ms ease, border-color 160ms ease, color 160ms ease, transform 160ms ease;
}
#${PANEL_ID}[data-gk-pure-optics="1"]:not([data-gk-td-compact="1"]) .gk-holo-3d-restore-btn {
  display: inline-flex;
}
.gk-holo-3d-restore-btn:hover {
  opacity: 1;
  color: var(--holo-cyan);
  border-color: var(--holo-cyan-soft);
  transform: translateY(-1px);
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-3d-restore-btn {
  background: rgba(248, 251, 255, 0.86);
}
/* 兼容 holo-prism 四面晶棱锥内小虚影 */
.gk-holo-ghost-img {
  width: 66px;
  height: 99px;
  object-fit: contain;
  mix-blend-mode: screen;
  filter: drop-shadow(-1px 0 5px rgba(56, 189, 248, 0.56)) drop-shadow(1px 0 7px rgba(168, 85, 247, 0.48));
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.94) 0%, rgba(0, 0, 0, 0.84) 84%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.94) 0%, rgba(0, 0, 0, 0.84) 84%, transparent 100%);
  animation: gkHoloGhostFloat 4.8s ease-in-out infinite;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-ghost-img {
  mix-blend-mode: normal;
  filter: brightness(0.64) contrast(1.28) drop-shadow(0 0 6px rgba(79, 70, 229, 0.34));
}
.gk-hc-pedestal {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--holo-hairline);
  transform: translateZ(12px);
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
  height: 288px;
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
  height: 264px;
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
  z-index: 4;
  pointer-events: auto;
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
  .gk-hc-deck,
  .gk-hc-deck.has-3d-stage,
  .gk-hn-upper {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .gk-hc-wing-left,
  .gk-hc-wing-center,
  .gk-hc-wing-right {
    transform: none;
  }
  .gk-hc-wing-center,
  .gk-hc-wing-right {
    padding-left: 0;
    padding-top: 10px;
    border-left: none;
    border-top: 1px solid var(--holo-hairline);
  }
  .gk-holo-3d-stage {
    display: none;
  }
  .gk-hn-center {
    padding: 12px 0;
    border-left: none;
    border-right: none;
    border-top: 1px solid var(--holo-hairline);
    border-bottom: 1px solid var(--holo-hairline);
  }
}

#${PANEL_ID}[data-gk-td-vcompact="1"] {
  max-height: calc(100vh - 28px);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  border-radius: 0 !important;
  border: none !important;
  background: transparent !important;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: none !important;
  padding: 4px 12px 6px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"][data-gk-td-scheme="light"] {
  border: none !important;
  background: transparent !important;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
#${PANEL_ID}[data-gk-td-vcompact="1"]::before {
  inset: 0;
  border-radius: 0;
  background: linear-gradient(90deg, transparent 0%, rgba(8, 12, 24, 0.78) 6%, rgba(8, 12, 24, 0.95) 14%, rgba(8, 12, 24, 0.95) 86%, rgba(8, 12, 24, 0.78) 94%, transparent 100%);
  backdrop-filter: blur(26px) saturate(1.2);
  -webkit-backdrop-filter: blur(26px) saturate(1.2);
}
#${PANEL_ID}[data-gk-td-vcompact="1"][data-gk-td-scheme="light"]::before {
  background: linear-gradient(90deg, transparent 0%, rgba(248, 250, 255, 0.84) 6%, rgba(248, 250, 255, 0.96) 14%, rgba(248, 250, 255, 0.96) 86%, rgba(248, 250, 255, 0.84) 94%, transparent 100%);
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-holo-3d-pop {
  margin-top: -4px;
  margin-right: 0;
  margin-bottom: 0;
  width: 136px;
  height: 196px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-holo-3d-img {
  width: 134px;
  height: 192px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-holo-bar {
  padding: 4px 12px;
  gap: 8px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-stage {
  padding: 2px 12px 6px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-layers {
  gap: 4px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-curve-arc-top,
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-curve-arc-bot,
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-curve-arc-svg {
  height: 10px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-deck {
  gap: 10px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-wing-left,
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-wing-center,
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-wing-right {
  gap: 5px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-zone {
  padding: 6px 8px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-holo-ring-wrap {
  min-height: 88px;
  gap: 10px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-holo-ring-svg {
  width: 86px;
  height: 86px;
}
#${PANEL_ID}[data-gk-td-vcompact="1"] .gk-hc-pedestal {
  margin-top: 2px;
  padding-top: 6px;
}

/* ---------- 10.5 上下文构成透视模态窗 (#${INSPECTOR_MODAL_ID}) ---------- */
.gk-holo-pool-cycle {
  display: block;
  margin-top: 1px;
  font-size: 11px;
  color: var(--holo-ink-muted, var(--holo-ink-sub));
  opacity: 0.92;
}
#${INSPECTOR_MODAL_ID} {
  --holo-font-sans: 'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif;
  --holo-font-mono: 'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace;
  --holo-cyan: #38BDF8;
  --holo-violet: #A78BFA;
  --holo-emerald: #34D399;
  --holo-amber: #FBBF24;
  --holo-rose: #FB7185;
  --holo-ink: #F8FAFC;
  --holo-ink-sub: #94A3B8;
  --holo-hairline: rgba(148, 163, 184, 0.18);
  position: fixed;
  inset: 0;
  z-index: var(--gk-z-modal, 2147483640);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(2, 6, 23, 0.68);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overscroll-behavior: contain;
  font-family: var(--holo-font-sans);
  color: var(--holo-ink);
}
#${INSPECTOR_MODAL_ID}[data-gk-td-scheme="light"] {
  --holo-cyan: #0284C7;
  --holo-violet: #6366F1;
  --holo-emerald: #059669;
  --holo-amber: #D97706;
  --holo-rose: #E11D48;
  --holo-ink: #0F172A;
  --holo-ink-sub: #475569;
  --holo-hairline: rgba(15, 23, 42, 0.12);
  background: rgba(15, 23, 42, 0.36);
}
#${INSPECTOR_MODAL_ID}.is-open {
  display: flex;
  animation: gkHoloTipIn var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${INSPECTOR_MODAL_ID} .gk-ci-dialog {
  width: min(940px, 100%);
  max-height: min(86vh, 720px);
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  border: 1px solid rgba(125, 211, 252, 0.28);
  background: radial-gradient(ellipse 90% 80% at 20% 0%, rgba(14, 24, 52, 0.98) 0%, rgba(7, 13, 30, 0.98) 100%);
  box-shadow: 0 28px 64px -16px rgba(2, 6, 23, 0.78), 0 0 36px -12px rgba(56, 189, 248, 0.28);
  overflow: hidden;
  overscroll-behavior: contain;
  outline: none;
  animation: gkHoloStageEnter var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${INSPECTOR_MODAL_ID}[data-gk-td-scheme="light"] .gk-ci-dialog {
  border-color: rgba(2, 132, 199, 0.24);
  background: radial-gradient(ellipse 90% 80% at 20% 0%, rgba(248, 251, 255, 0.98) 0%, rgba(238, 246, 255, 0.98) 100%);
  box-shadow: 0 24px 56px -14px rgba(15, 23, 42, 0.24);
}
#${INSPECTOR_MODAL_ID} .gk-ci-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--holo-hairline);
}
#${INSPECTOR_MODAL_ID} .gk-ci-title-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-title {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.01em;
}
#${INSPECTOR_MODAL_ID} .gk-ci-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid rgba(56, 189, 248, 0.28);
  background: rgba(56, 189, 248, 0.12);
  color: var(--holo-cyan);
}
#${INSPECTOR_MODAL_ID} .gk-ci-pill.is-warn {
  border-color: rgba(251, 113, 133, 0.32);
  background: rgba(251, 113, 133, 0.12);
  color: var(--holo-rose);
}
#${INSPECTOR_MODAL_ID} .gk-ci-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-loading {
  padding: 44px 20px;
  text-align: center;
  font-size: 13px;
  color: var(--holo-ink-sub);
}
#${INSPECTOR_MODAL_ID} .gk-ci-body {
  display: grid;
  grid-template-columns: minmax(290px, 1.02fr) minmax(320px, 1.15fr);
  gap: 16px;
  padding: 14px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
@media (max-width: 780px) {
  #${INSPECTOR_MODAL_ID} .gk-ci-body {
    grid-template-columns: 1fr;
  }
}
#${INSPECTOR_MODAL_ID} .gk-ci-col-left,
#${INSPECTOR_MODAL_ID} .gk-ci-col-right {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-sec-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--holo-ink);
}
#${INSPECTOR_MODAL_ID} .gk-ci-spectrum {
  display: flex;
  height: 8px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--holo-hairline);
}
#${INSPECTOR_MODAL_ID} .gk-ci-seg {
  height: 100%;
  display: block;
}
#${INSPECTOR_MODAL_ID} .gk-ci-seg.is-rem {
  background: transparent;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 440px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 2px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-row,
#${INSPECTOR_MODAL_ID} .gk-ci-group-card {
  border-radius: 10px;
  border: 1px solid var(--holo-hairline);
  background: rgba(148, 163, 184, 0.05);
  padding: 6px 9px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-card {
  padding: 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-btn {
  appearance: none;
  width: 100%;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  padding: 6px 9px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-btn:hover {
  background: rgba(56, 189, 248, 0.06);
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
#${INSPECTOR_MODAL_ID} .gk-ci-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-item-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(167, 139, 250, 0.16);
  color: var(--holo-violet);
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-val {
  font-size: 11px;
  color: var(--holo-ink-sub);
}
#${INSPECTOR_MODAL_ID} .gk-ci-bar-track {
  position: relative;
  height: 4px;
  border-radius: 999px;
  background: var(--holo-hairline);
  overflow: hidden;
  margin-top: 4px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-group-btn .gk-ci-bar-track {
  margin-top: 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-bar-fill {
  position: absolute;
  inset: 0;
  transform-origin: left center;
  border-radius: 999px;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
#${INSPECTOR_MODAL_ID} .gk-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 240ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${INSPECTOR_MODAL_ID} .gk-collapse.is-open,
#${INSPECTOR_MODAL_ID} .gk-collapse[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}
#${INSPECTOR_MODAL_ID} .gk-collapse > .gk-collapse-inner {
  overflow: hidden;
  min-height: 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-drill-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 5px 9px 8px;
  border-top: 1px dashed var(--holo-hairline);
  max-height: 180px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
#${INSPECTOR_MODAL_ID} .gk-ci-drill-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  padding: 2px 0;
}
#${INSPECTOR_MODAL_ID} .gk-ci-drill-rank {
  color: var(--holo-ink-sub);
  font-size: 11px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-drill-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#${INSPECTOR_MODAL_ID} .gk-ci-drill-tok {
  color: var(--holo-cyan);
  font-weight: 600;
}
#${INSPECTOR_MODAL_ID} .gk-ci-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--holo-ink-sub);
}
#${INSPECTOR_MODAL_ID} .gk-ci-legend i {
  display: inline-block;
  width: 8px;
  height: 2.5px;
  margin-right: 4px;
  vertical-align: middle;
}
#${INSPECTOR_MODAL_ID} .gk-ci-readout {
  font-size: 11px;
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid var(--holo-hairline);
  background: rgba(56, 189, 248, 0.08);
  color: var(--holo-cyan);
}
#${INSPECTOR_MODAL_ID} .gk-ci-chart-wrap {
  border-radius: 12px;
  border: 1px solid var(--holo-hairline);
  background: rgba(148, 163, 184, 0.04);
  padding: 6px 8px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-trend-svg {
  width: 100%;
  height: auto;
  display: block;
}
#${INSPECTOR_MODAL_ID} .gk-ci-hit-rect {
  cursor: crosshair;
}
#${INSPECTOR_MODAL_ID} .gk-ci-metrics-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-metric-cell {
  border-radius: 9px;
  border: 1px solid var(--holo-hairline);
  background: rgba(148, 163, 184, 0.05);
  padding: 5px 7px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--holo-ink-sub);
}
#${INSPECTOR_MODAL_ID} .gk-ci-metric-cell strong {
  font-size: 12px;
  color: var(--holo-ink);
}
#${INSPECTOR_MODAL_ID} .gk-ci-comp-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 150px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
#${INSPECTOR_MODAL_ID} .gk-ci-comp-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 9px;
  border-radius: 9px;
  border: 1px solid rgba(251, 113, 133, 0.24);
  background: rgba(251, 113, 133, 0.06);
  font-size: 11px;
}
#${INSPECTOR_MODAL_ID} .gk-ci-comp-tag {
  color: var(--holo-rose);
  font-weight: 600;
}
#${INSPECTOR_MODAL_ID} .gk-ci-comp-freed {
  color: var(--holo-emerald);
  font-weight: 700;
}

#${PANEL_ID} .gk-holo-foot-slot:empty {
  display: none;
}
.gk-holo-foot-slot {
  position: relative;
  z-index: 20;
}
.gk-holo-foot-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 16px 5px;
  border-top: none;
}
.gk-holo-foot-meta {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gk-holo-foot-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.gk-holo-gear-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.gk-holo-gear-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--holo-hairline);
  background: rgba(15, 23, 42, 0.48);
  color: var(--holo-ink-sub);
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.25;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-gear-btn {
  background: rgba(241, 245, 249, 0.84);
}
.gk-holo-gear-btn:hover,
.gk-holo-gear-btn.is-open {
  color: var(--holo-ink);
  border-color: var(--holo-cyan);
  background: rgba(56, 189, 248, 0.16);
}
.gk-holo-gear-pop {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: var(--gk-z-popover, 2147483610);
  width: 210px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid var(--holo-surface-border);
  background: var(--holo-surface);
  box-shadow: var(--holo-surface-shadow);
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.gk-holo-gear-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--holo-ink);
}
.gk-holo-gear-opts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}
.gk-holo-gear-opt {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 8px;
  border: 1px solid var(--holo-hairline);
  background: rgba(148, 163, 184, 0.08);
  color: var(--holo-ink-dim);
  font-family: var(--holo-font-sans);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-gear-opt.is-on {
  color: var(--holo-ink);
  border-color: rgba(56, 189, 248, 0.48);
  background: rgba(56, 189, 248, 0.16);
}
.gk-holo-gear-opt.is-locked {
  opacity: 0.72;
  cursor: not-allowed;
}
.gk-holo-gear-chk {
  font-family: var(--holo-font-mono);
  font-size: 11px;
  color: var(--holo-cyan);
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
  #${INSPECTOR_MODAL_ID},
  #${INSPECTOR_MODAL_ID} *,
  #${TOOLTIP_ID} {
    animation: none !important;
    transition: none !important;
  }
  #${PANEL_ID} {
    --holo-rx: 0deg;
    --holo-ry: 0deg;
    --holo-px: 0;
    --holo-py: 0;
  }
  #${PANEL_ID}[data-gk-td-renderer="holo-cone"] .gk-holo-bar,
  .gk-hc-layers,
  .gk-hc-curved-grid,
  .gk-hc-curve-arc-top,
  .gk-hc-curve-arc-bot,
  .gk-hc-wing-left,
  .gk-hc-wing-center,
  .gk-hc-wing-right,
  .gk-hc-stage .gk-holo-terrain-plane,
  .gk-hc-stage .gk-holo-num-xl,
  .gk-hc-stage .gk-holo-ring-svg,
  .gk-hc-stage .gk-holo-ctx-segs,
  .gk-holo-3d-stage,
  .gk-holo-3d-aura,
  .gk-holo-3d-pop,
  .gk-holo-3d-pedestal,
  .gk-holo-3d-controls,
  .gk-holo-3d-badge,
  .gk-hc-pedestal {
    transform: none !important;
  }
}
html[data-gk-motion="off"] #${TRIGGER_ID} *,
html[data-gk-motion="off"] #${BEAM_CANVAS_ID},
html[data-gk-motion="off"] #${PANEL_ID},
html[data-gk-motion="off"] #${PANEL_ID} *,
html[data-gk-motion="off"] #${PIN_ID},
html[data-gk-motion="off"] #${PIN_ID} *,
html[data-gk-motion="off"] #${INSPECTOR_MODAL_ID},
html[data-gk-motion="off"] #${INSPECTOR_MODAL_ID} * {
  animation: none !important;
  transition: none !important;
}
html[data-gk-motion="off"] #${PANEL_ID} {
  --holo-rx: 0deg;
  --holo-ry: 0deg;
  --holo-px: 0;
  --holo-py: 0;
}
html[data-gk-motion="off"] #${PANEL_ID}[data-gk-td-renderer="holo-cone"] .gk-holo-bar,
html[data-gk-motion="off"] .gk-hc-layers,
html[data-gk-motion="off"] .gk-hc-curved-grid,
html[data-gk-motion="off"] .gk-hc-curve-arc-top,
html[data-gk-motion="off"] .gk-hc-curve-arc-bot,
html[data-gk-motion="off"] .gk-hc-wing-left,
html[data-gk-motion="off"] .gk-hc-wing-center,
html[data-gk-motion="off"] .gk-hc-wing-right,
html[data-gk-motion="off"] .gk-hc-stage .gk-holo-terrain-plane,
html[data-gk-motion="off"] .gk-hc-stage .gk-holo-num-xl,
html[data-gk-motion="off"] .gk-hc-stage .gk-holo-ring-svg,
html[data-gk-motion="off"] .gk-hc-stage .gk-holo-ctx-segs,
html[data-gk-motion="off"] .gk-holo-3d-stage,
html[data-gk-motion="off"] .gk-holo-3d-aura,
html[data-gk-motion="off"] .gk-holo-3d-pop,
html[data-gk-motion="off"] .gk-holo-3d-pedestal,
html[data-gk-motion="off"] .gk-holo-3d-controls,
html[data-gk-motion="off"] .gk-holo-3d-badge,
html[data-gk-motion="off"] .gk-hc-pedestal {
  transform: none !important;
}
`;
}
