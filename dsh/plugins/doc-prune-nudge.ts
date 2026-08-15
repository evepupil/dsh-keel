import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-doc-prune-nudge'
export const inject = ['tools']

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') { out.push(v); return }
  if (Array.isArray(v)) { for (const it of v) collectStrings(it, out); return }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) collectStrings((v as Record<string, unknown>)[k], out)
  }
}

interface LooseAgent { inject?: (message: unknown) => void }

// 结构等价于 dsh-llm 的 createUserMessage（M2 换正式 import；branded id 运行时即普通字符串）
function notice(text: string, summary: string): unknown {
  return Object.freeze({
    id: crypto.randomUUID(),
    role: 'user' as const,
    content: [{ type: 'text' as const, text }],
    source: Object.freeze({ kind: 'plugin' as const, plugin: 'cadence-doc-prune-nudge', form: 'notice' as const, summary }),
  })
}

export function apply(ctx: Context) {
  console.log('[cadence] doc-prune-nudge registered')

  ctx.on('tools/post-execute', async (exec: { name: string; arguments: unknown; agent?: LooseAgent }, result: { isError: boolean }, next: () => Promise<{ kind: string }>) => {
    const decision = await next()
    try {
      if (!result.isError && /bash|pwsh|shell|terminal|cmd/i.test(exec.name)) {
        const strs: string[] = []
        collectStrings(exec.arguments, strs)
        if (strs.some((s) => /\bgit commit\b/.test(s)) && typeof exec.agent?.inject === 'function') {
          exec.agent.inject(notice(
            '[cadence] 刚完成一次提交。检查文档是否落后于代码（roadmap 状态、模块设计文档、agent 名册 .cadence/agents/）：该补的补、该删的删、双向链接是否有效。',
            'cadence: 提交后文档修剪提醒',
          ))
        }
      }
    } catch { /* 提醒失败不影响工具结果 */ }
    return decision
  })
}
