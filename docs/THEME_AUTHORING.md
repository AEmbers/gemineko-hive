# Gemineko Hive 主题与单控件创作指南

**Gemineko Hive（基米窝）** 不只是一套皮肤，更是面向 **Google Antigravity** 的开源主题与控件生态引擎。任何创作者都可以打包自己的全局主题包（`.gemineko-theme.json` / `GHIVE1:` 口令）或控件商店单控件包（`.gemineko-widget.json` / `GWIDGET1:` 口令），通过本机文件、GitHub 链接分享，或投稿收录进官方商店目录 [`themes/registry.json`](../themes/registry.json) / [`widgets/registry.json`](../widgets/registry.json)。

## 1. 最快制作方式（零手写）

1. 打开侧边栏 **🏪 主题商店 → 🎨 精细工坊**，调整基底配色、角色强调色、光效浓度与圆角（亦可直接让 **Theme Studio MCP** 根据自然语言或参考图实时调配 14 个原子化 CSS 控件与 14 大交互槽位）。
2. 切回 **🏪 主题商店**，在底部打包导出区填写你的主题名称与作者名，即可一键复制 **`GHIVE1:...` 皮肤口令** 或导出 `.gemineko-theme.json`。
3. 导出后的 JSON 文件自带 `schemaVersion: 1` 及完整 `tokens` / `aurora` / `accent` / `controls` 结构，可直接微调 `customCss` 并分享给朋友导入。

