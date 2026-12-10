---
name: gemineko-theme-studio
description: 使用 Gemineko Theme Studio MCP（`gemineko-theme-studio` v1.1）通过自然语言对话或参考图片，对 Google Antigravity 主窗口的 14 个 CSS 视觉控件与「🧩 控件商店（Widget Store）」14 大交互槽位（含全息数据观测台）执行实时热预览定制、安全校验、GHIVE1 / GWIDGET1 分享口令导出与官方社区墙投稿。当用户说“帮我捏一套皮肤 / 主题”、“换个模型选择器”、“切换全息数据板样式”、“换成飒系小猫”、“开启星穹开屏动画”、“导入或分享 GWIDGET1 控件口令”、“把皮肤投稿到官方墙”时激活本技能。
---

# Gemineko Theme Studio MCP v1.1 — 全控件皮肤与控件商店创作指南

当用户希望定制 Google Antigravity 外观与交互形态（哪怕完全不懂 CSS、JSON 或 GitHub）时，请主动调用 `studio` MCP 工具集（宿主全名 `mcp_gemineko-hive_studio_<工具名>`），让用户在几轮对话内实时看见主窗口变化，并一键导出 `GHIVE1:` / `GWIDGET1:` 分享口令或准备社区墙投稿。

## 1. 核心架构：14 大视觉控件 × 14 大控件商店槽位

《基米窝》v1.1 将**全局视觉配色/材质**与**交互控件形态**彻底解耦，两者可独立调整或跨主题自由混搭：

1. **14 个全局 CSS 视觉控件（Theme Pack `controls`）**：
   - `window.canvas`、`titlebar`、`sidebar.left`、`sidebar.activeRow`、`sidebar.newChatBtn`、`composer.card`、`composer.sendBtn`、`message.userBubble`、`message.aiCard`、`message.codeBlock`、`navigator.turns`、`overview.panel`、`home.stage`、`mascot.dock`。
   - 负责配色、磨砂玻璃、圆角、描边、阴影与极光氛围，通过 `theme_studio_patch_theme` 实时增量微调并可打包为 `GHIVE1:...` 皮肤口令。
2. **14 大「🧩 控件商店（Widget Store）」交互槽位（`widgetSlots`）**：
   - `model-selector`（模型选择器）、`reasoning-control`（推理档位仪）、`telemetry-deck`（全息数据观测台）、`turn-navigator`（轮次导航栏）、`thinking-card`（思考折叠卡）、`home-emblem`（首页星钻图腾）、`chrome-controls`（外框微控件）、`composer-dock`（输入栏小猫）、`inline-cat`（行内活跃小猫）、`home-stage`（首页迎宾舞台）、`corner-watermark`（角落立绘水印）、`ask-stage`（提问沉思舞台）、`startup-stage`（开屏启动立绘）、`voice-pack`（哈基米语音包）。
   - 负责单个交互部件的功能形态、渲染器（renderer）或开启/还原原生（`native`），通过 `theme_studio_list_widgets` / `theme_studio_set_widget_slot`（或 `theme_studio_patch_theme` 的 `widgetSlots` 参数）实时切换，并可单独导出为 `GWIDGET1:...` 控件口令。

## 2. 全部 11 个 MCP 工具一览

| 工具名 | 用途 | 适用场景 |
|---|---|---|
| `theme_studio_get_spec` | 获取 14 个 CSS 控件、14 大控件商店槽位（含渲染器与默认包）、CSS 白名单与 Sidecar 状态 | 首次创作或排查可用槽位前 |
| `theme_studio_inspect_current` | 读取当前激活主题、14 个控件定制详情、14 个控件商店槽位挂载摘要与本地列表 | 查看当前配置、准备增量微调前 |
| `theme_studio_patch_theme` | 创建或增量更新全局主题（支持 `controls`、`accent`、`aurora`、`wallpaper` 与可选 `widgetSlots`）并实时热预览 | 捏新皮肤、照图配色、局部微调 |
| `theme_studio_validate_pack` | 校验主题包 JSON、`GHIVE1:...` 口令或当前激活皮肤的安全性与对比度 | 定稿前或导入陌生 `GHIVE1` 口令前 |
| `theme_studio_export_share` | 导出当前或指定主题为 `GHIVE1:...` 口令与中文安利文案（可选存 `.gemineko-theme.json`） | 分享整套主题给好友或社群 |
| `theme_studio_submit_to_wall` | 生成官方社区墙投稿摘要与预填链接（`prepare`）；仅用户明确确认后才执行 `gh_issue` | 投稿主题到基米窝官方墙 |
| `theme_studio_reset_or_switch` | 一键切回 `official-gemineko`、暗黑碳晶 `official-carbon-obsidian` 或已安装社区主题 | 复位官方主题或快速换肤 |
| `theme_studio_list_widgets` | 查询控件商店 14 大槽位、官方内置/本地已安装控件列表及各槽位当前激活状态 | 浏览可选模型选择器/全息数据板/开屏/小猫形态 |
| `theme_studio_set_widget_slot` | 校验槽位与目标控件存在性后，将指定槽位切换为目标 `widgetId` 或 `native`（在线 SSE 实时生效，离线安全落盘） | 单独换某个交互控件或还原原生 |
| `theme_studio_validate_widget_pack` | 校验单控件包 JSON 对象、JSON 字符串或 `GWIDGET1:...` 口令的安全消毒报告 | 验证社区分享的 `GWIDGET1` 控件安全性 |
| `theme_studio_export_widget_share` | 将本地/内置单控件导出为 `GWIDGET1:...` 口令与「🧩 控件商店」导入文案（可选存 `.gemineko-widget.json`） | 单独安利某个交互控件给好友 |

