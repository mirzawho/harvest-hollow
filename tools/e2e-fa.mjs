// Persian localization/RTL browser gate. Uses isolated temporary saves and two browser contexts, like e2e-coop.
// CHROME=<browser> node tools/e2e-fa.mjs [--port 4491] [--out <screenshots directory>]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const port = Number(option('--port', 4491));
if ([3000, 3300].includes(port)) throw new Error('Use a dedicated test port.');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-fa-'));
const out = path.resolve(option('--out', path.join(temp, 'screenshots')));
fs.mkdirSync(out, { recursive: true });
const origin = `http://127.0.0.1:${port}`;
const errors = [];
const checks = [];
const files = [];
const socketMessages = [];
const warnings = [];
let server;
let browser;
let serverLog = '';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (name) => checks.push(name);
async function start(mode) {
  let log = '';
  serverLog = '';
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT, env: { ...process.env, PORT: String(port), HH_MODE: mode, HH_DEV: '1',
      HH_DATA_DIR: path.join(temp, mode), HH_TZ: 'UTC', HH_HELPER: 'off' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => { log += d; serverLog += d; });
  server.stderr.on('data', (d) => { log += d; serverLog += d; });
  for (let i = 0; i < 150 && !log.includes('running at') && server.exitCode === null; i++) await delay(100);
  assert.ok(log.includes('running at'), log);
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill('SIGTERM');
  await exited;
  server = null;
}
async function pageFor(saved = null, viewport = { width: 1366, height: 768 }) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const requests = [];
  page.setDefaultTimeout(90_000);
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((lang) => {
    if (lang) localStorage.setItem('hh.lang', lang);
    localStorage.setItem('hh.motion', 'still');
  }, saved);
  page.on('request', (r) => requests.push(r.url()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('console', (m) => { if (m.type() === 'warn') warnings.push(m.text()); });
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  cdp.on('Network.webSocketFrameReceived', ({ response }) => {
    try {
      const m = JSON.parse(response.payloadData);
      for (const x of m.t === 'b' ? m.list : [m]) if (['welcome', 'deny', 'slots'].includes(x.t)) socketMessages.push({ t: x.t, pid: x.pid, code: x.code, token: Boolean(x.token) });
    } catch { /* binary frames aren't diagnostics */ }
  });
  cdp.on('Network.webSocketFrameSent', ({ response }) => {
    try {
      const m = JSON.parse(response.payloadData);
      if (m.t === 'hello') socketMessages.push({ sent: 'hello', cid: m.cid, claim: m.claim?.slot, token: Boolean(m.token) });
    } catch { /* not a hello */ }
  });
  return { page, requests, context };
}
async function playable(page) {
  await page.waitForFunction(() => window.__hh?.controller && window.__hh?.state && window.__hh?.pid && document.getElementById('boot')?.hidden);
  await page.evaluate(() => window.__hh.ui.panels.closeAll());
}
const switchTo = (page, lang) => page.evaluate(async (l) => (await import('/js/i18n/index.js')).setLang(l), lang);
async function docLanguage(page, lang, dir) {
  assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir]), [lang, dir]);
}
async function shot(page, label) {
  await page.evaluate(async () => { await document.fonts.ready; });
  const file = path.join(out, `${label}.png`);
  await page.screenshot({ path: file });
  files.push(file);
}

