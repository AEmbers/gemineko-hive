# 需求验收契约：哈基米语音包拆分开放单控件包（`voice-pack` 槽位）

## 1. 目标与架构定位
将 5 角色情境语音、关键词接话、成就/节日播报及彩蛋/开屏声音控制从主题配置硬编码中解耦，拆分为独立开放单控件槽位 **`voice-pack`**（接入 `widgetSlots` / `widgets/registry.json` / `GWIDGET1:` 分享生态），默认启用官方完整语音包，支持一键切换轻声/仅字幕模式或 `native` 彻底静默，并允许社区创作者通过安全 HTTPS `options.audioBaseUrl` 分发自定义二创语音包。

## 2. `voice-pack` 槽位内置包矩阵

| 包 ID | `renderer` | 名称 | 行为语义 |
| :--- | :--- | :--- | :--- |
| `official-vp-full-cast`（默认） | `full-cast` | 🎙️ 5 角色全境语音包（官方默认） | 完整启用事件/关键词/成就/节日/Swarm/彩蛋/开屏语音与双语字幕，深夜自动降音 |
| `official-vp-interactive-only` | `interactive-only` | 🔔 仅互动轻声版 | 拦截被动事件/定时/Swarm 打扰，仅保留主动彩蛋、关键词接话、成就解锁与开屏 |
| `official-vp-subtitle-only` | `subtitle-only` | 💬 仅双语字幕静音版 | 0 音频输出（含彩蛋与开屏静默），保留角色双语字幕气泡 |
| `native`（停用） | `native` | 原生静音 | 彻底静默：不播任何语音/彩蛋/开屏声音，不弹语音字幕，不自动弹窗下载拓展语音包 |

## 3. 安全门禁、社区扩展与兼容红线
1. **社区远程语音包消毒**：`sanitizeWidgetPack` 支持 `options.audioBaseUrl`（仅允许无凭据 `https://` URL，拒绝 `http:`/`javascript:`/`data:`/`file:`，非法值自动剔除并记入 `warnings`）与 `options.volumeScale`（`0.1~1.5`）；远程音频加载失败自动无缝回退本地 `/gemineko-audio/voices/...` 防破音卡死。
2. **0ms 即时闭嘴与双向同步**：切换为 `native` 或 `subtitle-only` 时立刻中断当前在播音频；`widgetSlots['voice-pack']` 与 `voice.enabled` / `easterEggs.soundEnabled` 双向同步，且在 `subtitle-only` 模式下保留字幕显示。
3. **工坊体验闭环**：工坊「🧩 控件包」新增 `🎙️ 语音包` 槽位专属 SVG 预览图与一键停用；精细工坊「8. 5 角色语音」区块增加直达 `voice-pack` 槽位的快捷按钮。
4. **全量验证**：`npm run build`、`npm test` 100% 通过，并新增单测覆盖 `voice-pack` 清洗、HTTPS `audioBaseUrl` 门禁、`createVoiceScheduler` 四模式裁决、旧配置双向同步与 Sidecar API 激活。
