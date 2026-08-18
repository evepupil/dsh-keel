---
name: keel-implement
description: Implement an approved Keel design in small verifiable batches with review and acceptance.
---

# 实现闭环

进入实现前，确认模块设计存在且已经得到用户确认。前端任务还要确认设计系统 token 和基础组件已经存在；否则先做基础设施。

## 每批执行

1. 明确本批业务结果、代码范围、验证命令和边界。
2. 先实现共享基础设施，再实现依赖它的业务逻辑。
3. 为核心纯函数、use case、repository、状态计算等逻辑补单测；纯展示层不为了覆盖率写单测。
4. 运行本批最小验证，再运行项目门禁。
5. 调用 keel-batch-review skill 做独立只读 review。确定性工程问题继续修复，产品问题记录为待决策。
6. review 通过后，给用户一段验收简述：完成什么、在哪里看、预期是什么、没有做什么。

不要因为“代码已经写完”就跳过 review，也不要把编译通过当成用户验收。review 之后如果代码又变了，严格 review-pass 必须重新记录。

## Codex 里的限制

Codex 插件不提供 dsh 的 keel_batch_report 自动编排器，也不自动派生 reviewer。闭环靠本 skill、Codex 的 review 能力、仓库中的 review 记录和提交 hook 共同完成。
