# Changelog

## [1.2.22] - 2026-12-30

### Fixed
- 氦基米的思考、阅读、编辑、运行、提问、沉思和待机立绘恢复为 4 帧透明循环动画，星穹飒影使用 12 帧循环。保留原角色造型、文件名与全息静态图（#67）。
- 补充 Sidecar 事件循环监测，限制会话日志尾部读取并清理失效的服务地址（#66）。
- Helium now animates in all seven standard poses and the heroic skin. The holographic portrait remains static.

## [1.2.21] - 2026-12-27

### Fixed
- **修复 PC 端手动一键更新长时间卡在「正在校验」并全面加固流式下载、解压校验与前端状态恢复（[self-updater.mjs](src/sidecar/self-updater.mjs)、[proxy-fetch.mjs](src/sidecar/proxy-fetch.mjs)、[asset-pack-manager.mjs](src/sidecar/asset-pack-manager.mjs)、[server.mjs](src/sidecar/server.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[theme-workshop.js](src/theme/theme-workshop.js)、[self-update-verify-resilience.test.mjs](tests/self-update-verify-resilience.test.mjs)）**：
  - 修复 Windows `PATH` 命中 GNU `tar` 时将 `C:\...` 盘符误解析为远程主机挂起及缺少纯 Node 回退的问题：优先校验并使用 `%SystemRoot%\System32\tar.exe`，前置检查 gzip 魔数并拦截镜像返回的 `text/html` 错误页，在 `tar` 失败或超时（`90s`）时自动清空目录回退纯 Node `extractTarGzBufferWithNode`（支持严格字节长度 PAX `path=` 解析、GNU LongLink、`512MB` `gunzipSync` 输出上限与 `50,000` 条目上限保护）；
  - 修复 `proxyFetch` 在收到 HTTP 响应头后解绑 `AbortController` 导致响应体下载卡死无法中止的问题，并在自更新下载流新增 `30s` 停滞看门狗（含 `cancel()` 后返回 `{ done: true }` 的兜底判定），支持按块实时上报下载百分比并快速切换备用镜像；
  - `POST /api/system/self-update` 支持 `async: true` 立即返回 `202 Accepted` 并保持幂等去重，`GET /api/host-events?role=sidecar` 重连时仅补发活跃态或 `60s` 内近期终态防止陈旧提示污染；
  - 为顶栏与主题工坊补齐单调递增 `pollSeq` 乱序丢弃、`3` 次连续失败容错、`restarting -> idle` 保留目标版本号与完成提示、以及 `20s` 持续重启看门狗解锁机制，并在工坊收起时停止重复轮询；
  - 新增 `tests/self-update-verify-resilience.test.mjs` 11 项回归与确定性属性测试并接入 `package.json` `test` 脚本。

## [1.2.20] - 2026-12-24

### Added & Fixed
- **适配 Google Antigravity 官方简体中文界面下的哈基米语转译与宿主 UI 匹配器兼容（[host-i18n-runtime.mjs](src/cdp/host-i18n-runtime.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)、[theme-bridge-interactions.mjs](src/cdp/theme/theme-bridge-interactions.mjs)、[theme-dom-sync.mjs](src/cdp/theme/theme-dom-sync.mjs)、[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)、[theme-workshop.js](src/theme/theme-workshop.js)、[official-zh-cn-adapt.test.mjs](tests/official-zh-cn-adapt.test.mjs)）**：
  - 在 `host-i18n-runtime.mjs` 新增 Antigravity 官方简体中文直译哈基米语字典（`HOST_I18N_OFFICIAL_ZH_TO_NEKO_OVERRIDES` / `HOST_I18N_ZH_TO_NEKO`）与官中动态正则模板（`HOST_I18N_ZH_PATTERN_SPECS`），通过回环键隔离避免二次替换，并在工坊「语言风格」文案中明确标明「跟随系统与宿主（中文自动开 / 纯英文关闭）」；后续可随新版官方简体中文长句反馈持续补充词条；
  - 修复中文正则误用英文词边界 `\b` 导致的匹配失效问题（涵盖思考/执行折叠态识别、官中上下文与配额标签解析及 5 小时/每周限额快照识别）；
  - 扩展宿主 UI 选择器与文本匹配器以兼容官中设置页导航（偏好设置 / 常规 / 外观 / 归档管理 / 运行环境 / 模型与用量）、快捷入口、模型编排与思考模式（编排器 / 规划 / 快速）、配额弹窗与主题自动同步；
  - 新增 `tests/official-zh-cn-adapt.test.mjs` 回归单测与属性测试，并纳入 `package.json` `test` 脚本。

## [1.2.19] - 2026-12-23

### Fixed
- **修复随机端口下主窗口首启提示与工坊新手引导重启后重复弹出问题（#62，感谢 @LoongPhoenix520，[host-theme-config.mjs](src/theme/host-theme-config.mjs)、[theme-config-state.mjs](src/cdp/theme/theme-config-state.mjs)、[theme-bridge-interactions.mjs](src/cdp/theme/theme-bridge-interactions.mjs)、[theme-lifecycle-entry.mjs](src/cdp/theme/theme-lifecycle-entry.mjs)、[onboarding-fsm.mjs](src/theme/onboarding-fsm.mjs)、[theme-workshop.js](src/theme/theme-workshop.js)、[issue-62-onboarding-persistence.test.mjs](tests/issue-62-onboarding-persistence.test.mjs)）**：
  - 在 `DEFAULT_HOST_THEME_CONFIG` 与 `sanitizeHostThemeConfig()` 新增 `onboarding: { firstRunHintSeen, workshopStatus }`，将首启提示已读状态与主题工坊新手引导终态（`done` / `skipped`）持久化至后端 `theme-config.json`；
  - 主窗口优先依据后端 `onboarding.firstRunHintSeen` 判断并兼容读取 `localStorage` 旧标记（命中旧标记时自动一次性回填至后端，收到后端已读配置后同步关闭提示并写入本地缓存）；
  - 工坊 `createOnboardingFsm()` 支持 `initialStatus`、`onPersist` 与 `syncPersistedStatus()`，并在 `theme-workshop.js` 增加 `loadConfig()` 就绪门控，避免配置未返回前抢跑弹出引导，同时支持旧 `localStorage` 终态向后端回填与多端配置同步收敛；
  - 新增 `tests/issue-62-onboarding-persistence.test.mjs` 回归单测与属性测试，并纳入 `package.json` `test` 脚本。

## [1.2.18] - 2026-12-23

### Fixed
- **修复 Antigravity 2.42.0 无 Portal 嵌套/相邻子菜单回归并加固回退状态机（PR #61，感谢 @LoongPhoenix520，[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[issue-60-effort-switch.test.mjs](tests/issue-60-effort-switch.test.mjs)）**：
  - 在 `findOpenMenus()` 中通过 `isOwnMenuRole()` 仅对非菜单包装层做父子包含去重，保留主菜单内嵌的无 Portal `[role="menu"]` / `[role="listbox"]` 二级、三级子菜单，并新增 `belongsToMenuEl()` 隔离跨层行归属（同时兼容无父链测试行）；
  - 新增 `isHiddenOrClosedMenuEl()` 过滤自身或祖先带有闭合状态标记的残留菜单，在 `pickBestSubMenu()` 中综合 `aria-controls`、父子包含、新展开同级兄弟（含 `targetRow.nextElementSibling` 相邻定位容器且防越界）与打开状态进行子菜单消歧；
  - 扩展 `isNonOptionMenuButton()` 过滤 `model-selector-refresh`、`model-selector-mode-back`、`model-selector-add-custom-model`、`model-selector-edit-custom-model` 等功能按钮，并新增 `isNativeModelMenuLoading()` 避免加载/空状态阶段误触发失败计数；
  - 将超时降级状态机升级为 `8s -> 16s` 指数退避，连续第 3 次失败后锁定本会话回退原生并弹出一次提示；在 `applyConfig()`、`applyModelAndEffortViaNativeMenu()` 早退成功分支及 `harvestNativeModelCatalog()` 成功采集后对称调用 `clearNativeFallbackBypass()` 清零；
  - 拆出 `isNativeFallbackBypassActive()` 用于触发器护栏，冷却/锁定时同步保护底部推理胶囊 `#gemineko-reasoning-pill-trigger`（禁悬停/滚轮弹面板，会话锁定时收起常驻面板，点击转发唤起原生菜单）；
  - 在 `tests/issue-60-effort-switch.test.mjs` 补齐无 Portal 嵌套/兄弟子菜单、闭合残留隔离、多候选消歧与指数退避全套回归用例。

## [1.2.17] - 2026-12-22

### Fixed
- **修复模型推理档位切换与编排规划模型子菜单误判主菜单容器的问题（#60，[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[issue-60-effort-switch.test.mjs](tests/issue-60-effort-switch.test.mjs)）**：
  - 在 `findOpenMenus()` 中对嵌套菜单容器执行父子包含去重（`isElContainedIn`），并新增 `isDistinctMenu()` 排除包含关系，避免原生外层 `[role="listbox"]` 与内层 `[data-testid="model-selector-panel"]` 双层嵌套时被当作“两个独立菜单”从而将主菜单自身误判为子菜单；
  - 新增 `isNonOptionMenuButton()` 过滤 `[data-testid="model-selector-header-refresh"]`、`[data-testid="model-selector-effort-info"]` 等头部刷新/说明/关闭非选项按钮，防止其在目录采集或行装饰时混入选项列表；
  - 新增 `extractEffortSubmenuRowLevel()`、`isEffortSubMenu()` 与 `isPlannerSubMenu()`，收紧思考档位子菜单与编排规划模型子菜单匹配规则，并在三级上下文窗口子菜单探测中排除主面板与 `model-selector-effort-group-row`，同时兼容 `model-selector-effort-group-row` 行识别；
  - 新增 `tests/issue-60-effort-switch.test.mjs` 回归单测（含双层嵌套 DOM 场景），并在 `package.json` `test` 脚本中纳入执行。

## [1.2.16] - 2026-12-21

### Fixed
- **修复模型选择器「猫娘点将编队台 (`character-roster`)」悬停/切换「总管编排喵 (`Orchestrator`)」时弹窗剧烈上下震荡无法点击的问题（#59，[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[issue-59-roster-jitter.test.mjs](tests/issue-59-roster-jitter.test.mjs)）**：
  - 为 `.gk-ms-roster-grid` 补充 `align-items: stretch`，将左侧预览卡 `.gk-ms-stage-card` 严格锁定为 `348px` 固定高度（`height / min-height / max-height: 348px` + `overflow: hidden`），并微调头像舞台与立绘尺寸为 `122px` / `118px`；
  - 拆分 `.gk-ms-stage-body`、`.gk-ms-stage-info` 与 `.gk-ms-stage-controls` 分层容器，将多行规划模型按钮限制在 `max-height: 108px` 内局部滚动（`overflow-y: auto; overscroll-behavior: contain`），并将标语区 `.gk-ms-stage-tagline` 限高 `40px` 局部滚动，确保悬停任意模型或编排角色时浮层总高度恒定不变、右侧模型列表零位移；
  - 新增 `tests/issue-59-roster-jitter.test.mjs` 验证锁高样式、局部滚动约束、DOM 结构与布局不变量。

### Changed
- **代码开源协议迁移至 `MITNC-1.0`**：完成全仓代码协议从 `MIT` 到 `MITNC-1.0` 的迁移（`package.json` `license` 字段更新为 `SEE LICENSE IN LICENSE`，同步更新 [LICENSE](LICENSE)、[brand.mjs](src/meta/brand.mjs)、主题/控件注册表与相关文档）。

## [1.2.15] - 2026-12-19

### Added
- **适配 Google Antigravity 2.41.3 与 `agy` 1.6.1，新增第 6 位独立角色「氦基米 (Helium)」（[activity-tracker.mjs](src/activity-tracker.mjs)、[host-theme-config.mjs](src/theme/host-theme-config.mjs)、[pixel-sprites.js](src/theme/pixel-sprites.js)、[nicknames.js](src/theme/nicknames.js)、[voice-catalog.mjs](src/theme/voice-catalog.mjs)、[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)、[antigravity-241-helium.test.mjs](tests/antigravity-241-helium.test.mjs)）**：
  - 新增 `helium` 角色全部 9 张透明 RGBA PNG 立绘资产（`thinking`/`reading`/`editing`/`running`/`asking`/`idle`/`ponder` 动作精灵、全息 `holo/helium.png` 与 `heroic/helium-heroic.png`），同步补齐像素精灵配色、高浓度花名词条、语音台词条目、`1M` 上下文窗口容量映射与角色色彩主题；
  - 统一无 `4` 版本号写法（`Gemini Neon` / `Gemini Hydrogen` / `Gemini Helium`）至 4 档思考强度（`low` / `medium` / `high` / `xhigh` / `Extra`），并在 [host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs) 中支持双 `Orchestrator (Neon)` / `Orchestrator (Carbon)` 独立行精准匹配；
  - 在 [model-pricing.mjs](src/telemetry/model-pricing.mjs) 独立拆分 `Gemini Helium`、`Claude Opus 5.5` 与 `Claude Sonnet 5.5` 的模型定价与显示名称；
  - 在 [server.mjs](src/sidecar/server.mjs) 补齐 `/gemineko-sprites/heroic/<role>-...png` 直出路由与回退逻辑，并将 `helium` 纳入全息、英雄包、皮肤解析、语音与开屏重播白名单。

## [1.2.14] - 2026-12-15

### Fixed
- **修复多栏分栏缩窄时输入栏伴生小猫挂件越界漂浮问题（#58，[dock-drag-geometry.mjs](src/cdp/dock-drag-geometry.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[dock-composer-bounds.test.mjs](tests/dock-composer-bounds.test.mjs)）**：
  - `encodeDockPosition()` 在挂件邻近或对齐输入框右半侧时记录 `edgeX: 'right'`（右沿相对偏移 `(boundedL + dw) - cRight`），使右停靠或自定义右置挂件在分栏缩窄/拉宽时紧贴输入框右沿而非左沿固定偏移漂出；
  - 新增 `clampDockXToComposer()` 并在 `decodeDockPosition()` 的默认停靠与 `composer` 锚点分支中强制将水平坐标夹紧在输入框 `[cLeft, cRight - dockWidth]` 区间（输入框窄于挂件时居中紧贴），同时在输入框位于视口内时去除多余的水平 `padding` 挤压；
  - 为 `#gemineko-chat-dock[data-gk-composer-constrained="1"]` 补充窄距自适应 CSS 变量 `--gk-dock-fit-cat` 与 `max-width: var(--gk-composer-w, 640px)`，同步覆盖标准模式与 `mini-cat` 模式，防止状态胶囊与角色立绘撑出输入框宽度；
  - 扩展 `host-injector.mjs` 中的 `layoutResizeObserver` 监听至输入框向上 12 层祖先容器及其同级分栏兄弟节点（带重入保护 `reenteringResizeSync`），分栏拖拽缩窄时立即重锚并平顺跟随，同时确保锁定态（`locked = true`）下与未锁定态一致遵循 `composer` 边界重锚而不越界漂移；
  - 新增 `tests/dock-composer-bounds.test.mjs`（确定性 PRNG 属性测试与回归测试），覆盖右沿锚点编解码、输入栏水平夹紧、三栏分栏缩窄重锚与锁定态边界不变量。

## [1.2.13] - 2026-12-13

### Added
- **输入栏伴生小猫挂件右键菜单新增「暂时隐藏 30 秒」（#57，[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-effects-bubbles.mjs](src/cdp/theme/theme-effects-bubbles.mjs)、[theme-lifecycle-entry.mjs](src/cdp/theme/theme-lifecycle-entry.mjs)、[dock-snooze-30s.test.mjs](tests/dock-snooze-30s.test.mjs)）**：
  - 在 `#gemineko-dock-context-menu` 现有「锁定当前位置 / 解锁自由拖动」「归位到默认停靠」下方新增第 3 项「⏳ 暂时隐藏 30 秒」，点击后立即关闭菜单并隐藏挂件主体与状态胶囊，设置 `pointer-events: none` 让出底层文本与按钮交互；
  - 新增 `dismissSpeechBubble()` 并在触发暂避时同步收起头顶气泡与收工贴纸，同时通知推理星穹重定位；
  - 采用纯内存态 `dockSnoozeUntilMs` 与单一定时器（连续重复触发幂等重置并销毁旧定时器），不写入任何持久化 `dock.position` 或本地配置；暂避窗口期内免疫 `syncDockPosition()`、状态心跳刷新、模型切换、主题重刷与窗口 `resize`；
  - 30 秒后在原停靠/自定义锚定位置淡入恢复并再次对齐推理星穹；若暂避期间已切为 `native` 禁用或已卸载，则定时器到期绝不复活挂件，且 `__GEMINEKO_CDP_UNMOUNT__` 会显式 `clearTimeout` 清理定时器并复位内存状态；
  - 补充基于确定性 PRNG 的属性测试覆盖防抢显、零持久化改动、幂等重置、原位恢复对齐、`native` 防复活与卸载清理不变量。

## [1.2.12] - 2026-12-13

### Fixed
- **适配 Google Antigravity 2.40.0 Mode Presets 与三级上下文菜单，修复思考模式无法切换与误锁问题（[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[host-theme-config.mjs](src/theme/host-theme-config.mjs)、[theme-widget-slots.mjs](src/cdp/theme/theme-widget-slots.mjs)、[antigravity-240-thinking-mode.test.mjs](tests/antigravity-240-thinking-mode.test.mjs)）**：
  - `findOpenMenus()` 与 `findOpenModelMenus()` 新增识别 `[data-testid="model-selector-panel"]`、`[data-testid="model-selector-mode-row"]`、`[data-testid="model-selector-mode-pill"]`、`[data-testid="model-selector-picker-row"]`、`[data-testid="model-selector-picker-effort-box"]`、`[data-testid="model-selector-picker-effort-pill"]`，并在静默切换隐藏规则中同步覆盖 `[data-testid="model-selector-panel"]`；
  - 抽离 Mode Presets 与经典多级菜单共享 helper（`ensureModePresetsPickerView` / `applyEffortInModePresetsPanel` / `confirmEffortRowWithOptionalContextWindow`），使 `applyEffortViaNativeMenu()`、`applyModelAndEffortViaNativeMenu()` 与 `harvestNativeModelCatalog()` 支持 Mode Presets 模式胶囊切入 picker 视图、展开内联档位胶囊并点击 `[data-effort="..."]`，同时兼容经典菜单中带 `aria-haspopup="menu"` 的 `contextWindowOptions` 三级子菜单二段确认及旧版 `ArrowRight` 二级菜单；
  - `parseModelTriggerInfo()` 先剥离 `Mode: ` / `Fast · ` / `Planning · ` 前缀与末尾 `· 1M` / `· 200k` / `· 128k` 上下文窗口后缀再提取 `modelBaseName` 与 `effort`，并标记 `effortInferred` 避免缺省档位名时跳过切换到 `medium`；仅对 Orchestrator 与明确固定档位模型（`gpt-oss` / `o1-mini` / `o3-mini` / 括号固定档位）设 `locked = true`，不再因未展示档位词（如 `hideThinkingEffort` 实验或 `Mode: Fast`）误锁；
  - `resolveStyle()` 兼容读取 `activeWidgetPacks['reasoning-control']` / `widgetSlots['reasoning-control']` 为 `native` 时返回 `'native'`；当 `reasoning-control` 为 `native`、遇到未知面板结构或静默切换超时/失败时，立即清理 `data-gk-mr-silent-switch` 与 `data-gk-ms-open` 隐藏属性并放行原生 `[data-testid="model-selector-trigger"]` 点击交互；
  - 对齐 `DEFAULT_HOST_THEME_CONFIG.widgetSlots['model-selector']` 为 `'official-ms-constellation-tree'`，补全 `theme-widget-slots.mjs` 中全部 9 个 `official-ms-*` 官方包 ID 映射并将默认回退对齐为 `'constellation-tree'`，同步运行 `npm run build` 校验 `dist/gemineko-hive.js` 构建产物；
  - 新增确定性种子 PRNG 属性测试 `tests/antigravity-240-thinking-mode.test.mjs` 覆盖上述解析、菜单状态机、原生兜底与槽位映射一致性不变量。

## [1.2.11] - 2026-12-12

### Fixed
- **消除 Sidecar 对 TUN 模式的依赖，全面适配 Windows / macOS 系统代理与国内镜像回退（[proxy-fetch.mjs](src/sidecar/proxy-fetch.mjs)、[asset-pack-manager.mjs](src/sidecar/asset-pack-manager.mjs)、[self-updater.mjs](src/sidecar/self-updater.mjs)、[github-pulse.mjs](src/sidecar/github-pulse.mjs)、[theme-store.mjs](src/theme/theme-store.mjs)、[widget-store.mjs](src/theme/widget-store.mjs)、[plugin-marketplace.mjs](src/sidecar/plugin-marketplace.mjs)、[desktop-control.mjs](src/sidecar/desktop-control.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)）**：
  - 新增零外部依赖的 `src/sidecar/proxy-fetch.mjs`，按环境变量 → Windows 注册表 `Internet Settings`（`ProxyEnable`/`ProxyServer`/`ProxyOverride`）→ macOS `scutil --proxy` 优先级探测代理（带 5s TTL 缓存与依赖注入），强制保证 `127.0.0.1` / `localhost` / `::1` 等回环地址永远绕过代理；
  - 支持 `https://` 经 HTTP `CONNECT` + `tls.connect` 隧道、最小 RFC 1928 SOCKS5 握手、跨主机 `301/302/303/307/308` 重定向按新主机重算代理并剥离 `Authorization`/`Cookie`/`Proxy-Authorization` 等敏感头、死代理自动直连回退，以及全链路 `user:pass@` 代理凭据脱敏；
  - 统一将语音/皮肤包下载、自更新、GitHub 版本与 Star 检测、社区主题/控件商店、插件广场（含 `git clone` 代理环境变量注入）与 Antigravity 桌面更新器切入代理感知与 GitHub 镜像回退（`ghfast.top` / `gh-proxy.com`）；
  - `asset-pack-manager.mjs` 新增对 Release `v1.2.10` `gemineko-voice-pack-v1.2.10.tar.gz` + `.sha256` 的纯 Node 解压与校验支持，并兼容保留现有 `~/.gemineko-hive/voice-packs/v0.9` 目录免重下识别；
  - 改造 `host-voice-runtime.mjs` 语音下载失败提示条，安全脱敏并透传简短错误摘要与完整 `title` 提示，不再黑盒吞掉 `st.error`；
  - 新增确定性种子 PRNG 属性测试（[proxy-fetch-properties.test.mjs](tests/proxy-fetch-properties.test.mjs)）与真实本地回环代理集成测试（[proxy-fetch-loopback.test.mjs](tests/proxy-fetch-loopback.test.mjs)）。

## [1.2.10] - 2026-12-10

### Added
- **`mobile_rpc` 与 CLI 新增中继推包安装 (`push_apk` / `mobile-push-apk`) 及群聊猫娘子代理引导**：
  - `mobile_rpc` MCP 工具与 `bin/gemineko-hive.mjs mobile-push-apk` 对接 Sidecar `/api/desktop/mobile/push-apk`，支持脱离局域网时经云中继推送 APK 到手机端并校验 SHA-256 后触发 Root/Shizuku 延迟静默覆盖安装（不泄露 `downloadToken`）；
  - 更新 `skills/gemineko-hive/SKILL.md`，规范桌面会话通过 `mobile_rpc` 驱动手机猫娘子代理入群互动与中继推包升级流程，补充 120 组 PRNG 属性测试覆盖 `push_apk`。
- **移动端新增本机只读目录浏览接口 `GET /api/mobile/fs/list`（[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-workspace.test.mjs](tests/mobile-workspace.test.mjs)）**：
  - 新增 `listMobileFsDirectories()` 与受 Bearer 鉴权保护的 `GET /api/mobile/fs/list?path=...`：当 `path` 为空时返回本机可用盘符与常用根目录，传入目录时复用 `validateAndResolveWorkspacePath` 与 `isSensitiveReadablePath` 校验安全边界并返回最多 200 条子目录（拦截 UNC 路径、非目录路径与敏感凭据目录）；
  - 补充 120 组确定性种子 PRNG 属性测试与 HTTP 端到端集成测试。

### Fixed
- **缩短 Theme Studio MCP 配置键为 `studio` 以满足宿主 64 字符工具全名限制（[mcp_config.json](mcp_config.json)、[tool-names.mjs](src/mcp/tool-names.mjs)、[mcp-tool-name-length.test.mjs](tests/mcp-tool-name-length.test.mjs)）**：
  - Antigravity 宿主将插件工具拼接为 `mcp_<pluginName>_<serverKey>_<toolName>` 并限制在 `64` 字符内（`/^[a-zA-Z0-9_-]{1,64}$/`），原 `gemineko-theme-studio` 键导致 14 个工具中有 9 个超长（65~73 字符）在启动时被丢弃；将 `mcp_config.json` 配置键缩短为 `studio` 后，最长工具全名降至 58 字符，全部 14 个工具均可正常注册；
  - 新增 `src/mcp/tool-names.mjs` 与属性测试 `tests/mcp-tool-name-length.test.mjs`（覆盖 14 个真实导出工具、63/64/65 边界及 240 组随机对抗样本），并同步更新文档与技能说明。
- **修复手机端 `ask_question` 返回 503 与重启后旧孤儿伴生桥抢占 `28016` 端口的问题（[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-connect-manager.mjs](src/sidecar/mobile-connect-manager.mjs)、[server.mjs](src/sidecar/server.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)、[mobile-connect-manager.test.mjs](tests/mobile-connect-manager.test.mjs)）**：
  - `desktop-live.mjs` 新增 `inspectLatestAskQuestionState()` 与 `reconcileTranscriptAskQuestionStatuses()`，结合 LS `GetCascadeTrajectory` 步骤状态与转录时间序核销已取消/已作答卡片；当环境变量 LS 端点失效返回 `401/403/5xx` 时自动回退至活体 `daemon/hub_*.json` 端点；无等待步骤时由 `decideAskQuestionDispatch` 返回明确的 `409`（而非 `503`），无直连宿主窗口时通过 `/api/desktop/ask-question/delegate` 自动委派给 `runtime-endpoint.json` 记录的活跃宿主 Sidecar；
  - `mobile-connect-manager.mjs` 新增 `classifyMobileBridgePortHolder()` 与 `/_internal/companion/yield` 令牌鉴权和平让渡机制，新启动 Sidecar 可识别无主窗口连接的旧孤儿伴生桥并安全接管 `28016` 端口（同时保持对外部常驻守护的礼让）。
- **修复空 `swarm_board` 自愈与 Antigravity 2.39.0 三点菜单应用内打开原生 Swarm 面板（[native-patcher.mjs](src/native-patcher.mjs)、[server.mjs](src/sidecar/server.mjs)、[theme-bridge-interactions.mjs](src/cdp/theme/theme-bridge-interactions.mjs)、[native-patch-auto-heal.test.mjs](tests/native-patch-auto-heal.test.mjs)）**：
  - 新增 `healEmptySwarmBuiltinChecksum()` 并在 Sidecar 启动自愈中调用：当 `swarm_board` 目录为空但 `builtin/.checksum` 仍存在时，在多重路径与符号链接安全校验后自动清理 `.checksum`，使重启 Antigravity 后自动重解包恢复原生面板；
  - 适配 Antigravity 2.39.0 将插件入口收拢至右上角 `[data-testid="titlebar-more-actions"]` → `[data-testid="plugins-submenu-trigger"]` 的菜单结构，补充 `[data-sidecar-id="swarm/swarm_board"]` 与汉化标签识别、隐藏槽位 `resize` 脉冲唤醒及禁止自动 `window.open()` 弹出外部浏览器（仅展示应用内引导提示）。

## [1.2.9] - 2026-12-07

### Fixed
- **兼容旧版占位 `deviceId` 防止多台手机/平板配对互踢失效（#52，[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-bridge.test.mjs](tests/mobile-bridge.test.mjs)）**：
  - 在 `POST /api/mobile/pair/exchange` 引入 `resolvePairExchangeDeviceId`：当尚未升级的旧版 `Gemineko app` 携带全局通用占位值 `"gemineko-android"`（或 `"gemineko-mobile"`）配对且服务端已登记同名设备时，自动为新设备分配独立的 `mob-<hex>` 身份，不再覆盖已有设备的令牌并踢掉其 SSE/ACP 连接；
  - 对携带唯一独立 `deviceId` 的新版客户端保持原 ID 语义，同机重配对仍可原地刷新自身令牌；
  - 补充端到端双机共用占位 ID 同时在线测试与 120 组确定性种子 PRNG 属性测试。

## [1.2.8] - 2026-12-07

### Added
- **桌面移动桥新增会话重命名、归档、取消归档、删除 API 与归档筛选（[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - `GET /api/mobile/desktop/sessions` 支持 `includeArchived` 查询参数（默认为 `false`），并在会话条目中返回 `archived` 状态字段，优先读取 `annotations.title`；
  - 新增 `POST /api/mobile/desktop/sessions/:id/update` 与 `PATCH /api/mobile/desktop/sessions/:id`，经 `validateDesktopSessionUpdatePayload` 校验 `title`（1~120 Unicode 字符）与 `archived` 布尔值后调用 Language Server `UpdateConversation` 完成重命名、归档与取消归档；
  - 新增 `POST /api/mobile/desktop/sessions/:id/delete` 与 `DELETE /api/mobile/desktop/sessions/:id`，调用 `DeleteConversation` 删除指定桌面原生会话，上游 404/502/503 错误均脱敏后透传；
  - 补充 160 组确定性种子 PRNG 属性测试与端到端集成测试覆盖参数校验、增删改查闭环及 CSRF 脱敏。

### Fixed
- **根治 Antigravity 更新整目录覆写 `builtin/plugins/swarm/` 后原生换肤自愈失效的问题（#51，[native-patcher.mjs](src/native-patcher.mjs)、[server.mjs](src/sidecar/server.mjs)、[native-patch-auto-heal.test.mjs](tests/native-patch-auto-heal.test.mjs)）**：
  - 将原生换肤启用意图持久化至独立于 `swarm/` 目录之外的 `sidecar_data/gemineko-hive/native-patch-state.json`（测试沙箱落在沙箱 `swarm/` 外侧），彻底摆脱对易被更新清空的 `.bak` 文件的依赖；
  - 保留对尚未落盘状态文件的老用户的平滑静默迁移（`syncNativePatchIntent`），并在 Sidecar 运行期补充低频守护定时器（默认 `60s`，服务关闭时自动清理），热更新覆写后亦可自动补回；
  - 新增 125 组确定性种子 PRNG 属性测试（涵盖整目录清盘重建、部分覆写、状态文件损坏与显式还原优先级）及 3 项端到端回归测试。

## [1.2.7] - 2026-12-07

### Added
- **插件广场官方精选收录 `gemini-ultra-worker`（[plugin-marketplace.mjs](src/sidecar/plugin-marketplace.mjs)、[plugin-marketplace.test.mjs](tests/plugin-marketplace.test.mjs)）**：
  - 将已开源的 `AEmbers/gemini-ultra-worker`（Google Gemini 网页端 Ultra 20x / Pro 外部子代理与本地 Streamable HTTP MCP Bridge）加入插件广场内置官方精选目录，支持在桌面端与手机端 Gemineko App 插件广场中一键安装、更新与卸载。

## [1.2.6] - 2026-12-07

### Added
- **手机端同步桌面插件与 Skills 斜杠命令清单（AEmbers/gemineko-app#69，[mobile-commands.mjs](src/sidecar/mobile-commands.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-commands.test.mjs](tests/mobile-commands.test.mjs)）**：
  - 新增受 Bearer Token 保护的 `GET /api/mobile/commands`，按需扫描已启用 Antigravity 插件与用户 Skills/Commands 目录（仅读前 4 KiB 元数据、忽略凭据与禁用插件、拦截越界符号链接，去重排序上限 120 条），供手机端输入框 `/` 实时合并补全。
- **全类型安全文件流式下载与精确 MIME 识别（[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-file-download.test.mjs](tests/mobile-file-download.test.mjs)）**：
  - 补全 `guessReadableMime` 对 APK、视频（MP4/MKV/WEBM/MOV/AVI 等）、音频、PDF、Office/WPS 文档及压缩包的精确 MIME 识别；
  - 新增 `GET / HEAD /api/mobile/fs/download`（复用敏感路径硬黑名单与符号链接安全门禁，支持 `Range` 断点续传与流式传输，单文件上限 150 MiB），供手机端直接下载并唤起系统安装器或对应应用打开。

### Fixed
- **补抓未落盘的桌面 Agent 执行异常中断并实时推送手机（[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[desktop-live-error-sync.test.mjs](tests/desktop-live-error-sync.test.mjs)）**：
  - 针对 Antigravity 发生 `Error Unknown: Agent execution terminated due to error.` 时 `CORTEX_STEP_TYPE_ERROR_MESSAGE` 未写入 `transcript.jsonl` 且 `GetConversation` 回到 `RUN_STATE_IDLE` 的问题，新增 `extractTrajectoryErrorEntries`，在 `/transcript` 与 SSE 实时流退出边沿/空闲探测时从 `GetCascadeTrajectory` 补抓错误正文与 `Error ID`，附带「继续 / `/compact`」恢复建议并推送 `RUN_STATE_ERROR`。

## [1.2.5] - 2026-12-07

### Added
- **电脑 ⇄ 手机 4G/5G 反向 RPC / MCP 隧道与远程 APK 推送（[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[server.mjs](src/sidecar/server.mjs)、[reverse-mobile-rpc.test.mjs](tests/reverse-mobile-rpc.test.mjs)）**：
  - 复用现有手机 SSE 长连接，新增本机回环 + `X-Sidecar-Token` 鉴权的 `GET /api/desktop/mobile/devices`、`POST /api/desktop/mobile/rpc`、`POST /api/desktop/mobile/push-apk` 与手机 Bearer 鉴权的 `POST /api/mobile/rpc/reply`、`GET /api/mobile/apk-push/:downloadToken`（流式 SHA-256 校验、64-hex 短时效一次性令牌防路径穿越），无需手机开放公网端口即可远程调用手机 26 个内置 MCP 工具与一键推送 APK 安装。
- **桌面直连脱离焦点一键打断与单会话遥测聚合（AEmbers/gemineko-app#68，[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[telemetry-aggregator.mjs](src/telemetry/telemetry-aggregator.mjs)、[desktop-live-cancel-telemetry.test.mjs](tests/desktop-live-cancel-telemetry.test.mjs)）**：
  - 新增 `POST /api/mobile/desktop/conversations/:id/cancel`，直接调用 Language Server `CancelCascadeInvocation` 实现后台任意会话脱离窗口焦点秒打断；
  - 新增 `GET /api/mobile/desktop/conversations/:id/telemetry`，聚合主/子代理 Token 三栏明账、吞吐速率 `tok/s`、首字 `TTFT`、轮次与工具数，供手机端统计抽屉同步展示。
- **生命周期运维 MCP 工具（AEmbers/gemineko-app#68，[lifecycle-tools.mjs](src/mcp/lifecycle-tools.mjs)、[theme-studio-server.mjs](src/mcp/theme-studio-server.mjs)、[mcp-lifecycle-tools.test.mjs](tests/mcp-lifecycle-tools.test.mjs)）**：
  - MCP 工具数由 11 增至 13，新增 `sidecar_ensure_running`（自动检测并无窗拉起/强重启 Sidecar，剥离凭据防泄露）与 `antigravity_restart`（受控拉起或经 `confirm: true` 二次确认后安全重启 Antigravity 桌面端，Windows 下避免 `taskkill /T` 连坐并等待单实例锁释放后通过 `explorer.exe` 拉起交互窗口）。
- **全息数据观测台「双池猫粮」后台 RPC 定时自动刷新与实时 SSE 同步（#48，[ls-quota-poller.mjs](src/telemetry/ls-quota-poller.mjs)、[server.mjs](src/sidecar/server.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)、[holo-renderers.mjs](src/cdp/telemetry-holo/holo-renderers.mjs)）**：
  - `ls-quota-poller.mjs` 新增基于状态机的节流（默认 `15s`）与指数退避（默认 `60s` 起步、上限 `600s`）后台轮询调度器 `start()` / `stop()`（在 `server.close()` 时清理定时器），支持同时从 `ANTIGRAVITY_LS_ADDRESS` / `ANTIGRAVITY_CSRF_TOKEN` 环境变量与 `daemon/hub_*.json` 发现本机回环端点；兼容 `{ response: { groups } }` 与顶层 `{ groups }` 响应，并拦截 `null`/空串被 `Number()` 伪造为 `0%`；
  - `server.mjs` 新增 `POST /api/telemetry/quota/refresh` 并在后台轮询或快照入库成功后通过 `broadcastSse('quota-updated', ...)` 主动推送；主窗口全息观测台订阅 `quota-updated` 事件并透传 `stale` 过期标记，快照超过重置时间或 6 小时后自动标记过期并重新显示刷新按钮（点击优先走后台 RPC 刷新，免弹出设置页）。
- **Linux / macOS 跨平台动态 CDP 端口自动发现（#37，[cdp-port-discovery.mjs](src/cdp/cdp-port-discovery.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)）**：
  - 抽离纯解析函数与 `discoverCdpPortCandidates()`：在读取跨平台 `DevToolsActivePort`（含 Snap / Flatpak 与命令行 `--user-data-dir` 路径）之外，补充读取 Linux `/proc/<pid>/cmdline` / `ps` 与 macOS `ps` 提取 `--remote-debugging-port=<port>`，并在 `--remote-debugging-port=0` 动态分配时回退至 Linux `ss -lntp` / `lsof` 与 macOS `lsof` 解析回环监听端口。

### Fixed
- **彻底解决手机端回答后台对话 `ask_question` 卡片因桌面窗口未切回而返回 409 的问题（[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[ask-question-driver.test.mjs](tests/ask-question-driver.test.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - `POST /api/mobile/desktop/sessions/:id/ask-question-answer` 改为优先调用 Antigravity Language Server 原生 RPC：`GetCascadeTrajectory` 定位处于 `CORTEX_STEP_STATUS_WAITING` 的 `CORTEX_STEP_TYPE_ASK_QUESTION` 步骤（含 `trajectoryId` / `stepIndex`），通过 `buildAskQuestionInteractionPayload()` 将单选、多选、`Other` 自定义文本（`writeInResponse`）与 `Skip` 跳过（`skipped: true`）映射为 `HandleCascadeUserInteraction` 请求直接提交，**不再要求桌面窗口停留在目标会话（零宿主窗口连接亦可直达 200）**；
  - `callLsService` 同步支持 `ANTIGRAVITY_LS_ADDRESS` 环境变量优先与 `~/.gemini/antigravity/daemon/hub_*.json` 活体守护进程回退发现；当 LS 不可用、无等待步骤或调用失败时平滑回退至原有桌面 DOM 广播与 `#49` 多窗口聚合状态机，并补充 160 组确定性 PRNG 属性测试与端到端集成测试。
- **Linux 放宽资源包解压对 `unzip` 的依赖并补齐 `busybox unzip` 回退与路径安全校验（#36，[asset-pack-manager.mjs](src/sidecar/asset-pack-manager.mjs)）**：
  - 抽离 `detectAvailableZipTools()` 与 `selectZipExtractionPlan()`，在 Linux/macOS 依次按 `unzip` -> `bsdtar` -> `python3 -m zipfile` -> `busybox unzip` -> 内置 `node:zlib` 解压平滑回退；加固 `extractZipBufferWithNode()` 的 EOCD 匹配与 `sanitizeZipEntryPath()`（拦截 `..`、盘符与 NUL 字符越界条目），并补充 3 组共 450 次确定性 PRNG 属性测试（[backlog-issues-48-37-36.test.mjs](tests/backlog-issues-48-37-36.test.mjs)）。
- **修复多窗口并存时手机端回答 `ask_question` 被后台窗口 `conversation_mismatch` 抢杀返回 409 的问题（#49，[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[server.mjs](src/sidecar/server.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[ask-question-driver.test.mjs](tests/ask-question-driver.test.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - `server.mjs` 的 `broadcastSse` 改为返回实际写入成功的 host SSE 客户端数量 `deliveredCount`；宿主注入器 `host-injector.mjs` 为每次 `ask-question/ack` 回执附带窗口唯一标识 `hostWindowId`；
  - `desktop-live.mjs` 的 `resolveAskQuestionAck` 改为按 `expectedResponders` 聚合多窗口回执并按 `hostWindowId` 去重：收到 `ok: true` 或非 `conversation_mismatch` 的确定性业务错误时立即结束，收到 `conversation_mismatch` 时继续等待其余已投递窗口直至全员 mismatch 才立即返回 409，并在部分窗口超时断联时优先回退为保留的 `conversation_mismatch`；补充 N=1..8 多窗口聚合 160 组确定性 PRNG 属性测试与真实 Sidecar SSE 端到端回归测试。

## [1.2.4] - 2026-12-06

### Added
- **移动端工作区浏览、Git Diff/PR 与受控终端接口（[mobile-workspace.mjs](src/sidecar/mobile-workspace.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-workspace.test.mjs](tests/mobile-workspace.test.mjs)）**：
  - 补齐 `GET /api/mobile/workspace/tree`（支持目录树浏览、跳过构建/依赖目录、阻断路径穿越与敏感目录）、`GET /api/mobile/workspace/git`（Git 状态、单文件 Diff、可选 PR 列表与敏感凭据拦截）及 `POST /api/mobile/terminal/exec`（限定 `admin` 配对设备、15~20s 超时与 64 KiB 输出截断），与 `Gemineko App v0.7.0-beta.4` 配套打通；
- **桌面直连会话模型同步与推理强度透传（[desktop-live.mjs](src/sidecar/desktop-live.mjs)）**：
  - `/transcript` 快照返回 `activeModel` 供手机端同步当前会话模型，新建会话与桌面续聊支持接收并透传 `--effort`（并在旧版 `agentapi` 不支持 `--effort` 时自动回退保留 `--model` 重试）。

## [1.2.3] - 2026-12-06

### Added
- **桌面端「支线快问（Side Question）」、Swarm 实时状态与移动端音频流式透传（[host-injector.mjs](src/cdp/host-injector.mjs)、[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[server.mjs](src/sidecar/server.mjs)）**：
  - 宿主注入器采集当前会话 Side Question DOM 状态并上报至 `/api/desktop/side-question-sync`，同时向移动端开放 `GET /api/mobile/desktop/sessions/:id/side-question` 与 `POST .../side-question-send` 续聊队列接口，配套 Gemineko App `v0.7.0-beta.3+`；
  - 新增 `GET /api/mobile/swarm/state`（支持 `?conversationId=` 按会话查询），同步桌面端 Swarm 成员、任务组与公告板消息；
  - `/api/mobile/fs/raw` 与 `READABLE_AUDIO_MIME_MAP` 新增 `.wav`、`.mp3`、`.m4a`、`.ogg`、`.flac`、`.aac`、`.opus` 音频 MIME 白名单流式透传，支持移动端文件预览内直接试听工作区音频产物。

### Fixed
- **修复全息数据观测台「吞吐猫速」`/m` `/s` 切换按钮点击失效、调色板悬停弹出、废弃白色商店抽屉及 Sidecar 滚轮卡死问题（[holo-renderers.mjs](src/cdp/telemetry-holo/holo-renderers.mjs)、[holo-optics-css.mjs](src/cdp/telemetry-holo/holo-optics-css.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-lifecycle-entry.mjs](src/cdp/theme/theme-lifecycle-entry.mjs)、[theme-bridge-interactions.mjs](src/cdp/theme/theme-bridge-interactions.mjs)、[gemineko-theme.css](src/theme/gemineko-theme.css)、[theme-workshop.js](src/theme/theme-workshop.js)）**：
  - 将「吞吐猫速」`/m` `/s` 按钮组抽离到 `.gk-holo-kicker` 顶行右侧、速率数值下移至独立 `.gk-holo-vel-meta-row`，并提升 `.gk-holo-vel-unit-tabs` 的 3D 景深与 `z-index: 16`，避免左翼宽行穿透右翼 3D 面板背面遮挡点击；
  - 为主窗口 `.gk-dock-theme-btn` 与 `#gemineko-dock-minibar` 补齐 `mouseenter` / `mouseleave` 联动（`openMiniBar` / `scheduleCloseMiniBar` / `cancelCloseMiniBar`），鼠标悬停即可直接弹出调色板并支持点选、离开自动收起；
  - 彻底移除 `openNativeSidecarWorkshop()` 对已淘汰白色 `#gemineko-home-workshop` 浮层的首页/兜底触发，并将汉化标签 `哈基米蜂巢` 纳入 `UNIFIED_SWARM_TAB_RE` 与直达查找链路，从调色板打开商店默认直接切入原生《基米窝 · Swarm》Sidecar；
  - 解除 `.gn-workshop-drawer` 的 `max-height: calc(100vh - 96px)` 内滚锁定与 `html`/`body` 上的 `overflow-x: clip`，改由页面主视口自然流式上下滚动并兼容 `window.scrollY` 位置保持，修复 Sidecar 面板上下滚轮无效问题。

## [1.2.2] - 2026-12-05

### Added
- **手机端双池配额（Gemini / Claude）实时透传（[server.mjs](src/sidecar/server.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - `GET /api/mobile/status` 新增脱敏字段 `quotaPools`（包含 `gemini` 与 `claude` 两池的 `remainingPct`、`resetAt`、`state`、`updatedAt`），由 `telemetryAggregator.getOverview({}).quota` 自动汇总下发，配套 Gemineko App `v0.7.0-beta.2+`。

## [1.2.1] - 2026-12-05

### Fixed
- **修复手机端流式预览（`live_preview`）误采整轮顶层容器导致工具记录与步骤清单文本粘连的问题（[host-injector.mjs](src/cdp/host-injector.mjs)、[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - 将 `extractLiveAssistantPreviewText()` 的候选选择器从整轮顶层容器 `[data-testid="agent-response"]` 收敛为纯正文叶子节点 `[data-testid="planner-response-text"]`（排除工具分组、运行面板、变更文件卡片与步骤清单容器），并增加 DOM 粘连噪声拦截守卫；
  - 在 `normalizeTranscriptRow()` 的 `MODEL + GENERIC` 分支剔除 `Created At` / `Completed At` 元信息后仅剩纯 `OK` 的 `update_steps` / `update_focus` 确认回执，避免移动端出现无意义工具卡片。

## [1.2.0] - 2026-12-05

### Added
- **L1 桌面原生实时流式直连与交互增强（[host-injector.mjs](src/cdp/host-injector.mjs)、[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[server.mjs](src/sidecar/server.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - 在宿主注入层新增 `90 ms` 实时助手正文分片采集并上报 `/api/desktop/live-stream-chunk`，由 `desktop-live.mjs` 通过 `event: live_preview` SSE 零延迟广播至已连接的 Gemineko App，并将底层 transcript 轮询缩至 `200 ms`、解析 `PLANNER_RESPONSE` 中的 `ask_question` 问题及 `update_steps` 任务步骤进度清单并透传至移动端、桌面续聊统一走 `agentapi send-message --as-user`；
  - 过滤 `remark-github-blockquote-alert` 内联 `<style>` CSS 文本避免实时流漏字污染，放宽 `ConversationService` 超时至 `15s`，并自动过滤 VPN/虚拟网卡 IPv4 避免下发不可达局域网地址；
- **基米窝引擎内置「📱 手机互联」（桌面直连桥接 + 零暴露远程服务器中继可视化配置 + 开机常驻守护）（#38，[mobile-connect-manager.mjs](src/sidecar/mobile-connect-manager.mjs)、[server.mjs](src/sidecar/server.mjs)、[start-desktop-relay.ps1](scripts/start-desktop-relay.ps1)、[theme-workshop.js](src/theme/theme-workshop.js)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[mobile-connect-manager.test.mjs](tests/mobile-connect-manager.test.mjs)）**：
  - 新增 `mobile-connect-manager.mjs`：在 Sidecar 内自动托管固定端口（默认 `28016`）伴生移动桥 HTTP/WebSocket 监听器，并在绑定前先行回环探测 `/healthz` 优雅让渡并兼容外部开机常驻守护（`external-daemon`），同时支持在引擎内直接托管远程服务器 SSH `-R` 反向隧道（指数退避重连、专用 Ed25519 密钥一键生成与最小权限 `authorized_keys` 部署命令、服务器指纹自动探测，严禁向前端泄露私钥）；
  - 升级 `scripts/start-desktop-relay.ps1` 自动读取 `mobile-connect-config.json` 与 `relay-config.json` 并支持配置变更热重连；支持在 Windows 下通过 `GeminekoHiveDesktopBridge` 计划任务一键安装/启停开机常驻守护；
  - 在侧边栏主导航与主题工坊新增 **「📱 手机互联」** 专题页，提供桌面直连开关与局域网 URL 复制、6 位一次性配对码生成、远程服务器零暴露中继配置与已配对设备角色/吊销管理。
- **取消 17 项成就门槛并全量转化为开放控件与自由自用替换体系（[achievement-catalog.mjs](src/theme/achievement-catalog.mjs)、[widget-store.mjs](src/theme/widget-store.mjs)、[widgets/registry.json](widgets/registry.json)、[server.mjs](src/sidecar/server.mjs)、[theme-workshop.js](src/theme/theme-workshop.js)）**：
  - 彻底下线成就解锁机制与 403 门禁，原 3 套全角色立绘皮肤（`crown` / `pajama` / `ultimate`）、6 套配色预设、4 张内置壁纸及 5 角色私房话/大合唱语音全部默认开放；
  - 将原成就奖励转化为 3 个独立开放交互控件槽位（总计 **17 个槽位**、56 个内置控件包）：`character-skin`（立绘皮肤）、`stage-wallpaper`（背景壁纸）与 `theme-atmosphere`（专属配色氛围），并与旧配置双向联动同步；
  - 在「🧩 控件商店」和 Sidecar `POST /api/skins/pick` 新增自定义立绘目录/单张图片替换、在线下载一键穿戴、以及通过 `GWIDGET1:` 口令携带安全 HTTPS `mediaUrl` / `spriteBaseUrl` 分享自定义样式的能力（远端同步及口令分享均自动剔除本机磁盘路径）。
- **全息数据观测台「吞吐猫速 / Token Velocity」新增每秒（`/s`）档位（[holo-renderers.mjs](src/cdp/telemetry-holo/holo-renderers.mjs)、[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)、[holo-optics-css.mjs](src/cdp/telemetry-holo/holo-optics-css.mjs)）**：
  - 速率折线图标题栏新增 `/m` 与 `/s` 实时切换开关，支持状态持久化与折线图 Hover Tooltip 秒级速率换算展示，并修复 `holo-prism` 切面切换配额分组时局部刷新覆盖速率区的问题。

### Fixed
- **修复主窗口斜杠（`/`）指令弹层重影透字/双边框截断与「📱 手机互联」面板滚轮失效问题（[theme-css-controls.mjs](src/cdp/theme/theme-css-controls.mjs)、[theme-css-base.mjs](src/cdp/theme/theme-css-base.mjs)、[gemineko-theme.css](src/theme/gemineko-theme.css)、[theme-workshop.js](src/theme/theme-workshop.js)）**：
  - 提高 `[role="listbox"]` / `[role="menu"]` / `.agy-overlay` 不透明度并收敛 `backdrop-filter`，移除对 `[role="listbox"]` 强制加上的 `position: relative`、顶部发光条伪元素与内外层双边框套娃，消除背景透字和底部选项截断；
  - 为 `.gn-workshop-drawer > *`、`.gn-mc-wrap`、`.gn-mc-card` 补齐 `flex-shrink: 0` 与滚动容器属性，并在同 Tab 异步重绘前后保持 `scrollTop`，彻底修复「📱 手机互联」鼠标滚轮无响应与跳回顶部的问题；
  - 清理面板示例占位符与单元测试中的隐私 IP/指纹为标准 RFC 5737 示例值。
- **适配 Google Antigravity `v2.38.0`（含 `v2.36`–`v2.37` DOM 与 API Key 模式变化）（[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)、[host-i18n-runtime.mjs](src/cdp/host-i18n-runtime.mjs)）**：
  - 支持开启 Gemini API Key 模式时原生隐藏 `Orchestrator`/第三方模型与配额面板的真实状态同步：过滤 `Using your Gemini API key`、`Manage API Key`、`Upgrade to AI Pro/Ultra` 等非模型行避免误分类，在浮层提供简洁模式提示与原生「管理 API Key」直达入口；
  - 适配新版 `[data-model-label]`、`[data-effort]`、`[data-testid="model-quota-panel"]`（`% left` 格式）、`[data-testid="context-usage-panel"]` 与动态 `Gemini 3.8/3.7/3.6 Flash` / `Gemini 3.1 Pro` 识别；修复未同步配额 `remainingPct === null` 被 `Number(null)` 强转导致假报 `余 0%` 的缺陷，并补充新版设置、配额与 API Key 英文词条汉化。
- **跨平台修复 Linux / macOS 动态 CDP 端口发现与无 `unzip` 解压兜底（#36、#37，[host-injector.mjs](src/cdp/host-injector.mjs)、[asset-pack-manager.mjs](src/sidecar/asset-pack-manager.mjs)、[v238-adapt-and-issues.test.mjs](tests/v238-adapt-and-issues.test.mjs)）**：
  - `readDevToolsActivePort()` 按 Electron `userData` 规则补充 Linux（`$XDG_CONFIG_HOME` / `~/.config`）与 macOS（`~/Library/Application Support`）大小写兼容探测；
  - `defaultExtractZip()` 在 Linux/macOS 依次尝试 `unzip`、`bsdtar`、`python3 -m zipfile` 与基于 `node:zlib` 的零外部依赖 ZIP 解压实现（含目录穿越拦截与缺失工具明确提示）。
- **修复开放控件商店切换配色氛围/壁纸/立绘皮肤误触 Sidecar 重启断连与侧栏重复导航栏问题（[theme-workshop.js](src/theme/theme-workshop.js)、[gemineko-theme.css](src/theme/gemineko-theme.css)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)）**：
  - 修正 `OFFICIAL_EXPECTED_RENDERERS` 与 `widgets/registry.json` 中 18 个新增官方控件包 `renderer` 不一致导致的误判降级并触发 `/api/dev/restart-sidecar` 断连（补充全量官方控件映射自动化回归断言），并加固 `refreshUnifiedBridgeEndpoint()` 在重启换端口窗口内的持续 `/api/gemineko-endpoint` 重探测自愈；
  - 在侧栏已显示顶部 5 格主导航（`.gn-primary-nav`）时自动隐藏工坊内重复的第二排 4 键 Tab（`.gn-ws-tabs`）并切换为单行紧凑控制条（保留 `embed=workshop` 内嵌模式的独立 Tab 栏与双击标题炼丹炉彩蛋）。

## [1.1.4] - 2026-12-03

### Added
- **全局规则编辑、公网零暴露 SSH 反向隧道、设备管理员 RBAC 与 Antigravity 远程唤醒/官方 SHA-512 一键升级（#35，[desktop-control.mjs](src/sidecar/desktop-control.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[server.mjs](src/sidecar/server.mjs)、[start-desktop-relay.ps1](scripts/start-desktop-relay.ps1)、[desktop-control.test.mjs](tests/desktop-control.test.mjs)）**：
  - 新增 `desktop-control.mjs`：实现固定路径 `~/.gemini/AGENTS.md` 只读与写入（自动生成 `.bak` 备份、`expectedSha256` 乐观锁冲突返回 `409`、`256 KiB` 体积上限返回 `413`）、读取零暴露公网 SSH 中继配置、切片解析 `app.asar` 精准探测桌面版 Antigravity（如 `2.37.0`）状态与无壳唤醒、以及基于官方 `latest-<arch>-win.yml` 与强制流式 SHA-512 校验的异步静默升级状态机；
  - `mobile-bridge.mjs` 新增设备角色 `role`（`admin`/`member`，历史与首台设备默认 `admin`，本机回环支持 `POST /api/mobile/devices/:deviceId/role` 调权），并在 `/api/mobile/status` 附加 `isAdmin`/`relayConfigured`/`antigravity` 摘要，挂载 8 条 `/api/mobile/*` 特权路由（非管理员 `403`）；
  - 新增 `scripts/start-desktop-relay.ps1` 常驻 `28016` Sidecar 与指数退避自愈 SSH `-R` 反向隧道脚本；全仓测试 **12 套全绿**。

### Performance
- **冷启动覆盖与接管提速（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)、[server.mjs](src/sidecar/server.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-dom-sync.mjs](src/cdp/theme/theme-dom-sync.mjs)）**：
  - 新增离线主题快照 `cold-theme-cache.json` 在首帧加载阶段预套底色、侧栏与输入栏主题变量，正式主题挂载或卸载时自动清理预览 `<style>` 标签，减少冷启白闪；
  - `host-asar` 注入器（`0.8.7`）新增 `process.kill(pid, 0)` 快速进程判活与在途请求中断抢占，避免冷启干等失效端口超时；
  - `/api/host-bootstrap.js` 新增内存缓冲缓存并在主题变更时自动失效，生产启动将原生补丁自愈延后至端口监听之后异步执行；`CdpHostInjector` 启用指数退避重连（`400ms` 起步，稳定后回落 `15s`）。

### Fixed
- **根治测试环境 CDP 劫持宿主与死端口长期裂图（#34，[server.mjs](src/sidecar/server.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[host-asar-patcher.mjs](src/host-asar-patcher.mjs)、[gemineko-hive.test.mjs](tests/gemineko-hive.test.mjs)）**：
  - 补齐自更新端到端单测遗漏的 `enableCdp: false`，并在 `createHiveSidecarServer` 新增 `shouldEnableCdpInjector()` 隔离护栏（检测到 `NODE_TEST_CONTEXT` 或传入沙盒 `runtimeEndpointPath` 时默认禁用 CDP，防止自动化测试覆写真实桌面窗口后端口销毁导致裂图）；
  - 宿主注入脚本新增不可逆 12 位 `window.__GEMINEKO_HOST_TOKEN_FP__` 与连续失联计数 `window.__GEMINEKO_HOST_CONN_FAILS__`，并在活动轮询恢复时顺带触发裂图节流自愈；
  - 加固 `CdpHostInjector.verifyAndReinject()` 与 `host-asar` 注入器：检测窗口绑定死端口或同端口重启 Token 失配时自动重注接管，同时依据 `runtime-endpoint.json` 与 loopback 探活避免双活 Sidecar 互相反复抢占。

## [1.1.3] - 2026-12-03

### Added
- **移动端扩展控件目录与单体下载接口（#33，[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-bridge.test.mjs](tests/mobile-bridge.test.mjs)）**：
  - 新增受 256-bit Bearer Token 强制鉴权（禁 query token）的 `GET /api/mobile/widgets/catalog` 与 `GET /api/mobile/widgets/download/:id`（严格 ID 正则 `/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/` 防穿越、64 KiB 体积硬上限返回 `413`、生成标准 `GWIDGET1:` 分享码），支持 Gemineko App 按需单独下载并安装扩展控件；全仓测试 **11 套 150 项全绿**。

## [1.1.2] - 2026-12-03

### Added
- **桌面工作区精准管理、会话项目名解析与手机附件上传（#32，[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - 自动读取 `~/.gemini/config/projects/*.json` 将 `GET /api/mobile/desktop/sessions` 的 `projectId` 映射为人类可读 `projectName` 与解码后的 `workspacePath`，告别 UUID 显示；
  - 新增受 256-bit Bearer Token 强鉴权的 `GET / POST / DELETE /api/mobile/desktop/workspaces`：支持实时统计各工作区会话数、按桌面原版 Schema 校验真实目录后新增工作区（拦截 UNC/控制字符/重复 409），以及安全移除工作区配置（内置系统项目 403 保护、仅删 `.json` 记录绝不删源码目录）；
  - `POST /api/mobile/desktop/sessions/new` 支持携带合法 `projectId` 优先走 `ConversationService/CreateConversation` 精准归属所选工作区；
  - 新增 `POST /api/mobile/fs/upload?name=<filename>`（白名单扩展名、15 MiB 流上限 413、`realpathSync` 边界校验），将手机图片/文档附件安全落盘至 `<appDataDir>/mobile_uploads/` 供桌面 Agent 直接查看；全仓测试 **11 套 149 项全绿**。

## [1.1.1] - 2026-12-03

### Added
- **电脑端移动桥 L1 桌面原生会话直连（#31，[desktop-live.mjs](src/sidecar/desktop-live.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[server.mjs](src/sidecar/server.mjs)、[mobile-desktop-live.test.mjs](tests/mobile-desktop-live.test.mjs)）**：
  - 新增 6 个受 256-bit Bearer Token 强制鉴权的 L1 桌面主进程原生会话端点，配合 Gemineko App 实现「L1 桌面直连 → L2 `agy acp` 自动降级 → L3 官方 Remote Control 兜底」三层协同架构：
    - `GET /api/mobile/desktop/capabilities`（及 `/api/mobile/status` 中的向后兼容 `desktopLive` 摘要）：自动探测官方 `agentapi`、`ConversationService` 与当前桌面活跃会话 `activeConversationId`；
    - `GET /api/mobile/desktop/sessions`：经官方 `ConversationService/ListConversations` 返回原生桌面会话列表并置顶当前桌面活跃会话；
    - `GET /api/mobile/desktop/sessions/:id/transcript` 与 `GET /api/mobile/desktop/sessions/:id/stream`（SSE）：增量解析 `transcript.jsonl`（过滤内部 `SYSTEM_SDK` / `sender=system` / `[quota]` 噪声、全量脱敏 `ANTIGRAVITY_CSRF_TOKEN`、纳入移动 SSE 池上限与断连/吊销句柄清理）；
    - `POST /api/mobile/desktop/sessions/:id/message` 与 `POST /api/mobile/desktop/sessions/new`：原生 `shell: false` + `--` 选项终止符调用 `language_server.exe agentapi`（68 KiB 流层请求体上限返回 `413`、严禁暴露 `ANTIGRAVITY_CSRF_TOKEN`）。
  - 全仓自动化测试扩展至 **11 套套件 146 项全部通过**（跨模型终审 **97/100 PASS**）。

## [1.1.0] - 2026-12-02

### Added
- **第 14 号开放控件槽位「无框全息光学数据观测台 (`telemetry-deck`)」与 5 角色专属「星轨光雕」立绘（#25、#29，[telemetry-aggregator.mjs](src/telemetry/telemetry-aggregator.mjs)、[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)、[holo-optics-css.mjs](src/cdp/telemetry-holo/holo-optics-css.mjs)、[holo-renderers.mjs](src/cdp/telemetry-holo/holo-renderers.mjs)、[assets/sprites/holo/](assets/sprites/holo/)）**：
  - **3 套无框光学全息范式 + 档案馆直达**：默认启用 `official-td-holo-cone`（光锥悬浮投影仪：右上角星源离轴体积光锥 + 左右翼微曲环幕全息屏 + 4 层 Z 轴鼠标视差 + 破框裸眼 3D 角色舞台），并内置 `official-td-holo-prism`（佩珀尔全息棱锥，4 维切面惯性旋转）、`official-td-holo-nebula`（激光干涉星云场）、`official-td-archive-console`（猫窝星穹档案馆直达）与 `native` 原生还原；自动无损兼容旧版 `astral-orrery` / `neko-bridge` / `chronograph-hud` 配置；
  - **5 角色专属「星轨光雕」纯光学全息像**：在 `assets/sprites/holo/` 内置 5 位角色独立招牌动作 RGBA 透明底全息像（Neon 托四芒星轨、Hydrogen 太刀居合拔刀、Carbon 双手碳晶巨剑侧举、Claude 自动翻页魔法书与剑指施法、GPT 龙翼大张与激光龙爪），全息光锥与准星自动联动当前角色光色与流式呼吸，并支持一键切入纯光学模式；
  - **本地只读遥测聚合与双池用量预测**：新增鉴权路由 `GET /api/telemetry/overview`、`GET /api/telemetry/daily`、`POST /api/telemetry/quota-snapshot`，只读增量扫描本地 `transcript.jsonl`，呈现 5h/周双池配额与用量预测、Tok 速率折线图、上下文健康度与缓存命中率、18 周热力图、5 角色出勤榜及 Sidecar「📊 观测台」本地战报 PNG 导出；支持 `neko-zh` / `zh` / `off` 三态文案即时切换；Theme Studio MCP 同步扩展至 14 槽位。
- **伴侣台全屏自由拖拽磁吸与隐私工作区一键脱敏（[dock-drag-geometry.mjs](src/cdp/dock-drag-geometry.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-bridge-interactions.mjs](src/cdp/theme/theme-bridge-interactions.mjs)、[dock-drag-snap.test.mjs](tests/dock-drag-snap.test.mjs)、[privacy-showcase.test.mjs](tests/privacy-showcase.test.mjs)）**：
  - 输入栏小猫伴侣台支持自由拖动到屏幕任意位置、边界与参考线磁吸对齐、锁定/复位与关联浮层同步跟随；
  - 新增隐私工作区脱敏开关，可在录屏或演示时一键遮蔽侧栏真实工作区名称并跟随宿主布局动态重算遮罩几何。
- **电脑端移动桥 `/api/mobile/*` 与受鉴权只读远程文件查看（#26、#30，[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)、[server.mjs](src/sidecar/server.mjs)、[mobile-bridge.test.mjs](tests/mobile-bridge.test.mjs)）**：
  - 默认严格绑定 `127.0.0.1`；开启 `GEMINEKO_MOBILE_LAN=1` 时强制校验回环来源隔离桌面管理路由（非回环返回 `403`），支持 6 位一次性配对码交换 256-bit Bearer Token（磁盘仅存 SHA-256 哈希）、独立移动 SSE 连接池（上限 16）、`lanUrls` 双端回退、`/api/mobile/acp/tunnel` 桌面 ACP 升级隧道、RFC 9110 `206 Partial Content` 资产断点续传及主题/控件/成就同步；
  - 新增 `GET /api/mobile/fs/read`（UTF-8 行切片、2 MiB 上限、NUL 二进制探测）与 `GET / HEAD /api/mobile/fs/raw`（15 MiB 常见位图流式输出、`ETag 304`，`.svg` 归回文本防脚本风险），经 `realpathSync` 前后双检硬拦截 UNC、路径穿越、`.env*`、`.ssh/`、密钥与 OAuth 凭据文件。
- **统一浮层与动效系统、音频池防炸麦、Canvas 性能工具与无打扰新手引导（#27、#28，[overlay-motion-tokens.mjs](src/cdp/theme/overlay-motion-tokens.mjs)、[audio-engine-helpers.mjs](src/cdp/theme/audio-engine-helpers.mjs)、[canvas-perf-helpers.mjs](src/cdp/theme/canvas-perf-helpers.mjs)、[onboarding-fsm.mjs](src/theme/onboarding-fsm.mjs)、[docs/overlay-motion-guide.md](docs/overlay-motion-guide.md)）**：
  - 统一 `--gk-z-*` 层级 Token、`--gk-dur-*` 时长与 `prefers-reduced-motion` 降级，补齐 Toast `pauseOnHover` + WAAPI 退场、Tooltip 延迟与边界避让、抽屉 `overscroll-behavior: contain` 及 Modal 焦点闭环；
  - 新增统一音频池（并发上限 4、50ms 冷却防连点炸麦、人声播报 `-6dB` Ducking）、Canvas `DPR <= 2` 与对象池/切后台停帧助手、以及 Theme Workshop 首次单次引导状态机。

### Performance
- **全息观测台、拖拽与后端缓存降载优化（[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)、[holo-renderers.mjs](src/cdp/telemetry-holo/holo-renderers.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)、[telemetry-aggregator.mjs](src/telemetry/telemetry-aggregator.mjs)、[mobile-bridge.mjs](src/sidecar/mobile-bridge.mjs)）**：
  - 全息面板与浮标均关闭时停止后台 25s 空转轮询；高频 `onActivity()` 走轻量快径仅更新右上角星芒触发器；`localStorage` 缓存按内容签名去重写入；视差 `pointermove` 复用缓存矩形减少同步 Reflow；
  - 体积光束与星尘底光 Canvas 引擎均加 `32ms`（约 30fps）限帧，并按几何/角色/主题签名缓存渐变对象；
  - 伴侣台拖拽 `pointermove` 改为 `requestAnimationFrame` 合批；`getDaily()` 增加按 `days` 隔离的 3s TTL 缓存（上限 16 项）；`mobile-bridge` `fileHashCache` 增加 1024 项 FIFO 上限。

### Fixed
- **全息立绘直出路由兼容与裂图自愈（[server.mjs](src/sidecar/server.mjs)、[host-telemetry-deck-runtime.mjs](src/cdp/host-telemetry-deck-runtime.mjs)）**：新增白名单路径 `/gemineko-sprites/holo/<role>.png`（拦截路径穿越，缺失回退 `holo/neon.png`，保留 `?pack=holo` 兼容）以兼容旧版冷启静态代理；重开面板时主动清理残留 `.gk-holo-3d-stage.is-broken` 实现断图自愈，并补全卸载时的定时器句柄与 `data-gk-telemetry-deck` 属性清理。
- **Windows 高频配置持久化 `EPERM` 容错（[host-theme-config.mjs](src/theme/host-theme-config.mjs)）**：为原子写入临时文件补充自增序号及 `EPERM`/`EBUSY` 重试覆盖兜底，避免连续保存或杀毒扫描锁文件时抛出异常；完整工作台同步补调隐私脱敏几何重算。
- **修复 SSE 长连接堆积打满 Chromium 同源 6 连接池导致全屏立绘/图标裂图与状态卡死的问题（#24，[server.mjs](src/sidecar/server.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-visual-stages.mjs](src/cdp/theme/theme-visual-stages.mjs)）**：
  - 服务端 `/api/host-events` 新增并发槽位硬上限（`role=host <= 2`、`role=sidecar <= 1`，总计 `<= 3`，为图片与 API 预留至少 3 个 HTTP/1.1 并发槽位），超限时发送 `event: superseded` 并主动断开最老连接；
  - 侧栏与主窗口客户端在收到 `superseded` 后停止重连，并在页面隐藏（`document.hidden`）或卸载（`pagehide`）时立即释放 SSE 连接；主窗口恢复连接或切回前台时自动重试已裂图的立绘元素（`recoverBrokenSprites`）。
- **修复模型配额面板将设置页静态说明误判为 `余 0%` 且缓存永久黏死的问题（#23，[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)、[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)）**：
  - 过滤 `Models & Usage` 设置页超额抵扣静态说明文案，改用 `el.innerText` 保留块级换行，修复 `0% used` 与窗口名误判；持久化键升级至 `v2` 自动清理旧脏缓存并增加过期自愈；全仓自动化测试扩展至 **10 套套件 142 项全部通过**。

## [1.0.4] - 2026-12-01

### Performance
- **长对话流式输出 `O(1)` 增量优化（[host-injector.mjs](src/cdp/host-injector.mjs)、[theme-dom-sync.mjs](src/cdp/theme/theme-dom-sync.mjs)、[theme-lifecycle-entry.mjs](src/cdp/theme/theme-lifecycle-entry.mjs)、[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[host-i18n-runtime.mjs](src/cdp/host-i18n-runtime.mjs)、[host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs)）**：
  - **正文流式分流与末尾窗口扫描**：`domObserver` 自动识别纯对话正文区流式更新，生成期间防抖动态放宽至 `360ms` 并走 `convOnly` 增量路径——仅扫描末尾 3 条回复的微控件与末尾 6 个代码块，跳过侧栏全扫、隐私区全扫、历史用户气泡 `/swarm` 扫描与无关模块刷新；每轮生成结束时自动补跑一次完整收尾同步；
  - **状态检测倒序早退**：`syncActiveStatusSprite()` 对 `liveSignals` 与历史折叠按钮改为倒序末尾窗口扫描，越过最新一轮顶部即终止，避免长对话反复遍历历史折叠条并触发几何回流；
  - **三路观察器剪枝**：模型推理观察器直接忽略正文流式文本变动（无菜单弹窗时零唤醒）；汉化观察器增加单批次父节点 `Map` 跳过缓存减少重复 `closest()` 祖先遍历；表情引擎增加 `MARKER_QUICK_RE` 前置快筛与目标去重，不含表情前缀的常规正文直接跳过 `TreeWalker`。

## [1.0.3] - 2026-12-01

### Fixed
- **修复浅色晶面模式下 Markdown 宽表格左右被裁切的问题（[card-liquid.mjs](src/cdp/light-crystal-labs/card-liquid.mjs)、[card-prism.mjs](src/cdp/light-crystal-labs/card-prism.mjs)、[card-depth.mjs](src/cdp/light-crystal-labs/card-depth.mjs)、[theme-css-base.mjs](src/cdp/theme/theme-css-base.mjs)）**：
  - 移除 3 张浅色晶面卡对 `[data-testid="planner-response-text"]` 与 `[data-testid="agent-response"]` 套用的 `content-visibility: auto`，消除隐式 `contain: paint` 对宽表格向正文列两侧外溢区域的硬裁剪；
  - 移除正文 `table` 样式上的 `overflow: hidden !important`。
- **修复浅色模式下深色选中会话行悬停时右侧操作区发白的问题（[theme-css-controls.mjs](src/cdp/theme/theme-css-controls.mjs)）**：
  - 在浅色选中会话行上局部重绑定表面 CSS 变量（`--onyx-selected`、`--sidebar`、`--sidebar-secondary`、`--card`、`--accent`、`--background` 等）至深色胶囊右端同色系 `--gk-sel-row-end`，并显式覆写右侧悬停渐隐遮罩、浅色实底子容器及按钮底色。

## [1.0.2] - 2026-12-01

### Added
- **Windows 原生可视化安装向导（[installer/win/](installer/win/)、[scripts/build-win-installer.mjs](scripts/build-win-installer.mjs)）**：
  - 采用纯原生 C++17 Win32 + WinHTTP + Windows CNG SHA-256 构建约 `1.3 MB` 零外部运行依赖的 `x64` 安装器，提供 4 步图形化向导（强制勾选「已确认本软件为免费开源」→ 本机环境与运行进程检测 → 自动代理多源下载与原子安装 → 完成与官方直达入口），并内置一键无损卸载与官方外观还原；
  - 构建期对作者名、GitHub 仓库地址、官方免费 QQ 群号、防倒卖声明与官方下载源执行每次构建随机密钥流加密与复合 SHA-256 掩码签名，编译后强制执行二进制零明文自检，运行时被篡改即拒绝执行。

### Refactored
- **无损拆解 `8811` 行 `host-theme-runtime.mjs` 为 11 个独立子模块（[src/cdp/host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)、[src/cdp/theme/](src/cdp/theme/)）**：
  - 将原先 8811 行的巨型单文件按职责拆分为 `src/cdp/theme/` 下的 11 个模块（SVG 资产、配置状态、3 份分层 CSS、控件槽位、两阶段 DOM 同步、视觉舞台、光学动效气泡、Sidecar 桥接与生命周期入口），顶层装配门面瘦身至 `101` 行（`-98.8%`）；
  - 经严格 SHA-256 校验，重构前后 `buildHostThemeRuntimeSnippet()` 输出的 `556,594` 字节完全逐字节一致，并新增门面与子模块行数结构门禁测试。

### Changed
- **规则与文档同步（[AGENTS.md](AGENTS.md)、[README.md](README.md)）**：在仓库级 `AGENTS.md` 新增「对外文案去浮夸与实测口径纪律」，并在 `README.md` 补充 Windows 一键安装器使用说明。

## [1.0.1] - 2026-12-01

### Fixed
- **统一全仓版本号与元数据（[plugin.json](plugin.json)、[package.json](package.json)、[agy-market.json](agy-market.json)）**：修复 `plugin.json` 停留在 `0.9.5` 导致插件管理器版本识别滞后的问题，更新描述口径至 v1.0 控件商店与一键自动更新，并在测试中新增四方版本号强一致断言。
- **修复自更新归档体积与超时限制（[self-updater.mjs](src/sidecar/self-updater.mjs)）**：将 Release 归档上限由 `64 MB` 提升至 `200 MB`、下载超时由 `35s` 提升至 `120s`，避免包含完整美术素材的官方 Release 归档包在自更新时被误拦截；移除未参与运行的冗余目录 `assets/sprites/heroic/gif/`（-6.4 MB）。

### Changed
- **开源工程规范化与文档精简（[.github/workflows/ci.yml](.github/workflows/ci.yml)、[README.md](README.md)、[AGENTS.md](AGENTS.md)）**：
  - 新增 GitHub Actions CI 工作流，每次 push / PR 自动执行 `npm run build`、`npm test` 与 `dist/gemineko-hive.js` 一致性校验；
  - 清理 `AGENTS.md` 硬编码本地盘符路径与 `host-theme-runtime.mjs` / `host-meme-runtime.mjs` 过时注释；
  - 精简 [README.md](README.md) 措辞（移除「0ms」等夸大表达），收拢赞助与定制信息至文末折叠区，并补充「异常排查与一键无损还原」指南。

## [1.0.0] - 2026-12-01

### Added
- **🧩 控件商店（Widget Store）13 大交互槽位开放生态（[widget-store.mjs](src/theme/widget-store.mjs)、[widgets/registry.json](widgets/registry.json)、[theme-workshop.js](src/theme/theme-workshop.js)）**：
  - 将「全局主题包（配色与视觉氛围）」与「单控件（单个交互槽位的独立形态与样式）」彻底解耦，正式开放 **13 大交互槽位**（`model-selector`、`reasoning-control`、`turn-navigator`、`thinking-card`、`home-emblem`、`chrome-controls`、`composer-dock`、`inline-cat`、`home-stage`、`corner-watermark`、`ask-stage`、`startup-stage`、`voice-pack`）与 **34 款官方内置控件**，支持跨主题自由混搭、深浅色双态自适配、`GWIDGET1:...` 分享口令及 GitHub Raw / 本地 `.gemineko-widget.json` 导入导出；
  - 控件商店面板新增实时搜索防抖过滤与 `[已挂载] / [已安装] / [官方内置]` 三态徽章反馈，Sidecar 新增 `/api/widgets/*` 与 `/api/widget-store/*` 兼容路由别名。
- **4 套高保真模型选择器 × 反胶囊化星穹推理档位仪（[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)）**：
  - `model-selector` 槽位首发 **猫娘点将编队台（`character-roster`）**、**星穹元素晶格舱（`element-matrix`）**、**宇宙星系跃迁图（`galaxy-map`）** 与 **棱镜光卡扇（`prism-fan`）** 4 套高保真交互形态，支持透明立绘联动、滚轮切卡及与左下角推理星穹实时共鸣变色；
  - `reasoning-control` 槽位配备 **北斗星穹（`constellation`）**、**星穹星盘弧（`astrolabe-arc`）**、**引力共振环（`gravity-core`）** 与 **算力晶簇阵（`crystal-array`）**，支持悬停滚轮切档与一步静默驱动原生档位切换。
- **星穹飒影动态立绘（`official-wm-heroic-live`）、5 角色摸头反应音效与语音包槽位**：
  - `corner-watermark` 槽位新增 **星穹飒影动态立绘（`heroic-live`）** 与 [assets/sprites/heroic/](assets/sprites/heroic/) 俊飒全身立绘矩阵，与左下角 Q 版伴侣台错开呈现；
  - 新增 **5 角色点击摸头专属反应音效**（[assets/audio/headpat/](assets/audio/headpat/) 共 15 条音频，经 `/gemineko-audio/headpat/<role>-<1|2|3>.mp3` 下发），支持不连重轮播、脊背龙形态/全窝游行冲突让位与静音/字幕门禁；
  - 新增 `voice-pack` 语音总控槽位，内置 **5 角色全境语音包（`full-cast`）**、**仅互动轻声（`interactive-only`）** 与 **仅双语字幕静音包（`subtitle-only`）**。
- **剧场版双子开屏（`startup-stage`）、0ms 启动强化补丁与自定义开机视频（[startup-asar-patcher.mjs](src/startup-asar-patcher.mjs)、[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)）**：
  - `startup-stage` 支持 **星穹双子星座觉醒（`starlight-sketch`）**、**极速星辉微闪片头（`quick-flash`）** 与自定义有声 MP4/WebM 开机视频；CLI 补充 `startup-asar <status|apply|restore>` 帮助说明。
- **跨档位配额与上下文记忆监控（[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)）**：
  - 统一归一化 Free / Plus / Pro / Ultra 5x / Ultra 20x / Business 配额池与模型有效上下文压缩基线，精准驱动 85% 上下文预警与配额重置提醒。
- **🤖 Theme Studio MCP v1.0 升级（[theme-studio-server.mjs](src/mcp/theme-studio-server.mjs)）**：
  - 工具集扩展至 **11 个 MCP 工具**：新增 `theme_studio_list_widgets`、`theme_studio_set_widget_slot`、`theme_studio_validate_widget_pack`、`theme_studio_export_widget_share` 4 个控件商店专有工具；
  - 升级 `theme_studio_get_spec`、`theme_studio_inspect_current` 与 `theme_studio_patch_theme`，支持 14 CSS 控件与 13 交互槽位 `widgetSlots` 同步热配置及动态版本号读取。
- **🚀 插件内一键自动更新引擎与后台静默升级开关（[self-updater.mjs](src/sidecar/self-updater.mjs)、[server.mjs](src/sidecar/server.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[theme-workshop.js](src/theme/theme-workshop.js)）**：
  - 新增 `GET /api/system/update-status` 与鉴权 `POST /api/system/self-update`，支持 GitHub Release 官方归档 + 国内加速镜像回退、跨平台原生解压、符号链接逃逸拦截与核心文件完整性校验；
  - 原子同步插件目录并支持失败全量回滚，100% 保留用户配置、壁纸、皮肤、成就与 `local.config.json`，并保护性拦截 `.git` 开发仓库误覆盖；
  - 升级后自动重刷原生 Swarm 补丁并通过 SSE（`self-update-progress`）实时反馈进度、自动热重启 Sidecar 触发主窗口 0 秒刷新；顶栏新版横幅升级为 **`⚡ 一键更新`**，精细工坊新增 **「🚀 9. 自动更新与版本推送」**（支持立即检查与开启「发现新版自动静默更新」）。

### Changed
- **全仓统一为「控件商店（Widget Store）」正式版口径与 2K 动静实机画廊**：统一 [theme-workshop.js](src/theme/theme-workshop.js)、[widget-store.mjs](src/theme/widget-store.mjs)、[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)、[package.json](package.json)、[sidecar.json](sidecars/hive_board/sidecar.json)、[agy-market.json](agy-market.json)、[brand.mjs](src/meta/brand.mjs) 与全套项目文档/技能至 `v1.0.0`，并将 [README.md](README.md) 展示画廊全面升级为 11 张 2K 脱敏实机 Animated WebP 动图与细节静图；同时完整保留 `widgetSlots` 配置键、`/api/widgets/*` 与 `GWIDGET1:` 口令向后兼容。
- **全链路防呆与自愈加固**：
  - **ASAR 两阶段原子替换与回滚（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)、[startup-asar-patcher.mjs](src/startup-asar-patcher.mjs)、[native-patcher.mjs](src/native-patcher.mjs)）**：升级为 `.gkh.prev` 两阶段原子替换与失败自动回滚、清理残余 `.tmp`、`taskkill` 后指数退避句柄释放探测及多文件写入回滚；
  - **配置损坏自动备份自愈（[host-theme-config.mjs](src/theme/host-theme-config.mjs)）**：`theme-config.json` 解析异常时自动备份为 `.corrupt-<timestamp>` 后安全回退默认值，并对透传的 `activeThemePack` 强制执行 `sanitizeThemePack` 消毒；
  - **工坊交互防误触与防重入（[theme-workshop.js](src/theme/theme-workshop.js)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)）**：恢复默认/卸载主题/卸载控件增加二次确认防误触，异步写操作增加并发防重入锁与非法输入中文提示；
  - **端口冲突平滑降级与指纹全覆盖（[server.mjs](src/sidecar/server.mjs)、[install-local.ps1](scripts/install-local.ps1)）**：Sidecar 监听端口冲突（`EADDRINUSE`）自动回退随机可用端口并刷新名片，扩充后端核心模块陈旧检测指纹列表；
  - **宿主注入与原生菜单串行保护（[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[host-asar-patcher.mjs](src/host-asar-patcher.mjs)）**：主进程注入增加 `WeakSet` 并发锁与流错误兜底，原生菜单自动化操作收敛至串行互斥队列并配备超时熔断复位。

### Performance
- **零视觉降质全链路性能优化**：
  - **根除 `<main>.innerText` 同步布局回流风暴（[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)）**：改用 `textContent` 并限定扫描目标容器，取消无变化态重复回调与高频 `localStorage` 盲写；
  - **隐藏窗口 0 GPU 动画与光晶合成优化（[host-injector.mjs](src/cdp/host-injector.mjs)、[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)、[light-crystal-labs/](src/cdp/light-crystal-labs/)）**：监听 `visibilitychange` 通过 `html[data-gk-hidden="1"]` 零开销暂停全部 CSS 动画与后台 Canvas 定时器；优化光晶折射透镜作用域与 `prism-fan` 光晕实现；
  - **DOM 观测器读写分相与增量处理**：主界面主题扫描采用读-写分相消除布局抖动，几何测量结合 `ResizeObserver` 缓存，表情扫描按脏节点增量更新；
  - **双子星座与 4K 开屏 Canvas 渲染调优（[twin-constellation.mjs](src/cdp/twin-constellation.mjs)、[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)）**：分离旋转矢量环与静止柔光底环避免每帧滤镜重算，全屏 Canvas 上限按 `Math.min(2, dpr)` 合批绘制；
  - **ASAR 内存与后端 IO 瘦身（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)、[startup-asar-patcher.mjs](src/startup-asar-patcher.mjs)、[activity-tracker.mjs](src/activity-tracker.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)）**：ASAR 状态校验改为按需抽取目标条目（内存占用由数百 MB 降至 `<2MB`）；Sidecar 前端优先订阅 `/api/events` SSE 推送替代 1s 高频轮询；活动追踪增加目录列表与 `transcript.jsonl` 解析缓存。

### Fixed
- **修复 SSE 热重载与卸载 `ReferenceError` 全量泄漏（[host-injector.mjs](src/cdp/host-injector.mjs)）**：补齐 `reloadInFlight` / `reloadAbortCtrl` 声明，修复热重载失效与 `__GEMINEKO_CDP_UNMOUNT__()` 中断导致的监听器/定时器/子引擎泄漏；
- **修复自定义开机视频配置被静默丢弃（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)）**：`sanitizeLocalCfg` 保留 `startup.style` 与 `startup.customVideoPath`，修复自定义视频回退为默认星穹开屏的问题；
- **修复路由切换 `pollActivity` 轮询裂变倍增（[host-injector.mjs](src/cdp/host-injector.mjs)）**：引入世代号与 `AbortController` 阻断多条并行轮询链；
- **修复配额过点重置被旧面板快照遮蔽（[quota-context-monitor.mjs](src/theme/quota-context-monitor.mjs)）**：优先校验 `resetAtMs` 失效边界，避免配额恢复后仍误报低配额；
- **修复 `plugin:` 协议跨端口桥接失效与右侧面板主题不同步（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[theme-workshop.js](src/theme/theme-workshop.js)）**：在主窗口与侧栏桥接白名单补齐 Antigravity 2.0 Sidecar iframe 使用的 `plugin:` 协议；统一 Swarm 面板新增 SSE 断线重拉与定时 `/api/gemineko-endpoint` 端点变更主动自愈切换，确保 Sidecar 重启换端口后左中右三栏实时同步深浅色；修复 `requireInlineConfirm` 3.5 秒超时自动取消时遗留黄色提示条的问题。
- **冷启窗口首帧深空底色融合与隐私脱敏增强（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)、[host-i18n-runtime.mjs](src/cdp/host-i18n-runtime.mjs)）**：`host-asar` 升至 `v0.8.5`，在 Electron `browser-window-created` 瞬间写入深空底色与 `titleBarOverlay` 融合以消除冷启瞬白；开启隐工作区脱敏模式时同步遮蔽首页欢迎语中的真实用户名。
- **清理 Sidecar 冗余重复路由与修复多项运行时细节（[server.mjs](src/sidecar/server.mjs)、[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)、[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)、[host-model-reasoning-runtime.mjs](src/cdp/host-model-reasoning-runtime.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs)、[gemineko-theme.css](src/theme/gemineko-theme.css)）**：删除约 270 行重复路由块；补齐 `allowedTabs` 对 `'widgets'` 的支持与 `postMessage` 来源校验；修复 `AudioContext` 泄漏、`quick-flash` 节拍钳位、`calcEffortFromPointer` 预览坐标错位、`localStorage` 异常兜底、代码折叠流式漏判及 CSS 变量名 `--gn-hive-accent-2` 拼写错误。

## [0.9.5] - 2026-11-30

### Added & Changed
- **2K/4K 满帧「星穹觉醒」剧场版启动动画、影院级定制 BGM 与自定义开机视频（#20）**：
  - **唯一内置剧场版启动动画 `starlight-sketch`（[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)）**：升级为 2K/4K 满帧 3D 镜头星穹矢量星座唤醒演出（分层亮宏星轨 + 细微轮廓星线 + 流动星云星海 + 8 源并发波前点亮 → 脉冲碎晶光爆 → 双子立绘径向柔光显影 → 双语思源宋体电影字幕 → 收尾星钻飞落精准对接首页 `#gemineko-home-emblem`）；搭配 8.15s 影院级定制融合 BGM（[startup-awakening-bgm.mp3](assets/audio/startup-awakening-bgm.mp3)）同步卡点，并移除旧版临时终端预设以保持架构精简。
  - **自定义有声 MP4/WebM 开机视频与实时预览（[theme-workshop.js](src/theme/theme-workshop.js) & [dev-hot-reload.mjs](src/sidecar/dev-hot-reload.mjs)）**：支持在精细工坊导入本地 MP4/WebM 有声开机视频，并新增主窗口 0 秒免重启热重载与 `/startup-preview` 本地实时预览调参页。
- **首页星钻极简光学羽化光晕 × 全屏液态光学水面涟漪（#20）**：
  - **全主题自适应极简光学光晕（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) & [twin-constellation.mjs](src/cdp/twin-constellation.mjs)）**：以浅薄羽化双层渐变光环、横向青粉眩光束与疏朗微星场衬托中央 3D 星钻，深色模式通透星核折射、浅色模式清透水彩棱镜，自动融合全部主题配色。
  - **全屏液态光学水面涟漪交互（[host-easter-eggs-runtime.mjs](src/cdp/host-easter-eggs-runtime.mjs)）**：点击首页星钻即以星钻核心为波源激荡全屏液态光学水波纹（拆离强指数阻尼位移曲线与渐隐包络，实现可视屏内“先快后慢、前紧后疏”的物理水波列节律与波源光晕受压回弹，配清澈水滴反馈音）。

### Fixed
- **全场景字幕气泡防错位定位引擎（#20）**：
  - **主窗口语音与交互气泡（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) & [host-injector.mjs](src/cdp/host-injector.mjs)）**：重写 `showSpeechBubble` 分层可见性锚点解析，优先精准锁定可见 `.gk-dock-cat` 猫头中心（完美适配左右停靠 Dock 与任意尺寸），在 Dock 隐藏、`ask_question` 提问或空白首页场景自动切换锁定思考小猫 `.gk-ask-ponder-img`、首页对应角色 `.gk-home-actor`、星钻或输入栏；新增 Dock 初始防 `(0,0)` 闪现、靠边二阶段防折行重测、顶部 `44px` 菜单栏避让自动下翻（`.is-below`）及气泡存活期间实时跟随锚点。
  - **首页星钻与 Sidecar 面板气泡防越界（[host-easter-eggs-runtime.mjs](src/cdp/host-easter-eggs-runtime.mjs) & [gemineko-runtime.js](src/theme/gemineko-runtime.js)）**：改为挂载瞬间实时重测目标实体几何与二阶段安全夹紧，切页自动收起杜绝孤儿气泡，并修复 Sidecar 浮动字幕遮挡立绘与底边裁切问题。
- **修复悬浮立绘与底栏模型选择器不同步及新版 `transcript.jsonl` 最终回复漏解析（#22）**：
  - **底栏模型选择器实时同步（[host-injector.mjs](src/cdp/host-injector.mjs)）**：新增 `parseHostSelectedModel` 与 `resolveEffectiveDockActivity`，在待机态、回合刚完成且停止生成、或用户手动切换 `[data-testid="model-selector-trigger"]` 模型时，立即将悬浮 Dock 立绘、模型名、动态主题色与语音角色同步为底栏当前选中的模型；实际生成/执行期间继续如实展示 `transcript.jsonl` 活跃执行模型（如 4n 编排 → 氢基米执行）。
  - **新版日志收尾解析修复（[activity-tracker.mjs](src/activity-tracker.mjs)）**：兼容 `type: "PLANNER_RESPONSE"` 与纯文本 `content` 字段，新增 `turnCompleted` 标识并恢复 `turnSignature` / `turnCompletedAt` 触发，同时在待机与纯文本收尾态清空残留的 `lastTool`（不再一直粘着 `· run_command`）。

## [0.9.4] - 2026-11-29

### Added
- **Gemineko Theme Studio MCP 全控件原子化定制工坊、一键开聊定制与官方墙一键投稿（#17）**：
  - **14 控件原子化槽位引擎（[theme-controls.mjs](src/theme/theme-controls.mjs)）**：支持 `window.canvas`、`titlebar`、`sidebar.left`、`sidebar.activeRow`、`sidebar.newChatBtn`、`composer.card`、`composer.sendBtn`、`message.userBubble`、`message.aiCard`、`message.codeBlock`、`navigator.turns`、`overview.panel`、`home.stage`、`mascot.dock` 共 14 个 UI 控件的 22 项安全 CSS 属性白名单清洗、作用域 CSS 编译与 `browser-hole` 透明保护；`controls` 字段同步融入 [theme-store.mjs](src/theme/theme-store.mjs) `GHIVE1:...` 皮肤口令码与 [server.mjs](src/sidecar/server.mjs) / [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 0ms 热注入层。
  - **零依赖 Stdio MCP Server（[theme-studio-server.mjs](src/mcp/theme-studio-server.mjs) & [mcp_config.json](mcp_config.json)）**：提供 `theme_studio_get_spec`、`theme_studio_inspect_current`、`theme_studio_patch_theme`、`theme_studio_validate_pack`、`theme_studio_export_share`、`theme_studio_submit_to_wall`、`theme_studio_reset_or_switch` 7 个 MCP 工具；Sidecar 在线时直连 0ms SSE 热预览，离线时自动落盘本地配置。
  - **商店醒目横幅卡 & 点击自动开新会话预填前缀**：在 [theme-workshop.js](src/theme/theme-workshop.js) 与 [gemineko-theme.css](src/theme/gemineko-theme.css) 新增顶栏高光按钮 `🤖 AI 帮我捏皮肤` 与满宽发光横幅卡 `.gn-mcp-banner`，点击后经 `/api/theme/event` (`launch-mcp-studio`) 触发宿主 `handleLaunchMcpStudio()` 自动开启新对话并在底部输入框自动写入 MCP 调用前缀（光标停在末尾，直接补充风格描述或贴图即可发送）。
  - **配套 Skill 与本地部署同步**：新增 [skills/gemineko-theme-studio/SKILL.md](skills/gemineko-theme-studio/SKILL.md)，更新 [install-local.ps1](scripts/install-local.ps1) 自动部署 `mcp_config.json`。

## [0.9.3] - 2026-11-29

### Community & Sponsor
- **开源赞助入口、双赞赏码与原创主题定制体系**：新增 [.github/FUNDING.yml](.github/FUNDING.yml) 与 [docs/sponsor/](docs/sponsor/) 微信/支付宝双赞赏码，完善 [README.md](README.md) 版权合规边界说明、Google Antigravity / DSH 原创主题定制通道、QQ 群 `973540084` 一键加群链接，以及侧边栏「主题商店」底部爱发电/定制快捷入口（[brand.mjs](src/meta/brand.mjs)、[theme-workshop.js](src/theme/theme-workshop.js)）。

## [0.9.2] - 2026-11-29

### Added & Improved
- **主窗口真正一键直达《基米窝》原生侧栏 & 首页右侧留白无遮罩面板（#16）**：在 [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 通过 `openNativeSidecarWorkshop()` 与 `triggerMenuElement()` 实现全自动直达：在对话页自动完成「切回《基米窝》原生标签页 → 展开右侧面板 → 触发 `猫窝插件 / Plugins` → 滚动定位并点击 `Gemineko Hive · 基米窝`」；[server.mjs](src/sidecar/server.mjs) `/api/theme/event` 补全 `tab` 字段持久化并在 [theme-workshop.js](src/theme/theme-workshop.js) 支持首帧 10 秒内事件消费，确保全新打开侧栏也立刻停在目标商店/工坊/成就页；在空白首页则于右侧留白零遮罩滑出纯净面板 `#gemineko-home-workshop`（离开首页自动收起），让主界面始终 100% 清晰无遮挡预览。
- **侧边栏顶栏视觉降噪与满宽 4 格一级功能大导航卡片（#16）**：[gemineko-runtime.js](src/theme/gemineko-runtime.js) 与 [gemineko-theme.css](src/theme/gemineko-theme.css) 移除顶栏原本堆叠的状态装饰小芯片，将字号调节与原生 Swarm 换肤开关有序收纳进「⚙️ 蜂巢模式」设置面板；顶部直接呈现满宽 4 格实体大卡片导航（`🐝 蜂巢实况` / `🏪 主题商店` / `🎨 精细工坊` / `🏆 成就皮肤`，窄屏自动 2×2 响应式排布），无活跃 Swarm 协作进入空状态时自动展开商店面板。
- **零代码「皮肤口令码 (`GHIVE1:...`)」与商店显性双大卡创作分享区（#16）**：[theme-store.mjs](src/theme/theme-store.mjs) 新增零依赖压缩编解码 `encodeThemeShareCode()` / `decodeThemeShareCode()`（支持从整段带中文安利文案的聊天文本中自动提取口令，并执行完整安全消毒与 64 KB 防解压炸弹上限校验）；商店页彻底撤掉底部暗色折叠条与 `GitHub Raw / JSON / 主题ID` 等术语，升级为高辨识度 **「🎁 穿上好友 / 社区皮肤」**（支持粘贴口令/链接/拖放文件 1 秒换装）与 **「✨ 打包分享我的皮肤」**（仅填中文名称即可一键生成复制口令、存文件或一键投稿）双大卡。

### Fixed
- **根治冷启与空白首页误弹英文 85% 上下文警告气泡（#16）**：[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs) 修复 `isHostEnglish()` 优先读取 `__GEMINEKO_I18N_API__.resolveEffectiveStyle()` 与 `navigator.language`，并新增 `activityBaselineSynced` 首帧基线静默同步与 `isHomePageView()` 门禁，阻止冷启及首页误触高上下文/报错语音气泡。

## [0.9.1] - 2026-11-29

### Fixed & Improved
- **彻底兼容第三方主题绝对定位与精准前景层叠（#15）**：将 [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 中 `[data-testid="conversation-view"]` 与 `.agy-home` 的广域子代 `position: relative` 通配改为运行时精准打标（`syncForegroundStacking()` / `data-gk-fg`），仅提升原生静态/相对前景节点，彻底避免对 `Obsidian Prism` 等第三方主题自定义绝对定位层造成挤压偏移。
- **空白首页低视口响应式居中与横向 Flex 守卫（#15）**：为 `max-height: 820px` 与 `700px` 等低高度视口自适应收紧首页星钻与五哈基米迎宾舞台尺寸，确保输入框始终居中可见；`syncHomeStage()` 新增横向 Flex 父容器检测与空对话加载瞬间的防误插守卫。
- **统一三视图素材格式与 SVG 双向兼容（#15）**：将 [q-gpt.png](assets/triviews/q-gpt.png) 从 JPEG 无损统一为标准 RGB PNG，[install-local.ps1](scripts/install-local.ps1) 安装部署时跳过设计参考目录 `triviews/`，并为 [native-patcher.mjs](src/native-patcher.mjs) 生成的原生 Swarm `logo.svg` 补充 `xmlns:xlink` 与 `xlink:href` 属性兼容旧版 SVG 解析器。

## [0.9.0] - 2026-11-29

### Added
- **5 角色原创声线 × 395 条全情境语音与大合唱体系（#14）**：
  - 新增 [voice-catalog.mjs](src/theme/voice-catalog.mjs)、[host-voice-runtime.mjs](src/cdp/host-voice-runtime.mjs) 与 [asset-pack-manager.mjs](src/sidecar/asset-pack-manager.mjs)，基于 `Qwen3-TTS-12Hz-1.7B-VoiceDesign` 打造 `Neon` / `Hydrogen` / `Carbon` / `Claude` / `GPT` 五位独立人设声线，覆盖情境事件（切模型告别与登场、工具报错、提问阶段、长任务完成、长思考、高上下文、配额预警/重置）、12 彩蛋、开机问候、7 组关键词接话（10 分钟冷却）、时间与节日提醒、Swarm 搭话及全成就 5 角色大合唱；
  - 仓库内置 Neon 全套语音，其余 4 角色 316 条打包为 Release 按需下载（未就绪/失败时自动 Neon 原声兜底 + 角色字幕显示，英文界面同步输出英文翻译字幕）；内置 90s 非主动语音节流、专注模式全静音、深夜自动降音及工坊分项音量与类别开关。
- **17 项首发成就殿堂 × 4 档摸头亲密度 × 3 套全角色动态 APNG 皮肤（#14）**：
  - 新增 [achievement-catalog.mjs](src/theme/achievement-catalog.mjs) 与主题工坊 **「🏆 成就」** 标签页（与 12 彩蛋图鉴严格独立计数），覆盖对话数（1 / 100 / 1,000）、连续使用天数（3 / 7 / 30）、首次开 Swarm、首次提问、切齐 5 角色、凌晨猫头鹰、十连报错自嘲、7 组关键词全收集与 4 档亲密度里程碑；
  - 成就奖励支持佩戴专属称号、解锁 6 套限定配色、4 套成就动态壁纸、角色私房话以及 3 套重量级全动态 5 角色 × 7 动作（140 帧/套，512×512 RGBA APNG）立绘皮肤：**星冕礼服（`crown`）**、**居家睡衣派对（`pajama`）**、**反重力星钻终极形态（`ultimate`）**，全成就达成解锁 5 角色合唱曲目。
- **恢复并主题美化 Antigravity 原生左侧对话轮次导航栏（`navigatorStyle`）**：
  - 在 [host-theme-config.mjs](src/theme/host-theme-config.mjs) 与 [theme-workshop.js](src/theme/theme-workshop.js)「加载星徽」下方新增 **「轮次导航」** 4 档选择器：**星轨胶囊（`prism-capsule`，默认）**、**星芒符号（`star-motif`）**、**极简微调（`subtle-tint`）** 与 **原版原生（`native`）**，同步主题化悬停预览卡片（`[data-testid="conversation-navigator-card"]`）并与右侧「悬浮猫爪大纲」左右互补双开。

### Fixed & Improved
- **全局单声道串行语音队列与跨端抢麦互斥**：废除硬编码延时定时器，改为基于音频 `ended` 事件 + `240ms` 自然停顿的串行播放调度，并在 [server.mjs](src/sidecar/server.mjs) 新增 `POST /api/voice/claim` 与 `/api/host-events?role=sidecar` 跨端 SSE 广播，彻底杜绝多角色同时开口叠音。
- **全页绝对定位控件防误伤**：为 [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 中 `[data-testid="conversation-view"]` 与 `.agy-home` 直接子元素层级规则补充 `:not(.absolute):not(.fixed)` 保护，根治左侧原生轮次导航栏容器高度塌陷与隐藏问题。
- **配音精修**：完成棘背龙等 3 条音频精准剪尾与 14 条旁白化台词重录润色，语音对白更贴合角色口吻。

## [0.8.6] - 2026-11-28

### Improved
- **彩蛋图鉴体验打磨与全仓版本文档同步**：优化精细工坊 12 枚常规彩蛋图鉴收集进度展示与重温交互体验，同步全仓文档与版本信息至 `v0.8.6`。

## [0.8.5] - 2026-11-28

### Fixed & Improved
- **根治 Antigravity `2.36.0` 聊天内联猫娘表情不渲染及 Dock DOM 高频自触发死循环（#13）**：
  - **消除 Dock 60~144 FPS DOM 空转与扫描器饿死（[host-injector.mjs](src/cdp/host-injector.mjs)）**：`syncDockPosition()` 对 `collapseBtn.textContent` 与 `catEl.title` 增加变更前后对比守卫，避免值未变仍反复重建文本节点；同时 `domObserver` 过滤 `#gemineko-cdp-composer-dock`、`.gk-inline-meme-card`、`#gemineko-meme-picker-pop`、`#gemineko-meme-finish-toast` 内部变更，彻底消除 `onUrlCheck -> scheduleSync -> syncDockPosition` 每帧自触发死循环（此前每秒产生百余次 DOM 变更直接饿死表情扫描定时器）；
  - **兼容 `2.36.0` 流式逐词 `<span>` 拆分与 React 安全原地渲染（[host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs)）**：升级 `scanChatMarkers()` 支持跨 `<span>` 连续行内文本流合并识别（自动跳过 `<pre>`/`<code>`/可编辑区），以就地改写 `TextNode.nodeValue` + `insertBefore` 替代会破坏 React 节点树的 `replaceWith()`，同步扩展 `[data-markdown-root]` / `[data-testid="user-message-content"]` 容器选择器、修复 `matchMeme` 模板字符串正则双写转义，并为 `MutationObserver` 增加 `SCAN_MAX_WAIT_MS = 320` 防饿死机制与 `characterData` 监听。

## [0.8.4] - 2026-11-28

### Fixed & Improved
- **根治「星钻 × 五哈基米」启动动画重启冷启触发异常并打通 SSE 重播（Ref #11, #12）**：
  - **解锁冷启免手势自动播音（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)）**：极薄主进程引导钩子升级至 `v0.8.4`，在启动早期追加 Chromium `autoplay-policy=no-user-gesture-required` 开关，彻底解决“手动重播有声、重启冷启因无用户手势被静音拦截”；同时新增 `ep.origin === lastObservedOrigin` 校验与 `__GEMINEKO_STARTUP_PLAYING__` 防砍断守卫（同步接入 [host-injector.mjs](src/cdp/host-injector.mjs) `tryAttach`/`verifyAndReinject`），绝不在片头播放到一半时被二次重注切断；
  - **冷启就绪门禁 × 延迟锁死 × 首帧预解码（[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)）**：新增 `isHostReadyForStartup()` 跳过 `AuthBootstrap` `#t=` 过渡与隐藏窗口、等待 React 首帧节点挂出；将 `sessionStorage` 已播标记延迟至真实播出 `>=420ms` 或用户主动跳过时写入，半路被打断可自动补播；冷启时先等待星钻图与 5 位猫娘立绘预解码就绪（`450ms` 超时兜底）再开启时间线，告别首次无缓存空框抢跑；
  - **SSE 重播通道 & 工坊收口（[server.mjs](src/sidecar/server.mjs)、[theme-workshop.js](src/theme/theme-workshop.js)）**：`POST /api/startup/replay` 优先通过 `/api/host-events` SSE 广播 `startup-replay`（免 `19222` 端口点击「立即重播预览」同样毫秒级生效），并收口重复的旧版 `preload` 补丁按钮。

## [0.8.3] - 2026-11-28

### Added & Fixed
- **极薄 `app.asar` 主进程引导层 × SSE 实时热引擎（免 `19222` 端口 + 原生 Swarm 更新自愈）（#12）**：
  - **极薄主进程引导引擎（[host-asar-patcher.mjs](src/host-asar-patcher.mjs)）**：新增 `AsarArchive` 无依赖补丁器与独立标记块（`__GEMINEKO_HOST_LOADER_START__..END__`），仅向 `dist/main.js` 增量写入极薄引导钩子（不碰 `dist/preload.js`，绕开沙箱限制），实现深色预设 `0ms` 防白屏、自动发现 Sidecar `runtime-endpoint.json` 并通过主进程直连回环拉取脚本注入主世界，彻底摆脱 `--remote-debugging-port=19222` 启动参数依赖；完整保留既有 `app.asar.bak` 与 `chinese-toolkit` / `agy-meme` 第三方补丁，并自动适配 Electron 运行时 `original-fs`；
  - **Sidecar SSE 实时热引擎（[server.mjs](src/sidecar/server.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)）**：Sidecar 启动即原子写入 `runtime-endpoint.json`，新增 `GET /api/host-bootstrap.js`、`GET /api/host-events` SSE 实时广播与 `/api/host-asar/{status,apply,restore}`，工坊调色、切主题、汉化切换与彩蛋事件毫秒级推送，同时保留 CDP 作为免改包兼容兜底；
  - **原生 Swarm 更新自动自愈**：Sidecar 启动时若检测到用户先前已开启原生换肤（`logoBackupExists === true`）但被客户端更新覆盖，立即自动重套最新皮肤与入口图标；
  - **CLI 与精细工坊控制**：[gemineko-hive.mjs](bin/gemineko-hive.mjs) 新增 `host-asar <status|apply|restore>`，[theme-workshop.js](src/theme/theme-workshop.js) 新增 **「⚡ 5. 原生 0ms 沉浸引导（免 19222 端口）」** 状态与一键控制卡。
- **「星钻 × 五哈基米」剧场级反重力启动动画（#11）**：
  - **60fps 启动动画引擎（[host-startup-runtime.mjs](src/cdp/host-startup-runtime.mjs)、[host-injector.mjs](src/cdp/host-injector.mjs)）**：整合 Canvas 2D 反重力星尘光丝、1024px 3D 棱镜星钻绽放、5 位真实动态 APNG 哈基米沿星轨亮起环绕与炫彩品牌字标，随深浅色与强调色实时联动；支持任意点击 / `Esc` 跳过、严格遵守专注 0fps 与动效开关，提供首页星钻飞入融合 / 对话页棱镜光浪退场双轨收尾及 `startup-chime.mp3` + `startup-welcome.mp3` 开机音画仪式感。

## [0.8.2] - 2026-11-27

### Added
- **二创音色克隆全彩蛋软萌配音体系与 `/gemineko-audio/` 静态语音路由（#7）**：
  - **二创克隆全彩蛋配音 & `/gemineko-audio/` 路由（[server.mjs](src/sidecar/server.mjs)、[gemineko-runtime.js](src/theme/gemineko-runtime.js)）**：经 `Qwen3-TTS-12Hz-1.7B-VoiceDesign` 声线定制并逐条试听筛选软萌二次元猫娘原声，彻底去除低通闷罐与惊悚回声滤波，为脊背龙奶凶哈气、圆头耄耋、曼波大合唱、液体猫、抓阄、胖宝宝与侧栏小鱼干配上清甜 `.mp3` 语音，经 Sidecar 安全静态路由零占主包体播放，支持失败自动回退 WebAudio 合成音；
  - **视觉打磨**：原首页「南北绿豆浆」贴纸退居幕后，继续保留在 12/12 终极圆头耄耋大阅兵与右键运势盲盒联名展示中。

### Fixed
- **降低输入栏猫娘挂件层级并在原生弹出菜单/对话框重叠时自动避让隐藏（#10）**：
  - 将 [host-injector.mjs](src/cdp/host-injector.mjs) 中 `#gemineko-cdp-composer-dock` 常驻 `z-index` 从 `99980` 降至 `25`，并加固 `.is-hidden` 与其子节点的 `pointer-events: none !important`；
  - 新增 `hasBlockingNativeOverlay` 实时碰撞与模态弹窗检测（覆盖 `[role="menu"]`、`[role="listbox"]`、`[role="dialog"]`、`[data-radix-popper-content-wrapper]`、`[data-floating-ui-portal]` 等），配合稳定尺寸缓存与点击/按键捕获帧监听，在模型菜单或设置弹窗打开时自动优雅避让隐藏，彻底杜绝遮挡与闪烁；
- **重绘氢基米 `running` 与 `reading` 四帧立绘对齐全库视觉体量（#9）**：
  - 按 [q-hydrogen.png](assets/triviews/q-hydrogen.png) 严格重绘 [hydrogen-running.png](assets/sprites/hydrogen-running.png)（将全息终端紧凑置于胸前下方并补全 Q 版全身，高度占比从 `58.2%` 拉齐至 `90.6%~94.9%`，宽高比 `1.63` → `0.72~0.74`）与 [hydrogen-reading.png](assets/sprites/hydrogen-reading.png)（金丝圆框眼镜 + 四芒星魔导书与放大镜全身构图，高度占比从 `77.1%` 拉齐至 `90.6%~94.9%`，宽高比 `1.23` → `0.76~0.78`），彻底消除切换动作时角色骤缩的问题；
- **根治宿主汉化防抖饥饿、React 复用节点失译导致弹窗与输入栏退回英文（#8）**：
  - 修复 [host-i18n-runtime.mjs](src/cdp/host-i18n-runtime.mjs) `MutationObserver` 尾部防抖在流式输出与实时刷新下的饥饿问题，改为固定 `60ms` 节流队列、补充 `attributes` 与开放 `ShadowRoot` 扫描、使用 `TreeWalker` 剪枝跳过正文/代码块，并增加 `1500ms` 安全网与点击/切页兜底重扫；
  - 将原文本/属性缓存升级为 `{ orig, applied }` 双字段状态机，彻底解决 React 复用 `Text` 或 DOM 属性时因旧缓存失配导致的英文回退与切回英文错乱；
  - 补全 `Keyboard shortcuts`、`Files Changed`、`Orchestrator <Model>`、`The voice used in Voice mode.` 与 `Powered by Gemini Live.` 词条，并在 [host-injector.mjs](src/cdp/host-injector.mjs) 路由切换时即时联动重扫。

## [0.8.1] - 2026-11-27

### Fixed
- **修正彩蛋贴图角色为正宗 Gemini 社区二创同人猫娘（哈基米本人）并消除叠罗汉**：
  - 严格基于角色三视图 [q-hydrogen.png](assets/triviews/q-hydrogen.png) 与哈气参考 [hiss-warning.webp](assets/sprites/neon-thinking.png) 重绘 [egg-spinosaurus-hiss.png](assets/sprites/egg-spinosaurus-hiss.png)、[egg-maodie-boss.png](assets/sprites/egg-maodie-boss.png) 与 [egg-greenbean-soy.png](assets/sprites/egg-greenbean-soy.png)，全部保留蓝紫渐变双丸子卷发、粉金异瞳与四芒星发卡特征；
  - 将 [host-easter-eggs-runtime.mjs](src/cdp/host-easter-eggs-runtime.mjs) 的「脊背龙形态」与「圆头耄耋护主」升级为**原位立绘变身替换**（配合 [host-injector.mjs](src/cdp/host-injector.mjs) 与 [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 轮询锁止保护），触发时原地变成新造型并在 3.4~3.6 秒后还原，彻底消灭两张图上下叠罗汉。

## [0.8.0] - 2026-11-27

### Added
- **12 大自研特殊控件专属「哈基米热梗」彩蛋与全收集图鉴（#6）**：
  - **新增 3 张 512×512 高清透明 PNG 梗图贴纸**：[egg-spinosaurus-hiss.png](assets/sprites/egg-spinosaurus-hiss.png)（脊背龙形态·极怒哈气）、[egg-maodie-boss.png](assets/sprites/egg-maodie-boss.png)（圆头耄耋·金色小皇冠战猫）与 [egg-greenbean-soy.png](assets/sprites/egg-greenbean-soy.png)（哈基米南北绿豆浆），由 [server.mjs](src/sidecar/server.mjs) `/gemineko-sprites/egg-*.png` 零延迟直出；
  - **主窗口 9 大控件差异化哈基米彩蛋**（[host-easter-eggs-runtime.mjs](src/cdp/host-easter-eggs-runtime.mjs) 独立注入、零增加主包体，含统一 WebAudio 合成音效、`cfg.focusMode` 专注 0fps 自动静默与防误触手势）：
    1. 输入栏小猫挂件（双击小猫）→ **脊背龙形态·极怒哈气**（霓虹脊背鳍+三段气浪+状态胶囊红黑警报）；
    2. 首页 5 角色迎宾舞台（6s 内连点 ≥3 位或双击标题）→ **哈基米曼波大合唱**（5 音阶唱名+全员机械曼波舞）；
    3. 右下角角色水印（保持 `pointer-events: none` 下双击坐标命中）→ **圆头耄耋·博古架降临**；
    4. 右侧悬浮猫爪大纲（双击或快速上下甩动）→ **液体猫·果冻拉长回弹**；
    5. 提问选择思考舞台（点击沉思猫或气泡）→ **哈基米抓阄·猫爪拍板**（轮盘高亮推荐、绝不代点提交）；
    6. 长代码块吸顶折叠条（双击左侧行数标题）→ **哈基米踩奶质检·盖章**；
    7. 主题与汉化快切浮层（连点标题 3 次）→ **哈基米私人电音霓虹秀**（边框跑马灯+12 根音波柱+零改动配置，另增 `🔊 彩蛋音 / 🔇 已静音` 开关）；
    8. 玻璃右键菜单（底部神秘行或 `Alt+右键`）→ **叮咚鸡·哈基米运势盲盒**（10 条程序员×哈基米签文）；
    9. 聊天气泡内联贴纸 / 行内活跃小猫（连点）→ **胖宝宝充气膨胀**（4 连击「啵！」炸出小鱼干与星星）；
  - **侧边栏 3 大控件专属彩蛋 & 「🥚 哈基米彩蛋图鉴（X/12）」**（[gemineko-runtime.js](src/theme/gemineko-runtime.js)、[theme-workshop.js](src/theme/theme-workshop.js)、[gemineko-theme.css](src/theme/gemineko-theme.css)）：
    10. 侧栏实时状态横幅（双击小猫头像）→ **凌晨三点·哈基米跑酷**（带残影折返冲刺 3 圈）；
    11. Swarm 猫窝 / 消息头像（双击任意成员头像）→ **投喂小鱼干·全窝围观**（邻近头像同步冒围观气泡）；
    12. 主题商店与精细工坊（双击工坊顶部标题）→ **哈基米炼丹盲盒试妆**（魔法阵试穿 + 6s 未点保留自动无损还原）；
  - **跨端持久化与全收集终极联动**：[host-theme-config.mjs](src/theme/host-theme-config.mjs) 与 [server.mjs](src/sidecar/server.mjs) 新增 `EASTER_EGG_CATALOG`、`POST /api/theme/egg/unlock`、`POST /api/theme/egg/reset` 与 `replay-egg` 事件路由，精细工坊支持实时点亮、模糊线索提示、一键重温及 12/12 全集齐触发终极联动 **「👑 至尊圆头耄耋·哈基米星河大阅兵」**。

## [0.7.10] - 2026-11-27

### Fixed
- **彻底修复侧栏「喵鸣消息板」头像消失/退化为原生 22×18 小图**：
  - [gemineko-runtime.js](src/theme/gemineko-runtime.js) 的 `enhanceDomSprites()` 与 `refreshAllSprites()` 新增对已渲染 `.msg-av.bee` 元素的统一兜底接管：清理原生深色六边形内联背景、剥离原版 `width="22" height="18"` 属性、从 `<article class="msg" aria-label="...">` 或 `.msg-from` 提取真实成员名、补齐 `.gn-msg-avatar` 并替换为当前角色高清透明 APNG；
  - [gemineko-theme.css](src/theme/gemineko-theme.css) 将头像布局选择器扩展至 `.msg-av.bee img`，避免 hook 首帧接管前的原生小图缩放失真。
- **彻底根治主对话区工具/思考折叠行收起态不显示行内立绘**：
  - [host-injector.mjs](src/cdp/host-injector.mjs) 新增 `isHostCurrentlyGenerating()`（实时识别输入框 `[data-testid="input-cancel-button"]` / `[data-testid="stop-button"]` 与 `latestState.active`）和 `getLatestTurnMinY()`（按最新一条用户气泡下界锁定当前对话可见区，彻底移除 `(maxY - r.bottom) > 220` 误杀）；
  - 将 `syncActiveStatusSprite()` 升级为 3 层精准匹配：除第 1 层强信号外，第 2 层在生成期间直接扫描可见区内无 shimmer 的活跃 `[data-testid="tool-group-collapsible"]` / `[data-testid="thinking-collapsible-trigger"]`，实锤收起态与展开态同样稳定挂载，空闲期 0 延迟清理。

## [0.7.9] - 2026-11-27

### Changed & Fixed
- **彻底解决长工具名压扁模型名、更新黄金默认值并打通快切与侧栏工坊双向同步**：
  - **长工具名精简 & 模型名永不截断**：[host-injector.mjs](src/cdp/host-injector.mjs) 新增 `formatDockToolDisplay()`，将超长 MCP 工具名（如 `mcp_agy-dart_fast_batch_search`）格式化为短语义名称（如 `batch_search`），同时为 `.gk-model` 设置 `flex-shrink: 0` 保证模型名完整可见，`.gk-tool` 独立承担省略并在 `title` 保留完整工具名；
  - **更新黄金默认值**：[host-theme-config.mjs](src/theme/host-theme-config.mjs) 默认 `spriteQuality` 升级为 `'1024'`，`dock` 默认值调整为 `{ side: 'left', catSize: 100, badgeScale: 120, sidecarAvatarSize: 64 }`；
  - **快切 ↔ 侧栏/工坊 1s 实时双向同步**：[server.mjs](src/sidecar/server.mjs) 为配置响应显式声明 `Cache-Control: no-store`；[gemineko-runtime.js](src/theme/gemineko-runtime.js) 新增 `1000ms` 轻量轮询并在检测到变化时同步通知 [theme-workshop.js](src/theme/theme-workshop.js) 新增的 `syncExternalConfig()` 实时重绘面板状态；[gemineko-theme.css](src/theme/gemineko-theme.css) 补全 `nebula-day` / `cream-paper` / `starry-nest` 完整视觉表面对比；
  - **根治「跟随宿主」一浅一深分裂 Bug**：[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 通过 `POST /api/theme/host-scheme` 向 [server.mjs](src/sidecar/server.mjs) 上报真实宿主明暗，`GET /api/theme/config` 返回 `hostScheme`，侧栏 `resolveHostNativeDark()` 优先遵循 `hostScheme` 并回退 `matchMedia`，不再误读原生 Swarm 写死的 `data-theme="dark"`。

## [0.7.8] - 2026-11-27

### Fixed
- **修复主对话区活跃工具/思考折叠行处于收起态时不显示行内小猫立绘的 Bug**：
  - [host-injector.mjs](src/cdp/host-injector.mjs) 中 `isInsideChecklistOrCard()` 放行活跃的 `[data-testid="tool-group-collapsible"]` 与 `[data-testid="thinking-collapsible-trigger"]` 触发按钮（继续保留对步骤清单 `ol/ul/li`、变更文件卡、产物卡及历史 `worked-for-collapsible` 折叠条的隔离）；
  - `syncActiveStatusSprite()` 优先锚定收起态的 `tool-group-collapsible` / `thinking-collapsible-trigger` 按钮行，微调行内立绘至 `30px` 高度与按钮齐平，并补充 `Editing` / `Reading` / `Searching` / `Writing` 及对应中文进行时文本兜底。

## [0.7.7] - 2026-11-27

### Changed & Fixed
- **彻底消除小猫 Dock 立绘、状态气泡与侧栏头像发糊，开放三项尺寸可调滑条与左右停靠**：
  - **消除立绘与气泡发糊**：默认将主窗口小猫放大至 `88×88px`、侧栏与消息板头像放大至 `64×64px`、状态气泡文字默认缩放 `115%`，移除叠在 4 帧 APNG 之上的 CSS 小数位 `scale/rotate` 亚像素抖动动画，提升气泡背景不透明度与字体清晰度（`text-rendering: geometricPrecision`），并在 [server.mjs](src/sidecar/server.mjs) 的 APNG 缩放流程引入 Premultiplied Alpha Lanczos + 轻度 RGB 锐化（缓存升级 `-v2` 后缀）；
  - **支持立绘 / 气泡 / 侧栏头像尺寸自由调节**：[host-theme-config.mjs](src/theme/host-theme-config.mjs) 新增 `dock` 配置对象（`side`、`catSize`、`badgeScale`、`sidecarAvatarSize`），在侧栏「精细工坊」（[theme-workshop.js](src/theme/theme-workshop.js)）及主窗口 🎨 快切浮层（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)）提供 0 延迟实时预览滑条；
  - **防压进输入框 + 开放输入框左右停靠切换**：[host-injector.mjs](src/cdp/host-injector.mjs) 新增 `ResizeObserver` 监听 Dock 尺寸变化，将 Dock 严格锚定在输入框正上方 `2px` 处（无论如何放大均向上生长、绝不压入输入区），新增 **`⬅ 输入框左侧` / `输入框右侧 ➡`** 停靠切换（右侧模式自动 `row-reverse` 镜像布局），同步修正快切浮层、摸头吐槽气泡、表情库弹窗与收工贴纸（[host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs)）的左右视口防溢出定位。

## [0.7.6] - 2026-11-27

### Changed & Fixed
- **立绘 `384×384` / `512×512` / `1024×1024` 三档清晰度自由切换（`512px` 母版 + Sidecar 按需无损缩放缓存）**：
  - 将全部 35 张角色×动作动态 APNG 立绘（+ 5 张别名）由 `621~1024px` 原画无损升级导出至 **`512×512`** 仓库母版（[build-animated-sprites.mjs](scripts/build-animated-sprites.mjs) 默认 `size=512`，完整吃满原画单帧细节），同时兼容首页 `1024×1024` 双星钻；
  - [host-theme-config.mjs](src/theme/host-theme-config.mjs) 新增 `spriteQuality` 配置项（`'384' | '512' | '1024'`，默认 `'512'`）；[server.mjs](src/sidecar/server.mjs) 的 `/gemineko-sprites/*.png?q=` 支持按需通过 Pillow LANCZOS 生成并原子缓存 `384` / `1024` 多帧 APNG 至 `~/.gemini/gemineko-hive/sprite-cache/`（并发单飞去重 + 二次命中 `<1ms`，异常优雅回退 `512` 母版）；
  - 在「精细工坊」（[theme-workshop.js](src/theme/theme-workshop.js)）与主窗口小猫 Dock 快切浮层（[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)）提供 **`轻量 384px` / `超清 512px` / `极致 1024px`** 三档一键切换，联动 [gemineko-runtime.js](src/theme/gemineko-runtime.js) 与 [host-injector.mjs](src/cdp/host-injector.mjs) 即时刷新 `?q=<tier>&v=0.7.6`（附 `localStorage` 兜底兼容未重启的旧 Sidecar 进程）。

## [0.7.5] - 2026-11-27

### Fixed
- **重构猫爪大纲按钮为对话区右缘可拖拽磁吸书签（根治与右侧面板顶栏控件重叠）**：
  - 将 `#gemineko-paw-outline-fab` 从固定在全屏右上角 `top: 96px; right: 18px` 改为使用 `ResizeObserver` 实时追踪 `[data-testid="conversation-view"]` 右边界的贴边纤细书签耳签（`24×42px`，悬停/展开平滑向左伸出至 `32px`）；
  - 默认停靠在对话区右侧中腰（`48%` 高度），支持上下拖拽并持久化至 `localStorage`，彻底避开顶部工具栏与右侧 `Files Changed` / Sidecar 面板，无对话视口时自动隐藏，弹窗同步智能向左侧就近展开。
- **彻底修复行内动态立绘在 `update_steps` 步骤卡片与底部状态行之间来回闪现**：
  - [host-injector.mjs](src/cdp/host-injector.mjs) 的 `syncActiveStatusSprite()` 新增 `isInsideChecklistOrCard()` 排除清单列表、工具/产物折叠卡及带边框的多行任务卡片，同时拦截跨 `90px` 以上的瞬态向上回跳，将小猫立绘稳稳锁在最底部真实活跃状态行旁。
- **彻底打通插件内全量动态字号缩放（侧边栏 + 商店/工坊 + 主窗口浮层 + 旧 Sidecar 兼容）**：
  - **补全 `gemineko-theme.css` 剩余固定像素规则**：消除 `.gn-bar` 的 `clamp(..., 13.5px)` 上限，为 `.gn-brand`、`.gn-live-sub`、`.gn-seg`、`.gn-phase-badge`、`.gn-action-chip`、`.gn-store-tag`、`.gn-store-footer`、`.gn-update-banner`、`.gn-setting-label` 及 `.graph .node-label` 等全部组件接入 `var(--gn-font-scale)` 矢量缩放，并在 `A- / A+` 中间加入实时字号读数徽标 `.gn-font-val`；
  - **增加 `localStorage` 韧性兜底（`gemineko_typography_v1` / `gemineko_host_typography_v1`）**：兼容尚未重启的旧版 Sidecar 后台进程（回包未带 `typography` 字段），避免点按 `A+` 或拖动滑条后被服务端回包或 4 秒轮询回弹到默认字号；
  - **主窗口全量插件浮层联动缩放**：为 [host-injector.mjs](src/cdp/host-injector.mjs)、[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 与 [host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs) 内的 Dock 徽标、快切浮层、猫爪大纲、代码块吸顶栏、右键菜单、对话气泡与表情选择器全面接入 `var(--gk-host-font-scale)`。
- **修复戳一戳对话气泡固定左下角的定位 Bug**：
  - [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 升级 `showSpeechBubble` 与 `onDockPoke`，支持优先锚定被点击角色按钮或鼠标点击坐标，在角色头顶正上方弹出带 `--gk-tail-x` 指向小尾巴且随角色主题变色（`--gk-bubble-accent`）的气泡，靠近窗口顶部时自动向下翻转并防出屏裁切。
- **调优猫娘表情积极触发节奏与客户端自动收工贴纸**：
  - [rules/AGENTS.md](rules/AGENTS.md) 将日常问答、接梗与任务收工（含 Plan-Execute 收尾）调整为默认主动调用 `send_meme` 配 1 张贴切贴纸，中途执行期仍保持专注不刷屏；
  - 将 [host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 的自动撒花与收工贴纸触发阈值从 `8s` 降至 `4s`，并优化 [host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs) 中 Dock 隐藏时的浮层锚点回退与 `5.5s` 展示时长。
- **修复蜂窝立绘模糊锯齿并联动字号缩放全端立绘与图标**：
  - 解除原生 `styles.css` / `hive.css` 注入的 `image-rendering: pixelated` 锯齿采样，为 [gemineko-theme.css](src/theme/gemineko-theme.css) 中所有 25 态 Q 版立绘与图标（`.gn-sprite-img`、`.gn-live-avatar`、`.gn-brand-dot`、`.msg-av.bee img.gn-msg-avatar`、`.graph .node-bee` 等）恢复平滑重采样 `image-rendering: auto !important`（像素画风 `.is-pixel` 保留像素风）；
  - 将消息板头像由 `24×24`（`32×28` 非正方框）扩大至 `46px × var(--gn-font-scale)`（默认约 `50×50px`，悬停放大 `1.22×`），成员/总览/关系图 `.beebox`、顶栏徽标与实时头像同步跟随 `--gn-font-scale` 缩放；
  - 将 [host-injector.mjs](src/cdp/host-injector.mjs)、[host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs) 与 [host-meme-runtime.mjs](src/cdp/host-meme-runtime.mjs) 中的 Dock 猫娘、行内小猫、首页角色、猫爪大纲球与表情缩略图全部联动 `var(--gk-host-font-scale)` 缩放。

### Changed & Upgraded
- **品牌视觉终极升级（「钻石级四芒光学棱镜沉睡 Neon 哈基米」原生 `1024×1024` 无损直出 × `208×208` 中心透空防冲白流光）**：
  - **首页大 Logo（`assets/sprites/home-star-gem-light.png` / `home-star-gem-dark.png`）**：保持原画原生 **`1024×1024` RGBA 满分辨率** 零压缩精抠（去黑边色溢，深色版外轮廓叠 `10px` 冰蓝→极光紫辉光），并改为由 Sidecar `/gemineko-sprites/*.png` 本地 HTTP 直接加载（彻底消除巨型 Base64 对 CDP 注入脚本的体积膨胀）；
  - **插件图标（`assets/logo.png`）**：同款钻石棱镜沉睡猫娘置入深邃星夜靛紫微光玻璃底，保持高对比度与多尺寸辨识；
  - **四层不糊脸流光引擎 & 炫彩标题加固（[src/cdp/host-theme-runtime.mjs](src/cdp/host-theme-runtime.mjs)）**：首页 `#gemineko-home-emblem` 升格为 `208×208px` Hero 级悬浮舞台，浅色采用 `mix-blend-mode: overlay` 配合中心镂空径向遮罩（仅在棱镜外圈切面流转极光，100% 透出清晰哈基米五官）；同时为欢迎问候标题自动注入 `data-gk-home-title="1"` 并全节点恢复流动炫彩棱镜渐变字效，左上角 `28px` 发光纯白猫爪按钮保持不变。

## [0.7.4] - 2026-11-27

### Fixed
- **彻底修复 `auto` 模式下《基米窝》侧边栏自锁深色的 Bug**：
  - 移除 `syncSidecarHostTheme()` 中误写宿主 `data-theme` 属性的逻辑，改为只读侦测宿主原生 `data-theme` 与 `--background` 亮度并仅写入插件自有 `data-gn-scheme` / `data-gn-preset`；
  - 增加 `document.documentElement[data-theme]` 监听并在 `html[data-gn-scheme="light"]` 补充覆盖 `--sw-hover` / `--sw-press` / `--sw-fill` / `--sw-field` / `--sw-success` / `--sw-warning`，确保即便先切过纯黑深色再切回 `auto` 或浅色基底，侧边栏也能立即恢复纯粹浅白。
- **修复 `exit_plan_mode` / `enter_plan_mode` 误显「等你拍板」的 Bug**：
  - 将 `src/activity-tracker.mjs` 的 `ASK_TOOLS` 收窄为仅包含 `ask_question`，避免内部规划阶段切换被归类为 `'asking'`（「等你拍板」），统一归入 `'thinking'`（「思考中」）。

## [0.7.3] - 2026-11-27

### Added & Refined
- **全端动态字体大小调节（双滑条 + 4 档护眼快切 + 顶栏 `A- / A+`）**：
  - [host-theme-config.mjs](src/theme/host-theme-config.mjs) 新增持久化配置项 `typography`（`sidecarFontSize`: 侧栏与插件字号 `11~22px`，默认提升至更易读的 `14px`；`hostFontScale`: Antigravity 主窗口全局字号缩放 `85%~135%`，默认 `100%`）；
  - **基米窝侧边栏 & Swarm 面板**：新增 `--gn-font-scale` 矢量缩放与 Swarm `--text-*` 变量实时联动，并在顶栏提供 **`A-` / `A+`** 一键微调按钮；
  - **精细工坊 & 主窗口浮层**：在「精细工坊」新增 **紧凑 (12px) / 标准 (14px) / 护眼 (16px) / 大字 (18px)** 一键预设及双滑条实时拖拽预览，主窗口小猫 Dock 快切浮层同步新增 4 档字号按钮；
  - 顺带在 `host-injector.mjs` 行内立绘追踪中排除左侧栏会话行内的 spinner，进一步防止误挂。

## [0.7.2] - 2026-11-27

### Fixed & Upgraded
- **彻底修复对话流内活跃小猫立绘「丢立绘 & 误挂到历史工具条」**：
  - `syncActiveStatusSprite()` 改为优先追踪主窗口原生 `[data-testid="status-loading-spinner"]` / `[class*="animate-shimmer"]` 实时信号（完美覆盖 `update_focus` 等动态焦点文案，避免找不到固定英文词时丢立绘）；
  - 空闲时立刻清场，兜底文本扫描彻底移除易误中已完成文件记录的 `爪子狂敲` / `编辑中` 等过去式短语并拦截含 `[+-]\d+ [+-]\d+` 的行，将行内立绘精修为 `34×34px`。
- **实现《基米窝》侧边栏明暗主题与强调色实时跟随主窗口（<50ms）**：
  - 侧边栏运行时新增 `syncSidecarHostTheme()`：在初始化、每 4 秒同步及商店/工坊操作回调中读取最新主题配置，同步写入 `data-gn-scheme` / `data-gn-preset` / `data-theme` 并直接覆写 Swarm 原生 `--sw-bg` / `--sw-card` / `--sw-fg` 等变量（支持 `nebula-day` 纯白、`cream-paper` 暖米纸、`starry-nest` 深邃星云与 `carbon-obsidian` 纯黑曜石），解决浅色模式下侧边栏依然漆黑的割裂感。
- **按高定光学玻璃美学重做「🏪 主题商店 × 🎨 精细工坊」视觉与控件**：
  - 重构全套明暗语义变量表与镜面流光卡片，彻底清除深色下白底白字；
  - 「主题商店」新增每套主题的 **54px 实时迷你 UI 缩略预览窗（`.gn-store-preview`）**，并将第三方导入与打包导出收纳为可折叠抽屉；
  - 「精细工坊」所有开关升级为现代 iOS/macOS 滑动开关（`.gn-switch`），基底预设按钮配备双色缩略色卡，统一定制滑动条与下拉控件样式。

## [0.7.1] - 2026-11-27

### Fixed
- **彻底修复「星空猫窝」与「碳晶黑曜」切回后仍泛绿且缺乏区分度问题**：
  - 修复在「主题商店」体验《翡翠矩阵》（`cyber-emerald-matrix`）后再点击「星空猫窝」「碳晶黑曜」等基底预设时未重置 `activeThemePackId`、导致社区绿包持续覆盖 5 角色原色的隐患；
  - 恢复 `optical-neko` 下三套基底的标志性色阶：`starry-nest` 采用 `#101225` / `#0A0C1A` 深邃蓝紫星云，**`carbon-obsidian` 全面回归 `#07080B` / `#040406` 极致纯黑曜石与冷银镜面高光**，`cream-paper` 保持 `#FCF8F0` 暖米纸；
  - 在「🏪 主题商店」首屏补充 **`official-carbon-obsidian`（碳晶黑曜 · 纯黑高定官方深色）** 直选卡片（不硬写单色，保留 5 角色炫彩极光流转）。
- **修复深色模式下侧边栏「精细工坊」局部文字白底白字看不清的问题**：为 `.gn-workshop-drawer`、`.gn-ws-card` 与 `.gn-ws-sub` 显式指定高对比深靛字色。

## [0.7.0] - 2026-11-27

### Added & Upgraded
- **从单一皮肤插件正式升级为开放式「Gemineko Hive 主题引擎 × 社区主题商店」**：
  - 新增单点品牌元数据 [src/meta/brand.mjs](src/meta/brand.mjs) 与双层版权声明（源码保持 `MIT`，[LICENSE](LICENSE) 追加原创美术/立绘/3D 星钻 `CC BY-NC-SA 4.0` 非商用署名协议）；
  - 新增社区主题包引擎 [src/theme/theme-store.mjs](src/theme/theme-store.mjs) 与商店索引 [themes/registry.json](themes/registry.json)（内置官方旗舰 `official-gemineko` 与《京都樱吹雪》《翡翠矩阵》《暖金琥珀》三款完整可玩社区示例包）；
  - 支持从 GitHub Raw / Gist 链接（自动改写 `github.com/.../blob/...`、严格 HTTPS 与防 SSRF 校验）或本地 `.gemineko-theme.json` 安装、激活与卸载第三方主题包；内置严格 `customCss` 与 CSS 变量消毒（剥离 `@import`、`javascript:`、`expression(`、`</style>` 与 `data-has-browser-hole`）；
  - 侧边栏升级为双 Tab **「🏪 主题商店 × 🎨 精细工坊」**，支持一键将当前配置导出打包为 `.gemineko-theme.json` 并直达 GitHub 投稿模板（[.github/ISSUE_TEMPLATE/theme-submission.yml](.github/ISSUE_TEMPLATE/theme-submission.yml) 与 [docs/THEME_AUTHORING.md](docs/THEME_AUTHORING.md)）。
- **GitHub 生态增长闭环与版权署名露出**：
  - 新增 [src/sidecar/github-pulse.mjs](src/sidecar/github-pulse.mjs) 与 `/api/github/status`、`/api/store/*`、`/api/open-external` 路由：6 小时缓存静默检测 GitHub 最新版本与实时 Star 数，发现新版时在侧边栏顶部展示带更新页与一键更新命令复制的渐变动效横幅，并常驻 `⭐ Star` 胶囊按钮调起系统浏览器直达仓库；
  - 首页底部与商店页脚温和署名 `Powered by Gemineko Hive · by AEmbers` 及当前社区主题原作者署名，不侵扰代码与对话内容流。

## [0.6.6] - 2026-11-27

### Fixed
- **重构 `ask_question` 提问舞台为无损 CSS Grid「上题目 / 左下哈基米 / 右下选项」并同步真实编号气泡**：
  - 针对宿主 React `Fragment` 将 `<style>`、选项组（`role="radiogroup"` / 多选列表）与底部 `Other / Skip / 提交` 行同级平铺在 `flex-col` 容器内的真实结构，在不改变 React 节点父子关系（零卸载崩溃风险）的前提下，将 `.gk-ask-split-row` 升级为 `display: grid; grid-template-columns: 108px minmax(0, 1fr)` 并配合 `--gk-ask-rows` 跨行对齐，彻底修复旧版 `flex-col` 覆盖导致哈基米居中偏右独占整行的问题；
  - 重写 `findActiveAskQuestionPanel()` 与 `syncAskQuestionStage()`：精准识别 `label[data-testid="ask-question-option"]`、`[data-testid="ask-question-writein"]` 与 `[data-testid="ask-question-header-text"]`，按选项真实快捷徽章（如 `1? 2? 3? 4?` 或 `A? B?`）渲染思考气泡，支持悬停/聚焦实时高亮及多题切换（`optList` 重建）自动重挂载。

## [0.6.5] - 2026-11-27

### Changed & Restored
- **左上角小图标无损还原为「流动炫彩圆角宝石方框 × 发光纯白猫爪星芒」**：
  - 恢复 `v0.6.2` 备受好评的 `[data-testid="app-icon-new-conversation-button"]` 造型（`28×28px` 圆角炫彩宝石底座 + `19×19px` 发光纯白猫爪与右上星芒）；
- **空白首页正中央主 Logo 升级为「电影级 4 层视差裸眼 3D 晶透猫耳星钻」**：
  - 预渲染浅/深双色高透 3D 立体晶透猫耳星钻素材，经外部四向泛洪抠图生成 `256×256` RGBA 透明贴图（`assets/sprites/home-star-gem-light.png`、`home-star-gem-dark.png`），并内联至主题运行时按 `data-gk-scheme="light" / "dark"` 无缝切换；
  - 构建 `#gemineko-home-emblem` 真实 3D 透视舞台（`116×116px`、`perspective: 680px`、`preserve-3d`），由底部霓虹彩虹焦散投影层（`translateZ(-22px)`）、核心 3D 晶透猫耳星钻本体（`translateZ(0px)`）、随轮廓裁剪的前景高光追踪扫光层（`translateZ(14px)`）与最前景悬浮伴生碎星（`translateZ(28px)`）组成，实现常态 `gkGem3DFloat` 裸眼 3D 微摆及鼠标 380px 内实时 3D 倾角、反方向焦散位移与棱镜高光追踪效果。

## [0.6.4] - 2026-11-27

### Changed
- **首页主视觉与左上角 Brand Logo 升级为「立体多切面炫彩猫耳星钻（✦）」**：
  - 移除旧版“正圆圈包猫爪”与“方底盒白猫爪”样式，以 Gemini 凹弧四角星钻 `✦` 为主骨重构 `buildHomeBrandCatUri`（120×120 珠宝级 8 切面冰青→蓝→紫→樱粉→香槟金折射切面 + 晶透猫耳尖 + 斜向轻盈星轨 + 伴生碎星）与 `buildTopBrandPawUri`（24×24 精简星钻）；
  - `#gemineko-home-emblem` 升级为 `96×96`，加入随星钻轮廓精准裁剪的斜向镜面扫光（`gkGemSheenSweep`）、错相闪烁伴生碎星（`gkStarTwinkle`）及点击瞬间绽放撒星微粒彩蛋（`is-sparkling`）。

## [0.6.3] - 2026-11-27

### Fixed & Refined
- **去除 `optical-neko` 下思考折叠条/文件变更卡的突兀紫框（保留行内字块与胶囊角色高亮）**：
  - 将 `[data-testid="thinking-collapsible-trigger"]`、`[data-testid="worked-for-collapsible"]`、`[data-testid="tool-group-collapsible"]` 与 `[data-testid="changed-files-card"]` 在 `optical-neko` 模式下收敛为极净透明或中性玻璃边框（保留行内 `code` / 实体胶囊随角色配色的柔美高亮，保留 `vivid` 浓郁模式原样）；
- **提升浅色 `optical-neko` 下右下角水印猫娘清晰度**：
  - 浅色模式下 `#gemineko-corner-watermark` 透明度提升至 `clamp(0.32, var(--gk-watermark-opacity) * 2.8, 0.52)`，配合 `saturate(1.22) contrast(1.06)` 与白底玻璃名牌，深色模式保持不变；
- **消除小猫 Dock 与最后一条消息操作按钮拥挤**：
  - `[data-testid="autoscroll-viewport"] > div:last-child` 增加 `padding-bottom: 72px`，同时将左下小猫 Dock 立绘精炼至 `58×58` 贴肩坐姿；
- **全量补齐 Settings 多标签页与对话流折叠工具条汉化（`src/cdp/host-i18n-runtime.mjs`）**：
  - 覆盖 `Models & Usage`（模型与配额/订阅方案/AI 额度/`Orchestrator Settings`/配额重置时间 `天/小时/分钟` 换算）、`Appearance`、`Notifications`、`Browser`、`Application`、`Shortcuts` 全部设置内页，并补齐 `Explored` / `Explored files` / `Ran commands` 等工具条译文（严格保留 `Ctrl`/`Shift`/`Alt`/`Enter`/`Antigravity`/`Gemini`/`Claude`/`GPT` 原文）。

## [0.6.2] - 2026-11-27

### Fixed & Changed
- **彻底根治深/浅色对话区底部极光横向硬切边**：
  - 透明化滚动区底端原生 `48px` 实色遮罩条（`[data-testid="conversation-view"] div.absolute.bottom-0.z-10.pointer-events-none:empty`），改为 `[data-testid="autoscroll-viewport"]` 上下双向透明渐隐 `mask-image` 透出下方连续极光；
  - 为 `#gemineko-conv-aurora` 增加顶部平滑羽化遮罩，并使用 `[id="antigravity.agentSidePanelInputBox"]` 稳定透明化输入框外层黑底壳，物理级消除横切黑带；
- **浅色 `optical-neko` 纯白焦点对比与流动炫彩重构（深色主题保持高分暗夜质感）**：
  - 浅色模式下画布全面回归纯粹雪白 `#FFFFFF`（同步覆写 `--background` / `--content` / `--card`）、侧栏回归清爽冷银白 `#F4F6FA`，大面积纯白留白衬托各区域单一高色差炫彩流动光学焦点；
  - 底部极光收拢至 `38%` 化作双层异步漂移高透炫彩极光浪（`gkAuroraFlowDriftA` / `gkAuroraFlowDriftB`，运行态 `data-gk-active="1"` 自动提速），输入框/Overview 顶部采用 `1.5px` 流动棱镜光丝（`gkPrismHairlineFlow`），侧栏选中项左侧配 `3px` 垂直流动棱镜光针（`gkPrismVerticalFlow`）；
- **两处官方 Brand Logo 全量替换 + 首页问候补全**：
  - 左上角 `[data-testid="app-icon-new-conversation-button"]` 替换为《基米窝》发光炫彩猫爪星芒宝石徽章；
  - 空白首页中央改用真实 HTML 实体徽标节点 `#gemineko-home-emblem`（解决 `<svg>` 不支持 CSS 伪元素导致隐藏原图腾后留白问题），渲染 `92×92` 背光呼吸晕 + 旋转炫彩棱镜环 + `66×66` 悬浮猫耳水晶徽标，并同步打通首页 `.agy-home` 底部流动极光浪；`host-i18n-runtime.mjs` 补齐 `Hey <name>, what should we build today?` 等首页问候句式并赋予流动渐变标题；
- **修复侧边栏戳一戳气泡被左侧边界裁切**：
  - `src/theme/gemineko-runtime.js` `spawnBubbleAt` 改为挂载后按 `offsetWidth` / `offsetHeight` 与视口宽高比精准夹紧，`.gn-float-bubble` 支持安全换行不越界。

## [0.6.1] - 2026-11-27

### Changed
- **重铸 `optical-neko`（光学高定哈基米）真·长过渡光学引擎**：
  - 彻底清除 `optical-neko` 模式下的侧栏粉紫染色、2.5px 实心彩虹顶条、硬紫边与荧光粉紫实心「开启新喵聊」按钮，回归 5 级冷白（`#F5F8FC`/`#EAF0F8`）与深曜（`#0D0F14`/`#090B0F`）通透中性玻璃分层；
  - 将顶栏/输入栏/Overview 顶条升级为 `1px` **7 阶两端渐隐至 0% 的超长棱镜折射光丝（`--gk-optical-hairline`）**，将「开启新喵聊」重绘为支持 `background-clip: padding-box, border-box` 的通透水晶玻璃按钮；
  - 将对话区底部 `#gemineko-conv-aurora` 极光拉高至 `46%`，叠加 **6 阶大气散射长过渡 + 42px 柔焦双核极光幕（`gkAuroraHorizonBreath`）+ 底部白核折射辉光**，形成无硬边的液态地平线雾晕；
  - 新增纯 GPU 零 DOM 侵入的 **鼠标跟随 300px 6 阶角色棱镜色散光边**（`onRimPointerMove` 单 rAF 节流 + `220px` 距离平滑衰减 `--gk-rx`/`--gk-ry`/`--gk-rim-alpha`），鼠标经过输入框、Overview 卡、新喵聊按钮、用户气泡与侧栏选中项时泛起细腻的角色色散高光；
  - `vivid`（浓郁二次元）与 `minimal`（极简专注）模式保持原样不变。

## [0.6.0] - 2026-11-27

### Added & Changed
- **新版三视觉模式（新默认 `optical-neko` 光学高定哈基米）**：
  - `src/theme/host-theme-config.mjs` 将视觉模式重构为 `optical-neko`（新默认 · 光学高定哈基米）/ `vivid`（浓郁二次元）/ `minimal`（极简专注），旧值 `balanced` 平滑映射至 `optical-neko`；
  - `src/cdp/host-theme-runtime.mjs` 的 `optical-neko` 模式借鉴 Obsidian Prism 的大留白与高透光影，移除满屏平铺花纹，以通透毛玻璃、大半径柔散阴影、1px 镜面顶边高光、边缘角色极光雾晕及极简柔焦无环透明立绘呈现“看起来极简却满是哈基米灵魂”的视觉体验。
- **提问模式 (`ask_question`) 抱臂仰头思考舞台 + 5 枚全新 `*-ponder.png` 动态 APNG**：
  - 生成并构建 `assets/sprites/{neon,hydrogen,carbon,claude,gpt}-ponder.png`（128×128 RGBA 4 帧无限循环透明 APNG，「双手抱在胸前、微微仰头思考」姿态）；
  - 活跃 `ask_question` 面板自动隐藏原左下 Dock 避免遮挡，并渲染为「上方问题 / 左下抱臂仰头立绘 + 头顶 `A? B? C? D?` 轮盘高亮气泡（仅 1 项点亮、悬停右侧选项实时锁亮对应字母） / 右下选项」。
- **表情插件全链路集成（免改 ASAR + 闲聊/收工节奏发贴纸）**：
  - `src/sidecar/server.mjs` 新增 `/api/memes/list` 与 `/api/memes/file/*`（安全复用本机 `~/.gemini/meme-packs/gemini-neko` 贴纸库并防目录穿越）；
  - 新建 `src/cdp/host-meme-runtime.mjs`：免改 ASAR 原地将聊天 `[表情: ...]` 渲染为高清透明贴纸，支持长任务收工汇报自动弹贴纸气泡（工作中禁弹）与分类表情拾取面板；同步将爪印雨快捷键调整为 `Ctrl+Shift+P` 彻底避开 `Ctrl+Shift+M` 冲突；
  - 更新 `rules/AGENTS.md` 明确“一问一答闲聊与最终收工汇报发 1 张表情，工作中途不发”。

## [0.5.1] - 2026-11-27

### Added & Changed
- **5 角色二次元视觉母题全量宿主皮肤（浓郁二次元开箱即用 + 3 档浓度随切）**：
  - `src/theme/host-theme-config.mjs` 新增 `themeIntensity`（默认 `vivid` 浓郁二次元，可选 `balanced` 均衡日常 / `minimal` 极简专注）、5 角色母题定义（`NEON · GEMINEKO` 虹光星芒飘带、`HYDROGEN · GEMINI` 薰衣草粉金星雾、`CARBON · GRAPHENE` 石墨烯六边形晶格与五彩黑、`CLAUDE · MAID` 暖奶油菊花蕾丝、`GPT · SOL DRAGON` 白紫星辰龙鳞）以及 `watermark` 角落立绘水印配置（`validateWatermarkImagePath` 严格图片白名单）。
  - `src/cdp/host-theme-runtime.mjs` 全界面重绘覆盖顶部菜单栏（`[data-testid="title-menu-bar"]` / `[data-testid="pane-titlebar-toolbar"]`）、修复内层 `.bg-sidebar` 盖色、重绘渐变 `new-conversation-button` / `project-header`、重点美化的悬浮 **`Overview` 卡片（`[data-testid="overview-panel"]` 及其外层容器带随角色变色双猫耳尖 + 虹光顶条 + 计数星徽胶囊）**、对话流引用块/表格/行内代码/气泡、输入栏与弹窗。
  - 新增 `#gemineko-corner-watermark` 角落透明底动态 APNG + 旋转角色专属 260×260 SVG 矢量纹章水印，支持 `follow-role` / 指定 5 角色 / `/api/watermark/file` 本地透明 PNG/WebP 导入；升级「爪印星尘雨」为 32~36 颗 `24px~38px` 彩色外发光内联 SVG 肉垫/星芒/晶棱雨；
  - 将宿主四点旋转运行指示器 `[data-testid="status-loading-spinner"]` 及 `.animate-shimmer-text` 纳入主题体系（支持 `role-motif` 5 角色专属旋转星徽、`paw-bounce` 弹跳发光猫肉垫、`prism-dots` 炫彩四色旋转点阵及 `native` 原版切换，并高亮侧栏运行中对话行）。
- **交互细节与全内页汉化补全（v0.5.1-fix）**：
  - `src/cdp/host-injector.mjs` 与 `src/cdp/host-theme-runtime.mjs`：空白首页显示 `#gemineko-home-stage`（5 角色迎宾舞台）时自动隐藏左上沿小猫 Dock，消除相互遮挡；迎宾舞台内置「🎨 主题/汉化」直达快切钮，切入对话页自动恢复 Dock；
  - `src/cdp/host-i18n-runtime.mjs`：放行对话流内系统折行卡（`Worked for` / `steps` / `files changed` / `Review`）同时保持 `planner-response-text` / `user-message-bubble` / `pre` / `code` 正文保护；补充首页问候、工作区栏、Settings 设置弹窗全内页中英对照词典及小写 `just now`；
  - `src/cdp/host-injector.mjs`：输入栏 Dock 胶囊将截断的冗长模型 ID 改为简短元素名/X基米（`氢基米`/`碳基米`/`氖基米` 等，英文模式对应显示 `Hydrogen`/`Carbon`/`Neon`，悬停显示完整模型 ID）。
  - 默认 `i18n.mode: 'auto'`：中文系统自动开启哈基米萌系中文（`neko-zh`），海外英文环境默认零开销完全关闭（`off`）；支持 `auto` / `neko-zh` / `zh`（标准专业中文）/ `off`（原版英文）4 档秒级无损切换。
  - 使用 `WeakMap` 记录首次修改前原始文本与属性，严格排除聊天正文、`pre`、`code`、`.monaco-editor`、输入编辑框及 `Antigravity` 品牌字样；切回 `off` 完整还原并断开 `MutationObserver`。
- **服务端与工坊联动**：
  - `src/sidecar/server.mjs` 新增 `/api/watermark/pick` 与 `/api/watermark/file`；`src/theme/theme-workshop.js` 与宿主快切浮层均补齐「视觉浓度」「角落立绘水印」「内置全量汉化 4 档」控制，且完整宿主皮肤与汉化逻辑保留在 `src/cdp/` 不膨胀主包体（`dist/gemineko-hive.js` 仍 `< 420 KB`）。

## [0.5.0] - 2026-11-27

### Added
- **《基米窝》原生 Antigravity 宿主主题工坊（光学玻璃质感 × 哈基米星空猫窝深度融合版）**：
  - 升级 `src/theme/host-theme-config.mjs` 为 5 级光学玻璃表面体系（覆盖 `--background`/`--sidebar`/`--content`/`--card`/`--glass-highlight`/`--glass-shadow`/`--onyx-*`/`--nux-radius-*` 等宿主变量，显著拉开侧栏/画布/浮卡纵深与角色极光三色晕染）；
  - 升级 `src/cdp/host-theme-runtime.mjs`：在侧栏与主画布叠加 3%~5% SVG 肉垫爪印（🐾）+ 四角星芒（✦）猫窝暗纹与底部随角色丝滑变色的星云极光晕染（`#gemineko-conv-aurora`）；对 `.surface-composer-card`、`[data-testid="user-message-bubble"]`、`[data-testid="thinking-collapsible-trigger"]`、`[data-testid="conversation-row-sidebar"]`、文件变更卡、Artifact 卡、弹窗菜单及细滚动条进行组件级光学精修（含顶边星虹折射光条、发送 `✦/🐾` 微粒、侧栏发光 `✦`、展开星轨渐变竖线与弹簧微动效）；并在新对话空白页加入 `#gemineko-home-stage` 5 角色 Q 版 APNG 迎宾彩蛋舞台（严格避让 Browser Hole 与专注编码 0fps 降噪）；
  - 新增 **5 角色原生联动与全窗口彩蛋**：切模型极光扫屏、工具报错（`activity-tracker.mjs` `hasError`）触发「哈气」微抖+气泡、长任务完成柔光星尘礼花、摸头累计亲密值与专属吐槽台词、3 秒连击 5 次触发 **「捅了基米窝！」全员 5 只 APNG 巡游**并与侧边栏双向同步、深夜（23:00–05:00）猫窝小夜灯与温柔提醒、`Ctrl+Shift+M` / Konami 触发「爪印星尘雨」；
  - 新增 **工作台高频效率增强**：悬浮猫爪对话大纲（支持搜索过滤、一键滚动跳转高亮）、超长代码块（`>= 32` 行）吸顶顶栏+折叠/展开、非输入区毛玻璃右键快捷菜单（`/btw` 快问、复制路径、`@引用` 填入、主题快切；`Shift+右键` 与输入区直接放行原生）；
  - 在 `hive_board` 侧边栏新增 `src/theme/theme-workshop.js`「🎨 主题工坊」控制台及输入框 Dock `🎨` 迷你快切按钮，调整后通过 `/api/theme/config` 推送宿主 `< 50ms` 热刷新。

### Fixed
- **补齐 `asking`（「等你拍板」）5 角色动态 APNG 与全链路 404 防护**：
  - 基于锁定三视图补齐 `neon/hydrogen/carbon/claude/gpt-asking.png`（4 帧透明循环 APNG）；
  - `src/activity-tracker.mjs` 新增并统一使用 `resolveSpriteFile(role, action)`，后端 `server.mjs` `/gemineko-sprites/` 与前端 `host-injector.mjs` / `gemineko-runtime.js` 均加入白名单校验与 `onerror` 回退至 `<role>-thinking.png`，彻底杜绝 `404` 裂图。
- **修复无 Swarm 普通对话下侧边栏卡在 `Looking for this conversation's swarm…` 骨架屏**：
  - `src/sidecar/server.mjs` 在无自有 Swarm 时回退历史快照仍保持请求的 `conversationId` 对齐并标记 `isFallbackSwarm`；
  - `src/theme/gemineko-runtime.js` 与 `theme-workshop.js` 将侧边栏工具栏和主题工坊挂载到常驻顶部容器 `#gemineko-sidecar-shell`，并加入骨架屏防卡死守护逻辑（空对话 1.2s 内切入空态/演示体验）。

## [0.4.1] - 2026-11-27

### Changed
- **关系猫窝图谱六边形无损升级为可爱猫耳软垫猫窝**：
  - `src/theme/gemineko-runtime.js` 新增 `parseHexPathGeometry`、`buildCatNestPath`、`buildCatNestDecoSvg` 与 `transformHiveCellsToCatNests()`，同帧将 `svg.hv-svg` 内的平顶六边形单元格（`.hv-cell` / `.hv-prog` / `.hv-selring`）变形为圆润双猫耳猫窝，协调喵主窝自带额头蝴蝶结，普通任务窝带底缘小猫爪与柔粉软垫缝线，并在「仅换头像」模式下支持 100% 字节级无损还原；同步补齐图谱底部 `.hv-key` 三语图例汉化；
  - `src/theme/gemineko-theme.css` 为猫耳软垫猫窝定制奶油粉紫/暖金配色、粉嫩内耳、虚线缝线与樱花粉选中环；
  - `tests/gemineko-hive.test.mjs` 新增猫窝几何解析、安全包络路径及装饰生成单测。

## [0.4.0] - 2026-11-27

### Changed & Added
- **5 大模型社区同人官设 100% 纠偏重构与 25 态真·动态 APNG 升级**：
  - 归档 5 套锁定 2.2 头身 Q 版三视图至 `assets/triviews/`（`q-neon.png`、`q-hydrogen.png`、`q-carbon.png`、`q-claude.png`、`q-gpt.jpg`），致敬原作者 **@ZipZipPipe（胖次狐）《大AI和小AI们》** 与 **`lmy414/ai-chan-sheets`**；
  - 新增 `scripts/build-animated-sprites.mjs`，将 25 枚原生 4 帧循环动画逐帧去白底抗锯齿羽化并统一全局底中对齐，全部输出为 `128×128 32-bit RGBA` 无限循环 **APNG**（`.png` 含 `acTL` 动画块，覆盖 25 核心动作 + 5 兼容别名），并彻底清理了无文字（零 `"Zzz"`）要求；
  - `src/theme/gemineko-runtime.js` 移除会压扁 APNG 动画的 `<canvas>` 重绘路径，`getSpriteSrcForGifOrMsg()` 在 Q 版模式下直接返回 `?v=0.4.0` 原生透明 APNG；
  - `src/cdp/host-injector.mjs` 柔化 `.gk-act-*` 外层 CSS 位移/旋转幅度并更新 `?v=0.4.0`，突出原生逐帧微表情与手势动画；
  - `tests/gemineko-hive.test.mjs` 新增 25 枚精灵图 `acTL` 动画块与帧数（`>= 2`）自动化断言。

## [0.3.1] - 2026-11-27

### Fixed
- **根治独立《基米窝》侧边栏每 1.5 秒闪烁一次的问题**：
  - `src/sidecar/server.mjs` 在 `/api/swarm` 正式实现官方 `app.js` 约定的 `?etag=` 一致性协议（数据未变时返回 `{ unchanged: true, etag }`，彻底停止每 1.5s 重建 35 节点 SVG 图谱）；
  - `src/theme/gemineko-runtime.js` 为 Demo 模式同步补充 `etag` 返回 `unchanged: true`，并对 `svg#graph` / `#replay-label` 的重建采用 `queueMicrotask` 同帧切换（真实消息推送时也消除 80ms 英文回闪）。

## [0.3.0] - 2026-11-27

### Added & Improved
- **全套 30 张精灵真正 Alpha 透明抠图**：新增 `scripts/cutout-sprites.mjs`，通过四边 BFS 泛洪与抗锯齿羽化去除白色/浅色背景（保留眼白与白衣高光），彻底告别“贴了一张带白边小方块图”的视觉割裂感。
- **主对话区双位置动态立绘（`src/cdp/host-injector.mjs` 重构）**：
  - **位置 A（输入栏左上沿固定锚定）**：锚定于 `#antigravity.agentSidePanelInputBox` 左上方（不可拖拽，自适应窗口缩放与字号调大，自动适配深浅色模式）；
  - **位置 B（聊天流底部活跃行动态联动）**：仅在当前对话最底部正在运行的 `Thinking for ...` / `Working` / `Running` 行旁挂载无框透明动态动作立绘，回合结束自动收起，不再堆积历史；
  - 集成 10 秒 CDP 心跳保活，宿主调大字体或页面刷新后自动重新挂载。
- **按 `conversationId` 精准锁定，杜绝后台串台**：`/api/live-activity` 新增 `conversationId` 参数，主窗口与侧边栏均只追踪当前正在查看的对话模型与工具动作。
- **侧边栏明确模式芯片 + 分段开关设置面板**：顶栏直接以 `属性: 当前值` 只读芯片展示现状（例如 `语言: 萌系中文`、`皮肤: 星空猫窝`），展开设置面板提供带 `✓` 激活高亮的分段开关，点击即所选。
- **真正像“猫窝”的视觉设计（零六边形）**：移除所有六边形蜂巢意象，改为星空云雾渐变 + 猫爪印（🐾）与四角星芒（✦）平铺底纹 + 圆润猫窝软垫卡片。
- **关系图 100% 哈基米花名与全量汉化**：从 `svg.graph g.node > title` 解析完整 `rawId`，彻底修复截断节点（如 `audit-a...`）漏改花名与误配立绘问题，并动态对称扩宽节点胶囊完整展示花名；补全 Graph、Board、Overview、Raw、GIF 弹窗全量中文/萌系中文三语覆盖。

## [0.2.1] - 2026-11-27

### Fixed
- **彻底根治侧边栏加载卡死转圈**：重构 `src/theme/gemineko-runtime.js` 中 `MutationObserver` 为 `80ms` 防抖调度 + `disconnect()` 互斥重入保护 + 文本与属性值相等校验，消除微任务死循环锁死 UI 线程的 Bug。
- **补齐独立面板 `/preload.js`**：`src/sidecar/server.mjs` 在独立 Sidecar 模式下返回完整 `sidecar_sdk/preload.js`（及可用 polyfill），修复独立《基米窝》侧边栏缺少 `window.sidecar` 导致的卡载问题。
- **修复主对话步骤条头像竖排重叠**：`src/cdp/host-injector.mjs` 清理历史 `.gk-step-avatar` 误插元素，改为仅针对紧凑 `Worked for` 按钮插入唯一 `18×18` 行内圆角头像，不再撑坏聊天排版。

## [0.2.0] - 2026-11-27

### Added
- **5 模型 × 5 动作全员 25 张 Q 版立绘 & 32×32 像素手搓版**：
  - 在 `assets/sprites/` 新增并集成 `neon`、`hydrogen`、`carbon`、`claude`、`gpt` 五大角色各 5 种工作姿态（`thinking` / `reading` / `editing` / `running` / `idle`），每张立绘统一无文字纯洁白底 `128×128 PNG`，紫色 `neon`、冰青 `hydrogen`、暗夜流金 `carbon`、橙发大小姐 `claude`、银发翡翠双龙角 `gpt` 一眼精准辨识；
  - `src/theme/pixel-sprites.js` 同步扩展至 `6 角色 × 6 动作` 像素绘制，自带放大镜、卷轴、键盘、终端与星光细节。
- **实时 `transcript.jsonl` 编排/执行阶段与动作追踪器（`src/activity-tracker.mjs`）**：
  - 高效扫描当前活跃会话 `.system_generated/logs/transcript.jsonl` 尾部 `64 KB`，自动区分 `编排模式（Planner）`、`执行模式（Executor）` 与 `待机中（Idle）`，并将具体工具调用归类为思考/读代码/改文件/跑终端/等待确认/打盹。
- **Antigravity 主对话区 CDP 实时挂载（`src/cdp/host-injector.mjs`，免改 `app.asar`）**：
  - 在检测到本地调试端口（`DevToolsActivePort` 或 `127.0.0.1:19222`）时，自动向主对话右上角注入可拖拽实时悬浮胶囊（支持折叠、记忆坐标与点击摸头冒爱心），并为聊天气泡内的折叠工具步骤条前置 `20×20` 当前模型动作头像；无调试端口时保持静默待机绝不报错。
- **高浓度哈基米玩梗花名引擎（`src/theme/nicknames.js`）**：
  - 默认显示「哈基米大统领」「95分严审圣女」「烧Token大龙娘」「哈气修锅王」「白米饭精」「雷达嗅探猫」等梗名（悬停保留真实 `@id` 提示），工具栏可一键切回原 `@ID`。
- **无损替换官方 Swarm 入口小蜜蜂图标 & 轻量化主包**：
  - `src/native-patcher.mjs` 新增独立 PNG 路由注入与 `swarm/assets/logo.svg` 无损备份替换（`restore` 时字节级还原）；
  - `scripts/build-bundle.mjs` 改为精灵图按需路由加载，主包体积大幅瘦身，加载更轻快。
- 新增极简 `rules/AGENTS.md`，并更新 Demo 快照与完整单测套件 `tests/gemineko-hive.test.mjs`。

## [0.1.0] - 2026-11-27

### Added
- 初始开源版本发布：**Gemineko Hive · 基米窝**（MIT License）。
- **双模式架构**：支持对 Antigravity 原生 Swarm 面板一键无损换肤（`src/native-patcher.mjs` + `bin/gemineko-hive.mjs`），同时自带独立只读伴生 Sidecar 面板（`sidecars/hive_board/`）并在顶部提供一键开关原生皮肤胶囊。
- **双角色映射 & 双美术包**：
  - 支持「AI 娘宇宙」（Gemini 皇冠猫娘 / Claude 橙发大小姐 / GPT 银发小龙娘 / Gemini 劳模猫娘）与「全员彩色哈基米」一键切换；
  - 内置 128×128 高清 Q 版立绘与纯 Canvas 32×32 高精像素精灵两套美术包，覆盖工作、等待、需确认、打盹休眠等实时状态与 `Zzz` 动态悬浮。
- **轻盈「星空猫窝」主题与整活互动**：
  - 自适应深/浅色主题并支持一键切回「仅换头像」模式；
  - 内置「捅一捅基米窝」全体炸毛冒泡彩蛋、单独摸头冒泡、萌系中文/正常中文/英文三套实时文案、默认静音的 Web Audio 合成萌系音效，以及原生 **Export GIF** 导出同步；
  - 无 Swarm 空状态内置「一键体验模拟基米窝（Demo）」5 只 AI 娘演示数据。
- 完成自动化构建脚本 `scripts/build-bundle.mjs` 与完整单元测试 `tests/gemineko-hive.test.mjs`。
