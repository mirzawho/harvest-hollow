// Catalog registration, language switches, interpolation and display formatters; see docs/localization.md.
// No catalogs or DOM work at import: each page registers its own areas and awaits ready()/loaded().

import { lazyImport } from '../net/lazy.js';

export const LANGUAGES = Object.freeze({
  en: Object.freeze({ name: 'English', locale: 'en-US', dateLocale: 'en-GB', dir: 'ltr' }),
  bg: Object.freeze({ name: 'Български', locale: 'bg-BG', dateLocale: 'bg-BG', dir: 'ltr' }),
  fa: Object.freeze({ name: 'فارسی', locale: 'fa-IR', dateLocale: 'fa-IR', dir: 'rtl' }),
});
export const LANGS = Object.freeze(Object.keys(LANGUAGES));
/** Each language in its own words: the picker's labels, never translated. */
export const LANG_NAMES = Object.freeze(Object.fromEntries(LANGS.map((l) => [l, LANGUAGES[l].name])));
export const DEFAULT_LANG = 'fa';
export const direction = (l = cur) => LANGUAGES[l]?.dir ?? 'ltr';
export const locale = (l = cur) => LANGUAGES[l]?.locale ?? 'en-US';
export const STORAGE_KEY = 'hh.lang';

const isBrowser = typeof document !== 'undefined' && typeof window !== 'undefined';

/**
 * A saved choice always wins. New devices start in Persian, regardless of browser language.
 * Pure (tests): `stored` is the remembered value.
 */
export function detectLang(stored) {
  if (LANGS.includes(stored)) return stored;
  return DEFAULT_LANG;
}

function readStored() {
  try { return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null; } catch { return null; }
}
function writeStored(l) {
  try { globalThis.localStorage?.setItem(STORAGE_KEY, l); } catch { /* private window: this page only */ }
}

// node tests always run in English (Node has a navigator, and a developer's machine may say bg_BG)
let want = isBrowser ? detectLang(readStored()) : 'en';
let cur = 'en';

/** area -> { en, value: { [lang]: object }, load: { [lang]: loader }, loading: { [lang]: Promise } } */
const areas = new Map();
/** name -> { load, value: { [lang]: any }, loading } */
const datas = new Map();
const EN = Object.create(null);
const translated = Object.create(null);
const listeners = new Set();
const missing = new Set();

/** The language in effect. */
export const lang = () => cur;
/** The language a switch is on its way to (equals lang() once its catalogs are in). */
export const wantedLang = () => want;

/** Shared memoisation/retry path for catalog modules and non-catalog data. */
function loadData(d, l, catalog = false) {
  if (d.value[l] !== undefined || !d.load[l]) return Promise.resolve();
  if (!d.loading[l]) {
    d.loading[l] = lazyImport(`${l}/${d.name}`, d.load[l]).then((m) => {
      d.value[l] = (m && (m.default ?? (catalog ? m.catalog : m))) || (catalog ? {} : null);
      if (catalog) Object.assign(translated[l] ??= Object.create(null), d.value[l]);
    })
      .catch((err) => { d.loading[l] = null; console.warn(`i18n: '${l}/${d.name}' did not load`, err); });
  }
  return d.loading[l];
}
function loadAll(l) {
  if (l === 'en') return Promise.resolve();
  return Promise.all([...[...areas.values()].map((a) => loadData(a, l, true)), ...[...datas.values()].map((d) => loadData(d, l))]);
}

let firstLoad = null;
/** The first language's catalogs are in (always resolves; failed translations fall back to English). */
export function ready() {
  if (!firstLoad) {
    const initial = want;
    firstLoad = loadAll(initial).then(() => {
      if (want === initial) {
        const available = initial === 'en' || [...areas.values()].some((a) => a.value[initial]);
        switchTo(available ? initial : cur, { quiet: true });
      }
    });
  }
  return firstLoad;
}

