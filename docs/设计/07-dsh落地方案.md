# 07 dsh 落地方案

- **定位**：在 DeepSeek Harness（dsh）上实现 cadence-code 的工程方案。状态：方案已采纳，P0 spike 进行中（2026-08-15 启动）。最近更新：2026-08-15。
- 前置阅读：[05-底座演进与dsh评估](05-底座演进与dsh评估.md)（为什么选 dsh、映射表、风险）。

## 总形态

cadence-code = **一个 dsh 插件包（bundle）+ 一个 profile**。用户侧：`dsh --profile cadence web`，浏览器打开即是带方法论的完整工作台。

```
cadence profile
├── dsh-base            引擎地基（模型适配、工具、会话、沙箱、设置、凭据、遥测）
├── dsh-web-app         浏览器界面
└── cadence-bundle      ← 我们写的全部东西（一个包，七八个插件）
```

零改引擎源码。dsh 的扩展哲学是挂插件（注册即副作用、卸载即撤销），破坏性升级时我们的损失面最小。

## 八个组件

| # | 组件 | dsh 落点 | 职责 |
|---|---|---|---|
| 1 | 方法论提示词 | `ctx.systemPrompt` 贡献片段 | base 方法论（M0 的 11 节 CLAUDE.md 平移） |
| 2 | 角色注入 | subagent persona（`{{…}}` 模板变量插值） | 建子 agent 时注入职责段，叠在共享 base 上 |
| 3 | 名册扩展 | 扩展 SessionEventMap + 投影服务 | role / code-range / base-commit / code-hash 持久化进子会话 |
| 4 | 闭环编排器 | 插件 + `ctx.subagents` + `ctx.jobs` | implement→review→fix→accept 的机械绑定 |
| 5 | 强制层 | `tools/pre-execute`、`fs/*` 事件 | guard-frontend / commit 门禁 / lint / 文档修剪提醒 |
| 6 | 新鲜度服务 | 自建服务，挂名册读取与唤醒路径 | code-hash 判过期，stale 强制重建认知 |
| 7 | UI 节点 | `ConversationNodeDefinition` + keyed renderer | 看板、名册、批注确认、待决策、验收 |
| 8 | 命令层 | `ctx.commands`（免模型轮次分发） | /design /confirm /implement /registry… |

## 核心设计三则

### 名册：引擎给一半，我们补一半

continuable subagent 原生就是名册骨架：主 agent 工具建持久子会话（稳定 id），`listChildren()` 不加载不唤醒枚举全部子 agent 及状态——「主 agent 只拿导航信息」引擎免费给。

dsh 描述符只有 label/persona/model，缺我们 schema 的 role、code-range、base-commit、code-hash、适合接什么。补法走官方扩展路径：**扩展 SessionEventMap**——建子和每次更新时往子会话日志追加 cadence 名册事件（架构文档明文：添加持久会话状态 = 扩展 SessionEventMap，从日志渲染和回放）。名册数据跟着会话走、可回放、冷唤醒后还在。

再加**导出投影**：名册定期写为目标项目里的 `.cadence/agents/*.md`。原则同源——代码和文档才是事实，名册是导航；导航数据放会话存储，但落一份到仓库，人能看、git 有版本、换机器不丢。

路由判据（缓存→标题→摘要→代码范围）**保持模型判断，不写死**：主 agent 的调度大脑 = 方法论 persona + 结构化名册查询工具（带过期标记）。柔性路由、刚性闭环。

### 闭环编排器：绑定从 prompt 升级为机械执法

相对 M0 最实质的升级。链条四环：

1. **实现者交批走上报工具**（模型可见的「批次完成上报」工具）。
2. **编排器收上报 → 起 reviewer**：一次性 subagent + 输出 schema（dsh 支持强制结构化返回），review 结论回来即带分类字段的 JSON。干净上下文天然符合「review agent 不继承开发的漫长尝试」。
3. **分类路由在代码里做**：「确定性工程问题」→ 派修复子 agent → 改完 `followup` 原 reviewer 复验（修复不能自证通过）；「产品决策」→ 生成待决策节点给用户，受影响任务挂起。分不清默认进待决策——从 prompt 规则升格为路由逻辑。
4. **提交门禁收口**：commit 拦截器检查「本批次存在 review 通过记录」，无则拒绝提交。「进入实现必走闭环」焊死——跳过 review 提交不上去，与 guard-frontend 同级强制。

验收节点由编排器生成：本批做了什么、在哪看、预期、边界 + 通过/打回。打回 = `followup` 原实现者。

### 强制层：M0 五个 hook 逻辑平移，载体升级

