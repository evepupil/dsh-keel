#!/usr/bin/env node
// nudge-doc-prune.mjs — PostToolUse(Bash)，git commit 成功后提示跑 doc-prune
// 开发 agent 常漏更新文档；提交后兜底提示，由模型决定是否调用 doc-prune skill。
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

const cmd = input?.tool_input?.command || '';
if (!/\bgit commit\b/.test(cmd)) process.exit(0);

console.log('[cadence-code] 刚提交。若文档可能落后于代码，调用 doc-prune skill 兜底修剪（补漏/去重/删过期/对齐一致性）。');
process.exit(0);
