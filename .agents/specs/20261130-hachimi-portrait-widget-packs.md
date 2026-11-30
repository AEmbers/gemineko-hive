# 需求验收契约：全量哈基米立绘拆分开放单控件包（6 大新槽位）

## 1. 目标与架构定位
将主窗口全部 5 处哈基米立绘以及「开屏启动双子立绘动画」从硬编码耦合中彻底解耦，拆分为 **6 个独立开放单控件槽位**（融入现有 `widgetSlots` / `widgets/registry.json` / `GWIDGET1:` 生态），默认全部挂载官方原版立绘包以保持开箱体验，同时支持按场景独立切换精简变体、社区定制包或一键 `native` 还原原生隐藏。

## 2. 新增 6 大哈基米立绘控件槽位与内置包矩阵

| 槽位 `slot` | 中文名称 | 默认官方包（`builtin`） | 精简变体包（`builtin`） | `native` 行为（还原原生） | 兼容既有配置 |
|---|---|---|---|---|---|
| `composer-dock` | 输入栏小猫挂件 | `official-dock-classic` (`classic-dock`)：完整立绘 + 状态胶囊 | `official-dock-mini-cat` (`mini-cat`)：纯迷你小猫立绘，隐藏状态胶囊 | 隐藏 `#gemineko-cdp-composer-dock`，自动避让并通知推理控件重排 | 保留 `dock` 停靠侧与缩放微调 |
| `inline-cat` | 行内活跃小猫 | `official-ic-sprite-badge` (`sprite-badge`)：动态小猫 + 动作火花 | `official-ic-minimal-avatar` (`minimal-avatar`)：极简迷你头像，隐去火花 | 不注入并即时清理 `.gk-live-inline-wrap` | — |
| `home-stage` | 首页迎宾舞台 | `official-hs-five-cats` (`five-cats`)：5 位哈基米完整舞台 + 头部入口 | `official-hs-compact-roster` (`compact-roster`)：紧凑单行微缩阵容卡 | 隐藏 5 位哈基米立绘阵容，**保留极简「🎨 快切 / 🏪 商店」轻入口条防迷路** | — |
| `corner-watermark` | 角落立绘水印 | `official-wm-crest-sprite` (`crest-sprite`)：动态角色立绘 + 矢量纹章 | `official-wm-crest-only` (`crest-only`)：纯角色矢量纹章，无立绘 | 移除 `#gemineko-corner-watermark` | 与 `watermark.enabled` 双向同步 |
| `ask-stage` | 提问沉思舞台 | `official-as-ponder-stage` (`ponder-stage`)：抱臂沉思立绘 + A?/B?/C? 轮盘气泡 | `official-as-compact-bubble` (`compact-bubble`)：精简微缩立绘 + 紧凑轮盘气泡 | 卸载 `[data-gk-ask-stage]` 还原原生多选面板 | 与 `askStageEnabled` 双向同步 |
| `startup-stage` | 开屏启动立绘 | `official-ss-starlight-sketch` (`starlight-sketch`)：剧场版星穹星座 × 双子立绘 | `official-ss-quick-flash` (`quick-flash`)：轻盈极速星辉转场版 | 关闭开屏启动动画（手动点击“重播片头”仍可显式预览） | 与 `startupAnimation.enabled` 双向同步 |

## 3. 交互与四态验收红线
1. **0ms 实时切换无残影**：在「🧩 控件包」Tab 激活任一变体或点击 `↺ 还原原生 / 停用` 后，主窗口 0ms 即刻生效，绝不残留孤儿 DOM、空占位或悬停彩蛋报错。
2. **首页防迷路兜底**：`home-stage` 切为 `native` 时，空白首页仍展示低调紧凑的「🎨 快切 / 🏪 主题商店 / 🧩 控件包」轻入口条，且不影响输入框与首页星钻布局。
3. **深浅双态与安全消毒**：全部 12 个新增内置包通过 `sanitizeWidgetPack` 校验并写入 `widgets/registry.json`，支持 `GWIDGET1:` 口令导出/导入与自定义 CSS 扩展；工坊「🧩 控件包」提供每个新槽位的专属 SVG 预览缩略图与一键「↺ 停用」按钮。
4. **旧配置无痛兼容**：历史配置未含这 6 个槽位时自动补齐为官方默认包；关闭 `watermark.enabled` / `askStageEnabled` / `startupAnimation.enabled` 与切对应槽位为 `native` 双向联动不打架。
5. **回归验证**：`npm run build` 与 `npm test` 100% 通过，新增单元测试覆盖 6 个新槽位清洗、默认值、旧配置双向同步、口令编解码及停用语义。
