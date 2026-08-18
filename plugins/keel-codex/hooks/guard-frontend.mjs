#!/usr/bin/env node
// Codex PreToolUse(apply_patch): stop business-page edits until a design system exists.
import { blockTool, readHookInput } from './lib/input.mjs';
import { loadKeelConfig } from './lib/config.mjs';
import {
  getToolFilePaths,
  hasDesignSystem,
  isBusinessPage,
  isDesignSystemPart,
  isInsideCwd,
  toRelativePath,
} from './lib/patch.mjs';

const input = await readHookInput();
const cwd = input.cwd || process.cwd();
const config = loadKeelConfig(cwd);
if (config.guardFrontend === false) process.exit(0);

const targets = getToolFilePaths(input)
  .filter((target) => isInsideCwd(cwd, target))
  .map((target) => toRelativePath(cwd, target));

const businessPages = targets.filter((target) => isBusinessPage(target) && !isDesignSystemPart(target));
if (businessPages.length === 0 || hasDesignSystem(cwd, config.markers)) process.exit(0);

blockTool('[keel-code] 拦截：要写业务页面 "' + businessPages[0] + '"，但项目还没有设计系统。\n'
  + '请先建立色板、字体、间距、圆角、阴影等 token，以及一套基础组件；建议放在 src/styles 和 src/components/ui。\n'
  + '设计系统文件建立后，这条 guard 会自动放行。确需绕过，可在 .keel/config.json 设置 {"guardFrontend": false}。');
