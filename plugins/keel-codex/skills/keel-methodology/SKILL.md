---
name: keel-methodology
description: Use the Keel design-first and quality-first workflow in Codex projects.
---

# Keel 方法论

把本项目的开发方法落到当前 Codex 会话里。方法论负责说明顺序和判断标准，hooks 负责拦截少数高代价错误。

## 工作顺序

1. 先读需求、现有 roadmap、对应模块设计文档和当前代码。
2. 没有模块设计文档时，先产出职责边界、结构数据流、关键决策、验证方式和待扩展项。
3. 用户确认设计后再实现，按可验收批次推进。
4. 每批实现结束后做独立 review，确定性问题修到通过，产品取舍记录为待决策，再给用户验收简述。
5. 提交前运行项目门禁；提交后同步 roadmap、模块文档和 agent 名册。

## 判断原则

- 设计文档、需求、当前代码、测试和 commit 是事实来源；agent 摘要只做导航。
- 按职责拆分目录和文件，避免把多个模块堆进一个文件。
- 严格模式、类型检查、核心业务逻辑单测和错误边界不能省略。
- 纯展示外观不写脆弱的单测，交给人工目验和响应式检查。
- 需求有歧义或出现产品选择时停下来记录待决策，不擅自改变业务含义。
- 前端业务页先有设计系统、token 和基础组件，再进入页面实现；本插件的 guard 会在工具层做最后一道提醒。

## Codex 适配边界

本插件不假设有 Cordis runtime、ctx.tools.register、派生 reviewer、聊天节点或自定义 slash command。需要 reviewer 时使用 Codex 当前会话的 review 能力或本 skill 规定的独立只读检查，并把结果写回仓库事实源。
