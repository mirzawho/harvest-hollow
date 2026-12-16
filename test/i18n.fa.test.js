// Persian extends the existing catalog, content and integration checks; English/Bulgarian checks remain in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allAreas } from '../public/js/i18n/catalogs.js';
import * as I from '../public/js/i18n/index.js';
import BG_NAMES from '../public/js/i18n/bg/names.js';
import FA_NAMES from '../public/js/i18n/fa/names.js';
import BG_TEXT from '../public/js/i18n/bg/text.js';
import FA_TEXT from '../public/js/i18n/fa/text.js';
import { feedText } from '../public/js/ui/panels/goals-model.js';
import { fmtPts } from '../public/js/ui/panels/fair.js';
import { menuBadge } from '../public/js/ui/layout.js';
import { m1bFeedText } from '../public/js/ui/feed.js';
import { makeFarm } from './helpers.js';
import { runAction, makeCtx } from '../shared/rules/index.js';

const placeholders = (v) => {
  if (typeof v === 'string') return [...v.matchAll(/\{([A-Za-z_$][\w$]*)(?::[\w-]+)?\}/g)].map((m) => m[1]);
  return v && typeof v === 'object' ? Object.values(v).flatMap(placeholders) : [];
};
const params = (v) => [...new Set(placeholders(v))].sort();
const areas = await allAreas();

test('Persian: exact key parity, compatible placeholders and real text in every UI area, including lazy Harvey', async () => {
  for (const [area, en, , loadFa] of areas) {
    assert.equal(typeof loadFa, 'function', area);
    const fa = (await loadFa()).default;
    assert.deepEqual(Object.keys(fa).sort(), Object.keys(en).sort(), area);
    for (const [key, v] of Object.entries(fa)) {
      assert.deepEqual(params(v), params(en[key]), `${key}: preserve interpolation parameters`);
      const check = (x) => {
        if (typeof x === 'string') {
          assert.ok(x.trim(), `${key}: non-empty`);
          assert.doesNotMatch(x, /undefined|\[object Object\]/, key);
        } else {
          assert.ok(x && typeof x === 'object' && Object.keys(x).length, key);
          Object.values(x).forEach(check);
        }
      };
      check(v);
    }
  }
});

test('Persian: translated names and content fields cover the existing localized content', () => {
  for (const [id, bg] of Object.entries(BG_NAMES.names)) {
    const fa = FA_NAMES.names[id];
    assert.ok(fa?.name && /[\u0600-\u06ff]/u.test(fa.name), `${id}: Persian name`);
    for (const field of ['desc', 'descTouch']) if (bg[field]) assert.ok(fa[field], `${id}.${field}`);
  }
  const walk = (bg, fa, at = '') => {
    for (const [key, v] of Object.entries(bg)) {
      const path = `${at}.${key}`;
      if (typeof v === 'string') {
        assert.equal(typeof fa?.[key], 'string', path);
        if (v.trim()) assert.ok(fa[key].trim(), path);
        assert.deepEqual(params(fa[key]), params(v), path);
      } else if (v && typeof v === 'object') walk(v, fa?.[key], path);
    }
  };
  walk(BG_TEXT, FA_TEXT);
});

