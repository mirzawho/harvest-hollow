// Content names/forms, quantity refs and descriptive text; see docs/localization.md.
// Localized tables load with the chosen language; missing entries use the shared English definitions.
import { lang, data, registerData, setRefRenderer, touchTwin, fmtNum } from './core.js';
import { CONTENT, PLACEABLES, itemOf, pluralOf, lookup } from '../../../shared/content/index.js';

registerData('names', { bg: () => import('./bg/names.js'), fa: () => import('./fa/names.js') });
registerData('text', { bg: () => import('./bg/text.js'), fa: () => import('./fa/text.js') });

/** The English def for an id: placeables first, then items, then any family that has it. */
const enIndex = new Map();
function enDef(id, family) {
  if (family) {
    try { const d = lookup(family, id); if (d) return d; } catch { /* not a family */ }
  }
  const d = PLACEABLES.get(id) ?? itemOf(id);
  if (d) return d;
  if (!enIndex.size) {
    for (const m of Object.values(CONTENT)) {
      if (!(m instanceof Map)) continue;
      for (const [k, v] of m) if (!enIndex.has(k)) enIndex.set(k, v);
    }
  }
  return enIndex.get(id) ?? null;
}
const enName = (id, family) => {
  const d = enDef(id, family);
  return (d && (d.name ?? d.title)) || String(id ?? '').replace(/_/g, ' ');
};

let modNames = {};
/** A farm's mod things' Bulgarian entries (Harness Hollow); the English index follows the installed content. */
export function setNameOverlay(overlay = {}) {
  modNames = overlay && typeof overlay === 'object' ? { ...overlay } : {};
  enIndex.clear();
}

/** The Bulgarian entry for an id (or null: English is shown). */
export function entry(id, family) {
  if (lang() === 'en') return null;
  const overlay = modNames[lang()];
  if (typeof id === 'string' && overlay && Object.hasOwn(overlay, id)) return overlay[id];
  const tbl = data('names');
  if (!tbl) return null;
  const n = tbl.names ?? tbl;
  return (family && n[`${family}:${id}`]) || n[id] || null;
}

const lowerFirst = (s) => (s ? s[0].toLocaleLowerCase(lang()) + s.slice(1) : s);

/** A content name in the asked grammatical form; 'label' keeps its display capitalization. */
export function name(id, { form = 'label', family } = {}) {
  const e = entry(id, family);
  if (!e) {
    const en = enName(id, family);
    // English keeps a name's capitals in a sentence ("12 Carrots"); 'lc' is for lines that always said "a baby cow"
    return form === 'pl' || form === 'count' ? pluralOf(en, 2) : form === 'lc' && lang() === 'en' ? en.toLowerCase() : en;
  }
  const lc = e.lc ?? (e.proper ? e.name : lowerFirst(e.name));
  switch (form) {
    case 'short': return e.short ?? e.name;
    case 'lc': return lc;
    case 'pl': return e.pl ?? lc;
    case 'count': return e.count ?? e.pl ?? lc;
    case 'def': return e.def ?? lc;
    case 'defObj': return e.defObj ?? e.def ?? lc;
    case 'plDef': return e.plDef ?? (e.unit ? e.def : e.pl) ?? lc;   // a mass noun: "пшеницата"
    case 'cap': return e.name;
    default: return e.name;
  }
}

/** The Bulgarian gender of a content name ('m' | 'f' | 'n' | 'pl'), or null. */
export function gender(id, family) {
  const e = entry(id, family);
  return e ? e.g ?? null : null;
}

/** The noun after a quantity, shared by qty() and Q()'s noun-only interpolation. */
function countNoun(id, n, family, e) {
  if (lang() === 'fa') return e?.name ?? enName(id, family);
  if (!e) return pluralOf(enName(id, family), n);
  const noun = () => name(id, { form: 'lc', family });
  if (Array.isArray(e.unit)) return `${n === 1 ? e.unit[0] : e.unit[1] ?? e.unit[0]} ${noun()}`;
  return n === 1 ? e.one ?? noun() : e.g === 'm' ? e.count ?? e.pl : e.pl ?? e.name;
}

/** A quantity in a sentence, or form 'chip' for a tight inventory label. */
export function qty(id, n, { family, form } = {}) {
  const v = Number(n) || 0;
  const e = entry(id, family);
  if (form === 'chip') return `${e ? name(id, { form: 'lc', family }) : enName(id, family)} ×${fmtNum(v)}`;
  if (!e && lang() === 'bg') return `${enName(id, family)} ×${fmtNum(v)}`;
  return `${fmtNum(v)} ${countNoun(id, v, family, e)}`;
}

/** A content-name ref for t() params ('{crop}', '{crop:def}'). */
export const N = (id, family) => ({ $name: id, family });
/** A quantity ref for t() params ('{q}' -> "12 моркова"; '{q:chip}' -> "морков ×12"; '{q:name}' the bare count noun). */
export const Q = (id, n, family) => ({ $qty: id, n, family });

setRefRenderer((ref, form) => {
  if (Object.hasOwn(ref, '$qty')) {
    if (form === 'chip') return qty(ref.$qty, ref.n, { family: ref.family, form: 'chip' });
    // a float over the farm ("+3 Wheat"): English has always shown the bare name; Bulgarian counts properly
    if (form === 'float') return entry(ref.$qty, ref.family) ? qty(ref.$qty, ref.n, { family: ref.family }) : `${fmtNum(ref.n)} ${enName(ref.$qty, ref.family)}`;
    if (form === 'noun') return countNoun(ref.$qty, ref.n, ref.family, entry(ref.$qty, ref.family));
    return qty(ref.$qty, ref.n, { family: ref.family });
  }
  return name(ref.$name, { form: form || 'label', family: ref.family });
}, (ref) => gender(ref.$name ?? ref.$qty, ref.family));

/**
 * A content text field in the language in effect: Bulgarian from i18n/bg/text.js ({ [family]: { [id]: { field } } },
 * lanes B and C) when it has one, else the English value the caller already holds. `field` may be a path ('letter.body').
 */
export function ctext(family, id, field, english) {
  if (lang() === 'en') return english;
  if (field === 'desc' || field === 'name') {
    const e = entry(id, family);
    if (e && e[field] !== undefined) {
      if (field === 'desc') touchTwin(e.desc, e.descTouch);        // its words for a finger (ui/dom.js touchText)
      return e[field];
    }
  }
  const tbl = data('text');
  let v = tbl && tbl[family] && tbl[family][id];
  let parent = null;
  for (const part of String(field).split('.')) { parent = v; v = v && typeof v === 'object' ? v[part] : undefined; }
  // a text that names a key keeps its touch words next to it ({ text, touchText }, as features' cards always did)
  if (typeof v === 'string' && /(^|\.)text$/.test(field) && parent) touchTwin(v, parent.touchText);
  return v === undefined || v === null ? english : v;
}
