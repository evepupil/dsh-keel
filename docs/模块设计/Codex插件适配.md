# Codex 原生插件适配

- 模块定位：把 Keel 中适合 Codex 宿主的稳定能力打包成原生插件，保留方法论、技能、项目名册和少量质量 hooks，砍掉 dsh/Cordis 专属编排与 UI。
- 对应代码：plugins/keel-codex/、.agents/plugins/marketplace.json
- 所属里程碑：[M1.5 — Codex 原生插件适配](../roadmap.md#m15)
- 当前状态：已完成
- 最近更新时间：2026-08-18

## 职责与边界

本模块负责：

- 提供 Codex 可加载的 plugin.json、skills 和默认 hooks/hooks.json。
- 在 Codex 的 SessionStart 注入 .keel/agents/ 名册摘要。
- 在 apply_patch 前拦截没有设计系统时的业务页面写入。
- 在 git commit 前运行项目已有的 typecheck、lint、test 和可探测的 Rust 检查。
- 在提交成功后提醒同步 roadmap、模块文档和 agent 名册。
- 为需要严格提交收口的项目提供 review-pass 工作树指纹记录脚本。

本模块不负责：

- dsh/Cordis runtime、profile、bundle 加载或 provider 管理。
- ctx.tools.register、ctx.subagents、keel_batch_report 和自动 reviewer 编排。
- 聊天节点、看板、批注确认和其他自定义 UI。
- 自定义 slash command。原 command 文档已转成可按需加载的 skills。

## 结构与数据流

~~~text
Codex plugin
├─ skills/                         方法论和按需流程
├─ hooks/hooks.json                生命周期接线
│  ├─ SessionStart → registry-load → .keel/agents 摘要
│  ├─ PreToolUse(apply_patch) → guard-frontend → 设计系统检查
│  ├─ PreToolUse(Bash) → commit-gate → review 状态 + 项目检查
│  ├─ PostToolUse(apply_patch) → lint-on-write → Prettier（存在才运行）
│  └─ PostToolUse(Bash) → nudge-doc-prune → 文档同步上下文
└─ scripts/record-review-pass.mjs   可选的人工 review-pass 桥接
~~~

Codex 的 apply_patch 工具输入使用 tool_input.command，路径从 Add/Update/Delete File 行解析；实现仍兼容 Claude 风格的 tool_input.file_path，便于同一份底层逻辑继续复用。Hook 的拒绝使用退出码 2，提交后提醒使用 Codex 的 PostToolUse JSON 上下文。

## 关键决策

1. 插件目录独立于 dsh bundle。两条宿主路线互不改写，dsh 的已有行为和 UI 不受 Codex 适配影响。
2. manifest 不声明 hooks。Codex 支持 manifest hooks 字段，但本仓库的本地插件校验器要求走默认发现路径 hooks/hooks.json，因此插件保留默认路径以保证本地开发和校验兼容。
3. 技能替代 command。Codex 插件的可迁移行为写进 SKILL.md；design、implement、review、doc-prune、registry 由模型按任务加载。
4. 不迁移自动 reviewer。Codex 当前插件 hook 可以拦截工具和注入上下文，无法等价承载 dsh 的 Cordis 子 agent 编排；review 改成显式独立只读 skill，避免伪造自动闭环。
5. review-pass 默认可选。新项目没有 review-state 时，commit-gate 只跑项目已声明检查。项目已有 review-state，或设置 commitGateRequireReview: true 后，才严格核对工作树指纹。
6. hook 的输入解析、项目缺少配置或 formatter 不存在时 fail-open；项目检查明确失败时仍 fail-closed 拦截 commit。

## 当前实现

插件已包含：

- keel-methodology、keel-design、keel-implement、keel-batch-review、keel-doc-prune、keel-roster 六个 skills。
- 五个 hook 脚本及共享输入、patch、配置、review-state 工具模块。
- record-review-pass.mjs 可选脚本。
- 仓库内 personal marketplace 条目。
- 行为测试夹具，覆盖 Codex patch guard、设计系统放行、失败提交、名册注入和提交后提醒。
- 已在本机 Codex 0.146.0 注册仓库 marketplace，并确认 keel-codex 显示 installed、enabled，缓存内容包含 skills、hooks 和脚本。

## 验证方式

~~~text
python C:\Users\zhoutao\.codex\skills\.system\plugin-creator\scripts\validate_plugin.py plugins\keel-codex
node --test plugins\keel-codex\tests\hooks.test.mjs
node --check plugins\keel-codex\hooks\guard-frontend.mjs
node --check plugins\keel-codex\hooks\commit-gate.mjs
~~~

还需要在真实 Codex 会话中审核并信任 hooks，确认插件安装后的 PLUGIN_ROOT 展开、Windows 命令解析和 Codex UI 中的 hook 输出。仓库测试不能替代这一步。

## 待扩展项

- 真实 Codex 安装后的 Windows hook 信任和重装回归。
- review 记录与 Codex 内置 review 的更紧密桥接。
- 若 Codex 提供稳定的子 agent 编排扩展，再重新评估自动 reviewer；在此之前不恢复 dsh UI 或 Cordis runtime。

## 改动历史

- 2026-08-18：创建 Codex 原生插件适配，迁移 skills、hooks、名册和提交检查，删除 dsh 专属能力的适配范围。
