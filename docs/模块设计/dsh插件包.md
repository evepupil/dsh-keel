# dsh 插件包

- **模块定位**：cadence-code 在 DeepSeek Harness 上的落体——把方法论、强制层、名册做成一个 dsh bundle。M1 骨架。
- **对应代码**：`dsh/`（`cordis.yml` + `package.json` + `plugins/` 七个插件）
- **所属里程碑**：[M1 — P1 骨架](../roadmap.md#m1)
- **当前状态**：进行中（核心链路已验证；cargo 分支与 Anthropic/OpenAI 实测两个尾巴）
- **最近更新**：2026-08-15

## 职责与边界

在 dsh 引擎上提供 cadence 的三样东西：方法论提示词（systemPrompt 段）、强制层（guard / commit 门禁 / lint / 提交后提醒）、名册（roster 工具 + sidecar 投影）。

不做：开发闭环编排器（M2）、UI 节点（M3）、并行隔离（M4）。`/design` `/implement` 等需要向 agent 投递消息的命令留 M2（需吃透 Agent API）；当前命令层只有宿主侧的 `/registry` `/cadence`。

## 结构与数据流

```
dsh web --patch dsh/cordis.yml        ← 开发期加载方式（发布期改 profile + 包名）
  ├─ methodology.ts     → ctx.systemPrompt.section(order 10)
  ├─ guard-frontend.ts  → ctx.tools.guard（单调、全局、同步）
  ├─ commit-gate.ts     → tools/pre-execute waterfall（异步跑检查）
  ├─ lint-on-write.ts   → tools/post-execute（副作用格式化）
  ├─ doc-prune-nudge.ts → tools/post-execute（commit 成功 → agent.inject notice）
  ├─ roster.ts          → ctx.tools.register('cadence_roster')（引擎子 agent + sidecar 合并 + 过期标记）
  └─ commands.ts        → ctx.inject(['commands'])：/registry /cadence
```

数据流：引擎工具管线统一过 guard/pre-execute；名册事实分两处——引擎子会话（ctx.subagents.listChildren，不唤醒枚举）与目标项目 `.cadence/agents/*.md`（M0 schema，agent 自己维护，工具只读合并）；过期标记 = `git diff --name-only <base-commit> -- <code-range>` 非空即 stale。

## 关键决策

1. **零外部运行时依赖**：插件只 import `node:*`，类型一律 `import type`（加载期擦除）。换来：bundle 可从任意位置以 file:// 挂载，不依赖 node_modules 解析链。代价：无法 import `defineTool` / `createUserMessage`，工具 schema 手写 JSON Schema、notice 消息按结构等价内联（uuid + freeze + form:'notice'），M2 换正式 API。
2. **工具 schema 手写 JSON Schema**：spike 教训——裸 DSL map 会被当 wire schema，根节点无 `type:'object'` 会毒死全部会话。手写 wire 形态反而最稳。
3. **guard 用 `ctx.tools.guard` 而非 pre-execute waterfall**：guard 单调（后续插件无法翻转拒绝）、同步（existsSync 足够）。commit-gate 必须异步跑命令，所以走 waterfall。
4. **逃生舱统一走 `.cadence/config.json`**：`{"guardFrontend": false, "commitGate": false, markers: [...], commitGateCargoTest: true}`。每条硬规则可关，关的动作留痕在仓库里。
5. **开发期 file:// 绝对路径布局**：Windows 上裸 `C:/` 路径报 `ERR_UNSUPPORTED_ESM_URL_SCHEME`；`.ts` 模块性由最近 package.json 决定（仓库根已放 `{"type":"module"}`）。发布期换成 profile + 包名。

## 当前实现

| 插件 | 注册点 | 行为 |
|---|---|---|
| methodology | systemPrompt order 10 | 7 节方法论（工作流/绑定循环/检查点/硬规则/前端反 AI 味/名册/柔性） |
| guard-frontend | tools.guard | 写入类工具 + 业务页路径 + 无设计系统标志 → 拒绝并给修复指引 |
| commit-gate | tools/pre-execute | `git commit` 时跑 package.json scripts（typecheck/tsc/lint/test）+ Cargo.toml 探测（clippy，test 需配置开启）；失败拒绝并回传尾部输出 |
| lint-on-write | tools/post-execute | 写入类工具成功后 prettier --write（无 prettier 则自动跳过） |
| doc-prune-nudge | tools/post-execute | commit 成功 → agent.inject notice 提醒核对文档与名册 |
| roster | tools.register | cadence_roster：引擎 continuable 子 + sidecar 名册 + fresh/stale(n) |
| loop | tools.register + post-execute | cadence_batch_report 绑定入口 + 独立 reviewer + 分类路由 + review-pass 记录（详见 [闭环编排器](闭环编排器.md)） |
| commands | ctx.commands | /registry（名册摘要）、/cadence（工作流说明），宿主侧零 token |

## 验证方式

headless 驱动（`dsh --profile headless --patch dsh/cordis.yml "<任务>"`），DeepSeek 真模型，2026-08-15 三发全过：

1. **Run A 设计**：产出七节结构设计文档后停手，零代码零 token，批次顺序写进文档。
2. **Run B 实现**：批注回显（无旧版记忆时按「文档才是事实」以批注标记为源，仍逐条回显后冻结）；tokens/组件先建、业务页后写（跑前删除了 tokens.ts，页面能落盘即证明放行路径带标志执行）；自查 review 修 1 个确定性问题并复验；验收简述四要素；主动写名册 sidecar。
3. **Run C 提交**：第 1 次 commit 被门禁拦（输出回流）→ 按提示修复 typecheck → 第 2 次放行 → 第 3 次前 doc-prune-nudge 生效、agent 主动同步名册 base-commit。

guard 拒绝路径的独立行为测试见 spike（三场景）；服务器加载七插件日志齐全。

**未实测项（如实记录）**：cargo clippy 分支（demo 无 Rust 工程，逻辑就位待 LangGenix 验证）；Anthropic/OpenAI 目录提供方（待第二把 key）；doc-prune-nudge 的 notice 在 UI 的呈现细节。

## 待扩展项

- `/design` `/confirm` `/implement` 命令（需 Agent.followup/steer 投递消息，M2 随编排器一起做）
- profile 化分发（`dsh plugin add @cadence/dsh-bundle`），摆脱 file:// 绝对路径
- 名册 SessionEventMap 扩展（引擎原生事件替代/叠加 sidecar）
- 强制层按 agent 作用域挂（只拦实现子 agent，不拦用户手聊）
- cargo 分支实测（LangGenix）；双 provider 实测（待 key）
- commit-gate 检查去重缓存（同批多 commit 不重复跑全量 test）

## 改动历史

| 日期 | 改动 |
|---|---|
| 2026-08-15 | M1 初版：七插件 + bundle 布局；三发 headless 验证通过（设计/实现/提交门禁） |
