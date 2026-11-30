# Gemineko Hive · 基米窝 — 产品需求与架构契约 (SPEC v1.0.0)

> 在 `v0.4.0` 官设锁定三视图与 25 态透明 APNG 基线上，历经 `v0.5–v1.0.0` 持续演进，形成「**13 槽位开放式控件商店（Widget Store）× Theme Studio MCP v1.0（11 工具）× 全控件开放主题引擎 × 极薄 `app.asar` 原生引导 × SSE 热引擎 × 12 控件彩蛋 × 5 角色全情境配音/摸头音效与成就皮肤 × 星穹双子剧场开屏 × 零降质高性能架构**」完整契约。

## 1. 形态与三大融合入口
- **原生 Swarm 无损换肤与更新自愈**：注入标记块与 `/gemineko-sprites/*.png` 独立二进制路由（绝不破坏官方 UTF-8 `STATIC`），同时备份并无损替换 `swarm/assets/logo.svg`，让主对话区 `[Open the Swarm UI]` 按钮小蜜蜂一并换装；Sidecar 启动时若检测到曾开启换肤（`logoBackupExists`）但被 Antigravity 更新覆盖，自动重新 `apply` 自愈；还原时字节级恢复原样。
- **独立《基米窝》Sidecar 面板（`sidecars/hive_board/`）**：展示真实本地 Swarm（支持 `?etag=` 零闪烁增量轮询）+ 实时主对话 `编排模式 / 执行模式` 横幅 + **社区主题商店 & 精细工坊 & 🏆 成就殿堂** + 12 控件彩蛋全收集图鉴 + GitHub Star/版本更新推送。
- **Antigravity 主对话区双通道实时挂载（极薄 `app.asar` 原生 0ms 引导 × CDP 免改包兜底）**：
  - **通道 A（推荐 · `host-asar-patcher.mjs` v0.8.4）**：仅向 `dist/main.js` 增量注入约 `4KB` 极薄主进程引导钩子（不修改 `dist/preload.js`，完全避开 `contextIsolation` 与沙箱限制），早期注入深色预设防白屏 CSS 与 Chromium `autoplay-policy=no-user-gesture-required` 开关，自动读取 `~/.gemini/antigravity/sidecar_data/gemineko-hive/runtime-endpoint.json` 并从 `/api/host-bootstrap.js` 拉取运行时注入主世界，配合 `/api/host-events` SSE 长连接实现 `<50ms` 调色/汉化/彩蛋/启动重播热刷新，彻底摆脱 `--remote-debugging-port=19222` 依赖，完整保留已有 `app.asar.bak` 与 `chinese-toolkit` / `agy-meme` 补丁；
  - **通道 B（免改包兼容 · `CdpHostInjector`）**：自动探测本地 `DevToolsActivePort` / `127.0.0.1:19222`，带同源挂载去重与 `__GEMINEKO_STARTUP_PLAYING__` 防砍断保护，未开调试端口时静默待机绝不报错。
  - **位置 A / 位置 B 锚点**：输入栏左上沿透明动态猫娘 + 玻璃态模式徽章（原生菜单重叠自动避让隐藏）与聊天流底部活跃状态行实时小立绘。

## 2. 5 大模型 × 5 大工作动作 = 25 态透明 APNG 动图与像素画
- **5 大官设还原家族（三视图归档于 `assets/triviews/`，遵循 CC BY-NC-SA 4.0 致敬 @ZipZipPipe 与 `lmy414/ai-chan-sheets`）**：
  - `neon`（炫彩哈基米）：钴蓝渐彩霓虹波浪发 + 彩虹大尾 + 左粉右金异色瞳 + 凹四角星发卡；
  - `hydrogen`（原教旨 Gemini 本体）：薰衣草蓝渐粉长卷发 + 左品红右琥珀金异色瞳 + 凹四角星发卡 + 海军蓝白阔袖；
  - `carbon`（五彩斑斓的黑）：炫彩黑长卷发双丸子 + 黑猫耳 + 菱形凹四角星 + 左红粉右琥珀金异色瞳 + 石墨烯腰链与 C60 巴基球挂坠；
  - `claude`（橘发大小姐）：橘红螺旋双卷发（无猫耳/无龙角）+ 橘色菊花发卡与黑金蝴蝶结 + 琥珀金下垂眼 + 奶白披肩与黑束腰裙；
  - `gpt`（Q 版白紫龙娘）：白发淡紫梢 + 分节淡紫龙角/蝙蝠小龙翼/鳞尾 + 淡紫盘扣花穗 + 灵魂呆萌空心白椭圆眼（无瞳孔）。
- **5 大工作动作（`128×128 RGBA` 无限循环 4 帧 APNG，含 `acTL` 动画块，图内零文字）**：
  - `thinking`（托腮眨眼星光）、`reading`（圆框眼镜放大镜翻书）、`editing`（交替敲发光机械键盘）、`running`（耳机盯绿屏终端）、`idle`（抱星星枕头闭眼呼吸，禁止出现 `"Zzz"`）；
  - `src/theme/gemineko-runtime.js` 直接输出 APNG URL（禁用 `<canvas>` 重绘）以保留各帧动效，32×32 复古像素引擎同步支持 `pixel` 切换。

