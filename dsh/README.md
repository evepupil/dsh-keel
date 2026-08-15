# cadence dsh 插件包

cadence-code 在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）上的落体：方法论提示词、强制层（guard / 提交门禁）、闭环编排器（`cadence_batch_report`）、名册查询、Web UI 节点。设计蓝本见 `docs/设计/07-dsh落地方案.md`，实现细节见 `docs/模块设计/`。

## 结构

```
dsh/
├── gen-patch.mjs        生成本机 cordis.yml（file:// 绝对路径，已 gitignore）
├── cordis.example.yml   手工填写的模板（参考）
├── plugins/             宿主插件（TS，零外部运行时依赖，只 import node:*）
│   ├── methodology.ts         方法论提示词（systemPrompt order 10）
│   ├── guard-frontend.ts      设计系统未建拦业务页（tools.guard，单调）
│   ├── commit-gate.ts         提交门禁：review-pass 核对 + typecheck/lint/test/cargo
│   ├── lint-on-write.ts       写后自动 prettier（无 prettier 自动跳过）
│   ├── doc-prune-nudge.ts     commit 成功后注入文档修剪提醒
│   ├── roster.ts              cadence_roster 工具（引擎子 agent + sidecar 名册 + 过期标记）
│   ├── loop.ts                闭环编排器：cadence_batch_report 绑定入口
│   └── commands.ts            /registry /board /cadence 用户命令
└── client/              @cadence/dsh-client 双面包
    ├── package.json     dsh.client{platform:web} + exports["./client"]
    └── lib/client.js    手写免构建 bundle（工厂注册格式，react 等由 shell 平台 require）
```

## 加载（开发期三步）

前置：目标项目里已装 dsh（`npm install @deepseek-ai/dsh`），Node ≥ 24。

1. **生成本机 patch**（在 cadence-code 仓库根）：
   ```
   node dsh/gen-patch.mjs
   ```
2. **链接客户端包到 dsh profile**（客户端包名必须能从 profile 目录解析；Windows cmd）：
   ```
   mkdir "%USERPROFILE%\.dsh\profiles\node_modules\@cadence"
   mklink /J "%USERPROFILE%\.dsh\profiles\node_modules\@cadence\dsh-client" "<本仓库>\dsh\client"
   ```
3. **启动**（在目标项目目录）：
   ```
   node_modules/.bin/dsh web --patch <本仓库>/dsh/cordis.yml
   ```
   无界面回归用 headless：`node_modules/.bin/dsh --profile headless --patch <本仓库>/dsh/cordis.yml "<任务>"`

## 验证加载

启动日志应出现全部 `[cadence]` 行（methodology / guard-frontend / commit-gate / lint-on-write / doc-prune-nudge / roster / loop / commands / ui host）。UI：浏览器 console 出现 `[cadence] client nodes registered`；输入 `/board` 出看板节点。

## 逃生舱（每条硬规则可关，动作留痕）

目标项目 `.cadence/config.json`：

```json
{ "guardFrontend": false, "commitGate": false, "commitGateCargoTest": true, "markers": ["src/styles/tokens.ts"] }
```

## 已知平台坑（Windows）

- patch 里插件路径必须是 `file://` URL（裸 `C:/` 报 `ERR_UNSUPPORTED_ESM_URL_SCHEME`）
- `.ts` 插件的模块性由最近 package.json 决定（仓库根已有 `{"type":"module"}`）
- patch 条目里的**包名**（如 `@cadence/dsh-client`）从 `~/.dsh/profiles/<profile>/` 解析，不从 cwd——所以要 junction
- 客户端包 `dsh.client.platform` 必填（缺了扫描静默跳过，bundle 404）
- 用户命令 `input.hint` 不允许空串（dsh-commands 直接 throw）

## 开发约定

- 插件保持零外部运行时 import（类型 import 会被擦除）；需要引擎 API 时用宽松类型鸭子式访问
- 工具 parameters 手写 JSON Schema（wire 形态，根必须 `type:'object'`）——绕过 defineTool 的 DSL 编译坑
- 改完跑 `node -e "import('file:///<abs>/plugins/<x>.ts')"` 校验；改客户端跑 `node --check dsh/client/lib/client.js`
- UI 数据一律走持久会话事件（`session.append`），失败 try/catch 不影响闭环
