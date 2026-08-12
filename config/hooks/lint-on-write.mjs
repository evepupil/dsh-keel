#!/usr/bin/env node
// lint-on-write.mjs — PostToolUse(Write|Edit)
// 改完代码文件自动跑项目的 prettier 格式化，失败只警告。
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const raw = await new Promise((resolve) => {
  let data = '';
  if (process.stdin.isTTY) return resolve('');
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { data += c; });
  process.stdin.on('end', () => resolve(data));
  const t = setTimeout(() => resolve(data), 3000);
  if (typeof t.unref === 'function') t.unref();
});

let input = {};
try { input = JSON.parse(raw); } catch {}

const cwd = input.cwd || process.cwd();
const filePath = input?.tool_input?.file_path || '';
if (!filePath) process.exit(0);

// 只处理代码/样式/文档文件
if (!/\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|css|scss|json|md)$/.test(filePath)) process.exit(0);

let pkg = {};
try { pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')); } catch {}

const hasPrettier =
  ['.prettierrc', '.prettierrc.json', '.prettierrc.yml', '.prettierrc.cjs',
   'prettier.config.js', 'prettier.config.mjs', 'prettier.config.cjs']
    .some((f) => existsSync(join(cwd, f))) ||
  pkg.devDependencies?.prettier || pkg.dependencies?.prettier;

if (!hasPrettier) process.exit(0);

try {
  const r = spawnSync('npx', ['--no-install', 'prettier', '--write', filePath], { cwd, shell: true });
  if (r.status !== 0) {
    const out = (Buffer.concat([r.stdout || Buffer.from(''), r.stderr || Buffer.from('')]).toString()).trim();
    if (out) console.error(`[cadence-code] prettier 提示：${out}`);
  }
} catch (e) {
  console.error(`[cadence-code] lint-on-write 跳过：${e.message}`);
}
process.exit(0);
