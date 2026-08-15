import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-roster'
export const inject = ['tools', 'subagents']

const CWD = process.cwd()

interface SidecarEntry {
  file: string
  fm: Record<string, string>
}

function readSidecar(): SidecarEntry[] {
  const dir = resolve(CWD, '.cadence', 'agents')
  if (!existsSync(dir)) return []
  const out: SidecarEntry[] = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    try {
      const txt = readFileSync(join(dir, f), 'utf8')
      const fm: Record<string, string> = {}
      const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/)
      if (m) {
        for (const line of m[1].split(/\r?\n/)) {
          const mm = line.match(/^([\w-]+):\s*(.*)$/)
          if (mm) fm[mm[1]] = mm[2].trim()
        }
      }
      out.push({ file: f.replace(/\.md$/, ''), fm })
    } catch { /* 跳过坏文件 */ }
  }
  return out
}

function gitDiffSince(base: string, range: string): Promise<string> {
  return new Promise((res) => {
    const child = spawn(`git diff --name-only ${base} -- "${range}"`, { cwd: CWD, shell: true, windowsHide: true })
    let out = ''
    child.stdout?.on('data', (d) => { out += d })
    child.on('error', () => res(''))
    child.on('close', () => res(out.trim()))
  })
}

async function staleness(fm: Record<string, string>): Promise<string> {
  const base = fm['base-commit']
  const range = fm['code-range']
  if (!base || !range) return 'unknown'
  const changed = await gitDiffSince(base, range)
  if (changed === '') return 'fresh'
  const n = changed === '' ? 0 : changed.split('\n').filter(Boolean).length
  return n > 0 ? `stale(${n})` : 'fresh'
}

interface LooseSubagents { listChildren?: (id: string) => Promise<unknown[]> }
interface LooseExecAgent { id?: string }

async function buildRoster(ctx: Context, agent?: LooseExecAgent): Promise<string> {
  const lines: string[] = ['[cadence 名册]（摘要导航，产物确认事实；fresh=未被动过，stale(n)=基准 commit 后 n 个文件被改）', '']

  const children = await (async () => {
    const sub = (ctx as unknown as { subagents?: LooseSubagents }).subagents
    if (sub?.listChildren && agent?.id) {
      try { return await sub.listChildren(agent.id) } catch { return [] }
    }
    return []
  })()
  if (children.length > 0) {
    lines.push('## 引擎子 agent（continuable）')
    for (const c of children) {
      const e = c as { id?: string; mode?: string; label?: string; activity?: string }
      lines.push(`- ${e.id ?? '?'} | ${e.label ?? e.mode ?? '?'} | ${e.activity ?? '?'}`)
    }
    lines.push('')
  }

  const sidecar = readSidecar()
  if (sidecar.length > 0) {
    lines.push('## 项目名册（.cadence/agents/）')
    for (const s of sidecar) {
      const st = await staleness(s.fm)
      lines.push(
        `- ${s.fm.name ?? s.file} | 职责:${s.fm.role ?? '—'} | 代码:${s.fm['code-range'] ?? '—'} | 状态:${s.fm.status ?? '—'} | commit:${s.fm['base-commit'] ?? '—'} | 新鲜度:${st}` +
        (s.fm.unresolved ? ` | 未解决:${s.fm.unresolved}` : ''),
      )
    }
  } else if (children.length === 0) {
    lines.push('（名册为空：还没有任何 agent 摘要。完成交付批次后把摘要写到 .cadence/agents/<name>.md）')
  }
  return lines.join('\n')
}

export function apply(ctx: Context) {
  console.log('[cadence] roster tool registered (cadence_roster)')

  ctx.tools.register({
    name: 'cadence_roster',
    description: '查看 cadence agent 名册：引擎 continuable 子 agent + .cadence/agents/ 摘要（含 code-range 相对 base-commit 的过期标记）。路由和接续工作前先查这个。',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      schema: { type: 'string' },
      render: (_args: unknown, value: unknown) => [{ type: 'text', text: String(value) }],
    },
    async execute(_args: unknown, exec: { agent?: LooseExecAgent }) {
      return buildRoster(ctx, exec.agent)
    },
  })
}
