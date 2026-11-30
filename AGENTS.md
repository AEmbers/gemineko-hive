# Gemineko Hive 开发仓库工作流规则

> 作用域：`d:\dev\gemineko-hive` 开发仓库常驻规则，优先级高于全局默认同步推送习惯。

## 1. 严禁直接提交或推送到 `main` 主分支

1. **任何代码、素材、脚本或文档改动必须先建分支**：
   - 开始开发、重构、修 Bug 或调优前，**必须先从 `main` 切出独立分支**（如 `feat/<slug>`、`fix/<slug>`、`chore/<slug>`），严禁在 `main` 分支上直接 `git commit` 或 `git push origin main`。
   - 阶段性同步备份时，仅推送到当前开发分支（如 `git push -u origin feat/<slug>`），绝不提前合入 `main`。
2. **先本地部署实测验收，再由用户明示合并**：
   - 功能完成后，优先运行 `npm run build`、`npm test` 及按需通过 `scripts/install-local.ps1` 部署到本机插件目录供用户实机预览验收。
   - **只有经过用户明确确认“可以合并 / 发布到主分支”后**，才允许将开发分支合并进 `main`、推送 `origin/main` 或打 Release Tag。
3. **禁止绕过保护**：
   - 严禁未经用户明确指令对 `main` 执行 `git push --force` 或强行改写远端主分支历史。
