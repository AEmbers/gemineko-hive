# 需求契约：Gemineko Hive 全槽位开放单控件包（Widget Pack）生态 × 4 套高保真模型选择器

## 1. 核心理念（主题与控件彻底解耦）
- **主题包（Theme Pack）**负责全局氛围、背景画布、角色主色与基础表面质感；
- **单控件包（Widget Pack）**独立针对某一个核心交互槽位（`slot`）提供专属形态、交互与双态样式，不隶属于任何特定主题，支持跨主题自由混搭、独立装卸、社区创作者单点开发与 `GWIDGET1:` 口令 / GitHub Raw URL / JSON 一键分享导入。

## 2. 全量 5 大开放控件槽位（`WIDGET_SLOTS`）
每个槽位均支持内置官方控件包 + 社区扩展单控件包 + `native` 一键还原原生：
1. `model-selector`（模型选择器，默认 `official-ms-character-roster`）：
   - `official-ms-character-roster`：**🐾 猫娘点将编队台**（左侧透明猫娘立绘舞台 + 特性雷达 + 快捷档位星点，右侧分组编队铭牌）
   - `official-ms-element-matrix`：**◈ 星穹元素晶格舱**（顶部流光总管星桥 + 2 列元素周期晶格 + 内嵌档位星点 + 退场折叠条）
   - `official-ms-galaxy-map`：**✦ 宇宙星系跃迁图**（0 背板凌空二维能力星图 + 星轨连线 + 浮游微星卡）
   - `official-ms-prism-fan`：**🃏 棱镜光卡扇**（扇形光学棱镜卡牌堆 + 滚轮磁吸切卡）
   - `native`：还原原生模型列表
2. `reasoning-control`（推理档位仪，默认 `official-rc-constellation`，与 `modelReasoningStyle` 双向兼容）：
   - `official-rc-constellation`（✧ 北斗星穹）、`official-rc-astrolabe-arc`（✦ 星穹星盘弧）、`official-rc-gravity-core`（◎ 引力共振环）、`official-rc-crystal-array`（❖ 算力晶簇阵）、`native`
3. `turn-navigator`（轮次导航栏，默认 `official-nav-prism-capsule`，与 `navigatorStyle` 双向兼容）：
   - `official-nav-prism-capsule`（◈ 棱镜胶囊）、`official-nav-subtle-tint`（◇ 轻盈柔染）、`official-nav-minimal-line`（─ 极简光丝）、`native`
4. `thinking-card`（思考折叠卡，默认 `official-tc-astral-ribbon`）：
   - `official-tc-astral-ribbon`（✦ 星轨流光卡）、`official-tc-crystal-vault`（◇ 光学晶匣）、`official-tc-terminal-log`（⌨ 极客终端流）、`native`
5. `home-emblem`（首页星钻图腾，默认 `official-he-cat-crystal`）：
   - `official-he-cat-crystal`（💎 3D 猫耳星钻）、`official-he-orbital-halo`（◎ 星穹轨环仪）、`official-he-minimal-crest`（✧ 极简星徽）、`native`

## 3. 模型选择器控件包交互与四态契约
- **完整接管原生点击**：点击底栏模型按钮直接弹出当前激活的模型选择器控件包（0 闪烁保险丝静默读取与代理原生菜单点击），支持一步直达“切换模型 + 推理档位”与直达“猫粮配额详情”。
- **实时北斗共鸣**：鼠标在模型选择器内悬停不同模型时，左下角北斗星穹实时变色为该模型的家族色并预演真实档位上限（Neon 4 档 / 常规 3 档 / 编排与固定档锁定态）；移出后即刻恢复当前出战模型。
- **兜底与深浅双态**：浮层右上角/底部常驻「↺ 原生」按钮可随时呼出 Antigravity 原生菜单；全部 4 套形态均内建深空暗夜 & 浅色液态晶面双态材质，并随 `data-gk-scheme` 0ms 动态切换。

## 4. 开放单控件包协议与工坊市场
- **注册表与本地库**：内置 `widgets/registry.json`，本地自定义包原子存储于 `~/.gemini/gemineko-hive/widgets/`；复用 `sanitizeCustomCss` / `isSafeTokenOrCssValue` 严防 XSS 与 `data-has-browser-hole` 破坏。
- **协议字段**：`schemaVersion: 1`, `kind: "widget-pack"`, `id`, `slot`, `name`, `version`, `scheme`（`auto|dark|light`）, `renderer`（基于内置渲染变体或纯 CSS 定制）, `tokens`, `customCss`, `darkCss`, `lightCss`, `options`, `author`, `tags`, `swatches`。
- **工坊独立分栏**：新增 **`🧩 控件包`** Tab，按 5 大槽位筛选、一键装卸、粘贴 `GWIDGET1:` 口令 / GitHub Raw URL / JSON 导入，以及一键导出 `GWIDGET1:` 分享口令。
