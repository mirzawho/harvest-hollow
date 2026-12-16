// QA r4 integration (I4-01, infra's must): every lazy import() the breaker's table names goes through
// public/js/net/lazy.js lazyImport(), so a failed fetch reaches main.js (a reload before the lift, else "Reload"),
// and a console.error stays for real bugs only (importFailed). Plus the two fixes this pass made on the merged tree:
// a sheet opens at its top, and a level card's item names are as wide as their longest word.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.js';

const src = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
/** The source with comments dropped (a comment that mentions import() is not a call). */
const code = (rel) => src(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

// file -> how many lazyImport( calls the patch put there
const SITES = {
  'public/js/ui/index.js': 1, // installPanels
  'public/js/ui/social.js': 1, // the gift sheet
  'public/js/ui/harness/boot.js': 2, // Harvey and his words
  'public/js/i18n/core.js': 1, // shared loader for every translated area and data table (both paths exercised below)
  'public/js/ui/panels/fair.js': 1,
  'public/js/ui/panels/league.js': 1,
  'public/js/ui/panels/w4.js': 1,
  'public/js/ui/panels/market.js': 1,
  'public/js/ui/panels/index.js': 1,
  'public/js/ui/panels/building.js': 1,
  'public/js/render/objects-view.js': 1,
  'public/js/ui/toolbar.js': 1,
  'public/js/ui/qr-scan.js': 2,
  'public/js/ui/ideas.js': 1,
  'public/js/ui/harness/link.js': 2,
  'public/js/ui/recap.js': 1,
};

test('I4-01: each lazy import site of the breaker\'s table goes through lazyImport', () => {
  for (const [file, n] of Object.entries(SITES)) {
    const c = code(file);
    assert.match(c, /import \{[^}]*\blazyImport\b[^}]*\} from '(\.\.\/)+net\/lazy\.js';/, `${file} imports the helper`);
    assert.equal((c.match(/\blazyImport\(/g) || []).length, n, `${file}: ${n} lazyImport call(s)`);
  }
});

test('I4-01: the shared i18n loader reports both catalog and data fetch failures, retains fallback and retries', async () => {
  const I = await import('../public/js/i18n/core.js');
  const previous = { dispatchEvent: globalThis.dispatchEvent, CustomEvent: globalThis.CustomEvent, warn: console.warn };
  const events = [];
  const attempts = { catalog: 0, data: 0 };
  let failing = true;
  const loader = (kind, value) => async () => {
    attempts[kind]++;
    if (failing) throw new TypeError(`Failed to fetch dynamically imported module: /i4-${kind}.js`);
    return { default: value };
  };
  globalThis.CustomEvent ??= class CustomEvent {
    constructor(type, { detail }) { this.type = type; this.detail = detail; }
  };
  globalThis.dispatchEvent = (e) => { events.push(e); return true; };
  console.warn = () => {};
  I.__setForTest('en');
  try {
    I.register('i4-catalog', { 'i4-catalog.line': 'English fallback' }, { fa: loader('catalog', { 'i4-catalog.line': 'فارسی' }) });
    I.registerData('i4-data', { fa: loader('data', { name: 'داده' }) });
    for (let n = 1; n <= 2; n++) {
      await I.__loadForTest('fa');
      assert.deepEqual(attempts, { catalog: n, data: n }, 'failed loads remain retryable on both paths');
      assert.equal(I.t('i4-catalog.line'), 'English fallback');
      assert.equal(I.data('i4-data'), null);
      const heard = events.filter((e) => e.type === 'hh:assets-failed');
      assert.equal(heard.length, n * 2, 'each rejected import reaches page recovery once, despite the i18n catch');
      assert.deepEqual(heard.slice(-2).map((e) => e.detail.name).sort(), ['fa/i4-catalog', 'fa/i4-data']);
    }
    failing = false;
    await I.__loadForTest('fa');
    assert.equal(I.t('i4-catalog.line'), 'فارسی');
    assert.deepEqual(I.data('i4-data'), { name: 'داده' });
    await I.__loadForTest('fa');
    assert.deepEqual(attempts, { catalog: 3, data: 3 }, 'successful modules stay cached');
    assert.equal(events.filter((e) => e.type === 'hh:assets-failed').length, 4, 'successful loads raise no recovery event');
  } finally {
    I.__setForTest('en');
    console.warn = previous.warn;
    for (const key of ['dispatchEvent', 'CustomEvent']) {
      if (previous[key] === undefined) delete globalThis[key];
      else globalThis[key] = previous[key];
    }
  }
});

test('I4-01: a failed fetch is not swallowed by a regex or logged as a bug at those sites', () => {
  const index = code('public/js/ui/index.js');
  assert.doesNotMatch(index, /Failed to fetch\|Importing a module script failed/, 'installPanels no longer swallows on its own');
  for (const file of Object.keys(SITES)) {
    // (ui/index.js's sync try around bootHarness() is not an import: its import is inside, in harness/boot.js)
    for (const line of code(file).split('\n').filter((l) => /console\.error\(/.test(l) && !/bootHarness\(/.test(l)
      && /did not (load|start)|failed to install|gift sheet|unavailable/.test(l))) {
      assert.match(line, /importFailed\(err\)/, `${file}: ${line.trim()}`);
    }
  }
});

test('a door opens a sheet at its top, set after the frame is shown (ui-panels\' note on the shell)', () => {
  const c = code('public/js/ui/index.js');
  const at = c.indexOf('e.scroll.scrollTop = 0;');
  assert.ok(at > 0, 'open() resets the scroller');
  const shown = c.lastIndexOf('e.frame.hidden = false;', at);
  assert.ok(shown > 0 && at - shown < 80, 'right after the frame is shown (a hidden box has no scroll to set)');
});

test('a level card\'s item name is as wide as its longest word, capped (feel.css, after shell.css\'s 66 px)', () => {
  const css = src('public/css/feel.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find((m) => m[1].trim() === '.unlock-banner .thing');
  assert.ok(rule, 'the rule exists');
  assert.match(rule[2], /width:\s*auto/);
  assert.match(rule[2], /min-width:\s*66px/);
  assert.match(rule[2], /max-width:\s*\d+px/);
});

test('the edge arrow survives a target with no id (the NOW card\'s flash): no null read of edgeAt', () => {
  assert.match(code('public/js/ui/tutorial.js'), /if \(!edgeAt \|\| edgeAt\.id !== t\.id \|\|/);
});
