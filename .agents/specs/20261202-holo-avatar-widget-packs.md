# 需求验收契约：裸眼 3D 全息数据观测台专属「星轨光雕」5 角色全息像

> 日期：2026-12-02｜分支：`feat/holographic-telemetry-deck`｜范围：全息数据观测台（`telemetry-deck`）5 角色专属纯光学星轨光雕全息立绘、`?pack=holo` 双通道静态路由与暗/浅色光学混合渲染

## 1. 设计收敛原则
- 告别在全息光束中插入伴侣台实色/半实色彩图立绘的违和感，**统一采用纯光学「星轨光雕」发光线稿风格**，保持控件商店简洁的 14 槽位架构零冗余。
- 5 位角色全套定制专属激光色与招牌动作剪影（统一 `512×768` 2:3 竖幅 RGBA 透明底，四角 `alpha=0`）：
  1. `assets/sprites/holo/neon.png`：氖基米（青蓝 + 极光紫，高侧马尾 + 指尖托四芒星轨）
  2. `assets/sprites/holo/hydrogen.png`：氢基米（冰青 + 星蓝，全息激光太刀居合拔刀架势）
  3. `assets/sprites/holo/carbon.png`：碳基米（深海蓝 + 曜石靛，双手碳晶巨剑侧举战姿）
  4. `assets/sprites/holo/claude.png`：克劳德（暖琥珀橙 + 鎏金，纯人类少女无兽耳/尾，自动翻页魔法书 + 标准剑指施法）
  5. `assets/sprites/holo/gpt.png`：GPT 小龙（赛博翠绿 + 薄荷青，巨型晶面龙翼大张 + 激光龙爪起手势）

## 2. 路由与光学融合约定
- Sidecar `server.mjs` 与离线 `host-asar-patcher.mjs` 均支持 `/gemineko-sprites/<role>-holo.png?pack=holo&q=512`，优先命中 `assets/sprites/holo/<role>.png`，缺失时回退 `assets/sprites/holo/neon.png`（绝不退回伴侣台普通立绘）。
- 暗色模式采用 `mix-blend-mode: screen` 滤色透背 + 随当前角色 `--ha-c1` / `--ha-c2` 动态变化的双色激光色散光晕 + 细扫描光带；浅色模式自动切换高对比深色线雕保证清晰可读；`holo-prism` 右下角小虚影同步使用同套 2:3 全息像。
- 面板保留无顶栏纯净外观，立绘底部微标旁提供极简 `◌` 纯光学切换键（隐藏后在底弧右端保留 `✦ 星轨全息` 一键唤回）。
