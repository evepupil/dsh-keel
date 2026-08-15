# 08 dsh spike 报告

- **定位**：P0 spike 四项验证的结果与发现。状态：**1/2 已通过，3/4 待 API key**（2026-08-15）。配套：[07-dsh落地方案](07-dsh落地方案.md)。
- spike 场地：`C:\code\dsh-spike`（demo-app 含 guard 插件与自测）。

## 结论速览

| 项 | 结果 | 说明 |
|---|---|---|
| Spike-1 Windows 跑通 dsh web | ✅ 通过 | 本地安装 8 分钟（网络慢），启动 ~27s，HTTP 200 |
| Spike-2 最小插件复刻 guard-frontend | ✅ 通过 | 三场景全绿，guard 单调全局，拒绝原因回流模型 |
| Spike-3 continuable 闭环 | ⏸ 等 key | 机制全部就位（见下），需真模型驱动对话 |
| Spike-4 双 provider | ⏸ 等 key | 配置路径已确认：Anthropic/OpenAI 是目录提供方，填 key 即用 |

**中期判断：无死点。** 机制层（插件、工具管线、subagent 栈）全部按文档兑现，改道方案的风险进一步收窄到「真模型驱动的闭环体验」，那部分只有配上 key 才能验。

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

## 剩余两步的操作定义（拿到 key 后）

- **Spike-3**：UI 配 key → 选工作区 → 会话内让主 agent「用 subagent 工具创建一个 continuable 子 agent 去做 X」→ 验证四点：子会话出现在 UI 且**可直接点入对话**；`list_agents` 列出 running/idle/ready；`send_message` 追加消息生效；重启进程后子 agent 冷恢复（ready → 可继续）。
- **Spike-4**：Anthropic 与 OpenAI 目录提供方各发一条真实请求；再验一个 OpenAI 兼容网关（自定义 provider + 协议选择）。

通过标准维持 07 的定义：四项全过 → 改写 roadmap 进 P1；任一卡死 → 记录死点回退原路线。
