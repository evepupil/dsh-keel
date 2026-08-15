import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-loop'
export const inject = ['tools', 'subagents']

const CWD = process.cwd()
const CADENCE_DIR = resolve(CWD, '.cadence')
const STATE_PATH = resolve(CADENCE_DIR, 'review-state.json')
const DECISIONS_PATH = resolve(CWD, 'docs', 'review', '待决策.md')
const MAX_ROUNDS = 3
const REVIEWER_TIMEOUT_MS = 600_000

// ---- 共享工具（commit-gate 也会 import） ----

export function sh(cmd: string): Promise<string> {
  return new Promise((res) => {
    const child = spawn(cmd, { cwd: CWD, shell: true, windowsHide: true })
    let out = ''
    child.stdout?.on('data', (d) => { out += d })
    child.stderr?.on('data', (d) => { out += d })
    child.on('error', () => res(''))
    child.on('close', () => res(out))
  })
}

/** 工作树指纹：porcelain（剔除 .cadence）+ 未提交 diff（剔除 .cadence）。review-pass 记录与提交门禁都以它比对。 */
export async function treeHash(): Promise<string> {
  const st = await sh('git status --porcelain')
  const diff = await sh('git diff HEAD -- . ":(exclude).cadence"')
  const lines = st.split('\n').filter((l) => l.trim() && !l.includes('.cadence')).sort().join('\n')
  return createHash('sha256').update(lines + '\x00' + diff).digest('hex').slice(0, 16)
}

export async function isGitRepo(): Promise<boolean> {
  const r = await sh('git rev-parse --is-inside-work-tree')
  return r.trim() === 'true'
}

export interface ReviewState {
  roundsSincePass: number
  lastPass: { tree: string; at: string; batch: string } | null
}

export function readReviewState(): ReviewState {
  try {
    return JSON.parse(readFileSync(STATE_PATH, 'utf8')) as ReviewState
  } catch {
    return { roundsSincePass: 0, lastPass: null }
  }
}

export function writeReviewState(state: ReviewState): void {
  mkdirSync(CADENCE_DIR, { recursive: true })
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n')
}

// ---- 内部 ----

interface Finding { issue: string; category: string; file?: string; suggestion?: string }
interface ReviewVerdict { verdict: string; summary?: string; findings?: Finding[] }

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['pass', 'fail'], description: '总体结论' },
    summary: { type: 'string', description: '一句话结论' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string', description: '问题描述（具体、带证据）' },
          category: { type: 'string', enum: ['deterministic', 'decision'], description: 'deterministic=答案明确的工程问题；decision=需要用户拍板的产品/需求问题；分不清归 decision' },
          file: { type: 'string', description: '涉及文件' },
          suggestion: { type: 'string', description: '修复建议（deterministic 必填）' },
        },
        required: ['issue', 'category'],
      },
    },
  },
  required: ['verdict', 'findings'],
} as const

function reviewerPrompt(args: { batch: string; scope?: string; designDoc?: string }): string {
  return `你是 cadence 独立 reviewer，以干净上下文复核一个刚完成的实现批次。你是只读角色：禁止修改任何文件、禁止 git 写操作，只阅读和检查。

工作目录：${CWD}
批次描述：${args.batch}
批次范围：${args.scope ?? '未声明（按 git 工作树未提交改动 + 批次描述判断）'}
${args.designDoc ? `设计文档（对照逐项）：${args.designDoc}` : '（本批无设计文档，按通用规范复核）'}

复核清单：
1. 对照设计文档（如有）：职责边界、结构、关键决策是否落实。
2. 确定性工程问题：类型/语法错误、空值与边界、明显 bug、需求明确但实现不符。
3. cadence 规范：按职责拆文件、单一数据源；前端硬规则——颜色/字号/间距/圆角/阴影必须取自 src/styles/tokens（散落硬编码十六进制色值是典型违规）、禁 emoji 图标、禁渐变、禁空话文案。
4. 产品/需求问题：需求歧义、实现暴露出新的产品选择、会改变业务行为或验收标准、多方案取舍——归 decision；分不清的也归 decision。

判定纪律：只报有证据、且需要动作的问题；确认无误的内容不要作为 finding（写进 summary 即可）——「仅记录/无需修改」类条目会卡死闭环。deterministic 必须给出可执行的修复建议。verdict=pass 时 findings 必须为空。全部通过才给 verdict=pass。
完成后用提供的结构化输出工具提交结论。`
}

