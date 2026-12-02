# 需求验收契约：Gemineko Hive 第 14 号开放控件槽位「数据观测台 (`telemetry-deck`)」× 4 套反套路控件包

## 1. 产品目标与“逆骨”核心理念
- **彻底告别烂大街套路**：拒绝「玻璃液体试管 + 碳黑塑料运维后台」，以 **星穹天文光学 × 5 位哈基米宇宙** 打造第 14 号独立开放控件槽位 `telemetry-deck`（跨主题混搭、深/浅双态自适配、`GWIDGET1:` 分享口令、支持 `native` 一键还原）。
- **默认启用策略**：升级后默认激活主力包 `official-td-astral-orrery`（星穹天体观测台）；所有大看板右上角均内置 **4 枚形态快切键 + `↺ 原生`**，支持不离屏当场热切体验。

## 2. 4 套官方内置控件包（空间形态 × 视觉隐喻全不重样）
1. `official-td-astral-orrery`（**✦ 星穹天体观测台 · 默认主力**，renderer: `astral-orrery`）：
   - **常驻微仪**：发送栏旁「悬浮双轨星核 / 月相盈亏」（外轨荧光弧=5h/周配额余量，内核盈亏=上下文容量，流式输出星尘加速，逼近 85% 压缩线星核跃迁脉冲）。
   - **大看板形态**：点击微仪展开居中「星穹全息大看板」浮层（深空星空 × 浅色液态晶面双态）。
2. `official-td-neko-bridge`（**🐱 哈基米舰桥战报**，renderer: `neko-bridge`）：
   - **常驻微仪**：发送栏旁「星钻猫耳棱镜充能徽章」（折射光面液位，逼近上限猫耳微颤）。
   - **大看板形态**：空白首页直接铺开「哈基米指挥官战报大看板」，进对话后自动收敛为底栏微仪（点击仍可弹大盘）。
3. `official-td-chronograph-hud`（**◎ 星象天文钟 HUD**，renderer: `chronograph-hud`）：
   - **常驻微仪**：折叠态「蓝宝石微型星象陀飞轮双指针」（短针上下文、长针配额）。
   - **大看板形态**：支持一键贴顶或贴侧吸附常驻的「瑞士制表 × 浑天仪光学遥测带 / 战术浮舱」，不遮挡核心代码区。
4. `official-td-archive-console`（**📜 猫窝星穹档案馆**，renderer: `archive-console`）：
   - **常驻微仪**：极简星晶微入口，点击直达 Sidecar 独立「📊 星穹观测台」全屏数据中心（前 3 套大看板顶部亦提供 `↗ 完整档案馆` 跳转按钮）。

## 3. 核心数据指标与独家哈基米杀招（纯本地只读 + 持久化快照）
- **硬核指标全覆盖**：
  1. **5h 滚动配额 + Weekly 周配额双池**：复用 `quota-context-monitor.mjs`（支持 Free/Plus/Pro/Ultra 5x/20x、AI Credits、Gemini / Claude&GPT / Orchestrator 分组、重置倒计时与线性耗尽 ETA 预测），持久化最后一次有效快照至本地防止重启丢失，**严禁未同步时假报 0%**。
  2. **上下文奇点与缓存折射率**：当前会话 `usedTokens / contextLimit`、占比、自动压缩 `checkpointStep` 次数、本轮新增 Token、缓存命中率（`cacheRead / (input + cacheRead)`）与估算省流比例。
  3. **18 周星海活跃图 + 7/14/30 天明细**：用星等发光星阵替代传统 GitHub 绿格子，悬浮查看每日 Token/轮次/缓存率。
- **独家哈基米降维玩法**：
  1. **5 哈基米战队 MVP 出勤榜**：统计 Neon / Hydrogen / Carbon / Claude / GPT 各自调用轮次、Token 占比与工具偏好，标注本周劳模 MVP。
  2. **当前猫娘实时毒舌/夸夸战报点评**：随当前活跃角色、缓存命中率与配额/上下文状态动态切换简短高情商文案。
  3. **一键生成「哈基米算力战报晒图卡 (PNG)」**：客户端 Canvas 直接导出高颜值星穹战报图（支持一键下载/复制到剪贴板），方便社区晒图。

## 4. 挂载规则、四态边界与复用约束
- **原生共处**：微仪紧贴输入栏工具区独立常驻；若检测到 Antigravity 原生「Context and quota indicator」按钮则视觉柔和接管去重，切换 `native` 时完整无损恢复原生按钮与样式。
- **四态预期**：
  - *加载态*：骨架星辉微光过渡，不阻塞主窗口交互；
  - *空态/未同步配额*：本地上下文/缓存/星海/5猫榜开机秒出；官方 5h/周配额未捕获时清晰显示「待同步 · 点此一键拉取」脉冲态（绝不假报 0%），点击可触发静默采集或引导打开 `Models & Usage` 页并自动回填快照；
  - *高压预警态*：上下文 ≥85% 或配额 `low` 时微仪星核/棱镜/指针视觉脉动预警，联动现有语音/状态系统；
  - *异常/断连态*：Sidecar 聚合接口超时或不可达时，优雅回退至最近本地缓存快照并显示离线星标提示，不抛未捕获异常、不污染宿主 DOM、不破坏浏览器空洞（`data-has-browser-hole`）与同源 SSE 连接池上限。
- **复用清单**：复用 `src/theme/widget-store.mjs`、`widgets/registry.json`、`src/theme/host-theme-config.mjs`、`src/theme/quota-context-monitor.mjs`、`src/activity-tracker.mjs`、`src/cdp/theme/theme-widget-slots.mjs`、`src/theme/theme-workshop.js`、`src/sidecar/server.mjs`、`src/mcp/theme-studio-server.mjs`，新增模块化 `src/telemetry/`（后端聚合）与 `src/cdp/host-telemetry-deck-runtime.mjs`（主窗口 4 套渲染器 + PNG 战报卡生成器）。
