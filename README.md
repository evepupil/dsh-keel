# cadence-code

一套融合完整 AI 开发工程方法论的工作台，落在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）插件层。目标：**抬高产出下限**——让哪怕小白也能用较低人力产出结构干净、前端不丑、可扩展、可上线的产品。柔性 agent 使用（可退化成普通工具）+ 刚性开发流程（设计先行、review 闭环、强制层拦违规），想跳过流程在机械上不可达。

> 工作名 cadence-code（命名待定）。核心理念：**约定优于提示词**——方法论活在绕不过去的基础设施里，不靠 agent 自觉。

## 双载体

| 载体 | 位置 | 说明 |
|---|---|---|
| **dsh 插件包**（主线） | [`dsh/`](dsh/README.md) | 方法论提示词 + 强制层 + 闭环编排器（`cadence_batch_report`）+ 名册 + Web UI 节点 |
| Claude Code 配置包（方法论验证场） | [`config/`](config/) | M0 产物：CLAUDE.md / commands / skills / hooks / 名册约定，装进任意项目 |

## 快速开始（dsh 主线）

```powershell
# 目标项目里已 npm install @deepseek-ai/dsh
node dsh/gen-patch.mjs                 # 生成本机 cordis.yml
# 链接客户端包（cmd）：见 dsh/README.md 三步
node_modules/.bin/dsh web --patch <本仓库>/dsh/cordis.yml
```

之后：`/board` 看板、`/cadence` 说明；实现批次完成后 agent 必须调 `cadence_batch_report`——独立只读 reviewer 复核，确定性问题的修复指令自动回传，通过后写 review-pass 记录，`git commit` 门禁凭记录放行。产品/需求类问题落 `docs/review/待决策.md` 转述用户。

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
