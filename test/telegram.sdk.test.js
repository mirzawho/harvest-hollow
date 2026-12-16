import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';
import { StaticFiles } from '../server/static.js';
import { startServer } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { ROOT, tmpDataDir } from './helpers.js';

const SDK = '/js/telegram-web-app.js';
const CHECKSUM = 'baa788a6f686f4238db1b82ce8e76470930af7411b18b521ebb95a2c1480a267';
const bytes = fs.readFileSync(new URL('../public/js/telegram-web-app.js', import.meta.url));
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

test('vendored official SDK retains the pinned download bytes and parses as JavaScript, not an HTML error page', () => {
  assert.equal(sha256(bytes), CHECKSUM);
  assert.equal(bytes.length, 127770);
  assert.doesNotMatch(bytes.toString(), /^\s*(?:<!doctype|<html)/i);
  assert.doesNotThrow(() => new vm.Script(bytes.toString()));
  assert.match(bytes.toString(), /window\.Telegram\.WebApp = WebApp/);
  assert.ok(fs.readFileSync('docs/cat/telegram-sdk.md', 'utf8').includes(CHECKSUM));
});

test('Docker context excludes SDK bytes after allowing public assets', () => {
  const patterns = fs.readFileSync('.dockerignore', 'utf8').split('\n')
    .map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  assert.ok(patterns.indexOf('!public/') >= 0);
  assert.equal(patterns.at(-1), 'public/js/telegram-web-app.js');
});

test('SDK-free image pages work, and a locally supplied SDK retains same-origin versioning and SRI', (t) => {
  const root = tmpDataDir('telegram-sdk-mount');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'public/js'), { recursive: true });
  const pages = ['landing.html', 'index.html', 'privacy.html'];
  for (const name of pages) {
    fs.writeFileSync(path.join(root, 'public', name), '<!doctype html><html><head></head><body>Fixture</body></html>');
  }
  const absent = new StaticFiles({ root });
  for (const name of pages) {
    const html = String(absent.indexHtml(name).body);
    assert.match(html, /Fixture/);
    assert.doesNotMatch(html, /hh-telegram-sdk|telegram\.org/);
  }
  // Deployment supplies a read-only file at the normal path before server startup.
  fs.writeFileSync(path.join(root, 'public/js/telegram-web-app.js'), bytes);
  const mounted = new StaticFiles({ root });
  const integrity = `sha256-${crypto.createHash('sha256').update(bytes).digest('base64')}`;
  for (const name of pages) {
    for (const base of [null, 'https://assets.example/b/fixture']) {
      const html = String(mounted.indexHtml(name, base).body);
      assert.match(html, /<meta name="hh-telegram-sdk" content="\/js\/telegram-web-app\.js\?v=[a-f0-9]+"/);
      assert.ok(html.includes(`data-sha256="${integrity}"`));
      assert.doesNotMatch(html, /telegram\.org/);
    }
  }
});

test('landing/game/privacy publish versioned same-game-origin SDK metadata, even with an asset host', () => {
  const files = new StaticFiles({ root: ROOT });
  const integrity = `sha256-${crypto.createHash('sha256').update(bytes).digest('base64')}`;
  for (const name of ['landing.html', 'index.html', 'privacy.html']) {
    for (const base of [null, 'https://assets.example/b/fixture']) {
      const html = String(files.indexHtml(name, base).body);
      assert.match(html, /<meta name="hh-telegram-sdk" content="\/js\/telegram-web-app\.js\?v=[a-f0-9]+" data-sha256="sha256-[^"]+">/);
      assert.ok(html.includes(integrity));
      assert.doesNotMatch(html, /<script[^>]+src=["']https?:\/\/(?:www\.)?telegram\.org/);
      assert.doesNotMatch(html, /<link rel="modulepreload" href="[^"]*telegram-web-app\.js/);
      assert.doesNotMatch(html, /<script[^>]+src="[^"]*telegram-web-app\.js/); // conditional, not ordinary-browser startup
    }
  }
  assert.doesNotMatch(fs.readFileSync('public/js/telegram.js', 'utf8'), /https?:\/\/(?:www\.)?telegram\.org/);
  assert.match(fs.readFileSync('Dockerfile', 'utf8'), /COPY public \.\/public/);
});

test('the literal scanner exceptions are confined to five immutable upstream SDK defaults/errors, not game UI', () => {
  const allow = JSON.parse(fs.readFileSync('test/i18n-allowlist.json', 'utf8'));
  assert.deepEqual(allow, { 'public/js/telegram-web-app.js': [
    'Continue', 'Cancel', 'Requested device not found', 'Permission denied', 'Endpoint ',
  ] });
  // All other SDK strings are still scanned; the independent checksum above guards the entire unchanged file.
});

test('existing static server serves local SDK bytes with content versioning, integrity and immutable caching', async (t) => {
  const dataDir = tmpDataDir('telegram-sdk');
  const server = await startServer(loadConfig({ HH_MODE: 'multi', HH_HOST: '127.0.0.1', PORT: '0',
    HH_DATA_DIR: dataDir, HH_HELPER: 'off', HH_TELEMETRY: 'off', HH_STARS_URL: 'off', HH_QUIET: '1' }));
  t.after(async () => { await server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.port}`;
  const html = await (await fetch(base)).text();
  const url = /<meta name="hh-telegram-sdk" content="([^"]+)"/.exec(html)?.[1];
  assert.ok(url?.startsWith(SDK + '?v='));
  const response = await fetch(base + url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /javascript/);
  assert.match(response.headers.get('cache-control'), /immutable/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(sha256(Buffer.from(await response.arrayBuffer())), CHECKSUM);
  const plain = await fetch(base + SDK);
  assert.equal(plain.status, 200);
  assert.match(plain.headers.get('cache-control'), /no-cache/);
});
