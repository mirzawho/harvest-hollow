import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isRTL, scrollBounds, clampScrollLeft, scrollEdges, revealInRow, centerInRow, inlineKeyStep,
  hudRowsOverlap, layoutInsets, coachRoom } from '../public/js/ui/rtl.js';
import { edgesOf } from '../public/js/ui/hscroll.js';
import { h, playerMark, tabCue, ensureStylesheet } from '../public/js/ui/dom.js';
import { installDom } from './ui-qa2-dom.js';

const rowOf = (direction, scrollLeft = 0, width = 600) => ({ direction, scrollLeft, scrollWidth: width, clientWidth: 200 });

test('native RTL bounds are negative, LTR bounds positive; fitting rows have no negative zero', () => {
  assert.deepEqual(scrollBounds(rowOf('rtl')), { min: -400, max: 0 });
  assert.deepEqual(scrollBounds(rowOf('ltr')), { min: 0, max: 400 });
  for (const direction of ['rtl', 'ltr']) {
    for (const width of [0, 100, 200]) assert.deepEqual(scrollBounds(rowOf(direction, 0, width)), { min: 0, max: 0 });
  }
  assert.deepEqual(scrollBounds(), { min: 0, max: 0 });
  assert.deepEqual(scrollBounds(rowOf('rtl', 0, 201.5)), { min: -1.5, max: 0 });
});

test('physical edges: RTL starts with content left, LTR starts with content right', () => {
  for (const read of [scrollEdges, edgesOf]) {
    assert.deepEqual(read(rowOf('rtl')), { l: true, r: false });
    assert.deepEqual(read(rowOf('rtl', -200)), { l: true, r: true });
    assert.deepEqual(read(rowOf('rtl', -400)), { l: false, r: true });
    assert.deepEqual(read(rowOf('ltr')), { l: false, r: true });
    assert.deepEqual(read(rowOf('ltr', 200)), { l: true, r: true });
    assert.deepEqual(read(rowOf('ltr', 400)), { l: true, r: false });
    assert.deepEqual(read(rowOf('rtl', 0, 201.5)), { l: false, r: false });
  }
  assert.deepEqual(scrollEdges(rowOf('rtl', -398)), { l: false, r: true });
  assert.deepEqual(scrollEdges(rowOf('rtl', -3), 4), { l: true, r: false });
});

test('clamps elastic overscroll at either physical edge without changing directions', () => {
  for (const direction of ['rtl', 'ltr']) {
    const row = rowOf(direction);
    const { min, max } = scrollBounds(row);
    assert.equal(clampScrollLeft(row, -999), min);
    assert.equal(clampScrollLeft(row, 999), max);
    row.scrollLeft = -999;
    assert.deepEqual(scrollEdges(row), { l: false, r: true });
    row.scrollLeft = 999;
    assert.deepEqual(scrollEdges(row), { l: true, r: false });
    assert.equal(clampScrollLeft(row, NaN), 0);
  }
});

test('direction comes from computed row style (including inheritance), not the document language', () => {
  const old = globalThis.getComputedStyle;
  const row = { nodeType: 1, dir: 'ltr' };
  let direction = 'rtl';
  globalThis.getComputedStyle = (el) => { assert.equal(el, row); return { direction }; };
  try {
    assert.equal(isRTL(row), true);
    direction = 'ltr';
    assert.equal(isRTL(row), false, 'a live language switch is not cached');
  } finally {
    if (old === undefined) delete globalThis.getComputedStyle;
    else globalThis.getComputedStyle = old;
  }
});

function geometry(direction, { zoom = 1, scrollLeft = 0, left = 0, right = 80 } = {}) {
  const row = {
    ...rowOf(direction, scrollLeft, 800), offsetWidth: 200,
    getBoundingClientRect: () => ({ left: 100 * zoom, right: 300 * zoom, width: 200 * zoom }),
  };
  const item = {
    getBoundingClientRect: () => ({ left: left * zoom, right: right * zoom }),
    scrollIntoView() { assert.fail('do not scroll the page or ancestor sheet'); },
  };
  return { row, item };
}