guard-frontend、commit-gate、lint-on-write、doc-prune 提醒全部改为监听 `fs/*` 与 `tools/pre-execute`。升级点：进程内、能改写参数、能拒绝并带原因、**能按 agent 作用域生效**（只拦实现阶段的子 agent，不拦用户手动会话）。commit-gate 顺手补 M0 欠的 Rust 探测（cargo clippy/test）。

## 会话拓扑

```
用户 ──主会话（base 方法论 + 调度段 persona）
        │ 建/唤醒（persona 注入职责）
        ├─ 需求讨论子 ──产物: docs/需求
        ├─ 前端子（长期，攒视觉上下文）──产物: 设计系统 + 页面
        ├─ 模块子 ×N（按上下文领域）
        │     └─ 每批: 上报 → reviewer(一次性+schema) → 修复子 → 复验 → 验收节点
        ├─ 文档修剪子（提交后被唤醒兜底）
        └─ 名册投影: .cadence/agents/ + UI 名册节点
```

关键体验（M0 做不到）：**每个子 agent 都是会话存储里的正式会话，用户在 Web UI 直接点进去聊**。主 agent 托管调度；想亲自接管前端，点开前端子会话说就行；新决定经名册回流，主 agent 掌握全局。

设计确认（/confirm）批注交互落 UI 节点：渲染 `docs/模块设计/*.md` → 划选批注/直改 → 子 agent 读 diff → 回显「你改的是 X，我理解为 Y」逐条确认 → 冻结标记。CLI 降级为路径 + 打开命令。

## 四大支柱兑现

| 支柱 | 落点 |
|---|---|
| 项目管理可视化 | 看板节点 = roadmap.md + review 记录投影（数据留仓库，UI 只渲染）；名册节点带过期徽标；待决策队列 |
| 多任务并行化 | 多个 continuable 子 agent 并发（引擎原生）；隔离 = 沙箱/文件系统提供方指向各自 git worktree；合并过 commit 门禁；同模块默认串行不变 |
| 开发工程流程化 | 闭环编排器 + 命令层 + 提交门禁收口 |
| AI 开发规范化 | 方法论提示词 + 强制层事件 + 设计系统脚手架（初始化命令生成 token + 基础组件骨架，guard 在标志文件出现前拦业务页） |

## 阶段计划

| 阶段 | 内容 | 验证标准 |
|---|---|---|
| P0 spike（3 天） | Windows 跑通；最小 Cordis 插件复刻 guard-frontend；continuable 最小闭环；双 provider 各跑一通 | 死活知道在哪 |
| P1 骨架（1-2 周） | profile + 方法论提示词 + persona 模板 + 强制层平移（含 cargo 门禁）+ 名册事件与查询 | 玩具模块走通 design→confirm→implement，guard 真拦 |
| P2 闭环（1-2 周） | 编排器 + reviewer 结构化 + 修复/复验 + 待决策流 + 提交收口 + doc-prune | 完整闭环跑通，跳 review 提交被拒 |
| P3 可视化 | 看板/批注/验收/待决策节点 | 「项目管理可视化」第一版成立 |
| P4 并行与扩展 | worktree 隔离并行、多项目、上线/运营阶段应用面 | 四支柱全兑现 |

多 provider 在 P0 验证 pi-ai 适配器；若 Responses API 缺失，自写一个 `LlmAdapter`（契约干净：实现一个 `stream()`）。

## M0 资产迁移

| M0 资产 | 去向 |
|---|---|
| config/CLAUDE.md（11 节） | 提示词片段 |
| 8 个 command | 命令层 + 编排器 |
| 5 个 hook 逻辑 | 事件监听 |
| 名册 schema + 模板 | 名册事件 + 导出投影 |
| dev-loop / doc-prune skill | 编排器 + 修剪子 agent |
| installer | 作废（profile 分发取代） |

M0 配置包保留，继续当方法论快速验证场。

## 已定设计点（随方案采纳，实现期可调）

1. **名册数据的家**：会话事件为主 + 仓库投影为辅（`.cadence/agents/*.md`）。理由：导航数据放会话存储获得引擎原生能力；落仓库获得人读/git 版本/可迁移。
2. **闭环强度**：机械执法版（上报工具 + 提交收口）。代价：逃生舱需显式设计（用户手动豁免标记）。
3. **P0 spike 立即执行**（本方案生效标志）。

## spike 通过标准

四项全过 → 改写 roadmap（M1/M2 合并为 dsh 插件包路线）开 P1。任一卡死 → 记录死点，回退自研 M1/M2 原路线，本方案归档为「已评估未采纳」。
