// keel init —— 项目侧初始化（幂等）
import { existsSync, mkdirSync, copyFileSync, appendFileSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { PKG_ROOT } from './env.mjs'

const GITIGNORE_LINES = [
  '# keel-code',
  '*.log',
  '.keel/review-state.json',
]

export async function runInit(_args) {
  const cwd = process.cwd()
  const did = []

  if (!existsSync(join(cwd, '.git'))) {
    const r = spawnSync('git init', { cwd, shell: true })
    did.push(r.status === 0 ? 'git 仓库已初始化' : 'git init 失败（请手动处理）')
  } else {
    did.push('git 仓库已存在')
  }

  const agentsDir = join(cwd, '.keel', 'agents')
  mkdirSync(agentsDir, { recursive: true })
  const tplSrc = join(PKG_ROOT, 'config', 'keel', 'agents', '_template.md')
  const tplDst = join(agentsDir, '_template.md')
  if (!existsSync(tplDst)) {
    if (existsSync(tplSrc)) { copyFileSync(tplSrc, tplDst); did.push('.keel/agents/_template.md 已创建') }
    else { writeFileSync(tplDst, TEMPLATE_FALLBACK); did.push('.keel/agents/_template.md 已创建（内置兜底版）') }
  } else {
    did.push('.keel/agents/ 已存在')
  }

  mkdirSync(join(cwd, 'docs', '模块设计'), { recursive: true })
  did.push('docs/模块设计/ 已就绪')

  const gi = join(cwd, '.gitignore')
  if (!existsSync(gi)) {
    writeFileSync(gi, GITIGNORE_LINES.join('\n') + '\n')
    did.push('.gitignore 已创建（含 .keel/review-state.json、*.log）')
  } else {
    const cur = readFileSync(gi, 'utf8')
    const missing = GITIGNORE_LINES.filter((l) => l !== '# keel-code' && !cur.includes(l))
    if (missing.length > 0) {
      appendFileSync(gi, (cur.endsWith('\n') ? '' : '\n') + '\n# keel-code\n' + missing.join('\n') + '\n')
      did.push(`.gitignore 已追加：${missing.join('、')}`)
    } else {
      did.push('.gitignore 已含 keel 规则')
    }
  }

  console.log(`[keel] init 完成（${cwd}）`)
  for (const d of did) console.log(`  - ${d}`)
  console.log('\n下一步：dsh-keel web  →  浏览器开 http://127.0.0.1:3080 → 选工作区 → 直接说需求。')
}

const TEMPLATE_FALLBACK = `---
name: <agent名>
role: <一句话职责>
context-scope: <上下文领域>
code-range: <代码范围 glob>
status: 空闲
base-commit:
code-hash:
current-understanding:
key-artifacts:
recent-work:
unresolved:
suitable-for:
not-suitable-for:
summary-version:
---
`
