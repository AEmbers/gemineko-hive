# 需求验收契约：星穹飒影伴侣台控件包（`composer-dock` / `heroic-dock`）

## 1. 目标定位
以最终精修版飒系哈基米（`C:\Users\Administrator\Downloads\gpt-neon-hair-10-cool-fixed.png`）为画风与人物基准，在 `composer-dock`（输入栏小猫）槽位新增一款官方内置单控件包 **`official-dock-heroic`（`renderer: "heroic-dock"`，名称：「星穹飒影伴侣台」）**，与默认萌化版「经典小猫伴侣台（`official-dock-classic`）」并列，支持 0ms 一键互切。

## 2. 立绘资产矩阵（轻量快速版：10 张全透明 RGBA PNG，全身飒姿立绘）
存放目录：`assets/sprites/heroic/`（独立子目录，绝不覆盖原版萌化 `assets/sprites/*.png`）。
全部使用 **GPT 生图（`gpt-sol-worker_gpt-sol-worker-codex` 的 `codex_image_gen`，`model: "gpt-6.2-sol"`）** 基于参考图生成，并经严格透明抠图（四角 alpha=0、脚底贴近画布底缘无白边、统一高挑竖向画幅如 `9:16` / `2:3`）：

- **Neon 完整 6 动作（以 `gpt-neon-hair-10-cool-fixed.png` 为唯一人脸/发型/服饰基准）**：
  1. `neon-idle.png`：直接基于最终精修版 `gpt-neon-hair-10-cool-fixed.png` 精修透明抠图（高侧马尾、单手叉腰、指尖转四芒星、自信小虎牙微笑，全身站在输入栏上沿）。
  2. `neon-thinking.png`：单指轻点下颌/太阳穴、另一手托起悬浮发光星图棱镜，眉梢微挑、运筹帷幄的俊飒全身姿态。
  3. `neon-reading.png`：微侧身单手展开悬浮全息星穹书页/代码光幕、目光锐利专注审视的飒爽全身姿态。
  4. `neon-editing.png`：指尖凌空挥出璀璨光轨代码/星辉笔锋、衣摆与彩尾飒爽飘扬的全身动态姿态。
  5. `neon-running.png`：脚踏虹彩星芒微跃向前冲刺/执掌星穹加速指令、长发与飘带猎猎飞扬的全身飒姿。
  6. `neon-asking.png`：歪头微倾、双指优雅夹起一枚悬浮发光问号星钻、自信挑眉征询的俊飒全身姿态。

- **其余 4 位哈基米标志性飒系全身主立绘（以各自 `assets/triviews/q-*.png` 设定为发色/瞳色/服饰锚点，画风 100% 对齐 `gpt-neon-hair-10-cool-fixed.png`）**：
  7. `hydrogen-heroic.png`（Hydrogen 氢猫娘：飒爽疾风/闪电科技风全身正比立绘）
  8. `carbon-heroic.png`（Carbon 碳猫娘：冷静沉着黑曜晶石御姐/酷飒全身正比立绘）
  9. `claude-heroic.png`（Claude 克劳德猫娘：暖金琥珀优雅知性且利落飒爽的全身正比立绘）
  10. `gpt-heroic.png`（GPT 翠绿极客风自信利落全身正比立绘）

*(运行时回退规则：`heroic` 套装中，若 `hydrogen/carbon/claude/gpt` 请求具体动作如 `hydrogen-thinking.png` 尚未单独绘制，服务端自动优先命中对应角色的 `<role>-heroic.png`，缺失时再回退 `neon-<action>.png` 或默认萌版，确保 0 裂图。)*

## 3. 伴侣台控件包与 UI 交互契约
1. **控件包注册与消毒**：
   - `widgets/registry.json` 新增 `official-dock-heroic`（`slot: "composer-dock"`, `renderer: "heroic-dock"`, `builtin: true`, `official: true`）。
   - `src/theme/widget-store.mjs`：`composer-dock` 的 `allowedRenderers` 新增 `'heroic-dock'`，`OFFICIAL_BUILTIN_WIDGET_IDS` 新增 `'official-dock-heroic'`。
   - 保持 `GWIDGET1:` 口令编解码、导入/导出、深浅双态自适配。
2. **服务端静态精灵路由与分级缩放**：
   - `src/sidecar/server.mjs`：`/gemineko-sprites/<file>` 支持 `?pack=heroic`（安全白名单校验，严禁路径穿越），查找 `assets/sprites/heroic/<file>` → 同角色 `<role>-heroic.png` → `neon-<action>.png` → `neon-idle.png`；分级缩放缓存键区分 `pack` 与 `skin` 防止串图。
   - `scripts/build-bundle.mjs` / `scripts/install-local.ps1` 确保 `assets/sprites/heroic/` 随构建与本地部署正确同步。
3. **主窗口竖长全身比例适配 & 利落棱镜状态胶囊**：
   - `src/cdp/host-injector.mjs` & `src/cdp/host-theme-runtime.mjs`：
     - `composer-dock` 切为 `heroic-dock` 时，`dock` 标记 `data-gk-dock-mode="heroic-dock"`，精灵 URL 自动附加 `&pack=heroic`，切回 `classic-dock` / `mini-cat` 0ms 切回萌版精灵无残影。
     - 竖长全身容器适配：`.gk-dock-cat` 采用高挑竖向比例（例如宽 `calc(var(--gk-dock-cat-size, 100px) * 0.92)`、高 `calc(var(--gk-dock-cat-size, 100px) * 1.56)`，`object-position: center bottom`），让全身立绘长靴稳踩输入栏上沿，不被 1:1 压扁，且 `syncDockPosition` 自动按真实测量高度贴合输入栏上方 `2px`、不压入输入区且不越界。
     - 配套利落棱镜状态胶囊（深色深空星穹棱镜 / 浅色冰透星晶棱镜双态）：锐利切角/冷冽星辉细描边、角色主题光刃左标尺、悬停微光扫频，整体气质与俊飒全身立绘高度统一。
   - `src/theme/theme-workshop.js`：工坊「🧩 控件包」为 `heroic-dock` 提供专属飒系立绘+棱镜胶囊 SVG 缩略图，并支持 0ms 热切预览。

## 4. 验收红线
1. 10 张飒系全身立绘全部视觉审阅通过：画风与 `gpt-neon-hair-10-cool-fixed.png` 高度一致，透明背景干净无白块/白边，脚底自然贴底。
2. `npm run build` 与 `npm test`（含新增单测覆盖 `official-dock-heroic` 清洗、口令编解码、`/gemineko-sprites/?pack=heroic` 路由与回退逻辑）100% 通过。
3. 不得触碰 `main` 分支，所有改动留在当前分支。
