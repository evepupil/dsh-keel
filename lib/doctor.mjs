// keel doctor —— 环境自检
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { PKG_ROOT, ensurePatch, ensureClientLink, credentialNames } from './env.mjs'

function dshVersion() {
  try {
    const r = spawnSync('dsh --version', { shell: true, encoding: 'utf8', timeout: 15000 })
    if (r.status !== 0) return null
    return (r.stdout ?? '').trim().split('\n')[0] || '(空)'
  } catch { return null }
}

export function runDoctor() {
  const results = []

  const nv = process.versions.node.split('.').map(Number)
  results.push([nv[0] >= 24, `node ${process.versions.node}（需 ≥24，.ts 原生加载）`])

  const dv = dshVersion()
  results.push([Boolean(dv), dv ? `dsh ${dv}` : 'dsh 不可用 → npm install -g @deepseek-ai/dsh'])

  const patch = ensurePatch()
  results.push([existsSync(patch), `patch 就绪：${patch}`])

  const link = ensureClientLink()
  results.push([link.ok, link.ok ? `客户端包链接：${link.path}` : `${link.err}`])

  const creds = credentialNames()
  results.push([creds.length > 0, creds.length > 0 ? `已配 key：${creds.join('、')}` : '未配模型 key → keel web 后在设置→模型里配'])

  results.push([existsSync(join(PKG_ROOT, 'bundles', 'dsh-bundle', 'index.ts')), 'bundle 入口在位'])
  results.push([existsSync(join(PKG_ROOT, 'bundles', 'dsh-client', 'lib', 'client.js')), 'client bundle 在位'])

  results.push([existsSync(join(process.cwd(), '.git')), `当前目录 ${existsSync(join(process.cwd(), '.git')) ? '是' : '不是'} git 仓库（门禁需要）`])

  let fail = 0
  for (const [ok, msg] of results) {
    if (!ok) fail++
    console.log(`${ok ? '✅' : '❌'} ${msg}`)
  }
  console.log(fail === 0 ? '\n全部就绪：dsh-keel web 即可开工。' : `\n${fail} 项待处理（❌ 行内有提示）。`)
  if (fail > 0) process.exitCode = 1
}
