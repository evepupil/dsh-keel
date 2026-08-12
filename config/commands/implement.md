---
description: 按 $ARGUMENTS 已确认设计分批实现，触发 dev-loop 闭环
argument-hint: <批次描述>
---

实现批次：$ARGUMENTS。

前置检查：
- 对应模块设计文档存在且已 `/confirm` 冻结。没有则停下，先走 design→confirm。
- 前端任务：设计系统（token + 基础组件）已建好。没建好会被 guard-frontend 拦。

执行：
1. 按设计拆出本批可验收范围，只做这批。
2. 实现完，**立即调用 dev-loop skill**——它会强制 review → 确定性修复 → 验收简述。不要直接交用户。
3. 走完闭环，用 `/accept` 给用户验收简述。