/**
 * Every area registered so far has its catalog in for the language in effect: a module imported on demand registers
 * its area late (the landing page's way back) and awaits this before its first words. Always resolves.
 */
export function loaded() {
  return ready().then(() => loadAll(want));
}

/** Normalize the legacy Bulgarian loader function for existing callers. */
const loadersOf = (loaders) => typeof loaders === 'function' ? { bg: loaders } : loaders || {};

/** Register English source and per-language loaders. Idempotent per area. */
export function register(name, en, loaders) {
  // Shared page entries may add their page-only English fallback after the game registered a boot subset.
  // Existing keys/loaders are never replaced; repeated registration remains idempotent.
  const existing = areas.get(name);
  for (const k of Object.keys(en || {})) {
    if (existing && Object.hasOwn(EN, k)) continue;
    if (Object.hasOwn(EN, k)) console.warn(`i18n: key '${k}' is defined twice (area '${name}')`);
    EN[k] = en[k];
  }
  if (existing) return;
  const a = { name, en, value: {}, load: loadersOf(loaders), loading: {} };
  areas.set(name, a);
  // an area registered after the first load (a lazily imported panel) loads at once and re-renders when it lands
  const l = want;
  if (l !== 'en' && firstLoad) loadData(a, l, true).then(() => { if (cur === l) emit(); });
}

/** Lazy per-language data that is not a catalog (the content names table): data(name) is null until loaded. */
export function registerData(name, loaders) {
  if (datas.has(name)) return;
  const d = { name, load: loadersOf(loaders), value: {}, loading: {} };
  datas.set(name, d);
  const l = want;
  if (l !== 'en' && firstLoad) loadData(d, l).then(() => { if (cur === l) emit(); });
}
export function data(name) {
  const d = datas.get(name);
  return d ? d.value[cur] ?? null : null;
}

function emit() {
  for (const fn of [...listeners]) {
    try { fn(cur); } catch (err) { console.error('i18n: a language listener failed', err); }
  }
  if (isBrowser) {
    try { window.dispatchEvent(new CustomEvent('hh:lang', { detail: { lang: cur } })); } catch { /* old browser */ }
  }
}

function switchTo(l, { quiet = false } = {}) {
  cur = l;
  if (isBrowser) {
    document.documentElement.lang = l;
    document.documentElement.dir = direction(l);
    applyStatic(document);
  }
  if (!quiet) emit();
}

/**
 * Switch the language: load its catalogs, remember it on this device and re-render. Resolves when the switch is done
 * (the same language again resolves at once).
 */
export async function setLang(l, { persist = true } = {}) {
  if (!LANGS.includes(l)) return cur;
  const from = cur;
  want = l;
  if (persist) writeStored(l);
  await (firstLoad || ready());
  await loadAll(l);
  if (want !== l) return cur;                      // a newer choice won meanwhile
  if (l !== 'en' && ![...areas.values()].some((a) => a.value[l])) { want = cur; return cur; }   // offline: stay as we are
  if (cur !== l) switchTo(l);
  else if (from !== l) emit();                     // the first load switched quietly on its way: say so now
  return cur;
}

