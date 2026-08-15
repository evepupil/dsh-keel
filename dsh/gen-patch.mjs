#!/usr/bin/env node
// 生成本机可用的 dsh/cordis.yml（file:// 绝对路径版）。
// 仓库不提交生成的 cordis.yml（每台机器路径不同），只提交本脚本与 cordis.example.yml。
// 用法：node dsh/gen-patch.mjs   然后在目标项目里：dsh web --patch <repo>/dsh/cordis.yml
import { readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const ORDER = ['methodology', 'guard-frontend', 'commit-gate', 'lint-on-write', 'doc-prune-nudge', 'roster', 'loop', 'commands']

const plugins = readdirSync(join(here, 'plugins'))
  .filter((f) => f.endsWith('.ts'))
  .sort((a, b) => ORDER.indexOf(a.replace('.ts', '')) - ORDER.indexOf(b.replace('.ts', '')))

const lines = [
  '# 由 dsh/gen-patch.mjs 生成（本机 file:// 路径）——勿提交、勿手改',
  '- insert:',
]
for (const f of plugins) {
  const id = f.replace('.ts', '')
  lines.push(`    - id: cadence-${id}`, `      name: '${pathToFileURL(join(here, 'plugins', f)).href}'`)
}
lines.push(`    - id: cadence-ui`, `      name: '@cadence/dsh-client'`)

writeFileSync(join(here, 'cordis.yml'), lines.join('\n') + '\n')
console.log(`[gen-patch] 写入 dsh/cordis.yml（${plugins.length} 个插件 + 客户端包）`)

const scopeDir = join(process.env.USERPROFILE ?? process.env.HOME ?? '', '.dsh', 'profiles', 'node_modules', '@cadence')
console.log('[gen-patch] 客户端包需可从 dsh profile 目录解析为 @cadence/dsh-client。尚未链接时执行（Windows，cmd）：')
if (!existsSync(scopeDir)) console.log(`  mkdir "${scopeDir}"`)
console.log(`  mklink /J "${join(scopeDir, 'dsh-client')}" "${join(here, 'client')}"`)
