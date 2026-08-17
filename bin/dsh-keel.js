#!/usr/bin/env node
// dsh-keel — DeepSeek Harness 插件 CLI
// 子命令：init / web / run / board / status / doctor / selftest
import { runInit } from '../lib/init.mjs'
import { runWeb, runTask } from '../lib/serve.mjs'
import { runBoard, runStatus } from '../lib/board.mjs'
import { runDoctor } from '../lib/doctor.mjs'
import { runSelftest } from '../lib/selftest.mjs'

const HELP = `dsh-keel — DeepSeek Harness 插件 CLI（龙骨：看不见，但抬下限）

用法：
  dsh-keel init            在当前项目初始化（git / .keel/agents / docs 骨架 / .gitignore）
  dsh-keel web [--port N]  启动工作台（自动确保挂载；浏览器开 http://127.0.0.1:3080）
  dsh-keel run "<任务>"    headless 跑一个任务（脚本化回归/CI）
  dsh-keel selftest [--smoke]  自测：静态 + 纯函数 + 无模型管线（--smoke 加真模型冒烟）
  dsh-keel board           终端看板：里程碑 + review 状态 + 待决策 + 名册
  dsh-keel status          精简状态（review credit + 待决策数）
  dsh-keel doctor          自检：node / dsh / 挂载 / key / git

前置：npm install -g @deepseek-ai/dsh，设置里配过任一模型 key（机器级）。
逃生舱（项目内 .keel/config.json）：{"guardFrontend": false, "commitGate": false}`

const [cmd, ...rest] = process.argv.slice(2)

switch (cmd) {
  case 'init': await runInit(rest); break
  case 'web': await runWeb(rest); break
  case 'run': await runTask(rest); break
  case 'selftest': await runSelftest(rest); break
  case 'board': await runBoard(); break
  case 'status': await runStatus(); break
  case 'doctor': await runDoctor(); break
  case 'help': case undefined: case '-h': case '--help':
    console.log(HELP); break
  default:
    console.log(`未知命令：${cmd}\n`)
    console.log(HELP)
    process.exitCode = 1
}