/** Call fn(lang) after every language switch. Returns the unsubscribe function. */
export function onLang(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// the loading screen's picker (index.html, an inline script) works before this module loads: it stores the choice and
// says so with an event, which this module turns into a real switch once it is here
if (isBrowser) {
  window.__hhLangLive = true;
  window.addEventListener('hh:pick-lang', (e) => { const l = e?.detail?.lang; if (LANGS.includes(l)) setLang(l); });
}

// ---- lookup and formatting ----------------------------------------------------------------------------------------
const GENDER_KEYS = ['m', 'f', 'n', 'pl'];
const formatters = new Map();
/** One cache, keyed by constructor, locale and complete options (never display text). */
function intl(kind, options, l = locale()) {
  const key = JSON.stringify([kind, l, options]);
  if (!formatters.has(key)) formatters.set(key, new Intl[kind](l, options));
  return formatters.get(key);
}
const pluralOfN = (n) => intl('PluralRules', undefined, cur).select(Number(n) || 0);

/** The raw catalog value in the active language, with English fallback per key. */
export function raw(key) {
  if (cur !== 'en' && translated[cur]?.[key] !== undefined) return translated[cur][key];
  if (cur !== 'en' && EN[key] !== undefined) missing.add(key);
  return EN[key];
}
export const has = (key) => raw(key) !== undefined;
/** Keys a translated catalog lacked this session (English was shown): the dev console's checklist. */
export const missingKeys = () => [...missing];

let refRender = null;
let refGender = null;
/** names.js plugs in how content-name refs render ({crop:def}) and which gender they carry. */
export function setRefRenderer(render, gender) { refRender = render; refGender = gender; }
const isRef = (v) => v && typeof v === 'object' && (Object.hasOwn(v, '$name') || Object.hasOwn(v, '$qty'));

function pick(v, params) {
  for (let i = 0; i < 4 && v && typeof v === 'object' && !Array.isArray(v); i++) {
    const keys = Object.keys(v);
    if (Object.hasOwn(v, 'touch')) {
      v = params && params.$touch ? v.touch : v.other;
    } else if (keys.some((k) => k === 'one' || k === 'few' || k === 'many')) {
      const n = params && (params.n ?? params.count);
      v = v[pluralOfN(n)] ?? v.other;
    } else if (keys.some((k) => GENDER_KEYS.includes(k))) {
      let g = params && params.$g;
      if (!g && params && refGender) {
        for (const p of Object.values(params)) if (isRef(p)) { g = refGender(p); break; }
      }
      v = v[g] ?? v.other ?? v.m ?? v[keys[0]];
    } else {
      v = v.other ?? v[keys[0]];
    }
  }
  return v;
}

function cap(s) { return s ? s[0].toLocaleUpperCase(cur) + s.slice(1) : s; }
function lc(s) { return s ? s[0].toLocaleLowerCase(cur) + s.slice(1) : s; }

/**
 * English "a" / "an" before a word or a number as it is said: "an Apple Tree", "a Unicorn", "an hour", "an 8", "an 11",
 * "an 18,000", "a 5". Words: a vowel letter, except the "yoo"/"w" sounds (uni-, use, eu-, one); a silent h (hour, honest,
 * heir). Numbers: eight, eleven and eighteen, also as the first group of a bigger number (11,000 / 18 million).
 */
export function anArticle(text) {
  const s = String(text ?? '').trim();
  const num = /^[+]?(\d[\d,.]*)/.exec(s);
  if (num) {
    const whole = num[1].split('.')[0];
    const lead = whole.split(',')[0];
    const digits = whole.replace(/,/g, '');
    const group = lead.length > 0 && whole.includes(',') ? lead : digits.slice(0, ((digits.length - 1) % 3) + 1);
    return digits[0] === '8' || group === '11' || group === '18' ? 'an' : 'a';
  }
  if (/^(uni|use|usu|uti|eu|ewe|one\b|once\b|ur[aeio])/i.test(s)) return 'a';
  if (/^(hour|honest|honou?r|heir)/i.test(s)) return 'an';
  return /^[aeiou]/i.test(s) ? 'an' : 'a';
}

/** One param as text, in the asked form ('omit': a translation that deliberately leaves a param out says so). */
function paramText(v, form) {
  // English-only articles: {x:a} "an Apple Tree", {x:A} at the start of a sentence; Bulgarian has none (the text only)
  if (form === 'a' || form === 'A') {
    const s = paramText(v, null);
    if (cur !== 'en' || !s) return s;
    const art = anArticle(s);
    return `${form === 'A' ? art[0].toUpperCase() + art.slice(1) : art} ${s}`;
  }
  if (v === null || v === undefined || form === 'omit') return '';
  if (isRef(v)) return refRender ? refRender(v, form) : String(v.$name ?? v.$qty);
  if (typeof v === 'number') return Number.isInteger(v) ? fmtNum(v) : fmtDec(v, 2);
  if (typeof v === 'object' && typeof v.textContent === 'string') return form === 'cap' ? cap(v.textContent) : v.textContent;
  const s = String(v);
  return form === 'cap' ? cap(s) : form === 'lc' ? lc(s) : s;
}

const PH = /\{([A-Za-z_$][\w$]*)(?::([\w-]+))?\}/g;

/** Isolate interpolated mixed-script text without changing the original name, URL or copyable input value. */
export function isolate(text) {
  const s = String(text ?? '');
  return cur === 'fa' && s && /[A-Za-z\u0590-\u05ff]/u.test(s) && !s.startsWith('\u2068') ? `\u2068${s}\u2069` : s;
}

/** Fill the placeholders of a catalog string (unknown ones stay visible: a missing param must show, not vanish). */
export function format(str, params) {
  if (typeof str !== 'string' || !params) return typeof str === 'string' ? str : String(str ?? '');
  return str.replace(PH, (m, k, form) => (Object.hasOwn(params, k) ? isolate(paramText(params[k], form)) : m));
}

/** A whole sentence by key, with named params. An unknown key shows itself (and English is the fallback per key). */
export function t(key, params) {
  const r = raw(key);
  const v = pick(r, params);
  if (v === undefined) return key;
  const out = format(v, params);
  remember(out, key, params);
  if (r && typeof r === 'object' && Object.hasOwn(r, 'touch') && !(params && params.$touch)) {
    touchTwin(out, format(pick(r, { ...params, $touch: true }), params));
  }
  return out;
}

// ---- touch variants -----------------------------------------------------------------------------------------------
// A line that names a key ("Затвори (Esc)") carries its words for a finger: { touch: 'Затвори', other: 'Затвори (Esc)' }.
// t() says `other` unless params.$touch, and remembers the pair, so ui/dom.js touchText(text, true) can swap a hint that
// was built earlier (a data-tip) for its touch words at the moment it shows, never by rewriting translated text. Content
// texts register theirs the same way (names.js ctext: a `touchText` next to a `text`, a `descTouch` next to a `desc`).
const TWINS_MAX = 400;
const twins = new Map();
function keepLatest(map, key, value, limit) {
  map.delete(key);
  map.set(key, value);
  if (map.size > limit) map.delete(map.keys().next().value);
}
/** Remember that `text` reads `touchText` to a touch player. */
export function touchTwin(text, touchText) {
  if (typeof text !== 'string' || typeof touchText !== 'string' || text === touchText) return;
  keepLatest(twins, text, touchText, TWINS_MAX);
}
/** The touch words of a line a catalog (or a content text) gave touch words to, else undefined. */
export const touchOf = (text) => (typeof text === 'string' ? twins.get(text) : undefined);

// ---- saying a line again after a switch ---------------------------------------------------------------------------
// A toast, a notice or a banner already on screen outlives a language switch. t() and list() remember how they made
// their latest lines (a bounded map, newest last), so the shell can say such a line again in the new language without
// every caller handing it a function: retell(text) -> () => string, or null for a text they did not make (a chat line,
// a sentence glued together in code: those callers pass a function themselves).
const TOLD_MAX = 600;
const LIST = Symbol('list');
const told = new Map();
function remember(text, key, params) {
  keepLatest(told, text, [key, params], TOLD_MAX);
}

/** A function that says `text` again in the language in effect, or null when t() / list() did not make it. Call it at
 * once (the memory is short); the function it returns keeps what it needs. */
export function retell(text, depth = 0) {
  if (typeof text !== 'string' || depth > 3) return null;
  const hit = told.get(text);
  if (!hit) return null;
  const [key, params] = hit;
  // a part that is itself a line ("{text}" in "{name} was here: {text}", "12 coins" in a list) is said again with it;
  // anything else (a farmer's name, a number already written out) stays as given
  const again = (v) => (typeof v === 'string' && v !== text ? retell(v, depth + 1) : null);
  if (key === LIST) {
    const [items, type] = params;
    const parts = items.map((v) => [v, again(v)]);
    return () => list(parts.map(([v, fn]) => (fn ? fn() : v)), type);
  }
  if (!params) return () => t(key);
  const ps = Object.entries(params).map(([k, v]) => [k, v, again(v)]);
  return () => t(key, Object.fromEntries(ps.map(([k, v, fn]) => [k, fn ? fn() : v])));
}

/** t() with a count: { one, other } picked by the language's plural rules; {n} is the formatted count. */
export function tn(key, n, params) {
  return t(key, { ...params, n });
}

/**
 * The same sentence as DOM: Node-valued params are inserted as they are (a farmer's name in its own span), the rest
 * as text. Needs a document.
 */
export function tNodes(key, params = {}) {
  const v = pick(raw(key), params);
  const str = v === undefined ? key : String(v);
  const frag = document.createDocumentFragment();
  let at = 0;
  PH.lastIndex = 0;
  for (let m = PH.exec(str); m; m = PH.exec(str)) {
    const [whole, k, form] = m;
    if (!Object.hasOwn(params, k)) continue;
    if (m.index > at) frag.append(str.slice(at, m.index));
    const p = params[k];
    const isNode = p && typeof p === 'object' && typeof p.nodeType === 'number';
    // a node keeps itself; its English article ({actor:a}) goes in front of it as text
    if (isNode && (form === 'a' || form === 'A') && cur === 'en' && p.textContent) {
      const art = anArticle(p.textContent);
      frag.append(`${form === 'A' ? art[0].toUpperCase() + art.slice(1) : art} `);
    }
    if (isNode && cur === 'fa') {
      const bdi = document.createElement('bdi');
      bdi.dir = 'auto';
      bdi.append(p);
      frag.append(bdi);
    } else frag.append(isNode ? p : isolate(paramText(p, form)));
    at = m.index + whole.length;
  }
  if (at < str.length) frag.append(str.slice(at));
  return frag;
}

/**
 * An object whose values are catalog keys, read at access time: `live({ title: 'settings.mood.title' })` reads
 * 'Title screen' in English and the Bulgarian line after a switch. For exported constants that tests and callers index.
 */
export function live(keys) {
  const o = {};
  for (const [k, key] of Object.entries(keys)) Object.defineProperty(o, k, { get: () => t(key), enumerable: true });
  return Object.freeze(o);
}
/**
 * An object of getters from an object of functions (nested plain objects too): exported text tables such as
 * GATE_TEXT = getters({ private: { title: () => t('multi.gate.private.title') } }) read the language at access time.
 */
export function getters(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'function') Object.defineProperty(out, k, { get: v, enumerable: true });
    else out[k] = v && typeof v === 'object' ? getters(v) : v;
  }
  return Object.freeze(out);
}
/** [[left, labelKey], ...] rows whose second column is read through t() at access time (the key lists). */
export function liveRows(rows) {
  return Object.freeze(rows.map(([left, key]) => {
    const row = [left, undefined];
    Object.defineProperty(row, 1, { get: () => t(key), enumerable: true });
    return Object.freeze(row);
  }));
}

