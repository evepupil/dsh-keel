#!/usr/bin/env node
// Codex PreToolUse(Bash): run project checks before git commit.
import { blockTool, isGitCommitCommand, readHookInput, toolCommand } from './lib/input.mjs';
import { loadKeelConfig } from './lib/config.mjs';
import { reviewGateDecision, runCommitChecks } from './lib/review-state.mjs';

const input = await readHookInput();
const command = toolCommand(input);
if (!isGitCommitCommand(command)) process.exit(0);

const cwd = input.cwd || process.cwd();
const config = loadKeelConfig(cwd);
if (config.commitGate === false) process.exit(0);

const review = reviewGateDecision(cwd, config);
if (!review.ok) {
  blockTool(review.reason);
  process.exit(2);
}

const failed = runCommitChecks(cwd, config);
if (failed.length === 0) process.exit(0);

const detail = failed
  .map((check) => '--- ' + check.name + ' ---\n' + (check.output || '(无输出)'))
  .join('\n\n');

blockTool('[keel-code] 提交门禁未通过：' + failed.map((check) => check.name).join('、') + '。\n'
  + '修复后再提交。确需绕过，可在 .keel/config.json 设置 {"commitGate": false}。\n\n'
  + detail);
