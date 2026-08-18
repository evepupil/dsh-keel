#!/usr/bin/env node
// Codex PostToolUse(apply_patch): format changed files when the project has Prettier.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { getToolFilePaths, toRelativePath } from './lib/patch.mjs';
import { readHookInput } from './lib/input.mjs';

const input = await readHookInput();
const cwd = input.cwd || process.cwd();
const filePaths = getToolFilePaths(input)
  .map((target) => toRelativePath(cwd, target))
  .filter((target) => /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|css|scss|json|md)$/i.test(target));
if (filePaths.length === 0) process.exit(0);

let packageJson = {};
try {
  packageJson = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
} catch {
  // No package.json: there is no project formatter to run.
}

const prettierConfig = [
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.yml',
  '.prettierrc.cjs',
  'prettier.config.js',
  'prettier.config.mjs',
  'prettier.config.cjs',
];
const hasPrettier = prettierConfig.some((file) => existsSync(join(cwd, file)))
  || packageJson.devDependencies?.prettier
  || packageJson.dependencies?.prettier;
if (!hasPrettier) process.exit(0);

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
for (const filePath of filePaths) {
  const result = spawnSync(npx, ['--no-install', 'prettier', '--write', filePath], {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  });
  if (result.status !== 0) {
    const output = [result.stdout, result.stderr]
      .filter((value) => typeof value === 'string' && value.trim())
      .join('\n')
      .trim();
    if (output) process.stderr.write('[keel-code] prettier 提示：' + output + '\n');
  }
}
