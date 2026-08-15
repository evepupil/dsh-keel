# 分发 CLI

- **模块定位**：keel-code 的 npm 包形态与 `keel` 命令行——把「gen-patch + junction + --patch 手工三件套」收进一条命令。M3.5。
- **对应代码**：`bin/keel.mjs`（入口）、`lib/`（env/init/serve/board/doctor）、`bundles/`（dsh-bundle + dsh-client）、根 `package.json`（bin 字段）
- **所属里程碑**：[M3.5 — 分发工程](../roadmap.md#m35)
- **当前状态**：已完成（全局安装端到端验证通过，2026-08-16）
- **最近更新**：2026-08-16

## 职责与边界

让「新项目用 keel」收敛为三条命令：`npm i -g keel-code` → `keel init` → `keel web`。CLI 负责机器级挂载的自动确保与自愈、项目侧骨架初始化、终端版看板、环境自检；不负责引擎本身（dsh 全局安装）与模型 key（Web UI 设置里配，机器级持久）。

## 结构与数据流

```
npm i -g keel-code
   └─ bin/keel.mjs ── 子命令分发
        ├─ init    → 项目内：git init / .keel/agents/_template / docs/模块设计 / .gitignore（*.log、.keel/review-state.json）
        ├─ web     → ensureEnv() → spawn dsh web --patch ~/.keel/cordis.yml
        ├─ run     → 同上但 headless（脚本化回归/CI）
        ├─ board/status → 纯读项目文件（review-state / agents / roadmap / 待决策）
        └─ doctor  → node≥24 / dsh / patch / 客户端链接 / key / bundle / git 七项检查

ensureEnv()（每次 web/run 重跑，幂等自愈）：
   1. 重写 ~/.keel/cordis.yml（patch 条目 = 包内 bundle 入口 file:// URL + @keel/dsh-client 包名）
   2. 校验 ~/.dsh/profiles/node_modules/@keel/dsh-client → 存在且有效即过；
      悬空/缺失则 rmdir 后重建 junction（lstat 检测链接本身，不穿透——悬空 junction 的 existsSync 是 false，这是踩过的坑）
```

宿主插件合单入口 `bundles/dsh-bundle/index.ts`（import 8 个插件模块、汇总 apply、inject 取并集），挂载条目从 9 条降到 2 条；包内相对 import 从包目录解析，为 v2 发布（`dsh plugin add @keel/dsh-bundle`）铺路。

## 关键决策

1. **v1 用「CLI 包办三件套」而非 profile**：`dsh plugin --profile` 依赖 pnpm 且自定义 profile 的组装语义未验证；patch+junction 机制已被 M1-M3 全程验证。CLI 把三件套变成用户不可见的内部步骤——体验等价，风险最小。v2 发布 npm 后切 profile。
2. **patch 每次重写**：自愈优先（路径变了、文件挪了都能自动修正），生成成本忽略不计。
3. **junction 用 lstat 检测**：悬空 junction 的 `existsSync()` 返回 false，会漏清理导致 mklink 撞名——真机验证抓到并修复。
4. **`.keel/review-state.json` 默认进 .gitignore**：runtime 状态属机器本地（此前 demo 里它入库后出现过工作副本漂移需 agent 手动对齐）；新克隆从零状态起步，首次提交前走一轮 review，安全的默认。

## 当前实现

五个命令 + ensureEnv/init/board/doctor/lib。`keel web` 验证链：patch 打印 → 九条 `[keel]` 注册 → `/plugins/@keel/dsh-client/client.js` 200 → 首页 boot 图引用。`keel init` 幂等（已存在的项跳过并报告）。

## 验证方式

2026-08-16 全新项目端到端：`npm i -g @deepseek-ai/dsh` + `npm i -g .` → `keel init`（git/骨架四项）→ `keel doctor`（七项全绿，含悬空 junction 自愈修复）→ `keel board`/`status` → `keel web`（九条注册 + 客户端 200）。

## 待扩展项

- serve.mjs spawn 的 DEP0190 警告（args + shell:true）——改字符串拼接消除
- v2：发布 `@keel/dsh-bundle` + `@keel/dsh-client` 到 npm，切 `dsh plugin --profile keel add` 正式分发
- `keel run` 的 Windows 引号转义仅覆盖常规任务串
- POSIX 下 junction→symlink 分支未实测（无 Mac/Linux 环境）
- `keel init` 可选脚手架（stack 探测、typecheck 桩、roadmap 模板）

## 改动历史

| 日期 | 改动 |
|---|---|
| 2026-08-16 | M3.5 初版：npm 包形态 + keel CLI 五命令；全局安装端到端验证通过；修悬空 junction 检测坑 |
