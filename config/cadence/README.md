# Agent 名册

cadence-code 的「项目团队通讯录」。每个专职 agent 一个 `.cadence/agents/<name>.md`，按统一 schema 记结构化摘要。会话开始时 `registry-load` hook 把名册汇总表注入上下文，主 agent 据此路由。

## 一个 agent 一个文件

复制 `_template.md` 为 `<name>.md`，填字段。**字段值只写内容，不要写行内 `#` 注释**（名册表会原样读到）。

## 字段说明

| 字段 | 含义 |
|---|---|
| name | 唯一标识，与文件名（不含 .md）一致 |
| role | 一句话职责 |
| context-scope | 上下文领域（它积累的认知范围） |
| code-range | 负责的代码范围（glob，也是边界锚点） |
| status | 空闲 / 忙碌 / 阻塞 / 已归档 |
| base-commit | 上次确认的 commit，摘要的基准点 |
| code-hash | code-range 当时的内容指纹；被读时用它判过期 |
| current-understanding | 当前认知（已建立什么方案、用什么栈） |
| key-artifacts | 关键产物位置（设计文档、token、组件） |
| recent-work | 最近一批做了什么 |
| unresolved | 未解决事项 |
| suitable-for | 适合接什么新任务 |
| not-suitable-for | 不适合接什么 |
| summary-version | 摘要更新日期 |

正文写一段自然语言简述，给主 agent 路由用。

## 新鲜度规则（摘要导航，产物确认事实）

摘要会被压缩错误或随代码变化过期。**唤醒 agent 时，先用 base-commit 和 code-hash 对一下 code-range 的当前内容**：

- 没动过 → 摘要可用，继续。
- 动过 → 标 stale，让 agent 先重新读代码和文档、核当前 commit，再干活。

需求/设计/任务/review 记录/代码仓库才是长期真相源；摘要只是导航。

## 复用还是新建

主 agent 按这个顺序判断：

1. 缓存（会话）是否还在 → 在则继续复用。
2. 标题是否匹配 → 匹配则继续。
3. 摘要是否匹配 → 匹配则继续。
4. code-range 是否匹配 → 匹配则继续；都不匹配 → 新建。

缓存丢了重建成本高，不如新建让 agent 自由探索精准上下文（成本相同甚至更低）。

## 维护

- 完成一批（`/accept` 通过）后，更新该 agent 的 recent-work、base-commit、code-hash、status。
- 提交后 doc-prune 兜底，但 agent 摘要由各自负责更新。
- 跨领域了用 `/handoff`，别把无关任务塞进一个 agent（污染它的上下文资产）。
