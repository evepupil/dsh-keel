---
name: keel-doc-prune
description: Reconcile Keel project documentation after implementation or commit.
---

# 文档修剪

提交后检查 docs/、roadmap、模块设计文档、review 记录和 .keel/agents/ 摘要。

1. 从 commit、代码、测试和 agent 摘要收集新增决定、新进度和实现边界。
2. 把架构、实现细节和技术取舍放进对应模块文档；roadmap 只写里程碑状态、依赖、退出标准和入口。
3. 删除重复、过期、被推翻或与当前代码冲突的内容。
4. 检查 roadmap 到模块文档、模块文档回 roadmap 的双向链接。
5. 发现产品语义冲突时记录并交主 agent，不自行改业务决定。

文档修剪负责同步和去重，不负责创造新的产品方向。
