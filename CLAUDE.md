# keel-code

把开发方法论焊进 agent 引擎的工作台：dsh 插件包（主线）+ Claude Code 配置包（方法论验证场）。**抬高产出下限**——结构干净、前端不丑、可扩展、可上线，少返工。

> 工作名 keel-code（命名待定，见 docs/设计/01）。

## 这是什么

理念：**约定优于提示词**。好结构不能靠用户会问，必须让 agent 自动遵守约定——所以方法论活在「绕不过去的基础设施」里（guard / 提交门禁 / 闭环编排器），提示词只讲规则和为什么。

- **柔性 agent**：没有固定编制，建 agent 时注入职责；拒绝推荐就退化成普通工具 + review 工作流，可接受。
- **刚性闭环**：进入实现必走 `keel_batch_report`（绑定入口）→ 独立只读 reviewer → 确定性问题自动修 → 待决策转述用户 → review-pass 凭工作树指纹放行提交。
- **前端反 AI 味**：设计系统先于业务页面（guard 强制）、token 单一数据源、反模式清单（禁 emoji 图标/紫粉渐变/空话文案）。

## 目录结构

```
dsh/                 主线：dsh 插件包（plugins/ 宿主插件 + client/ UI 节点包），见 dsh/README.md
config/              Claude Code 配置包（M0 方法论验证场）
install/             config/ 安装器
docs/
  ├── roadmap.md     里程碑 M0-M4（一句话进度 + 模块文档入口）
  ├── 设计/          产品设计（定位/agent体系/闭环/强制层/dsh评估与spike/落地方案）
  └── 模块设计/       实现归档（dsh插件包/闭环编排器/UI节点/M0 四份）
```

## 开发约定

- 改 `dsh/plugins/` 或 `dsh/client/`，同步改 `docs/模块设计/` 对应文档；文档与代码不一致时立即修文档。
- roadmap 只记一句话进度；里程碑状态只用：未开始/进行中/阻塞/已完成。没有测试或可运行结果，不标已完成。
- **dsh 插件**：零外部运行时 import（只 `node:*`；类型 import 擦除）；工具 parameters 手写 JSON Schema（根必须 `type:'object'`，DSL map 会毒死全部会话）；UI 数据走 `session.append` 持久事件且 try/catch 不背锅。
- **门禁**：插件改完 `node -e "import('file:///<绝对路径>')"` 校验；客户端 `node --check dsh/client/lib/client.js`；行为回归用 headless（`--profile headless --patch <repo>/dsh/cordis.yml "<任务>"`，纯 stdout）。
- 分发：npm 包形态（`bin/keel.mjs` + `lib/` + `bundles/`），`npm i -g .` 后用 `keel` 命令；`keel web`/`run` 自动确保机器级挂载（patch 重写 + junction 自愈，见 docs/模块设计/分发CLI）。改 bundle 后要 `npm i -g .` 重新安装全局才生效。
- M0 的 `config/` 改动走原门禁：hooks 过 `node --check` + 行为测试；installer 干跑幂等验证。
- 换行：`.gitattributes` 固定；`.ps1/.cmd/.bat` CRLF，其余 LF。`install.ps1` 必须 UTF-8 BOM。
- commit 消息中文、说 why；一次多需求拆多个 commit；关联远端时门禁过完直接 push。

## 当前状态

M0（配置包，待真实项目终验）· M1（dsh 骨架 ✅）· M2（闭环编排器 ✅ 三路径）· M3（可视化，看板+review 节点已验，剩批注/验收/待决策节点）· M4（未开始）。详见 [docs/roadmap.md](docs/roadmap.md)。
