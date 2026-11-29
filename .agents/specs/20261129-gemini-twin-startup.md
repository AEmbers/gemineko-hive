# 需求验收契约：双子化形 × 五美少女齐声恭迎启动动画

## 1. 产品目标
将 Google Antigravity 桌面端的启动动画重制为**「双子化形 × 五美少女齐声恭迎」**：以 Gemini 双子星为核心意象，漫天星点汇聚成双子星流，化形为温柔怀抱首页星钻的双子姐姐，并在定格高潮时响起五位美少女合唱团级齐声迎宾，随后姐姐散作守护星座常驻首页星钻后方，兼顾极高情绪价值、零白屏启动仪式感与低性能自动降级。

## 2. 核心设计决策（已与用户对齐）
- **故事与时间轴（总长约 `3.8s`，60fps）**：
  1. `0.0s–0.5s`｜**漫天星空**：深色夜空淡入，无数星点闪烁（`app.asar` 0ms 强化层首帧占位背景同步统一为深色夜空，与片头第一帧无缝衔接）。
  2. `0.5s–1.5s`｜**双子星流**：漫天星点分作蓝紫与粉金两股流动汇聚，互相环绕旋转。
  3. `1.5s–2.6s`｜**双子化形**：两团炫彩星尘螺旋合并，3000–3600 颗粒子精确落位为温柔垂眼的双子姐姐，蜷曲双手怀抱着现成的首页星钻（睡在里面的妹妹）。
  4. `2.6s–3.0s`｜**定格绽放**：星光高潮与姐姐透明立绘交叉淡入，同步触发迎宾声效与合唱人声。
  5. `3.0s–3.8s`｜**化为星座守护与双轨收尾**：
     - 落在首页且 `#gemineko-home-emblem .gk-he-stage` 可见时：姐姐化为构成其拥抱剪影的星点与星轨退居首页星钻后方，怀中星钻精准缩放飞落到首页 Logo 位置。
     - 落在历史对话页时：姐姐与星钻化作星辰粒子浮散退场。
- **首页常驻守护星座与明暗主题适配**：
  - 仅在首页以约 `15%–25%` 透明度常驻于星钻 Logo 后方，呈环抱守护姿态，星点缓慢闪烁并偶发整体呼吸亮起；进入对话页时淡出，不干扰阅读。
  - 浅色主题下，片头仍保持深色夜空，结束时夜空淡出至浅色界面；浅色首页的守护星座改用蓝紫渐变细星点与星轨。
- **声音仪式感（重做音效 + 二段式 5 美少女迎宾）**：
  - **星辉汇聚音效（`assets/audio/startup-chime.mp3`）**：重做为卡点对齐各阶段的星晶音效（星空高音泠音 → 双星环绕升调 → 化形水晶铃 → 星座余音渐弱）。
  - **第一段｜5 美少女合唱团齐声（`assets/audio/startup-chorus.mp3`）**：定格高潮处由 Neon / Hydrogen / Carbon / Claude / GPT 齐声念「欢迎回家，主人~」；经逐字节拍对齐、弧形立体声摆位（L55 / L25 / C / R25 / R55）、频段避让 EQ 与轻柔空间混响合成为内置单文件。
  - **第二段｜当前角色贴耳接力（`startup-relay/<role>`）**：停顿约 `0.25s` 后由当前选中角色轻声接力专属短句，跨场进入首页时不切断自然播完（手动跳过片头则与音效同步 180ms 淡出）：
    - `neon`：「今天也一起加油喵~」
    - `hydrogen`：「充能百分百，光速起飞啦！」
    - `carbon`：「黑猫已归位，开始今天的征途吧，哼。」
    - `claude`：「先喝口水，再看今天的第一项需求吧。」
    - `gpt`：「白龙已展翼，今天打算写点什么大作？」
  - 声线合成方案：以现有 5 角色 Qwen3-TTS 原版配音为参考，在 Colab 上用 Qwen3-TTS-12Hz-1.7B-Base 声音克隆生成，保证与应用内既有配音音色一致（MiniMax、Gemini 方案均已试听否决）。
- **美术资产**：
  - 双子姐姐立绘（`assets/sprites/startup-twin-sister.png`）：基于用户设定图（蓝粉彩虹渐变长发、猫耳、彩虹大尾、左粉右金异色瞳、凹四角星发卡、白蓝服饰，更成熟温柔、低头垂眼、发丝与衣摆半透明星尘质感），通过 GPT `codex_image_gen` 生成并抠为 1024px 透明背景 PNG。
  - 怀抱的星钻在实现阶段使用现成 `assets/sprites/home-star-gem-{dark,light}.png` 精确叠加覆盖，保证收尾落位无缝。
- **性能档位与交互礼仪**：
  - `standard`：完整版，约 3000–3600 颗粒子，60fps；前 10 帧均值 `< 45fps` 时粒子数自动减半。
  - `subtle`：粒子减半并省略双星环绕阶段，总长约 `2.2s`。
  - `off`：不播片头，首页仅显示静态姐姐星座（不闪烁）。
  - 礼仪与替换策略：任意点击 / `Esc` / `Space` / `Enter` 均在 220ms 内瞬时淡出跳过；直接替换并删除旧「星钻 × 五哈基米」片头实现，沿用现有开关、重播预览、跳过礼仪与双模架构（CDP 渲染 + `app.asar` 0ms 补丁）。

## 3. 拟修改与新增模块
- **素材与生成脚本**：
  - 新增：`scripts/startup-assets/gen-startup-chime.py`、`scripts/startup-assets/build-clone-refs.py`、`scripts/startup-assets/qwen3-tts-clone.py`、`scripts/startup-assets/gen-startup-voices.mjs`、`scripts/startup-assets/mix-startup-chorus.py`
  - 资产更新/新增：`assets/sprites/startup-twin-sister.png`、`assets/audio/startup-chime.mp3`、`assets/audio/startup-chorus.mp3`、`assets/audio/startup-relay/<role>.mp3`
- **运行时与配置/补丁扩展**：
  - `src/cdp/host-startup-runtime.mjs`
  - `src/cdp/host-theme-runtime.mjs`（首页常驻守护星座）
  - `src/startup-asar-patcher.mjs`（`buildZeroMsSplashBlock` 首帧夜空占位统一）
  - `src/theme/voice-catalog.mjs`（新增 `startup-chorus` / `startup-relay`）
  - `tests/gemineko-hive.test.mjs`
