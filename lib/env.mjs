// 环境确保：机器级挂载（patch 文件 + 客户端包链接），幂等、自愈。
import { existsSync, mkdirSync, writeFileSync, readFileSync, lstatSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'

export const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const HOME = process.env.USERPROFILE ?? process.env.HOME ?? ''
export const KEEL_HOME = join(HOME, '.keel')
export const PATCH_PATH = join(KEEL_HOME, 'cordis.yml')
export const PROFILE_NM = join(HOME, '.dsh', 'profiles', 'node_modules')
export const CLIENT_PKG = join(PKG_ROOT, 'bundles', 'dsh-client')
export const CLIENT_LINK = join(PROFILE_NM, 'dsh-keel-client')

/** 生成并写入本机 patch（每次调用重写——自愈）。返回 patch 路径。 */
export function ensurePatch() {
  mkdirSync(KEEL_HOME, { recursive: true })
  const entry = pathToFileURL(join(PKG_ROOT, 'bundles', 'dsh-bundle', 'index.ts')).href
  const yml = [
    '# 由 keel CLI 自动生成（本机路径）——勿手改',
    '- insert:',
    '    - id: keel-bundle',
    `      name: '${entry}'`,
    '    - id: keel-ui',
    "      name: 'dsh-keel-client'",
  ].join('\n') + '\n'
  writeFileSync(PATCH_PATH, yml)
  return PATCH_PATH
}

/** 确保客户端包能从 dsh profile 目录解析为 dsh-keel-client（Windows junction / POSIX symlink）。 */
export function ensureClientLink() {
  // 升级清理：旧 @keel/dsh-client 与 keel-dsh-client 残留 junction 会被 dsh 扫描成旧包名
  for (const legacy of [join(PROFILE_NM, '@keel', 'dsh-client'), join(PROFILE_NM, 'keel-dsh-client')]) {
    try {
      let legacyLink = false
      try { legacyLink = lstatSync(legacy).isSymbolicLink() } catch { /* 不存在 */ }
      if (legacyLink || existsSync(legacy)) spawnSync(`rmdir "${legacy}"`, { shell: true })
    } catch { /* 清理失败不阻塞 */ }
  }
  const legacyScope = join(PROFILE_NM, '@keel')
  if (existsSync(legacyScope)) {
    try { if (readdirSync(legacyScope).length === 0) spawnSync(`rmdir "${legacyScope}"`, { shell: true }) } catch { /* 非空/失败忽略 */ }
  }

  if (existsSync(join(CLIENT_LINK, 'package.json'))) return { ok: true, path: CLIENT_LINK }
  try {
    mkdirSync(dirname(CLIENT_LINK), { recursive: true })
    // lstat 不穿透链接：悬空/失效的 junction 也要清掉再重建
    let isLink = false
    try { isLink = lstatSync(CLIENT_LINK).isSymbolicLink() } catch { /* 不存在 */ }
    if (isLink || existsSync(CLIENT_LINK)) spawnSync(`rmdir "${CLIENT_LINK}"`, { shell: true })
    if (process.platform === 'win32') {
      const r = spawnSync(`mklink /J "${CLIENT_LINK}" "${CLIENT_PKG}"`, { shell: 'cmd.exe' })
      if (r.status !== 0) return { ok: false, err: 'mklink 失败（尝试管理员/开发者模式，或手动创建 junction）' }
    } else {
      const r = spawnSync(`ln -s "${CLIENT_PKG}" "${CLIENT_LINK}"`, { shell: true })
      if (r.status !== 0) return { ok: false, err: 'ln -s 失败' }
    }
    return existsSync(join(CLIENT_LINK, 'package.json'))
      ? { ok: true, path: CLIENT_LINK }
      : { ok: false, err: '链接创建后校验失败' }
  } catch (e) {
    return { ok: false, err: String(e) }
  }
}

/** Node ≥ 24 前置检查（dsh 依赖 node:zlib zstd API 与 .ts 原生加载，缺一必炸且报错难读）。 */
export function nodeOk() {
  const [major] = process.versions.node.split('.').map(Number)
  return { ok: major >= 24, version: process.versions.node }
}

export function ensureEnv() {
  const problems = []
  const node = nodeOk()
  if (!node.ok) problems.push(`Node ${node.version} 过旧（需 ≥ 24：dsh 依赖 node:zlib 的 zstd API 与 .ts 原生加载）。升级：winget install OpenJS.NodeJS.LTS`)
  const patch = ensurePatch()
  const link = ensureClientLink()
  if (!link.ok) problems.push(`客户端包链接失败：${link.err}`)
  return { patch, link, problems }
}

/** 读凭据文件里的 provider 名（不读值）。 */
export function credentialNames() {
  try {
    return readFileSync(join(HOME, '.dsh', '.credentials.yaml'), 'utf8')
      .split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+):/)?.[1]).filter(Boolean)
  } catch { return [] }
}
