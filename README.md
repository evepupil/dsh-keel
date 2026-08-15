# keel-code

一套焊进 agent 引擎的 AI 开发工作流程：设计先行 → review 闭环 → 提交门禁。你对 agent 说话，它走流程，系统执法——跳过流程在机械上不可达。

> keel = 龙骨：藏在船底看不见，但整条船的稳定与航向由它定住。

## 为什么做

现有编码 agent 的产出方差极大：同一个工具，这一轮结构干净，下一轮就逻辑堆进两个文件、样式散落硬编码、文档与代码脱节——问题烂在结构里，后期改不动。症结不在模型能力，在生成过程没有被约束：好结构依赖使用者会问、agent 自觉遵守，而这两样都不可靠。

所以 keel-code 把工程方法论从「提示词里的建议」变成「基础设施里的强制」：

- agent 想没设计就写码 → guard 在工具执行层拒绝
- 想绕过 review 提交 → 门禁凭工作树指纹拒绝
- 需求有歧义想自行取舍 → 拦下转述，等用户拍板

**约定优于提示词**：规范由系统执行，产出质量与使用者的提示技巧解耦。

## 工作流程

```
说需求 → 设计文档（等你批注，冻结后才实现）→ 实现（guard 执法）
      → keel_batch_report（绑定入口，不可跳过）→ 独立 reviewer 复核
          ├─ 确定性问题 → 修复指令自动回传 → 修完再报 → 通过
          ├─ 产品/需求问题 → docs/review/待决策.md → 逐条转述用户
          └─ 连续 3 轮不过 → 强制升级，停下找人
      → 验收简述 → git commit（门禁凭 review-pass 记录放行）
```

用户在整条流程里只被占用两次：批注设计文档、拍板待决策问题。其余环节 agent 在闭环里自动推进；工程中间产物（token、迁移、格式化）不打断用户，review 结果以卡片渲染在会话里。

设计原则：

- **柔性 agent**：没有固定编制，按上下文领域按需创建（continuable 子会话，Web UI 里可直接点进去聊）；名册落 `.keel/agents/`，摘要带过期标记
- **刚性闭环**：review→修复→验收是唯一绑定的环节，机械执法
- **前端反 AI 味**：设计系统先于业务页面、token 单一数据源、禁 emoji 图标/渐变/空话文案——由 guard 和 reviewer 双层核查
- **逃生舱**：每条强制可关（`.keel/config.json`），关闭动作留在仓库里可见

## 支持平台

当前载体：[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）。keel 以插件包形式挂载（方法论提示词、guard、提交门禁、闭环编排器、名册、Web UI 节点），零修改引擎源码，`MIT` 分发。

`config/` 下的 Claude Code 配置包是早期版本（M0），作为方法论的独立验证场保留。

## 安装

```bash
npm install -g @deepseek-ai/dsh keel-code
```

要求 Node ≥ 24（.ts 原生加载）。

## 快速开始

```bash
cd 你的项目
keel init      # git / .keel/agents / docs/模块设计 / .gitignore
keel web       # 起工作台
```

浏览器开 `http://127.0.0.1:3080`：设置→模型配一个 key（机器级，一次即可）→ 把项目目录加为工作区 → 直接说需求。

其他命令：`keel selftest`（改动后一键自测：静态 + 纯函数 + 无模型管线，`--smoke` 加真模型冒烟）、`keel run "<任务>"`（headless，回归/CI 用）、`keel board`（终端看板）、`keel status`、`keel doctor`（环境自检）。Web UI 里：`/board` 看板节点、`/registry` 名册、`/keel` 说明。

## 并行开发

提交门禁按工作树核验 review 记录——并行的方式是一个 agent 一个 git worktree，状态天然隔离：

```bash
git worktree add ../proj-fe -b feat-fe
cd ../proj-fe && keel init && keel web --port 0   # 端口 0 = 自动挑空闲端口
# 各自走完整闭环，完成后回主仓 git merge
```

## 仓库结构

```
bin/ + lib/            keel CLI（init/web/run/board/status/doctor）
bundles/dsh-bundle/    宿主插件：方法论提示词、guard、门禁、闭环编排器、名册、命令
bundles/dsh-client/    Web UI 节点（看板、review 结果）
config/                Claude Code 配置包（M0，方法论验证场）
docs/                  roadmap + 设计文档（01-08）+ 模块设计归档
```

设计与实现文档见 [docs/](docs/roadmap.md)：产品定位、agent 体系、闭环机制、dsh 评估与 spike 记录。

## License

MIT