test('Persian: counts, percent, durations, Persian calendar display, fallback and mixed-script isolation', async () => {
  await I.__loadForTest('fa');
  try {
    assert.equal(I.lang(), 'fa');
    assert.equal(I.direction(), 'rtl');
    assert.equal(I.locale(), 'fa-IR');
    assert.equal(I.fmtNum(12340), '۱۲٬۳۴۰');
    assert.equal(I.fmtDec(1.5), '۱٫۵');
    assert.equal(I.fmtPct(12.5, 1), '۱۲٫۵٪');
    assert.match(I.fmtShort(12345), /۱۲/);
    assert.equal(I.fmtDuration(250_000), '۴ دقیقه ۱۰ ثانیه');
    assert.equal(I.fmtDuration(7_500_000), '۲ ساعت ۵ دقیقه');
    assert.equal(I.fmtDuration(7_200_000, { trim: true }), '۲ ساعت');
    assert.equal(I.fmtDuration(-1), '۰ ثانیه');
    assert.match(I.fmtDate(Date.UTC(2026, 9, 11), 'long', 'UTC'), /مهر/);
    assert.equal(I.qty('wheat', 1), '۱ گندم');
    assert.equal(I.qty('wheat', 12), '۱۲ گندم');
    assert.equal(I.qty('egg', 0), `۰ ${I.name('egg')}`);
    assert.equal(I.tn('common.coins', 2), '۲ سکه');
    assert.equal(I.tn('common.coins', 0), '۰ سکه');
    assert.equal(I.tn('common.coins', 1), '۱ سکه');
    assert.equal(I.format('نام: {name}', { name: 'Rowan-42' }), 'نام: \u2068Rowan-42\u2069');
    assert.equal(I.format('{n} {crop}', { n: 12, crop: I.N('wheat') }), '۱۲ گندم');
    assert.equal(fmtPts(172), '۱۷٫۲');
    assert.equal(menuBadge([{ name: 'fair', dock: true, badge: 3, badgeTone: 'calm' }]).text, '۱');
    assert.match(m1bFeedText({ k: 'fair', item: 'wheat', q: 1, p: 172 }).text, /۱۷٫۲/);
    assert.equal(I.t('no.such.key'), 'no.such.key');
    I.register('fa-test-fallback', { 'fa-test-fallback.line': 'Fallback {n}' });
    assert.equal(I.t('fa-test-fallback.line', { n: 2 }), 'Fallback ۲');
    assert.match(feedText({ k: 'crate', by: 'p1', c: 120, at: 0 }), /۱۲۰/);
  } finally { I.__setForTest('en'); }
});

test('Persian: per-language catalogs load once and late areas follow the active language', async () => {
  const loads = { bg: 0, fa: 0 };
  I.register('fa-test-lazy', { 'fa-test-lazy.line': 'English' }, {
    bg: async () => { loads.bg++; return { default: { 'fa-test-lazy.line': 'Български' } }; },
    fa: async () => { loads.fa++; return { default: { 'fa-test-lazy.line': 'فارسی' } }; },
  });
  await I.setLang('en');
  assert.deepEqual(loads, { bg: 0, fa: 0 });
  try {
    await I.setLang('fa');
    await I.loaded();
    assert.equal(I.t('fa-test-lazy.line'), 'فارسی');
    await I.setLang('bg');
    assert.equal(I.t('fa-test-lazy.line'), 'Български');
    assert.equal(I.direction(), 'ltr');
    await I.setLang('fa');
    assert.deepEqual(loads, { bg: 1, fa: 1 });
    I.register('fa-test-late', { 'fa-test-late.line': 'English' }, { fa: async () => ({ default: { 'fa-test-late.line': 'دیرتر' } }) });
    await I.loaded();
    assert.equal(I.t('fa-test-late.line'), 'دیرتر');
  } finally { await I.setLang('en'); }
});

test('shared page entries can add page-only English fallback without replacing the boot subset or its loaders', async () => {
  I.__setForTest('en');
  I.register('fa-test-shared-page', { 'fa-test-shared-page.boot': 'Boot source' }, {
    fa: async () => ({ default: { 'fa-test-shared-page.boot': 'آغاز', 'fa-test-shared-page.page': 'صفحه' } }),
  });
  I.register('fa-test-shared-page', { 'fa-test-shared-page.boot': 'Do not replace', 'fa-test-shared-page.page': 'Page source' });
  assert.equal(I.t('fa-test-shared-page.boot'), 'Boot source');
  assert.equal(I.t('fa-test-shared-page.page'), 'Page source');
  try {
    await I.setLang('fa');
    assert.equal(I.t('fa-test-shared-page.boot'), 'آغاز');
    assert.equal(I.t('fa-test-shared-page.page'), 'صفحه');
  } finally { await I.setLang('en'); }
});

test('language switches never change serialized saves or deterministic economic actions', async () => {
  const state = makeFarm({ seed: 42, now: 1_800_000_000_000 });
  const before = JSON.stringify(state);
  const plot = Object.entries(state.farm.objects).find(([, o]) => o.def === 'plot')[0];
  const actions = [];
  try {
    for (const l of ['en', 'bg', 'fa']) {
      await I.setLang(l);
      assert.equal(JSON.stringify(state), before);
      const copy = structuredClone(state);
      const result = runAction(copy, { type: 'plant', args: { id: plot, crop: 'wheat' } },
        makeCtx(copy, { now: 1_800_000_000_000, pid: 'p1', cid: 'test', seq: 1 }));
      assert.equal(result.ok, true);
      actions.push(JSON.stringify(copy));
    }
    assert.equal(actions[0], actions[1]);
    assert.equal(actions[1], actions[2]);
  } finally { await I.setLang('en'); }
});
