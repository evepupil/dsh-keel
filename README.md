# dsh-keel

DeepSeek Harness 插件：把工程方法论焊进 agent 引擎——设计先行 → review 闭环 → 提交门禁。你对 agent 说话，它走流程，系统执法。

> keel = 龙骨：藏在船底看不见，但整条船的稳定与航向由它定住。
>
> 这是 dsh 插件包。同名工作台产品在 [keel-code](https://github.com/evepupil/keel-code)。

## 为什么做

现有编码 agent 的产出方差极大：同一个工具，这一轮结构干净，下一轮就逻辑堆进两个文件、样式散落硬编码、文档与代码脱节——问题烂在结构里，后期改不动。症结不在模型能力，在生成过程没有被约束。

所以 dsh-keel 把工程方法论从「提示词里的建议」变成「基础设施里的强制」：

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

用户在整条流程里只被占用两次：批注设计文档、拍板待决策问题。其余环节 agent 在闭环里自动推进。

## 支持平台

载体：[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）。本包以插件形式挂载，零修改引擎源码。

## 安装

```bash
npm uninstall -g keel-code keel-dsh-bundle keel-dsh-client   # 卸掉旧名（如果装过）
npm install -g @deepseek-ai/dsh dsh-keel
```

要求 Node ≥ 24。

## 快速开始

```bash
cd 你的项目
dsh-keel init      # git / .keel/agents / docs/模块设计 / .gitignore
dsh-keel web       # 起工作台
```

浏览器开 `http://127.0.0.1:3080`：设置→模型配一个 key（机器级，一次即可）→ 把项目目录加为工作区 → 直接说需求。

其他命令：`dsh-keel selftest`、`dsh-keel run "<任务>"`、`dsh-keel board`、`dsh-keel status`、`dsh-keel doctor`。Web UI 里：`/board` 看板节点、`/registry` 名册、`/keel` 说明。

## 并行开发

```bash
git worktree add ../proj-fe -b feat-fe
cd ../proj-fe && dsh-keel init && dsh-keel web --port 0
```

## License

MIT
