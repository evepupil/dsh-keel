# keel-code Roadmap

记录项目目标、里程碑、依赖、状态与退出标准。细节进模块设计文档，这里只留一句话进度和文档入口。

## 目标

把一整套开发方法论焊进 agent 引擎，做成「柔性 agent 使用 + 刚性开发质量流程」的工具，**抬高产出下限**：结构干净、前端不丑、可扩展、可上线，且大幅降低人工监督、纠偏、返工成本。

> 产品级设计（定位、agent 体系、闭环、强制层、底座演进、spike 报告）归档在 [设计/](设计/README.md)；本表只管里程碑进度。
> **2026-08-15 底座已定**：DeepSeek Harness（dsh）插件包路线，dsh spike 四项验证通过（[设计/08](设计/08-dsh-spike报告.md)）。原「Claude Agent SDK 自研壳 + 自研多 provider」路线作废。落地方案见 [设计/07](设计/07-dsh落地方案.md)。

## 里程碑

| 里程碑 | 目标 | 状态 | 依赖 | 模块文档 | 退出标准 |
|---|---|---|---|---|---|
| [M0](#m0) | Stage 0 配置包：方法论 + 闭环 + 名册 + hooks（Claude Code 载体） | 进行中 | 无 | [方法论与规范](模块设计/方法论与规范.md) · [开发闭环](模块设计/开发闭环.md) · [agent名册](模块设计/agent名册.md) · [强制层hooks](模块设计/强制层hooks.md) | 装进真实项目跑通完整工作流，前端按规范不出 AI 味（等 LangGenix 需求阶段结束） |
| [M1](#m1) | P1 骨架：keel 作为 dsh 插件包（profile + bundle） | 进行中 | dsh spike ✅ | [dsh插件包](模块设计/dsh插件包.md) | 玩具模块走通 design→confirm→implement ✅；guard 真拦真放 ✅；commit 门禁拦截/放行 ✅；cargo 分支待 LangGenix 实测；Anthropic/OpenAI 实测待 key |
| [M1.5](#m15) | Codex 原生插件适配：skills + hooks + 名册 + 提交检查 | 已完成 | M0 | [Codex插件适配](模块设计/Codex插件适配.md) | 插件校验通过；Codex apply_patch guard、SessionStart 名册、提交门禁和提交后文档提醒有行为测试；dsh 专属编排与 UI 明确移除 |
| [M2](#m2) | P2 闭环编排器：implement→review→fix→accept 机械绑定 | 进行中 | M1 | [闭环编排器](模块设计/闭环编排器.md) | 完整闭环跑通 ✅（修复-通过-提交链）；跳过 review 的提交被门禁拒绝 ✅；待决策落档+转述+解锁 ✅（UI 呈现归 M3） |
| [M3](#m3) | P3 可视化：看板 / 批注确认 / 验收 / 待决策 UI 节点 | 进行中 | M2 | [UI节点](模块设计/UI节点.md) | 看板 + review 结果节点用户目验 ✅；剩批注确认 / 验收 / 待决策节点 |
| [M3.5](#m35) | 分发工程：npm 包 + keel CLI | 已完成 | M3 首刀 | [分发CLI](模块设计/分发CLI.md) | `npm i -g` → `keel init` → `keel web` 全新项目端到端 ✅（2026-08-16） |
| [M4](#m4) | P4 并行与扩展：worktree 隔离并行、多项目、上线/运营应用面 | 未开始 | M3 | 待建 | 四支柱全兑现 |

## 阶段说明

### M0
纯 Claude Code 配置（CLAUDE.md / commands / skills / hooks / 名册约定）。已落地并机械验证（commit `8f66bcb` 起）；退出标准（真实项目跑通）等 LangGenix-desktop 需求阶段结束后执行。**M0 转为方法论验证场长期保留**：规范内容在此快速迭代，再平移进 dsh 插件。

### M1
keel-bundle 初版：profile（dsh-base + dsh-web-app + keel-bundle）+ 方法论提示词插件（`ctx.systemPrompt`）+ persona 模板 + 强制层平移（guard-frontend / commit-gate 含 Rust 探测 / lint / doc-prune，走 `tools/*` 事件与 `ctx.tools.guard`）+ 名册事件扩展与查询。开发与验证沿用 spike 场地做法（headless 驱动回归 + Windows 注意事项，见 [设计/08](设计/08-dsh-spike报告.md)）。

### M1.5
Codex 原生插件作为 dsh bundle 的并行适配：迁移可由 Codex skills 和 lifecycle hooks 承载的能力，砍掉 Cordis runtime、自动派生 reviewer、聊天 UI、看板和自定义命令。提交门禁保留项目自有检查；review-pass 指纹改为可选手动桥接，避免缺少 dsh 编排器时锁死新项目。

### M2
闭环编排器：批次上报工具 → reviewer（一次性 + outputSchema）→ 代码内分类路由（确定性修复 / 待决策）→ 原 reviewer 复验 → 提交门禁收口（无 review 通过记录拒绝提交）→ 验收节点。核心 IP 所在。

### M3
`ConversationNodeDefinition` UI 节点：看板（roadmap + review 记录投影）、名册（带过期徽标）、设计批注确认（读 diff → 回显理解 → 冻结）、待决策队列、验收卡片。

### M3.5
npm 包形态 + `keel` CLI（init/web/run/board/status/doctor）：机器级挂载自动确保与自愈，三步上手。已完成（2026-08-16 全新项目端到端验证）。

### M4
多 continuable 子并行 + 沙箱/文件系统提供方指向独立 git worktree + 合并过门禁；多项目；上线/运营阶段应用面。同模块默认串行的规矩不变。
