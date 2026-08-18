#!/usr/bin/env node
// Codex SessionStart: inject the project-side agent roster as compact navigation context.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { emitAdditionalContext, readHookInput } from './lib/input.mjs';

function parseFrontmatter(text) {
  const values = {};
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return values;

  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([\w-]+):\s*(.*)$/);
    if (field) values[field[1]] = field[2].trim();
  }
  return values;
}

function freshness(cwd, frontmatter) {
  const base = frontmatter['base-commit'];
  const range = frontmatter['code-range'];
  if (!base || !range) return 'unknown';

  const result = spawnSync('git', ['diff', '--name-only', base, '--', range], {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (result.status !== 0) return 'unknown';

  const changed = result.stdout.split(/\r?\n/).filter(Boolean);
  return changed.length === 0 ? 'fresh' : 'stale(' + changed.length + ')';
}

const input = await readHookInput();
const cwd = input.cwd || process.cwd();
const agentsDir = join(cwd, '.keel', 'agents');
if (!existsSync(agentsDir)) process.exit(0);

let files = [];
try {
  files = readdirSync(agentsDir)
    .filter((file) => file.endsWith('.md') && file !== '_template.md')
    .sort();
} catch {
  process.exit(0);
}
if (files.length === 0) process.exit(0);

const rows = [];
for (const file of files) {
  try {
    const text = readFileSync(join(agentsDir, file), 'utf8');
    const frontmatter = parseFrontmatter(text);
    rows.push('- ' + (frontmatter.name || file.replace(/\.md$/, ''))
      + ' | 职责:' + (frontmatter.role || '—')
      + ' | 代码:' + (frontmatter['code-range'] || '—')
      + ' | 状态:' + (frontmatter.status || '—')
      + ' | commit:' + (frontmatter['base-commit'] || '—')
      + ' | 新鲜度:' + freshness(cwd, frontmatter));
  } catch {
    // A malformed sidecar should not prevent the session from starting.
  }
}

if (rows.length === 0) process.exit(0);
emitAdditionalContext('SessionStart', '[keel-code agent 名册]\n'
  + rows.join('\n')
  + '\n（摘要只用于导航；当前代码、文档和 commit 才是事实。）');
