# cadence-code

> 工作名，随时可改。

把 Claude Code 改造成「柔性 agent 使用 + 刚性开发质量流程」的工具。用配置层把一整套开发方法论焊死，**抬高产出下限**：结构干净、前端不丑、可扩展、可上线，少返工。

哪怕小白，也能用较低人力产出可维护的产品——方法论活在「绕不过去的基础设施」里，agent 想违规也会被拦下。

## 它解决什么

现有编程 agent 工具方差太大：专家能出神作，小白拿到的是一坨（逻辑堆进几个文件、手写组件、没视觉方案、改不动也回不去）。cadence-code 把开发方法论——模块设计先于代码、设计系统先于业务页面、绑定的 review→修复→验收闭环、agent 名册与上下文路由——变成 agent 绕不过去的强制层。

核心理念：**约定优于提示词。** agent 自动遵守约定，用户不需要懂、甚至不需要知道有这些约定。

## 三个阶段

| 阶段 | 形态 | 状态 |
|---|---|---|
| M0 | 纯 Claude Code 配置包（本仓库 `config/`） | 进行中 |
| M1 | GUI 外壳 + 名册服务（基于 Claude Agent SDK） | 未开始 |
| M2 | 多 provider（OpenAI + Anthropic） | 未开始 |

详见 [docs/roadmap.md](docs/roadmap.md)。

## 安装到一个项目

```powershell
# 在本仓库
.\install\install.ps1 -Target C:\code\你的项目
```

会装进目标项目：

- `CLAUDE.md` —— 方法论 base 提示词（所有 agent 共享）
- `.claude/commands/` —— `/design` `/confirm` `/implement` `/review` `/accept` `/handoff` `/registry` `/prune-docs`
- `.claude/skills/` —— dev-loop（绑定闭环）、doc-prune（提交后兜底）
- `.claude/hooks/` —— guard-frontend / commit-gate / lint-on-write / nudge-doc-prune / registry-load
- `.claude/settings.json` —— hooks 接线
- `.cadence/agents/` —— agent 名册（复制 `_template.md` 建新 agent）

## 用法（工作流）

```
讨论需求 → /design <模块> → /confirm → /implement <批次> → 自动 review→修复→验收简述 → /accept
```

- 只有开发闭环（implement 触发的 review→修复→验收）是写死的；其余都是推荐，可拒绝。
- 拒绝推荐 = 退化成普通 Claude Code + 多了个 review 工作流。可接受。
- agent 没有固定编制；要做 xxx 模块就建个 xxx 开发，显式说「建个杂活开发」也行。

## 仓库结构

见 [CLAUDE.md](CLAUDE.md) 的「目录结构」节。

## 开发

- 改 `config/` 同步改 `docs/模块设计/` 对应文档。
- hooks 是零依赖 `.mjs`（async 读 stdin，兼容 Windows 管道），改完跑 `node --check` 验证。
- 里程碑状态、退出标准见 [docs/roadmap.md](docs/roadmap.md)。

## 当前状态

M0 进行中。退出标准：装进任意项目跑通完整工作流，前端按规范不出 AI 味。
