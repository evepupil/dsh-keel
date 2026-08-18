---
name: keel-roster
description: Maintain and route work through the project-side .keel/agents roster.
---

# Agent 名册

项目名册位于 .keel/agents/*.md。每个 agent 文件用 frontmatter 记录：

name、role、context-scope、code-range、status、base-commit、code-hash、current-understanding、key-artifacts、recent-work、unresolved、suitable-for、not-suitable-for、summary-version。

会话开始时插件 hook 会注入摘要和新鲜度。摘要用于导航，重新接手工作前仍要读取当前代码、文档和 commit。

## 路由规则

1. 先按标题、摘要和代码范围判断现有 agent 是否匹配。
2. 代码范围自 base-commit 以来发生变化就标记 stale，先重新建立认知。
3. 上下文领域独立时新建 agent 文件，不把无关任务塞进现有 agent。
4. 每批验收或提交后更新最近工作、基准 commit、状态、未解决项和摘要版本。
5. agent 摘要不能替代需求、设计、review 记录或代码。
