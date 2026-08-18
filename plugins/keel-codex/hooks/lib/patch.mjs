import { existsSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

const PATCH_FILE_PATTERN = /^\*\*\* (?:Add|Update|Delete) File:\s*(.+?)\s*$/gm;

export const DEFAULT_DESIGN_SYSTEM_MARKERS = [
  'src/styles/tokens.ts',
  'src/styles/tokens.js',
  'src/styles/tokens.json',
  'src/styles/tokens.css',
  'src/styles/theme.ts',
  'src/styles/theme.js',
  'src/styles/theme.css',
  'src/theme/index.ts',
  'src/theme/index.js',
  'src/app/globals.css',
  'src/styles/globals.css',
  'design-tokens.json',
  'tailwind.config.ts',
  'tailwind.config.js',
  'tailwind.config.cjs',
  'tailwind.config.mjs',
];

function cleanPath(value) {
  return value.trim().replace(/^["']|["']$/g, '');
}

export function parsePatchFilePaths(command) {
  if (typeof command !== 'string') return [];

  const paths = [];
  for (const match of command.matchAll(PATCH_FILE_PATTERN)) {
    const path = cleanPath(match[1]);
    if (path) paths.push(path);
  }
  return paths;
}

export function getToolFilePaths(input) {
  const paths = [];
  const directPath = input?.tool_input?.file_path;
  if (typeof directPath === 'string' && directPath.trim()) paths.push(directPath);

  const command = input?.tool_input?.command;
  paths.push(...parsePatchFilePaths(command));

  return [...new Set(paths)];
}

export function toRelativePath(cwd, target) {
  const absolute = resolve(cwd, target);
  const value = relative(cwd, absolute).split(sep).join('/');
  return value || '.';
}

export function isInsideCwd(cwd, target) {
  const absolute = resolve(cwd, target);
  const value = relative(cwd, absolute);
  return value === '' || (!value.startsWith('..' + sep) && !isAbsolute(value));
}

function hasSegment(path, names) {
  return path.split('/').some((segment) => names.has(segment));
}

export function isBusinessPage(path) {
  const normalized = path.replace(/^\/+/, '');
  const businessSegment = new Set(['pages', 'views', 'screens']);
  if (hasSegment(normalized, businessSegment)) return true;

  return /(^|\/)(?:src\/)?app(?:\/[^/]+)*\/page\.[a-z0-9]+$/i.test(normalized);
}

export function isDesignSystemPart(path) {
  return hasSegment(path, new Set([
    'components',
    'ui',
    'lib',
    'styles',
    'theme',
    'tokens',
    'design',
  ]));
}

export function hasDesignSystem(cwd, markers = DEFAULT_DESIGN_SYSTEM_MARKERS) {
  const candidates = Array.isArray(markers) ? markers : DEFAULT_DESIGN_SYSTEM_MARKERS;
  return candidates.some((marker) => typeof marker === 'string' && existsSync(resolve(cwd, marker)));
}