try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/google/chrome/chrome'),
    headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'],
  });
  await start('single');
  const a = await pageFor(); // No saved language: intentionally tests the default, not an injected preference.
  await a.page.goto(`${origin}/?slot=p1&name=${encodeURIComponent('سارا')}&quality=low`, { waitUntil: 'domcontentloaded' });
  await playable(a.page);
  await docLanguage(a.page, 'fa', 'rtl');
  assert.ok(a.requests.some((u) => /\/i18n\/fa\//.test(u)));
  assert.ok(!a.requests.some((u) => /\/i18n\/bg\//.test(u)), 'Bulgarian must stay lazy');
  assert.match(await a.page.$eval('#hud-xp-text', (el) => el.textContent), /[\u06f0-\u06f9]/);
  assert.match(await a.page.$eval('#hud-level', (el) => el.textContent), /[\u06f0-\u06f9]/);
  assert.ok(await a.page.evaluate(() => document.fonts.check('16px Vazirmatn', 'مزرعه')));
  const badge = await a.page.evaluate(async () => {
    const THREE = await import('three');
    const { createBadges } = await import('/js/render/badges.js');
    const original = HTMLCanvasElement.prototype.getContext;
    const drawn = [];
    HTMLCanvasElement.prototype.getContext = function (...args) {
      const g = original.apply(this, args);
      if (args[0] === '2d' && g) {
        const fill = g.fillText;
        g.fillText = function (text, ...rest) {
          drawn.push({ text, direction: this.direction, font: this.font });
          return fill.call(this, text, ...rest);
        };
      }
      return g;
    };
    try {
      const badges = createBadges(new THREE.Group());
      badges.set('fa-text-test', { icon: 'wheat', count: 12, pos: new THREE.Vector3() });
      return drawn.find((x) => x.text === '۱۲');
    } finally { HTMLCanvasElement.prototype.getContext = original; }
  });
  assert.equal(badge?.direction, 'rtl');
  assert.match(badge.font, /Vazirmatn/);
  await shot(a.page, 'desktop-fa');
  check('unsaved device defaults to fa/rtl, Persian digits and self-hosted font; Bulgarian stays lazy');

  const b = await pageFor('en');
  await b.page.goto(`${origin}/?slot=p2&name=Rowan&quality=low`, { waitUntil: 'domcontentloaded' });
  await playable(b.page);
  await docLanguage(b.page, 'en', 'ltr');
  assert.ok(!b.requests.some((u) => /\/i18n\/(?:bg|fa)\//.test(u)), 'English must not load other catalogs');
  await b.page.waitForFunction(() => [...document.querySelectorAll('.nameplate')].some((n) => n.textContent.includes('سارا')));
  assert.equal(await b.page.evaluate(() => [...document.querySelectorAll('.nameplate span[dir="auto"]')].some((n) => n.textContent === 'سارا')), true);
  check('different-language farmers share one farm; Persian nameplate is isolated in English UI');

  const plot = await a.page.evaluate(() => Object.entries(window.__hh.state.farm.objects).find(([, o]) => o.def === 'plot' && !o.crop)[0]);
  assert.equal(await a.page.evaluate((id) => window.__hh.act('plant', { id, crop: 'wheat' }).ok, plot), true);
  await b.page.waitForFunction((id) => window.__hh.state.farm.objects[id]?.crop?.def === 'wheat', {}, plot);
  await a.page.evaluate(() => window.__hh.dev.warp(120_000));
  await b.page.waitForFunction((id) => window.__hh.serverNow() >= window.__hh.state.farm.objects[id].crop.readyAt, {}, plot);
  assert.equal(await b.page.evaluate((id) => window.__hh.act('harvest', { id }).ok, plot), true);
  await a.page.waitForFunction((id) => !window.__hh.state.farm.objects[id]?.crop && !window.__hh.pending, {}, plot);
  await b.page.waitForFunction(() => !window.__hh.pending);
  const inventories = await Promise.all([a.page, b.page].map((p) => p.evaluate(() => window.__hh.state.farm.inventory)));
  assert.deepEqual(inventories[0], inventories[1]);
  check('Persian farmer plants, English partner harvests; shared inventory converges');

  const before = await a.page.evaluate(() => JSON.stringify(Object.entries(window.__hh.state.farm.objects).map(([id, o]) => [id, o.x, o.z, o.rot])));
  for (const l of ['en', 'bg', 'fa']) {
    await switchTo(a.page, l);
    await docLanguage(a.page, l, l === 'fa' ? 'rtl' : 'ltr');
    assert.equal(await a.page.evaluate(() => localStorage.getItem('hh.lang')), l);
  }
  assert.equal(await a.page.evaluate(() => JSON.stringify(Object.entries(window.__hh.state.farm.objects).map(([id, o]) => [id, o.x, o.z, o.rot]))), before);
  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await playable(a.page);
  await docLanguage(a.page, 'fa', 'rtl');
  check('fa → en → bg → fa live switching and reload persistence; world coordinates stay unchanged');

  for (const [label, width, height] of [['desktop', 1366, 768], ['phone', 390, 844], ['small', 360, 640], ['landscape', 844, 390], ['tablet', 1024, 768]]) {
    await a.page.setViewport({ width, height, isMobile: width < 900, hasTouch: width < 900 });
    await playable(a.page);
    for (const panel of ['settings', 'market', 'barn', 'journal']) {
      const opened = await a.page.evaluate((name) => window.__hh.ui.panels.open(name), panel);
      assert.equal(opened, true, `${label}: ${panel}`);
      await a.page.waitForSelector('.hh-panel:not([hidden])');
      await delay(450); // Let the sheet's entrance animation finish before its viewport measurement.
      const rect = await a.page.$eval('.hh-panel:not([hidden])', (el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, vw: innerWidth, vh: innerHeight };
      });
      assert.ok(rect.left >= -2 && rect.right <= rect.vw + 2 && rect.top >= -2 && rect.bottom <= rect.vh + 2, `${label}/${panel}: ${JSON.stringify(rect)}`);
      if (panel === 'settings') {
        const s = await a.page.$eval('.set-lang', (el) => el.textContent);
        assert.ok(['فارسی', 'English', 'Български'].every((name) => s.includes(name)));
      }
      await shot(a.page, `${label}-${panel}-fa`);
      await a.page.evaluate(() => window.__hh.ui.panels.closeAll());
    }
  }
  assert.deepEqual(await a.page.evaluate(async () => (await import('/js/i18n/core.js')).missingKeys()), []);
  check('desktop, tablet, portrait and landscape sheets fit viewport; no missing keys on representative screens');
  await a.context.close();
  await b.context.close();
  await stop();

  await start('multi');
  const c = await pageFor();
  await c.page.setRequestInterception(true);
  c.page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/stars') {
      request.respond({ status: 200, contentType: 'application/json', body: '{"stars":1234}' });
    } else request.continue();
  });
  await c.page.goto(origin, { waitUntil: 'networkidle0' });
  await docLanguage(c.page, 'fa', 'rtl');
  assert.match(await c.page.$eval('body', (el) => el.textContent), /مزرعه/);
  await c.page.waitForFunction(() => /[۰-۹]/.test(document.getElementById('ld-star-n')?.textContent));
  for (const language of ['en', 'bg', 'fa']) {
    await c.page.evaluate(async (l) => (await import('/js/i18n/front.js')).setLang(l), language);
    const [actual, expected] = await c.page.evaluate(async () => [
      document.getElementById('ld-star-n').textContent,
      (await import('/js/i18n/front.js')).fmtShort(1234),
    ]);
    assert.equal(actual, expected);
  }
  await shot(c.page, 'landing-fa');
  await c.page.goto(`${origin}/privacy`, { waitUntil: 'networkidle0' });
  await docLanguage(c.page, 'fa', 'rtl');
  assert.equal(await c.page.$eval('article[data-lang="fa"]', (el) => el.hidden), false);
  await shot(c.page, 'privacy-fa');
  const manifestResponse = await fetch(`${origin}/f/abcdefghjkmn/manifest.webmanifest?lang=fa`);
  assert.equal(manifestResponse.status, 200);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.lang, 'fa');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(manifest.start_url, '/f/abcdefghjkmn');
  await c.context.close();
  check('hosted landing/privacy default to Persian; per-farm PWA manifest is rtl and has no secret');
  assert.deepEqual(warnings.filter((message) => !/GPU stall due to ReadPixels/.test(message)), [],
    'no unexpected browser warnings');
  assert.deepEqual(errors, []);
} catch (err) {
  errors.push(err.stack || String(err));
  for (const [i, page] of (await browser?.pages() ?? []).entries()) {
    try {
      errors.push(JSON.stringify(await page.evaluate(() => ({
        url: location.href, boot: document.getElementById('boot-text')?.textContent,
        pid: window.__hh?.pid, controller: Boolean(window.__hh?.controller),
        state: Boolean(window.__hh?.state), text: document.body.textContent.slice(-1600),
        storedKeys: Object.keys(localStorage), visibility: document.visibilityState,
      }))));
      await shot(page, `failure-${i}`);
    } catch { /* a page may already have closed */ }
  }
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stop();
}
console.log(JSON.stringify({ ok: errors.length === 0, checks, errors, warnings, socketMessages, files, out, ...(errors.length ? { serverLog } : {}) }));
