/**
 * @file 宿主主题静态 CSS（Part A）：ensureThemeStyleTag() 函数头、预设变量、基础表面、顶栏、侧栏、对话导航与总览卡片样式。
 */

import { buildOverlayMotionTokenCss } from './overlay-motion-tokens.mjs';

/**
 * 转义 CSS 字符串中可能干扰内层模板字面量的字符。
 * @param {string} css
 * @returns {string}
 */
function escapeCssForInnerTemplate(css) {
  return String(css || '')
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${');
}

/**
 * 返回宿主主题基础样式与 `ensureThemeStyleTag()` 初始化片段（原 L713~L1746）。
 * @returns {string}
 */
export function buildThemeCssBaseSnippet() {
  const overlayMotionTokenCss = escapeCssForInnerTemplate(buildOverlayMotionTokenCss());
  return `    function ensureThemeStyleTag() {
      let st = document.getElementById(THEME_STYLE_ID);
      if (st && st.dataset.gkThemeStyleVer === THEME_STYLE_VERSION) return st;
      if (!st) {
        st = document.createElement('style');
        st.id = THEME_STYLE_ID;
      }
      st.dataset.gkThemeStyleVer = THEME_STYLE_VERSION;
      st.textContent = \`
\${buildPresetCssRules()}
${overlayMotionTokenCss}
html[data-gk-theme][data-gk-radius="compact"] {
  --gk-card-radius: 6px;
  --gk-r-sm: 3px; --gk-r-md: 6px; --gk-r-lg: 10px;
  --nux-radius-md: 8px !important; --nux-radius-lg: 10px !important; --nux-radius-xl: 14px !important; --nux-radius-2xl: 16px !important;
}
html[data-gk-theme][data-gk-radius="soft"] {
  --gk-card-radius: 12px;
  --gk-r-sm: 5px; --gk-r-md: 10px; --gk-r-lg: 14px;
  --nux-radius-md: 11px !important; --nux-radius-lg: 15px !important; --nux-radius-xl: 19px !important; --nux-radius-2xl: 21px !important;
}
html[data-gk-theme][data-gk-radius="round"] {
  --gk-card-radius: 18px;
  --gk-r-sm: 7px; --gk-r-md: 13px; --gk-r-lg: 18px;
  --nux-radius-md: 14px !important; --nux-radius-lg: 18px !important; --nux-radius-xl: 22px !important; --nux-radius-2xl: 26px !important;
}
html[data-gk-theme][data-gk-accent-on="1"] {
  --primary: var(--gk-role-primary) !important;
  --home-glow: var(--gk-role-glow) !important;
  --focus-ring-color: color-mix(in srgb, var(--gk-role-primary) 50%, transparent) !important;
  --nux-focus-ring: color-mix(in srgb, var(--gk-role-primary) 56%, transparent) !important;
}

/* === 1. 全局表面、代码语法对比度兜底与角色母题底纹（修复内层 bg-sidebar 覆盖、保留 Browser Hole 透明） === */
html[data-gk-theme][data-gk-scheme="dark"],
html[data-gk-theme][data-gk-scheme="dark"] body,
html[data-gk-theme][data-gk-scheme="dark"] body.theme-light {
  color-scheme: dark !important;
  --syntax-default-fg: #E6EDF3 !important;
  --syntax-comment: #8B949E !important;
  --syntax-keyword: #FF7B72 !important;
  --syntax-string: #A5D6FF !important;
  --syntax-number: #79C0FF !important;
  --syntax-function: #D2A8FF !important;
  --syntax-type: #FFA657 !important;
  --syntax-variable: #FFA657 !important;
  --syntax-operator: #FF7B72 !important;
  --syntax-punctuation: #C9D1D9 !important;
  --syntax-property: #79C0FF !important;
  --syntax-constant: #79C0FF !important;
  --syntax-tag: #7EE787 !important;
  --syntax-attribute: #79C0FF !important;
}
html[data-gk-theme][data-gk-scheme="light"],
html[data-gk-theme][data-gk-scheme="light"] body,
html[data-gk-theme][data-gk-scheme="light"] body.theme-dark {
  color-scheme: light !important;
  --syntax-default-fg: #1F2328 !important;
  --syntax-comment: #6E7781 !important;
  --syntax-keyword: #CF222E !important;
  --syntax-string: #0A3069 !important;
  --syntax-number: #0550AE !important;
  --syntax-function: #8250DF !important;
  --syntax-type: #953800 !important;
  --syntax-variable: #953800 !important;
  --syntax-operator: #CF222E !important;
  --syntax-punctuation: #24292F !important;
  --syntax-property: #0550AE !important;
  --syntax-constant: #0550AE !important;
  --syntax-tag: #116329 !important;
  --syntax-attribute: #0550AE !important;
}
html[data-gk-theme] > body:not([data-has-browser-hole="true"]) {
  background-color: var(--body-background, var(--background)) !important;
  color: var(--foreground) !important;
}
html[data-gk-theme] :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"]):not([data-has-browser-hole="true"]) {
  background-color: var(--content, var(--background)) !important;
}
html[data-gk-theme] :is(.bg-sidebar, aside.bg-sidebar, div.bg-sidebar, [class*="bg-sidebar"]):not([data-has-browser-hole="true"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: color-mix(in srgb, var(--sidebar) 90%, var(--gk-role-primary, #8b5cf6) 10%) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-intensity="optical-neko"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image: var(--gk-catnest-pattern), linear-gradient(180deg, var(--gk-role-tint, rgba(99,102,241,0.08)) 0%, transparent 45%, var(--gk-role-tint, rgba(99,102,241,0.06)) 100%) !important;
  background-size: 160px 160px, 100% 100% !important;
  background-repeat: repeat, no-repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(110% 34% at 15% 0%, color-mix(in srgb, var(--gk-role-primary) 13%, transparent), transparent 72%),
    radial-gradient(120% 38% at 50% 100%, color-mix(in srgb, var(--gk-role-accent2) 11%, transparent), transparent 75%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme] .bg-sidebar :is([class*="bg-sidebar"], [data-testid="section-header"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="vivid"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="vivid"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"]) {
  position: relative !important;
  isolation: isolate !important;
  background-color: var(--content, var(--background)) !important;
  background-image: var(--gk-catnest-pattern) !important;
  background-size: 160px 160px !important;
  background-repeat: repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"]) {
  position: relative !important;
  isolation: isolate !important;
  background-color: var(--content, var(--background)) !important;
  background-image: none !important;
}
/* 光学高定：柔和星绒主按钮与通透光影层次 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 88%, #ffffff 12%), color-mix(in srgb, var(--gk-role-accent2) 82%, var(--gk-role-primary) 18%)) !important;
  box-shadow: 0 10px 26px -10px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.58) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  background: color-mix(in srgb, var(--glass) 88%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--glass-border)) !important;
  box-shadow: 0 22px 54px -18px rgba(15, 23, 42, 0.22), 0 8px 24px -12px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular) !important;
}
html[data-gk-theme][data-gk-wallpaper="on"] body,
html[data-gk-theme][data-gk-wallpaper="on"] #root,
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-background"],
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-content"],
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-sidebar"]:not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]),
html[data-gk-theme][data-gk-wallpaper="on"] [data-testid="conversation-view"],
html[data-gk-theme][data-gk-wallpaper="on"] .agy-home {
  background-color: color-mix(in srgb, var(--background) 80%, transparent) !important;
  background-image: none !important;
}
/* 严格避让 Browser Hole */
html[data-gk-theme] :is(.browser-hole-ancestor, [data-pane-id], [data-main-content-body], [data-side-panel-body], [data-testid="conversation-view"], .agy-home)[data-has-browser-hole="true"],
html[data-gk-theme] > body[data-has-browser-hole="true"],
html[data-gk-theme] > body[data-has-drawer-browser-hole="true"] :is(.browser-hole-ancestor, .aux-drawer-backdrop) {
  background-color: transparent !important;
  background-image: none !important;
}
html[data-gk-theme] [data-testid="sidebar-split"] > div:nth-child(2):not([data-sash-handle]) {
  background: linear-gradient(180deg, var(--gk-role-primary), var(--gk-role-accent2), transparent) !important;
  opacity: 0.35;
}

/* === 1.9 窗口隐藏/最小化时暂停全部 CSS 动画（0 GPU 动画开销，与 host-injector dataset.gkHidden 联动） === */
html[data-gk-hidden="1"] *,
html[data-gk-hidden="1"] *::before,
html[data-gk-hidden="1"] *::after {
  animation-play-state: paused !important;
}

/* === 2. 顶部菜单栏 & 工具栏 === */
html[data-gk-theme] [data-testid="title-menu-bar"] {
  position: relative !important;
  background: linear-gradient(90deg, color-mix(in srgb, var(--sidebar) 88%, var(--gk-role-primary) 12%), color-mix(in srgb, var(--sidebar) 92%, var(--gk-role-accent2) 8%)) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--border)) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="title-menu-bar"]::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2.5px;
  pointer-events: none;
  background: var(--gk-role-gradient);
  opacity: 0.92;
}
html[data-gk-theme] [data-testid="title-menu-bar-item"] {
  border-radius: 7px !important;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme] [data-testid="title-menu-bar-item"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 15%, var(--card)) !important;
  color: var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="pane-titlebar-toolbar"] {
  background: color-mix(in srgb, var(--content) 82%, var(--gk-role-primary) 6%) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 18%, var(--border)) !important;
}

/* === 3. 左侧边栏按钮、项目头与选中项 === */
html[data-gk-theme] [data-testid="new-conversation-button"] {
  background: var(--gk-role-gradient) !important;
  color: #ffffff !important;
  border: 1px solid color-mix(in srgb, #ffffff 36%, transparent) !important;
  border-radius: var(--gk-r-md, 10px) !important;
  font-weight: 700 !important;
  box-shadow: 0 6px 16px -6px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.45) !important;
  transition: transform 0.18s var(--gk-ease-spring), box-shadow 0.2s ease, filter 0.18s ease !important;
}
html[data-gk-theme] [data-testid="new-conversation-button"]:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow: 0 10px 22px -6px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.6) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="new-conversation-button"]::before {
  content: "✦";
  margin-right: 5px;
  font-size: 11px;
  filter: drop-shadow(0 0 4px rgba(255,255,255,0.85));
}
html[data-gk-theme] [data-testid="project-header"] {
  position: relative !important;
  border-radius: var(--gk-r-md, 8px) !important;
  background: color-mix(in srgb, var(--card) 56%, var(--gk-role-tint, transparent)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 20%, transparent) !important;
  padding-left: 10px !important;
}
html[data-gk-theme] [data-testid="project-header"]::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
}
html[data-gk-theme] :is([data-testid="automations-button"], [data-testid="settings-button"]) {
  border-radius: var(--gk-r-md, 9px) !important;
  transition: background-color 0.16s ease, border-color 0.16s ease !important;
}
html[data-gk-theme] :is([data-testid="automations-button"], [data-testid="settings-button"]):hover {
  background: color-mix(in srgb, var(--gk-role-primary) 13%, var(--card)) !important;
}
/* === 脱敏录屏：一键隐藏侧边栏所有工作区、项目与历史对话列表（保留顶栏与底部设置位，零穿帮水印） === */
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar, [data-testid="sidebar-split"]) :is(
  [data-testid="project-header"],
  [data-testid="conversation-row-sidebar"],
  .agy-sidebar-row,
  [data-gk-privacy-ws="1"]
) {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
}
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar) [data-gk-privacy-ws-scroll="1"] {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
  scrollbar-width: none !important;
}
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar) [data-gk-privacy-ws-scroll="1"]::-webkit-scrollbar {
  display: none !important;
}
/* 侧边栏底部常驻脱敏按钮（清晰可见，一键切换侧边栏脱敏演示假工作区/假会话） */
#\${PRIVACY_WS_BTN_ID} {
  position: fixed;
  z-index: var(--gk-z-drawer, 2147483600);
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #60a5fa) 34%, var(--border, rgba(148, 163, 184, 0.28)));
  background: color-mix(in srgb, var(--card, #111827) 78%, var(--gk-role-primary, #60a5fa) 10%);
  color: color-mix(in srgb, var(--foreground, #e2e8f0) 88%, var(--gk-role-primary, #60a5fa) 12%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  opacity: 0.86;
  backdrop-filter: blur(10px);
  box-shadow: 0 3px 10px -4px rgba(2, 6, 23, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, ease), transform var(--gk-dur-fast, 160ms) var(--gk-ease-spring, ease), border-color var(--gk-dur-fast, 160ms) ease, background-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease;
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_BTN_ID} {
  background: color-mix(in srgb, var(--card, #ffffff) 86%, var(--gk-role-primary, #6366f1) 10%);
  color: color-mix(in srgb, var(--foreground, #0f172a) 84%, var(--gk-role-primary, #6366f1) 16%);
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366f1) 34%, rgba(15, 23, 42, 0.16));
  box-shadow: 0 3px 10px -4px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.86);
}
#\${PRIVACY_WS_BTN_ID} svg {
  width: 15px;
  height: 15px;
  display: block;
  pointer-events: none;
}
#\${PRIVACY_WS_BTN_ID}:hover,
#\${PRIVACY_WS_BTN_ID}:focus-visible {
  opacity: 1;
  transform: scale(1.06);
  border-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 72%, #ffffff 28%);
  box-shadow: 0 5px 14px -5px var(--gk-role-glow, rgba(96, 165, 250, 0.45)), inset 0 1px 0 rgba(255, 255, 255, 0.22);
  outline: none;
}
#\${PRIVACY_WS_BTN_ID}.is-active {
  opacity: 1;
  color: #ffffff;
  background: color-mix(in srgb, var(--gk-role-primary, #3b82f6) 54%, var(--card, #111827));
  border-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 82%, #ffffff 18%);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gk-role-primary, #60a5fa) 24%, transparent), 0 6px 14px -6px var(--gk-role-glow, rgba(96, 165, 250, 0.55));
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_BTN_ID}.is-active {
  color: #ffffff;
  background: color-mix(in srgb, var(--gk-role-primary, #6366f1) 82%, #1e1b4b 18%);
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366f1) 90%, #ffffff 10%);
}
/* === 脱敏演示模式：侧边栏假工作区与假会话浮层（无缝融合当前主题色与亮暗基底，方便晒主题截图） === */
#\${PRIVACY_WS_SHOWCASE_ID} {
  position: fixed;
  z-index: var(--gk-z-drawer, 2147483600);
  box-sizing: border-box;
  display: none;
  flex-direction: column;
  padding: 2px 8px 10px 8px;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  background: transparent;
  color: var(--foreground, #e2e8f0);
  font-family: inherit;
  font-size: calc(12.5px * var(--gk-host-font-scale, 1));
  user-select: none;
  opacity: 0;
  transform: translateY(4px);
  transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, ease), transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, ease);
}
#\${PRIVACY_WS_SHOWCASE_ID}.is-visible {
  display: flex;
  opacity: 1;
  transform: translateY(0);
}
#\${PRIVACY_WS_SHOWCASE_ID}::-webkit-scrollbar {
  width: 5px;
}
#\${PRIVACY_WS_SHOWCASE_ID}::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 28%, transparent);
  border-radius: 999px;
}
#\${PRIVACY_WS_SHOWCASE_ID}::-webkit-scrollbar-track {
  background: transparent;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-sec {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px 6px 6px;
  margin-bottom: 2px;
  color: color-mix(in srgb, var(--muted-foreground, #94a3b8) 88%, var(--gk-role-primary, #60a5fa) 12%);
  font-size: calc(11px * var(--gk-host-font-scale, 1));
  font-weight: 600;
  letter-spacing: 0.01em;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-sec-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-sec-bar {
  width: 3px;
  height: 11px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #60a5fa, #c084fc));
  box-shadow: 0 0 6px var(--gk-role-glow, rgba(96, 165, 250, 0.45));
  flex: 0 0 auto;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-sec-icons {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  opacity: 0.72;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-sec-icons svg {
  width: 12px;
  height: 12px;
  display: block;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-group {
  display: flex;
  flex-direction: column;
  margin-bottom: 8px;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px 5px 11px;
  margin: 2px 0 4px 0;
  border-radius: var(--gk-r-md, 8px);
  background: color-mix(in srgb, var(--card, #181f38) 56%, var(--gk-role-tint, transparent));
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #60a5fa) 20%, transparent);
  color: color-mix(in srgb, var(--foreground, #e2e8f0) 90%, var(--muted-foreground, #94a3b8) 10%);
  font-size: calc(12px * var(--gk-host-font-scale, 1));
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #60a5fa, #c084fc));
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj:hover {
  background: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 12%, var(--card, #181f38));
  border-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 34%, transparent);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj svg {
  width: 13px;
  height: 13px;
  flex: 0 0 auto;
  opacity: 0.78;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-collapse {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows var(--gk-dur-base, 220ms) var(--gk-ease-out, ease), opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, ease);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-group.is-collapsed .gk-ps-collapse {
  grid-template-rows: 0fr;
  opacity: 0;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-list {
  overflow: hidden;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px 6px 24px;
  border-radius: var(--gk-r-md, 9px);
  border: 1px solid transparent;
  background: transparent;
  color: color-mix(in srgb, var(--foreground, #e2e8f0) 86%, var(--muted-foreground, #94a3b8) 14%);
  font-size: calc(12px * var(--gk-host-font-scale, 1));
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 160ms ease, transform 160ms var(--gk-ease-spring, ease), box-shadow 180ms ease;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row:hover:not(.is-selected):not(.is-spinning) {
  background-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 10%, var(--card, #181f38));
  transform: translateX(2px);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row-time {
  flex: 0 0 auto;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1));
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.78;
  white-space: nowrap;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row-star {
  flex: 0 0 auto;
  font-size: 11px;
  line-height: 1;
  color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 74%, #ffffff 26%);
  text-shadow: 0 0 8px var(--gk-role-glow, rgba(96, 165, 250, 0.55));
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected {
  background-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 26%, var(--card, #1c223e));
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary, #60a5fa) 34%, var(--card, #1c223e)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary, #60a5fa)) 19%, var(--card, #1c223e)) 62%, color-mix(in srgb, var(--gk-role-primary, #60a5fa) 13%, var(--card, #1c223e)) 100%);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #60a5fa) 76%, #ffffff 24%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 20px -10px var(--gk-role-glow, rgba(96, 165, 250, 0.45)), 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #60a5fa) 22%, transparent);
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected {
  background-color: color-mix(in srgb, var(--gk-role-primary, #6366f1) 16%, var(--card, #ffffff));
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary, #6366f1) 20%, var(--card, #ffffff)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary, #6366f1)) 12%, var(--card, #ffffff)) 64%, color-mix(in srgb, var(--card, #ffffff) 94%, var(--gk-role-primary, #6366f1) 6%) 100%);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366f1) 62%, rgba(15, 23, 42, 0.14));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 16px -8px color-mix(in srgb, var(--gk-role-primary, #6366f1) 42%, transparent);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected .gk-ps-row-title {
  font-weight: 600;
}
html[data-gk-theme][data-gk-scheme="dark"] #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected .gk-ps-row-title {
  color: #ffffff;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 14%;
  bottom: 14%;
  width: 3.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, var(--gk-role-primary, #60a5fa) 26%, var(--gk-role-accent2, #38BDF8) 72%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 10px var(--gk-role-glow, rgba(96, 165, 250, 0.5)), 0 0 4px var(--gk-role-primary, #60a5fa);
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected::after {
  background: linear-gradient(180deg, var(--gk-role-primary, #6366F1) 0%, var(--gk-role-accent2, #38BDF8) 54%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 8px color-mix(in srgb, var(--gk-role-primary, #6366F1) 52%, transparent);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected::before {
  content: "✦";
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  line-height: 1;
  color: #ffffff;
  text-shadow: 0 0 8px var(--gk-role-primary, #60a5fa), 0 0 14px var(--gk-role-glow, rgba(96, 165, 250, 0.55));
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected::before {
  color: var(--gk-role-primary, #6366f1);
  text-shadow: 0 0 6px color-mix(in srgb, var(--gk-role-primary, #6366f1) 45%, transparent);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning:not(.is-selected) {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.14) 0%, rgba(6, 182, 212, 0.05) 66%, transparent 100%);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning:not(.is-selected):hover {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.21) 0%, rgba(6, 182, 212, 0.09) 72%, rgba(16, 185, 129, 0.03) 100%);
  border-color: rgba(52, 211, 153, 0.28);
  transform: translateX(2px);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning:not(.is-selected) .gk-ps-row-title {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, #6EE7B7 16%);
}
html[data-gk-theme][data-gk-scheme="light"] #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning:not(.is-selected) .gk-ps-row-title {
  color: color-mix(in srgb, var(--foreground, #0F172A) 78%, #047857 22%);
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning:not(.is-selected)::before {
  content: "";
  position: absolute;
  left: 10px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #34D399;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.22), 0 0 9px rgba(16, 185, 129, 0.88);
  transform: translateY(-50%);
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
  pointer-events: none;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected.is-spinning::after {
  background: linear-gradient(180deg, #34D399 0%, #10B981 36%, var(--gk-role-primary, #8B5CF6) 76%, var(--gk-role-accent2, #38BDF8) 100%);
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.72), 0 0 6px var(--gk-role-glow, rgba(96, 165, 250, 0.5));
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-selected.is-spinning::before {
  content: "";
  left: 10px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34D399;
  border: 1.5px solid rgba(255, 255, 255, 0.94);
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.30), 0 0 10px rgba(52, 211, 153, 0.92);
  text-shadow: none;
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
}
#\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-more {
  padding: 3px 8px 2px 24px;
  font-size: calc(11px * var(--gk-host-font-scale, 1));
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.72;
}
@media (prefers-reduced-motion: reduce) {
  #\${PRIVACY_WS_BTN_ID},
  #\${PRIVACY_WS_SHOWCASE_ID},
  #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-proj,
  #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-collapse,
  #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row {
    transition: none !important;
  }
  #\${PRIVACY_WS_SHOWCASE_ID} .gk-ps-row.is-spinning::before {
    animation: none !important;
  }
}
@keyframes gkRunDotPulse {
  0%, 100% { transform: translateY(-50%) scale(0.84); opacity: 0.72; }
  50% { transform: translateY(-50%) scale(1.16); opacity: 1; }
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row) {
  position: relative !important;
  border-radius: var(--gk-r-md, 9px) !important;
  transition: background-color 0.14s ease, border-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row):hover:not([data-selected="true"]):not(.gk-row-spinning) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 10%, var(--card)) !important;
  transform: translateX(2px);
}
/* === 侧栏会话双通道正交区分：1) 当前选中 = 唯一高饱和主题实心卡 + 左侧 3.5px 粗光柱 + ✦ 星芒 === */
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  background-color: color-mix(in srgb, var(--gk-role-primary) 26%, var(--card, #1c223e)) !important;
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary) 34%, var(--card, #1c223e)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 19%, var(--card, #1c223e)) 62%, color-mix(in srgb, var(--gk-role-primary) 13%, var(--card, #1c223e)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 76%, #ffffff 24%) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 20px -10px var(--gk-role-glow), 0 0 0 1px color-mix(in srgb, var(--gk-role-primary) 22%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  background-color: color-mix(in srgb, var(--gk-role-primary) 16%, var(--card, #ffffff)) !important;
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary) 20%, var(--card, #ffffff)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 12%, var(--card, #ffffff)) 64%, color-mix(in srgb, var(--card, #ffffff) 94%, var(--gk-role-primary) 6%) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 62%, rgba(15, 23, 42, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 16px -8px color-mix(in srgb, var(--gk-role-primary) 42%, transparent) !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  font-weight: 600 !important;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  color: #ffffff !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 14%;
  bottom: 14%;
  width: 3.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, var(--gk-role-primary, var(--primary)) 26%, var(--gk-role-accent2, #38BDF8) 72%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 10px var(--gk-role-glow), 0 0 4px var(--gk-role-primary, var(--primary));
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  background: linear-gradient(180deg, var(--gk-role-primary, #6366F1) 0%, var(--gk-role-accent2, #38BDF8) 54%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 8px color-mix(in srgb, var(--gk-role-primary, #6366F1) 52%, transparent);
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  content: "✦";
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  line-height: 1;
  color: #ffffff;
  text-shadow: 0 0 8px var(--gk-role-primary, var(--primary)), 0 0 14px var(--gk-role-glow);
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  color: var(--gk-role-primary, var(--primary));
  text-shadow: 0 0 6px color-mix(in srgb, var(--gk-role-primary, var(--primary)) 45%, transparent);
}

/* === 3.5 运行态独立语义通道（翡翠青绿呼吸光点 + 轻透无硬框绿晕）与运行旋转指示器 === */
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-color: transparent !important;
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.14) 0%, rgba(6, 182, 212, 0.05) 66%, transparent 100%) !important;
  border: 1px solid transparent !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.15) 0%, rgba(6, 182, 212, 0.05) 68%, transparent 100%) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]):hover {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.21) 0%, rgba(6, 182, 212, 0.09) 72%, rgba(16, 185, 129, 0.03) 100%) !important;
  border-color: rgba(52, 211, 153, 0.28) !important;
  transform: translateX(2px);
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, #6EE7B7 16%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: color-mix(in srgb, var(--foreground, #0F172A) 78%, #047857 22%) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  content: "";
  position: absolute;
  left: 11px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #34D399;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.22), 0 0 9px rgba(16, 185, 129, 0.88);
  transform: translateY(-50%);
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  background: #10B981;
  box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.22), 0 0 7px rgba(5, 150, 105, 0.58);
}
/* 叠加态：当前选中 且 正在运行（保留高饱和选中卡 + 翡翠→主题双色粗光柱 + 白环翡翠绿呼吸光点） */
html[data-gk-theme] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::after {
  background: linear-gradient(180deg, #34D399 0%, #10B981 36%, var(--gk-role-primary, #8B5CF6) 76%, var(--gk-role-accent2, #38BDF8) 100%) !important;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.72), 0 0 6px var(--gk-role-glow) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::before {
  content: "";
  left: 11px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34D399;
  border: 1.5px solid rgba(255, 255, 255, 0.94);
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.30), 0 0 10px rgba(52, 211, 153, 0.92);
  text-shadow: none;
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning [data-testid="status-loading-spinner"] {
  filter: drop-shadow(0 0 5px rgba(52, 211, 153, 0.68));
}
html[data-gk-theme]:not([data-gk-spinner="native"]) [data-testid="status-loading-spinner"] {
  position: relative !important;
  opacity: 1 !important;
  overflow: visible !important;
}
html[data-gk-theme]:is([data-gk-spinner="role-motif"], [data-gk-spinner="paw-bounce"]) [data-testid="status-loading-spinner"] > [data-agent-state-dot] {
  opacity: 0 !important;
}
@keyframes gkSpinnerOrbit {
  0% { transform: translate(-50%, -50%) rotate(0deg) scale(0.92); }
  50% { transform: translate(-50%, -50%) rotate(180deg) scale(1.08); }
  100% { transform: translate(-50%, -50%) rotate(360deg) scale(0.92); }
}
@keyframes gkSpinnerPawBounce {
  0%, 100% { transform: translate(-50%, -50%) rotate(-10deg) scale(0.92); }
  50% { transform: translate(-50%, -54%) rotate(10deg) scale(1.10); }
}
html[data-gk-theme]:is([data-gk-spinner="role-motif"], [data-gk-spinner="paw-bounce"]) [data-testid="status-loading-spinner"]::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 17px;
  height: 17px;
  pointer-events: none;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}
html[data-gk-theme][data-gk-spinner="role-motif"] [data-testid="status-loading-spinner"]::before {
  background-image: var(--gk-spinner-role-svg);
  animation: gkSpinnerOrbit 2.4s linear infinite;
}
html[data-gk-theme][data-gk-spinner="paw-bounce"] [data-testid="status-loading-spinner"]::before {
  background-image: var(--gk-spinner-paw-svg);
  animation: gkSpinnerPawBounce 1.15s ease-in-out infinite;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] {
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(1) {
  background-color: var(--gk-role-primary) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(2) {
  background-color: var(--gk-role-accent2) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(3) {
  background-color: var(--gk-role-accent3) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(4) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 55%, #ffffff) !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) [data-testid="status-loading-spinner"]::before {
  animation: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) .animate-shimmer-text .shimmer-text-content {
  color: color-mix(in srgb, var(--foreground) 72%, var(--gk-role-primary) 28%) !important;
}

/* === 3.6 左侧原生对话轮次导航栏 ([data-testid="conversation-navigator"]) 3 套主题美化 + 防误伤 === */
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] ol {
  position: relative !important;
  z-index: 1 !important;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] ol::before {
  content: "";
  position: absolute;
  inset: -6px 5px;
  z-index: -1;
  pointer-events: none;
  border-radius: 999px;
  opacity: 0;
  transition: opacity 0.22s ease, background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] button[data-testid="conversation-navigator-turn"] > span {
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-spring), opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out), background-color var(--gk-dur-base, 220ms) ease, box-shadow var(--gk-dur-base, 220ms) ease, filter var(--gk-dur-base, 220ms) ease !important;
}
/* 样式 1：星轨胶囊风（prism-capsule） */
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] ol::before {
  background: color-mix(in srgb, var(--glass, var(--card)) 82%, var(--gk-role-primary) 18%);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--glass-border, var(--border)));
  box-shadow: 0 8px 22px -10px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular, rgba(255, 255, 255, 0.4));
  backdrop-filter: blur(12px) saturate(135%);
  opacity: 0.35;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"]:is(:hover, :focus-within) ol::before {
  opacity: 1;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] button:not([data-active="true"]) > span {
  background-color: color-mix(in srgb, var(--gk-role-primary) 38%, var(--muted-foreground)) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  transform: scale(1.38) !important;
  background-color: var(--gk-role-primary) !important;
  box-shadow: 0 0 8px var(--gk-role-glow) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"][data-mode="dots"] button[data-active="true"] > span {
  width: 6px !important;
  height: 14px !important;
  border-radius: 999px !important;
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  box-shadow: 0 0 10px var(--gk-role-glow) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"][data-mode="chapters"] button[data-active="true"] > span {
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  box-shadow: 0 0 10px var(--gk-role-glow) !important;
}
/* 样式 2：星芒符号风（star-motif） */
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"] ol::before {
  left: 50%;
  right: auto;
  top: -4px;
  bottom: -4px;
  width: 1.5px;
  transform: translateX(-50%);
  background: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary) 36%, transparent) 20%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 36%, transparent) 80%, transparent 100%);
  opacity: 0.65;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"]:is(:hover, :focus-within) ol::before {
  opacity: 1;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button:not([data-active="true"]) > span {
  width: 5px !important;
  height: 5px !important;
  background-color: color-mix(in srgb, var(--gk-role-primary) 42%, var(--muted-foreground)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  width: 9px !important;
  height: 9px !important;
  border-radius: 0 !important;
  background: var(--gk-role-primary) !important;
  clip-path: polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%) !important;
  filter: drop-shadow(0 0 4px var(--gk-role-glow)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button[data-active="true"] > span {
  width: 11px !important;
  height: 11px !important;
  border-radius: 0 !important;
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  clip-path: polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%) !important;
  filter: drop-shadow(0 0 6px var(--gk-role-glow)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="chapters"] button[data-active="true"] > span {
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  filter: drop-shadow(0 0 5px var(--gk-role-glow)) !important;
}
/* 样式 3：极简微调风（subtle-tint） */
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] ol::before {
  opacity: 0 !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button:not([data-active="true"]) > span {
  background-color: color-mix(in srgb, var(--gk-role-primary) 32%, var(--muted-foreground)) !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  background-color: var(--gk-role-primary) !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button[data-active="true"] > span {
  background-color: var(--gk-role-primary) !important;
}
/* 悬停轮次预览卡片公共主题化（由 JS 预标 .gk-nav-card-popup，零 :has() 回溯，3 套美化共享，native 跳过） */
html[data-gk-theme]:not([data-gk-nav="native"]) .gk-nav-card-popup {
  position: relative !important;
  overflow: hidden !important;
  border-radius: var(--nux-radius-lg, 14px) !important;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border, var(--border))) !important;
  box-shadow: 0 14px 34px -12px var(--gk-role-glow), var(--glass-shadow, 0 12px 32px rgba(15, 23, 42, 0.16)) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  color: var(--foreground) !important;
}
html[data-gk-theme]:not([data-gk-nav="native"]):not([data-gk-focus="1"]):not([data-gk-intensity="minimal"]) .gk-nav-card-popup::before {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  top: 0;
  height: 2px;
  border-radius: 999px;
  pointer-events: none;
  background: var(--gk-role-gradient, var(--gk-role-primary));
  opacity: 0.9;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator-card"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 10%, transparent) !important;
}
/* 专注模式 / 极简档 / 静态动效收敛（绝不隐藏原生导航栏本身） */
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-intensity="minimal"]) [data-testid="conversation-navigator"] ol::before {
  opacity: 0 !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-intensity="minimal"]) [data-testid="conversation-navigator"] button > span {
  box-shadow: none !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-motion="off"] [data-testid="conversation-navigator"] * {
  transition: none !important;
}

/* === 4. 截图 2 红圈：悬浮 Overview 卡片全量二次元猫窝重绘 === */
html[data-gk-theme] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  position: relative !important;
  background: color-mix(in srgb, var(--glass) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border)) !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  box-shadow: 0 18px 44px -14px var(--gk-role-glow), var(--glass-shadow), inset 0 1px 0 var(--gk-specular) !important;
  overflow: visible !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .gk-overview-host::before {
  content: "";
  position: absolute;
  left: 14px;
  right: 14px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 3;
  background: var(--gk-role-gradient);
  box-shadow: 0 0 10px var(--gk-role-glow);
}
/* Vivid 与 Optical-Neko 档下 Overview 顶部双猫耳尖装饰（跟随角色主渐变着色） */
html[data-gk-theme]:is([data-gk-intensity="vivid"], [data-gk-intensity="optical-neko"]):not([data-gk-focus="1"]) .gk-overview-host::after {
  content: "";
  position: absolute;
  top: -11px;
  left: 18px;
  right: 18px;
  height: 12px;
  pointer-events: none;
  z-index: 2;
  background: var(--gk-role-gradient);
  filter: drop-shadow(0 -2px 6px var(--gk-role-glow));
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: left bottom, right bottom;
  -webkit-mask-size: 26px 12px, 26px 12px;
  -webkit-mask-image:
    url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 12'%3E%3Cpath d='M1 12 L8.5 1.2 Q10.5 -0.4 13.5 2.2 L25 12 Z' fill='black'/%3E%3C/svg%3E"),
    url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 12'%3E%3Cpath d='M25 12 L17.5 1.2 Q15.5 -0.4 12.5 2.2 L1 12 Z' fill='black'/%3E%3C/svg%3E");
}
html[data-gk-theme] [data-testid="overview-panel"] {
  background: transparent !important;
  color: var(--foreground) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] > div:first-child {
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 22%, var(--border)) !important;
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary) 10%, transparent), color-mix(in srgb, var(--gk-role-accent2) 8%, transparent)) !important;
  border-radius: var(--nux-radius-xl, 18px) var(--nux-radius-xl, 18px) 0 0 !important;
}
html[data-gk-theme] [data-testid="overview-panel"] .divide-y > * + * {
  border-top-color: color-mix(in srgb, var(--gk-role-primary) 16%, var(--border)) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"]) {
  position: relative !important;
  border-radius: 10px !important;
  transition: background-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"]):hover {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary) 15%, transparent), color-mix(in srgb, var(--gk-role-accent2) 9%, transparent)) !important;
  transform: translateX(2px);
  box-shadow: inset 3px 0 0 var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] svg {
  color: var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] span[class*="rounded"] {
  background: color-mix(in srgb, var(--gk-role-primary) 16%, var(--secondary)) !important;
  color: var(--gk-role-primary) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent) !important;
  font-weight: 700 !important;
}
/* 基米窝 × Swarm 合体一级直达入口（紧贴猫窝插件正上方，与原生行 100% 同款排版与悬停手感） */
.gk-unified-hive-entry {
  appearance: none !important;
  width: 100% !important;
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  padding: 6px 10px !important;
  margin: 1px 0 !important;
  border: 0 !important;
  border-radius: 8px !important;
  background: transparent !important;
  color: var(--foreground, #1e293b) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  line-height: 1.35 !important;
  text-align: left !important;
  cursor: pointer !important;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.14s ease !important;
}
.gk-unified-hive-entry:hover {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary, #6366f1) 14%, transparent), color-mix(in srgb, var(--gk-role-accent2, #ec4899) 8%, transparent)) !important;
  color: var(--gk-role-primary, #4f46e5) !important;
}
.gk-unified-hive-entry .gk-uh-icon {
  width: 16px !important;
  height: 16px !important;
  flex-shrink: 0 !important;
  border-radius: 4px !important;
  object-fit: contain !important;
}
.gk-unified-hive-entry .gk-uh-label {
  flex: 1 1 auto !important;
  min-width: 0 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.gk-unified-hive-entry .gk-uh-badge {
  flex-shrink: 0 !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary, #6366f1) 14%, transparent) !important;
  color: var(--gk-role-primary, #6366f1) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366f1) 26%, transparent) !important;
}

/* 左侧边栏顶部导航区「猫窝插件」正下方常驻《基米窝》一级直达入口 */
.gk-sidebar-hive-entry-wrap {
  margin-top: 4px !important;
  width: 100% !important;
  display: flex !important;
  align-items: center !important;
}
.gk-sidebar-hive-entry {
  appearance: none !important;
  width: 100% !important;
  min-height: 36px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: flex-start !important;
  gap: 8px !important;
  padding: 6px 10px !important;
  border-radius: 10px !important;
  border: 1px solid transparent !important;
  background: transparent !important;
  color: var(--foreground, #f1f5f9) !important;
  font-size: inherit !important;
  font-weight: 500 !important;
  line-height: 1.35 !important;
  text-align: left !important;
  cursor: pointer !important;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease !important;
}
.gk-sidebar-hive-entry:hover,
.gk-sidebar-hive-entry:focus-visible {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary, #6366f1) 16%, transparent), color-mix(in srgb, var(--gk-role-accent2, #ec4899) 10%, transparent)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366f1) 30%, transparent) !important;
  color: var(--gk-role-primary, #a5b4fc) !important;
}
.gk-sidebar-hive-entry:active {
  transform: scale(0.985) !important;
}
.gk-sidebar-hive-entry .gk-sh-icon-box {
  width: 16px !important;
  height: 16px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0 !important;
}
.gk-sidebar-hive-entry .gk-sh-icon {
  width: 16px !important;
  height: 16px !important;
  border-radius: 4px !important;
  object-fit: contain !important;
  display: block !important;
}
.gk-sidebar-hive-entry .gk-sh-icon-fallback {
  font-size: 14px !important;
  line-height: 1 !important;
  color: var(--gk-role-primary, #818cf8) !important;
}
.gk-sidebar-hive-entry .gk-sh-label {
  flex: 1 1 auto !important;
  min-width: 0 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.gk-sidebar-hive-entry .gk-sh-badge {
  flex-shrink: 0 !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary, #6366f1) 14%, transparent) !important;
  color: var(--gk-role-primary, #818cf8) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366f1) 28%, transparent) !important;
}
@media (prefers-reduced-motion: reduce) {
  .gk-sidebar-hive-entry {
    transition: none !important;
  }
  .gk-sidebar-hive-entry:active {
    transform: none !important;
  }
}

/* === 5. 对话区底部角色极光 + 角落透明角色立绘纹章水印 === */
#\${AURORA_HOST_ID} {
  position: absolute;
  inset: auto 0 0 0;
  height: 34%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(66% 92% at 20% 100%, var(--gk-aurora-1, rgba(59,130,246,0.26)), transparent 72%),
    radial-gradient(60% 88% at 78% 100%, var(--gk-aurora-2, rgba(236,72,153,0.20)), transparent 74%),
    radial-gradient(48% 68% at 50% 98%, var(--gk-aurora-3, rgba(34,211,238,0.14)), transparent 70%);
  transition: background 0.9s ease, opacity 0.45s ease;
  opacity: calc(var(--gk-ambient-alpha, 0.85) * 0.96);
}
html[data-gk-focus="1"] #\${AURORA_HOST_ID},
html[data-gk-wallpaper="on"] #\${AURORA_HOST_ID},
html[data-gk-intensity="minimal"] #\${AURORA_HOST_ID} {
  opacity: 0 !important;
}
html[data-gk-theme] :is([data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) > [data-gk-fg="static"] {
  position: relative;
  z-index: 1;
}
html[data-gk-theme] :is([data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) > [data-gk-fg="rel"] {
  z-index: 1;
}

#\${WATERMARK_ID} {
  position: absolute;
  right: 18px;
  bottom: 112px;
  width: 240px;
  height: 240px;
  z-index: 0;
  pointer-events: none;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: var(--gk-watermark-opacity, 0.14);
  transition: opacity 0.4s ease, transform 0.5s var(--gk-ease-out);
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} {
  opacity: calc(var(--gk-watermark-opacity, 0.12) * 0.86);
  width: 176px;
  height: 176px;
  right: 22px;
  bottom: 118px;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} .gk-wm-crest {
  display: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} img.gk-wm-sprite {
  width: 146px;
  height: 146px;
  mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} .gk-wm-tag {
  background: transparent;
  border-color: color-mix(in srgb, var(--gk-role-primary) 22%, transparent);
  opacity: 0.72;
}
html[data-gk-focus="1"] #\${WATERMARK_ID},
html[data-gk-intensity="minimal"] #\${WATERMARK_ID} {
  display: none !important;
}
#\${WATERMARK_ID} .gk-wm-crest {
  position: absolute;
  inset: 0;
  width: 240px;
  height: 240px;
  opacity: 0.92;
  animation: gkWmSpin 44s linear infinite;
}
html[data-gk-motion="off"] #\${WATERMARK_ID} .gk-wm-crest {
  animation: none !important;
}
@keyframes gkWmSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
#\${WATERMARK_ID} img.gk-wm-sprite {
  position: relative;
  width: 152px;
  height: 152px;
  object-fit: contain;
  background: transparent !important;
  filter: none;
}
#\${WATERMARK_ID} .gk-wm-tag {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 9.5px !important;
  font-weight: 800;
  letter-spacing: 0.16em;
  white-space: nowrap;
  color: var(--gk-role-primary, #8b5cf6);
  background: color-mix(in srgb, var(--card) 75%, transparent);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 35%, transparent);
}

/* === 6. 组件级二次元精修：输入栏、气泡、AI富文本、代码块、弹窗 === */
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox {
  position: relative !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox > .surface-composer-card,
html[data-gk-theme] .surface-composer-card {
  position: relative !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  background: color-mix(in srgb, var(--gk-composer-bg) 94%, var(--gk-role-primary) 6%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border)) !important;
  box-shadow: 0 14px 36px -12px var(--gk-role-glow), var(--gk-composer-shadow) !important;
  transition: border-color 0.24s ease, box-shadow 0.26s var(--gk-ease-spring), transform 0.22s var(--gk-ease-spring) !important;
}
html[data-gk-theme] .surface-composer-card::before {
  content: "";
  position: absolute;
  left: 14px;
  right: 14px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 2;
  background: var(--gk-role-gradient, linear-gradient(90deg, #3b82f6, #a855f7, #ec4899));
  opacity: 0.88;
  transition: opacity 0.25s ease, filter 0.25s ease;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .surface-composer-card::after {
  content: "✦";
  position: absolute;
  top: 7px;
  right: 12px;
  font-size: 11px;
  line-height: 1;
  color: var(--gk-role-primary);
  opacity: 0.72;
  pointer-events: none;
  filter: drop-shadow(0 0 6px var(--gk-role-glow));
}
html[data-gk-td-corner-star="1"] .surface-composer-card::after {
  opacity: 0 !important;
}
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox:focus-within > .surface-composer-card,
html[data-gk-theme] .surface-composer-card:focus-within {
  border-color: color-mix(in srgb, var(--gk-role-primary) 64%, var(--glass-border)) !important;
  box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary) 20%, transparent), var(--gk-composer-shadow) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"],
html[data-gk-theme] [data-testid="permissions-selector-trigger"] {
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--secondary)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--border)) !important;
}
html[data-gk-theme] [data-testid="send-button"]:not(:disabled) {
  background: var(--gk-role-gradient) !important;
  color: #fff !important;
  box-shadow: 0 4px 12px var(--gk-role-glow) !important;
}
@keyframes gkComposerBreath {
  0%, 100% {
    opacity: 0.72;
    transform: scaleX(0.96);
  }
  50% {
    opacity: 1;
    transform: scaleX(1);
  }
}
.gk-composer-glow-active > .surface-composer-card,
.gk-composer-glow-active.surface-composer-card {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gk-role-primary) 54%, transparent), 0 0 24px var(--gk-role-glow), var(--gk-composer-shadow) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 68%, transparent) !important;
}
.gk-composer-glow-active > .surface-composer-card::before,
.gk-composer-glow-active.surface-composer-card::before {
  animation: gkComposerBreath 2.6s ease-in-out infinite !important;
  will-change: opacity, transform;
}

/* 用户消息气泡 */
html[data-gk-theme] .agy-user-bubble-frame {
  background: transparent !important;
  border: 0 !important;
  padding: 0 !important;
  box-shadow: none !important;
}
html[data-gk-theme] :is([data-testid="user-message-bubble"], .agy-user-bubble) {
  position: relative !important;
  border-radius: var(--nux-radius-lg, 15px) !important;
  padding: 11px 16px !important;
  background-color: color-mix(in srgb, var(--gk-bubble-bg, var(--card)) 88%, var(--gk-role-primary) 12%) !important;
  background-image: linear-gradient(125deg, color-mix(in srgb, var(--gk-role-primary) 14%, transparent), color-mix(in srgb, var(--gk-role-accent2) 9%, transparent) 60%, transparent), var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 40%, var(--card-border)) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary), inset 0 1px 0 var(--gk-specular), 0 10px 24px -12px var(--gk-role-glow) !important;
  transition: transform 0.22s var(--gk-ease-spring), box-shadow 0.24s ease, border-color 0.22s ease !important;
}
html[data-gk-theme] :is([data-testid="user-message-bubble"], .agy-user-bubble)::after {
  content: "✦✧";
  position: absolute;
  top: 5px;
  right: 9px;
  font-size: 9.5px;
  line-height: 1;
  color: var(--gk-role-primary, var(--primary));
  opacity: 0.72;
  pointer-events: none;
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}

/* AI 回答区域内引用块、表格、行内代码与思考折叠 */
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) blockquote {
  border-left: 3px solid var(--gk-role-primary) !important;
  background: color-mix(in srgb, var(--gk-role-primary) 8%, var(--card)) !important;
  border-radius: 0 10px 10px 0 !important;
  padding: 8px 12px !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) :not(pre) > code {
  background: color-mix(in srgb, var(--gk-role-primary) 12%, var(--secondary)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, transparent) !important;
  border-radius: 6px !important;
  padding: 1px 5px !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) table {
  border-radius: 10px !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--border)) !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) th {
  background: color-mix(in srgb, var(--gk-role-primary) 14%, var(--secondary)) !important;
}
html[data-gk-theme] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"] {
  border-radius: var(--gk-r-sm, 7px) !important;
  padding: 3px 10px !important;
  background: color-mix(in srgb, var(--card) 72%, var(--gk-role-primary) 8%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 20%, transparent) !important;
  color: var(--foreground) !important;
  transition: background-color 0.14s ease, border-color 0.16s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 16%, var(--secondary)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 40%, var(--border)) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"][aria-expanded="true"]::before {
  content: "✦";
  margin-right: 4px;
  font-size: 10px;
  color: var(--gk-role-primary, var(--primary));
  text-shadow: 0 0 8px var(--gk-role-glow);
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-left: 2px solid var(--gk-role-primary, var(--primary)) !important;
  border-image: linear-gradient(180deg, var(--gk-role-primary, #8b5cf6), var(--gk-role-accent2, #ec4899), transparent) 1 !important;
  padding-left: 12px !important;
  margin: 4px 0 8px 8px !important;
}

/* 文件变更卡 / Artifact 卡 / 代码块 / 弹窗 / 细滚动条 */
html[data-gk-theme] :is([data-testid="changed-files-card"], [data-testid="changed-files-card"] + div > div, [data-testid="artifact-card"], [data-testid="bubble-artifact-card"], .artifact-card, [data-testid="running-items-panel"]) {
  border-radius: var(--gk-r-lg, 14px) !important;
  background-color: color-mix(in srgb, var(--card) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--card-border)) !important;
  box-shadow: inset 0 1px 0 var(--gk-specular), var(--nux-chip-shadow) !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="artifact-view"]) pre {
  position: relative !important;
  border-radius: var(--gk-r-md, 10px) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--card-border)) !important;
  background-color: var(--editor-code-block-background, var(--onyx-well)) !important;
  box-shadow: inset 0 2px 0 color-mix(in srgb, var(--gk-role-primary) 35%, transparent), inset 0 1px 0 var(--gk-specular) !important;
}
html[data-gk-theme] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"]) {
  border-radius: 8px !important;
  background-color: color-mix(in srgb, var(--gk-tonal-3, var(--secondary)) 88%, var(--gk-role-primary) 12%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--card-border)) !important;
}
html[data-gk-theme] :is(.agy-overlay, .surface-glass, div[role="dialog"]:not(.agy-overlay), [role="menu"]) {
  background-color: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 96%, var(--background) 4%) !important;
  backdrop-filter: blur(10px) saturate(125%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border)) !important;
  box-shadow: 0 16px 40px -12px var(--gk-role-glow), var(--glass-shadow) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] :is(.agy-overlay, .surface-glass, div[role="dialog"]:not(.agy-overlay), [role="menu"]) {
  background-color: color-mix(in srgb, #14182c 96%, var(--gk-role-primary, #38BDF8) 4%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is(.agy-overlay, .surface-glass, div[role="dialog"]:not(.agy-overlay), [role="menu"]) {
  background-color: rgba(255, 255, 255, 0.985) !important;
}
html[data-gk-theme] :is([data-testid="overlay-scrollbar-thumb"], [data-testid="vertical-scrollbar-thumb"], [data-testid="horizontal-scrollbar-thumb"]) {
  background-color: var(--gk-scroll-thumb) !important;
  border-radius: 999px !important;
}
html[data-gk-theme] ::-webkit-scrollbar { width: 6px; height: 6px; }
html[data-gk-theme] ::-webkit-scrollbar-track { background: transparent; }
html[data-gk-theme] ::-webkit-scrollbar-thumb { background: var(--gk-scroll-thumb); border-radius: 999px; }
html[data-gk-theme] ::-webkit-scrollbar-thumb:hover { background: var(--gk-scroll-thumb-hover); }
html[data-gk-motion="off"] *, html[data-gk-focus="1"] * { scroll-behavior: auto !important; }
html[data-gk-smooth="1"] * { scroll-behavior: smooth; }
`;
}
