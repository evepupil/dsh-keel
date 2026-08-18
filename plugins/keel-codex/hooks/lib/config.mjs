import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadKeelConfig(cwd) {
  try {
    return JSON.parse(readFileSync(join(cwd, '.keel', 'config.json'), 'utf8'));
  } catch {
    return {};
  }
}
