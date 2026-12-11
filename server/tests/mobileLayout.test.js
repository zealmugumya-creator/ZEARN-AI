import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Static guard for the phone layout rules (measured in a real browser at 360/390px when added:
// the text box was 62px/92px wide before; 314px/344px after). Browser checks can't run in CI.
const here = path.dirname(fileURLToPath(import.meta.url));
const html = readFileSync(path.resolve(here, '../../client/index.html'), 'utf8');
const phoneBlock = html.slice(html.indexOf('/* Phone layout:'));

test('phone layout gives the text box its own full-width row with 16px text', () => {
  assert.match(phoneBlock, /@media\(max-width:560px\)\{[^@]*\.input-row\{flex-wrap:wrap/);
  assert.match(phoneBlock, /#inp\{order:-1;flex:1 1 100%;width:100%;[^}]*font-size:16px\}/);
});

test('phone layout keeps touch targets at 40px+ and hides the Build button on narrow screens', () => {
  assert.match(phoneBlock, /\.send-btn\{margin-left:auto;width:44px;height:44px\}/);
  assert.match(phoneBlock, /\.icon-btn\{width:40px;height:40px\}/);
  assert.match(phoneBlock, /@media\(max-width:430px\)\{\s*\.tb-build-btn\{display:none\}/);
});

test('page copies stay identical', () => {
  assert.equal(html, readFileSync(path.resolve(here, '../index.html'), 'utf8'));
});
