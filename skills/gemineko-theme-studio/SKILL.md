---
name: gemineko-theme-studio
description: 使用 Gemineko Theme Studio MCP（`gemineko-theme-studio`）带领用户通过对话或参考图片，对 Google Antigravity 主窗口的 14 个核心 UI 控件执行 0ms 实时热预览定制、皮肤校验、GHIVE1 分享口令导出与官方社区墙一键投稿。当用户说“帮我捏一套皮肤 / 主题”、“照着这张图改输入栏/气泡/侧栏配色”、“把皮肤发给好友或投稿到基米窝官方墙”时激活本技能。
---

# Gemineko Theme Studio MCP — 全控件零代码皮肤创作流程

当用户希望定制 Google Antigravity 外观（哪怕完全不懂 CSS、JSON 或 GitHub）时，请主动调用 `gemineko-theme-studio` MCP 工具集，让用户像“和设计师聊天一样”在几轮对话内实时看见主窗口变化，并一键拿到口令或投稿。

## 1. 标准创作与实时预览流程

1. **先读规格与当前态（只查不猜）**：
   - 首次动手前先调用 `theme_studio_get_spec`，获取 14 个标准控件槽位（`window.canvas`, `titlebar`, `sidebar.left`, `sidebar.activeRow`, `sidebar.newChatBtn`, `composer.card`, `composer.sendBtn`, `message.userBubble`, `message.aiCard`, `message.codeBlock`, `navigator.turns`, `overview.panel`, `home.stage`, `mascot.dock`）、允许的 CSS 属性白名单与 Sidecar 实时连接状态。
   - 调用 `theme_studio_inspect_current` 查看用户当前正在使用的皮肤和预设底色，决定是新建作品还是在现有草稿上增量微调。

2. **看图 / 听描述提炼设计方案后立刻热预览**：
   - 若用户上传了壁纸、游戏/动漫截图或配色参考图，先用简洁语言归纳 3 个主视觉关键词（明暗基调、主/次强调色、材质隐喻如“半透明深蓝切角玻璃 / 暖杏磨砂纸感”）。
   - 直接调用 `theme_studio_patch_theme`：
     - 用大白话起一个有画面感的中文 `name`（无需逼用户取英文 ID，系统会自动生成）；
     - 同时设定和谐的 `scheme` / `basePreset`、`accent`、`aurora` 与关键 `controls`（例如重点打磨 `composer.card`、`composer.sendBtn`、`message.userBubble`、`message.codeBlock`、`sidebar.left`、`sidebar.activeRow`）；
     - 开启 `activate: true`（默认），工具会立即把变更热推送到用户的 Antigravity 主窗口。
   - 热推送完成后简短告知用户刚才调整了哪几个控件，询问「哪里还要亮一点 / 更通透 / 更圆润？」。

3. **迭代微调（增量合并，绝不丢前功）**：
   - 后续每轮微调只需在 `theme_studio_patch_theme` 中传入要改动的 `controls` 键（`mergeControls` 默认为 `true`），此前调好的其他控件会自动保留；若要撤掉某个控件的定制，将其值设为 `null` 即可。

4. **校验、生成口令 & 投稿官方墙**：
   - 定稿后调用 `theme_studio_validate_pack` 做一次安全扫描与对比度检查。
   - 若用户想发群聊/小红书/好友：调用 `theme_studio_export_share` 生成 `GHIVE1:...` 皮肤口令码与中文安利文案（如需顺手保存文件可设 `saveToFile: true`），原样展示口令让用户一键复制。
   - 若用户明确说“帮我投稿到官方商店墙”：
     1. 先调 `theme_studio_submit_to_wall(mode="prepare")` 向用户展示投稿标题、摘要、已定制控件数与预填链接；
     2. **只有在用户明确确认发布**后，才调用 `theme_studio_submit_to_wall(mode="gh_issue", confirmPublish=true)` 推送官方投稿 Issue。

5. **一键复位**：
   - 若用户想体验后切回原版，随时调用 `theme_studio_reset_or_switch(packId="official-gemineko")`。

## 2. 禁止事项
- 严禁试图跳过白名单修改 `[data-has-browser-hole="true"]` 节点或注入 `javascript:` / `@import` / 局部脚本。
- 未经用户明确同意，严禁直接以 `mode="gh_issue"` 向远端 GitHub 仓库发布公开投稿 Issue。
- 全程用直观中文与视觉描述和用户沟通，不把底层 CSS 选择器或 JSON 原始字段强行灌给非开发者用户。
