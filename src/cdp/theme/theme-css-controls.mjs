/**
 * @file 宿主主题静态 CSS（Part C）：浅色晶面侧栏透光、LIGHT_CRYSTAL_CSS 挂载点、Modern Shell 控件群与 ensureThemeStyleTag() 闭合。
 */

/**
 * 返回宿主主题浅色晶面与控件群 CSS 片段及 `ensureThemeStyleTag()` 闭合（原 L3516~L4386）。
 * @returns {string}
 */
export function buildThemeCssControlsSnippet() {
  return `/* ================================================================
   浅色光学晶面体系：默认 liquid（液态棱镜），其余 prism（厚晶棱脊）/ depth（极光晶柱）收纳于精细工坊
   ================================================================ */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] [data-testid="title-menu-bar"] {
  background: linear-gradient(90deg, color-mix(in srgb, var(--sidebar, #F6F8FB) 72%, #FFFFFF 28%), color-mix(in srgb, var(--card, #FFFFFF) 82%, #F8FAFC 18%)) !important;
  color: var(--foreground, #0F172A) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] [data-testid="title-menu-bar"]::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: auto !important;
  bottom: 0 !important;
  height: 1px !important;
  opacity: 0.62 !important;
  pointer-events: none;
}

/* 浅色晶面侧栏内部纯结构容器透光：严禁误伤带 hover:bg-sidebar-* 等类名的按钮与会话项，且置于 LIGHT_CRYSTAL_CSS 之前让晶面控件样式永远优先 */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-focus="1"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar) :is([class*="bg-sidebar"], [data-testid="section-header"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: transparent !important;
  background-image: none !important;
}

\${LIGHT_CRYSTAL_CSS}

/* ================================================================
   浅色模式左侧会话栏专属控件重构（深色模式保持原样；浅色建立 4 层一眼辨识体系）
   1) 工作区分组标题：淡主题冰雾色带 + 主题色文件夹图标 + 700 粗体章节标题 + 12px 组间留白（无投影、无左竖条，绝不与选中胶囊撞脸）
   2) 当前选中会话：全栏唯一「深彩釉主题实心宝石胶囊」+ 纯白加粗标题 + 冰白星芒 + 亮彩内嵌光条
   3) 后台运行会话：极清透白底薄荷细描边标签 + 左侧翡翠绿呼吸光点（空心浅描边 vs 实心深釉）
   4) 选中且运行：深彩釉实心胶囊 + 翡翠荧光双色左光条 + 白环翡翠绿呼吸光点
   ================================================================ */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"] {
  position: relative !important;
  margin: 12px 4px 5px !important;
  padding: 5px 10px 5px 14px !important;
  border-radius: 8px !important;
  background-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 9%, #EEF2F9) !important;
  background-image: linear-gradient(92deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 13%, rgba(226, 232, 240, 0.78)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 8%, rgba(241, 245, 249, 0.62)) 64%, rgba(241, 245, 249, 0.30) 100%) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 18%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 36%, #1E293B 64%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.02em !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"] svg {
  color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 86%, #1E293B 14%) !important;
  filter: drop-shadow(0 1px 2px color-mix(in srgb, var(--gk-role-primary, #6366F1) 28%, transparent));
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"]::before {
  content: "" !important;
  display: block !important;
  position: absolute !important;
  left: 4px !important;
  top: 18% !important;
  bottom: 18% !important;
  width: 2.5px !important;
  opacity: 1 !important;
  border-radius: 999px !important;
  background: linear-gradient(180deg, #0EA5E9 0%, #6366F1 52%, #EC4899 100%) !important;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.56) !important;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"]:hover {
  background-image: linear-gradient(92deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 18%, rgba(226, 232, 240, 0.86)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, rgba(241, 245, 249, 0.72)) 68%, rgba(241, 245, 249, 0.42) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 30%, rgba(15, 23, 42, 0.12)) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 48%, #0F172A 52%) !important;
}

/* 浅色当前选中会话：全栏唯一「深彩釉主题实心宝石胶囊」（高对比纯白字 + 冰白星芒 + 亮彩左光条） */
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  --gk-sel-row-end: color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 32%, #1D264A 68%);
  --onyx-selected: var(--gk-sel-row-end) !important;
  --onyx-raised: var(--gk-sel-row-end) !important;
  --onyx-key: var(--gk-sel-row-end) !important;
  --onyx-well: var(--gk-sel-row-end) !important;
  --sidebar: var(--gk-sel-row-end) !important;
  --sidebar-secondary: var(--gk-sel-row-end) !important;
  --sidebar-muted: var(--gk-sel-row-end) !important;
  --sidebar-accent: var(--gk-sel-row-end) !important;
  --card: var(--gk-sel-row-end) !important;
  --secondary: var(--gk-sel-row-end) !important;
  --muted: var(--gk-sel-row-end) !important;
  --background: var(--gk-sel-row-end) !important;
  --body-background: var(--gk-sel-row-end) !important;
  --content: var(--gk-sel-row-end) !important;
  --shell: var(--gk-sel-row-end) !important;
  --accent: var(--gk-sel-row-end) !important;
  --popover: var(--gk-sel-row-end) !important;
  background-color: #161D38 !important;
  background-image:
    linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 46%, #131932 54%) 0%, var(--gk-sel-row-end) 100%) !important;
  background-origin: border-box !important;
  background-clip: border-box !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 62%, rgba(255, 255, 255, 0.36)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 8px 20px -8px color-mix(in srgb, var(--gk-role-primary, #6366F1) 62%, rgba(15, 23, 42, 0.44)), 0 2px 6px -2px rgba(15, 23, 42, 0.24) !important;
  color: #FFFFFF !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  color: #FFFFFF !important;
  font-weight: 600 !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] :is(span, div, time, button, svg):not(.truncate):not([data-testid="status-loading-spinner"]):not([data-agent-state-dot]) {
  color: rgba(255, 255, 255, 0.80) !important;
}
/* 覆写浅色选中行右侧悬停操作区及渐隐遮罩，避免原生浅色/白色底盖在深色胶囊上发白 */
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] :is([class*="bg-gradient-to-l"], [class*="bg-linear-to-l"], [class*="from-"], [style*="linear-gradient"]):not(button):not([role="button"]):not([data-testid="status-loading-spinner"]):not([data-agent-state-dot]) {
  --tw-gradient-from: var(--gk-sel-row-end, #1D264A) !important;
  --tw-gradient-via: var(--gk-sel-row-end, #1D264A) !important;
  background-color: transparent !important;
  background-image: linear-gradient(90deg, transparent 0%, var(--gk-sel-row-end, #1D264A) 38%, var(--gk-sel-row-end, #1D264A) 100%) !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] :is(div, span):is([class*="bg-sidebar"], [class*="bg-onyx"], [class*="bg-card"], [class*="bg-background"], [class*="bg-muted"], [class*="bg-secondary"], [class*="bg-accent"], [class*="bg-popover"], [class*="bg-white"], [class*="bg-slate-"], [class*="bg-zinc-"], [class*="bg-gray-"], [class*="bg-neutral-"]):not(button):not([data-testid="new-conversation-button"]):not(.rounded-full):not([class*="gradient"]):not([class*="linear"]):not([class*="from-"]):not([data-testid="status-loading-spinner"]):not([data-agent-state-dot]) {
  background-color: var(--gk-sel-row-end, #1D264A) !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] button {
  background-color: transparent !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] button:hover {
  background-color: rgba(255, 255, 255, 0.16) !important;
  color: #FFFFFF !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 3px;
  top: 18%;
  bottom: 18%;
  width: 3px;
  border-radius: 999px;
  background: linear-gradient(180deg, #E0F2FE 0%, #7DD3FC 44%, var(--gk-role-accent3, #F472B6) 100%) !important;
  box-shadow: 0 0 8px rgba(125, 211, 252, 0.82) !important;
  animation: none !important;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  content: "✦";
  left: 11px;
  color: #FFFFFF !important;
  text-shadow: 0 0 8px rgba(125, 211, 252, 0.92), 0 0 14px rgba(255, 255, 255, 0.58) !important;
}

/* 浅色后台运行会话（未选中）：极清透白底薄荷细描边 + 翡翠绿呼吸光点（空心轻描边 vs 实心深彩釉，零混淆） */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-color: rgba(255, 255, 255, 0.68) !important;
  background-image: linear-gradient(92deg, rgba(16, 185, 129, 0.09) 0%, rgba(255, 255, 255, 0.78) 54%, rgba(240, 253, 250, 0.60) 100%) !important;
  border: 1px solid rgba(16, 185, 129, 0.36) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 2px 8px -4px rgba(16, 185, 129, 0.22) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]):hover {
  background-image: linear-gradient(92deg, rgba(16, 185, 129, 0.14) 0%, rgba(255, 255, 255, 0.90) 60%, rgba(236, 253, 245, 0.76) 100%) !important;
  border-color: rgba(5, 150, 105, 0.52) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px rgba(16, 185, 129, 0.30) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: #064E3B !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  background: #10B981 !important;
  box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.22), 0 0 8px rgba(5, 150, 105, 0.56) !important;
}

/* 浅色叠加态（当前选中 且 正在运行）：深彩釉实心胶囊 + 翡翠荧光双色左光条 + 白环翡翠绿呼吸光点 */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::after {
  background: linear-gradient(180deg, #6EE7B7 0%, #10B981 42%, #38BDF8 100%) !important;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.88) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::before {
  content: "";
  left: 11px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34D399 !important;
  border: 1.5px solid rgba(255, 255, 255, 0.96) !important;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.34), 0 0 10px rgba(52, 211, 153, 0.95) !important;
  text-shadow: none !important;
}

/* 液晶光学介质 Canvas v2：z-index:0 垫在所有半透液态玻璃控件之下（#root z-index:1），backdrop-filter 真实折射其流动炫光；壁纸/浏览器洞/专注/深色一律隐藏并还原背景 */
#\${LIGHT_CRYSTAL_CANVAS_ID} {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 0;
  pointer-events: none;
  mix-blend-mode: normal;
  contain: strict;
}
html[data-gk-scheme="dark"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-wallpaper="on"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-focus="1"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-has-browser-hole="1"] #\${LIGHT_CRYSTAL_CANVAS_ID} {
  display: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] > body > #root {
  position: relative;
  z-index: 1;
}
/* 浅色晶面底板保真：html 与 body 始终保持当前浅色预设的真实不透明画布色，杜绝透明漏出 Electron 黑底板与顶栏 DWM 黑条，仅让 #root 内布局壳体通透以叠加 z-index:0 透明焦散光场 */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-has-browser-hole="1"]),
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-has-browser-hole="1"]) > body:not([data-has-browser-hole="true"]) {
  background-color: var(--body-background, var(--background, #FFFFFF)) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-focus="1"]):not([data-gk-has-browser-hole="1"]) :is(
  #root,
  [data-gk-crystal-pass="1"],
  .agy-shell,
  .agy-sheet,
  [data-pane-id],
  [data-main-content-body],
  [data-testid="sidebar-split"],
  [data-testid="sidebar-split"] > div:not([data-sash-handle]),
  [data-testid="conversation-view"],
  [data-testid="autoscroll-viewport"],
  .agy-home,
  :is(.bg-background, .bg-content, .bg-shell, .bg-shell-canvas):not(button):not(a):not([role="button"]):not([role="dialog"]):not([role="menu"]):not([role="listbox"]):not([role="menuitem"]):not([role="tooltip"]):not(input):not(textarea):not(select):not(pre):not(code):not(aside.bg-sidebar):not(.surface-composer-card):not(.surface-glass):not(.agy-overlay):not(.artifact-card):not(.gk-overview-host):not([data-testid="title-menu-bar"]):not([data-testid="pane-titlebar-toolbar"]):not([data-testid="user-message-bubble"]):not(.agy-user-bubble):not([data-testid="changed-files-card"]):not([data-testid$="artifact-card"]):not([data-testid="running-items-panel"]):not([data-side-panel-body])
):not([data-has-browser-hole="true"]) {
  background-color: transparent !important;
  background-image: none !important;
}

/* ================================================================
   === 10. 方案 B 原生五大核心控件高定主题精修（深色星空猫窝 × 浅色纯白晶面全自动适配） ===
   ================================================================ */

/* --- 10.1 右侧「+ 新建标签页 / 快捷启动面板」（严格避让 Browser Hole / Sidecar iframe / Monaco 编辑器） --- */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
  isolation: isolate;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(76% 42% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 8%, transparent) 46%, transparent 78%),
    radial-gradient(56% 24% at 18% 0%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 7%, transparent) 0%, transparent 74%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(74% 38% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 7%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 4%, transparent) 48%, transparent 78%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.44) 68%, rgba(248, 251, 255, 0.56) 100%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 36px;
  width: 152px;
  height: 152px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 0;
  opacity: 0.085;
  background: linear-gradient(155deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7) 60%, var(--gk-role-accent3, #EC4899));
  -webkit-mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"])::after {
  opacity: 0.065;
}

/* 10.1a 顶部搜索 / URL 玻璃胶囊 + 聚焦角色光环 + 搜索图标染色 */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"],
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"] {
  border-radius: 12px !important;
  transition: border-color 0.18s ease, box-shadow 0.22s ease, background-color 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] {
  background: linear-gradient(145deg, color-mix(in srgb, var(--glass, #14192e) 82%, var(--gk-role-primary, #38BDF8) 6%), color-mix(in srgb, var(--card, #111526) 86%, transparent)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.12)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 8px 22px -12px rgba(0, 0, 0, 0.56) !important;
  backdrop-filter: blur(14px) saturate(135%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] {
  background: linear-gradient(168deg, rgba(255, 255, 255, 0.96) 0%, rgba(248, 251, 255, 0.88) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -8px rgba(15, 23, 42, 0.10), 0 2px 6px -3px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent) !important;
  backdrop-filter: blur(14px) saturate(145%) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within,
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"]:focus {
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 68%, rgba(255, 255, 255, 0.24)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent),
    0 10px 26px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within,
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"]:focus {
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 56%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow:
    inset 0 1px 0 #FFFFFF,
    0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent),
    0 8px 22px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] svg {
  color: var(--gk-role-primary, #38BDF8) !important;
  transition: filter 0.18s ease, color 0.18s ease !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within svg {
  filter: drop-shadow(0 0 6px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] input {
  background: transparent !important;
  box-shadow: none !important;
}

/* 10.1b 快捷入口列表项：圆角图标徽章 + 悬停左侧 3px 流光竖条 + 柔光渐变底 + 轻微右移 */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry) {
  z-index: 1;
  border-radius: 11px !important;
  border: 1px solid transparent !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.18s var(--gk-ease-spring), box-shadow 0.2s ease !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]) svg:first-of-type {
  color: var(--gk-role-primary, #38BDF8) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 13%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 24%, transparent) !important;
  border-radius: 8px !important;
  padding: 4px !important;
  width: 24px !important;
  height: 24px !important;
  box-sizing: border-box !important;
  flex-shrink: 0 !important;
  transition: background-color 0.16s ease, border-color 0.16s ease, filter 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]) svg:first-of-type {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 6px -3px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, transparent) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  transform: translateX(3px) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, rgba(28, 34, 62, 0.52)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 10%, rgba(20, 24, 46, 0.34)) 66%, transparent 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.10)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 20px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.96)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, rgba(248, 251, 255, 0.92)) 72%, rgba(255, 255, 255, 0.86) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 6px 16px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible)::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 18%;
  bottom: 18%;
  width: 3px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #38BDF8, #A855F7));
  box-shadow: 0 0 9px var(--gk-role-glow, rgba(56, 189, 248, 0.55));
  pointer-events: none;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]):is(:hover, [data-highlighted], :focus-visible) svg:first-of-type {
  filter: drop-shadow(0 0 5px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 46%, transparent) !important;
}

/* 10.1c 注入的 .gk-unified-hive-entry 专属星辉微光描边（右侧快捷面板 & 猫窝总览共享高定质感） */
html[data-gk-theme][data-gk-scheme="dark"] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry {
  background: linear-gradient(102deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 15%, rgba(24, 28, 52, 0.78)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 10%, rgba(20, 24, 46, 0.66)) 65%, rgba(24, 28, 52, 0.56) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 8px 20px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.40)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry {
  background: linear-gradient(102deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, #FFFFFF) 58%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, #FFFFFF) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 6px 16px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry .gk-uh-icon {
  width: 24px !important;
  height: 24px !important;
  padding: 3px !important;
  border-radius: 8px !important;
  box-sizing: border-box !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, transparent) !important;
}

/* --- 10.2 「⋮ 会话三点菜单」及通用浮动下拉菜单（[role="menu"] / [role="listbox"]） --- */
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  border-radius: var(--nux-radius-lg, 14px) !important;
}
html[data-gk-theme] [role="menu"]:not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  background: linear-gradient(172deg, color-mix(in srgb, #14182c 96%, var(--gk-role-primary, #38BDF8) 4%) 0%, color-mix(in srgb, #101324 98%, #090b16 2%) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 18px 44px -12px rgba(3, 5, 16, 0.78), 0 0 24px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.32)) !important;
  backdrop-filter: blur(10px) saturate(125%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  background: linear-gradient(176deg, rgba(255, 255, 255, 0.985) 0%, rgba(248, 251, 255, 0.975) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1.5px 0 #FFFFFF, 0 16px 38px -12px rgba(30, 58, 138, 0.18), 0 4px 12px -4px rgba(15, 23, 42, 0.08) !important;
  backdrop-filter: blur(10px) saturate(130%) !important;
}
/* 当外层已有 .agy-overlay / .surface-glass / [role="dialog"] 容器边框时，内层 [role="listbox"] 剥离重复描边与阴影，杜绝斜杠菜单双边框套娃及底部裁切 */
html[data-gk-theme] :is(.agy-overlay, .surface-glass, [role="dialog"]) [role="listbox"]:not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) [role="menu"]:not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop)::before {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  top: 0;
  height: 2px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 2;
  background: linear-gradient(90deg, transparent 0%, var(--gk-role-primary, #38BDF8) 18%, var(--gk-role-accent2, #A855F7) 52%, var(--gk-role-accent3, #EC4899) 82%, transparent 100%);
  box-shadow: 0 0 10px var(--gk-role-glow, rgba(56, 189, 248, 0.45));
  opacity: 0.94;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]) {
  border-radius: 9px !important;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.16s ease !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 26%, rgba(28, 34, 64, 0.68)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 16%, rgba(24, 29, 54, 0.48)) 72%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 6%, transparent) 100%) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 16px -10px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 13%, rgba(255, 255, 255, 0.98)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 8%, rgba(248, 251, 255, 0.96)) 76%, rgba(255, 255, 255, 0.94) 100%) !important;
  color: #0F172A !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 12px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 30%, transparent) !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible)::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 18%;
  bottom: 18%;
  width: 2.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7));
  box-shadow: 0 0 8px var(--gk-role-glow, rgba(56, 189, 248, 0.52));
  pointer-events: none;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) svg {
  color: var(--gk-role-primary, #38BDF8) !important;
  filter: drop-shadow(0 0 5px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(.monaco-editor [role="listbox"]) [role="separator"] {
  height: 1px !important;
  border: 0 !important;
  margin: 5px 8px !important;
  background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 36%, var(--border)) 28%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 30%, var(--border)) 72%, transparent 100%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(.monaco-editor [role="listbox"]) [role="separator"] {
  background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.12)) 28%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 20%, rgba(15, 23, 42, 0.10)) 72%, transparent 100%) !important;
}

/* --- 10.3 顶部「分屏标签栏（Tab Bar）」与顶栏操作图标（严格排除左侧边栏） --- */
html[data-gk-theme] :is([role="tab"], [data-gk-pane-tab]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  border-radius: 9px !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme] :is([role="tab"], [data-gk-pane-tab]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, rgba(28, 34, 62, 0.88)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 14%, rgba(20, 24, 46, 0.84)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 6px 18px -10px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, #FFFFFF) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, rgba(15, 23, 42, 0.10)) !important;
  color: #0F172A !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -8px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 36%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *)::after {
  content: "";
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: -1px;
  height: 2px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(90deg, #38BDF8, #A855F7, #EC4899));
  box-shadow: 0 0 8px var(--gk-role-glow, rgba(56, 189, 248, 0.52));
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="tab"]:not([aria-selected="true"]):not([data-state="active"]):not([data-active="true"]), [data-gk-pane-tab="idle"]):not(aside.bg-sidebar *):hover {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, rgba(255, 255, 255, 0.05)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="tab"]:not([aria-selected="true"]):not([data-state="active"]):not([data-active="true"]), [data-gk-pane-tab="idle"]):not(aside.bg-sidebar *):hover {
  background: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, rgba(255, 255, 255, 0.90)) !important;
}

/* 顶栏操作图标按钮（⋮ / ❖ / +）统一圆角微光悬停态 + 总览展开持久激活态 */
html[data-gk-theme] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  border-radius: 8px !important;
  border: 1px solid transparent !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, rgba(255, 255, 255, 0.06)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.12)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 0 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible) {
  background: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.94)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 28%, rgba(15, 23, 42, 0.08)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 10px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-overview-toggle-active="1"],
html[data-gk-theme][data-gk-scheme="dark"][data-gk-overview-open="1"] [data-testid="pane-titlebar-toolbar"] :is([data-testid*="overview" i], [aria-label*="Overview" i], [aria-label*="总览"], [title*="Overview" i], [title*="总览"], [aria-pressed="true"]):not([aria-haspopup="menu"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 26%, rgba(28, 34, 64, 0.86)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 18%, rgba(20, 24, 46, 0.82))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.18)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 0 14px -3px var(--gk-role-glow, rgba(56, 189, 248, 0.55)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-overview-toggle-active="1"],
html[data-gk-theme][data-gk-scheme="light"][data-gk-overview-open="1"] [data-testid="pane-titlebar-toolbar"] :is([data-testid*="overview" i], [aria-label*="Overview" i], [aria-label*="总览"], [title*="Overview" i], [title*="总览"], [aria-pressed="true"]):not([aria-haspopup="menu"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 14%, #FFFFFF), color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 9%, #FFFFFF)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, rgba(15, 23, 42, 0.08)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 40%, transparent) !important;
}

/* --- 10.4 猫耳「猫窝总览（[data-testid="overview-panel"]）」精修与底端极光星徽收尾 --- */
html[data-gk-theme] [data-testid="overview-panel"] {
  border-radius: inherit;
}
html[data-gk-theme] [data-testid="overview-panel"]:not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"] {
  background-image:
    radial-gradient(88% 36% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 9%, transparent) 46%, transparent 78%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"] {
  background-image:
    radial-gradient(86% 34% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 5%, transparent) 48%, transparent 78%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"]::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 24px;
  width: 108px;
  height: 108px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 0;
  opacity: 0.095;
  background: linear-gradient(155deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7) 60%, var(--gk-role-accent3, #EC4899));
  -webkit-mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"]::after {
  opacity: 0.068;
}
/* 统一原生行项与 .gk-unified-hive-entry 的图标盒 / 行高 / 缩进 / 悬停动效 */
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry) {
  z-index: 1;
  min-height: 36px !important;
  padding: 6px 10px !important;
  gap: 9px !important;
  border-radius: 10px !important;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]) svg:first-of-type {
  width: 24px !important;
  height: 24px !important;
  padding: 4px !important;
  box-sizing: border-box !important;
  border-radius: 7px !important;
  flex-shrink: 0 !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]) svg:first-of-type {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 9%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.08)) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry):hover {
  transform: translateX(2px) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary, #38BDF8), 0 6px 16px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]):hover {
  background: linear-gradient(94deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.96)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, rgba(248, 251, 255, 0.92)) 74%, rgba(255, 255, 255, 0.88) 100%) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary, #0EA5E9), inset 0 1px 0 #FFFFFF, 0 4px 12px -8px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 30%, transparent) !important;
}

/* --- 10.5 主对话区微控件（思考耗时小胶囊 / 文件链接实体胶囊 / 回复底栏操作图标钮） --- */
/* 10.5a 「Worked for Xm / 猫脑运转...」思考耗时折叠按钮：轻量化星徽玻璃小胶囊（优先于旧版透明复位，兼容思考卡插件槽位） */
html[data-gk-theme] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  border-radius: 999px !important;
  padding: 3px 11px !important;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, rgba(20, 24, 44, 0.78)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 8%, rgba(18, 22, 40, 0.70))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.11)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 4px 12px -8px rgba(0, 0, 0, 0.52) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"]:hover {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, rgba(24, 30, 56, 0.88)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 14%, rgba(22, 26, 48, 0.82))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.22)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 6px 16px -8px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 6%, rgba(248, 251, 255, 0.90)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 10px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 28%, transparent) !important;
  color: #0F172A !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"]:hover {
  background: linear-gradient(135deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 11%, #F8FAFC) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 5px 14px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 38%, transparent) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) [data-testid="conversation-view"] [data-testid="worked-for-collapsible"]::before {
  content: "✦";
  margin-right: 5px;
  font-size: 10px;
  line-height: 1;
  color: var(--gk-role-primary, #38BDF8);
  text-shadow: 0 0 7px var(--gk-role-glow, rgba(56, 189, 248, 0.5));
}

/* 10.5b 文件链接胶囊与行内实体引用：统一细腻玻璃描边与悬停微光 */
html[data-gk-theme] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  border-radius: 7px !important;
  transition: background 0.15s ease, border-color 0.16s ease, box-shadow 0.18s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, rgba(24, 29, 52, 0.80)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 7%, rgba(20, 24, 44, 0.76))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.12)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]):hover {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 20%, rgba(28, 34, 64, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 12%, rgba(24, 28, 52, 0.86))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.22)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 14px -6px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 6%, #F8FAFC) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 6px -3px rgba(15, 23, 42, 0.06) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]):hover {
  background: linear-gradient(135deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 12%, #F8FAFC) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, rgba(15, 23, 42, 0.12)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
}
/* 主窗口 /swarm 指令芯片 & 斜杠补全项高定星穹紫蓝胶囊 + 原生像素蜜蜂无损换装猫娘微徽标 */
html[data-gk-theme] [data-gk-swarm-bee-hidden="1"] {
  display: none !important;
}
html[data-gk-theme] img.gk-swarm-chip-neko,
html[data-gk-theme] img[data-gk-swarm-bee-swapped="1"] {
  width: 16px !important;
  height: 16px !important;
  min-width: 16px !important;
  min-height: 16px !important;
  border-radius: 4px !important;
  object-fit: contain !important;
  display: inline-block !important;
  vertical-align: -3px !important;
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 52%, transparent)) !important;
  flex-shrink: 0 !important;
}
html[data-gk-theme] [data-gk-swarm-chip="1"] {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 1px 8px 1px 5px !important;
  border-radius: 999px !important;
  font-weight: 700 !important;
  letter-spacing: 0.01em !important;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-swarm-chip="1"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 34%, rgba(28, 34, 66, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 22%, rgba(22, 28, 56, 0.86))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #A78BFA) 52%, rgba(255, 255, 255, 0.18)) !important;
  color: #F5F3FF !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 3px 10px -4px color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 55%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-swarm-chip="1"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, #FFFFFF)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 34%, rgba(15, 23, 42, 0.08)) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 86%, #0F172A 14%) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 8px -4px color-mix(in srgb, var(--gk-role-primary, #6366F1) 34%, transparent) !important;
}
html[data-gk-theme] [data-gk-swarm-slash-row="1"] {
  position: relative !important;
  border-radius: 9px !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-swarm-slash-row="1"] {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 20%, rgba(26, 32, 60, 0.72)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 10%, rgba(20, 26, 48, 0.45))) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 32%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-swarm-slash-row="1"] {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 11%, rgba(255, 255, 255, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 8%, rgba(255, 255, 255, 0.80))) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 24%, transparent) !important;
}
html[data-gk-theme] [data-gk-swarm-slash-row="1"]::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 20%;
  bottom: 20%;
  width: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #38BDF8, #8B5CF6, #EC4899));
  pointer-events: none;
}

/* 10.5c 回复底部操作栏（复制 / 赞 / 踩图标钮 & 时间标签） */
html[data-gk-theme] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  border-radius: 8px !important;
  transition: background 0.15s ease, border-color 0.16s ease, color 0.15s ease, box-shadow 0.18s ease, transform 0.15s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, rgba(255, 255, 255, 0.08)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *):is(:hover, [aria-pressed="true"], [data-active="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, rgba(28, 34, 62, 0.80)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 46%, rgba(255, 255, 255, 0.16)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
  transform: translateY(-1px) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  background: rgba(255, 255, 255, 0.88) !important;
  border: 1px solid rgba(15, 23, 42, 0.09) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 1px 3px rgba(15, 23, 42, 0.04) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *):is(:hover, [aria-pressed="true"], [data-active="true"]) {
  background: linear-gradient(135deg, #FFFFFF, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 12%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, rgba(15, 23, 42, 0.10)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
  transform: translateY(-1px) !important;
}
html[data-gk-theme] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  display: inline-flex !important;
  align-items: center !important;
  padding: 2px 9px !important;
  border-radius: 999px !important;
  line-height: 1.3 !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, rgba(255, 255, 255, 0.07)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  background: rgba(255, 255, 255, 0.86) !important;
  border: 1px solid rgba(15, 23, 42, 0.08) !important;
  box-shadow: inset 0 1px 0 #FFFFFF !important;
}

/* --- 10.6 方案 B 极简 / 专注 / 静态动效收敛 --- */
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-side-panel-body][data-gk-quick-launch="1"]::after,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-testid="overview-panel"]::after,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [role="menu"]::before,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [role="listbox"]::before,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-testid="conversation-view"] [data-testid="worked-for-collapsible"]::before {
  display: none !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) :is(
  [data-side-panel-body][data-gk-quick-launch="1"] [data-gk-sp-item="1"],
  [data-side-panel-body][data-gk-quick-launch="1"] .gk-unified-hive-entry,
  [data-testid="overview-panel"] [data-gk-overview-item="1"],
  [data-testid="overview-panel"] .gk-unified-hive-entry,
  [data-testid="conversation-view"] [data-gk-msg-action-btn="1"],
  [data-testid="pane-titlebar-toolbar"] button
) {
  transition: none !important;
  transform: none !important;
}
      \`;
      document.head.appendChild(st);
      return st;
    }
`;
}