test('selected tabs reveal by physical rectangles under native RTL and CSS zoom', () => {
  for (const zoom of [1, 1.25, 1.5]) {
    const rtl = geometry('rtl', { zoom });
    revealInRow(rtl.row, rtl.item);
    assert.equal(rtl.row.scrollLeft, -134);
    const ltr = geometry('ltr', { zoom, left: 350, right: 430 });
    revealInRow(ltr.row, ltr.item);
    assert.equal(ltr.row.scrollLeft, 164);
    const shown = geometry('rtl', { zoom, scrollLeft: -200, left: 140, right: 220 });
    revealInRow(shown.row, shown.item);
    assert.equal(shown.row.scrollLeft, -200, 'a fully visible tab stays still');
  }
  const edge = geometry('rtl', { scrollLeft: -599 });
  revealInRow(edge.row, edge.item);
  assert.equal(edge.row.scrollLeft, -600, 'last tab clamps at the negative end');
  assert.doesNotThrow(() => revealInRow(null, null));
});

test('seasonal reward centring uses signed native scrolling, clamped and zoom-aware', () => {
  for (const zoom of [1, 1.25]) {
    const rtl = geometry('rtl', { zoom });
    centerInRow(rtl.row, rtl.item);
    assert.equal(rtl.row.scrollLeft, -160);
    const ltr = geometry('ltr', { zoom, left: 320, right: 400 });
    centerInRow(ltr.row, ltr.item);
    assert.equal(ltr.row.scrollLeft, 160);
  }
  const rtl = geometry('rtl', { scrollLeft: -590 });
  centerInRow(rtl.row, rtl.item);
  assert.equal(rtl.row.scrollLeft, -600);
  const centered = geometry('rtl', { scrollLeft: -999, left: 150, right: 250 });
  centerInRow(centered.row, centered.item);
  assert.equal(centered.row.scrollLeft, -600, 'centring still clamps elastic overscroll when the item needs no offset');
  assert.doesNotThrow(() => centerInRow(null, null));
});

test('UI arrow keys follow physical neighbours in RTL; vertical arrows do not reverse', () => {
  for (const direction of ['rtl', 'ltr']) {
    const row = { direction };
    assert.equal(inlineKeyStep('ArrowRight', row), direction === 'rtl' ? -1 : 1);
    assert.equal(inlineKeyStep('ArrowLeft', row), direction === 'rtl' ? 1 : -1);
    assert.equal(inlineKeyStep('ArrowDown', row), 1);
    assert.equal(inlineKeyStep('ArrowUp', row), -1);
    assert.equal(inlineKeyStep('Enter', row), 0);
  }
});

test('HUD farmer fitting checks the facing edges, not the opposite screen corners', () => {
  assert.equal(hudRowsOverlap({ right: 300 }, { left: 350 }), false);
  assert.equal(hudRowsOverlap({ right: 340 }, { left: 350 }), true);
  assert.equal(hudRowsOverlap({ left: 700 }, { right: 650 }, true), false);
  assert.equal(hudRowsOverlap({ left: 660 }, { right: 650 }, true), true);
  assert.equal(hudRowsOverlap({ left: 666 }, { right: 650 }, true), false, 'exactly the required gap');
});

