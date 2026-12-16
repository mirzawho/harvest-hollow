import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../public/js/i18n/index.js';

test('shared Intl cache keeps locales, formatter kinds and complete options separate', () => {
  try {
    for (const lang of I.LANGS) {
      I.__setForTest(lang);
      const { locale, dateLocale } = I.LANGUAGES[lang];
      const stamp = Date.UTC(2026, 9, 11, 18);
      for (let repeat = 0; repeat < 3; repeat++) {
        assert.equal(I.fmtNum(12345), new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(12345));
        assert.equal(I.fmtDec(12345.67, 1), new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(12345.67));
        assert.equal(I.fmtPct(12.5, 1), lang === 'fa' ? '۱۲٫۵٪' : lang === 'bg' ? '12,5 %' : '12.5%');
        if (lang === 'fa') {
          assert.equal(I.fmtSigned(2), new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 0 }).format(2));
          assert.equal(I.fmtShort(12345), new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(12345));
        }
        for (const timeZone of ['UTC', 'Europe/Sofia']) {
          const opts = { hour: '2-digit', minute: '2-digit', hour12: false };
          assert.equal(I.fmtDate(stamp, opts, timeZone), new Intl.DateTimeFormat(dateLocale, { ...opts, timeZone }).format(stamp));
          assert.equal(I.fmtDate(stamp, opts, 'not/a-zone'), new Intl.DateTimeFormat(dateLocale, opts).format(stamp));
        }
        assert.equal(I.list(['A', 'B'], 'or'), new Intl.ListFormat(lang, { type: 'disjunction', style: 'long' }).format(['A', 'B']));
        assert.equal(I.list(['A', 'B']), new Intl.ListFormat(lang, { type: 'conjunction', style: 'long' }).format(['A', 'B']));
      }
    }
  } finally { I.__setForTest('en'); }
});

// The pre-consolidation duration algorithm, kept as a reference across unit and trimming boundaries.
function durationBefore(ms, { trim = false, cut = null } = {}) {
  const lang = I.lang();
  const label = { bg: { s: 'сек', m: 'мин', h: 'ч', d: 'дни' }, fa: { s: 'ثانیه', m: 'دقیقه', h: 'ساعت', d: 'روز' } };
  const unit = (n, u) => lang === 'en' ? `${n}${u}`
    : `${lang === 'fa' ? I.fmtNum(n) : n} ${lang === 'bg' && u === 'd' && n === 1 ? 'ден' : label[lang][u]}`;
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  const rule = typeof cut === 'string' ? /^([hms]+)(<10|=0)?$/.exec(cut) : null;
  const drops = (u, n) => (trim && n === 0) || Boolean(rule && rule[1].includes(u)
    && (rule[2] === '<10' ? n < 10 : rule[2] === '=0' ? n === 0 : true));
  const two = (first, u, n, text) => drops(u, n) ? first : `${first} ${text}`;
  const pad = (n) => String(n).padStart(2, '0');
  if (s < 60) return unit(s, 's');
  const m = Math.floor(s / 60);
  if (m < 60) return two(unit(m, 'm'), 's', s % 60, unit(pad(s % 60), 's'));
  const hours = Math.floor(m / 60);
  if (hours < 48) return two(unit(hours, 'h'), 'm', m % 60, unit(pad(m % 60), 'm'));
  return two(unit(Math.floor(hours / 24), 'd'), 'h', hours % 24, unit(hours % 24, 'h'));
}

test('consolidated duration units retain padding, rounding and every trim/cut boundary in all languages', () => {
  const times = [-1, 0, 1, 59_000, 59_001, 60_000, 61_000, 69_000, 70_000, 3599_000,
    3600_000, 3660_000, 4200_000, 47 * 3600_000, 48 * 3600_000, 76 * 3600_000];
  const options = [{}, { trim: true }, ...['ms<10', 's<10', 's', 'm=0', 'h', 'bad'].map((cut) => ({ cut })),
    { trim: true, cut: 'ms<10' }];
  try {
    for (const lang of I.LANGS) {
      I.__setForTest(lang);
      for (const ms of times) for (const opts of options) {
        assert.equal(I.fmtDuration(ms, opts), durationBefore(ms, opts), `${lang}: ${ms}, ${JSON.stringify(opts)}`);
      }
    }
  } finally { I.__setForTest('en'); }
});

test('quantity labels and noun-only refs share the same singular, plural and mass-noun forms', async () => {
  try {
    for (const lang of I.LANGS) {
      await I.__loadForTest(lang);
      for (const id of ['wheat', 'carrot', 'egg', 'wood']) for (const n of [0, 1, 2, 12]) {
        assert.equal(I.qty(id, n), I.format('{n} {q:noun}', { n, q: I.Q(id, n) }), `${lang}: ${n} ${id}`);
      }
    }
  } finally { I.__setForTest('en'); }
});
