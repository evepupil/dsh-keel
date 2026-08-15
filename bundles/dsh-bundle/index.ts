import type { Context } from '@deepseek-ai/cordis'
import { apply as methodology } from './plugins/methodology.ts'
import { apply as guardFrontend } from './plugins/guard-frontend.ts'
import { apply as commitGate } from './plugins/commit-gate.ts'
import { apply as lintOnWrite } from './plugins/lint-on-write.ts'
import { apply as docPruneNudge } from './plugins/doc-prune-nudge.ts'
import { apply as roster } from './plugins/roster.ts'
import { apply as loop } from './plugins/loop.ts'
import { apply as commands } from './plugins/commands.ts'

export const name = 'keel-bundle'
export const inject = ['systemPrompt', 'tools', 'subagents', 'commands']

export function apply(ctx: Context) {
  console.log('[keel] bundle entry applying 8 plugins')
  methodology(ctx)
  guardFrontend(ctx)
  commitGate(ctx)
  lintOnWrite(ctx)
  docPruneNudge(ctx)
  roster(ctx)
  loop(ctx)
  commands(ctx)
}
