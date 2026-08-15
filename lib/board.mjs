// keel board / keel status —— 终端版看板与状态（解析器与插件共用同一份：bundles/dsh-bundle/plugins/commands.ts）
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PKG_ROOT } from './env.mjs'

const CWD = process.cwd()

async function shared() {
  return import(pathToFileURL(join(PKG_ROOT, 'bundles', 'dsh-bundle', 'plugins', 'commands.ts')).href)
}

function readReviewState() {
  try { return JSON.parse(readFileSync(resolve(CWD, '.keel', 'review-state.json'), 'utf8')) }
  catch { return null }
}

async function agents() {
  const { parseFrontmatter } = await shared()
  const dir = resolve(CWD, '.keel', 'agents')
  if (!existsSync(dir)) return []
  const rows = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    rows.push(parseFrontmatter(readFileSync(join(dir, f), 'utf8')))
  }
  return rows
}

async function milestones() {
  const { parseRoadmapText } = await shared()
  const p = resolve(CWD, 'docs', 'roadmap.md')
  if (!existsSync(p)) return null
  return parseRoadmapText(readFileSync(p, 'utf8'))
}

function decisionsCount() {
  const p = resolve(CWD, 'docs', 'review', '待决策.md')
  if (!existsSync(p)) return 0
  return (readFileSync(p, 'utf8').match(/^## /gm) ?? []).length
}

export async function runBoard() {
  const st = readReviewState()
  const ms = await milestones()
  const ag = await agents()
  const dec = decisionsCount()

  console.log(`keel 看板 · ${CWD}\n`)
  if (ms === null) console.log('里程碑：（无 docs/roadmap.md）')
  else if (ms.length === 0) console.log('里程碑：（roadmap 无 M 行）')
  else {
    console.log('里程碑：')
    for (const [m, goal, status] of ms.map((x) => [x.milestone, x.goal, x.status])) console.log(`  ${m.padEnd(4)} ${status.padEnd(6)} ${goal.slice(0, 50)}`)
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

export async function runStatus() {
  const st = readReviewState()
  const dec = decisionsCount()
  const credit = st?.lastPass ? `pass@${st.lastPass.tree}` : 'none'
  const ms = await milestones()
  console.log(`review=${credit} decisions=${dec} agents=${(await agents()).length} roadmap=${ms ? 'yes' : 'no'}`)
}
