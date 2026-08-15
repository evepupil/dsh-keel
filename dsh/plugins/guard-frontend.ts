import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'cadence-guard-frontend'
export const inject = ['tools']

const CWD = process.cwd()

const DEFAULT_MARKERS = [
  'design-tokens.json',
  'tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.mjs',
  join('src', 'styles', 'tokens.ts'), join('src', 'styles', 'tokens.js'),
  join('src', 'styles', 'tokens.json'), join('src', 'styles', 'tokens.css'),
  join('src', 'styles', 'globals.css'),
  join('src', 'app', 'globals.css'),
]

const isBusinessPage = (p: string) =>
  /(^|[\\/])(pages|views|screens)[\\/]/.test(p) ||
  /(^|[\\/])(src[\\/])?app[\\/].*[\\/]page\.[a-z]+$/.test(p)
const isDesignSystemPart = (p: string) =>
  /(^|[\\/])(components|ui|lib|styles|theme|tokens|design)[\\/]/.test(p)

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') { out.push(v); return }
  if (Array.isArray(v)) { for (const it of v) collectStrings(it, out); return }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) collectStrings((v as Record<string, unknown>)[k], out)
  }
}

interface CadenceConfig { guardFrontend?: boolean; markers?: string[] }

function loadConfig(): CadenceConfig {
  try {
    return JSON.parse(readFileSync(resolve(CWD, '.cadence', 'config.json'), 'utf8')) as CadenceConfig
  } catch { return {} }
}

function hasDesignSystem(markers: string[]): boolean {
  return markers.some((m) => existsSync(resolve(CWD, m)))
}

export function apply(ctx: Context) {
  console.log('[cadence] guard-frontend registered (escape hatch: .cadence/config.json {"guardFrontend": false})')

  ctx.tools.guard((exec: { name: string; arguments: unknown }) => {
    const cfg = loadConfig()
    if (cfg.guardFrontend === false) return undefined
    if (!/write|edit|create|str_replace|apply|insert|save/i.test(exec.name)) return undefined

    const strs: string[] = []
    collectStrings(exec.arguments, strs)
    const target = strs.find((s) => isBusinessPage(s) && !isDesignSystemPart(s))
    if (!target) return undefined

    const markers = cfg.markers && cfg.markers.length > 0 ? cfg.markers : DEFAULT_MARKERS
    if (hasDesignSystem(markers)) return undefined

    return `[cadence] 拦截：要写业务页面 "${target}"，但项目还没建设计系统（token + 基础组件）——这是「积重难返」最贵的一类。请先建 ${join('src', 'styles', 'tokens')}（色彩/字体/间距/圆角/阴影 token）和 ${join('src', 'components', 'ui')} 基础组件，之后本拦截自动放行。确需绕过：.cadence/config.json 设 {"guardFrontend": false}。`
  })
}
