#!/usr/bin/env node
// guard-frontend.mjs — PreToolUse(Write|Edit)
// 设计系统（token + 基础组件）未建好前，拦下业务页面的写入。专治前端「积重难返」。
// 零依赖，仅 Node 内置。fail-open：任何异常都放行，绝不阻塞用户。
import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';

// Windows 上 readFileSync(0) 对管道不稳定，用异步读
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

const cwd = input.cwd || process.cwd();
const filePath = input?.tool_input?.file_path || '';
if (!filePath) process.exit(0);

const rel = filePath.replace(cwd, '').split(sep).join('/');
const norm = rel.startsWith('/') ? rel.slice(1) : rel;

const hasSeg = (s) => new RegExp(`(^|/)${s}/`).test(norm);
// 业务页面：含 pages/views/screens 段，或 Next app 路由的 page.* 文件
const isBusinessPage =
  hasSeg('pages') || hasSeg('views') || hasSeg('screens') ||
  (/\/page\.[a-z]+$/.test(norm) && /(^|\/)(src\/)?app\//.test(norm));
// 这些属于设计系统本身，放行
const isDesignSystemPart =
  hasSeg('components') || hasSeg('ui') || hasSeg('lib') || hasSeg('styles') ||
  hasSeg('theme') || hasSeg('tokens') || hasSeg('design');

if (!isBusinessPage || isDesignSystemPart) process.exit(0);

// 设计系统标志文件（任一存在即视为已建）
const markers = [
  'src/styles/tokens.ts', 'src/styles/tokens.js', 'src/styles/tokens.json', 'src/styles/tokens.css',
  'src/styles/theme.ts', 'src/styles/theme.js', 'src/styles/theme.css',
  'src/theme/index.ts', 'src/theme/index.js',
  'src/styles/globals.css', 'src/app/globals.css',
  'design-tokens.json',
  'tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.mjs',
];
const hasDesignSystem = markers.some((m) => existsSync(join(cwd, m.split('/').join(sep))));
if (hasDesignSystem) process.exit(0);

console.error(`[cadence-code] 拦截：要写业务页面 "${norm}"，但项目还没建设计系统（token + 基础组件）。
这是「积重难返」最贵的一类——前端没方案、后期改不动。
请先建：色板/字体/间距/圆角/阴影 token + 一套基础组件，放到 src/styles（tokens）和 src/components/ui。
建好后本拦截自动放行。要暂时绕过，可在 .claude/settings.json 移除 guard-frontend 钩子。`);
process.exit(2);
