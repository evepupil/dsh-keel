// keel selftest —— 一条命令验证「这次改动有没有改坏东西」。
// 四层：静态（import/语法/挂载）→ 纯函数（真实插件导出的解析与判定）→ 管线（无模型，起临时 dsh）→ 冒烟（--smoke，真模型）。
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PKG_ROOT, ensureEnv } from './env.mjs'

const PLUGINS_DIR = join(PKG_ROOT, 'bundles', 'dsh-bundle', 'plugins')
const results = []

function rec(name, ok, detail = '') {
  results.push(ok)
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`)
}

async function tryImport(p) {
  try { await import(pathToFileURL(p).href); return [true, ''] } catch (e) { return [false, String(e).split('\n')[0].slice(0, 140)] }
}

function gitInit(dir) {
  spawnSync('git init', { cwd: dir, shell: true })
}

function collectUntil(child, marker, timeoutMs) {
  return new Promise((res) => {
    let out = ''
    const timer = setTimeout(() => res(out + '\n[selftest] 超时'), timeoutMs)
    child.stdout?.on('data', (d) => {
      out += d
      if (out.includes(marker)) { clearTimeout(timer); res(out) }
    })
    child.stderr?.on('data', (d) => { out += d })
    child.on('close', () => { clearTimeout(timer); res(out) })
  })
}

function killTree(child) {
  try {
    if (process.platform === 'win32') spawnSync(`taskkill /F /T /PID ${child.pid}`, { shell: true })
    else child.kill()
  } catch { /* best effort */ }
}

export async function runSelftest(args) {
  const smoke = args.includes('--smoke')
  console.log(`keel selftest${smoke ? ' --smoke' : ''}\n`)

  // ---- 1 静态 ----
  console.log('— 静态 —')
  const plugs = readdirSync(PLUGINS_DIR).filter((f) => f.endsWith('.ts'))
  for (const f of plugs) {
    const [ok, err] = await tryImport(join(PLUGINS_DIR, f))
    rec(`plugin import: ${f}`, ok, err)
  }
  const [idxOk, idxErr] = await tryImport(join(PKG_ROOT, 'bundles', 'dsh-bundle', 'index.ts'))
  rec('bundle index import', idxOk, idxErr)
  rec('client.js 语法', spawnSync('node', ['--check', join(PKG_ROOT, 'bundles', 'dsh-client', 'lib', 'client.js')]).status === 0)
  const { patch, problems } = ensureEnv()
  rec('ensureEnv（patch + junction）', problems.length === 0, problems.join(';'))
  rec('patch 含 dsh-keel-client', readFileSync(patch, 'utf8').includes('dsh-keel-client'))

  // ---- 2 纯函数（import 插件里的真实实现） ----
  console.log('\n— 纯函数 —')
  const loop = await import(pathToFileURL(join(PLUGINS_DIR, 'loop.ts')).href)
  const cmds = await import(pathToFileURL(join(PLUGINS_DIR, 'commands.ts')).href)
  const guard = await import(pathToFileURL(join(PLUGINS_DIR, 'guard-frontend.ts')).href)

  const ROADMAP_MD = `# roadmap
| 里程碑 | 目标 | 状态 | 依赖 |
|---|---|---|---|
| [M0](#m0) | 骨架 | 已完成 | 无 |
| [M1](#m1) | 闭环 | 进行中 | M0 |
| [M2](#m2) | 可视化 | 未开始 | M1 |
| 无关行 | xxx | yyy | zzz |
`
  const ms = cmds.parseRoadmapText(ROADMAP_MD)
  rec('parseRoadmapText 提取 3 个里程碑', ms.length === 3 && ms[0].milestone === 'M0' && ms[2].status === '未开始', `got ${ms.length}`)

  const fm = cmds.parseFrontmatter('---\nname: frontend\nstatus: 空闲\nbase-commit: abc1234\n---\n正文')
  rec('parseFrontmatter', fm.name === 'frontend' && fm['base-commit'] === 'abc1234', JSON.stringify(fm))

  rec(
    'isBusinessPage 判定',
    guard.isBusinessPage('src/pages/x.tsx') === true
      && guard.isBusinessPage('src/app/foo/page.tsx') === true
      && guard.isBusinessPage('src/components/ui/B.tsx') === false,
  )
  rec(
    'isDesignSystemPart 判定',
    guard.isDesignSystemPart('src/components/ui/B.tsx') === true
      && guard.isDesignSystemPart('src/styles/tokens.ts') === true
      && guard.isDesignSystemPart('src/views/x.tsx') === false,
  )

  // treeHash：临时 git 仓库夹具
  const fix = mkdtempSync(join(tmpdir(), 'keel-selftest-'))
  try {
    gitInit(fix)
    writeFileSync(join(fix, 'a.txt'), 'a\n')
    spawnSync('git -c user.email=self@test -c user.name=selftest add -A', { cwd: fix, shell: true })
    spawnSync('git -c user.email=self@test -c user.name=selftest commit -m init -q', { cwd: fix, shell: true })
    const h1 = await loop.treeHash(fix)
    writeFileSync(join(fix, 'a.txt'), 'changed\n')
    const h2 = await loop.treeHash(fix)
    rec('treeHash 改动改变指纹', h1 !== h2 && /^[0-9a-f]{16}$/.test(h2), `${h1} → ${h2}`)
    mkdirSync(join(fix, '.keel'), { recursive: true })
    writeFileSync(join(fix, '.keel', 'review-state.json'), '{"x":1}')
    const h3 = await loop.treeHash(fix)
    rec('treeHash 剔除 .keel', h2 === h3, `${h2} vs ${h3}`)
  } finally {
    try { rmSync(fix, { recursive: true, force: true }) } catch { /* Windows 占用忽略 */ }
  }

  // ---- 3 管线（无模型：临时目录起真 dsh，env 触发 bundle 内置自测） ----
  console.log('\n— 管线（无模型，起临时 dsh，约 20s）—')
  const pipeFix = mkdtempSync(join(tmpdir(), 'keel-selftest-pipe-'))
  let pipeChild = null
  try {
    gitInit(pipeFix)
    pipeChild = spawn('dsh', ['web', '--patch', patch, '--port', '0'], {
      cwd: pipeFix,
      env: { ...process.env, KEEL_SELFTEST: '1' },
      shell: true,
      windowsHide: true,
    })
    const out = await collectUntil(pipeChild, '[selftest:pipe] done', 90_000)
    const verdict = (n) => (out.match(new RegExp(`\\[selftest:pipe\\] T${n} [^:]+: (PASS|FAIL)`)) ?? [])[1]
    rec('bundle 全量加载（8 plugins）', out.includes('bundle entry applying 8 plugins'))
    rec('管线 T1 guard 拦业务页', verdict(1) === 'PASS', verdict(1) ?? out.split('\n').filter((l) => l.includes('selftest')).join(' | ').slice(0, 160))
    rec('管线 T2 组件路径放行', verdict(2) === 'PASS', verdict(2) ?? '')
    rec('管线 T3 建标志后放行', verdict(3) === 'PASS', verdict(3) ?? '')
  } finally {
    if (pipeChild) killTree(pipeChild)
    try { rmSync(pipeFix, { recursive: true, force: true }) } catch { /* 忽略 */ }
  }

  // ---- 4 冒烟（--smoke：真模型走 headless 全链） ----
  if (smoke) {
    console.log('\n— 冒烟（真模型，headless）—')
    const smokeFix = mkdtempSync(join(tmpdir(), 'keel-selftest-smoke-'))
    try {
      const child = spawn('dsh', ['--patch', patch, '--profile', 'headless', '"Reply with exactly: SELFTEST-OK. Do not use any tools."'], {
        cwd: smokeFix, shell: true, windowsHide: true,
      })
      const out = await collectUntil(child, 'SELFTEST-OK', 240_000)
      rec('冒烟：模型经 bundle 应答', out.includes('SELFTEST-OK'), out.trim().split('\n').slice(-3).join(' | ').slice(0, 160))
    } finally {
      try { rmSync(smokeFix, { recursive: true, force: true }) } catch { /* 忽略 */ }
    }
  }

  const pass = results.filter(Boolean).length
  const total = results.length
  console.log(`\n${pass}/${total} passed${pass === total ? ' — 没改坏。' : ' — 有失败项，见 ❌。'}`)
  if (pass !== total) process.exitCode = 1
}
