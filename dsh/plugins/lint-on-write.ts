import { readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-lint-on-write'
export const inject = ['tools']

const CWD = process.cwd()

const PRETTIER_RC = [
  '.prettierrc', '.prettierrc.json', '.prettierrc.yml', '.prettierrc.cjs',
  'prettier.config.js', 'prettier.config.mjs', 'prettier.config.cjs',
]

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') { out.push(v); return }
  if (Array.isArray(v)) { for (const it of v) collectStrings(it, out); return }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) collectStrings((v as Record<string, unknown>)[k], out)
  }
}

function hasPrettier(): boolean {
  if (PRETTIER_RC.some((f) => existsSync(resolve(CWD, f)))) return true
  try {
    const pkg = JSON.parse(readFileSync(resolve(CWD, 'package.json'), 'utf8'))
    return Boolean(pkg.devDependencies?.prettier ?? pkg.dependencies?.prettier)
  } catch { return false }
}

function format(paths: string[]): Promise<void> {
  return new Promise((res) => {
    const child = spawn(`npx --no-install prettier --write ${paths.map((p) => `"${p}"`).join(' ')}`, {
      cwd: CWD, shell: true, windowsHide: true,
    })
    const done = () => res()
    child.on('error', done)
    child.on('close', done)
  })
}

export function apply(ctx: Context) {
  if (!hasPrettier()) { console.log('[cadence] lint-on-write: no prettier, skip'); return }
  console.log('[cadence] lint-on-write registered')

  ctx.on('tools/post-execute', async (exec: { name: string; arguments: unknown }, result: { isError: boolean }, next: () => Promise<{ kind: string }>) => {
    const decision = await next()
    try {
      if (!result.isError && /write|edit|create|str_replace|insert|save/i.test(exec.name)) {
        const strs: string[] = []
        collectStrings(exec.arguments, strs)
        const files = [...new Set(strs.filter((s) => /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|css|scss|json|md)$/.test(s)))]
        if (files.length > 0) await format(files)
      }
    } catch { /* 格式化失败不影响工具结果 */ }
    return decision
  })
}
