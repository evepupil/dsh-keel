# 05 底座演进与 dsh 评估

- **定位**：底座选型的来龙去脉——Claude Code 路线的天花板、DeepSeek Harness（dsh）的调研结论、映射与风险、spike 计划。状态：dsh 方向**待用户拍板**（建议进 spike）。最近更新：2026-08-15。

## 阶段史：为什么先 M0

原路线三阶段：M0 纯 Claude Code 配置（自证方法论，最便宜）→ M1 自研 GUI 壳 + 名册服务（Claude Agent SDK）→ M2 自研多 provider 抽象。

M0 的价值判断至今成立：整套设计里最不确定的是「方法论到底抬不抬得起下限」，用配置包验证成本最低。M0 已落地（见 06）。

## M0 实测出的 Claude Code 天花板

用 Claude Code 当底座，有三样东西给不了：

1. **主会话不能创建「你能进去聊」的会话。** subagent 是一次性工人（起→干→散，非交互）；「长期养着的前端 agent、用户随时进入」这个体验需要壳。Stage 0 的多 agent 实际是三种形态：
   - 主会话拉 subagent 干活（dev-loop 的独立 review 就这么干）——今天可用；
   - 主会话备料（写名册 + 给开场白），用户自己开终端 `claude` 粘贴点火——Stage 0 的极限；
   - hack（shell 开新终端预装命令）——创可贴，不做正解看。
2. **GUI / 可视化没有。** 看板、文档批注确认，CLI 扛不动。
3. **Claude-only。** Claude Code 和 SDK 都绕着 Anthropic 长大，接 OpenAI 只能靠不稳的代理 hack——这是唯一逼自研 runtime 的需求。

另：名册在 M0 是手写 markdown，摘要新鲜度只有 prompt 约定，没有强制校验。

## dsh 是什么（2026-08 调研）

[deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）：

- DeepSeek 官方开源 agent harness；TypeScript / pnpm monorepo；**MIT**；开发者预览（官方明示会有破坏性变更）；约 10.5 万 star、1 万 fork、1.2 万 commits，迭代极快。
- 架构「**一切皆插件**」，跑在 Cordis 内核上（插件向共享上下文贡献服务、类型化事件、可撤销副作用）。引擎每个零件——模型适配、工具、会话存储、agent 循环本身、连 UI——都可替换。扩展方式是挂插件，永不改它源码。
- 会话 = **只追加事件日志**：模型见过的每样东西都记录，可回放（Trajectory 视图）、可 fork、可检索；官方 compaction 插件。
- 自带 **Web UI**（`npx @deepseek-ai/dsh web`，127.0.0.1:3080）+ headless 运行器；standard / code / minimal / creator 四种运行模式。
- 多 provider：`ctx.llm` 适配器注册表，DeepSeek 直连 + pi-ai 库适配（Anthropic / OpenAI / Google 系）+ OpenAI 兼容网关；`agent/request` 事件甚至能按步骤换 provider/model。
- 彩蛋：subagent provider 里有 `-claude-code` 和 `-codex`——dsh 能把 Claude Code / Codex 当子 agent 后端调度，已付费的 Claude Code 不作废。

## 映射表：cadence-code 各模块 → dsh 原语

| cadence-code 模块 | dsh 落点 | 状态 |
|---|---|---|
| 方法论 base 提示词 + 创建时注入职责 | `ctx.systemPrompt` 插件贡献提示词片段 + subagent per-child **persona**（只对该子 agent 生效的角色段） | 直接可做 |
| **Agent 名册与路由**（核心） | **continuable subagent**：持久子会话 + descriptor（label/persona/model）+ `listChildren()` 不唤醒就能枚举 + `followup()` 续聊 + 冷唤醒恢复 + fork provider 注入父历史前缀 | 原生就有，几乎是照着我们设计图实现的 |
| 主 agent 创建/路由/归档 | 面向模型的 subagent 工具（委派、`send_message`、`interrupt_agent`、`list_agents`、子侧 `report`） | 原语齐了，调度逻辑我们写 |
| 开发闭环（implement→review→fix→accept 绑定） | 插件编排 continuable 子 agent | **我们写——核心 IP** |
| 强制层（guard-frontend / commit 门禁） | `tools/pre-execute`、`fs/*`、`agent/pre-step` 类型化事件：进程内、能改写、能拒绝、能按 agent 作用域 | 比外部 .mjs hooks 强一档 |
| 多 provider（原 M2） | `ctx.llm` 适配器注册表 | 大概率配置即得，Anthropic 细节待验 |
| GUI 可视化（原 M1） | Web UI + `ConversationNodeDefinition` 自定义聊天节点（看板、名册、文档批注从这里长） | 地基给了，界面我们画 |
| 斜杠命令 / skills | `ctx.commands`（免模型轮次分发）；standard 模式自带 skills、planning、goals、workflows | 对应物都在 |
| 会话持久 / 回放 / 压缩 | 只追加日志 + Trajectory + 官方 compaction | 原生 |

### 为什么说 continuable subagent 就是名册的原生实现

dsh 的 continuable subagent = 一个**持久子 Session**（稳定 id）+ 至多一个进程内活 Activation：

- 主 agent 通过工具调用创建它、注入 persona——对应「主 agent 独占创建权 + 职责注入」；
- `listChildren()` / `listDescendants()` **不加载、不唤醒任何 agent** 就能枚举全部子 agent 及状态——对应「主 agent 只拿导航信息，上下文可控」；
- `followup()` 给子 agent 追加一轮 FIFO 消息，活的直接入队、睡着的冷唤醒——对应「长期养着、随时继续聊」；
- fork provider 把父会话已完成轮次的前缀注入新子——对应「复用知识创建新实例」；
- 子会话天生是会话存储里的正式对象，Web UI 的会话/轨迹体系建立在同一存储上——**用户进入任意 agent 会话在它的架构里是自然的**（具体交互入口 spike 时验证）。

我们仍需自建的：code-hash 新鲜度层（dsh 管会话事实，不管代码范围是否被别人改过的判过期）。

## 诚实的风险

1. **开发者预览，官方明示破坏性变更。** 1.2 万 commits 的速度，跟上游要花精力。对策：锁版本 + 我们自己的插件层薄封装，不散用内部 API。
2. **Cordis 是新范式，有学习曲线。** 有 primer / tutorial / cookbook / 双语文档，质量高，但要投入。
3. **三项待验证**：Anthropic Messages 适配器成色（走 pi-ai 库）；OpenAI Responses API 支持程度；Windows 完整跑通（沙箱、持久终端）。
4. 社区 DeepSeek 向；架构本身 provider 中立。

## 对路线图的影响【建议，待拍板】

若 dsh 验证通过：**M1（自研 GUI 壳）+ M2（自研 provider 抽象）大半工作量消失**，改为「**cadence-code = 一个 dsh 插件包 / profile**」。M0 不作废：方法论内容（base 提示词、闭环逻辑、反 AI 味清单）直接平移成 prompt 插件和编排逻辑；Claude Code 配置包继续当方法论快速验证场。

重心全部压到方法论与开发闭环——正好是我们最值钱、别人没有的部分。

## 三天 spike 计划【建议，待拍板】

1. Windows 本机跑 `dsh web`，验证通过性；
2. 写一个最小 Cordis 插件：监听 `fs/*` 或 `tools/pre-execute`，复刻 guard-frontend——验证强制层落点；
3. 用 continuable subagent 拼最小闭环：主建子 → 子干活 → review 子复验 → 用户在 Web UI 进子会话——验证名册与「可进入」两个核心假设；
4. Anthropic / OpenAI 适配器各跑一通。

过了 → 改 roadmap 开干；不过 → 三天成本，明确知道死在哪，回到自研 M1/M2 原路线。
