# 需求验收契约：恢复并美化左侧对话轮次导航栏（Conversation Navigator）

## 1. 业务目标
修复 Gemineko Hive 主题启用后导致 Antigravity 原生左侧「对话轮次导航栏」（`[data-testid="conversation-navigator"]`，圆点/章节跳转 + 悬停预览卡片）高度塌陷消失的 Bug，并为其提供 3 套可选主题美化样式 + 1 项原版原生兜底，方便用户实机对比后选定默认档。

## 2. 根因修复与全页防误伤
- 修复 `src/cdp/host-theme-runtime.mjs` 中 `[data-testid="conversation-view"] > :not(...)` 覆盖原生绝对定位子元素 `position: absolute` 与 `z-index` 的缺陷，添加 `:not(.absolute):not(.fixed)` 保护，确保外层容器恢复正常定位与高度（`data-fits="true"` 可见、可悬停、可点击跳转）。
- 同步加固 `.agy-home > :not(...)` 同类广域规则，避免空白首页未来新增绝对定位控件时被误伤。
- 任何主题强度、专注模式或配置档位下，**绝不隐藏**原生对话轮次导航栏。

## 3. 样式选项与交互边界
- 在 `host-theme-config.mjs` 新增顶层配置字段 `navigatorStyle`，允许值：
  1. `prism-capsule`（星轨胶囊风，初版默认供实机对比）：休眠轻透轨道，悬停浮现轻玻璃胶囊底托；非活跃点带角色色微光、悬停放大发亮；当前活跃轮次（`[data-active="true"]`）渲染为角色主色发光胶囊点；悬停预览卡套用主题毛玻璃 + 角色渐变顶光丝 + 主题边框。
  2. `star-motif`（星芒符号风）：当前活跃轮次渲染为发光角色四角星（`✦`），其余轮次为柔和星屑微点并支持悬停点亮星芒，预览卡同步主题化。
  3. `subtle-tint`（极简微调风）：保持原版极简透明轨道与圆点尺寸，仅将圆点配色与悬停预览卡片的背景/边框对齐当前主题与角色色。
  4. `native`（原版原生）：仅修复定位塌陷，不做样式覆盖，保持原版外观。
- 专注模式（`focusMode`）或主题强度为 `minimal` 时，自动收敛发光/外光晕/动效，保持零打扰但仍完整可见可用。
- 同时兼容原生 `dots` 模式与超长对话 `chapters` 模式。

## 4. 共存与配置入口
- **左右互补双开**：左侧原生圆点导航栏默认恢复并美化；右侧原有「悬浮猫爪大纲（`workbench.pawOutline`）」默认保持开启（负责关键词搜索与既有交互），用户仍可在主题工坊独立开关。
- 在主题工坊（`src/theme/theme-workshop.js`）「加载星徽（`spinnerStyle`）」下方新增「轮次导航（`navigatorStyle`）」下拉选择器，实时保存并即时生效。

## 5. 验收标准
- `npm run build` 成功且 `dist/gemineko-hive.js < 420,000` bytes。
- `npm test` 全绿，新增 `navigatorStyle` 配置归一化、防 `position: absolute` 覆盖规则与 3 套样式注入的回归测试。
- 本机 `scripts/install-local.ps1` + `apply` 热部署后，实机页面验证 `[data-testid="conversation-navigator"]` 的 `data-fits="true"`、外层 `position === 'absolute'` 且高度正常，并验证 3 套美化样式与悬停预览卡显示正常。
