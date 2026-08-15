#!/usr/bin/env node
// keel — keel-code 的 CLI 入口
// 子命令：init / web / run / board / status / doctor
import { runInit } from '../lib/init.mjs'
import { runWeb, runTask } from '../lib/serve.mjs'
import { runBoard, runStatus } from '../lib/board.mjs'
import { runDoctor } from '../lib/doctor.mjs'
import { runSelftest } from '../lib/selftest.mjs'

const HELP = `keel — keel-code CLI（龙骨：看不见，但抬下限）

用法：
  keel init            在当前项目初始化 keel（git / .keel/agents / docs 骨架 / .gitignore）
  keel web [--port N]  启动 keel 工作台（自动确保挂载；浏览器开 http://127.0.0.1:3080）
  keel run "<任务>"    headless 跑一个任务（脚本化回归/CI）
  keel selftest [--smoke]  自测：静态 + 纯函数 + 无模型管线（--smoke 加真模型冒烟）
  keel board           终端看板：里程碑 + review 状态 + 待决策 + 名册
  keel status          精简状态（review credit + 待决策数）
  keel doctor          自检：node / dsh / 挂载 / key / git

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
