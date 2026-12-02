# 需求验收契约：立绘挂件自由拖动、双层磁吸与十字对齐线

- **日期**：2026-12-02
- **分支**：`feat/holographic-telemetry-deck`（严禁直接提交至 `main`）
- **核心复用组件与模块**：
  - `src/cdp/host-injector.mjs`（`#gemineko-cdp-composer-dock` 停靠定位引擎与点击交互）
  - `src/theme/host-theme-config.mjs`、`src/cdp/theme/theme-config-state.mjs`、`src/theme/gemineko-runtime.js`（`dock` 配置 Schema、校验与双端持久化）
  - `src/cdp/theme/theme-bridge-interactions.mjs`（`#gemineko-dock-minibar` 快切浮条与 `#gemineko-context-menu` 右键菜单）
  - `src/cdp/theme/overlay-motion-tokens.mjs`（`--gk-z-*` 层级 Token、`prefers-reduced-motion` 动效约束）
  - `src/theme/theme-workshop.js`（侧边栏「🐱 小猫停靠与大小」控制区）

## 1. 拖动范围与智能锚定规则

1. **全窗口自由拖动**：按住 `.gk-dock-cat` 或 `.gk-dock-badge` 非按钮空白区域（排除 `button`/`input`/`a`）均可整体拖动 `#gemineko-cdp-composer-dock`。
2. **智能双模式锚定**：
   - **输入框贴靠模式（`anchor: 'composer'`）**：当松手位置贴近输入框上沿（默认停靠线附近，垂直贴靠或吸附到输入框左/中/右沿与顶边）时，记录相对输入框的水平/垂直偏移（`offsetX` / `offsetY`），输入框增高/缩短或侧边栏折叠引起宽度变化时自动随输入框同步位移，始终做视口防出界限位。
   - **视口象限锚定模式（`anchor: 'viewport'`）**：拖离输入框区域后，自动按落点所属象限记录到最近视口边缘的边距（`edgeX: 'left' | 'right'`、`edgeY: 'top' | 'bottom'`、`marginX`、`marginY`），窗口缩放时保持在对应象限边缘不漂移、不出界。
   - **默认归位模式（`anchor: 'default'`）**：即既有行为，贴靠输入框左上或右上沿（跟随 `dock.side`）。
3. **靠右自动翻边**：无论当前是默认态还是拖动中/松手后，当挂件中心或右边界进入右半区 / 靠近窗口或输入框右沿（会压迫右侧边界）时，自动切换 `is-right` 使状态胶囊翻转至小猫左侧（反之翻回右侧）；胶囊折叠箭头的方向（`‹`/`›`）同步镜像，保证状态胶囊不被右边缘挤扁。
4. **关联浮层联动**：拖动过程中及落位后，头顶气泡（`theme-effects-bubbles.mjs`）、收工贴纸（`host-meme-runtime.mjs`）、推理星穹避让（`host-model-reasoning-runtime.mjs`）自动按最新坐标对齐或避让，不残留旧位置。

## 2. 双层磁吸与十字辅助线（治愈强迫症）

1. **静止零干扰，拖动淡入**：仅在超过 `6px` 拖拽阈值进入拖拽态后淡入全屏轻透辅助层（使用 `--gk-z-*` Token，`pointer-events: none`）；松手或 `Esc` 取消后立即平滑淡出并清理。
2. **第一优先级 — 关键结构线强磁吸（阈值 `<= 10px`）**：
   - 水平方向：输入框左沿（+12px 标准边距）、输入框水平中线、输入框右沿（-12px 标准边距）、对话主区/视口水平中心线、视口左右安全边距（`16px`）。
   - 垂直方向：输入框顶边标准停靠线（`r.top - dockH - 2`）、视口水平中线、视口上下安全边距（`48px` / `16px`）。
   - 触发强磁吸时：亮起主题强调色高亮对齐参考线（穿透视口或锚定框的十字线）+ 精简吸附标签（如 `输入栏左沿`、`居中`、`输入栏上沿`），并吸附锁定到精确像素。
3. **第二优先级 — `16px` 均匀像素网格兜底**：
   - 未命中结构关键线时，拖动背景展示轻透 `16px` 点阵/细网格 + 跟随挂件的淡色十字准星线，自动吸附至 `16px` 网格节点，并附轻量坐标/吸附提示徽标（显示当前吸附状态、坐标与 `Alt 微调 · Esc 取消` 提示）。
4. **精细微调逃生阀**：拖动期间按住 `Alt` 键临时关闭全部磁吸（含结构线与 `16px` 网格），切为 `1px` 自由定位，徽标提示「自由微调」；松开 `Alt` 立即恢复磁吸。
5. **减弱动态降级**：`@media (prefers-reduced-motion: reduce)` 下禁用辅助层与回弹过渡动画，保持直接即时响应。

## 3. 防误触、锁定、归位与持久化四态

1. **6px 位移防误触**：`pointerdown` 后累计位移 `< 6px` 松手视为普通点击，完整保留「单击摸头 💖」「连点 5 次捅基米窝」「展开/收起胶囊」「点 🎨 打开快切条」；位移 `>= 6px` 进入拖动并阻止本次 `click` 冒泡触发摸头。
2. **拖动取消与异常四态**：
   - 按 `Esc`、窗口失焦（`blur`）或 `pointercancel` 时，安全取消本次拖动、恢复拖前位置并撤除辅助层，不残留脏 DOM / 粘连指针捕获；
   - 输入框暂不可见（如首页舞台 / 模态遮挡）时正常隐藏挂件，不可触发游离网格；
   - 窗口缩到极小尺寸时自动夹紧到可见安全区内，防止挂件丢失。
3. **一键归位与位置锁定（零胶囊增宽）**：
   - **右键挂件**：弹出紧凑上下文菜单（复用 `#gemineko-context-menu` 风格），含 `🔒 锁定当前位置 / 🔓 解锁自由拖动` 与 `↺ 归位到默认停靠`；
   - **🎨 主窗口快切条**（`#gemineko-dock-minibar`）与 **侧边栏工坊「🐱 小猫停靠与大小」**：同步提供 `🔒 锁定位置` 开关与 `↺ 归位默认` 按钮；
   - 点击工坊中的 `⬅ 输入框左侧` / `输入框右侧 ➡` 时自动清除自定义偏移并归位到对应侧；
   - 锁定态下按住挂件不会触发拖拽，保留全部点击摸头体验（可在右键/快切/工坊随时解锁）。
4. **跨重启与多端持久化**：扩展 `dock` 配置字段（含 `locked`、`position` 结构，完整前向兼容旧配置，缺省即 `anchor: 'default'`），同步写入 `localStorage('gemineko_host_dock_v1')` 与后端 `host-theme-config`（`persistPatch`），重启 Antigravity 与切换会话后保持落点。

## 4. 质量与测试验收红线

- 遵守 `AGENTS.md` 浮层动效红线：`--gk-z-*` 语义 Token、仅合成友好属性过渡、禁裸 `transition: all`、支持 `prefers-reduced-motion`。
- 纯几何计算（双层磁吸算法、关键参考线生成、自动翻边判定、锚定坐标编解码与视口夹紧）抽离为独立可单测模块，补充完整单元测试，全量 `npm test` 绿灯。
