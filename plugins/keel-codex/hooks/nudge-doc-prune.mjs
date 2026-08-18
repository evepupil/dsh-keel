#!/usr/bin/env node
// Codex PostToolUse(Bash): remind the model to reconcile docs after a commit.
import {
  emitAdditionalContext,
  isGitCommitCommand,
  readHookInput,
  toolCommand,
  toolResponseFailed,
} from './lib/input.mjs';

const input = await readHookInput();
if (toolResponseFailed(input.tool_response) || !isGitCommitCommand(toolCommand(input))) process.exit(0);

emitAdditionalContext('PostToolUse', '[keel-code] 刚完成一次提交。检查 docs/roadmap.md、docs/模块设计/ 和 .keel/agents/ 是否落后于代码，补漏、去重、删过期内容，并确认 roadmap 与模块文档双向链接有效。需要时调用 keel-doc-prune skill。');
