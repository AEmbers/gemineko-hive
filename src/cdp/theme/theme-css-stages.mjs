/**
 * @file 宿主主题静态 CSS（Part B）：首页 5 角色迎宾舞台、提问舞台、壁纸星尘雨、光学高定模式、极光与动态字号缩放样式。
 */

/**
 * 返回宿主主题舞台与视觉效果 CSS 片段（原 L1747~L3515）。
 * @returns {string}
 */
export function buildThemeCssStagesSnippet() {
  return `/* === 7. 空白首页 5 角色迎宾彩蛋舞台 === */
#\${HOME_STAGE_ID} {
  position: relative;
  width: 100%;
  max-width: min(720px, 100%);
  align-self: center;
  flex-shrink: 0;
  margin: 0 auto 14px;
  padding: 12px 16px 10px;
  border-radius: var(--nux-radius-xl, 18px);
  background: color-mix(in srgb, var(--glass, rgba(255,255,255,0.88)) 86%, var(--gk-role-primary) 14%);
  background-image: var(--gk-surface-sheen);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 36%, var(--glass-border));
  box-shadow: inset 0 1px 0 var(--gk-specular), 0 14px 34px -12px var(--gk-role-glow);
  backdrop-filter: blur(12px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  z-index: 4;
  user-select: none;
}
#\${HOME_STAGE_ID} .gk-home-stage-head {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
#\${HOME_STAGE_ID} .gk-home-head-actions {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#\${HOME_STAGE_ID} .gk-home-theme-btn,
#\${HOME_STAGE_ID} .gk-home-store-btn {
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent);
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--card));
  color: var(--gk-role-primary, #8b5cf6);
  border-radius: 999px;
  padding: 2px 9px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.16s var(--gk-ease-spring), background-color 0.16s ease, box-shadow 0.16s ease;
}
#\${HOME_STAGE_ID} .gk-home-store-btn {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 20%, var(--card)), color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 16%, var(--card)));
  border-color: color-mix(in srgb, var(--gk-role-primary) 46%, transparent);
  box-shadow: 0 4px 12px -6px var(--gk-role-glow);
}
#\${HOME_STAGE_ID} .gk-home-theme-btn:hover,
#\${HOME_STAGE_ID} .gk-home-store-btn:hover {
  transform: scale(1.04);
  background: color-mix(in srgb, var(--gk-role-primary) 22%, var(--card));
}
@media (max-width: 680px) {
  #\${HOME_STAGE_ID} .gk-home-stage-head {
    flex-wrap: wrap;
    gap: 6px;
  }
  #\${HOME_STAGE_ID} .gk-home-head-actions {
    position: static;
    transform: none;
  }
}
#\${HOME_STAGE_ID}::before {
  content: "";
  position: absolute;
  left: 16px;
  right: 16px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
}
#\${HOME_STAGE_ID} .gk-home-stage-sub {
  font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--gk-role-primary, #8b5cf6);
}
#\${HOME_STAGE_ID} .gk-home-cast {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
}
#\${HOME_STAGE_ID} .gk-home-actor {
  border: none;
  background: transparent;
  padding: 2px 6px 4px;
  border-radius: 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: transform 0.2s var(--gk-ease-spring), background-color 0.18s ease;
}
#\${HOME_STAGE_ID} .gk-home-actor:hover {
  transform: translateY(-4px) scale(1.06);
  background: color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 14%, transparent);
}
#\${HOME_STAGE_ID} .gk-home-actor img {
  width: calc(58px * var(--gk-host-font-scale, 1));
  height: calc(58px * var(--gk-host-font-scale, 1));
  object-fit: contain;
  image-rendering: auto;
}
#\${HOME_STAGE_ID} .gk-home-actor span {
  font-size: calc(10px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  color: var(--foreground);
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--gk-role-primary) 12%, var(--secondary));
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, transparent);
}
#\${HOME_STAGE_ID} .gk-home-brand-foot {
  margin-top: 7px;
  padding-top: 5px;
  border-top: 1px dashed color-mix(in srgb, var(--gk-role-primary) 18%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  color: var(--muted-foreground);
  opacity: 0.86;
}
#\${HOME_STAGE_ID} .gk-home-brand-foot a {
  color: var(--gk-role-primary, #8b5cf6);
  font-weight: 700;
  text-decoration: none;
}
#\${HOME_STAGE_ID} .gk-home-brand-foot a:hover {
  text-decoration: underline;
}

/* === 7.5 提问模式 (ask_question) 主题舞台：上问题 / 左下抱臂仰头思考+真实编号气泡 / 右下选项+Other+提交 === */
html[data-gk-theme] [data-gk-ask-stage="1"] {
  position: relative !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  background: color-mix(in srgb, var(--glass, rgba(255,255,255,0.92)) 90%, var(--gk-role-primary) 6%) !important;
  background-image: var(--gk-surface-sheen) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 38%, var(--glass-border)) !important;
  box-shadow: 0 18px 46px -14px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular) !important;
  padding-top: 6px !important;
}
html[data-gk-theme] [data-gk-ask-stage="1"]::before {
  content: "";
  position: absolute;
  left: 16px;
  right: 16px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
  pointer-events: none;
}
.gk-ask-split-row {
  display: grid !important;
  grid-template-columns: 108px minmax(0, 1fr) !important;
  grid-auto-rows: min-content !important;
  column-gap: 12px !important;
  row-gap: 6px !important;
  align-items: end !important;
  width: 100% !important;
  margin-top: 6px !important;
}
.gk-ask-split-row > style {
  display: none !important;
}
.gk-ask-split-row > .gk-ask-header-span {
  grid-column: 1 / -1 !important;
  grid-row: 1 !important;
}
.gk-ask-split-row > .gk-ask-mascot-col {
  grid-column: 1 !important;
  grid-row: var(--gk-ask-row-start, 1) / span var(--gk-ask-rows, 2) !important;
  align-self: end !important;
  justify-self: center !important;
}
.gk-ask-split-row > :not(.gk-ask-mascot-col):not(.gk-ask-header-span):not(style) {
  grid-column: 2 !important;
  min-width: 0 !important;
  width: auto !important;
}
.gk-ask-mascot-col {
  width: 108px !important;
  flex-shrink: 0;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 4px;
  padding: 2px 0;
  user-select: none;
}
.gk-ask-thought-bubble {
  position: relative;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  max-width: 106px;
  gap: 4px;
  row-gap: 2px;
  padding: 4px 8px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--card)) 94%, var(--gk-role-primary) 6%);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
  box-shadow: 0 8px 20px -8px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.85);
}
.gk-ask-thought-bubble::after {
  content: "";
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%) rotate(45deg);
  width: 8px;
  height: 8px;
  background: inherit;
  border-right: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
  border-bottom: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
}
.gk-ask-opt-letter {
  display: inline-flex;
  align-items: baseline;
  font-size: calc(13px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  color: var(--muted-foreground, #64748b);
  opacity: 0.26;
  transform: scale(0.92);
  transition: opacity 0.22s ease, transform 0.22s var(--gk-ease-spring), color 0.22s ease, text-shadow 0.22s ease;
}
.gk-ask-opt-letter .gk-ask-q {
  font-style: normal;
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  margin-left: 0.5px;
  display: none;
}
.gk-ask-opt-letter.is-lit {
  opacity: 1 !important;
  transform: scale(1.22);
  color: var(--gk-role-primary, #8b5cf6) !important;
  text-shadow: 0 0 10px var(--gk-role-glow);
}
.gk-ask-opt-letter.is-lit .gk-ask-q {
  display: inline;
  color: var(--gk-role-accent2, var(--gk-role-primary));
}
img.gk-ask-ponder-img {
  width: 88px !important;
  height: 88px !important;
  object-fit: contain !important;
  background: transparent !important;
  display: block;
}
.gk-ask-options-col {
  min-width: 0 !important;
  width: auto !important;
}

/* === 8. 壁纸 / 极光 / 发光彩色 SVG 爪印星尘雨 / 气泡 / 大纲 / 右键菜单 === */
#\${WP_LAYER_ID} { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; display: none; }
#\${WP_LAYER_ID}.is-visible { display: block; }
#\${WP_LAYER_ID} img, #\${WP_LAYER_ID} video { width: 100%; height: 100%; object-fit: cover; display: block; }
#\${WP_LAYER_ID} .gk-wp-scrim { position: absolute; inset: 0; pointer-events: none; }
#\${WP_LAYER_ID} .gk-wp-builtin-aurora {
  position: absolute; inset: -15%;
  background: radial-gradient(circle at 18% 22%, color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 28%, transparent), transparent 52%),
              radial-gradient(circle at 82% 76%, color-mix(in srgb, var(--gk-role-accent2, #ec4899) 24%, transparent), transparent 52%);
}
#\${WP_LAYER_ID} .gk-wp-builtin-starry {
  position: absolute; inset: 0; opacity: 0.9;
  background-image:
    radial-gradient(circle at 22% 28%, color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 24%, transparent), transparent 44%),
    radial-gradient(circle at 78% 68%, color-mix(in srgb, var(--gk-role-accent3, #22d3ee) 20%, transparent), transparent 46%),
    radial-gradient(1.5px 1.5px at 14% 22%, rgba(167,139,250,0.48) 50%, transparent 100%),
    radial-gradient(1.5px 1.5px at 66% 18%, rgba(236,72,153,0.44) 50%, transparent 100%);
}
#\${NIGHT_LAYER_ID} {
  position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;
  background: radial-gradient(circle at 50% 35%, rgba(255, 214, 150, 0.04) 25%, rgba(251, 146, 60, 0.11) 100%);
  mix-blend-mode: multiply; display: none;
}
html[data-gk-scheme="dark"] #\${NIGHT_LAYER_ID} {
  background: radial-gradient(circle at 50% 35%, rgba(251, 191, 36, 0.03) 20%, rgba(15, 10, 5, 0.24) 100%);
  mix-blend-mode: normal;
}
#\${NIGHT_LAYER_ID}.is-visible { display: block; }
#\${AURORA_SWEEP_ID} {
  position: fixed; top: 0; left: 0; width: 100%; height: 3.5px; z-index: 2147483640; pointer-events: none;
  opacity: 0; transform: translateX(-100%);
  background: var(--gk-role-gradient, linear-gradient(90deg, #3b82f6, #a855f7, #ec4899));
  box-shadow: 0 2px 16px var(--gk-role-glow, rgba(139,92,246,0.55));
}
#\${AURORA_SWEEP_ID}.is-sweeping { animation: gkAuroraSweep 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
@keyframes gkAuroraSweep {
  0% { opacity: 0.95; transform: translateX(-100%); }
  60% { opacity: 1; transform: translateX(0%); }
  100% { opacity: 0; transform: translateX(100%); }
}
@keyframes gkHissShake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px) rotate(-2deg); }
  45% { transform: translateX(4px) rotate(2deg); }
  70% { transform: translateX(-3px) rotate(-1deg); }
}
.gk-hiss-shake { animation: gkHissShake 0.45s ease-in-out; }
.gk-speech-bubble {
  position: fixed; z-index: 2147483642; box-sizing: border-box; width: max-content; max-width: min(calc(300px * max(var(--gk-host-font-scale, 1), var(--gk-dock-badge-scale, 1.15))), calc(100vw - 24px)); padding: calc(8px * var(--gk-dock-badge-scale, 1.15)) calc(12px * var(--gk-dock-badge-scale, 1.15)); border-radius: 14px;
  font-size: calc(12px * max(var(--gk-host-font-scale, 1), var(--gk-dock-badge-scale, 1.15))) !important; line-height: 1.45; color: var(--foreground, #1e1b4b); font-weight: 500;
  word-break: break-word; overflow-wrap: anywhere;
  background: var(--gk-popover-bg, var(--glass)); border: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  box-shadow: 0 12px 28px -8px var(--gk-role-glow), var(--glass-shadow); pointer-events: auto;
  text-rendering: geometricPrecision;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
.gk-speech-bubble::after {
  content: ""; position: absolute; left: var(--gk-tail-x, 28px); bottom: -6px; width: 9px; height: 9px;
  transform: translateX(-50%) rotate(45deg); background: var(--gk-popover-bg, var(--glass));
  border-right: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  border-bottom: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
}
.gk-speech-bubble.is-below::after {
  bottom: auto; top: -6px; border-right: none; border-bottom: none;
  border-left: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  border-top: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
}
@keyframes gkBubblePop { from { opacity: 0; transform: translateY(6px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
.gk-stardust-particle {
  position: fixed;
  z-index: 2147483635;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: gkStardustFall var(--dur, 3.2s) cubic-bezier(0.22, 0.72, 0.36, 1) forwards;
}
@keyframes gkStardustFall {
  0% { opacity: 0; transform: translate(0, 0) scale(0.55) rotate(0deg); }
  14% { opacity: 0.98; }
  80% { opacity: 0.90; }
  100% { opacity: 0; transform: translate(var(--dx, 0px), var(--dy, 420px)) scale(1.18) rotate(var(--rot, 160deg)); }
}
.gk-send-spark {
  position: fixed;
  z-index: 2147483639;
  pointer-events: none;
  display: inline-flex;
  filter: drop-shadow(0 0 8px var(--gk-role-glow));
  animation: gkSendSparkRise 0.95s var(--gk-ease-out) forwards;
}
@keyframes gkSendSparkRise {
  0% { opacity: 1; transform: translate(0, 0) scale(0.75); }
  100% { opacity: 0; transform: translate(var(--sx, 14px), -44px) scale(1.22) rotate(28deg); }
}
.gk-parade-overlay { position: fixed; left: 0; right: 0; bottom: 84px; height: 76px; z-index: 2147483638; pointer-events: none; overflow: hidden; }
.gk-parade-track { display: inline-flex; align-items: flex-end; gap: 18px; position: absolute; left: -380px; animation: gkParadeMarch 3.5s linear forwards; }
.gk-parade-track img { width: 58px; height: 58px; object-fit: contain; }
@keyframes gkParadeMarch { 0% { transform: translateX(0); opacity: 0.95; } 90% { opacity: 1; } 100% { transform: translateX(calc(100vw + 420px)); opacity: 0.2; } }
.gk-parade-banner {
  position: fixed; left: 50%; top: 64px; transform: translateX(-50%); z-index: 2147483645;
  padding: 8px 18px; border-radius: 999px; font-size: calc(12.5px * var(--gk-host-font-scale, 1)) !important; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, #3b82f6, #a855f7, #ec4899);
  box-shadow: 0 10px 30px rgba(139, 92, 246, 0.42); pointer-events: none; animation: gkBubblePop 0.25s ease-out;
}
.gk-dock-theme-btn {
  border: none; background: rgba(139, 92, 246, 0.16); color: inherit; width: calc(21px * var(--gk-dock-badge-scale, 1.15)); height: calc(21px * var(--gk-dock-badge-scale, 1.15));
  border-radius: 999px; cursor: pointer; font-size: calc(12px * var(--gk-dock-badge-scale, 1.15)) !important; line-height: 1; padding: 0;
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.gk-dock-theme-btn:hover { background: rgba(139, 92, 246, 0.30); }
#\${MINI_BAR_ID} {
  position: fixed; z-index: 2147483644; display: none; flex-direction: column; gap: 7px; width: min(calc(308px * var(--gk-host-font-scale, 1)), calc(100vw - 24px)); padding: 11px 12px;
  border-radius: 15px; background: var(--gk-popover-bg, var(--glass)); color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border));
  box-shadow: 0 16px 40px -12px var(--gk-role-glow), var(--glass-shadow); backdrop-filter: blur(16px); font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  max-height: calc(100vh - 36px); overflow-y: auto;
}
#\${MINI_BAR_ID}.is-open { display: flex; }
#\${MINI_BAR_ID} .gk-mini-label { font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; opacity: 0.72; font-weight: 700; }
#\${MINI_BAR_ID} .gk-mini-row { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
#\${MINI_BAR_ID} .gk-mini-range-row { display: flex; align-items: center; gap: 8px; font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; }
#\${MINI_BAR_ID} .gk-mini-range-row span { flex: 0 0 auto; min-width: 96px; opacity: 0.88; }
#\${MINI_BAR_ID} .gk-mini-range-row input[type="range"] { flex: 1 1 auto; accent-color: var(--gk-role-primary, #8b5cf6); cursor: pointer; min-width: 80px; }
#\${MINI_BAR_ID} button.gk-mini-chip {
  padding: 3.5px 8px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--secondary); color: var(--foreground); font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; cursor: pointer;
}
#\${MINI_BAR_ID} button.gk-mini-chip.is-active { background: var(--gk-role-primary, #8b5cf6); color: #fff; border-color: transparent; }
.gk-code-sticky-bar {
  position: sticky; top: 0; z-index: 6; display: flex; align-items: center; justify-content: space-between;
  padding: 5px 10px; margin-bottom: 4px; border-radius: 8px 8px 0 0;
  background: color-mix(in srgb, var(--onyx-raised, #1e2238) 92%, transparent);
  color: var(--muted-foreground); font-size: calc(11px * var(--gk-host-font-scale, 1)) !important; border-bottom: 1px solid var(--border);
}
.gk-code-fold-btn {
  border: 1px solid var(--card-border); background: var(--secondary); color: var(--foreground);
  border-radius: 6px; padding: 1px 7px; font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; cursor: pointer;
}
pre.gk-code-collapsed {
  max-height: 240px !important; overflow: hidden !important;
  mask-image: linear-gradient(180deg, #000 74%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, #000 74%, transparent 100%);
}
#\${CTX_MENU_ID} {
  position: fixed; z-index: 2147483646; min-width: 214px; padding: 6px; border-radius: 13px;
  background: var(--gk-popover-bg, var(--glass)); background-image: var(--gk-surface-sheen);
  color: var(--foreground); border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 32%, var(--glass-border));
  box-shadow: var(--glass-shadow); backdrop-filter: blur(14px); display: none; flex-direction: column; gap: 2px;
}
#\${CTX_MENU_ID}.is-open { display: flex; }
#\${CTX_MENU_ID} button {
  text-align: left; padding: 6px 10px; border: none; border-radius: 8px; background: transparent;
  color: inherit; font-size: calc(12px * var(--gk-host-font-scale, 1)) !important; cursor: pointer; display: flex; align-items: center; gap: 7px;
}
#\${CTX_MENU_ID} button:hover { background: var(--onyx-selected); }
@keyframes gkSidecarFocusPulse {
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--gk-role-primary) 55%, transparent); }
  50% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--gk-role-primary) 72%, transparent), 0 0 26px var(--gk-role-glow); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.gk-sidecar-focus-flash {
  animation: gkSidecarFocusPulse 0.75s ease-out !important;
  border-radius: 12px !important;
}
#\${SIDECAR_GUIDE_ID} {
  position: fixed;
  top: 48px;
  right: 16px;
  z-index: 2147483644;
  max-width: min(320px, calc(100vw - 24px));
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--gk-popover-bg, var(--glass));
  background-image: var(--gk-surface-sheen);
  color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  box-shadow: 0 16px 38px -12px var(--gk-role-glow), var(--glass-shadow);
  backdrop-filter: blur(16px);
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
#\${SIDECAR_GUIDE_ID}::after {
  content: "";
  position: absolute;
  top: -6px;
  right: 26px;
  width: 9px;
  height: 9px;
  transform: rotate(45deg);
  background: inherit;
  border-left: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  border-top: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
}
#\${SIDECAR_GUIDE_ID} .gk-guide-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
#\${SIDECAR_GUIDE_ID} button.gk-guide-btn {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--border));
  background: var(--secondary);
  color: var(--foreground);
  font-size: calc(11px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
}
#\${HOME_WORKSHOP_ID} {
  position: fixed;
  top: 48px;
  right: 14px;
  bottom: 14px;
  width: min(460px, calc(100vw - 28px));
  z-index: 2147483644;
  display: none;
}
#\${HOME_WORKSHOP_ID}.is-open {
  display: block;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
#\${HOME_WORKSHOP_ID} .gk-hw-shell {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 18px;
  overflow: hidden;
  background: var(--gk-popover-bg, var(--glass, #ffffff));
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 36%, var(--glass-border, var(--border)));
  box-shadow: -10px 0 36px -12px rgba(15, 23, 42, 0.24), 0 18px 46px -16px rgba(15, 23, 42, 0.22);
}
#\${HOME_WORKSHOP_ID} .gk-hw-shell::before {
  content: "";
  position: absolute;
  left: 20px;
  right: 20px;
  top: 0;
  height: 2px;
  z-index: 3;
  pointer-events: none;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899));
}
#\${HOME_WORKSHOP_ID} iframe.gk-hw-frame {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
  background: transparent;
}
#\${FIRST_RUN_HINT_ID} {
  position: fixed;
  z-index: 2147483643;
  max-width: min(330px, calc(100vw - 24px));
  padding: 10px 12px;
  border-radius: 15px;
  background: var(--gk-popover-bg, var(--glass));
  background-image: var(--gk-surface-sheen);
  color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  box-shadow: 0 16px 38px -12px var(--gk-role-glow), var(--glass-shadow);
  backdrop-filter: blur(16px);
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: gkBubblePop 0.24s var(--gk-ease-spring);
}
#\${FIRST_RUN_HINT_ID} .gk-hint-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#\${FIRST_RUN_HINT_ID} button.gk-hint-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 30%, var(--border));
  background: var(--secondary);
  color: var(--foreground);
  font-size: calc(11px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
}
#\${FIRST_RUN_HINT_ID} button.gk-hint-btn.is-primary {
  background: var(--gk-role-gradient, var(--gk-role-primary));
  color: #fff;
  border-color: transparent;
  box-shadow: 0 4px 12px var(--gk-role-glow);
}

/* === 9. optical-neko 光学高定模式：纯白焦点对比 × 流动炫彩光效 × 横切黑带根治 × Brand Logo 主题化 === */
@keyframes gkPrismHairlineFlow {
  0%, 100% { opacity: 0.76; }
  50% { opacity: 1; }
}
@keyframes gkPrismVerticalFlow {
  0%, 100% { opacity: 0.74; }
  50% { opacity: 1; }
}
@keyframes gkHomeRingSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes gkGem3DFloat {
  0%, 100% { transform: translate3d(0px, 0px, 0px); }
  50% { transform: translate3d(0px, -5px, 4px); }
}
@keyframes gkGemIridescence {
  0%, 100% {
    opacity: 0.94;
    transform: translateZ(0px) scale(1);
  }
  50% {
    opacity: 1;
    transform: translateZ(0px) scale(1.014);
  }
}
@keyframes gkGemIridescenceDark {
  0%, 100% {
    opacity: 0.92;
    transform: translateZ(0px) scale(1);
  }
  50% {
    opacity: 1;
    transform: translateZ(0px) scale(1.018);
  }
}
@keyframes gkPrismHaloOrbit {
  0% { transform: rotate(0deg) scale(0.96); }
  50% { transform: rotate(180deg) scale(1.06); }
  100% { transform: rotate(360deg) scale(0.96); }
}
@keyframes gkPrismFacetFlow {
  0%, 100% { opacity: 0.48; transform: scale(1); }
  50% { opacity: 0.84; transform: scale(1.02); }
}
@keyframes gkGemSheenSweep {
  0%, 48% { transform: translateX(-155%) rotate(24deg); opacity: 0; }
  66% { opacity: 0.92; }
  86%, 100% { transform: translateX(165%) rotate(24deg); opacity: 0; }
}
@keyframes gkStarTwinkle {
  0%, 100% { opacity: 0.45; transform: translateZ(28px) scale(0.84) rotate(0deg); }
  50% { opacity: 1; transform: translateZ(28px) scale(1.16) rotate(16deg); }
}
@keyframes gkConstellationTwinkle {
  0%, 100% { opacity: 0.44; }
  50% { opacity: 1; }
}
@keyframes gkConstellationBreath {
  0%, 70%, 100% { opacity: var(--gk-tc-base-op, 0.28); transform: translate(-50%, -50%) scale(1); }
  85% { opacity: var(--gk-tc-peak-op, 0.42); transform: translate(-50%, -50%) scale(1.018); }
}
@keyframes gkAstroOrbitCw {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes gkAstroOrbitCcw {
  from { transform: rotate(360deg); }
  to { transform: rotate(0deg); }
}
@keyframes gkAuroraFlowDriftA {
  0%, 100% { transform: translate3d(-4%, 2%, 0) scale(0.96, 1.0); opacity: 0.82; }
  50% { transform: translate3d(5%, -3%, 0) scale(1.06, 1.08); opacity: 1; }
}
@keyframes gkAuroraFlowDriftB {
  0%, 100% { transform: translate3d(4%, 1%, 0) scale(1.04, 0.96); opacity: 0.78; }
  50% { transform: translate3d(-5%, -2%, 0) scale(0.95, 1.08); opacity: 1; }
}

/* 全局：彻底根治深/浅色下底部极光的横向硬切边（去 48px 实色假遮罩、加滚动双向淡出与极光顶部羽化） */
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"] div.absolute.bottom-0.z-10.pointer-events-none:empty {
  background: transparent !important;
  background-image: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="autoscroll-viewport"] {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0px, #000 28px, #000 calc(100% - 26px), transparent 100%) !important;
  mask-image: linear-gradient(to bottom, transparent 0px, #000 28px, #000 calc(100% - 26px), transparent 100%) !important;
}
html[data-gk-theme] [id="antigravity.agentSidePanelInputBox"] {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
html[data-gk-theme] #\${AURORA_HOST_ID} {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.24) 22%, #000 52%, #000 100%) !important;
  mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.24) 22%, #000 52%, #000 100%) !important;
}

/* 焦点 1：左上角 Antigravity 小 A 全量还原为《基米窝》发光炫彩猫爪星芒宝石徽章 */
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"] {
  position: relative !important;
  width: 28px !important;
  height: 28px !important;
  min-width: 28px !important;
  min-height: 28px !important;
  padding: 0 !important;
  margin: 0 6px 0 8px !important;
  border-radius: 9px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  overflow: visible !important;
  background: transparent !important;
  transition: transform 0.22s var(--gk-ease-spring), filter 0.2s ease !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"] > svg {
  display: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 9px;
  background: linear-gradient(135deg, #0EA5E9 0%, #6366F1 32%, #A855F7 56%, #EC4899 78%, #F59E0B 100%);
  background-size: 220% 220%;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 4px 14px -2px rgba(139, 92, 246, 0.45), 0 0 10px rgba(14, 165, 233, 0.28);
  animation: gkPrismHairlineFlow 7s linear infinite;
  pointer-events: none;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]::after {
  content: "";
  position: relative;
  width: 19px;
  height: 19px;
  background-image: \${TOP_BRAND_PAW_URI};
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  filter: drop-shadow(0 1px 3px rgba(15, 23, 42, 0.32));
  pointer-events: none;
  z-index: 1;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]:hover {
  transform: scale(1.08) rotate(-4deg) !important;
}

/* 焦点 3：空白首页主视觉高定重构（严格中轴居中 × 208×208 原生 1024px 超清钻石棱镜哈基米 × 中心透空防冲白四层流光） */
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .agy-home .home-greeting-mark,
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="home-greeting"] .home-greeting-mark {
  display: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) :is(.agy-home [data-testid="home-greeting"], [data-testid="home-greeting"], [data-gk-home-greeting-host="1"]) {
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  text-align: center !important;
  margin-left: auto !important;
  margin-right: auto !important;
  gap: 2px !important;
}
#\${HOME_EMBLEM_ID} {
  position: relative !important;
  width: 208px !important;
  height: 208px !important;
  min-width: 208px !important;
  min-height: 208px !important;
  margin: 0 auto 10px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  user-select: none !important;
  overflow: visible !important;
  flex-shrink: 0 !important;
  perspective: 820px !important;
  perspective-origin: 50% 50% !important;
}
/* 首页极简光学美学：全主题自适应 · 浅薄羽化双层光晕 × 横向棱镜光束 × 疏朗微星 */
#\${HOME_EMBLEM_ID} .gk-he-constellation {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 510px;
  height: 510px;
  pointer-events: none;
  z-index: 0;
  user-select: none;
  transform: translate(-50%, -50%) scale(1);
  /* 浅色模式默认：清透水彩棱镜彩晕（normal 高明度高彩度叠加，零暗灰发脏） */
  mix-blend-mode: normal;
  --gk-tc-base-op: 0.40;
  --gk-tc-peak-op: 0.52;
  --gk-tc-line-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 70%, #38BDF8);
  --gk-tc-line-2: color-mix(in srgb, var(--gk-role-accent2, #A855F7) 70%, #C084FC);
  --gk-tc-line-3: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 70%, #F472B6);
  --gk-tc-beam-core-l: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 60%, #7DD3FC);
  --gk-tc-beam-core-r: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 60%, #F9A8D4);
  --gk-tc-star-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 75%, #38BDF8);
  --gk-tc-star-2: color-mix(in srgb, var(--gk-role-accent2, #A855F7) 75%, #A855F7);
  --gk-tc-star-3: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 75%, #F472B6);
  filter: saturate(1.55) brightness(1.06);
  opacity: var(--gk-tc-base-op);
  animation: gkConstellationBreath 12s ease-in-out infinite;
  transition: opacity 0.65s ease, filter 0.65s ease, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-constellation {
  /* 深色模式：深空星核广角镜头自然折射光晕（screen 叠加，自动融合主题色） */
  mix-blend-mode: screen;
  --gk-tc-base-op: 0.74;
  --gk-tc-peak-op: 0.88;
  --gk-tc-line-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 58%, #38BDF8);
  --gk-tc-line-2: color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 58%, #8B5CF6);
  --gk-tc-line-3: color-mix(in srgb, var(--gk-role-accent3, #F43F8E) 58%, #F43F8E);
  --gk-tc-beam-core-l: #E0F2FE;
  --gk-tc-beam-core-r: #FCE7F3;
  --gk-tc-star-1: #E0F2FE;
  --gk-tc-star-2: #C4B5FD;
  --gk-tc-star-3: #F9A8D4;
  filter: none;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation.is-handoff {
  opacity: 0.94 !important;
  transform: translate(-50%, -50%) scale(1.06);
  filter: saturate(1.18);
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-constellation.is-handoff {
  opacity: 0.98 !important;
  filter: brightness(1.18) drop-shadow(0 0 22px rgba(56, 189, 248, 0.42)) drop-shadow(0 0 18px rgba(244, 114, 182, 0.36));
}
#\${HOME_EMBLEM_ID} .gk-he-constellation.gk-halo-ripple-pulse {
  animation: gkHaloRipplePulse 0.84s cubic-bezier(0.14, 0.84, 0.24, 1) !important;
}
@keyframes gkHaloRipplePulse {
  0% { transform: translate(-50%, -50%) scale(1); opacity: var(--gk-tc-base-op); }
  14% { transform: translate(-50%, -50%) scale(0.92); opacity: calc(var(--gk-tc-base-op) * 0.9); }
  42% { transform: translate(-50%, -50%) scale(1.09); opacity: min(1, calc(var(--gk-tc-peak-op) + 0.16)); }
  72% { transform: translate(-50%, -50%) scale(0.985); opacity: calc(var(--gk-tc-base-op) + 0.05); }
  100% { transform: translate(-50%, -50%) scale(1); opacity: var(--gk-tc-base-op); }
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-outer {
  transform-origin: 500px 500px;
  animation: gkAstroOrbitCw 46s linear infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-mid {
  transform-origin: 500px 500px;
  animation: gkAstroOrbitCcw 34s linear infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-star {
  animation: gkConstellationTwinkle var(--gk-tc-dur, 6.0s) ease-in-out var(--gk-tc-delay, 0s) infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-flare {
  animation: gkConstellationTwinkle var(--gk-tc-dur, 5.4s) ease-in-out var(--gk-tc-delay, 0s) infinite;
}
/* 首页深色模式：极简疏朗景深微星场（中央有星钻作绝对焦点，背景保持克制疏朗） */
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.72;
  background-image:
    radial-gradient(2.2px 2.2px at 14% 18%, rgba(234, 242, 255, 0.75), transparent 65%),
    radial-gradient(3.2px 3.2px at 74% 14%, rgba(224, 242, 254, 0.85), transparent 62%),
    radial-gradient(1.8px 1.8px at 88% 26%, rgba(249, 168, 212, 0.65), transparent 65%),
    radial-gradient(2.5px 2.5px at 26% 32%, rgba(165, 180, 252, 0.55), transparent 65%),
    radial-gradient(1.6px 1.6px at 62% 22%, rgba(125, 211, 252, 0.62), transparent 65%),
    radial-gradient(2.0px 2.0px at 82% 48%, rgba(196, 181, 253, 0.58), transparent 65%),
    radial-gradient(1.8px 1.8px at 18% 64%, rgba(125, 211, 252, 0.52), transparent 65%),
    radial-gradient(2.6px 2.6px at 34% 74%, rgba(244, 114, 182, 0.50), transparent 65%),
    radial-gradient(1.7px 1.7px at 68% 70%, rgba(253, 230, 138, 0.52), transparent 65%),
    radial-gradient(2.2px 2.2px at 91% 76%, rgba(224, 242, 254, 0.62), transparent 65%),
    radial-gradient(1.5px 1.5px at 44% 12%, rgba(234, 242, 255, 0.52), transparent 65%),
    radial-gradient(1.5px 1.5px at 8% 42%, rgba(244, 114, 182, 0.45), transparent 65%),
    radial-gradient(1.6px 1.6px at 94% 60%, rgba(125, 211, 252, 0.50), transparent 65%),
    radial-gradient(2.0px 2.0px at 56% 84%, rgba(196, 181, 253, 0.48), transparent 65%),
    radial-gradient(4.5px 4.5px at 22% 82%, rgba(125, 211, 252, 0.22), transparent 70%),
    radial-gradient(5.0px 5.0px at 78% 36%, rgba(244, 114, 182, 0.20), transparent 70%);
}
/* 首页浅色模式：极简疏朗水晶棱镜微尘场（与浅色奶霜/晴空底清透融合，绝不发脏） */
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.45;
  background-image:
    radial-gradient(2.2px 2.2px at 14% 18%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 62%, transparent), transparent 65%),
    radial-gradient(3.0px 3.0px at 74% 14%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 58%, transparent), transparent 62%),
    radial-gradient(1.9px 1.9px at 88% 26%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 55%, transparent), transparent 65%),
    radial-gradient(2.4px 2.4px at 26% 32%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 62% 22%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 52%, transparent), transparent 65%),
    radial-gradient(2.0px 2.0px at 82% 48%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 46%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 18% 64%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 45%, transparent), transparent 65%),
    radial-gradient(2.5px 2.5px at 34% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 42%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 68% 70%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 44%, transparent), transparent 65%),
    radial-gradient(2.2px 2.2px at 91% 76%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 50%, transparent), transparent 65%),
    radial-gradient(4.8px 4.8px at 22% 82%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent), transparent 70%),
    radial-gradient(5.2px 5.2px at 78% 36%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 16%, transparent), transparent 70%);
}
/* 对话干活页：无星钻压阵时由疏朗分层星海承托夜空质感，双翼星辰更丰富、中央文字区极淡克制，主次分明 */
@keyframes gkConvStarTwinkle {
  0%, 100% { opacity: var(--gk-conv-star-min, 0.36); }
  50% { opacity: var(--gk-conv-star-max, 0.86); }
}
@keyframes gkConvStarTwinkleLight {
  0%, 100% { opacity: 0.22; }
  50% { opacity: 0.56; }
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.82;
  background-image:
    /* 左翼星带（x: 3% ~ 25%）：明暗大小分层，承托宽屏左侧深空视野 */
    radial-gradient(2.4px 2.4px at 7% 14%, rgba(234, 242, 255, 0.84), transparent 62%),
    radial-gradient(1.5px 1.5px at 14% 9%, rgba(196, 181, 253, 0.58), transparent 65%),
    radial-gradient(2.8px 2.8px at 19% 21%, rgba(224, 242, 254, 0.86), transparent 60%),
    radial-gradient(5.6px 5.6px at 19% 21%, rgba(125, 211, 252, 0.22), transparent 72%),
    radial-gradient(1.6px 1.6px at 11% 29%, rgba(249, 168, 212, 0.62), transparent 65%),
    radial-gradient(1.3px 1.3px at 5% 37%, rgba(226, 232, 240, 0.48), transparent 65%),
    radial-gradient(2.1px 2.1px at 22% 38%, rgba(165, 180, 252, 0.64), transparent 64%),
    radial-gradient(1.5px 1.5px at 15% 47%, rgba(125, 211, 252, 0.54), transparent 65%),
    radial-gradient(2.2px 2.2px at 8% 55%, rgba(253, 230, 138, 0.56), transparent 64%),
    radial-gradient(1.4px 1.4px at 24% 58%, rgba(234, 242, 255, 0.46), transparent 65%),
    radial-gradient(2.5px 2.5px at 13% 68%, rgba(244, 114, 182, 0.64), transparent 62%),
    radial-gradient(5.2px 5.2px at 13% 68%, rgba(244, 114, 182, 0.18), transparent 72%),
    radial-gradient(1.6px 1.6px at 6% 78%, rgba(196, 181, 253, 0.54), transparent 65%),
    radial-gradient(2.0px 2.0px at 21% 81%, rgba(125, 211, 252, 0.58), transparent 64%),
    /* 右翼星带（x: 75% ~ 97%）：自然错落呼应，避免机械对称 */
    radial-gradient(1.6px 1.6px at 78% 11%, rgba(234, 242, 255, 0.62), transparent 65%),
    radial-gradient(2.9px 2.9px at 87% 16%, rgba(224, 242, 254, 0.88), transparent 60%),
    radial-gradient(5.8px 5.8px at 87% 16%, rgba(165, 180, 252, 0.24), transparent 72%),
    radial-gradient(1.5px 1.5px at 94% 24%, rgba(249, 168, 212, 0.60), transparent 65%),
    radial-gradient(2.1px 2.1px at 81% 29%, rgba(125, 211, 252, 0.68), transparent 64%),
    radial-gradient(1.4px 1.4px at 91% 36%, rgba(253, 230, 138, 0.52), transparent 65%),
    radial-gradient(2.3px 2.3px at 76% 43%, rgba(196, 181, 253, 0.60), transparent 64%),
    radial-gradient(1.6px 1.6px at 86% 49%, rgba(234, 242, 255, 0.56), transparent 65%),
    radial-gradient(1.3px 1.3px at 95% 54%, rgba(125, 211, 252, 0.50), transparent 65%),
    radial-gradient(2.6px 2.6px at 83% 62%, rgba(249, 168, 212, 0.66), transparent 62%),
    radial-gradient(5.4px 5.4px at 83% 62%, rgba(236, 72, 153, 0.18), transparent 72%),
    radial-gradient(1.5px 1.5px at 77% 72%, rgba(253, 230, 138, 0.50), transparent 65%),
    radial-gradient(2.2px 2.2px at 92% 74%, rgba(224, 242, 254, 0.68), transparent 64%),
    radial-gradient(1.6px 1.6px at 85% 84%, rgba(165, 180, 252, 0.52), transparent 65%),
    /* 中央阅读带上下极疏远景微尘（严控极细极淡，绝不干扰正文与代码阅读） */
    radial-gradient(1.4px 1.4px at 34% 7%, rgba(234, 242, 255, 0.38), transparent 65%),
    radial-gradient(1.3px 1.3px at 53% 10%, rgba(196, 181, 253, 0.34), transparent 65%),
    radial-gradient(1.5px 1.5px at 67% 8%, rgba(125, 211, 252, 0.36), transparent 65%),
    radial-gradient(1.2px 1.2px at 30% 44%, rgba(226, 232, 240, 0.24), transparent 65%),
    radial-gradient(1.2px 1.2px at 71% 52%, rgba(196, 181, 253, 0.24), transparent 65%),
    radial-gradient(1.4px 1.4px at 42% 86%, rgba(125, 211, 252, 0.32), transparent 65%),
    radial-gradient(1.3px 1.3px at 61% 89%, rgba(249, 168, 212, 0.30), transparent 65%);
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.72;
  background-image:
    radial-gradient(2.4px 2.4px at 10% 19%, rgba(255, 255, 255, 0.88), transparent 60%),
    radial-gradient(2.0px 2.0px at 25% 27%, rgba(125, 211, 252, 0.78), transparent 62%),
    radial-gradient(2.3px 2.3px at 9% 62%, rgba(196, 181, 253, 0.80), transparent 62%),
    radial-gradient(2.0px 2.0px at 18% 75%, rgba(253, 230, 138, 0.72), transparent 62%),
    radial-gradient(2.5px 2.5px at 92% 12%, rgba(255, 255, 255, 0.88), transparent 60%),
    radial-gradient(2.1px 2.1px at 79% 35%, rgba(249, 168, 212, 0.76), transparent 62%),
    radial-gradient(2.4px 2.4px at 90% 58%, rgba(125, 211, 252, 0.82), transparent 60%),
    radial-gradient(2.0px 2.0px at 78% 82%, rgba(224, 242, 254, 0.72), transparent 62%);
  animation: gkConvStarTwinkle 8.8s ease-in-out infinite;
}
html[data-gk-theme="carbon-obsidian"][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  opacity: 0.72;
}
html[data-gk-theme="carbon-obsidian"][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  --gk-conv-star-min: 0.28;
  --gk-conv-star-max: 0.68;
  opacity: 0.62;
}
/* 对话干活页浅色模式：左右双翼疏朗水晶棱镜微尘（避开纯白阅读中轴，清透不抢戏） */
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(2.2px 2.2px at 8% 15%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 60%, transparent), transparent 64%),
    radial-gradient(2.6px 2.6px at 19% 22%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 54%, transparent), transparent 62%),
    radial-gradient(1.8px 1.8px at 12% 33%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 50%, transparent), transparent 65%),
    radial-gradient(2.0px 2.0px at 22% 46%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 46%, transparent), transparent 65%),
    radial-gradient(2.2px 2.2px at 9% 61%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 64%),
    radial-gradient(2.5px 2.5px at 16% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 44%, transparent), transparent 64%),
    radial-gradient(4.8px 4.8px at 16% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 14%, transparent), transparent 72%),
    radial-gradient(1.9px 1.9px at 78% 12%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 52%, transparent), transparent 65%),
    radial-gradient(2.8px 2.8px at 88% 18%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 56%, transparent), transparent 62%),
    radial-gradient(5.0px 5.0px at 88% 18%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 15%, transparent), transparent 72%),
    radial-gradient(1.8px 1.8px at 93% 31%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 48%, transparent), transparent 65%),
    radial-gradient(2.1px 2.1px at 81% 42%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, transparent), transparent 64%),
    radial-gradient(2.4px 2.4px at 85% 63%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 46%, transparent), transparent 64%),
    radial-gradient(2.0px 2.0px at 92% 76%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 64%),
    radial-gradient(1.6px 1.6px at 36% 8%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), transparent 65%),
    radial-gradient(1.6px 1.6px at 66% 9%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 32%, transparent), transparent 65%);
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(2.2px 2.2px at 11% 20%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 62%, transparent), transparent 62%),
    radial-gradient(2.0px 2.0px at 14% 67%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 56%, transparent), transparent 62%),
    radial-gradient(2.3px 2.3px at 91% 14%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 56%, transparent), transparent 62%),
    radial-gradient(2.1px 2.1px at 87% 55%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 58%, transparent), transparent 62%);
  animation: gkConvStarTwinkleLight 9.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-halo {
  position: absolute;
  inset: 14px;
  z-index: 1;
  border-radius: 999px;
  pointer-events: none;
  filter: blur(30px);
  opacity: 0.22;
  background: conic-gradient(from 0deg, #38BDF8, #6366F1, #A855F7, #EC4899, #FBBF24, #38BDF8);
  animation: gkPrismHaloOrbit 16s linear infinite;
  transition: opacity 0.26s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-halo {
  opacity: 0.44;
}
#\${HOME_EMBLEM_ID}:hover .gk-he-halo {
  opacity: 0.36;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID}:hover .gk-he-halo {
  opacity: 0.58;
}
#\${HOME_EMBLEM_ID} .gk-he-stage {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  will-change: transform;
  animation: gkGem3DFloat 6.2s ease-in-out infinite;
  transition: transform 0.28s var(--gk-ease-spring);
}
#\${HOME_EMBLEM_ID} .gk-he-stage.is-tilting {
  animation: none !important;
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) translateZ(6px) !important;
  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${HOME_EMBLEM_ID}:hover .gk-he-stage {
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) scale(1.035) translateZ(6px) !important;
}
#\${HOME_EMBLEM_ID}.is-sparkling .gk-he-stage {
  animation: none !important;
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) scale(1.07) translateZ(10px) !important;
}
#\${HOME_EMBLEM_ID} .gk-he-caustic {
  position: absolute;
  inset: 158px 30px -8px;
  border-radius: 999px;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.22) 0%, rgba(168, 85, 247, 0.14) 55%, transparent 82%);
  filter: blur(14px);
  opacity: 0.54;
  transform: translate3d(var(--gk-gem-cx, 0px), var(--gk-gem-cy, 0px), -18px);
  transition: transform 0.18s ease-out, opacity 0.24s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-caustic {
  background: radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.52) 0%, rgba(56, 189, 248, 0.32) 58%, transparent 84%);
  opacity: 0.80;
}
#\${HOME_EMBLEM_ID} .gk-he-gem {
  position: relative;
  z-index: 1;
  width: 208px;
  height: 208px;
  border-radius: 0;
  display: block;
  pointer-events: none;
  transform: translateZ(0px);
  background-image: \${HOME_GEM_LIGHT_URI};
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  image-rendering: -webkit-optimize-contrast;
  border: none;
  box-shadow: none;
  filter: drop-shadow(0 12px 22px rgba(56, 189, 248, 0.24)) drop-shadow(0 4px 12px rgba(139, 92, 246, 0.16)) saturate(1.04);
  animation: gkGemIridescence 7.5s ease-in-out infinite;
  transition: opacity 0.24s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-gem {
  background-image: \${HOME_GEM_DARK_URI};
  border: none;
  box-shadow: none;
  filter: drop-shadow(0 14px 28px rgba(56, 189, 248, 0.36)) drop-shadow(0 0 18px rgba(139, 92, 246, 0.30)) saturate(1.08);
  animation: gkGemIridescenceDark 7.5s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID}.is-sparkling .gk-he-gem {
  filter: drop-shadow(0 15px 30px rgba(168, 85, 247, 0.42)) drop-shadow(0 6px 14px rgba(236, 72, 153, 0.28)) brightness(1.08) saturate(1.14) !important;
  box-shadow: none !important;
}
#\${HOME_EMBLEM_ID} .gk-he-sheen {
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: 0;
  pointer-events: none;
  transform: translateZ(8px);
  background: radial-gradient(circle 66px at var(--gk-gem-gx, 32%) var(--gk-gem-gy, 22%), rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.05) 48%, transparent 74%);
  -webkit-mask-image: \${HOME_GEM_MASK_URI};
  mask-image: \${HOME_GEM_MASK_URI};
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  mix-blend-mode: overlay;
  overflow: hidden;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-sheen {
  background: radial-gradient(circle 66px at var(--gk-gem-gx, 32%) var(--gk-gem-gy, 22%), rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.08) 48%, transparent 74%);
  mix-blend-mode: screen;
}
#\${HOME_EMBLEM_ID} .gk-he-sheen::before {
  content: "";
  position: absolute;
  inset: -42%;
  background: linear-gradient(122deg, transparent 38%, rgba(56, 189, 248, 0.24) 45%, rgba(255, 255, 255, 0.44) 50%, rgba(236, 72, 153, 0.22) 55%, transparent 62%);
  animation: gkGemSheenSweep 5.4s ease-in-out infinite;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-sheen::before {
  background: linear-gradient(122deg, transparent 36%, rgba(56, 189, 248, 0.34) 44%, rgba(255, 255, 255, 0.68) 50%, rgba(236, 72, 153, 0.32) 56%, transparent 64%);
}
#\${HOME_EMBLEM_ID} .gk-he-sheen::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(132deg, rgba(56, 189, 248, 0) 0%, rgba(56, 189, 248, 0.28) 24%, rgba(168, 85, 247, 0.32) 48%, rgba(244, 114, 182, 0.28) 68%, rgba(251, 191, 36, 0.22) 84%, rgba(56, 189, 248, 0) 100%);
  background-size: 260% 260%;
  -webkit-mask-image: radial-gradient(circle, transparent 42%, #000 78%);
  mask-image: radial-gradient(circle, transparent 42%, #000 78%);
  animation: gkPrismFacetFlow 7.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-spark {
  position: absolute;
  pointer-events: none;
  z-index: 3;
  line-height: 1;
  user-select: none;
}
#\${HOME_EMBLEM_ID} .gk-he-spark-a {
  top: 16px;
  right: 16px;
  font-size: 14px;
  color: #38BDF8;
  text-shadow: 0 0 8px rgba(56, 189, 248, 0.75), 0 0 14px rgba(168, 85, 247, 0.45);
  animation: gkStarTwinkle 3.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-spark-b {
  bottom: 22px;
  left: 16px;
  font-size: 12px;
  color: #EC4899;
  text-shadow: 0 0 8px rgba(236, 72, 153, 0.72), 0 0 14px rgba(251, 191, 36, 0.42);
  animation: gkStarTwinkle 3.8s ease-in-out 1.4s infinite;
}
/* 低视口高度（如 1080p 高缩放屏）自适应收紧首页星钻与舞台尺寸，保障输入框视觉居中 */
@media (max-height: 820px) {
  #\${HOME_EMBLEM_ID} {
    width: 148px !important;
    height: 148px !important;
    min-width: 148px !important;
    min-height: 148px !important;
    margin: 0 auto 6px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-gem {
    width: 148px !important;
    height: 148px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-constellation {
    width: 372px;
    height: 372px;
  }
  #\${HOME_EMBLEM_ID} .gk-he-caustic {
    inset: 112px 22px -6px;
  }
  #\${HOME_STAGE_ID} {
    margin: 0 auto 10px;
    padding: 8px 14px 7px;
    gap: 4px;
  }
  #\${HOME_STAGE_ID} .gk-home-actor img {
    width: calc(46px * var(--gk-host-font-scale, 1));
    height: calc(46px * var(--gk-host-font-scale, 1));
  }
}
@media (max-height: 700px) {
  #\${HOME_EMBLEM_ID} {
    width: 116px !important;
    height: 116px !important;
    min-width: 116px !important;
    min-height: 116px !important;
    margin: 0 auto 4px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-gem {
    width: 116px !important;
    height: 116px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-constellation {
    width: 300px;
    height: 300px;
  }
  #\${HOME_EMBLEM_ID} .gk-he-caustic {
    inset: 88px 16px -4px;
  }
  #\${HOME_STAGE_ID} .gk-home-actor img {
    width: calc(40px * var(--gk-host-font-scale, 1));
    height: calc(40px * var(--gk-host-font-scale, 1));
  }
  #\${HOME_STAGE_ID} .gk-home-brand-foot {
    display: none;
  }
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"],
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"] span {
  background: linear-gradient(110deg, #1E1B4B 0%, #4F46E5 22%, #9333EA 46%, #DB2777 68%, #0284C7 88%, #1E1B4B 100%) !important;
  background-size: 240% 100% !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  color: transparent !important;
  font-weight: 600 !important;
  letter-spacing: -0.024em !important;
  line-height: 1.32 !important;
  text-align: center !important;
  animation: gkPrismHairlineFlow 9s linear infinite !important;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"],
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"] span {
  background: linear-gradient(110deg, #F8FAFC 0%, #7DD3FC 22%, #C4B5FD 46%, #F9A8D4 68%, #FDE68A 88%, #F8FAFC 100%) !important;
  background-size: 240% 100% !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  color: transparent !important;
  font-weight: 600 !important;
  letter-spacing: -0.024em !important;
  line-height: 1.32 !important;
  text-align: center !important;
  animation: gkPrismHairlineFlow 9s linear infinite !important;
}

html[data-gk-theme][data-gk-intensity="optical-neko"] {
  --gk-optical-prism-flow: linear-gradient(
    90deg,
    #38BDF8 0%,
    #6366F1 18%,
    #A855F7 36%,
    #EC4899 54%,
    #F59E0B 72%,
    #22D3EE 88%,
    #38BDF8 100%
  );
  --gk-optical-hairline: linear-gradient(
    90deg,
    transparent 0%,
    color-mix(in srgb, var(--gk-role-primary) 14%, transparent) 12%,
    color-mix(in srgb, var(--gk-role-primary) 68%, #ffffff) 34%,
    rgba(255, 255, 255, 0.96) 50%,
    color-mix(in srgb, var(--gk-role-accent2) 66%, #ffffff) 66%,
    color-mix(in srgb, var(--gk-role-accent3) 18%, transparent) 88%,
    transparent 100%
  );
  --gk-optical-rim-grad: radial-gradient(
    300px circle at var(--gk-rx, -999px) var(--gk-ry, -999px),
    color-mix(in srgb, var(--gk-optical-rim-core) calc(var(--gk-rim-alpha, 0) * 100%), transparent) 0%,
    color-mix(in srgb, var(--gk-role-primary) calc(var(--gk-rim-alpha, 0) * 92%), transparent) 16%,
    color-mix(in srgb, var(--gk-role-accent2) calc(var(--gk-rim-alpha, 0) * 78%), transparent) 38%,
    color-mix(in srgb, var(--gk-role-accent3) calc(var(--gk-rim-alpha, 0) * 48%), transparent) 62%,
    color-mix(in srgb, var(--gk-role-primary) calc(var(--gk-rim-alpha, 0) * 14%), transparent) 84%,
    transparent 100%
  );
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] {
  --background: #FFFFFF !important;
  --content: #FFFFFF !important;
  --body-background: #FFFFFF !important;
  --shell: #FFFFFF !important;
  --sidebar: #F4F6FA !important;
  --shell-canvas: #F4F6FA !important;
  --card: #FFFFFF !important;
  --gk-optical-canvas: #FFFFFF;
  --gk-optical-sidebar: #F4F6FA;
  --gk-optical-titlebar: #F6F8FB;
  --gk-optical-card-fill: #FFFFFF;
  --gk-optical-glass-fill: rgba(255, 255, 255, 0.92);
  --gk-optical-sheen: linear-gradient(178deg, rgba(255, 255, 255, 1) 0%, rgba(252, 253, 255, 0.88) 46%, rgba(246, 249, 255, 0.72) 100%);
  --gk-optical-border-top: rgba(255, 255, 255, 0.98);
  --gk-optical-border-base: rgba(15, 23, 42, 0.08);
  --gk-optical-shadow-card: inset 0 1px 0 #FFFFFF, 0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 26px -12px rgba(15, 23, 42, 0.09);
  --gk-optical-shadow-float: inset 0 1px 0 #FFFFFF, 0 2px 6px rgba(15, 23, 42, 0.05), 0 22px 52px -18px rgba(30, 58, 138, 0.14);
  --gk-optical-rim-core: rgba(255, 255, 255, 0.98);
  --gk-optical-specular-spot: rgba(255, 255, 255, 0.72);
}
html[data-gk-theme="cream-paper"][data-gk-intensity="optical-neko"][data-gk-scheme="light"] {
  --background: #FCF8F0 !important;
  --content: #FCF8F0 !important;
  --body-background: #FCF8F0 !important;
  --shell: #FCF8F0 !important;
  --sidebar: #F4EDE1 !important;
  --shell-canvas: #F4EDE1 !important;
  --card: #FFFDF8 !important;
  --gk-optical-canvas: #FCF8F0;
  --gk-optical-sidebar: #F4EDE1;
  --gk-optical-titlebar: #F7F1E6;
  --gk-optical-card-fill: #FFFDF8;
  --gk-optical-glass-fill: rgba(255, 253, 248, 0.92);
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] {
  --gk-optical-canvas: #101225;
  --gk-optical-sidebar: #0A0C1A;
  --gk-optical-titlebar: #0D0F20;
  --gk-optical-card-fill: rgba(24, 27, 48, 0.92);
  --gk-optical-glass-fill: rgba(20, 23, 42, 0.88);
  --gk-optical-sheen: linear-gradient(172deg, rgba(255, 255, 255, 0.068) 0%, rgba(168, 196, 255, 0.026) 34%, rgba(10, 12, 26, 0.24) 100%);
  --gk-optical-border-top: rgba(255, 255, 255, 0.15);
  --gk-optical-border-base: rgba(218, 228, 255, 0.09);
  --gk-optical-shadow-card: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 2px 8px rgba(0, 0, 0, 0.36), 0 18px 42px -14px rgba(0, 0, 0, 0.56);
  --gk-optical-shadow-float: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 12px rgba(0, 0, 0, 0.42), 0 28px 64px -18px rgba(0, 0, 0, 0.68);
  --gk-optical-rim-core: rgba(255, 255, 255, 0.94);
  --gk-optical-specular-spot: rgba(232, 242, 255, 0.11);
}
html[data-gk-theme="carbon-obsidian"][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] {
  --background: #07080B !important;
  --content: #07080B !important;
  --body-background: #07080B !important;
  --shell: #07080B !important;
  --sidebar: #040406 !important;
  --shell-canvas: #040406 !important;
  --card: #0E1016 !important;
  --gk-optical-canvas: #07080B;
  --gk-optical-sidebar: #040406;
  --gk-optical-titlebar: #060709;
  --gk-optical-card-fill: rgba(14, 16, 22, 0.96);
  --gk-optical-glass-fill: rgba(12, 14, 19, 0.92);
  --gk-optical-sheen: linear-gradient(172deg, rgba(255, 255, 255, 0.075) 0%, rgba(226, 232, 240, 0.018) 32%, rgba(4, 4, 6, 0.36) 100%);
  --gk-optical-border-top: rgba(226, 232, 240, 0.18);
  --gk-optical-border-base: rgba(203, 213, 225, 0.09);
}

/* 中性高通透表面层次（浅色回归纯白×冷银白，严格排除 Browser Hole） */
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-wallpaper="on"]) > body:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"], [data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-focus="1"]:not([data-gk-wallpaper="on"]) :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"], [data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) {
  background-color: var(--gk-optical-canvas) !important;
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-wallpaper="on"]) :is(.bg-sidebar, aside.bg-sidebar, div.bg-sidebar, [class*="bg-sidebar"]):not([data-has-browser-hole="true"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: var(--gk-optical-sidebar) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"]:not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--gk-role-primary) 7%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-primary) 3.5%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-primary) 1%, transparent) 52%,
      transparent 78%
    ),
    linear-gradient(
      0deg,
      color-mix(in srgb, var(--gk-role-accent2) 6.5%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent2) 3%, transparent) 26%,
      color-mix(in srgb, var(--gk-role-accent3) 0.8%, transparent) 56%,
      transparent 82%
    ) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="title-menu-bar"] {
  background: var(--gk-optical-titlebar) !important;
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="pane-titlebar-toolbar"] {
  background: color-mix(in srgb, var(--gk-optical-canvas) 94%, transparent) !important;
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
}

/* 顶栏收敛避免分散注意力，焦点光丝集中到输入框与悬浮卡并持续流动 */
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] [data-testid="title-menu-bar"]::before {
  opacity: 0 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="title-menu-bar"]::before {
  height: 1px !important;
  background: var(--gk-optical-hairline) !important;
  opacity: 0.95 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card::before,
html[data-gk-theme][data-gk-intensity="optical-neko"] .gk-overview-host::before {
  left: 8% !important;
  right: 8% !important;
  height: 1.5px !important;
  background: var(--gk-optical-prism-flow) !important;
  background-size: 260% 100% !important;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%) !important;
  mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%) !important;
  box-shadow: 0 0 12px color-mix(in srgb, var(--gk-role-primary) 34%, transparent) !important;
  opacity: 0.95 !important;
  animation: gkPrismHairlineFlow 5.5s linear infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-active="1"] .surface-composer-card::before,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-active="1"] .gk-overview-host::before {
  animation-duration: 2.4s !important;
  box-shadow: 0 0 16px color-mix(in srgb, var(--gk-role-accent2) 48%, transparent) !important;
}

/* 「开启新喵聊」水晶玻璃按钮 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"] {
  color: var(--foreground) !important;
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: var(--gk-optical-shadow-card), 0 6px 18px -10px color-mix(in srgb, var(--gk-role-primary) 24%, transparent) !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"]:hover {
  transform: translateY(-1px) !important;
  color: var(--gk-role-primary) !important;
  filter: none !important;
  box-shadow: var(--gk-optical-shadow-float), 0 10px 24px -10px var(--gk-role-glow) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"]::before {
  color: var(--gk-role-primary) !important;
  filter: drop-shadow(0 0 6px var(--gk-role-glow)) !important;
}

/* 悬浮 Overview 卡片：清透长过渡玻璃 + 鼠标跟随棱镜色散边框 + 琉璃半透猫耳尖 */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-glass-fill), var(--gk-optical-glass-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  backdrop-filter: blur(22px) saturate(145%) !important;
  box-shadow: var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="overview-panel"] > div:first-child {
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
  background: linear-gradient(180deg, color-mix(in srgb, var(--gk-role-primary) 5%, transparent) 0%, transparent 100%) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]) .gk-overview-host::after {
  opacity: 0.72 !important;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.94) 0%,
    color-mix(in srgb, var(--gk-role-primary) 76%, #ffffff) 45%,
    color-mix(in srgb, var(--gk-role-accent2) 60%, transparent) 100%
  ) !important;
  filter: drop-shadow(0 -2px 8px color-mix(in srgb, var(--gk-role-primary) 38%, transparent)) !important;
}

/* 输入框玻璃底座 + 鼠标跟随 300px 棱镜色散边框 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [id="antigravity.agentSidePanelInputBox"] > .surface-composer-card,
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  backdrop-filter: blur(20px) saturate(140%) !important;
  box-shadow: var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [id="antigravity.agentSidePanelInputBox"]:focus-within > .surface-composer-card,
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card:focus-within {
  border-color: transparent !important;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--gk-role-primary) 32%, transparent),
    0 0 0 4px color-mix(in srgb, var(--gk-role-primary) 10%, transparent),
    var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"],
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="permissions-selector-trigger"] {
  background: color-mix(in srgb, var(--gk-optical-card-fill) 86%, var(--gk-role-primary) 4%) !important;
  border: 1px solid var(--gk-optical-border-base) !important;
  box-shadow: inset 0 1px 0 var(--gk-optical-border-top) !important;
}

/* 用户消息气泡 & 侧栏选中项（焦点 2：纯白侧栏选中卡配左侧 3px 垂直流动炫彩棱镜光针） */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="user-message-bubble"], .agy-user-bubble) {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    linear-gradient(120deg, color-mix(in srgb, var(--gk-role-primary) 5%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2) 2.5%, transparent) 42%, transparent 82%),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="user-message-bubble"], .agy-user-bubble)::after {
  opacity: 0.48 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    linear-gradient(112deg, color-mix(in srgb, var(--gk-role-primary) 34%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2) 19%, transparent) 58%, color-mix(in srgb, var(--gk-role-primary) 10%, transparent) 100%),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 82%, #ffffff 18%) 0%, color-mix(in srgb, var(--gk-role-accent2) 64%, var(--gk-optical-border-base)) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 22px -10px var(--gk-role-glow), var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 14%;
  bottom: 14%;
  width: 3.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, var(--gk-role-primary, #6366F1) 26%, var(--gk-role-accent2, #38BDF8) 70%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 11px var(--gk-role-glow), 0 0 4px var(--gk-role-primary, #6366F1);
  animation: gkPrismVerticalFlow 4.6s linear infinite;
  pointer-events: none;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row):hover:not([data-selected="true"]):not(.gk-row-spinning) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 8%, var(--gk-optical-card-fill)) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="project-header"] {
  background: transparent !important;
  border-color: transparent !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="project-header"]::before {
  width: 2px !important;
  opacity: 0.72 !important;
  background: linear-gradient(180deg, transparent 0%, var(--gk-role-primary) 50%, transparent 100%) !important;
}

/* 底部地平线极光：深色保留高分暗夜极光（已靠顶部 mask 消除硬线），浅色重构为纯白下的高色差流动炫彩极光浪 */
@keyframes gkAuroraHorizonBreath {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.92; }
  50% { transform: translate3d(0, -1.5%, 0) scale(1.03); opacity: 1; }
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${AURORA_HOST_ID} {
  height: 46% !important;
  overflow: hidden !important;
  opacity: calc(var(--gk-ambient-alpha, 0.85) * 0.98);
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID} {
  background: linear-gradient(
    to top,
    color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 0%,
    color-mix(in srgb, var(--gk-role-accent2) 13%, transparent) 15%,
    color-mix(in srgb, var(--gk-role-accent3) 7%, transparent) 34%,
    color-mix(in srgb, var(--gk-role-primary) 2.5%, transparent) 56%,
    color-mix(in srgb, var(--gk-role-accent2) 0.7%, transparent) 78%,
    transparent 100%
  ) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID}::before {
  content: "";
  position: absolute;
  inset: 10% -12% -20% -12%;
  pointer-events: none;
  filter: blur(42px) saturate(125%);
  background:
    radial-gradient(
      52% 84% at 22% 96%,
      color-mix(in srgb, var(--gk-role-primary) 34%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-primary) 8%, transparent) 52%,
      color-mix(in srgb, var(--gk-role-primary) 2%, transparent) 78%,
      transparent 100%
    ),
    radial-gradient(
      50% 82% at 78% 96%,
      color-mix(in srgb, var(--gk-role-accent2) 28%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent2) 16%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-accent2) 6%, transparent) 52%,
      color-mix(in srgb, var(--gk-role-accent2) 1.5%, transparent) 78%,
      transparent 100%
    ),
    radial-gradient(
      46% 70% at 50% 94%,
      color-mix(in srgb, var(--gk-role-accent3) 22%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent3) 11%, transparent) 28%,
      color-mix(in srgb, var(--gk-role-accent3) 3.5%, transparent) 58%,
      transparent 100%
    );
  animation: gkAuroraHorizonBreath 9s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID}::after {
  content: "";
  position: absolute;
  inset: auto 0 0 0;
  height: 42%;
  pointer-events: none;
  background: radial-gradient(
    56% 52% at 50% 100%,
    var(--gk-optical-specular-spot) 0%,
    color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 24%,
    color-mix(in srgb, var(--gk-role-accent2) 11%, transparent) 52%,
    color-mix(in srgb, var(--gk-role-accent3) 3%, transparent) 78%,
    transparent 100%
  );
}

/* 焦点 4（浅色纯白专用）：收拢至底部 38%，彻底无灰脏，以高色差流动双浪极光衬托纯白画布 */
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID} {
  height: 38% !important;
  background: transparent !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID}::before {
  content: "";
  position: absolute;
  inset: 10% -12% -14% -12%;
  pointer-events: none;
  filter: blur(36px) saturate(145%);
  background:
    radial-gradient(
      44% 82% at 18% 96%,
      rgba(14, 165, 233, 0.48) 0%,
      rgba(56, 189, 248, 0.28) 28%,
      rgba(14, 165, 233, 0.09) 56%,
      transparent 82%
    ),
    radial-gradient(
      46% 84% at 82% 96%,
      rgba(236, 72, 153, 0.44) 0%,
      rgba(244, 114, 182, 0.25) 28%,
      rgba(236, 72, 153, 0.08) 56%,
      transparent 82%
    ),
    radial-gradient(
      42% 76% at 54% 92%,
      rgba(139, 92, 246, 0.40) 0%,
      rgba(168, 85, 247, 0.21) 32%,
      rgba(139, 92, 246, 0.06) 60%,
      transparent 84%
    );
  animation: gkAuroraFlowDriftA 7.2s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID}::after {
  content: "";
  position: absolute;
  inset: auto -8% -8% -8%;
  height: 58%;
  pointer-events: none;
  filter: blur(26px) saturate(135%);
  background:
    radial-gradient(
      38% 68% at 64% 96%,
      rgba(245, 158, 11, 0.34) 0%,
      rgba(251, 191, 36, 0.18) 32%,
      transparent 76%
    ),
    radial-gradient(
      42% 64% at 38% 96%,
      rgba(34, 211, 238, 0.34) 0%,
      rgba(56, 189, 248, 0.16) 36%,
      transparent 78%
    ),
    radial-gradient(
      52% 48% at 50% 100%,
      rgba(255, 255, 255, 0.78) 0%,
      rgba(255, 255, 255, 0.25) 45%,
      transparent 82%
    );
  animation: gkAuroraFlowDriftB 5.8s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-active="1"] #\${AURORA_HOST_ID}::before {
  animation-duration: 3.6s !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-active="1"] #\${AURORA_HOST_ID}::after {
  animation-duration: 3.0s !important;
}

/* 全局动态字号缩放（默认 100% 时零侵入；调整后协同放大侧栏与对话区） */
html[data-gk-theme][data-gk-font-scaled="1"] {
  font-size: calc(16px * var(--gk-host-font-scale, 1)) !important;
}
html[data-gk-theme][data-gk-font-scaled="1"] :is(aside.bg-sidebar, [data-testid="conversation-row-sidebar"]) {
  font-size: calc(13.5px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45 !important;
}
html[data-gk-theme][data-gk-font-scaled="1"] [data-testid="conversation-row-sidebar"] span.truncate {
  font-size: inherit !important;
}

/* 专注模式 & 静态动效统一关闭全量流光动画 */
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) :is(
  #\${AURORA_HOST_ID}::before,
  #\${AURORA_HOST_ID}::after,
  [data-testid="conversation-view"]::after,
  .surface-composer-card::before,
  .gk-overview-host::before,
  [data-testid="app-icon-new-conversation-button"]::before,
  [data-testid="conversation-row-sidebar"][data-selected="true"]::after,
  [data-testid="conversation-row-sidebar"].gk-row-spinning::before,
  #\${HOME_EMBLEM_ID} .gk-he-constellation,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-outer,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-mid,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-star,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-flare,
  #\${HOME_EMBLEM_ID} .gk-he-halo,
  #\${HOME_EMBLEM_ID} .gk-he-stage,
  #\${HOME_EMBLEM_ID} .gk-he-gem,
  #\${HOME_EMBLEM_ID} .gk-he-sheen::before,
  #\${HOME_EMBLEM_ID} .gk-he-sheen::after,
  #\${HOME_EMBLEM_ID} .gk-he-spark,
  .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
  [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
  [data-gk-home-title="1"],
  [data-gk-home-title="1"] span
) {
  animation: none !important;
}

/* v0.6.3：1. 去 optical-neko 思考条/文件卡/行内代码突兀紫框；2. 提浅色右下水印清晰度；3. 滚动底端留白防 Dock 挤占操作按钮 */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]) {
  background: transparent !important;
  border: 1px solid transparent !important;
  padding: 3px 6px !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover {
  background: rgba(15, 23, 42, 0.04) !important;
  border-color: rgba(15, 23, 42, 0.08) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover {
  background: rgba(255, 255, 255, 0.05) !important;
  border-color: rgba(255, 255, 255, 0.10) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="changed-files-card"], [data-testid="changed-files-card"] + div > div, [data-testid="artifact-card"], [data-testid="bubble-artifact-card"], .artifact-card, [data-testid="running-items-panel"]) {
  background-color: var(--gk-optical-card-fill) !important;
  background-image: var(--gk-optical-sheen) !important;
  border: 1px solid var(--gk-optical-border-base) !important;
  box-shadow: var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} {
  opacity: clamp(0.32, calc(var(--gk-watermark-opacity, 0.14) * 2.8), 0.52) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} img.gk-wm-sprite {
  filter: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} .gk-wm-tag {
  background: rgba(255, 255, 255, 0.78) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 28%, transparent) !important;
  opacity: 0.92 !important;
}
html[data-gk-theme] [data-testid="autoscroll-viewport"] > div:last-child {
  padding-bottom: 72px !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:is([data-gk-focus="1"], [data-gk-wallpaper="on"]) #\${AURORA_HOST_ID} {
  opacity: 0 !important;
}
`;
}
