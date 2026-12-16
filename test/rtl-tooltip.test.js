import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (file) => fs.readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
const css = read('css/rtl.css').replace(/\/\*[\s\S]*?\*\//g, '');
const hud = read('js/ui/hud.js');
const rule = /html\[dir="rtl"\]\s+\.tip\s*\{([^}]+)\}/.exec(css)?.[1] ?? '';
const name = /animation-name:\s*([\w-]+)/.exec(rule)?.[1];

test('RTL tooltip entrance changes opacity only, never the dimensions measured for placement', () => {
  assert.ok(name, 'an RTL-scoped tooltip entrance overrides the baseline scaling animation');
  const keyframe = css.slice(css.indexOf(`@keyframes ${name}`));
  assert.match(keyframe, new RegExp(`^@keyframes ${name}\\s*\\{\\s*from\\s*\\{\\s*opacity:\\s*0;\\s*\\}\\s*\\}`));
  assert.doesNotMatch(rule, /\b(?:left|right|top|bottom|scale|transform|translate|zoom|direction)\s*:/,
    'the fix must not mirror or move physical tooltip, pointer or tail coordinates');
});

test('real tooltip placer keeps the Hand tip 8px inside 360px and 390px phone viewports', () => {
  const start = hud.indexOf('  function placeAt(');
  const end = hud.indexOf('\n  function hide()', start);
  assert.ok(start >= 0 && end > start, 'exercise createTips actual placement code');
  const placeAt = hud.slice(start, end);
  // A fade-only entrance has the same rectangle at its first and last frame.
  // Previously scale(.95) made this 266px at placement and 280px once settled:
  // left=86/116, right=366/396, precisely the scanner's 6px overflow.
  assert.match(rule, /animation-name:\s*rtl-tip-fade/);
  for (const innerWidth of [360, 390]) {
    for (const x of [12, innerWidth - 35]) {
      const tip = {
        getBoundingClientRect: () => ({ width: 280, height: 94 }),
        classList: { toggle() {} },
        style: { setProperty() {} },
      };
      vm.runInNewContext(`(${placeAt})(${x}, 440)`, { tip, innerWidth, innerHeight: 844 });
      const transform = /translate3d\(([\d.-]+)px, ([\d.-]+)px, 0\)/.exec(tip.style.transform);
      assert.ok(transform);
      const left = Number(transform[1]);
      assert.ok(left >= 8, `left inset at ${innerWidth}px`);
      assert.ok(left + 280 <= innerWidth - 8, `right inset at ${innerWidth}px`);
      if (x > innerWidth / 2) assert.equal(left, innerWidth - 280 - 8);
    }
  }
});
