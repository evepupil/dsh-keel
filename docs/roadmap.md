# cadence-code Roadmap

记录项目目标、里程碑、依赖、状态与退出标准。细节进模块设计文档，这里只留一句话进度和文档入口。

## 目标

把 Claude Code 改造成「柔性 agent 使用 + 刚性开发质量流程」的工具。用配置层把开发方法论焊死，抬高产出下限：结构干净、前端不丑、可扩展、可上线，且大幅降低人工监督、纠偏、返工成本。

> 产品级设计（定位、agent 体系、闭环、强制层、底座演进）归档在 [设计/](设计/README.md)；本表只管里程碑进度。

## 里程碑

| 里程碑 | 目标 | 状态 | 依赖 | 模块文档 | 退出标准 |
|---|---|---|---|---|---|
| [M0](#m0) | Stage 0 配置包：方法论 + 开发闭环 + agent 名册 + hooks 强制层 | 进行中 | 无 | [方法论与规范](模块设计/方法论与规范.md) · [开发闭环](模块设计/开发闭环.md) · [agent名册](模块设计/agent名册.md) · [强制层hooks](模块设计/强制层hooks.md) | 能装进任意项目，跑通 讨论需求→模块设计→确认设计→分批实现→review→修复→用户验收；前端按规范不出 AI 味 |
| [M1](#m1) | GUI 外壳 + 名册服务（基于 Claude Agent SDK） | 未开始 | M0 | 待建 | 用户可显式进入任意 agent 会话；可视化看板；文档批注确认交互 |
| [M2](#m2) | 多 provider（OpenAI chat/responses + Anthropic messages） | 未开始 | M1 | 待建 | 同一套工作流在 Claude 与 OpenAI 模型上都能驱动 |

## 阶段说明

### M0
用纯 Claude Code 配置（CLAUDE.md / commands / skills / hooks / 名册约定）实现完整工作流和强制层。Claude-only、CLI-only。目的是在最便宜的形态下验证「方法论真能抬下限」。详见各模块文档。

### M1
基于 Claude Agent SDK 做 GUI 外壳 + Agent 名册服务（MCP）。补齐 Stage 0 给不了的：用户显式进入任意 agent 会话、可视化看板、文档批注确认。仍 Claude-only。

**2026-08-15 起评估改道**：以 DeepSeek Harness（dsh）为底座，M1+M2 合并为「cadence-code = dsh 插件包」，大半工作量由引擎承担。是否改写待 spike 验证后拍板，见 [设计/05-底座演进与dsh评估](设计/05-底座演进与dsh评估.md)。

### M2
加 provider 抽象，让 OpenAI chat/responses 也能驱动同一套工作流。最贵、最不差异化的部分，最后做。（若走 dsh：由 `ctx.llm` 适配器注册表承担，此里程碑大概率并入上述改道方案。）
