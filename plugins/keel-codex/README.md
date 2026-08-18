# Keel Codex

Keel Codex 把本项目里能稳定迁移到 Codex 的部分整理成原生插件：

- skills/：方法论、设计确认、实现闭环、review、文档修剪、agent 名册。
- hooks/：会话开始注入名册；apply_patch 写业务页面前检查设计系统；提交前运行项目已有检查；提交后提醒同步文档。
- scripts/record-review-pass.mjs：给需要严格 review-pass 门禁的项目提供手动记录桥接。

插件不包含 dsh/Cordis runtime、聊天 UI、看板、keel_batch_report 自动 reviewer 或自定义 slash command。这些功能依赖宿主编排 API，迁移后会增加复杂度，当前版本直接砍掉。

## 安装

仓库内 marketplace 入口位于 .agents/plugins/marketplace.json。开发期间可以把 plugins/keel-codex 作为本地插件源安装；安装后需要在 Codex 的 /hooks 中审核并信任本插件 hooks。

插件默认发现 hooks/hooks.json，因此 manifest 有意只声明 skills/。这是为了兼容本仓库使用的本地插件校验器。

## 项目配置

输入异常、缺少可选工具或 formatter 时 hook 默认 fail-open；项目检查明确失败时提交门禁会拦截。项目可以在 .keel/config.json 中关闭单项：

~~~json
{
  "guardFrontend": false,
  "commitGate": false,
  "commitGateRequireReview": true,
  "commitGateCargoTest": true
}
~~~

新项目没有 review-state.json 时，提交门禁只运行项目自己在 package.json 中声明的 typecheck、tsc、lint、test，以及存在 Rust 工程时的 cargo clippy。已有 .keel/review-state.json，或显式设置 commitGateRequireReview: true 后，门禁还会核对 review-pass 的工作树指纹。

完成一次独立 review 后，可以从已安装插件目录运行：

~~~text
node scripts/record-review-pass.mjs --batch "本批完成了什么"
~~~

## 验证

在仓库根目录运行：

~~~text
python C:\Users\zhoutao\.codex\skills\.system\plugin-creator\scripts\validate_plugin.py plugins\keel-codex
node --test plugins\keel-codex\tests\hooks.test.mjs
~~~
