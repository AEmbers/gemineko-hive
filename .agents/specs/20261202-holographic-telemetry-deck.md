# 需求验收契约：新一代全息光学数据观测台（`telemetry-deck`）

> 日期：2026-12-02｜范围：第 14 号开放控件槽位 `telemetry-deck` 全面重构（含 Issue #29 离轴斜角全息投影、抬高避让小猫立绘、曲面环幕屏与裸眼 3D 破框立绘台升级）

## 1. 核心目标与范式池（右上角星源、离轴光束、曲面环幕暗室成像）
彻底推翻现有矩形卡片网格看板，打造 **3 套截然不同的全息光学范式** + **1 套轻量档案馆入口** + **原生无损还原**，支持弹层顶部实时热切抽卡：
1. **`holo-cone`（主打，曲面环幕光锥投影仪）**：由输入框右上角星标发射源向左上方斜角投出体积光束，成像区采用 `perspective: 1200px` 凹面微曲环幕（`buildHoloCurveArcSvg` 上下激光弧轨 + 左翼 `rotateY(5deg) translateZ(8px)` / 右翼 `rotateY(-5deg) translateZ(8px)` 微弯弧度 + 中轴 `translateZ(12px)` 顶/底栏），并构建 4 层裸眼 3D 景深视差与右侧 `.gk-holo-3d-stage` 破框立绘台。
2. **`holo-prism`（佩珀尔全息棱锥）**：悬浮透明光学四面晶棱体，四个折射切面分别映射双池配额 / 上下文与缓存 / 18 周活跃 / 5 角色光谱；支持拖拽（`cursor: ew-resize`）或滚轮旋转切面切换主视角，侧切面防误触、180° 背面消隐。
3. **`holo-nebula`（激光干涉星云场）**：无框空间几何——双池配额为同心激光干涉波纹环、缓存为棱镜分光折射束、18 周活跃为 3D 悬浮全息星云点阵；悬停节点触发激光牵引直连读数。
4. **`archive-console`（星穹档案馆）** 与 **`native`（原版原生）**：分别保留 Sidecar 独立档案馆快捷入口与一键无损清空还原。
5. **无缝兼容旧配置**：旧渲染器与包 ID（`astral-orrery` / `neko-bridge` / `chronograph-hud` 及对应 `official-td-*`）自动映射到 `holo-cone` / `holo-prism` / `holo-nebula`，老用户升级无断档。

## 2. 右上角星标接管、抬高避让立绘与视觉可读性
- **右上角星标接管与腾空底栏**：
  - `#gemineko-telemetry-deck-trigger` 挂载于 `.surface-composer-card` 右上角原 `✦` 位置（`position: absolute; top: 5px; right: 8px;`），并在 `document.documentElement` 设置 `data-gk-td-corner-star="1"` 隐藏静态装饰 `::after` 星标避免重影；切回 `native` 或未匹配 `.surface-composer-card` 时自动移除属性并优雅清理/降级，彻底腾空底栏。
  - 发射器保持极简克制：发光四角星芒光学发射源（随 3 套范式微变）+ 左侧上下文占用% 微读数与进度微光弧；悬停亮起预览光晕，常驻锁定亮起锁定光环。
- **抬高避让输入栏小猫立绘与状态胶囊**：
  - `findComposerDockTopEdge()` 主动探测 `#gemineko-cdp-composer-dock` 及其可见子元素（`img` / `.gk-dock-sprite` / 状态胶囊等）的最小 `top`；`positionMainPanel()` 取 `anchorBottomLine = Math.min(composerTop, dockTop)`，确保面板底边至少抬高至 `Math.min(anchorBottomLine - 20, composerTop - 44)`（无可见 dock 时高于输入框顶边 `44px`），不压输入栏小猫立绘与状态胶囊；顶部安全夹紧 `safe.top + 10`，宽屏继续经 `findRightMascotLeftEdge(safe)` 避让右侧大立绘，并动态维护 `data-gk-td-compact` 窄屏状态。
- **离轴斜角全息光束投影**：
  - 3 套全息范式共用独立轻量离轴体积光束投影层（`pointer-events: none`、Canvas `DPR <= 2`、`dt <= 0.05s`、对象池零 `.splice`、禁 `ctx.shadowBlur`），实时测算右上角星源中心 `(sx, sy)` 与悬浮成像面板边缘角点坐标，由右下角星源向左上斜角射出体积光束、相干激光线与斜向飘升光子，成像面端正面向用户。
- **暗室光学滤光膜、零底字穿透与现代字体层级**：
  - **高通透暗室光学滤光膜与四周羽化**：`#gemineko-telemetry-deck-panel::before` 扩展至 `inset: -8px -12px`，径向阅读平台扩大至 `ellipse 86% 84% at 50% 50%` 结合边缘线性羽化（`mask-composite: intersect`），暗色模式配合 `backdrop-filter: blur(24px) saturate(165%)`，浅色模式配合 `backdrop-filter: blur(24px) saturate(185%)` 与深靛蓝字色（`#0F172A` / `#334155`），充分压暗虚化顶栏与数据翼背后的底层聊天文字，四周自然消融无硬框。
  - **现代字体栈与字号底线**：正文/标签使用 `'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif`，关键数字使用 `'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace` + `tabular-nums`；字号层级严格不低于 `11px`（核心大读数 `24px~28px`、副指标 `14px~16px`、区块标题与关键标签 `12px`、辅助说明 `>= 11px`），消灭蚂蚁碎字。
  - **极简去噪顶栏与 0.5 秒决策布局**：左侧放置标题与 1 个必要状态徽章，右侧紧凑分段胶囊放「光锥 / 棱锥 / 星云」切换与极简图标操作按钮（配 Tooltip）；曲面左翼聚焦双池配额与 18 周星云，曲面右翼聚焦上下文/缓存与 5 角色光谱，底部保留 1 行精炼建议。
