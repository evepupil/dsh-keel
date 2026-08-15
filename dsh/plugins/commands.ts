import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-commands'
export const inject = ['commands']

const CWD = process.cwd()

interface CommandInvocation {
  agent: { id?: string }
  rawInput: string
}
interface CommandResult { kind: 'success' | 'error'; text: string }

const HELP = `cadence 工作流：讨论 → /设计确认 → 实现（绑定 review→修复→验收）→ 下一批
- 设计文档：docs/模块设计/<模块>.md（七节结构），确认后冻结
- 名册：.cadence/agents/<name>.md；工具 cadence_roster 可查（含过期标记）
- 强制层：guard-frontend（设计系统未建拦业务页）、commit-gate（typecheck/lint/test/cargo clippy 不过拦提交）
- 逃生舱：.cadence/config.json {"guardFrontend": false, "commitGate": false}
- /registry 查看名册摘要`

function rosterSummary(): string {
  const dir = resolve(CWD, '.cadence', 'agents')
  if (!existsSync(dir)) return '名册为空（.cadence/agents/ 不存在）'
  const rows: string[] = []
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.md') || f === '_template.md') continue
    try {
      const txt = readFileSync(join(dir, f), 'utf8')
      const fm: Record<string, string> = {}
      const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/)
      if (m) for (const line of m[1].split(/\r?\n/)) {
        const mm = line.match(/^([\w-]+):\s*(.*)$/)
        if (mm) fm[mm[1]] = mm[2].trim()
      }
      rows.push(`${fm.name ?? f.replace(/\.md$/, '')} | ${fm.role ?? '—'} | ${fm.status ?? '—'} | ${fm['base-commit'] ?? '—'}`)
    } catch { /* skip */ }
  }
  return rows.length > 0 ? rows.join('\n') : '名册为空'
}

export function apply(ctx: Context) {
  ctx.inject(['commands'], (commandCtx: Context) => {
    commandCtx.commands.register({
      name: 'registry',
      description: '查看 cadence agent 名册摘要（宿主侧，不消耗模型轮次）',
      handler: (_inv: CommandInvocation): CommandResult => ({ kind: 'success', text: rosterSummary() }),
    } as never)
    commandCtx.commands.register({
      name: 'cadence',
      description: 'cadence 工作流与强制层说明',
      handler: (_inv: CommandInvocation): CommandResult => ({ kind: 'success', text: HELP }),
    } as never)
    console.log('[cadence] commands registered: /registry /cadence')
  })
}
