# Gemineko Hive 开发仓库工作流规则

> 作用域：本仓库根作用域常驻规则，优先级高于全局默认同步推送习惯。

## 1. 严禁直接提交或推送到 `main` 主分支

1. **任何代码、素材、脚本或文档改动必须先建分支**：
   - 开始开发、重构、修 Bug 或调优前，**必须先从 `main` 切出独立分支**（如 `feat/<slug>`、`fix/<slug>`、`chore/<slug>`），严禁在 `main` 分支上直接 `git commit` 或 `git push origin main`。
   - 阶段性同步备份时，仅推送到当前开发分支（如 `git push -u origin feat/<slug>`），绝不提前合入 `main`。
2. **先本地部署实测验收，再由用户明示合并**：
   - 功能完成后，优先运行 `npm run build`、`npm test` 及按需通过 `scripts/install-local.ps1` 部署到本机插件目录供用户实机预览验收。
   - **只有经过用户明确确认“可以合并 / 发布到主分支”后**，才允许将开发分支合并进 `main`、推送 `origin/main` 或打 Release Tag。
3. **禁止绕过保护**：
   - 严禁未经用户明确指令对 `main` 执行 `git push --force` 或强行改写远端主分支历史。

## 2. 对外文案去浮夸与实测口径纪律

1. **禁止未经实测的数字与空洞营销词**：
   - 撰写或修改 `README.md`、`CHANGELOG.md`、GitHub Release Notes、`plugin.json` 描述及社区发帖文案时，**严禁使用未经实测的夸张数值**（如 `0ms`、`绝对`、`零延迟`、`100% 无感`）以及空洞堆砌的营销形容词（如 `旗舰`、`高定`、`剧场级`、`高保真`、`全链路闭环`）。
   - 凡涉及性能、耗时、体积或兼容范围的表述，必须基于实测数据或客观机制（如「首帧无闪屏」「按需懒加载」「`<2MB` 状态检查内存」）。
2. **先讲人话与边界，克制呈现赞助信息**：
   - `README.md` 优先清晰交代三件事：**它能干什么、怎么装、出问题怎么还原**；社区安利帖优先讲真实体验，不直接搬运技术文档黑话。
   - 赞助码、交流群与定制信息统一收纳至折叠区或次级位置，不抢占首屏，且明确标注开源与非商用素材边界。
3. **发布前硬门禁**：
   - 任何版本发布前必须确保 `package.json`、`plugin.json`、`agy-market.json`、`BRAND_META.version` 四方版本号严格一致，且 GitHub Actions CI（构建、`dist/` 同步与全量单测）全部绿灯。

## 3. 浮层交互与动效工程红线

> 完整规范、Token 表与原生代码范例见 [docs/overlay-motion-guide.md](docs/overlay-motion-guide.md)。

1. **层级必须走 `--gk-z-*` 语义 Token**：
   - 宿主注入与侧边栏浮层统一引用 `--gk-z-drawer` / `--gk-z-popover` / `--gk-z-tooltip` / `--gk-z-toast` / `--gk-z-modal` / `--gk-z-stage`（允许附带对应默认数值作为 `var(..., fallback)`），严禁裸写 `99999` 或 `2147483647`。
2. **交互动效只动合成友好属性，禁裸 `transition: all`**：
   - 常规交互动画仅作用于 `transform` 与 `opacity`（可配合颜色/阴影微调），禁止裸写 `transition: all` 或对 `width`/`height` 做高频布局过渡；时长控制在 `160~280ms`（上限 `500ms`），折叠区优先使用 `grid-template-rows: 0fr -> 1fr`。
3. **Toast 须支持 `pauseOnHover` 与退场过渡**：
   - 自动关闭通知必须支持鼠标悬停暂停倒计时、离开恢复剩余时长，并在退场过渡（如 WAAPI `animate`）结束后再移除 DOM；Tooltip 须配 `250~300ms` 的 `openDelay` 与视口避让。
4. **滚动隔离与 Modal 焦点闭环**：
   - 抽屉（Drawer）与可滚浮层必配 `overscroll-behavior: contain` 防止滚动穿透；模态框（Modal）仅用于高危确认或强阻断交互，必配 `Esc` 关闭、打开时 `trapFocus` 锁定焦点与关闭时 `restoreFocus` 还原焦点。
5. **减弱动态降级强制覆盖**：
   - 所有新增 CSS 动效与 JS/WAAPI 动画必须配套 `@media (prefers-reduced-motion: reduce)` 降级逻辑。
