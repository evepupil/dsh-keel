// keel web / keel run —— 确保 environment 后转发 dsh
import { spawn } from 'node:child_process'
import { ensureEnv } from './env.mjs'

function forward(dshArgs) {
  const child = spawn('dsh', dshArgs, { stdio: 'inherit', shell: true })
  child.on('error', (e) => {
    console.error(`[keel] 启动 dsh 失败：${e.message}`)
    console.error('先安装引擎：npm install -g @deepseek-ai/dsh')
    process.exit(1)
  })
  child.on('close', (code) => { process.exit(code ?? 0) })
}

export async function runWeb(args) {
  const portIdx = args.indexOf('--port')
  const port = portIdx >= 0 ? args[portIdx + 1] : null
  const { patch, problems } = ensureEnv()
  for (const p of problems) console.error(`[keel] ${p}`)
  if (problems.length > 0) process.exit(1)
  console.log(`[keel] patch: ${patch}`)
  // dsh 参数顺序有讲究：--patch 必须紧跟 web 子命令、先于 web 自己的选项（--host/--port）；
  // 放根级会被 web 拒绝（"takes none of parent"），放 --port 之后会被当未知项报错
  const dshArgs = ['web', '--patch', patch]
  if (port) dshArgs.push('--port', String(port))
  console.log(`[keel] dsh ${dshArgs.join(' ')}`)
  forward(dshArgs)
}

export async function runTask(args) {
  const task = args.filter((a) => a !== '--').join(' ')
  if (!task) {
    console.error('用法：dsh-keel run "<任务>"')
    process.exit(1)
  }
  const { patch, problems } = ensureEnv()
  for (const p of problems) console.error(`[keel] ${p}`)
  if (problems.length > 0) process.exit(1)
  forward(['--patch', patch, '--profile', 'headless', `"${task.replace(/"/g, '\\"')}"`])
}
