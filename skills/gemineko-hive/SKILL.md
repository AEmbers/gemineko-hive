---
name: gemineko-hive
description: >-
  Turn Google Antigravity's native Swarm hive board and main chat stream into
  "Gemineko Hive" (基米窝) with 25-pose model+action chibi & 32px pixel sprites
  (thinking/reading/editing/running/idle across Neon, Hydrogen, Carbon, Claude,
  GPT), real-time Planner vs Executor CDP overlay in the main chat pane,
  lossless swarm/assets/logo.svg replacement, meme nicknames, interactive
  poke/headpat easter eggs, and a built-in demo hive. Use whenever the user asks
  to open Gemineko Hive, theme/skin the native Swarm board, restore original
  Swarm bees, toggle the live chat catgirl overlay, or preview the swarm UI.
---

# Gemineko Hive · 基米窝 (v1.1.0)

把 Google Antigravity 原生 Swarm 面板、主对话区与侧边栏改造成《基米窝》主题生态：集成 **14 槽位控件商店（Widget Store）**（支持 `GWIDGET1:` 口令、4 套模型选择器、星穹推理档位仪、无框全息数据观测台 `telemetry-deck` 与 5 角色星轨光雕立绘、星穹飒影动态立绘、语音包槽位与跨主题自由混搭）、**Gemineko Theme Studio MCP**（11 个工具支持 14 个 CSS 控件与 14 大交互槽位实时热预览定制与一键投稿）、极薄 `app.asar` 原生引导（免 `19222` 端口）与 `startup-asar` 首帧启动强化、伴侣台自由拖拽磁吸与隐私工作区一键脱敏、电脑端移动桥 `/api/mobile/*`、SSE 实时热引擎、双子星座开屏与自定义视频、5 角色情境配音与摸头反应音效、17 项成就殿堂与 3 套全角色动态 APNG 皮肤、12 控件哈基米彩蛋及可选界面汉化。

## 快捷入口

- **直接打开独立《基米窝》侧边栏**（实时监测主对话编排/执行状态 + 观测台 + 主题商店 + 🧩 控件商店 + 精细工坊 + 成就皮肤）：
  `[Gemineko Hive · 基米窝](sidecar://gemineko-hive/hive_board/)`
- **管理插件开关**：
  `[Gemineko Hive · 基米窝](customization://gemineko-hive)`

## 控件商店（Widget Store）与 Theme Studio MCP 协作

- **独立控件商店入口**：在侧边栏「**🧩 控件商店**」支持搜索/切换 14 大交互槽位（`model-selector`、`reasoning-control`、`telemetry-deck`、`turn-navigator`、`thinking-card`、`home-emblem`、`chrome-controls`、`composer-dock`、`inline-cat`、`home-stage`、`corner-watermark`、`ask-stage`、`startup-stage`、`voice-pack`），并支持通过 **基米窝 → 🧩 控件商店 → 导入控件** 粘贴 `GWIDGET1:...` 口令、GitHub Raw URL 或导入 `.gemineko-widget.json`。
- **MCP 对话式调节**：当用户要求定制皮肤、切换模型选择器/推理控件/全息数据观测台、导出或校验 `GHIVE1:` / `GWIDGET1:` 口令时，配合 `studio` MCP 工具（宿主全名 `mcp_gemineko-hive_studio_<工具名>`，如 `theme_studio_get_spec`、`theme_studio_inspect_current`、`theme_studio_patch_theme`、`theme_studio_list_widgets`、`theme_studio_set_widget_slot`、`theme_studio_validate_widget_pack`、`theme_studio_export_widget_share` 等）执行。

## 常用命令行操作（位于插件根目录）

```bash
# 查看当前原生 Swarm 面板换肤状态、精灵数与 logo.svg 替换状态
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" status

# 套用（或 Antigravity 升级后重新恢复）《基米窝》皮肤、25态立绘与入口图标
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" apply

# 字节级无损还原官方原版小蜜蜂面板与 swarm/assets/logo.svg
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" restore

# 查看极薄 app.asar 主进程引导钩子状态及第三方补丁（汉化/表情包）共存检测
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" host-asar status

# 关闭 Antigravity 后一键写入极薄 app.asar 主进程引导钩子（免 19222 端口 + 解锁冷启播音）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" host-asar apply

# 无损剥离极薄引导钩子（完整保留汉化、表情包与原版 app.asar.bak）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" host-asar restore

# 查看首帧启动强化补丁（dist/preload.js）状态与共存检测
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" startup-asar status

# 关闭 Antigravity 后写入首帧启动强化补丁（首帧无闪屏）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" startup-asar apply

# 无损剥离首帧启动强化补丁
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" startup-asar restore

# 查询在线手机端设备（支持局域网直连或云中继）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" mobile-devices

# 通过 Sidecar 反向调用手机端内置 MCP 工具（如派小号猫娘群聊/发语音）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" mobile-rpc --tool neko_clone_action --args '{"action":"send_voice","uin":"973540084","chatType":"group","voiceMode":"tts_audio","text":"喵~"}'

# 通过 Sidecar（含云中继）向手机推送 APK 并静音覆盖安装（无需局域网 ADB）
node "<PLUGIN_ROOT>/bin/gemineko-hive.mjs" mobile-push-apk --apk "D:/dev/Gemineko app/android/app/build/outputs/apk/release/app-release.apk"
```

## 移动端猫娘反向控制与子代理协同

- 当用户要求让「猫猫 / 手机小号」去 QQ 群活跃、发语音或巡群互动时，**优先通过 `mobile_rpc` 经当前 Sidecar 通道（局域网或云中继均可）调度手机端猫娘并作为当前会话的子代理汇报问题**（详见 `neko-group-agent` 技能），不要启用过时的本地桌面 `NapCat` 导致与手机小号互顶。
- 脱离局域网切换至云中继后，需要重装手机 APK 或在手机侧运行维护命令时，统一使用 `mobile_rpc(action="push_apk", silentInstall=true)` 或 `mobile_rpc(tool="phone_run_safe_shell")`，不依赖局域网 `adb.exe`。

> 提示：
> 1. 推荐执行一次 `host-asar apply` 启用原生主进程引导：摆脱 `--remote-debugging-port=19222` 参数依赖，提供首帧深色防白屏、冷启免点击自动播音与 SSE 实时热刷新；未改 `app.asar` 时则自动回退到 CDP 兼容模式（`19222`）。
> 2. Antigravity 更新后，原生 Swarm 换肤会在 Sidecar 启动时自动自愈；若 `app.asar` 被覆盖，彻底退出 Antigravity 后执行一次 `host-asar apply`（以及按需 `startup-asar apply`）即可恢复。