## 3. 常见口语指令路由（直接匹配执行）

- **“换个模型选择器 / 换成宇宙星系图 / 元素矩阵 / 棱镜光卡扇”**：
  1. 先调用 `theme_studio_list_widgets(slot="model-selector")` 确认可用控件 ID；
  2. 再调用 `theme_studio_set_widget_slot(slot="model-selector", widgetId="official-ms-galaxy-map")`（或用户指定的对应 ID）。
- **“换成飒系小猫 / 立绘水印换飒系 / 输入栏小猫关掉或换迷你”**：
  - 角落飒系立绘水印：先查 `theme_studio_list_widgets(slot="corner-watermark")`，再切换为 `official-wm-heroic-live`；
  - 输入栏小猫精简或隐藏：切换 `composer-dock` 为 `official-dock-mini-cat` 或 `native`。
- **“开启星穹开屏动画 / 换成极速星辉 / 关掉开屏”**：
  - 调用 `theme_studio_set_widget_slot(slot="startup-stage", widgetId="official-ss-starlight-sketch")`（剧场版）、`official-ss-quick-flash`（极速）或 `native`（关闭）。
- **“帮我捏一套皮肤 / 照着这张图改输入栏和气泡配色”**：
  1. 先调用 `theme_studio_get_spec` 与 `theme_studio_inspect_current`（只查不猜）；
  2. 提炼 3 个视觉关键词（明暗基调、主/次强调色、材质隐喻），调用 `theme_studio_patch_theme` 设定中文 `name`、`scheme`/`basePreset`、`accent`、`aurora` 与关键 `controls`，保持 `activate: true` 实时热预览；
  3. 后续迭代利用 `mergeControls: true` 增量修改，撤掉某控件覆写则传 `null`；若用户同时想搭特定控件槽位，可一并传入 `widgetSlots`。
- **“把这个控件发给朋友 / 检查这段 GWIDGET1 口令安不安全”**：
  - 校验口令：调用 `theme_studio_validate_widget_pack(input="GWIDGET1:...")`；
  - 导出分享：调用 `theme_studio_export_widget_share(widgetId="...")`（或传 `slot="..."` 自动导出当前挂载控件），原样展示 `GWIDGET1:...` 口令与「🧩 控件商店 → 导入控件」引导文案。
- **“投稿到官方社区墙”**：
  1. 先调用 `theme_studio_submit_to_wall(mode="prepare")` 向用户展示投稿标题、摘要与预填链接；
  2. **只有在用户明确确认发布**后，才调用 `theme_studio_submit_to_wall(mode="gh_issue", confirmPublish=true)`。

## 4. 禁止事项与安全红线
- 严禁试图跳过白名单修改 `[data-has-browser-hole="true"]` 节点或注入 `javascript:` / `@import` / 局部脚本。
- 切换 `widgetSlots` 前必须确认目标 `widgetId` 存在于 `theme_studio_list_widgets` 或为 `"native"`，严禁臆造幽灵 ID。
- 未经用户明确同意，严禁直接以 `mode="gh_issue"` 向远端 GitHub 仓库发布公开投稿 Issue。
- 全程使用直观中文与视觉描述和用户沟通，避免把底层 CSS 选择器或 JSON 原始字段强行灌给非开发者用户。
