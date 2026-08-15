# keel-code

一套融合完整 AI 开发工程方法论的工作台，落在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）插件层。目标：**抬高产出下限**——让哪怕小白也能用较低人力产出结构干净、前端不丑、可扩展、可上线的产品。柔性 agent 使用（可退化成普通工具）+ 刚性开发流程（设计先行、review 闭环、强制层拦违规），想跳过流程在机械上不可达。

> 工作名 keel-code（命名待定）。核心理念：**约定优于提示词**——方法论活在绕不过去的基础设施里，不靠 agent 自觉。

## 双载体

| 载体 | 位置 | 说明 |
|---|---|---|
| **dsh 插件包**（主线） | [`dsh/`](dsh/README.md) | 方法论提示词 + 强制层 + 闭环编排器（`keel_batch_report`）+ 名册 + Web UI 节点 |
| Claude Code 配置包（方法论验证场） | [`config/`](config/) | M0 产物：CLAUDE.md / commands / skills / hooks / 名册约定，装进任意项目 |

## 快速开始（三步）

```powershell
npm install -g @deepseek-ai/dsh keel-code   # 引擎 + keel CLI
cd 你的项目
keel init                                   # 项目侧骨架（git / .keel/ / docs / .gitignore）
keel web                                    # 起工作台 → 浏览器开 http://127.0.0.1:3080
```

首次在浏览器设置里配一个模型 key（机器级，之后所有项目免配）、把项目目录加为工作区。其他命令：`keel run "<任务>"`（headless 回归）、`keel board`（终端看板）、`keel doctor`（自检）。

之后：`/board` 看板、`/keel` 说明；实现批次完成后 agent 必须调 `keel_batch_report`——独立只读 reviewer 复核，确定性问题的修复指令自动回传，通过后写 review-pass 记录，`git commit` 门禁凭记录放行。产品/需求类问题落 `docs/review/待决策.md` 转述用户。

## 并行开发（多 agent 同时干活）

提交门禁按**工作树**核验 review 记录——同一个工作树里多个 agent 的改动会互相挡提交。并行的方式是**一个 agent 一个 git worktree**，状态天然隔离：

```powershell
git worktree add ../proj-fe -b feat-fe
cd ..\proj-fe
keel init
keel web --port 0        # 端口 0 = 系统自动挑空闲端口，启动日志会打印实际地址
# 另开终端：git worktree add ../proj-api -b feat-api → 同样 keel init + keel web --port 0
# 各自走完整闭环（review、门禁互不影响），完成后回主仓 git merge
```

要点：`.keel/` 状态与 `docs/` 都随 worktree 独立；汇合时冲突走正常 git merge。同一工作树内的单人/单 agent 流程不受影响。

已知取舍（后续 M4 会做按路径的 review credit）：单工作树内并行会导致门禁互相拦截——上面 worktree 模式就是当前的正解。

## 目录结构

```
dsh/                 dsh 插件包（主线）：plugins/ 宿主插件 + client/ UI 节点包
config/              Claude Code 配置包（M0）
install/             config/ 的安装器（install.ps1 + merge-settings.mjs）
docs/
  ├── roadmap.md     里程碑（M0-M4）
  ├── 设计/          产品设计 01-08（定位/agent体系/闭环/强制层/dsh评估/spike/落地方案/spike报告）
  └── 模块设计/       实现归档（dsh插件包/闭环编排器/UI节点 + M0 四份）
```

## 当前状态（详见 [docs/roadmap.md](docs/roadmap.md)）

- **M0** Claude Code 配置包：已落地（等真实项目终验）
- **M1** dsh 骨架：三发真模型验证通过
- **M2** 闭环编排器：修复-通过-提交 / 跳过被拒 / 升级-解锁 三路径验证通过
- **M3** 可视化：看板 + review 节点用户目验通过；批注确认/验收/待决策节点待做
- **M4** 并行与扩展：未开始

## 设计文档

产品灵魂在 [`docs/设计/`](docs/设计/README.md)：一句话——**Agent 粒度按上下文领域、交付粒度按可验收结果；摘要导航、产物确认事实；工程问题自动闭环、只有产品决策才占用用户注意力**。

## License

MIT（待正式定名后补 LICENSE 文件）。
