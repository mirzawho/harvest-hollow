// Restricted-network regression: real vendored SDK, mocked native host only. No real bot or external downloads.
// CHROME=<executable> node tools/e2e-telegram-sdk.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';
import { startServer } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { installTelegramBridge } from './telegram-bridge-fixture.mjs';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-telegram-local-sdk-'));
const expected = crypto.createHash('sha256').update(fs.readFileSync('public/js/telegram-web-app.js')).digest('hex');
let browser;
let server;
let stage = 'boot';
let checks = 0;
const check = (name, value) => { stage = name; assert.ok(value, name); checks++; };
const contexts = [];
async function open({ bridge = false, failSdk = false } = {}) {
  const context = await browser.createBrowserContext();
  contexts.push(context);
  const page = await context.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (bridge) await page.evaluateOnNewDocument(installTelegramBridge);
  const external = [];
  const errors = [];
  const sdkBodies = [];
  page.on('pageerror', () => errors.push('pageerror'));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/^(data|blob):$/.test(url.protocol)) return request.continue();
    if (url.origin !== base) { external.push(url.hostname); return request.abort(); }
    if (failSdk && url.pathname === '/js/telegram-web-app.js') return request.abort();
    return request.continue();
  });
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === '/js/telegram-web-app.js') {
      sdkBodies.push(response.buffer().then((bytes) => crypto.createHash('sha256').update(bytes).digest('hex')));
    }
  });
  return { page, external, errors, sdkBodies };
}
let base;
try {
  server = await startServer(loadConfig({ HH_MODE: 'multi', HH_HOST: '127.0.0.1', PORT: '0',
    HH_DATA_DIR: dataDir, HH_HELPER: 'off', HH_TELEMETRY: 'off', HH_STARS_URL: 'off', HH_QUIET: '1' }));
  base = `http://127.0.0.1:${server.port}`;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/google/chrome/chrome',
    headless: true, args: ['--no-sandbox', '--mute-audio', '--enable-unsafe-swiftshader'] });
  const ordinary = await open();
  await ordinary.page.goto(base, { waitUntil: 'networkidle0' });
  check('ordinary landing works without SDK or Telegram requests', await ordinary.page.$eval('#ld-start', (el) => !el.disabled)
    && ordinary.sdkBodies.length === 0 && ordinary.external.length === 0 && ordinary.errors.length === 0);

  const native = await open({ bridge: true });
  // Explicit negative probe proves the interception blocks Telegram, not just that no request happened.
  await native.page.goto(`${base}/#tgWebAppPlatform=ios&tgWebAppVersion=8.0`, { waitUntil: 'networkidle0' });
  check('external Telegram SDK request is blocked', await native.page.evaluate(async () => {
    try { await fetch('https://telegram.org/js/telegram-web-app.js'); return false; } catch { return true; }
  }));
  check('blocked request was intercepted', native.external.join(',') === 'telegram.org');
  native.external.length = 0;
  for (const route of ['/', '/f/aaaaaaaaaaaa', '/privacy']) {
    stage = `local SDK initialization: ${route === '/' ? 'landing' : route.startsWith('/f/') ? 'game gate' : 'privacy'}`;
    if (route !== '/') await native.page.goto(base + route, { waitUntil: 'networkidle0' });
    await native.page.waitForFunction(() => document.documentElement.classList.contains('hh-telegram')
      && window.__telegramFixture.calls.includes('ready'), { timeout: 15000 });
    check('actual local SDK is available before ready/expand', await native.page.evaluate(() =>
      __telegramFixture.sdkReadyAtSignal && __telegramFixture.calls.join(',') === 'expand,ready'
      && typeof Telegram.WebView.receiveEvent === 'function' && Telegram.WebApp.platform === 'ios'));
    check('SDK is pinned and loaded from game origin', await native.page.evaluate(() => {
      const script = [...document.scripts].find((s) => new URL(s.src || location.href).pathname === '/js/telegram-web-app.js');
      return script && new URL(script.src).origin === location.origin && new URL(script.src).searchParams.has('v')
        && script.integrity.startsWith('sha256-');
    }));
    check('initialization makes no external download and has no page error', native.external.length === 0 && native.errors.length === 0);
  }
  check('browser received the exact official vendored SDK bytes', native.sdkBodies.length >= 1
    && (await Promise.all(native.sdkBodies)).every((hash) => hash === expected));

  const failure = await open({ bridge: true, failSdk: true });
  await failure.page.goto(`${base}/#tgWebAppPlatform=android&tgWebAppVersion=8.0`, { waitUntil: 'networkidle0' });
  check('local SDK failure never downloads an external fallback or breaks ordinary landing',
    failure.external.length === 0 && failure.errors.length === 0
    && await failure.page.$eval('#ld-start', (el) => !el.disabled));
  console.log(JSON.stringify({ ok: true, checks, evidence: 'real vendored SDK + mocked native bridge in Chrome; no real Telegram device' }));
} catch {
  console.error(JSON.stringify({ ok: false, checks, failedAt: stage }));
  process.exitCode = 1;
} finally {
  for (const context of contexts) await context.close();
  await browser?.close();
  await server?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
