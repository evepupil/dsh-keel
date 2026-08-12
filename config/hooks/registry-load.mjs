#!/usr/bin/env node
// registry-load.mjs — SessionStart
// 读 .cadence/agents/*.md，汇总成名册表注入上下文。
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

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
const agentsDir = join(cwd, '.cadence', 'agents');
if (!existsSync(agentsDir)) process.exit(0);

let files = [];
try { files = readdirSync(agentsDir).filter((f) => f.endsWith('.md') && f !== '_template.md'); } catch {}
if (files.length === 0) process.exit(0);

const rows = [];
for (const f of files) {
  let txt = '';
  try { txt = readFileSync(join(agentsDir, f), 'utf8'); } catch { continue; }
  const fm = {};
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const mm = line.match(/^([\w-]+):\s*(.*)$/);
      if (mm) fm[mm[1]] = mm[2].trim();
    }
  }
  const name = fm.name || f.replace(/\.md$/, '');
  rows.push(`- ${name} | 职责:${fm.role || '—'} | 代码:${fm['code-range'] || '—'} | 状态:${fm.status || '—'} | commit:${fm['base-commit'] || '—'}`);
}

console.log(`[cadence-code agent 名册]\n${rows.join('\n')}\n（摘要用于导航，代码和文档才是事实）`);
process.exit(0);
