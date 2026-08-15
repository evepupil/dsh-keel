import { readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'
import { isGitRepo, readReviewState, treeHash } from './loop.ts'

export const name = 'cadence-commit-gate'
export const inject = ['tools']

const CWD = process.cwd()
const CHECK_TIMEOUT_MS = 180_000

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') { out.push(v); return }
  if (Array.isArray(v)) { for (const it of v) collectStrings(it, out); return }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) collectStrings((v as Record<string, unknown>)[k], out)
  }
}

interface CadenceConfig {
  commitGate?: boolean
  commitGateCargoTest?: boolean
}

function loadConfig(): CadenceConfig {
  try {
    return JSON.parse(readFileSync(resolve(CWD, '.cadence', 'config.json'), 'utf8')) as CadenceConfig
  } catch { return {} }
}

function run(cmd: string, cwd = CWD, timeoutMs = CHECK_TIMEOUT_MS): Promise<{ code: number | null; out: string }> {
  return new Promise((res) => {
    const child = spawn(cmd, { cwd, shell: true, windowsHide: true })
    let out = ''
    const timer = setTimeout(() => { out += '\n[cadence] 检查超时，判定失败'; child.kill() }, timeoutMs)
    child.stdout?.on('data', (d) => { out += d })
    child.stderr?.on('data', (d) => { out += d })
    child.on('error', (e) => { clearTimeout(timer); res({ code: 1, out: String(e) }) })
    child.on('close', (code) => { clearTimeout(timer); res({ code, out }) })
  })
}

interface Check { name: string; cmd: string; cwd?: string }

function detectChecks(cfg: CadenceConfig): Check[] {
  const checks: Check[] = []
  let pkg: { scripts?: Record<string, string> } = {}
  try { pkg = JSON.parse(readFileSync(resolve(CWD, 'package.json'), 'utf8')) } catch { /* 无 package.json */ }
  const scripts = pkg.scripts ?? {}
  if (scripts.typecheck) checks.push({ name: 'typecheck', cmd: 'npm run typecheck' })
  else if (scripts.tsc) checks.push({ name: 'tsc', cmd: 'npm run tsc' })
  if (scripts.lint) checks.push({ name: 'lint', cmd: 'npm run lint' })
  if (scripts.test) checks.push({ name: 'test', cmd: 'npm run test' })

  const cargoDirs = ['src-tauri', '.'].filter((d) => existsSync(resolve(CWD, d, 'Cargo.toml')))
  for (const d of cargoDirs) {
    checks.push({ name: `cargo clippy (${d})`, cmd: 'cargo clippy --quiet', cwd: resolve(CWD, d) })
    if (cfg.commitGateCargoTest === true) {
      checks.push({ name: `cargo test (${d})`, cmd: 'cargo test --quiet', cwd: resolve(CWD, d) })
    }
  }
  return checks
}

export function apply(ctx: Context) {
  console.log('[cadence] commit-gate registered (escape hatch: .cadence/config.json {"commitGate": false})')

  ctx.on('tools/pre-execute', async (exec: { name: string; arguments: unknown }, next: () => Promise<{ kind: string }>) => {
    if (!/bash|pwsh|shell|terminal|cmd/i.test(exec.name)) return next()
    const strs: string[] = []
    collectStrings(exec.arguments, strs)
    if (!strs.some((s) => /\bgit commit\b/.test(s))) return next()

    const cfg = loadConfig()
    if (cfg.commitGate === false) return next()

    // cadence 闭环收口：git 仓库的提交必须持有效的 review-pass 记录
    if (await isGitRepo()) {
      const state = readReviewState()
      if (!state.lastPass) {
        return {
          kind: 'deny',
          reason: '[cadence] 已启用开发闭环：本仓库还没有任何批次通过 review。完成实现后调用 cadence_batch_report，review 通过会写入记录，之后再提交。确需绕过：.cadence/config.json 设 {"commitGate": false}。',
        }
      }
      const cur = await treeHash()
      if (state.lastPass.tree !== cur) {
        return {
          kind: 'deny',
          reason: `[cadence] 工作树与最近一次 review 通过时不一致——review 之后又有未复核的改动（记录于 ${state.lastPass.at}，批次「${(state.lastPass.batch ?? '').slice(0, 60)}」）。重新调用 cadence_batch_report 复核后再提交。确需绕过：.cadence/config.json 设 {"commitGate": false}。`,
        }
      }
    }

    const checks = detectChecks(cfg)
    if (checks.length === 0) return next()

    const failed: { name: string; out: string }[] = []
    for (const c of checks) {
      const r = await run(c.cmd, c.cwd)
      if ((r.code ?? 1) !== 0) failed.push({ name: c.name, out: r.out })
    }
    if (failed.length === 0) return next()

    const detail = failed.map((f) => `--- ${f.name} ---\n${f.out.trim().split('\n').slice(-15).join('\n')}`).join('\n\n')
    return {
      kind: 'deny',
      reason: `[cadence] 提交门禁未通过：${failed.map((f) => f.name).join('、')}。修复后再提交。\n${detail}\n确需绕过：.cadence/config.json 设 {"commitGate": false}。`,
    }
  })
}
