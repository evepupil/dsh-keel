# 08 dsh spike 报告

- **定位**：P0 spike 四项验证的结果与发现。状态：**1/2 已通过，3/4 待 API key**（2026-08-15）。配套：[07-dsh落地方案](07-dsh落地方案.md)。
- spike 场地：`C:\code\dsh-spike`（demo-app 含 guard 插件与自测）。

## 结论速览

| 项 | 结果 | 说明 |
|---|---|---|
| Spike-1 Windows 跑通 dsh web | ✅ 通过 | 本地安装 8 分钟（网络慢），启动 ~27s，HTTP 200 |
| Spike-2 最小插件复刻 guard-frontend | ✅ 通过 | 三场景全绿，guard 单调全局，拒绝原因回流模型 |
| Spike-3 continuable 闭环 | ✅ 机制全过（2026-08-15 补） | 真模型驱动全链条 + 跨进程持久化确认；剩「用户在 UI 点入子会话」一步人工确认 |
| Spike-4 双 provider | 🟡 部分 | DeepSeek 实测通过（Spike-3 即真实请求链）；Anthropic/OpenAI 适配器已随 profile 安装（profiles/node_modules 含 @anthropic-ai/@google/@aws SDK），UI 目录提供方确认，实测待 key |

**中期判断：无死点。** 机制层（插件、工具管线、subagent 栈、会话持久化）全部按文档兑现。

## Spike-3 明细（2026-08-15，DeepSeek 真模型驱动）

用 headless profile 脚本化驱动（`dsh --profile headless "<任务>"`），模型自主完成了全部动作：

1. **建 continuable 子**：调 `subagent` 工具 → 返回持久 id `cb882600-…`（`started subagent <id>`，inbox 接受即返回，不等轮次）。
2. **枚举**：`list_agents` → `[ready] — spike-child`（ready = 仅存储、可恢复）。
3. **追加消息**：`send_message 'append -OK'` → 排队为子的下一轮；子从已结算状态**冷恢复**执行，回复 `CHILD-ALIVE` → `CHILD-ALIVE-OK`。
4. **结算通知**：子的每次收尾自动以 notice 回流父会话（含最终 assistant 内容），独立于 report 工具。
5. **再次枚举**：仍 `[ready]`，持续可恢复。
6. **跨进程持久化**：headless 进程退出后，`~/.dsh/sessions/<项目目录>/cb882600-…/session.jsonl.zstd` 落盘（父会话同目录）。持久化 root 由 base 配置为 `dshHomePath('sessions')`，按项目 cwd 分目录。web 服务器与 headless 共用同一 root → 子会话跨进程可见。

名册设计图的每一环——持久子、免唤醒枚举、followup、冷恢复、结算回流、按项目落盘——都有实测证据。剩余：用户在 web UI（127.0.0.1:3080）点开 spike-child 会话直接对话，确认「可进入」体验。

**过程中一个重要观察**：headless 是比 UI 更顺的自动化驱动面（一条命令、纯 stdout），P1 的闭环编排器测试可以直接用它做回归。

## Spike-2 明细（最重要）

插件 `demo-app/plugins/cadence-guard-frontend.ts`（约 100 行 TS，零依赖）：

- `ctx.tools.guard()` 注册单调守卫：工具名匹配写入类（write/edit/str_replace/...）→ 递归扫描参数字符串 → 命中业务页路径（pages/views/screens 或 app/**/page.*）且非设计系统目录 → 检查设计系统标志文件（tailwind.config / src/styles/tokens 等）→ 无则返回拒绝原因。
- 自测方式（**无模型验证法**，可复用）：插件自己注册一个 `cadence_spike_write` 工具，启动 6 秒后用 `ctx.tools.execute()` 走完整管线打三发：
  - T1 业务页 + 无设计系统 → **isError=true，拒绝文案原样回流** ✅
  - T2 组件路径 + 无设计系统 → 放行 ✅
  - T3 创建 `src/styles/tokens.ts` 后业务页 → 自动放行 ✅
- dsh 相对 M0 的升级实感：guard 在进程内、走统一工具管线（pre-execute waterfall 之后的最终拒绝）、**单调**（后续插件无法翻转拒绝）、全局或按 agent 作用域。M0 的 exit 2 shell hook 做不到这些。

## 环境与 Windows 发现（4 个坑）

1. `npx @deepseek-ai/dsh` 首跑会静默拉全部依赖（~40 包），慢网络下像挂死。对策：正经 `npm install` 到本地目录，用 `node_modules/.bin/dsh`。
2. **插件路径必须是 `file://` URL**：`file:///C:/code/.../plugin.ts`。裸 `C:/...` 会报 `ERR_UNSUPPORTED_ESM_URL_SCHEME`（教程只写了 POSIX 路径，Windows 未文档化）。
3. **.ts 插件的模块性由最近 package.json 决定**：目录树上没有 `{"type":"module"}` 就被当 CJS 加载报 import 语法错。demo-app 放一个 `{"type":"module"}` 解决。Node 24 原生剥类型，无需编译。
4. `TaskStop` 杀后台 shell 不级联杀 node 子进程，端口会被占（EADDRINUSE）。排查用 `netstat -ano | grep :3080` + `taskkill //F //PID`。

另：npm 11 的 allow-scripts 拦了 `node-pty` 的安装脚本（终端模拟原生模块），持久终端功能可能降级，待 `npm approve-scripts` 放行后复验。沙箱方面官方有 `dsh-sandbox-windows-acl` 专项包，Windows 是一等公民的信号。

## 生态确认（node_modules + dump-config 证据）

标准 web profile 默认加载：

- **subagent 全家**：spawn-in-process + fork-in-process 两个委派工具实例、control（`send_message`/`interrupt_agent`/`list_agents`）、report（子→父上报）、`dsh-client-ui-subagent`（**Web UI 自带子 agent 界面**）。
- `list_agents` 状态词汇：running / idle / **ready（仅存储、可冷恢复）**——与我们名册的「唤醒」语义一一对应。
- 编辑工具 = `str-replace-editor`（guard 的名称正则已覆盖）；fs 读写、bash、pwsh、todo、jobs、skill、workflow、persona、agent-instructions、session-query-sqlite 全在。
- 多 provider：`dsh-llm-pi-ai` + `dsh-llm-deepseek` 已装；**Anthropic / OpenAI 是设置页目录提供方**（选卡片填 key 即用），自定义 OpenAI 兼容网关支持协议选择。

## 剩余步骤

- **Spike-3 收尾**：用户在 web UI 打开 spike-child 会话（id `cb882600-…`）直接发一条消息，确认冷恢复应答（「可进入」体验）。
- **Spike-4 补全**（可选，需第二家 key）：Anthropic 或 OpenAI 目录提供方填 key 各发一条真实请求；再验一个 OpenAI 兼容网关（自定义 provider + 协议选择）。

通过标准维持 07 的定义：四项全过 → 改写 roadmap 进 P1；任一卡死 → 记录死点回退原路线。
