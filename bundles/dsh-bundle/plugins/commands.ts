import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { readReviewState } from './loop.ts'

export const name = 'keel-commands'
export const inject = ['commands']

const CWD = process.cwd()

interface CommandInvocation {
  agent: { id?: string; session?: { append?: (type: string, data: unknown) => unknown } }
  rawInput: string
}
interface CommandResult { kind: 'success' | 'error'; text: string }

const HELP = `keel 工作流：讨论 → /设计确认 → 实现（绑定 review→修复→验收）→ 下一批
- 设计文档：docs/模块设计/<模块>.md（七节结构），确认后冻结
- 名册：.keel/agents/<name>.md；工具 keel_roster 可查（含过期标记）
- 强制层：guard-frontend（设计系统未建拦业务页）、commit-gate（typecheck/lint/test/cargo clippy 不过拦提交）
- 逃生舱：.keel/config.json {"guardFrontend": false, "commitGate": false}
- /registry 查看名册摘要；/board 渲染看板节点（里程碑+review+待决策+名册）`

function rosterSummary(): string {
  const dir = resolve(CWD, '.keel', 'agents')
  if (!existsSync(dir)) return '名册为空（.keel/agents/ 不存在）'
  const rows: string[] = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    try {
      const fm = parseFrontmatter(readFileSync(join(dir, f), 'utf8'))
      rows.push(`${fm.name ?? f.replace(/\.md$/, '')} | ${fm.role ?? '—'} | ${fm.status ?? '—'} | ${fm['base-commit'] ?? '—'}`)
    } catch { /* skip */ }
  }
  return rows.length > 0 ? rows.join('\n') : '名册为空'
}

/** 纯函数：解析 frontmatter 键值（供 CLI/自测共用）。 */
export function parseFrontmatter(text: string): Record<string, string> {
  const fm: Record<string, string> = {}
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const mm = line.match(/^([\w-]+):\s*(.*)$/)
    if (mm) fm[mm[1]] = mm[2].trim()
  }
  return fm
}

/** 纯函数：从 roadmap 文本提取 M 里程碑行（供 CLI/自测共用）。 */
export function parseRoadmapText(text: string): { milestone: string; goal: string; status: string }[] {
  const milestones: { milestone: string; goal: string; status: string }[] = []
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (!t.startsWith('|') || t.includes('---')) continue
    const cells = t.split('|').map((c) => c.trim()).filter((_, i, a) => i > 0 && i < a.length)
    if (cells.length < 3) continue
    const name = cells[0].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    if (!/^M\d/.test(name)) continue
    milestones.push({ milestone: name, goal: cells[1], status: cells[2] })
  }
  return milestones
}

interface SidecarRow { name: string; role: string; status: string; baseCommit: string }

function sidecarRows(): SidecarRow[] {
  const dir = resolve(CWD, '.keel', 'agents')
  if (!existsSync(dir)) return []
  const rows: SidecarRow[] = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    try {
      const fm = parseFrontmatter(readFileSync(join(dir, f), 'utf8'))
      rows.push({ name: fm.name ?? f.replace(/\.md$/, ''), role: fm.role ?? '', status: fm.status ?? '', baseCommit: fm['base-commit'] ?? '' })
    } catch { /* skip */ }
  }
  return rows
}

function parseRoadmap(): { milestones: { milestone: string; goal: string; status: string }[]; missing: boolean } {
  const p = resolve(CWD, 'docs', 'roadmap.md')
  if (!existsSync(p)) return { milestones: [], missing: true }
  return { milestones: parseRoadmapText(readFileSync(p, 'utf8')), missing: false }
}

function decisionsCount(): number {
  const p = resolve(CWD, 'docs', 'review', '待决策.md')
  if (!existsSync(p)) return 0
  return (readFileSync(p, 'utf8').match(/^## /gm) ?? []).length
}

function buildBoardPayload(): Record<string, unknown> {
  const { milestones, missing } = parseRoadmap()
  return {
    at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    roadmap: !missing,
    milestones,
    review: readReviewState(),
    decisions: decisionsCount(),
    agents: sidecarRows(),
  }
}

interface LooseCommands {
  register: (def: unknown) => () => void
}

export function apply(ctx: Context) {
  const commands = (ctx as unknown as { commands?: LooseCommands }).commands
  if (!commands) {
    console.log('[keel] commands service unavailable — /registry /board /keel not registered')
    return
  }
  commands.register({
    name: 'registry',
    description: '查看 keel agent 名册摘要（宿主侧，不消耗模型轮次）',
    handler: (_inv: CommandInvocation): CommandResult => ({ kind: 'success', text: rosterSummary() }),
  })
  commands.register({
    name: 'board',
    description: '渲染 keel 看板节点：里程碑 + review 状态 + 待决策数 + 名册',
    handler: (inv: CommandInvocation): CommandResult => {
      const payload = buildBoardPayload()
      try {
        inv.agent?.session?.append?.('keel/board', payload)
        return { kind: 'success', text: '看板已作为节点渲染（若未见，刷新页面后重试）。' }
      } catch (e) {
        return { kind: 'error', text: '看板事件写入失败：' + String(e) }
      }
    },
  })
  commands.register({
    name: 'keel',
    description: 'keel 工作流与强制层说明',
    handler: (_inv: CommandInvocation): CommandResult => ({ kind: 'success', text: HELP }),
  })
  console.log('[keel] commands registered: /registry /board /keel')
}