- **4 层裸眼 3D 纵深、破框立绘台与纯光学开关**：
  - 随鼠标 `pointermove` 触发 `±4.5deg` 微倾（`--holo-rx` / `--holo-ry`）与 `--holo-px` / `--holo-py` 4 层视差位移：
    - Layer 0（`-16px`）：`.gk-hc-curved-grid` 微曲激光网格与水平光栅反向视差；
    - Layer 1（`6px~8px`）：双翼基础文本与 `.gk-holo-terrain-plane`；
    - Layer 2（`24px`）：`.gk-holo-num-xl`、`.gk-holo-ring-svg`、`.gk-holo-ctx-segs` 浮空视差 `translate3d(calc(var(--holo-px, 0) * 5px), calc(var(--holo-py, 0) * 4px), 24px)`；
    - Layer 3（`46px`）：`buildHolo3dStageHtml()` 渲染右侧独立通道 `.gk-holo-3d-stage`（主面板 `overflow: visible` 允许 `.gk-holo-3d-pop` 破框探出顶弧与右缘，视差 `translate3d(calc(var(--holo-px, 0) * 11px), calc(var(--holo-py, 0) * 7px), 46px)`，配 `.gk-holo-3d-pedestal` 倾斜投影基座环、`.gk-holo-3d-aura` 轮廓光晕与 `.gk-holo-3d-badge` 角色微标，随当班模型切换立绘与光环色，不遮挡数据文字）。
  - 顶部 `[data-td-pure-optics="1"]` 开关支持持久记忆的**「纯光学模式」**一键切换：隐藏 `.gk-holo-3d-stage` 破框立绘台与全息虚影，切回全宽纯数据曲幕并触发 `positionMainPanel` 平滑重算宽度与离轴光束；窄屏（`data-gk-td-compact="1"`）自动隐藏立绘列确保数据可读性。

## 3. 空间落位、交互闭环与四态边界
- **推理条同款零摩擦交互闭环**：
  - **悬停即弹**：鼠标移入右上角星芒发射器（`mouseenter`）后经 `110ms` 防误触延迟自动斜角展开全息投影（`panelPinned = false`）。
  - **丝滑过桥与离场延迟收束**：鼠标离开（`mouseleave`）星芒或全息面板时启动 `320ms` 宽限定时器；移入面板或星芒立即取消定时器；未锁定时离开 `320ms` 后激光收束关闭。
  - **点击常驻锁定防死锁与再点关闭**：未展开时点击星芒直接展开并锁定（`panelPinned = true`）；由悬停展开（`panelOpen && !panelPinned`）时点击星芒立即转为常驻锁定（`panelPinned = true`），不反手关闭；已锁定态再点星芒立即关闭。支持 `Esc` 与关闭按钮随时关闭，并保留「锁相微缩浮标」钉选角落与星芒滚轮快捷切范式。
- **四态光学映射与未同步防 0 污染门禁**：
  - **配额未同步**：当 `fiveHourRemainingPct === null && weeklyRemainingPct === null` 且无明确 `synced: true` 来源时，**严禁被外部残余 `remainingPct: 0` 或 `voiceQ.quotaRemainingPct: 0` 污染**；归一化模型必须保持 `synced: false`、`effectiveRemainingPct: null`、`state = 'unsynced'`，绝不假报 `0%`、绝不误触发低余量 `isAlert` 预警（除非上下文占用 `>= 85%`），干涉光环呈「相位失锁虚线环」并突出一键同步脉冲。
  - **首次加载**：相干激光扫频显影线骨架。
  - **Sidecar 离线**：琥珀色低功耗缓存光束显影，保留本地缓存与 18 周星海数据。
  - **`prefers-reduced-motion` 与 `data-gk-motion="off"`**：冻结光锥流动、斜角光束粒子与 3D 视差倾斜，归零 `--holo-rx` / `--holo-ry` / `--holo-px` / `--holo-py` 并平放曲面双翼、网格、弧轨与破框立绘层（`transform: none !important`），呈现静态清晰全息图。

## 4. 拟复用模块与硬性工程红线
- **核心复用**：`src/cdp/host-telemetry-deck-runtime.mjs`、`src/cdp/theme/canvas-perf-helpers.mjs`、`src/cdp/theme/overlay-motion-tokens.mjs`、`src/theme/widget-store.mjs`、`widgets/registry.json`、`src/server/ui/theme-workshop.js`。
- **必须遵守**：层级统一用 `--gk-z-*`、禁裸 `transition: all`、禁 `cursor: grab/grabbing`、可滚浮层配 `overscroll-behavior: contain`、Canvas `DPR <= 2` / `dt <= 0.05s` / 隐藏暂停 `rAF` / 禁热循环 `ctx.shadowBlur` / 对象池 O(1) 交换弹出禁 `.splice`、文案去浮夸（遵循 `AGENTS.md` 第 2 节实测口径纪律，禁用未经实测的数值与空洞营销词）、严禁碰 `main` 分支，交付前通过 `npm run build` 与全量 `npm test`。
