import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { StaticFiles } from '../server/static.js';
import { ROOT } from './helpers.js';

const source = fs.readFileSync(new URL('../public/js/telegram.js', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
function browser({ hash = '', app, stored, storageThrows = false } = {}) {
  const nodes = [];
  const events = {};
  const properties = {};
  const classes = new Set();
  const storage = new Map(stored ? [['hh.telegram', '1']] : []);
  const document = {
    readyState: 'complete',
    documentElement: {
      classList: { contains: (n) => classes.has(n), add: (n) => classes.add(n) },
      style: { setProperty: (k, v) => { properties[k] = v; } },
    },
    head: { appendChild: (n) => nodes.push(n) },
    createElement: (tagName) => ({ tagName }),
    querySelector: (selector) => selector === 'meta[name="hh-telegram-sdk"]'
      ? { content: '/js/telegram-web-app.js?v=fixture', getAttribute: () => 'sha256-fixture' } : null,
    addEventListener: (n, fn) => { events[n] = fn; },
  };
  const window = {
    innerHeight: 700,
    Telegram: app ? { WebApp: app } : undefined,
    visualViewport: { height: 700, addEventListener: (n, fn) => { events[`visual:${n}`] = fn; } },
    addEventListener: (n, fn) => { events[n] = fn; },
    dispatchEvent: (ev) => { events[`dispatched:${ev.type}`] = true; },
  };
  const context = vm.createContext({ window, document, location: { hash }, Event,
    assetUrl: (href) => href, assetIntegrity: () => '',
    sessionStorage: {
      getItem: (k) => { if (storageThrows) throw new Error('blocked'); return storage.get(k); },
      setItem: (k, v) => { if (storageThrows) throw new Error('blocked'); storage.set(k, v); },
    },
  });
  const run = () => vm.runInContext(source, context);
  run();
  return { nodes, events, properties, classes, window, document, run, storage };
}

test('ordinary browsers do not request Telegram SDK/CSS, change layout or require Telegram APIs', () => {
  const b = browser();
  assert.deepEqual(b.nodes, []);
  assert.equal(b.classes.size, 0);
  assert.deepEqual(b.properties, {});
});

test('launch marker conditionally requests only the pinned local asynchronous SDK without referrer', () => {
  const b = browser({ hash: '#tgWebAppPlatform=ios&tgWebAppVersion=8.0' });
  const sdk = b.nodes[0];
  assert.equal(sdk.src, '/js/telegram-web-app.js?v=fixture');
  assert.equal(sdk.integrity, 'sha256-fixture');
  assert.equal(sdk.crossOrigin, 'anonymous');
  assert.equal(sdk.async, true);
  assert.equal(sdk.referrerPolicy, 'no-referrer');
  assert.doesNotThrow(() => sdk.onerror());
  assert.doesNotThrow(() => sdk.onload());
  assert.equal(b.classes.size, 0); // unavailable bridge leaves the game unmodified
});

test('SDK activates safe areas/stable viewport and ready/expand; never reads Telegram user data', () => {
  const called = [];
  const events = {};
  const app = { platform: 'ios', viewportStableHeight: 640, safeAreaInset: { top: 30, bottom: 20 },
    contentSafeAreaInset: { top: 50 }, ready: () => called.push('ready'), expand: () => called.push('expand'),
    onEvent: (name, fn) => { events[name] = fn; },
    get initData() { throw new Error('must not read identity'); },
    get initDataUnsafe() { throw new Error('must not read identity'); },
  };
  const b = browser({ app });
  assert.deepEqual(called, ['expand', 'ready']);
  assert.equal(b.nodes[0].href, '/css/telegram.css');
  assert.equal(b.properties['--hh-tg-top'], '50px');
  assert.equal(b.properties['--hh-tg-height'], '640px');
  assert.equal(b.storage.get('hh.telegram'), '1');
  app.viewportStableHeight = 500;
  events.viewportChanged({ isStateStable: false });
  assert.equal(b.properties['--hh-tg-height'], '640px');
  events.viewportChanged({ isStateStable: true });
  assert.equal(b.properties['--hh-tg-height'], '500px');
  b.window.visualViewport.height = 320;
  b.events['visual:resize']();
  assert.equal(b.properties['--hh-tg-height'], '320px');
  app.safeAreaInset.top = 60;
  events.safeAreaChanged();
  assert.equal(b.properties['--hh-tg-top'], '60px');
  events.activated();
  assert.ok(b.events['dispatched:online']);
  b.run();
  assert.deepEqual(called, ['expand', 'ready']);
});

test('old/partial APIs and blocked storage degrade gracefully; invalid inset numbers are ignored', () => {
  const b = browser({ storageThrows: true, app: { platform: 'android', safeAreaInset: { top: Infinity, bottom: -10 },
    ready() { throw new Error('unsupported'); }, onEvent() { throw new Error('unsupported'); } } });
  assert.ok(b.classes.has('hh-telegram'));
  assert.equal(b.properties['--hh-tg-top'], '0px');
  assert.equal(b.properties['--hh-tg-bottom'], '0px');
  assert.equal(b.properties['--hh-tg-height'], '700px');
  assert.doesNotThrow(() => browser({ stored: true, app: { platform: 'unknown' } }));
});

test('session navigation reloads SDK without a launch hash, and ready waits for the DOM', () => {
  const b = browser({ stored: true });
  assert.equal(b.nodes.length, 1);
  let ready = false;
  b.window.Telegram = { WebApp: { platform: 'tdesktop', ready: () => { ready = true; } } };
  b.document.readyState = 'loading';
  b.nodes[0].onload();
  assert.equal(ready, false);
  b.events.DOMContentLoaded();
  assert.equal(ready, true);
});

test('initialization waits for local SDK execution; no external fallback on load failure', () => {
  const b = browser({ hash: '#tgWebAppPlatform=ios' });
  const calls = [];
  assert.equal(b.classes.size, 0);
  b.nodes[0].onerror();
  assert.equal(b.nodes.length, 1);
  b.window.Telegram = { WebApp: { platform: 'ios', expand: () => calls.push('expand'), ready: () => calls.push('ready') } };
  b.nodes[0].onload();
  assert.deepEqual(calls, ['expand', 'ready']);
  assert.equal(b.nodes.length, 2); // SDK + scoped stylesheet, never another SDK origin
});

test('all existing entry pages version the deferred shell script; hosted assets retain integrity', () => {
  const files = new StaticFiles({ root: ROOT });
  for (const name of ['index.html', 'landing.html', 'privacy.html']) {
    const html = String(files.indexHtml(name).body);
    assert.match(html, /<script type="module" src="\/js\/telegram\.js\?v=[a-f0-9]+"><\/script>/);
    assert.ok(!html.includes('https://telegram.org/js/telegram-web-app.js'));
    const hosted = String(files.indexHtml(name, 'https://assets.example/b/fixture').body);
    assert.match(hosted, /<script type="module" src="https:\/\/assets\.example\/b\/fixture\/public\/js\/telegram\.js" integrity="sha256-/);
  }
});
