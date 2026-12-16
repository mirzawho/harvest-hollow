// Local Chrome emulation + mocked official Telegram SDK, NOT real Telegram/iOS/Android testing.
// No bot credentials or Telegram/GitHub network access. Fixture saves and images live outside the source tree.
// CHROME=<executable> node tools/e2e-telegram.mjs --screens <temporary-output-directory>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { startServer } from '../server/app.js';
import { loadConfig } from '../server/config.js';

const screensAt = process.argv.indexOf('--screens');
const screens = screensAt >= 0 ? path.resolve(process.argv[screensAt + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'hh-telegram-shots-'));
fs.mkdirSync(screens, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-telegram-browser-'));
const SDK = 'https://telegram.org/js/telegram-web-app.js';
const results = [];
let stage = 'boot';
let server;
let browser;
function check(name, condition) {
  stage = name;
  assert.ok(condition, name);
  results.push(name);
}
const wait = (page, fn, arg) => page.waitForFunction(fn, { timeout: 60000 }, arg);
async function fixturePage(viewport, { telegram = true, sdkUnavailable = false, language } = {}) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (language) await page.evaluateOnNewDocument((lang) => localStorage.setItem('hh.lang', lang), language);
  const external = [];
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push('pageerror');
    // Fixture-only diagnostics: suppress URLs/paths and never retain stacks.
    console.error(JSON.stringify({ browserError: String(err.message).replace(/(?:https?:\/\/|\/)[^\s"'<>]+/g, '<redacted>') }));
  });
  page.on('dialog', (d) => d.dismiss());
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (url === SDK) {
      external.push('sdk');
      if (sdkUnavailable) return request.abort();
      return request.respond({ contentType: 'text/javascript', body: `
        const handlers = {};
        const calls = [];
        const app = { platform: 'ios', viewportStableHeight: innerHeight,
          safeAreaInset: { top: 24, bottom: 20, left: 0, right: 0 },
          contentSafeAreaInset: { top: 40 },
          ready() { calls.push('ready'); }, expand() { calls.push('expand'); },
          onEvent(name, fn) { handlers[name] = fn; },
          get initData() { throw new Error('identity must not be read'); },
          get initDataUnsafe() { throw new Error('identity must not be read'); } };
        window.Telegram = { WebApp: app };
        window.__telegramFixture = { app, calls, emit(name, event) { handlers[name]?.(event); } };
      ` });
    }
    if (url.startsWith(base + '/') || /^(data|blob):/.test(url)) return request.continue();
    external.push('unexpected');
    return request.abort();
  });
  await page.goto(base + (telegram ? '/#tgWebAppPlatform=ios&tgWebAppVersion=8.0' : '/'), { waitUntil: 'networkidle0' });
  await wait(page, () => document.querySelector('#ld-lang button'));
  if (telegram && !sdkUnavailable) await wait(page, () => document.documentElement.classList.contains('hh-telegram'));
  return { context, page, external, errors };
}
async function claim(page, name) {
  await page.waitForSelector('#slot-picker:not([hidden]) .slot input.field', { visible: true, timeout: 60000 });
  await page.type('#slot-picker .slot input.field', name);
  await page.click('#slot-picker .slot .btn');
  await wait(page, () => window.__hh?.pid && window.__hh?.controller && window.__hh?.playableAt != null);
}
let base;
try {
  server = await startServer(loadConfig({ HH_MODE: 'multi', PORT: '0', HH_HOST: '127.0.0.1', HH_DATA_DIR: dataDir,
    HH_DEV: '1', HH_HELPER: 'off', HH_TELEMETRY: 'off', HH_STARS_URL: 'off', HH_QUIET: '1' }));
  base = `http://127.0.0.1:${server.port}`;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/google/chrome/chrome',
    headless: true, args: ['--no-sandbox', '--mute-audio', '--enable-unsafe-swiftshader'] });
  const phone = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
  stage = 'ordinary browser';
  const ordinary = await fixturePage(phone, { telegram: false });
  check('ordinary browser has no Telegram requests or layout class', ordinary.external.length === 0
    && !await ordinary.page.evaluate(() => document.documentElement.classList.contains('hh-telegram')));
  await ordinary.page.screenshot({ path: path.join(screens, 'before-browser-portrait.png') });
  await ordinary.context.close();

  stage = 'unavailable SDK';
  const unavailable = await fixturePage(phone, { sdkUnavailable: true });
  check('blocked SDK preserves playable landing', await unavailable.page.$eval('#ld-start', (el) => !el.disabled));
  check('blocked SDK has no page error', unavailable.errors.length === 0);
  await unavailable.context.close();

  stage = 'mock bridge landing';
  const owner = await fixturePage(phone);
  const p = owner.page;
  check('Persian default and RTL preserved', await p.evaluate(() =>
    document.documentElement.lang === 'fa' && document.documentElement.dir === 'rtl'));
  check('ready and expand called once', await p.evaluate(() => __telegramFixture.calls.join(',') === 'expand,ready'));
  check('Telegram safe area applied', await p.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--hh-tg-top') === '40px'));
  await p.screenshot({ path: path.join(screens, 'telegram-portrait.png') });
  await p.tap('#ld-back-open');
  await p.waitForSelector('#ld-sheet-back[open]', { visible: true });
  check('existing landing sheet opens by touch', true);
  await p.click('#ld-sheet-back .ld-sheet-x');
  stage = 'existing create farm onboarding';
  await p.tap('#ld-start');
  await wait(p, () => /^\/f\/[a-z2-7]{12}$/.test(location.pathname));
  await claim(p, 'Fixture One');
  check('landing to farm navigation reloads bridge without launch parameters', await p.evaluate(() =>
    location.hash === '' && document.documentElement.classList.contains('hh-telegram') && __telegramFixture.calls.length === 2));
  const farmPath = new URL(p.url()).pathname;
  await p.screenshot({ path: path.join(screens, 'telegram-game-portrait.png') });
  await p.tap('#m-menu-btn');
  await wait(p, () => window.__hh.ui.panels.isOpen('menu'));
  check('existing farm menu opens by touch', true);
  await p.evaluate(() => window.__hh.ui.panels.closeAll());

  stage = 'keyboard-like viewport shrink';
  await p.evaluate(() => {
    __telegramFixture.app.viewportStableHeight = 430;
    __telegramFixture.emit('viewportChanged', { isStateStable: true });
  });
  const bounds = await p.evaluate(() => ({
    world: document.querySelector('#world').getBoundingClientRect().height,
    hud: document.querySelector('#hud').getBoundingClientRect().height,
    scale: getComputedStyle(document.documentElement).getPropertyValue('--ui-scale'),
    viewport: document.documentElement.style.getPropertyValue('--hh-tg-height'),
    telegramHeight: __telegramFixture.app.viewportStableHeight,
    active: document.documentElement.classList.contains('hh-telegram'),
    styles: [...document.styleSheets].filter((s) => s.href?.includes('telegram.css')).length,
  }));
  if (bounds.world > 431 || bounds.hud > 431) console.error(JSON.stringify({ viewportBounds: bounds }));
  check('stable Telegram viewport resizes canvas and HUD together', bounds.world <= 431 && bounds.hud <= 431);
  await p.evaluate(() => {
    __telegramFixture.app.viewportStableHeight = innerHeight;
    __telegramFixture.emit('viewportChanged', { isStateStable: true });
  });
  stage = 'landscape';
  await p.setViewport({ ...phone, width: 844, height: 390, isLandscape: true });
  await p.evaluate(() => {
    __telegramFixture.app.viewportStableHeight = innerHeight;
    __telegramFixture.emit('viewportChanged', { isStateStable: true });
  });
  await p.screenshot({ path: path.join(screens, 'telegram-game-landscape.png') });
  check('landscape has no sideways overflow', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.setViewport(phone);
  await p.evaluate(() => { __telegramFixture.app.viewportStableHeight = innerHeight; __telegramFixture.emit('activated'); });

  stage = 'farm invitation';
  // Generate an invite through the same existing endpoint. Fixture keys remain only in this browser/test process.
  const invite = await p.evaluate(async () => {
    const id = location.pathname.split('/')[2];
    const key = JSON.parse(localStorage.getItem(`hh.f.${id}.tokens`))?.[__hh.pid];
    const res = await fetch(`/api/f/${id}/invite`, { method: 'POST', headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) return null;
    return (await res.json()).token;
  });
  check('existing farm invitation endpoint works', Boolean(invite));
  const partner = await fixturePage({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await partner.page.goto(`${base}${farmPath}?join=${encodeURIComponent(invite)}`, { waitUntil: 'domcontentloaded' });
  await claim(partner.page, 'Fixture Two');
  check('invited player joins existing farm in Mini App shell', await partner.page.evaluate(() =>
    window.__hh.pid === 'p2' && !location.search.includes('join=')));
  stage = 'multiplayer replication';
  const planted = await p.evaluate(() => {
    const id = Object.entries(__hh.state.farm.objects).find(([, e]) => e.def === 'plot' && !e.crop)?.[0];
    if (!id) return null;
    const result = __hh.act('plant', { id, crop: 'wheat' });
    return result.ok ? id : null;
  });
  check('existing predicted plant action accepted', Boolean(planted));
  await wait(partner.page, (id) => Boolean(window.__hh.state.farm.objects[id]?.crop), planted);
  check('partner receives authoritative gameplay update', true);

  stage = 'reconnect and reopen';
  await p.evaluate(() => { __hh.net.drop(); __telegramFixture.emit('activated'); });
  await wait(p, () => window.__hh.health().online && window.__hh.pending === 0);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await wait(p, () => window.__hh?.pid === 'p1' && window.__hh?.playableAt != null);
  check('reload reuses farmer identity and existing farm', new URL(p.url()).pathname === farmPath);
  check('no unexpected external requests or page errors in mocked co-op', [...owner.external, ...partner.external].every((s) => s === 'sdk')
    && owner.errors.length === 0 && partner.errors.length === 0);
  await owner.context.close();
  await partner.context.close();

  for (const [name, viewport, language] of [
    ['small', { width: 360, height: 640, isMobile: true, hasTouch: true }, 'bg'],
    ['desktop', { width: 1366, height: 900 }, 'en'],
  ]) {
    stage = `${name} saved-language landing`;
    const b = await fixturePage(viewport, { language });
    check(`${name} saved language preserved`, await b.page.evaluate((lang) =>
      document.documentElement.lang === lang && document.documentElement.dir === 'ltr', language));
    check(`${name} has no horizontal clipping`, await b.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await b.page.screenshot({ path: path.join(screens, `telegram-${name}.png`) });
    check(`${name} has no page errors`, b.errors.length === 0);
    await b.context.close();
  }
  console.log(JSON.stringify({ ok: true, checks: results.length, passed: results, evidence: 'mock bridge + Chrome emulation; no real Telegram device' }));
} catch {
  console.error(JSON.stringify({ ok: false, passed: results.length, failedAt: stage,
    evidence: 'mock bridge + Chrome emulation; raw diagnostics deliberately not published' }));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