## 3. 实时编排/执行判定与高浓度玩梗花名
- `src/activity-tracker.mjs` 只读扫描最新会话 `.system_generated/logs/transcript.jsonl` 尾部 `64 KB`，从最新 `PLANNER_RESPONSE` 识别 `model`、`thinking`、`tool_calls` 与 `enter_plan_mode`/`exit_plan_mode` 切换，输出精确阶段与动作。
- `src/theme/nicknames.js` 默认为成员分配高浓度玩梗花名（如 `哈基米大统领`、`95分严审圣女`、`烧Token大龙娘`、`哈气修锅王`、`白米饭精`、`雷达嗅探猫`），鼠标悬停显示真实 `@id` 与模型名，工具栏可一键切换还原原 ID。

## 4. 主题引擎、5 角色语音与成就皮肤、多端彩蛋矩阵、剧场级启动动画与全量汉化（`v0.5–v0.9.0`）
- **5 角色全情境配音与按需资产分发（`voice-catalog.mjs`、`host-voice-runtime.mjs`、`asset-pack-manager.mjs`）**：Qwen3-TTS 原创 5 角色声线共 395 条配音 + 大合唱，仓库内置 Neon 全套，其余 4 角色按需从 Release 下载并支持 Neon 兜底 + 字幕同步、90s 非主动语音节流与全局单声道串行队列；
- **17 项成就殿堂 & 3 套全动态 APNG 皮肤（`achievement-catalog.mjs`）**：独立于 12 彩蛋计数，解锁专属称号、6 配色、4 动态壁纸与 `crown` / `pajama` / `ultimate` 3 套全角色立绘变体。
- **开放主题引擎 & 社区商店（`src/theme/theme-store.mjs`、`host-theme-config.mjs`、`host-theme-runtime.mjs`）**：4 套基底配色 + 5 角色流光 + HTTP `206 Range` 流式本机壁纸/立绘水印 + `themes/registry.json` 社区主题热插拔（HTTPS Raw 消毒防 SSRF）与一键导出投稿。
- **12 控件哈基米彩蛋矩阵（`src/cdp/host-easter-eggs-runtime.mjs`）**：主窗口 9 大 + 侧边栏 3 大专属彩蛋、12/12 终极耄耋阅兵及 `/gemineko-audio/*.mp3` 软萌二创配音体系。
- **剧场级反重力启动动画（`src/cdp/host-startup-runtime.mjs`）**：Canvas 2D 星尘 + 1024px 星钻 + 5 角色环绕 + 开机双音效/语音，配备 `#t=` 过渡与首帧就绪门禁、`>=420ms` 延迟锁定、首帧 `Image()` 预解码及双轨收尾。
- **无损全量汉化（`src/cdp/host-i18n-runtime.mjs`）**：`60ms` 固定窗口节流 + ShadowRoot/属性扫描 + `{ orig, applied }` 复用节点状态机，支持一键切回原版英文与代码正文隔离保护。

## 5. 开放式控件商店（Widget Store）13 槽位架构、高保真模型选择器、Theme Studio MCP v1.0 与零降质性能架构

### 5.1 主题与单控件解耦模型（`src/theme/widget-store.mjs` & `widgets/registry.json`）
- **13 大开放交互槽位（`WIDGET_SLOT_CATALOG`）与 34 款官方内置包**：
  - `model-selector`（模型选择器：`character-roster` / `element-matrix` / `galaxy-map` / `prism-fan` / `custom-css` / `native`）
  - `reasoning-control`（推理档位仪：`constellation` / `astrolabe-arc` / `gravity-core` / `crystal-array` / `custom-css` / `native`；兼容迁移旧枚举 `neko-astral` / `crystal-glass` / `tactical-card` / `horology-vernier`）
  - `turn-navigator`（轮次导航栏：`prism-capsule` / `subtle-tint` / `minimal-line` / `custom-css` / `native`）
  - `thinking-card`（思考折叠卡：`astral-ribbon` / `crystal-vault` / `terminal-log` / `custom-css` / `native`）
  - `home-emblem`（首页星钻图腾：`cat-crystal` / `orbital-halo` / `minimal-crest` / `custom-css` / `native`）
  - `chrome-controls`（外框微控件：`micro-crystal` / `custom-css` / `native`，默认 `native`）
  - `composer-dock`（输入栏小猫：`classic-dock` / `mini-cat` / `custom-css` / `native`）
  - `inline-cat`（行内活跃小猫：`sprite-badge` / `minimal-avatar` / `custom-css` / `native`）
  - `home-stage`（首页迎宾舞台：`five-cats` / `compact-roster` / `custom-css` / `native`）
  - `corner-watermark`（角落立绘水印：`crest-sprite` / `heroic-live` / `crest-only` / `custom-css` / `native`）
  - `ask-stage`（提问沉思舞台：`ponder-stage` / `compact-bubble` / `custom-css` / `native`）
  - `startup-stage`（开屏启动立绘：`starlight-sketch` / `quick-flash` / `custom-css` / `native`）
  - `voice-pack`（哈基米语音包：`full-cast` / `interactive-only` / `subtitle-only` / `custom-audio` / `custom-css` / `native`）