/**
 * Re-label static markup: [data-i18n="key"] sets the text, [data-i18n-attr="aria-label:key; title:key"] attributes.
 * index.html's skeleton uses it; anything built in JS calls t() itself.
 */
export function applyStatic(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const k = el.getAttribute('data-i18n');
    if (has(k)) el.textContent = t(k);
  }
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.getAttribute('data-i18n-attr').split(';')) {
      const [attr, k] = pair.split(':').map((s) => s.trim());
      if (attr && k && has(k)) el.setAttribute(attr, t(k));
    }
  }
}

// ---- numbers ------------------------------------------------------------------------------------------------------
/** A whole number for the locale: 12,340 (English) / 12 340 (Bulgarian, a no-break space from five digits on). */
export const fmtNum = (n) => intl('NumberFormat', { maximumFractionDigits: 0 }).format(Math.trunc(Number(n) || 0));
/** A number with up to `digits` decimals: 1.5 / 1,5. */
export const fmtDec = (n, digits = 1) => intl('NumberFormat', { maximumFractionDigits: digits }).format(Number(n) || 0);
/** A percent: 10% / 10 % (a no-break space in Bulgarian). */
export const fmtPct = (n, digits = 0) => cur === 'fa'
  ? intl('NumberFormat', { style: 'percent', maximumFractionDigits: digits }).format((Number(n) || 0) / 100)
  : (cur === 'bg' ? `${fmtDec(n, digits)} %` : `${fmtDec(n, digits)}%`);

