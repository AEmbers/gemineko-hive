/**
 * @file Gemineko Hive 第 14 号槽位 `telemetry-deck` 全息光学样式底座。
 * 反胶囊底栏发射晶座、0 实心矩形背板全息舞台、3 套光学范式（holo-cone / holo-prism / holo-nebula）、
 * 锁相微缩浮标（Pin）与暗/浅双明暗光学物理样式。
 */

/**
 * 构建第 14 号槽位全息光学注入样式表。
 * @param {{
 *   TRIGGER_ID: string,
 *   PANEL_ID: string,
 *   PIN_ID: string,
 *   ARCHIVE_DRAWER_ID: string,
 *   TOOLTIP_ID: string,
 * }} ids
 * @returns {string}
 */
export function buildHoloOpticsCss(ids) {
  const { TRIGGER_ID, PANEL_ID, PIN_ID, ARCHIVE_DRAWER_ID, TOOLTIP_ID } = ids;
  return `
/* Gemineko Hive · Holographic Optical Telemetry Deck (holo-cone / holo-prism / holo-nebula) */
[data-gk-td-native-hidden="1"] {
  display: none !important;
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
  0%, 100% { opacity: 0.62; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.06); }
}
@keyframes gkHoloStageEnter {
  from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.95); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes gkHoloStageExit {
  from { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  to { opacity: 0; transform: translate3d(0, 12px, 0) scale(0.94); }
}
@keyframes gkHoloLaserSweep {
  0% { transform: translate3d(0, -100%, 0); opacity: 0; }
  18% { opacity: 0.92; }
  82% { opacity: 0.85; }
  100% { transform: translate3d(0, 260%, 0); opacity: 0; }
}
@keyframes gkHoloSyncRipple {
  0% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0.45); }
  70% { box-shadow: 0 0 0 8px rgba(56, 189, 248, 0); }
  100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0); }
}
@keyframes gkHoloGhostFloat {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -4px, 0); }
}
@keyframes gkHoloTipIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

html[data-gk-hidden="1"] #${TRIGGER_ID} *,
html[data-gk-hidden="1"] #${PANEL_ID} *,
html[data-gk-hidden="1"] #${PIN_ID} * {
  animation-play-state: paused !important;
}

/* ---------- 1. 反胶囊底栏微型发射晶座 (#${TRIGGER_ID}) ---------- */
#${TRIGGER_ID} {
  --holo-cyan: #38BDF8;
  --holo-violet: #A78BFA;
  --holo-magenta: #F472B6;
  --holo-amber: #F59E0B;
  --holo-rose: #FB7185;
  --holo-ink: #E0F2FE;
  --holo-ink-shadow: 0 0 8px rgba(56, 189, 248, 0.52);
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 4px;
  margin: 0 4px;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: var(--holo-ink);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  vertical-align: middle;
  overflow: visible;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] {
  --holo-cyan: #0284C7;
  --holo-violet: #6366F1;
  --holo-magenta: #C026D3;
  --holo-amber: #D97706;
  --holo-rose: #E11D48;
  --holo-ink: #1E1B4B;
  --holo-ink-shadow: 0 1px 0 rgba(255, 255, 255, 0.92), 0 0 8px rgba(14, 165, 233, 0.24);
}
#${TRIGGER_ID}:hover,
#${TRIGGER_ID}.is-open {
  transform: translateY(-1px);
}
#${TRIGGER_ID} .gk-td-trig-emitter {
  position: relative;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: visible;
}
#${TRIGGER_ID} .gk-td-trig-svg {
  width: 26px;
  height: 26px;
  display: block;
  overflow: visible;
  filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.42));
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), filter var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-svg {
  filter: drop-shadow(0 1px 3px rgba(14, 165, 233, 0.30));
}
#${TRIGGER_ID}:hover .gk-td-trig-svg,
#${TRIGGER_ID}.is-open .gk-td-trig-svg {
  transform: scale(1.08);
  filter: drop-shadow(0 0 9px rgba(125, 211, 252, 0.72));
}
#${TRIGGER_ID} .gk-td-trig-beam {
  position: absolute;
  left: 50%;
  bottom: 20px;
  width: 34px;
  height: 26px;
  pointer-events: none;
  transform-origin: center bottom;
  transform: translateX(-50%) scaleY(0.12);
  opacity: 0;
  background: conic-gradient(from 154deg at 50% 100%, transparent 0deg, rgba(56, 189, 248, 0.38) 18deg, rgba(167, 139, 250, 0.42) 32deg, transparent 52deg);
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${TRIGGER_ID}[data-gk-td-scheme="light"] .gk-td-trig-beam {
  background: conic-gradient(from 154deg at 50% 100%, transparent 0deg, rgba(2, 132, 199, 0.30) 18deg, rgba(99, 102, 241, 0.28) 32deg, rgba(217, 119, 6, 0.22) 44deg, transparent 52deg);
}
#${TRIGGER_ID}:hover .gk-td-trig-beam,
#${TRIGGER_ID}.is-open .gk-td-trig-beam {
  transform: translateX(-50%) scaleY(1);
  opacity: 0.92;
}
#${TRIGGER_ID} .gk-td-trig-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  letter-spacing: -0.02em;
  color: var(--holo-ink);
  text-shadow: var(--holo-ink-shadow);
}
#${TRIGGER_ID}.is-alert .gk-td-trig-num {
  color: var(--holo-rose);
}
#${TRIGGER_ID}.is-alert .gk-td-trig-svg {
  animation: gkHoloPhasePulse 1.5s ease-in-out infinite;
}
#${TRIGGER_ID}.is-streaming .gk-holo-spin {
  transform-origin: 14px 14px;
  animation: gkHoloSpinSlow 2.6s linear infinite;
}
#${TRIGGER_ID} .gk-td-offline-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--holo-amber);
  box-shadow: 0 0 6px var(--holo-amber);
  flex-shrink: 0;
}

/* ---------- 2. 光学色彩变量（暗色相干激光 vs 浅色雪泉棱镜彩虹箔） ---------- */
#${PANEL_ID},
#${PIN_ID},
#${ARCHIVE_DRAWER_ID} {
  --holo-cyan: #38BDF8;
  --holo-cyan-soft: rgba(56, 189, 248, 0.36);
  --holo-violet: #A78BFA;
  --holo-violet-soft: rgba(167, 139, 250, 0.34);
  --holo-emerald: #34D399;
  --holo-amber: #FBBF24;
  --holo-rose: #FB7185;
  --holo-ink: #F0F9FF;
  --holo-ink-sub: rgba(186, 230, 253, 0.78);
  --holo-ink-dim: rgba(148, 163, 184, 0.72);
  --holo-text-halo: 0 0 10px rgba(6, 12, 28, 0.95), 0 0 18px rgba(56, 189, 248, 0.28);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.65) 24%, rgba(196, 181, 253, 0.78) 52%, rgba(244, 114, 182, 0.55) 78%, transparent 100%);
  --holo-mist: radial-gradient(66% 62% at 50% 50%, rgba(6, 11, 28, 0.84) 0%, rgba(10, 16, 38, 0.66) 54%, rgba(8, 14, 34, 0.22) 82%, transparent 100%);
  --holo-prism-facet: linear-gradient(155deg, rgba(10, 18, 42, 0.68) 0%, rgba(22, 18, 56, 0.52) 52%, rgba(10, 26, 48, 0.60) 100%);
  --holo-prism-edge: rgba(125, 211, 252, 0.54);
  --holo-prism-chroma: inset 1px 0 0 rgba(56, 189, 248, 0.52), inset -1px 0 0 rgba(192, 132, 252, 0.48), 0 0 24px -8px rgba(56, 189, 248, 0.34);
  --holo-btn-hover: rgba(56, 189, 248, 0.18);
  --holo-btn-active: linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(167, 139, 250, 0.28));
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  color: var(--holo-ink);
  box-sizing: border-box;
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
  --holo-cyan-soft: rgba(2, 132, 199, 0.30);
  --holo-violet: #6366F1;
  --holo-violet-soft: rgba(99, 102, 241, 0.28);
  --holo-emerald: #059669;
  --holo-amber: #D97706;
  --holo-rose: #E11D48;
  --holo-ink: #1E1B4B;
  --holo-ink-sub: rgba(30, 41, 59, 0.84);
  --holo-ink-dim: rgba(71, 85, 105, 0.80);
  --holo-text-halo: 0 1px 0 rgba(255, 255, 255, 0.96), 0 0 12px rgba(255, 255, 255, 0.92);
  --holo-rail: linear-gradient(90deg, transparent 2%, rgba(2, 132, 199, 0.62) 22%, rgba(255, 255, 255, 0.98) 48%, rgba(124, 58, 237, 0.56) 72%, rgba(217, 119, 6, 0.44) 88%, transparent 98%);
  --holo-mist: radial-gradient(68% 64% at 50% 50%, rgba(250, 252, 255, 0.90) 0%, rgba(238, 245, 255, 0.74) 54%, rgba(245, 240, 255, 0.28) 82%, transparent 100%);
  --holo-prism-facet: linear-gradient(142deg, rgba(255, 255, 255, 0.78) 0%, rgba(224, 242, 254, 0.62) 38%, rgba(243, 232, 255, 0.60) 70%, rgba(254, 243, 199, 0.48) 100%);
  --holo-prism-edge: rgba(2, 132, 199, 0.46);
  --holo-prism-chroma: inset 1.5px 0 0 rgba(14, 165, 233, 0.55), inset -1.5px 0 0 rgba(139, 92, 246, 0.50), inset 0 1.5px 0 rgba(255, 255, 255, 0.95), inset 0 -1.5px 0 rgba(245, 158, 11, 0.34), 0 14px 30px -14px rgba(14, 165, 233, 0.28);
  --holo-btn-hover: rgba(14, 165, 233, 0.14);
  --holo-btn-active: linear-gradient(135deg, rgba(14, 165, 233, 0.20), rgba(139, 92, 246, 0.18), rgba(245, 158, 11, 0.14));
}
#${PANEL_ID}[data-gk-td-offline="1"],
#${PIN_ID}[data-gk-td-offline="1"] {
  --holo-cyan: #F59E0B;
  --holo-cyan-soft: rgba(245, 158, 11, 0.34);
  --holo-violet: #D97706;
  --holo-violet-soft: rgba(217, 119, 6, 0.28);
  --holo-rail: linear-gradient(90deg, transparent 0%, rgba(245, 158, 11, 0.72) 28%, rgba(253, 224, 71, 0.80) 52%, rgba(217, 119, 6, 0.60) 78%, transparent 100%);
}

/* ---------- 3. 无框全息主舞台 (#${PANEL_ID} · 0 实心矩形背板 / 0 全屏黑幕) ---------- */
#${PANEL_ID} {
  --holo-origin-x: 50%;
  --holo-rx: 0deg;
  --holo-ry: 0deg;
  position: fixed;
  z-index: var(--gk-z-popover, 2147483610);
  width: min(820px, calc(100vw - 24px));
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  background: transparent;
  border: none;
  border-radius: 0;
  box-shadow: none;
  padding: 6px 8px 4px;
  display: none;
  pointer-events: auto;
  perspective: 1180px;
  transform-origin: var(--holo-origin-x) bottom;
}
#${PANEL_ID}.is-open {
  display: block;
  animation: gkHoloStageEnter var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${PANEL_ID}.is-closing {
  display: block;
  pointer-events: none;
  animation: gkHoloStageExit 180ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${PANEL_ID}::before {
  content: "";
  position: absolute;
  inset: -10px -14px;
  pointer-events: none;
  z-index: 0;
  background: var(--holo-mist);
  backdrop-filter: blur(8px) saturate(125%);
  -webkit-backdrop-filter: blur(8px) saturate(125%);
  mask-image: radial-gradient(72% 68% at 50% 50%, #000 44%, rgba(0, 0, 0, 0.68) 70%, transparent 100%);
  -webkit-mask-image: radial-gradient(72% 68% at 50% 50%, #000 44%, rgba(0, 0, 0, 0.68) 70%, transparent 100%);
}
.gk-holo-bar-slot,
.gk-holo-body-slot {
  position: relative;
  z-index: 2;
}

/* 顶部极简悬浮光束工具条（无盒子、纯激光底线） */
.gk-holo-bar {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 10px 7px;
  margin-bottom: 4px;
  text-shadow: var(--holo-text-halo);
}
.gk-holo-bar::after {
  content: "";
  position: absolute;
  left: 4%;
  right: 4%;
  bottom: 0;
  height: 1px;
  background: var(--holo-rail);
  pointer-events: none;
}
.gk-holo-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--holo-ink);
}
.gk-holo-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
  color: var(--holo-cyan);
  border-left: 1.5px solid var(--holo-cyan);
  background: transparent;
}
.gk-holo-tag.is-warn {
  color: var(--holo-rose);
  border-left-color: var(--holo-rose);
}
.gk-holo-tag.is-offline {
  color: var(--holo-amber);
  border-left-color: var(--holo-amber);
}
.gk-holo-tools {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}
.gk-holo-btn {
  appearance: none;
  position: relative;
  border: none;
  border-bottom: 1.5px solid transparent;
  background: transparent;
  color: var(--holo-ink-sub);
  padding: 4px 7px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.15;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  border-radius: 4px;
  text-shadow: var(--holo-text-halo);
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-btn:hover {
  color: var(--holo-ink);
  background: var(--holo-btn-hover);
  border-bottom-color: var(--holo-cyan);
  transform: translateY(-1px);
}
.gk-holo-btn.is-active {
  color: var(--holo-ink);
  background: var(--holo-btn-active);
  border-bottom-color: var(--holo-cyan);
}
.gk-holo-btn.is-sync-pulse {
  color: var(--holo-cyan);
  border-bottom-color: var(--holo-cyan);
  border-radius: 999px;
  padding: 4px 10px;
  background: rgba(56, 189, 248, 0.14);
  animation: gkHoloSyncRipple 2.1s ease-in-out infinite;
}
.gk-holo-sep {
  width: 1px;
  height: 13px;
  background: var(--holo-cyan-soft);
  margin: 0 2px;
  opacity: 0.55;
}

/* 共享光学几何数据组件（0 盒子、0 传统进度条） */
.gk-holo-kicker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--holo-cyan);
  text-shadow: var(--holo-text-halo);
  margin-bottom: 5px;
}
.gk-holo-gtabs {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.gk-holo-gtab {
  appearance: none;
  border: none;
  border-bottom: 1.5px solid transparent;
  background: transparent;
  color: var(--holo-ink-dim);
  padding: 2px 5px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
.gk-holo-gtab:hover,
.gk-holo-gtab.is-on {
  color: var(--holo-ink);
  border-bottom-color: var(--holo-cyan);
}
.gk-holo-num-xl {
  font-size: 24px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  color: var(--holo-ink);
  text-shadow: var(--holo-text-halo);
}
.gk-holo-num-md {
  font-size: 15px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--holo-ink);
  text-shadow: var(--holo-text-halo);
}
.gk-holo-sub {
  font-size: 10.5px;
  color: var(--holo-ink-sub);
  text-shadow: var(--holo-text-halo);
}

/* 干涉环 SVG */
.gk-holo-ring-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}
.gk-holo-ring-svg {
  width: 124px;
  height: 124px;
  flex-shrink: 0;
  overflow: visible;
}
.gk-holo-ring-svg .gk-holo-phase-drift {
  transform-origin: 64px 64px;
  animation: gkHoloSpinSlow 16s linear infinite;
}
.gk-holo-ring-svg .gk-holo-phase-rev {
  transform-origin: 64px 64px;
  animation: gkHoloSpinRev 22s linear infinite;
}
.gk-holo-pool-col {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  flex: 1 1 auto;
}
.gk-holo-pool-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-left: 8px;
  border-left: 2px solid var(--holo-cyan);
}
.gk-holo-pool-line.is-week {
  border-left-color: var(--holo-violet);
}

/* 棱镜分光折射束 SVG */
.gk-holo-prism-svg {
  width: 100%;
  height: 112px;
  display: block;
  overflow: visible;
}

/* 5 角色光谱轨道（纯激光波长射线，无列表/无矩形条） */
.gk-holo-spec-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.gk-holo-spec-ray {
  display: grid;
  grid-template-columns: 78px 1fr 56px;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  text-shadow: var(--holo-text-halo);
}
.gk-holo-spec-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 800;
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
  background: var(--holo-cyan-soft);
  opacity: 0.35;
}
.gk-holo-spec-laser {
  position: relative;
  width: 100%;
  height: 3px;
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
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  color: var(--holo-ink-sub);
  white-space: nowrap;
}

/* 18 周 3D 全息星云地形 */
.gk-holo-terrain-stage {
  perspective: 680px;
  padding: 6px 2px 2px;
}
.gk-holo-terrain-plane {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 3px;
  transform: rotateX(40deg) rotateZ(-4deg);
  transform-style: preserve-3d;
  padding: 8px 6px 6px;
  background: radial-gradient(75% 70% at 50% 55%, rgba(56, 189, 248, 0.12), transparent 80%);
  border-top: 1px solid var(--holo-cyan-soft);
  border-bottom: 1px solid var(--holo-violet-soft);
}
.gk-holo-terrain-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  transform-style: preserve-3d;
}
.gk-holo-star-node {
  position: relative;
  width: 13px;
  height: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transform-style: preserve-3d;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-holo-star-node:hover {
  transform: translateZ(14px) scale(1.45);
}
.gk-holo-star-stem {
  position: absolute;
  bottom: 50%;
  left: 50%;
  width: 1.5px;
  transform-origin: bottom center;
  transform: translateX(-50%) rotateX(-90deg);
  pointer-events: none;
}

/* ---------- 4. 范式 ① holo-cone（光锥悬浮投影仪 · Canvas 体积光锥 + 3 层 Z 景深视差） ---------- */
.gk-hc-stage {
  position: relative;
  min-height: 410px;
  padding: 8px 14px 44px;
  perspective: 1120px;
  overflow: visible;
}
.gk-hc-stage::before {
  content: "";
  position: absolute;
  inset: -6px 0 10px 0;
  pointer-events: none;
  background: var(--holo-mist);
  z-index: 0;
}
.gk-holo-cone-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
}
.gk-hc-layers {
  position: relative;
  z-index: 2;
  transform-style: preserve-3d;
  transform: rotateX(var(--holo-rx, 0deg)) rotateY(var(--holo-ry, 0deg));
  transition: transform 180ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
  display: flex;
  flex-direction: column;
  gap: 14px;
}
/* 背光层：低干扰猫娘全息扫描线虚影 */
.gk-hc-layer-back {
  position: absolute;
  right: 12px;
  bottom: 8px;
  width: 148px;
  height: 148px;
  pointer-events: none;
  transform: translateZ(-34px);
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-hc-layer-back,
#${PANEL_ID}[data-gk-pure-optics="1"] .gk-holo-ghost-wrap {
  display: none !important;
}
.gk-holo-ghost-img {
  width: 138px;
  height: 138px;
  object-fit: contain;
  opacity: 0.24;
  filter: hue-rotate(12deg) saturate(1.25) drop-shadow(0 0 10px rgba(56, 189, 248, 0.55));
  mask-image: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.92) 0px, rgba(0, 0, 0, 0.92) 2px, rgba(0, 0, 0, 0.28) 2px, rgba(0, 0, 0, 0.28) 4px);
  -webkit-mask-image: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.92) 0px, rgba(0, 0, 0, 0.92) 2px, rgba(0, 0, 0, 0.28) 2px, rgba(0, 0, 0, 0.28) 4px);
  animation: gkHoloGhostFloat 4.6s ease-in-out infinite;
}
#${PANEL_ID}[data-gk-td-scheme="light"] .gk-holo-ghost-img {
  opacity: 0.22;
  filter: saturate(0.95) drop-shadow(0 0 8px rgba(14, 165, 233, 0.36));
}

/* 前景层：双池激光干涉环 + 棱镜分光束 */
.gk-hc-layer-front {
  position: relative;
  z-index: 4;
  transform: translateZ(32px);
  display: grid;
  grid-template-columns: 1.08fr 1fr;
  gap: 18px;
  padding: 6px 8px;
}
/* 中景层：18 周 3D 星云地形 + 5 角色光谱轨道 */
.gk-hc-layer-mid {
  position: relative;
  z-index: 3;
  transform: translateZ(6px);
  display: grid;
  grid-template-columns: 1.18fr 0.92fr;
  gap: 18px;
  padding: 4px 8px;
}
.gk-hc-zone {
  position: relative;
  padding: 6px 10px;
  border-top: 1px solid var(--holo-cyan-soft);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.gk-hc-zone::before,
.gk-hc-zone::after {
  content: "";
  position: absolute;
  top: -1px;
  width: 10px;
  height: 10px;
  pointer-events: none;
}
.gk-hc-zone::before {
  left: 0;
  border-top: 1.5px solid var(--holo-cyan);
  border-left: 1.5px solid var(--holo-cyan);
}
.gk-hc-zone::after {
  right: 0;
  border-top: 1.5px solid var(--holo-violet);
  border-right: 1.5px solid var(--holo-violet);
}
.gk-hc-pedestal {
  position: relative;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
}
.gk-hc-comment {
  max-width: 92%;
  font-size: 11px;
  line-height: 1.4;
  text-align: center;
  color: var(--holo-ink-sub);
  text-shadow: var(--holo-text-halo);
  padding: 2px 12px;
  border-left: 1.5px solid var(--holo-cyan-soft);
  border-right: 1.5px solid var(--holo-violet-soft);
}
.gk-hc-emitter-base {
  width: 136px;
  height: 22px;
  display: block;
  overflow: visible;
}

/* ---------- 5. 范式 ② holo-prism（佩珀尔全息四面晶棱锥 · 拖拽/滚轮旋转切面） ---------- */
.gk-hp-stage {
  position: relative;
  min-height: 416px;
  padding: 8px 10px 10px;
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
.gk-hp-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: var(--holo-mist);
  z-index: 0;
}
.gk-hp-viewport {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 318px;
  perspective: 1180px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}
.gk-hp-pyramid-core {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 240px;
  height: 240px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 1;
  opacity: 0.78;
}
.gk-hp-carousel {
  position: relative;
  z-index: 2;
  width: min(460px, 86%);
  height: 266px;
  transform-style: preserve-3d;
  transform: translateZ(-220px) rotateY(var(--prism-rot, 0deg));
  transition: transform var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hp-stage.is-dragging .gk-hp-carousel {
  transition: none;
}
.gk-hp-facet {
  position: absolute;
  inset: 0;
  padding: 14px 18px;
  clip-path: polygon(4% 0%, 96% 0%, 100% 10%, 97% 100%, 3% 100%, 0% 10%);
  background: var(--holo-prism-facet);
  border-top: 1.5px solid var(--holo-prism-edge);
  border-bottom: 1.5px solid var(--holo-violet-soft);
  box-shadow: var(--holo-prism-chroma);
  backdrop-filter: blur(12px) saturate(155%);
  -webkit-backdrop-filter: blur(12px) saturate(155%);
  opacity: 0.28;
  transition: opacity var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), filter var(--gk-dur-slow, 280ms) ease;
  backface-visibility: visible;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.gk-hp-facet[data-facet-idx="0"] { transform: rotateY(0deg) translateZ(238px); }
.gk-hp-facet[data-facet-idx="1"] { transform: rotateY(90deg) translateZ(238px); }
.gk-hp-facet[data-facet-idx="2"] { transform: rotateY(180deg) translateZ(238px); }
.gk-hp-facet[data-facet-idx="3"] { transform: rotateY(270deg) translateZ(238px); }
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
  opacity: 0.04;
  pointer-events: none;
}
.gk-hp-facet.is-back > * {
  visibility: hidden;
}
.gk-hp-reflection {
  position: relative;
  z-index: 2;
  width: min(360px, 78%);
  height: 28px;
  margin-top: -12px;
  pointer-events: none;
  background: radial-gradient(50% 65% at 50% 30%, var(--holo-cyan-soft) 0%, var(--holo-violet-soft) 42%, transparent 80%);
  opacity: 0.56;
  transform: scaleY(0.65);
}
.gk-hp-controls {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 4px;
}
.gk-hp-dot {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--holo-ink-sub);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  border-bottom: 1.5px solid transparent;
  text-shadow: var(--holo-text-halo);
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-hp-dot:hover {
  color: var(--holo-ink);
  transform: translateY(-1px);
}
.gk-hp-dot.is-active {
  color: var(--holo-cyan);
  border-bottom-color: var(--holo-cyan);
}
.gk-hp-dot-gem {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  border: 1.5px solid var(--holo-cyan-soft);
  transition: background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) ease;
}
.gk-hp-dot.is-active .gk-hp-dot-gem {
  background: var(--holo-cyan);
  border-color: var(--holo-ink);
  transform: rotate(45deg) scale(1.22);
}

/* ---------- 6. 范式 ③ holo-nebula（激光干涉星云场 · 纯空间几何 + 激光牵引直连读数） ---------- */
.gk-hn-stage {
  position: relative;
  min-height: 416px;
  padding: 8px 10px 10px;
  overflow: visible;
}
.gk-hn-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: var(--holo-mist);
  z-index: 0;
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
  grid-template-columns: 1fr 1.08fr 1fr;
  gap: 12px;
  align-items: center;
}
.gk-hn-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.gk-hn-wing-left,
.gk-hn-wing-right {
  position: relative;
  padding: 4px 6px;
}
.gk-hn-field-wrap {
  position: relative;
  z-index: 2;
  margin-top: 10px;
  padding: 6px 8px 4px;
}
.gk-hn-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.gk-hn-reticle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 2px 10px;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--holo-ink);
  border-left: 2px solid var(--holo-cyan);
  border-right: 2px solid var(--holo-violet);
  text-shadow: var(--holo-text-halo);
  min-height: 22px;
}
.gk-hn-cloud {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 4px;
  padding: 6px 4px;
  perspective: 720px;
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
  transform: scale(1.52);
}

/* 激光扫频加载态（无灰框骨架） */
.gk-holo-loading {
  position: relative;
  min-height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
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

/* ---------- 7. 锁相微缩浮标 (#${PIN_ID} · 无框、可拖拽、不挡输入区) ---------- */
#${PIN_ID} {
  position: fixed;
  z-index: var(--gk-z-drawer, 2147483600);
  display: none;
  align-items: center;
  gap: 8px;
  padding: 5px 10px 5px 7px;
  background: transparent;
  border: none;
  border-bottom: 1.5px solid var(--holo-cyan-soft);
  box-shadow: none;
  cursor: move;
  user-select: none;
  touch-action: none;
  text-shadow: var(--holo-text-halo);
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease;
}
#${PIN_ID}::before {
  content: "";
  position: absolute;
  inset: -6px -10px;
  pointer-events: none;
  background: var(--holo-mist);
  z-index: -1;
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
  gap: 2px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.gk-pin-ray {
  width: 58px;
  height: 3px;
  background: var(--holo-cyan-soft);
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
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
}
.gk-pin-close:hover {
  color: var(--holo-rose);
}

/* ---------- 8. 档案馆抽屉 & 悬浮光学 Tooltip ---------- */
#${ARCHIVE_DRAWER_ID} {
  position: fixed;
  top: 44px;
  right: 12px;
  bottom: 12px;
  width: min(560px, calc(100vw - 48px));
  z-index: var(--gk-z-drawer, 2147483600);
  border-radius: 14px;
  background: rgba(10, 14, 34, 0.94);
  border: 1px solid var(--holo-cyan-soft);
  box-shadow: 0 24px 56px -18px rgba(2, 6, 23, 0.72);
  display: none;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
}
#${ARCHIVE_DRAWER_ID}[data-gk-td-scheme="light"] {
  background: rgba(248, 251, 255, 0.96);
  box-shadow: 0 20px 46px -16px rgba(14, 165, 233, 0.24);
}
#${ARCHIVE_DRAWER_ID}.is-open {
  display: flex;
  animation: gkHoloStageEnter var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
.gk-td-drawer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--holo-cyan-soft);
  font-size: 12px;
  font-weight: 800;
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
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(8, 14, 34, 0.94);
  border-left: 2px solid #38BDF8;
  border-right: 1px solid rgba(167, 139, 250, 0.45);
  color: #F0F9FF;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.44);
  display: none;
  width: max-content;
  max-width: min(320px, calc(100vw - 16px));
  white-space: normal;
  animation: gkHoloTipIn var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#${TOOLTIP_ID}[data-gk-td-scheme="light"] {
  background: rgba(255, 255, 255, 0.96);
  border-left-color: #0284C7;
  border-right-color: rgba(99, 102, 241, 0.40);
  color: #1E1B4B;
  box-shadow: 0 10px 24px rgba(14, 165, 233, 0.22);
}

@media (max-width: 720px) {
  .gk-hc-layer-front,
  .gk-hc-layer-mid,
  .gk-hn-upper {
    grid-template-columns: 1fr;
  }
}

/* ---------- 9. 减弱动态完整降级（静态高清全息切片） ---------- */
@media (prefers-reduced-motion: reduce) {
  #${TRIGGER_ID},
  #${TRIGGER_ID} *,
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