- **向后兼容持久化与接口契约**：
  - 持久化配置键保持 `widgetSlots`（`theme-config.json`），本地安装目录位于 `installed-widgets/`；
  - Sidecar HTTP API 完整保留 `/api/widgets/{registry,install,activate,uninstall,share-code}` 并提供 `/api/widget-store/*` 等价别名；
  - 分享口令统一采用 `GWIDGET1:` 前缀（Deflate Raw + Base64URL，`MAX_SHARE_INFLATE_BYTES = 48 KB`），包体校验与消毒由 `sanitizeWidgetPack()` 统一执行。

### 5.2 高保真交互控件、摸头音效与配额上下文监控
- **高保真模型选择器与推理仪协同（`src/cdp/host-model-reasoning-runtime.mjs`）**：4 套模型选择器面板与 4 套星穹推理控件共享模型目录与档位状态；所有静默驱动原生菜单操作收敛至串行互斥队列并配备超时熔断复位，保证独立模型选择器在推理档位设为 `native` 时仍正常挂载。
- **星穹飒影动态立绘与摸头反应音效**：`corner-watermark` 槽位的 `official-wm-heroic-live`（`heroic-live`）结合 `assets/sprites/heroic/` 提供俊飒全身呼吸与微风律动展示；`src/cdp/host-voice-runtime.mjs` 新增 `HEADPAT_LINES` 与 `/gemineko-audio/headpat/<role>-<1|2|3>.mp3`（5 角色 × 3 条，不连重轮播与彩蛋让位）。
- **跨档位配额与上下文监控（`src/theme/quota-context-monitor.mjs`）**：纯函数归一化 `Free / Plus / Pro / Ultra 5x / Ultra 20x / Business` 配额池（`orchestrator` / `claude_gpt` / `gemini`）与实际上下文压缩基线（如 `500k` / `272k` / `256k` / `200k` / `1M`），并优先评估 `resetAtMs` 边界防止过点重置被旧快照遮蔽。

### 5.3 Theme Studio MCP v1.0（`src/mcp/theme-studio-server.mjs`）
- 零外部依赖 Stdio JSON-RPC MCP Server（`gemineko-theme-studio`）提供 **11 个标准化工具**：
  - 主题创作与投稿（7 个）：`theme_studio_get_spec`、`theme_studio_inspect_current`、`theme_studio_patch_theme`（支持同步修改 `widgetSlots`）、`theme_studio_validate_pack`、`theme_studio_export_share`、`theme_studio_submit_to_wall`、`theme_studio_reset_or_switch`；
  - 控件商店专属工具（4 个）：`theme_studio_list_widgets`、`theme_studio_set_widget_slot`、`theme_studio_validate_widget_pack`、`theme_studio_export_widget_share`。
- Sidecar 在线时直连 `runtime-endpoint.json` 实现 0ms SSE 热预览；离线时安全回退落盘本地配置与包目录。

### 5.4 全链路防呆自愈与零降质高性能架构
- **两阶段原子补丁与内存瘦身（`src/host-asar-patcher.mjs`、`src/startup-asar-patcher.mjs`、`src/native-patcher.mjs`）**：ASAR 替换采用 `.gkh.prev` 两阶段原子提交与失败自动回滚、`taskkill` 退避等待与 `.tmp` 清理；状态检查使用 `AsarArchive.readFile()` 仅抽取目标条目（内存 `<2MB`）；`startup-asar` 与 `host-asar` 均支持 CLI 与工坊控制并严格保护原版 `app.asar.bak`。
- **配置损坏自愈与通信安全（`src/theme/host-theme-config.mjs`、`src/sidecar/server.mjs`）**：配置 JSON 损坏时自动备份 `.corrupt-<timestamp>` 后恢复默认值；`activeThemePack` 经过 `sanitizeThemePack` 消毒；Sidecar 端口冲突自动回退可用端口并刷新名片；宿主 ↔ Sidecar `postMessage` 执行来源校验与精确 `targetOrigin` 投递。
- **零视觉降质性能优化**：消除 `<main>.innerText` 同步布局回流、合批读写消除 `MutationObserver` 布局抖动；通过 `visibilitychange` 与 `html[data-gk-hidden="1"]` 在窗口隐藏时零开销暂停 CSS 动画与后台 Canvas 定时器；优化 `twin-constellation` 静态柔光底环、`light-crystal-labs` 光晶折射作用域及 `host-startup-runtime` 4K DPR 上限（`Math.min(2, dpr)`）；Sidecar 前端优先订阅 `/api/events` SSE 推送，`activity-tracker.mjs` 缓存 `brain/` 目录列表与 `transcript.jsonl` 解析结果。