/**
 * A number short enough for a pill: English 12.3k / 1.2M (as always); Bulgarian shows the full grouped number up to
 * 999 999 ("12,3 хил." is wider than "12 345") and "1,2 млн." above.
 */
export function fmtShort(n) {
  const v = Math.trunc(Number(n) || 0);
  const a = Math.abs(v);
  if (cur === 'fa') return intl('NumberFormat', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  if (cur === 'bg') {
    if (a < 1_000_000) return fmtNum(v);
    return `${fmtDec(v / 1_000_000, 1)} млн.`;
  }
  if (a < 10_000) return fmtNum(v);
  if (a < 1_000_000) return `${(v / 1000).toFixed(a < 100_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

// ---- durations ----------------------------------------------------------------------------------------------------
// English is the game's own compact form; Bulgarian follows the glossary ("45 сек", "4 мин 10 сек", "2 ч 05 мин",
// "3 дни 4 ч"), a no-break space between a number and its unit so a line never ends on a bare number
const NB = ' ';
const UNITS = {
  bg: { s: 'сек', m: 'мин', h: 'ч', d: 'дни' },
  fa: { s: 'ثانیه', m: 'دقیقه', h: 'ساعت', d: 'روز' },
};
function durationUnit(n, unit) {
  if (cur === 'bg') return `${n}${NB}${unit === 'd' && n === 1 ? 'ден' : UNITS.bg[unit]}`;
  return cur === 'fa' ? `${fmtNum(n)}${NB}${UNITS.fa[unit]}` : `${n}${unit}`;
}
/**
 * A duration: '2h 05m' | '4m 10s' | '12s' | '3d 4h' (English, as always) / '2 ч 05 мин' | '4 мин 10 сек' (Bulgarian).
 * Never negative. Options replace the English regexes callers used to run on the text (they cannot work on Bulgarian):
 *   trim: true          drop a zero second part ('2h', '4m', '3d')
 *   cut: '<units><op>'   drop the second part when its unit is one of <units> (h, m, s) and op holds: '<10' (a value
 *                        under ten), '=0' (zero) or nothing (always). 'ms<10' == the old .replace(/ 0\d?[ms]$/, ''),
 *                        's<10' == / 0\d?s$/, 's' == / \d+s$/, 'm=0' == / 00m$/
 */
export function fmtDuration(ms, { trim = false, cut = null } = {}) {
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  if (s < 60) return durationUnit(s, 's');
  const m = Math.floor(s / 60);
  const hrs = Math.floor(m / 60);
  const [value, unit, tail, tailUnit] = m < 60 ? [m, 'm', s % 60, 's']
    : hrs < 48 ? [hrs, 'h', m % 60, 'm'] : [Math.floor(hrs / 24), 'd', hrs % 24, 'h'];
  const first = durationUnit(value, unit);
  const rule = typeof cut === 'string' ? /^([hms]+)(<10|=0)?$/.exec(cut) : null;
  if ((trim && tail === 0) || (rule && rule[1].includes(tailUnit)
    && (rule[2] === '<10' ? tail < 10 : rule[2] === '=0' ? tail === 0 : true))) return first;
  return `${first} ${durationUnit(tailUnit === 'h' ? tail : String(tail).padStart(2, '0'), tailUnit)}`;
}

// ---- dates --------------------------------------------------------------------------------------------------------
const DATE_STYLES = {
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  short: { weekday: 'short', day: '2-digit', month: '2-digit' },
  day: { day: 'numeric', month: 'long' },
  weekday: { weekday: 'long' },
  weekdayShort: { weekday: 'short' },
  time: { hour: '2-digit', minute: '2-digit', hour12: false },
  dayTime: { weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false },
};
/**
 * A date or time for people to read, in the language's locale (English keeps en-GB, the game's format so far):
 * style 'long' (неделя, 12 октомври), 'short' (нд, 12.10), 'day', 'weekday', 'weekdayShort', 'time' (20:00),
 * 'dayTime', or Intl options. `tz` is an IANA zone (the farm's), else the device's. Never for logic (calendar.js).
 */
export function fmtDate(ts, style = 'long', tz = undefined) {
  const opts = typeof style === 'string' ? DATE_STYLES[style] ?? DATE_STYLES.long : style;
  const l = LANGUAGES[cur]?.dateLocale ?? cur;
  let f;
  try { f = intl('DateTimeFormat', tz ? { ...opts, timeZone: tz } : opts, l); }
  catch { f = intl('DateTimeFormat', opts, l); }
  return f.format(new Date(Number(ts) || 0));
}

// ---- lists and ordinals -------------------------------------------------------------------------------------------
/** "apples, pears and plums" / "ябълки, круши и сливи" ('or': "a, b or c" / "a, b или c"). */
export function list(items, type = 'and') {
  const arr = (items || []).filter((x) => x !== null && x !== undefined && x !== '').map(String);
  const out = intl('ListFormat', { type: type === 'or' ? 'disjunction' : 'conjunction', style: 'long' }, cur).format(arr);
  if (arr.length > 1) remember(out, LIST, [arr, type]);
  return out;
}

/**
 * An ordinal: English 1st / 2nd / 3rd / 11th / 21st; Bulgarian by the noun's gender g ('m' 1-ви 2-ри 7-ми 3-ти, 'f' 1-ва,
 * 'n' 1-во): "1-во място", "3-та поръчка", "2-ри ред". Pure for the language in effect.
 */
export function ordinal(n, g = 'm') {
  const v = Math.trunc(Number(n) || 0);
  if (cur === 'fa') return `${fmtNum(v)}م`;
  const tens = Math.abs(v) % 100;
  const last = Math.abs(v) % 10;
  if (cur === 'bg') {
    const stem = tens >= 11 && tens <= 19 ? 'т' : last === 1 ? 'в' : last === 2 ? 'р' : last === 7 || last === 8 ? 'м' : 'т';
    const end = g === 'f' ? 'а' : g === 'n' ? 'о' : 'и';
    return `${v}-${stem}${end}`;
  }
  const suf = tens >= 11 && tens <= 13 ? 'th' : last === 1 ? 'st' : last === 2 ? 'nd' : last === 3 ? 'rd' : 'th';
  return `${v}${suf}`;
}

/** "+25" / "−10" (a real minus sign in Bulgarian). */
export function fmtSigned(n) {
  const v = Math.trunc(Number(n) || 0);
  if (cur === 'fa') return intl('NumberFormat', { signDisplay: 'exceptZero', maximumFractionDigits: 0 }).format(v);
  if (v > 0) return `+${fmtNum(v)}`;
  if (v < 0) return `${cur === 'bg' ? '−' : '-'}${fmtNum(-v)}`;
  return fmtNum(0);
}

/** Test hook: switch synchronously with an optional translated catalog object (node tests; never the game). */
export function __setForTest(l, bgCatalog = null) {
  if (bgCatalog) { translated[l] = Object.assign(Object.create(null), bgCatalog); }
  want = l;
  cur = l;
  formatters.clear();
}
/** Test hook: load every registered area for a language now (node tests import the files directly). */
export async function __loadForTest(l) {
  await loadAll(l);
  want = l;
  cur = l;
}