## 2. 主题包标准 Schema (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "id": "kyoto-sakura-glass",
  "name": "京都樱吹雪 · 光学玻璃",
  "version": "1.0.0",
  "scheme": "light",
  "author": {
    "name": "AEmbers",
    "url": "https://github.com/AEmbers"
  },
  "license": "MITNC-1.0",
  "description": "纯白画布衬托樱粉霓虹流光与轻雾玻璃层次。",
  "tags": ["浅色", "樱粉", "光学玻璃"],
  "swatches": ["#FFFFFF", "#F472B6", "#FB7185", "#A855F7"],
  "basePreset": "nebula-day",
  "themeIntensity": "optical-neko",
  "tokens": {
    "--gk-role-primary": "#EC4899",
    "--gk-role-accent2": "#A855F7",
    "--gk-role-accent3": "#38BDF8"
  },
  "aurora": [
    "rgba(244, 114, 182, 0.28)",
    "rgba(168, 85, 247, 0.22)",
    "rgba(56, 189, 248, 0.16)"
  ],
  "accent": {
    "primary": "#EC4899",
    "accent2": "#A855F7",
    "accent3": "#38BDF8",
    "glow": "rgba(236, 72, 153, 0.34)",
    "gradient": "linear-gradient(120deg, #f472b6, #ec4899, #a855f7, #38bdf8)"
  },
  "customCss": "html[data-gk-pack=\"kyoto-sakura-glass\"] .surface-composer-card { box-shadow: 0 12px 32px -12px rgba(236,72,153,0.22); }",
  "watermarkText": "Kyoto Sakura · by AEmbers",
  "homepage": "https://github.com/AEmbers/gemineko-hive"
}
```

### 安全校验边界

- `id` 仅允许 `a-z`、`0-9` 和 `-`（长度 `2~48`，保留 `official-gemineko` 给官方默认包）。
- `tokens` 的键名必须以 `--` 开头，值禁止包含 `;`、`{`、`}`、`</style`、`javascript:`、`expression(` 或 `@import`。
- `customCss` 上限 `12 KB`，引擎会自动剥离 `@import`、`javascript:`、`expression(`、`behavior:`、`-moz-binding`、`</style`、`data-has-browser-hole` 以及非 `https://` 的 `url(...)`。
- 从网络 URL 安装时仅放行 `https://raw.githubusercontent.com`、`https://gist.githubusercontent.com` 及 `https://github.com/.../blob/...`（自动转换为 Raw 地址）。

## 3. 提交收录到官方社区商店

- **方式 A（Issue 投稿）**：使用 [主题商店投稿模板](https://github.com/AEmbers/gemineko-hive/issues/new?template=theme-submission.yml&labels=theme-submission) 贴出 JSON 与预览截图（或直接调用 Theme Studio MCP 的 `theme_studio_submit_to_wall`）。
- **方式 B（Pull Request）**：Fork `AEmbers/gemineko-hive`，将你的主题对象追加到 `themes/registry.json` 的 `themes` 数组后发起 PR。

## 4. 控件商店单控件开发与 `GWIDGET1:` 口令发布指南

除全局主题包外，**🧩 控件商店（Widget Store）** 支持针对任意单个交互槽位制作并发布独立单控件包（Schema v1，`.gemineko-widget.json`），支持跨主题自由混搭与深浅色双态自适配。

### 4.1 14 大开放槽位 ID 与支持渲染器（`WIDGET_SLOT_CATALOG`）

| 槽位 ID (`slot`) | 槽位名称 | 默认包 ID (`defaultPackId`) | 支持渲染器 (`allowedRenderers`) |
| --- | --- | --- | --- |
| `model-selector` | 🤖 模型选择器 | `official-ms-character-roster` | `character-roster`, `element-matrix`, `galaxy-map`, `prism-fan`, `custom-css`, `native` |
| `reasoning-control` | ✧ 推理档位仪 | `official-rc-constellation` | `constellation`, `astrolabe-arc`, `gravity-core`, `crystal-array`, `custom-css`, `native` |
| `telemetry-deck` | 📊 全息数据观测台 | `official-td-holo-cone` | `holo-cone`, `holo-prism`, `holo-nebula`, `archive-console`, `custom-css`, `native` |
| `turn-navigator` | 🧭 轮次导航栏 | `official-nav-prism-capsule` | `prism-capsule`, `subtle-tint`, `minimal-line`, `custom-css`, `native` |
| `thinking-card` | 💭 思考折叠卡 | `official-tc-astral-ribbon` | `astral-ribbon`, `crystal-vault`, `terminal-log`, `custom-css`, `native` |
| `home-emblem` | 💎 首页星钻图腾 | `official-he-cat-crystal` | `cat-crystal`, `orbital-halo`, `minimal-crest`, `custom-css`, `native` |
| `chrome-controls` | 🎛️ 外框微控件 | `native` | `micro-crystal`, `custom-css`, `native` |
| `composer-dock` | 🐱 输入栏小猫 | `official-dock-classic` | `classic-dock`, `mini-cat`, `custom-css`, `native` |
| `inline-cat` | 🐾 行内活跃小猫 | `official-ic-sprite-badge` | `sprite-badge`, `minimal-avatar`, `custom-css`, `native` |
| `home-stage` | 🎭 首页迎宾舞台 | `official-hs-five-cats` | `five-cats`, `compact-roster`, `custom-css`, `native` |
| `corner-watermark` | 🌸 角落立绘水印 | `official-wm-crest-sprite` | `crest-sprite`, `heroic-live`, `crest-only`, `custom-css`, `native` |
| `ask-stage` | ❓ 提问沉思舞台 | `official-as-ponder-stage` | `ponder-stage`, `compact-bubble`, `custom-css`, `native` |
| `startup-stage` | 🌌 开屏启动立绘 | `official-ss-starlight-sketch` | `starlight-sketch`, `quick-flash`, `custom-css`, `native` |
| `voice-pack` | 🎙️ 哈基米语音包 | `official-vp-full-cast` | `full-cast`, `interactive-only`, `subtitle-only`, `custom-audio`, `custom-css`, `native` |

### 4.2 单控件包标准 Schema (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "kind": "widget-pack",
  "id": "neon-aurora-thinking-card",
  "slot": "thinking-card",
  "name": "极光星轨思考卡",
  "version": "1.0.0",
  "scheme": "auto",
  "renderer": "astral-ribbon",
  "author": {
    "name": "YourName",
    "url": "https://github.com/yourname"
  },
  "license": "MITNC-1.0",
  "description": "在星轨流光思考卡基础上强化霓虹青紫渐变边框与深浅双态高光。",
  "tags": ["思考卡", "霓虹", "双态自适配"],
  "swatches": ["#38BDF8", "#8B5CF6", "#EC4899"],
  "tokens": {
    "--gk-thinking-accent": "#38BDF8"
  },
  "customCss": "",
  "darkCss": "",
  "lightCss": "",
  "options": {}
}
```

### 4.3 安全消毒规范与校验边界（`sanitizeWidgetPack`）

- **`id` 约束**：仅允许 `2~56` 位小写字母、数字或连字符（`^[a-z0-9][a-z0-9-]{1,55}$`），不可为 `native`，且不可占用官方内置保留 ID（`OFFICIAL_BUILTIN_WIDGET_IDS`）。
- **`slot` 与 `renderer`**：`slot` 必须命中上述 14 大槽位之一；`renderer` 若未命中该槽位 `allowedRenderers`（或传入 `native`），将安全回退至该槽位首个官方渲染器并输出 warning。
- **`tokens` 与 CSS 消毒**：`tokens` 键名须以 `--` 开头；`customCss`、`darkCss`、`lightCss` 与 `tokens` 值统一经过 `sanitizeCustomCss()` / `isSafeTokenOrCssValue()` 消毒，自动剥离 `@import`、`javascript:`、`expression(`、`behavior:`、`-moz-binding`、`</style`、`data-has-browser-hole` 及非 `https://` 的 `url(...)`。
- **`options` 白名单（最多 16 项）**：
  - `audioBaseUrl`：仅允许无凭据 `https://` URL（长度 `<= 220` 字符）；
  - `volumeScale`：自动钳位至 `0.1 ~ 1.5`；
  - 其余键值仅允许布尔值、有限数值（`-10000 ~ 10000`）或清理换行控制符后的短字符串（`<= 120` 字符）。
- **体积与网络上限**：远程拉取单控件 JSON 上限为 `192 KB`（仅放行 GitHub / Gist HTTPS 域名）；`GWIDGET1:` 口令解压后上限为 `48 KB`。

### 4.4 `GWIDGET1:` 口令导出与导入路径

1. **导出分享**：在 **基米窝 → 🧩 控件商店** 点击任意控件的分享按钮，或调用 Theme Studio MCP 工具 `theme_studio_export_widget_share`，即可生成 `GWIDGET1:...` 分享口令与 `.gemineko-widget.json` 文件。
2. **校验调试**：可通过 MCP 工具 `theme_studio_validate_widget_pack` 对 JSON 或 `GWIDGET1:` 口令执行预检。
3. **用户导入路径**：打开 **基米窝 → 🧩 控件商店 → 导入控件**，直接粘贴 `GWIDGET1:...` 口令（支持从带中文安利文案的整段聊天中自动提取）、GitHub Raw URL 或导入 `.gemineko-widget.json` 即可 1 秒挂载生效。

## 5. 版权说明

- 主题引擎源码、单控件包与主题 JSON 规范采用 **MIT + NO CLAUDE License (MITNC-1.0)**（SPDX: `LicenseRef-MITNC-1.0`，源码开源可用且排除 Anthropic / Claude）；
- 仓库 `assets/` 下内置原创哈基米立绘、3D 晶体图标与角色视觉素材采用 **CC BY-NC-SA 4.0**（署名非商用禁止倒卖）。
