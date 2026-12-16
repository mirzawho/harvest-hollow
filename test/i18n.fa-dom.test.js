import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, textOf } from './ui-qa2-dom.js';

installDom();
document.documentElement = document.createElement('html');
const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
const I = await import('../public/js/i18n/index.js');

test('Persian first load, static labels, live direction switching and persisted choices', async () => {
  const label = document.createElement('p');
  label.dataset.i18n = 'lang.label';
  document.body.append(label);
  const updates = [];
  const off = I.onLang((l) => updates.push(l));
  await I.ready();
  assert.equal(I.lang(), 'fa');
  assert.equal(document.documentElement.lang, 'fa');
  assert.equal(document.documentElement.dir, 'rtl');
  assert.equal(label.textContent, I.t('lang.label'));
  for (const l of ['en', 'bg', 'fa']) {
    await I.setLang(l);
    assert.equal(document.documentElement.lang, l);
    assert.equal(document.documentElement.dir, I.direction(l));
    assert.equal(saved.get('hh.lang'), l);
    assert.equal(label.textContent, I.t('lang.label'));
  }
  assert.deepEqual(updates, ['en', 'bg', 'fa']);
  off();
});

test('Persian node interpolation isolates mixed-script actors without HTML injection or changing their text', () => {
  const actor = document.createElement('span');
  actor.textContent = 'Rowan <script>';
  const sentence = I.tNodes('shell.peer.arrived', { name: actor });
  assert.ok(textOf(sentence).includes('Rowan <script>'));
  const isolate = sentence.children.find((el) => el.tagName === 'BDI');
  assert.ok(isolate);
  assert.equal(isolate.dir, 'auto');
  assert.equal(isolate.children[0], actor);
  assert.equal(actor.children.length, 0, 'names remain text, not parsed HTML');
});

test('offline partial catalogs fall back per key; rapid switches keep the latest choice', async () => {
  I.register('fa-dom-partial', { 'fa-dom-partial.enOnly': 'English fallback' }, { fa: async () => ({ default: {} }) });
  await I.loaded();
  assert.equal(I.t('fa-dom-partial.enOnly'), 'English fallback');
  const results = await Promise.all([I.setLang('en'), I.setLang('bg'), I.setLang('fa')]);
  assert.equal(results.at(-1), 'fa');
  assert.equal(I.lang(), 'fa');
  assert.equal(document.documentElement.dir, 'rtl');
  assert.equal(saved.get('hh.lang'), 'fa');
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  await I.setLang('en');
  assert.equal(I.lang(), 'en', 'blocked storage does not prevent a session language switch');
  assert.equal(document.documentElement.dir, 'ltr');
});
