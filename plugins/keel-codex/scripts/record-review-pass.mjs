#!/usr/bin/env node
// Optional bridge for projects that enable strict review-pass commit gating.
import { writeReviewPass } from '../hooks/lib/review-state.mjs';

const args = process.argv.slice(2);
const batchIndex = args.indexOf('--batch');
const batch = batchIndex >= 0 ? args[batchIndex + 1] : '';
if (!batch) {
  console.error('用法：node scripts/record-review-pass.mjs --batch "本批完成了什么"');
  process.exit(1);
}

try {
  const tree = writeReviewPass(process.cwd(), batch);
  console.log('[keel-code] review-pass 已记录：tree=' + tree);
} catch (error) {
  console.error('[keel-code] review-pass 记录失败：' + error.message);
  process.exit(1);
}
