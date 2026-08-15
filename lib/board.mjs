// keel board / keel status —— 终端版看板与状态（纯读文件）
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const CWD = process.cwd()

function readReviewState() {
  try { return JSON.parse(readFileSync(resolve(CWD, '.keel', 'review-state.json'), 'utf8')) }
  catch { return null }
}

function agents() {
  const dir = resolve(CWD, '.keel', 'agents')
  if (!existsSync(dir)) return []
  const rows = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    const fm = {}
    const m = readFileSync(join(dir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (m) for (const line of m[1].split(/\r?\n/)) {
      const mm = line.match(/^([\w-]+):\s*(.*)$/)
      if (mm) fm[mm[1]] = mm[2].trim()
    }
    rows.push(fm)
  }
  return rows
}

function milestones() {
  const p = resolve(CWD, 'docs', 'roadmap.md')
  if (!existsSync(p)) return null
  const rows = []
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t.startsWith('|') || t.includes('---')) continue
    const cells = t.split('|').map((c) => c.trim()).filter((_, i, a) => i > 0 && i < a.length)
    if (cells.length < 3) continue
    const name = cells[0].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    if (/^M\d/.test(name)) rows.push([name, cells[1], cells[2]])
  }
  return rows
}

function decisionsCount() {
  const p = resolve(CWD, 'docs', 'review', '待决策.md')
  if (!existsSync(p)) return 0
  return (readFileSync(p, 'utf8').match(/^## /gm) ?? []).length
}

export function runBoard() {
  const st = readReviewState()
  const ms = milestones()
  const ag = agents()
  const dec = decisionsCount()

  console.log(`keel 看板 · ${CWD}\n`)
  if (ms === null) console.log('里程碑：（无 docs/roadmap.md）')
  else if (ms.length === 0) console.log('里程碑：（roadmap 无 M 行）')
  else {
    console.log('里程碑：')
    for (const [m, goal, status] of ms) console.log(`  ${m.padEnd(4)} ${status.padEnd(6)} ${goal.slice(0, 50)}`)
  }
  console.log()
  if (st?.lastPass) {
    console.log(`review credit：● 通过（${st.lastPass.at}）批次「${(st.lastPass.batch ?? '').slice(0, 60)}」tree=${st.lastPass.tree}`)
  } else {
    console.log('review credit：○ 无记录（首次提交前需走一轮 keel_batch_report）')
  }
  console.log(`待决策：${dec > 0 ? `▲ ${dec} 条（docs/review/待决策.md）` : '无'}`)
  if (ag.length > 0) {
    console.log('\n名册：')
    for (const a of ag) console.log(`  ${(a.name ?? '?').padEnd(12)} ${a.status ?? ''} ${(a.role ?? '').slice(0, 40)}  commit:${a['base-commit']?.slice(0, 7) ?? '—'}`)
  } else {
    console.log('\n名册：（空）')
  }
}

export function runStatus() {
  const st = readReviewState()
  const dec = decisionsCount()
  const credit = st?.lastPass ? `pass@${st.lastPass.tree}` : 'none'
  console.log(`review=${credit} decisions=${dec} agents=${agents().length} roadmap=${milestones() ? 'yes' : 'no'}`)
}