test('farm focus gets physical insets for both phone directions and landscape tool columns', () => {
  const common = { mode: 'phone', width: 390, height: 844, top: 102, bar: { top: 760 }, coach: { top: 680 } };
  assert.deepEqual(layoutInsets({ ...common, edge: { left: 330, right: 374 } }), { top: 102, right: 60, bottom: 164, left: 0 });
  assert.deepEqual(layoutInsets({ ...common, edge: { left: 16, right: 60 }, rtl: true }), { top: 102, right: 0, bottom: 164, left: 60 });
  const land = { mode: 'phone-land', width: 844, height: 390, top: 100 };
  assert.deepEqual(layoutInsets({ ...land, bar: { right: 78 }, edge: { left: 784 } }), { top: 100, right: 60, bottom: 0, left: 78 });
  assert.deepEqual(layoutInsets({ ...land, bar: { left: 766 }, edge: { right: 60 }, rtl: true }), { top: 100, right: 78, bottom: 0, left: 60 });
  assert.deepEqual(layoutInsets({ mode: 'desktop', width: 1440, height: 900, rtl: true }), { top: 0, right: 0, bottom: 0, left: 0 });
  assert.deepEqual(layoutInsets({ mode: 'tablet', width: 900, height: 800 }), { top: 0, right: 0, bottom: 0, left: 0 });
});

test('coach room mirrors its available side and keeps the same unzoomed width', () => {
  const wrap = { left: 200, right: 800 };
  assert.deepEqual(coachRoom(wrap, [{ left: 400 }], { width: 1000 }), { inset: 200, width: 370 });
  assert.deepEqual(coachRoom(wrap, [{ right: 600 }], { width: 1000, rtl: true }), { inset: 200, width: 370 });
  assert.deepEqual(coachRoom(wrap, [{ right: 600 }], { width: 1000, rtl: true, scale: 1.25 }), { inset: 160, width: 296 });
  assert.equal(coachRoom(wrap, [], { width: 1000 }), null);
});

test('DOM names/notes auto-isolate; technical fields stay LTR; cue classes stay physical', () => {
  const previous = { document: globalThis.document, Node: globalThis.Node, CSS: globalThis.CSS };
  installDom();
  try {
    assert.equal(h('input.field', { name: 'farmer', value: 'مریم' }).getAttribute('dir'), 'auto');
    assert.equal(h('textarea', 'پیام').getAttribute('dir'), 'auto');
    for (const type of ['url', 'email']) assert.equal(h('input', { type }).getAttribute('dir'), 'ltr');
    assert.equal(h('input', { type: 'url', dir: 'rtl' }).getAttribute('dir'), 'rtl');
    assert.equal(playerMark('p1', { name: 'مریم', color: '#123456' }).getAttribute('dir'), 'auto');
    const row = h('div.hh-tabs');
    Object.assign(row, rowOf('rtl'));
    tabCue(row);
    assert.equal(row.classList.contains('more-l'), true);
    assert.equal(row.classList.contains('more-r'), false);
    row.scrollLeft = -400;
    tabCue(row);
    assert.equal(row.classList.contains('more-l'), false);
    assert.equal(row.classList.contains('more-r'), true);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('lazy styles insert before the versioned RTL sheet, never after it', () => {
  const previous = globalThis.document;
  const rtl = { getAttribute: (key) => key === 'href' ? '/css/rtl.css?v=123' : null };
  const inserted = [];
  globalThis.document = {
    createElement: () => ({}), querySelectorAll: () => [rtl],
    head: {
      insertBefore(link, before) { assert.equal(before, rtl); inserted.push(link); },
      append() { assert.fail('RTL must remain last'); },
    },
  };
  try {
    ensureStylesheet('/css/panels-w4.css');
    assert.equal(inserted.length, 1);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('all formerly LTR-only selection sites use the shared physical-geometry helpers', () => {
  const source = (file) => fs.readFileSync(new URL(`../public/js/ui/${file}`, import.meta.url), 'utf8');
  assert.match(source('index.js'), /revealInRow\(s, b\)/);
  assert.match(source('panels/league-kit.js'), /revealInRow\(nav, b\)/);
  assert.match(source('panels/season-track.js'), /centerInRow\(strip, cur\)/);
  assert.match(source('toolbar.js'), /scrollEdges\(tray, 4\)/);
  assert.match(source('hud.js'), /hudRowsOverlap\(/);
  assert.match(source('layout.js'), /layoutInsets\(/);
});
