import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const REVIEW_STATE_PATH = ['.keel', 'review-state.json'];
const CHECK_TIMEOUT_MS = 180000;

function runGit(args, cwd) {
  try {
    return spawnSync('git', args, {
      cwd,
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
    });
  } catch {
    return { status: 1, stdout: '', stderr: '' };
  }
}

export function isGitRepository(cwd) {
  const result = runGit(['rev-parse', '--is-inside-work-tree'], cwd);
  return result.status === 0 && result.stdout.trim() === 'true';
}

export function treeHash(cwd) {
  if (!isGitRepository(cwd)) return null;

  const status = runGit(['status', '--porcelain'], cwd);
  const diff = runGit(['diff', 'HEAD', '--', '.', ':(exclude).keel'], cwd);
  if (status.status !== 0 || diff.status !== 0) return null;

  const statusLines = String(status.stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.includes('.keel'))
    .sort()
    .join('\n');

  const hash = createHash('sha256');
  hash.update(statusLines + '\0' + String(diff.stdout || ''));

  const untracked = runGit(['ls-files', '--others', '--exclude-standard', '-z'], cwd);
  if (untracked.status === 0) {
    for (const file of String(untracked.stdout || '').split('\0').filter(Boolean)) {
      if (file.includes('.keel')) continue;
      try {
        hash.update('\0' + file + '\0');
        hash.update(readFileSync(resolve(cwd, file)));
      } catch {
        hash.update('\0' + file + '\0<unreadable>');
      }
    }
  }

  return hash.digest('hex').slice(0, 16);
}

export function reviewStatePath(cwd) {
  return resolve(cwd, ...REVIEW_STATE_PATH);
}

export function readReviewState(cwd) {
  try {
    return JSON.parse(readFileSync(reviewStatePath(cwd), 'utf8'));
  } catch {
    return { roundsSincePass: 0, lastPass: null };
  }
}

export function writeReviewPass(cwd, batch) {
  const tree = treeHash(cwd);
  if (!tree) throw new Error('当前目录不是可用的 Git 工作树，无法记录 review-pass。');

  const statePath = reviewStatePath(cwd);
  mkdirSync(resolve(cwd, '.keel'), { recursive: true });
  writeFileSync(statePath, JSON.stringify({
    roundsSincePass: 0,
    lastPass: {
      tree,
      at: new Date().toISOString(),
      batch,
    },
  }, null, 2) + '\n');

  return tree;
}

export function reviewGateDecision(cwd, config) {
  if (config.commitGateRequireReview !== true && !existsSync(reviewStatePath(cwd))) {
    return { ok: true, enforced: false };
  }

  const state = readReviewState(cwd);
  if (!state.lastPass?.tree) {
    return {
      ok: false,
      enforced: true,
      reason: '[keel-code] 提交需要 review-pass，但当前项目还没有有效记录。先完成 review，并运行插件 scripts/record-review-pass.mjs 记录本批通过结果。',
    };
  }

  const currentTree = treeHash(cwd);
  if (!currentTree) return { ok: true, enforced: true };
  if (currentTree !== state.lastPass.tree) {
    return {
      ok: false,
      enforced: true,
      reason: '[keel-code] review-pass 之后工作树发生了变化（记录 tree='
        + state.lastPass.tree
        + '，当前 tree='
        + currentTree
        + '）。重新 review 并记录通过结果后再提交。',
    };
  }

  return { ok: true, enforced: true };
}

function readPackageScripts(cwd) {
  try {
    const packageJson = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
    return packageJson.scripts ?? {};
  } catch {
    return {};
  }
}

export function detectChecks(cwd, config = {}) {
  const checks = [];
  const scripts = readPackageScripts(cwd);

  if (scripts.typecheck) checks.push({ name: 'typecheck', command: 'npm run typecheck', cwd });
  else if (scripts.tsc) checks.push({ name: 'tsc', command: 'npm run tsc', cwd });
  if (scripts.lint) checks.push({ name: 'lint', command: 'npm run lint', cwd });
  if (scripts.test) checks.push({ name: 'test', command: 'npm run test', cwd });

  const cargoDirs = ['src-tauri', '.']
    .map((directory) => resolve(cwd, directory))
    .filter((directory) => existsSync(join(directory, 'Cargo.toml')));

  for (const directory of [...new Set(cargoDirs)]) {
    checks.push({ name: 'cargo clippy (' + directory + ')', command: 'cargo clippy --quiet', cwd: directory });
    if (config.commitGateCargoTest === true) {
      checks.push({ name: 'cargo test (' + directory + ')', command: 'cargo test --quiet', cwd: directory });
    }
  }

  return checks;
}

export function runCheck(check) {
  let result;
  try {
    result = spawnSync(check.command, {
      cwd: check.cwd,
      encoding: 'utf8',
      shell: true,
      timeout: CHECK_TIMEOUT_MS,
      windowsHide: true,
    });
  } catch (error) {
    return { code: 1, output: String(error) };
  }

  const output = [result.stdout, result.stderr]
    .filter((value) => typeof value === 'string' && value.trim())
    .join('\n')
    .trim();

  return {
    code: typeof result.status === 'number' ? result.status : 1,
    output,
  };
}

export function runCommitChecks(cwd, config) {
  const failed = [];
  for (const check of detectChecks(cwd, config)) {
    const result = runCheck(check);
    if (result.code !== 0) failed.push({ ...check, ...result });
  }
  return failed;
}