function formatFindings(fs: Finding[]): string {
  return fs.map((f, i) => `${i + 1}. [${f.category}]${f.file ? ` (${f.file})` : ''} ${f.issue}${f.suggestion ? `\n   → 建议：${f.suggestion}` : ''}`).join('\n')
}

function appendDecisions(findings: Finding[], batch: string): void {
  mkdirSync(resolve(DECISIONS_PATH, '..'), { recursive: true })
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19)
  const block = `\n## ${stamp} · 批次：${batch.slice(0, 80)}\n\n${findings.map((f) => `- [待决策]${f.file ? ` (${f.file})` : ''} ${f.issue}${f.suggestion ? ` ｜可选：${f.suggestion}` : ''}`).join('\n')}\n`
  const head = existsSync(DECISIONS_PATH) ? readFileSync(DECISIONS_PATH, 'utf8') : '# 待决策\n\n需用户拍板的问题（来自 review；解决后从此处删除）。\n'
  writeFileSync(DECISIONS_PATH, head + block)
}

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') { out.push(v); return }
  if (Array.isArray(v)) { for (const it of v) collectStrings(it, out); return }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) collectStrings((v as Record<string, unknown>)[k], out)
  }
}

interface LooseAgent { id?: string; session?: { append?: (type: string, data: unknown) => unknown } }
interface LooseSubagents {
  start?: (name: string, req: unknown) => Promise<{
    result: Promise<{ stopReason: string; structured?: unknown; output?: unknown[] }>
    dispose: () => Promise<void>
  }>
}

/** UI 通道：把 review 结果作为持久会话事件落档（客户端 cadence-review 节点渲染）。失败绝不影响闭环。 */
function emitReview(agent: LooseAgent | undefined, payload: Record<string, unknown>): void {
  try { agent?.session?.append?.('cadence/review', { at: new Date().toISOString(), ...payload }) } catch { /* UI 不背锅 */ }
}

