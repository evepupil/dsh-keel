---
name: keel-batch-review
description: Review an implementation batch from a clean read-only perspective and classify findings before acceptance.
---

# 批次 Review

把当前批次当成独立审查任务。先读本批设计文档、需求、git diff、相关测试和项目规范，不继承实现者的自我解释。

## 检查清单

- 设计边界、数据流和关键决策是否真正落地。
- 类型、编译、格式、测试、空值、错误、并发和事务边界。
- 文件职责是否清晰，是否有重复逻辑、隐藏副作用或缺少核心单测。
- 前端是否沿用现有设计系统、token、基础组件、响应式约束和可访问交互。
- 文档、roadmap、模块文档、review 记录和代码是否互相一致。

只报告有证据且需要动作的问题。每条问题写文件位置、影响和修复建议。

## 分类

- 确定性工程问题：答案明确的 bug、测试失败、类型错误、边界缺陷、结构违规或已确认需求的错误实现。修复后重新 review。
- 待决策问题：需求歧义、产品选择、业务流程改变、多个合理方案或验收标准变化。记录到 docs/review/待决策.md，交用户决定，不自行取舍。

如果没有确定性问题，明确写 pass。review 通过后如果项目启用了严格 review-pass 门禁，从已安装插件目录运行 scripts/record-review-pass.mjs，让提交 hook 能核对工作树指纹。
