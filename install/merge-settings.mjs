#!/usr/bin/env node
// merge-settings.mjs — 把 settings.template.json 的 hooks 合并进目标 .claude/settings.json
// 用法: node merge-settings.mjs <template.json> <target-settings.json>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , tplPath, settingsPath] = process.argv;
if (!tplPath || !settingsPath) {
  console.error('用法: node merge-settings.mjs <template.json> <target-settings.json>');
  process.exit(1);
}

let tpl = {};
try { tpl = JSON.parse(readFileSync(tplPath, 'utf8')); } catch (e) { console.error('读模板失败:', e.message); process.exit(1); }

let ex = {};
try { ex = JSON.parse(readFileSync(settingsPath, 'utf8')); } catch { ex = {}; } // 目标不存在或非 JSON，视为空

ex.hooks = ex.hooks || {};
const cmdKey = (entry) => (entry.hooks || []).map((x) => x.command).join('|');
for (const ev of ['PreToolUse', 'PostToolUse', 'SessionStart']) {
  ex.hooks[ev] = ex.hooks[ev] || [];
  const seen = new Set(ex.hooks[ev].map(cmdKey));
  for (const entry of (tpl.hooks?.[ev] || [])) {
    const k = cmdKey(entry);
    if (!seen.has(k)) { ex.hooks[ev].push(entry); seen.add(k); }
  }
}

writeFileSync(settingsPath, JSON.stringify(ex, null, 2) + '\n');
console.log(`[cadence-code] settings.json 已合并写入 ${settingsPath}`);
