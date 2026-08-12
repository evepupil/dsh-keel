# cadence-code

一套带工程工作流和 agent 自动对话管理的方法论，落在 Claude Code 配置层。把 Claude Code 变成「柔性 agent 使用 + 刚性开发质量流程」的工具，**抬高产出下限**——哪怕小白，也能用较低人力产出结构干净、前端不丑、可扩展、可上线的产品。

> 工作名 cadence-code（命名是下游，随时可改）。

## 这是什么

做法是把一整套开发方法论焊进 Claude Code 的配置层（`CLAUDE.md` / `commands` / `skills` / `hooks`），让 agent 绕不过去。方法论活在「绕不过去的基础设施」里，不靠 agent 自觉——这是下限能稳的关键。

完整理念与阶段划分见 [docs/roadmap.md](docs/roadmap.md)。当前在 **M0（Stage 0 配置包）**。

## 目录结构

```
config/                       可安装到任意目标项目的配置包（本仓库核心产物）
  CLAUDE.md                   所有 agent 共享的方法论 base 提示词
  commands/                   开发闭环的 slash 命令
  skills/                     模型自动调用的工作流（dev-loop、doc-prune）
  hooks/                      绕不过去的强制层（零依赖 Node 脚本）
  settings.template.json      hook 接线模板
  cadence/                    agent 名册目录与约定（安装后落在目标项目 .cadence/）
docs/                         roadmap 与模块设计文档（开发 cadence-code 自身用，不安装）
install/install.ps1           把 config/ 套到目标项目
```

## 开发约定

- 改 `config/` 下任何配置，同步改 `docs/模块设计/` 对应文档；文档与代码不一致时立即修文档。
- roadmap 只记一句话进度 + 模块文档入口，细节进模块文档。双向链接保持有效。
- 里程碑状态只用：未开始 / 进行中 / 阻塞 / 已完成。没有测试或可运行结果，不标已完成。
- hooks 是 `.mjs`，零依赖（仅 Node 内置），跨平台；改完本地跑一遍验证不报错。
- 换行：仓库 `core.autocrlf=false`，`.gitattributes` 固定规则；`.ps1/.cmd/.bat` 用 CRLF，其余 LF。

## 当前状态

M0 进行中。退出标准：能装进任意项目，跑通「讨论需求 → 模块设计 → 确认设计 → 分批实现 → review → 修复 → 用户验收」，且前端按规范不出 AI 味。
