---
description: 查看或更新 agent 名册
argument-hint: [list | update <agent>]
---

管理 `.cadence/agents/` 名册。

- 无参数或 `list`：读所有 `.cadence/agents/*.md`，按 schema 汇总成一张表（名字 · 职责 · 代码范围 · 状态 · 基准 commit · 新鲜度）。读的时候核对每个 agent 的 `code-hash` 对应的代码范围当前有没有动过，标 stale。
- `update <agent>`：把指定 agent 的摘要更新到当前真实状态（最近工作、基准 commit、code-hash、状态、未解决事项、适合/不适合接什么）。

记住：摘要用于导航，代码和文档才是事实。
