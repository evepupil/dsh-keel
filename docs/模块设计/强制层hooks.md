# 强制层 hooks

- **模块定位**：把最硬的方法论规则焊成「绕不过去的基础设施」——agent 想违规也会被拦下。
- **对应代码**：`config/hooks/*.mjs`、`config/settings.template.json`
- **所属里程碑**：[M0 — Stage 0 配置包](../roadmap.md#m0)
- **当前状态**：进行中
- **最近更新**：2026-08-12

## 职责与边界

实现「提示词说了但 agent 可能不遵守」的兜底强制。只拦最值钱、最防「积重难返」的几条，不堆砌。不定义方法论本身（[方法论与规范](方法论与规范.md)）。

## 结构与数据流

```
Write/Edit（PreToolUse）  → guard-frontend.mjs   设计系统未建则拦业务页/组件
Write/Edit（PostToolUse） → lint-on-write.mjs    改完自动 format/lint
Bash git commit（Pre）    → commit-gate.mjs      类型/测试/lint 不过则拦提交
SessionStart              → registry-load.mjs    注入 agent 名册
PostToolUse（commit 成功）→ 触发 doc-prune skill 提交后兜底修剪文档
```

## 关键决策

1. **零依赖 Node 脚本，跨平台。** 不引第三方包，仅用 Node 内置，避免装依赖、避免 Windows/POSIX shell 差异。hook 出错只记日志、放行，绝不阻塞用户流程（fail-open）。
2. **guard-frontend 拦「设计系统未建就写业务页」。** 这是「积重难返」最贵的一类——前端没方案、后期改不动。命中就 block 并提示先建 token + 基础组件。检测：写 `pages/**` 或 `src/pages/**` 时检查设计系统标志文件是否在。
3. **commit-gate 拦未过门禁的提交。** 探测项目的 typecheck/test/lint 命令（读 package.json scripts），有则跑，失败 block。没有这些配置则跳过（不强加栈）。
4. **lint-on-write 静默修复。** 改完自动跑项目的 formatter（prettier 等），失败只警告。
5. **PostToolUse on commit 触发 doc-prune。** 开发 agent 漏更新文档时，提交后由 doc-prune skill 兜底补全/去重/标记过期。

## 当前实现

五个 `.mjs` 脚本（guard-frontend / lint-on-write / commit-gate / nudge-doc-prune / registry-load）+ `settings.template.json` 把它们接到对应事件。所有脚本用 async 读取 stdin（`readFileSync(0)` 在 Windows 管道下不稳，已避开），解析失败或异常一律 fail-open 放行，绝不阻塞用户。安装时 `install.ps1` 把 settings 合并进目标项目 `.claude/settings.json`。

## 验证方式

- 在没建设计系统的项目里尝试写 `src/pages/index.tsx`，确认被 guard-frontend 拦下。
- 让一次带类型错误的提交被 commit-gate 拦下。
- 删掉 package.json，确认所有 hook 优雅 no-op 不报错。
- 跑 `node config/hooks/<each>.mjs` 喂模拟 JSON，确认不抛异常。

## 待扩展项

- guard-frontend 的「设计系统已建」检测要按栈细化（React/Vue/原生标志文件不同）。
- commit-gate 支持更多栈（Go/Rust/Python 的 test 命令探测）。
- 真正的「单文件堆一切」检测（文件行数/职责数阈值）较难，M0 暂不做。

## 改动历史

- 2026-08-12：初版，落地 guard-frontend / lint-on-write / commit-gate / nudge-doc-prune / registry-load 五个 hook + settings 模板；stdin 读取改 async 以兼容 Windows 管道，已通过 node --check 与行为测试。
