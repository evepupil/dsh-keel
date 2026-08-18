import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getToolFilePaths,
  isBusinessPage,
  isDesignSystemPart,
  parsePatchFilePaths,
} from '../hooks/lib/patch.mjs';
import { treeHash } from '../hooks/lib/review-state.mjs';

const pluginRoot = join(import.meta.dirname, '..');

function fixture() {
  return mkdtempSync(join(tmpdir(), 'keel-codex-'));
}

function runHook(file, input, cwd) {
  return spawnSync(process.execPath, [join(pluginRoot, 'hooks', file)], {
    cwd,
    input: JSON.stringify(input),
    encoding: 'utf8',
    windowsHide: true,
  });
}

test('parses Codex apply_patch paths and keeps Claude file_path compatibility', () => {
  const command = [
    '*** Begin Patch',
    '*** Add File: src/pages/index.tsx',
    '*** Update File: src/components/ui/button.tsx',
    '*** End Patch',
  ].join('\n');

  assert.deepEqual(parsePatchFilePaths(command), [
    'src/pages/index.tsx',
    'src/components/ui/button.tsx',
  ]);
  assert.deepEqual(getToolFilePaths({
    tool_input: {
      command,
      file_path: 'src/pages/legacy.tsx',
    },
  }), [
    'src/pages/legacy.tsx',
    'src/pages/index.tsx',
    'src/components/ui/button.tsx',
  ]);
});

test('classifies business pages separately from design-system files', () => {
  assert.equal(isBusinessPage('src/pages/index.tsx'), true);
  assert.equal(isBusinessPage('src/components/ui/button.tsx'), false);
  assert.equal(isDesignSystemPart('src/components/ui/button.tsx'), true);
});

test('guard blocks Codex apply_patch before a design system exists', () => {
  const cwd = fixture();
  const result = runHook('guard-frontend.mjs', {
    cwd,
    tool_name: 'apply_patch',
    tool_input: {
      command: [
        '*** Begin Patch',
        '*** Update File: src/pages/index.tsx',
        '*** End Patch',
      ].join('\n'),
    },
  }, cwd);

  assert.equal(result.status, 2);
  assert.match(result.stderr, /还没有设计系统/);
});

test('guard allows a business page once a design-system marker exists', () => {
  const cwd = fixture();
  mkdirSync(join(cwd, 'src', 'styles'), { recursive: true });
  writeFileSync(join(cwd, 'src', 'styles', 'tokens.ts'), 'export const tokens = {};');

  const result = runHook('guard-frontend.mjs', {
    cwd,
    tool_name: 'apply_patch',
    tool_input: {
      command: [
        '*** Begin Patch',
        '*** Add File: src/pages/index.tsx',
        '*** End Patch',
      ].join('\n'),
    },
  }, cwd);

  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
});

test('commit gate blocks a git commit when the project test script fails', () => {
  const cwd = fixture();
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({
    scripts: {
      test: 'node -e "process.exit(1)"',
    },
  }));

  const result = runHook('commit-gate.mjs', {
    cwd,
    tool_name: 'Bash',
    tool_input: {
      command: 'git commit -m "fixture"',
    },
  }, cwd);

  assert.equal(result.status, 2);
  assert.match(result.stderr, /提交门禁未通过/);
  assert.match(result.stderr, /test/);
});

test('SessionStart injects the project roster as Codex hook context', () => {
  const cwd = fixture();
  const agentsDir = join(cwd, '.keel', 'agents');
  mkdirSync(agentsDir, { recursive: true });
  writeFileSync(join(agentsDir, 'frontend.md'), [
    '---',
    'name: frontend',
    'role: 前端视觉与业务页面',
    'code-range: web/src/**',
    'status: 空闲',
    '---',
    '',
  ].join('\n'));

  const result = runHook('registry-load.mjs', { cwd, hook_event_name: 'SessionStart' }, cwd);
  assert.equal(result.status, 0);

  const output = JSON.parse(result.stdout);
  assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(output.hookSpecificOutput.additionalContext, /frontend/);
  assert.match(output.hookSpecificOutput.additionalContext, /前端视觉与业务页面/);
});

test('PostToolUse emits a documentation reminder after a successful commit', () => {
  const cwd = fixture();
  const result = runHook('nudge-doc-prune.mjs', {
    cwd,
    tool_name: 'Bash',
    tool_input: {
      command: 'git commit -m "fixture"',
    },
    tool_response: {
      isError: false,
    },
  }, cwd);

  assert.equal(result.status, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.match(output.hookSpecificOutput.additionalContext, /roadmap/);
});

test('review tree hash changes when an untracked file keeps its path but changes content', () => {
  const cwd = fixture();
  const git = (args) => spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
  });

  assert.equal(git(['init', '--quiet']).status, 0);
  assert.equal(git(['config', 'user.email', 'keel-test@example.com']).status, 0);
  assert.equal(git(['config', 'user.name', 'Keel Test']).status, 0);
  writeFileSync(join(cwd, 'tracked.txt'), 'tracked');
  assert.equal(git(['add', 'tracked.txt']).status, 0);
  assert.equal(git(['commit', '--quiet', '-m', 'fixture']).status, 0);

  writeFileSync(join(cwd, 'untracked.txt'), 'one');
  const first = treeHash(cwd);
  writeFileSync(join(cwd, 'untracked.txt'), 'two');
  const second = treeHash(cwd);

  assert.notEqual(first, second);
});
