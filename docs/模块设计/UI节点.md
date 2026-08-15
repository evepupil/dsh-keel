# UI 节点

- **模块定位**：keel 的可视化层——把 review 结果与项目状态渲染成 Web UI 聊天节点。M3 首刀（看板 + review 结果两节点）。
- **对应代码**：`bundles/dsh-client/`（客户端包：package.json + lib/host.js + lib/client.js）、`bundles/dsh-bundle/plugins/loop.ts`（keel/review 事件发射）、`bundles/dsh-bundle/plugins/commands.ts`（/board 与 keel/board 事件）
- **所属里程碑**：[M3 — P3 可视化](../roadmap.md#m3)
- **当前状态**：进行中（宿主/客户端链路全通，浏览器目验待用户）
- **最近更新**：2026-08-15

## 职责与边界

把 keel 的过程数据以富节点呈现：批次 review 结果（verdict 徽标 + 分类 findings 列表）、项目看板（里程碑表 + review credit + 待决策数 + 名册）。数据通道是持久会话事件，节点随会话回放。

不做：批注确认交互节点、验收卡片动作、Trajectory 视图（后续批次）。

## 结构与数据流

```
宿主                                    浏览器
keel_batch_report ──append──> keel/review 事件
/board 命令 ───────append──> keel/board 事件      dsh 会话存储（zstd 落盘）
                                              │ session/event 流
                                              v
                                   客户端 Definition（单事件，seq 作 id）
                                              │ 聚合 State → buildViewNode
                                              v
                                   keyed React 渲染器（conversation.chat.node 槽）
```

客户端包按 dsh 双面约定：package.json `dsh.client: {platform:'web', inject:[…]}`，`exports['./client']` 指向浏览器 bundle。**bundle 手写免构建**——`window.__ModuleLoader__.load({id, factory(require)})` 工厂格式，react 与 client-runtime 由 shell 平台模块表提供，`require()` 即得。

## 关键决策

1. **手写免构建 bundle**：抄真实包产物形状（工厂注册 + 平台 require），跳过 tsdown 构建链。代价：无 JSX（createElement）、类型声明合并缺失（纯运行时 key）。对两节点规模完全可控。
2. **单事件节点用 event.seq 作 id**：cookbook 认可的单事件业务惯用法；每条事件即完整 checkpoint，回放天然确定。
3. **UI 失败不背锅**：emitReview 全部 try/catch——事件写不进去绝不影响闭环工具的返回与门禁。
4. **/board 是宿主命令而非模型工具**：零 token、即点即得；数据在宿主侧解析（roadmap 表格、review-state、名册、待决策计数）后作为事件落会话。
5. **样式走 color-mix(currentColor)**：亮暗主题自适应，不引外部色板（反 AI 味从自己做起）。

## 当前实现

两个 Definition（keel-review、keel-board）+ 两个渲染器 + 注入式 CSS。宿主：loop.ts 四路结果各发一次 review 事件；/board 命令解析四类数据发 board 事件。

**开发期加载方式（Windows 三坑已记）**：客户端包需从 **profile 目录**解析——junction `~/.dsh/profiles/node_modules/@keel/dsh-client → bundles/dsh-client`，cordis.yml 条目用包名 `'@keel/dsh-client'`（file:// 条目名不被客户端扫描解析）；`dsh.client.platform` 是必填字符串（缺了扫描静默跳过）；命令 `input.hint` 不允许空串（dsh-commands 直接 throw）。

## 验证方式

宿主侧已证：服务器日志出现 `commands registered: /registry /board /keel`；`GET /plugins/@keel/dsh-client/client.js` 返回 200 且内容为手写 bundle；web 首页 boot 图引用 `plugins/@keel/dsh-client/client.js`。

浏览器侧（**用户目验通过，2026-08-15**）：`/board` 渲染看板节点（roadmap 缺失提示、review credit、名册行齐全）；随后用户驱动真实批次（GreetingCard 标题下划线 token）走完整闭环——review 第 1 轮通过（无动作 finding 修复后闭环不再空转）、文档/名册同步、提交链完整；agent 还自愈了一次 review-state 工作副本漂移（git restore 回 HEAD 记录）。

遗留观察：review-state.json 被 git 追踪后，工作副本与 HEAD 的漂移需要 agent 手动对齐——待扩展项里记为「状态文件不入库或加一致性校验」。

## 待扩展项

- 设计批注确认节点（读 diff → 回显理解 → 冻结，M3 核心 UX）
- 验收卡片（通过/打回动作回写）
- 待决策队列节点（列表现存条目 + 解决动作）
- review-state.json 的入库策略（不入库，或提交门禁加一致性校验——本轮出现过工作副本漂移需 agent 手动 restore）
- Trajectory 视图适配
- 正式构建链（tsdown + JSX + 类型合并）替代手写 bundle
- 发布期去 junction（npm 包分发）

## 改动历史

| 日期 | 改动 |
|---|---|
| 2026-08-15 | M3 首刀：看板 + review 结果两节点，手写免构建客户端包；排掉三个加载坑（profile 解析、platform 必填、空 hint） |
