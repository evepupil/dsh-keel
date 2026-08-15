import type { Context } from '@deepseek-ai/cordis'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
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

/**
 * 无模型管线自测（KEEL_SELFTEST=1 触发，keel selftest 用）：
 * 注册一次性写入工具走完整工具管线三连发——验证 guard 拦/放/建标志后放。
 * 一次性工具的 parameters 必须是合规 wire schema（根 type:'object'——历史教训：裸 DSL map 会毒死全部会话）。
 */
function runPipeSelftest(ctx: Context): void {
  const timer = setTimeout(async () => {
    try {
      ctx.tools.register({
        name: 'keel_selftest_write',
        description: 'selftest-only write tool',
        parameters: {
          type: 'object',
          properties: { path: { type: 'string' } },
          required: ['path'],
          additionalProperties: false,
        },
        output: {
          schema: { type: 'string' },
          render: (_args: unknown, value: unknown) => [{ type: 'text', text: String(value) }],
        },
        async execute(args: unknown) {
          const { path } = args as { path: string }
          return `ok:${path}`
        },
      })
      const ac = new AbortController()
      const call = (path: string) =>
        ctx.tools.execute({
          callId: `keel-selftest-${path}-${Date.now()}`,
          name: 'keel_selftest_write',
          arguments: { path },
          signal: ac.signal,
        })

      const cwd = process.cwd()
      const r1 = await call('src/pages/index.tsx')
      const j1 = JSON.stringify(r1.content ?? [])
      const t1 = r1.isError === true && j1.includes('拦截')
      console.log(`[selftest:pipe] T1 business-page/no-ds: ${t1 ? 'PASS' : 'FAIL'} isError=${r1.isError}`)
      if (!t1) console.log(`[selftest:pipe] T1 detail: ${j1.slice(0, 200)}`)

      const r2 = await call('src/components/ui/Button.tsx')
      console.log(`[selftest:pipe] T2 component/no-ds: ${r2.isError === false ? 'PASS' : 'FAIL'} isError=${r2.isError}`)

      mkdirSync(resolve(cwd, 'src', 'styles'), { recursive: true })
      writeFileSync(resolve(cwd, 'src', 'styles', 'tokens.ts'), 'export const selftest = true\n')
      const r3 = await call('src/pages/index.tsx')
      console.log(`[selftest:pipe] T3 business-page/with-ds: ${r3.isError === false ? 'PASS' : 'FAIL'} isError=${r3.isError}`)
      console.log('[selftest:pipe] done')
    } catch (e) {
      console.log(`[selftest:pipe] ERROR ${String(e)}`)
      console.log('[selftest:pipe] done')
    }
  }, 3000)
  ctx.effect(() => () => clearTimeout(timer))
}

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
  if (process.env.KEEL_SELFTEST === '1') {
    console.log('[keel] KEEL_SELFTEST=1，管线自测 3s 后开始')
    runPipeSelftest(ctx)
  }
}