export function apply(ctx: Context) {
  console.log('[cadence] loop orchestrator registered (cadence_batch_report, binding entry)')

  ctx.tools.register({
    name: 'cadence_batch_report',
    description: '批次完成上报——cadence 绑定闭环的唯一入口。实现批次完成后必须调用：系统自动起独立只读 reviewer 复核，确定性问题的修复指令会出现在返回结果里，修完再次调用直到通过；通过后写入 review-pass 记录，git commit 门禁凭该记录放行。产品/需求类问题会记入 docs/review/待决策.md 并要求转述用户。',
    parameters: {
      type: 'object',
      properties: {
        batch: { type: 'string', description: '本批完成了什么（业务结果，非代码细节）' },
        scope: { type: 'string', description: '本批涉及的文件/目录，如 src/views/hello-page/' },
        designDoc: { type: 'string', description: '对应的设计文档路径（如有）' },
      },
      required: ['batch'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'string' },
      render: (_args: unknown, value: unknown) => [{ type: 'text', text: String(value) }],
    },
    async execute(args: unknown, exec: { agent?: LooseAgent; signal?: AbortSignal }) {
      if (!exec.agent) return 'cadence_batch_report 需要在 agent 会话中调用。'
      const a = args as { batch: string; scope?: string; designDoc?: string }
      const state = readReviewState()
      const round = (state.roundsSincePass ?? 0) + 1

      const sub = (ctx as unknown as { subagents?: LooseSubagents }).subagents
      if (!sub?.start) return '闭环服务不可用（subagents 未就绪）。'

      let verdict: ReviewVerdict | null = null
      let run: Awaited<ReturnType<NonNullable<LooseSubagents['start']>>> | null = null
      try {
        run = await sub.start('spawn', {
          label: 'cadence-reviewer',
          prompt: [{ type: 'text', text: reviewerPrompt(a) }],
          parent: exec.agent,
          signal: exec.signal ?? new AbortController().signal,
          outputSchema: REVIEW_SCHEMA,
        })
        const timed = new Promise<'TIMEOUT'>((res) => {
          const t = setTimeout(() => res('TIMEOUT'), REVIEWER_TIMEOUT_MS)
          if (typeof t.unref === 'function') t.unref()
        })
        const res = await Promise.race([run.result, timed])
        if (res === 'TIMEOUT') return `⛔ reviewer 超时（>${REVIEWER_TIMEOUT_MS / 60000} 分钟）。稍后重试，或人工复核。`
        if (res.stopReason !== 'completed' || !res.structured) {
          return `⛔ reviewer 异常结束（stopReason=${res.stopReason}），未拿到结构化结论。稍后重试或人工复核。`
        }
        verdict = res.structured as ReviewVerdict
      } catch (e) {
        return `⛔ reviewer 派生失败：${String(e)}`
      } finally {
        try { await run?.dispose() } catch { /* best effort */ }
      }

      const findings = verdict?.findings ?? []
      const isNoop = (f: Finding) => /^(无需|不用|无需修改|确认无误)/.test((f.suggestion ?? '').trim())
      const det = findings.filter((f) => f.category === 'deterministic' && !isNoop(f))
      const dec = findings.filter((f) => f.category === 'decision')
      const notes = findings.filter((f) => f.category === 'deterministic' && isNoop(f))
      if (dec.length > 0) appendDecisions(dec, a.batch)

      if (det.length === 0 && dec.length > 0) {
        emitReview(exec.agent, { verdict: 'decision', round, batch: a.batch, findings: dec, summary: verdict?.summary })
        return `⏸ review 发现 ${dec.length} 条需用户拍板的问题，已记录到 docs/review/待决策.md。本批挂起（未写 review-pass）。\n请向用户逐条转述并等待决定，不要自行取舍：\n${formatFindings(dec)}`
      }

      if (verdict?.verdict === 'pass' && det.length === 0) {
        const tree = await treeHash()
        writeReviewState({ roundsSincePass: 0, lastPass: { tree, at: new Date().toISOString(), batch: a.batch } })
        emitReview(exec.agent, { verdict: 'pass', round, batch: a.batch, summary: verdict.summary ?? '', treeHash: tree })
        return `✅ review 通过（第 ${round} 轮）。${verdict.summary ?? ''}${notes.length > 0 ? `\n（reviewer 备注：${notes.map((n) => n.issue).join('；')}）` : ''}\nreview-pass 记录已写入（tree=${tree}），git commit 门禁将凭此放行。\n下一步：向用户输出验收简述（本批完成什么 / 在哪看 / 预期 / 边界），然后提交。${dec.length > 0 ? `\n另有 ${dec.length} 条待决策已记录（docs/review/待决策.md），验收时一并转述。` : ''}`
      }

      if (round >= MAX_ROUNDS) {
        appendDecisions([{ issue: `review 连续 ${round} 轮未通过，升级处理：需用户介入判断卡点`, category: 'decision' }], a.batch)
        emitReview(exec.agent, { verdict: 'escalated', round, batch: a.batch, findings: det, summary: verdict?.summary })
        return `⛔ review 连续 ${round} 轮未通过（上限 ${MAX_ROUNDS}）。已升级为待决策。\n最后未通过的原因：\n${formatFindings(det)}\n请停下，向用户说明卡点与已尝试的修复。`
      }

      writeReviewState({ ...state, roundsSincePass: round })
      emitReview(exec.agent, { verdict: 'fail', round, batch: a.batch, findings: [...det, ...dec], summary: verdict?.summary })
      return `❌ review 未通过（第 ${round}/${MAX_ROUNDS} 轮）。修复以下确定性问题后，重新调用 cadence_batch_report：\n${formatFindings(det)}${dec.length > 0 ? `\n另有 ${dec.length} 条待决策已记录（docs/review/待决策.md），向用户转述：\n${formatFindings(dec)}` : ''}`
    },
  })

  // commit 成功后刷新 review credit（review 通过的树已随提交入库，新基线继续有效）
  ctx.on('tools/post-execute', async (exec: { name: string; arguments: unknown }, result: { isError: boolean }, next: () => Promise<{ kind: string }>) => {
    const decision = await next()
    try {
      if (!result.isError && /bash|pwsh|shell|terminal|cmd/i.test(exec.name)) {
        const strs: string[] = []
        collectStrings(exec.arguments, strs)
        if (strs.some((s) => /\bgit commit\b/.test(s))) {
          const state = readReviewState()
          if (state.lastPass) {
            state.lastPass.tree = await treeHash()
            writeReviewState(state)
          }
        }
      }
    } catch { /* 刷新失败不影响提交 */ }
    return decision
  })
}
