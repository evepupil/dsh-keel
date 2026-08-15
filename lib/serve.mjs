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
  const dshArgs = ['web']
  if (port) dshArgs.push('--port', String(port))
  dshArgs.push('--patch', patch)
  console.log(`[keel] dsh ${dshArgs.join(' ')}`)
  forward(dshArgs)
}

export async function runTask(args) {
  const task = args.filter((a) => a !== '--').join(' ')
  if (!task) {
    console.error('用法：keel run "<任务>"')
    process.exit(1)
  }
  const { patch, problems } = ensureEnv()
  for (const p of problems) console.error(`[keel] ${p}`)
  if (problems.length > 0) process.exit(1)
  forward(['--profile', 'headless', '--patch', patch, `"${task.replace(/"/g, '\\"')}"`])
}
