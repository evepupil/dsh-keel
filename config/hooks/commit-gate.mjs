#!/usr/bin/env node
// commit-gate.mjs — PreToolUse(Bash)，仅在 git commit 时触发
// 探测项目的 typecheck/lint/test 脚本，有则跑；任一失败拦下提交。
import { readFileSync } from 'node:fs';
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
const cmd = input?.tool_input?.command || '';
if (!/\bgit commit\b/.test(cmd)) process.exit(0); // 只管 commit

let pkg = {};
try { pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')); } catch {}
const scripts = pkg.scripts || {};
if (!scripts || Object.keys(scripts).length === 0) process.exit(0); // 无脚本，no-op

// 按栈探测要跑的检查（只跑项目自己定义的）
const checks = [];
if (scripts.typecheck) checks.push(['typecheck', 'npm run typecheck']);
else if (scripts.tsc) checks.push(['tsc', 'npm run tsc']);
if (scripts.lint) checks.push(['lint', 'npm run lint']);
if (scripts.test) checks.push(['test', 'npm run test']);
if (checks.length === 0) process.exit(0);

const failed = [];
for (const [name, run] of checks) {
  try {
    const r = spawnSync(run, { cwd, shell: true });
    if (r.status !== 0) failed.push(name);
  } catch {
    failed.push(`${name}(运行异常)`);
  }
}

if (failed.length === 0) process.exit(0);

console.error(`[cadence-code] 提交门禁未通过：${failed.join('、')}。
修复后再提交。要暂时跳过，可在 .claude/settings.json 移除 commit-gate 钩子。`);
process.exit(2);
