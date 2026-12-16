import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { loadConfig, ConfigError } from '../server/config.js';
import { telegramConfig } from '../server/telegram/config.js';
import { telegramClient, TelegramError } from '../server/telegram/client.js';
import { startTelegram, playMessage } from '../server/telegram/index.js';
import { tmpDataDir } from './helpers.js';

const TOKEN = '123456:fixture_token_not_a_real_bot_12345';
const ENV = { HH_MODE: 'multi', TELEGRAM_BOT_ENDPOINT: 'https://bot-api.example/proxy/v1///',
  TELEGRAM_BOT_MINI_APP_URL: 'https://farm.example', TELEGRAM_BOT_TOKEN: TOKEN };
const CFG = telegramConfig(ENV);
const update = (text = '/start', id = 7, type = 'private') =>
  ({ update_id: id, message: { chat: { type, id: 42 }, from: { is_bot: false }, text } });
const response = (result) => ({ ok: true, status: 200, json: async () => ({ ok: true, result }) });
const apiError = (code, retryAfter = 0) => ({ ok: false, status: code, json: async () =>
  ({ ok: false, error_code: code, description: `untrusted ${TOKEN}`, parameters: { retry_after: retryAfter } }) });
const deferred = () => Promise.withResolvers();
const abortable = (signal) => new Promise((resolve, reject) => {
  if (signal.aborted) reject(new Error(TOKEN));
  else signal.addEventListener('abort', () => reject(new Error(TOKEN)), { once: true });
});
function harness(handler, options = {}) {
  const calls = [];
  const logs = [];
  const polling = deferred();
  const bot = startTelegram(CFG, {
    log: Object.fromEntries(['info', 'warn', 'error'].map((k) => [k, (...a) => logs.push(a)])),
    sleep: async () => {},
    fetchImpl: async (url, opts) => {
      assert.ok(url.startsWith('https://bot-api.example/proxy/v1/bot'), 'every method uses the custom base path');
      assert.ok(!url.includes('api.telegram.org'), 'no direct official API request');
      const method = url.split('/').at(-1);
      const body = JSON.parse(opts.body);
      calls.push({ method, body });
      if (method === 'getMe') return response({ username: 'FixtureBot' });
      if (method === 'getWebhookInfo') return response({ url: '' });
      const result = await handler(method, body, calls);
      if (result) return result;
      polling.resolve();
      return abortable(opts.signal);
    },
    ...options,
  });
  return { bot, calls, logs, polling: polling.promise };
}

test('Telegram disabled: all absent/empty; normal single and multi configs survive', () => {
  assert.equal(loadConfig({}).telegram, null);
  assert.equal(loadConfig({ HH_MODE: 'multi' }).telegram, null);
  assert.equal(telegramConfig({ TELEGRAM_BOT_ENDPOINT: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_BOT_MINI_APP_URL: '' }), null);
  assert.equal(startTelegram(null), null);
});

test('valid config separates API base path from game origin and hides token from incidental inspection', () => {
  const cfg = loadConfig({ ...ENV, TELEGRAM_BOT_MINI_APP_URL: 'https://other.example:8443/' }).telegram;
  assert.equal(cfg.endpoint, 'https://bot-api.example/proxy/v1');
  assert.equal(cfg.miniAppUrl, 'https://other.example:8443');
  assert.equal(cfg.token, TOKEN);
  assert.ok(!JSON.stringify(cfg).includes(TOKEN));
  assert.ok(!inspect(cfg).includes(TOKEN));
});

for (const [name, env] of [
  ['missing token', { ...ENV, TELEGRAM_BOT_TOKEN: '' }],
  ['missing endpoint', { ...ENV, TELEGRAM_BOT_ENDPOINT: '' }],
  ['missing game URL', { ...ENV, TELEGRAM_BOT_MINI_APP_URL: '' }],
  ['token only', { HH_MODE: 'multi', TELEGRAM_BOT_TOKEN: TOKEN }],
  ['API endpoint only', { HH_MODE: 'multi', TELEGRAM_BOT_ENDPOINT: ENV.TELEGRAM_BOT_ENDPOINT }],
  ['game URL only', { HH_MODE: 'multi', TELEGRAM_BOT_MINI_APP_URL: ENV.TELEGRAM_BOT_MINI_APP_URL }],
  ['private single mode', { ...ENV, HH_MODE: 'single' }],
  ['invalid token', { ...ENV, TELEGRAM_BOT_TOKEN: 'bad-token' }],
  ...['not a URL', 'http://farm.example', 'ftp://farm.example', '//farm.example', 'https:////farm.example',
    'https://farm.example\\@other.example', `https://${TOKEN}@farm.example`, 'https://farm.example/f/private',
    'https://farm.example?join=private', 'https://farm.example/#k=private', 'https://farm.example/?',
    'https://farm.example/#', 'https://farm.example/\n', 'https://farm.example:99999', 'https://@farm.example']
    .map((miniAppUrl, i) => [`invalid game URL ${i}`, { ...ENV, TELEGRAM_BOT_MINI_APP_URL: miniAppUrl }]),
  ...['http://bot-api.example', 'https:////bot-api.example', `https://${TOKEN}@bot-api.example/api`,
    'https://@bot-api.example/api', 'https://bot-api.example/api?secret=private', 'https://bot-api.example/api#private',
    'https://bot-api.example\\evil/api', 'https://bot-api.example/api\n', 'https://bot-api.example/%ZZ']
    .map((endpoint, i) => [`invalid API endpoint ${i}`, { ...ENV, TELEGRAM_BOT_ENDPOINT: endpoint }]),
]) {
  test(`Telegram config refuses ${name} without disclosing values`, () => {
    assert.throws(() => loadConfig(env), (err) => {
      assert.ok(err instanceof ConfigError);
      assert.ok(!inspect(err).includes(TOKEN));
      assert.ok(!err.message.includes('farm.example'));
      return true;
    });
  });
}

for (const command of ['/start', '/play', '/start optional_parameter', '/start@FixtureBot ignored', '/play@fixturebot']) {
  test(`private command ${command} produces native Persian web_app payload`, () => {
    const payload = playMessage(update(command), CFG.miniAppUrl, 'FixtureBot');
    assert.equal(payload.chat_id, 42);
    assert.match(payload.text, /به مزرعه خوش آمدید/);
    assert.deepEqual(payload.reply_markup.inline_keyboard, [[{ text: '🎮 شروع بازی', web_app: { url: CFG.miniAppUrl } }]]);
    assert.ok(!JSON.stringify(payload).includes(CFG.endpoint));
    assert.ok(!JSON.stringify(payload).includes('optional_parameter'));
  });
}

test('commands ignore groups, channels, other bots, business/edited updates and arbitrary text', () => {
  for (const u of [update('/start', 1, 'group'), update('/play', 2, 'supergroup'), update('/start', 3, 'channel'),
    update('/start@OtherBot'), update('/starting'), update('hello /start'), update('/help'), {}, null,
    { edited_message: update().message }, { business_message: update().message },
    { message: { ...update().message, from: { is_bot: true } } }]) {
    assert.equal(playMessage(u, CFG.miniAppUrl, 'FixtureBot'), null);
  }
  const payload = playMessage(update('/start https://evil.example/#k=ignored'), CFG.miniAppUrl, 'FixtureBot');
  assert.equal(payload.reply_markup.inline_keyboard[0][0].web_app.url, CFG.miniAppUrl);
});

test('client uses native POST to configured API with cancellable timeouts and refuses unknown methods', async () => {
  let seen;
  const client = telegramClient(CFG, { fetchImpl: async (url, opts) => { seen = { url, opts }; return response(true); } });
  assert.equal(await client('sendMessage', { chat_id: 42 }), true);
  assert.equal(seen.url, `https://bot-api.example/proxy/v1/bot${TOKEN}/sendMessage`);
  assert.equal(seen.opts.redirect, 'error');
  assert.equal(seen.opts.method, 'POST');
  assert.equal(seen.opts.headers['Content-Type'], 'application/json');
  assert.ok(seen.opts.signal instanceof AbortSignal);
  await assert.rejects(client('deleteWebhook'), TelegramError);
});

test('client redacts HTTP/API errors, malformed JSON, network errors and nested causes', async () => {
  for (const fetchImpl of [
    async () => apiError(429, 90),
    async () => { throw new Error(`${CFG.endpoint}/bot${TOKEN}`, { cause: new Error(TOKEN) }); },
    async () => ({ ok: true, json: async () => { throw new Error(TOKEN); } }),
    async () => ({ ok: true, json: async () => null }),
  ]) {
    await assert.rejects(telegramClient(CFG, { fetchImpl })('getMe'), (err) => {
      assert.ok(err instanceof TelegramError);
      assert.ok(!inspect(err).includes(TOKEN));
      assert.ok(!err.cause);
      if (err.code === 429) assert.equal(err.retryAfter, 90_000);
      return true;
    });
  }
});

test('API endpoint trailing slashes normalize without losing a configured base path', () => {
  for (const [raw, expected] of [
    ['https://bot-api.example', 'https://bot-api.example'],
    ['https://bot-api.example///', 'https://bot-api.example'],
    ['https://bot-api.example:8443/a/b///', 'https://bot-api.example:8443/a/b'],
    ['https://bot-api.example/prefix%20one/', 'https://bot-api.example/prefix%20one'],
  ]) {
    assert.equal(telegramConfig({ ...ENV, TELEGRAM_BOT_ENDPOINT: raw }).endpoint, expected);
  }
});

test('redirects are rejected rather than forwarding token or following a fallback', async () => {
  for (const status of [301, 302, 303, 307, 308]) {
    let requests = 0;
    const client = telegramClient(CFG, { fetchImpl: async (_, opts) => {
      requests++;
      assert.equal(opts.redirect, 'error');
      return { status, redirected: false, json: async () => { throw new Error(TOKEN); } };
    } });
    await assert.rejects(client('getMe'), (err) => err instanceof TelegramError && !inspect(err).includes(TOKEN));
    assert.equal(requests, 1);
  }
  await assert.rejects(telegramClient(CFG, { fetchImpl: async () => ({ status: 200, redirected: true }) })('getMe'), TelegramError);
});

test('polling handles offsets, duplicate/invalid/irrelevant updates and only sends private commands', async () => {
  let polls = 0;
  const h = harness((method) => {
    if (method === 'sendMessage') return response({});
    if (++polls === 1) return response([update('/start', 10), update('/play', 10), update('/start', 11, 'group'),
      { update_id: 'invalid' }, update('/play', 12)]);
  });
  try {
    await h.polling;
    const polls = h.calls.filter((c) => c.method === 'getUpdates');
    assert.deepEqual(polls.map((c) => c.body.offset), [0, 13]);
    assert.equal(polls[0].body.timeout, 30);
    assert.deepEqual(polls[0].body.allowed_updates, ['message']);
    assert.equal(h.calls.filter((c) => c.method === 'sendMessage').length, 2);
  } finally { await h.bot.stop(); }
});

test('temporary networking errors back off exponentially with a bounded delay and recover', async () => {
  let n = 0;
  const waits = [];
  const h = harness(() => {
    if (n++ < 9) throw new Error(TOKEN);
  }, { sleep: async (ms) => { waits.push(ms); } });
  try {
    await h.polling;
    assert.deepEqual(waits, [1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
    assert.ok(!JSON.stringify(h.logs).includes(TOKEN));
  } finally { await h.bot.stop(); }
});

test('rate limiting honors full retry_after using bounded abortable timer chunks', async () => {
  let n = 0;
  const waits = [];
  const h = harness(() => n++ === 0 ? apiError(429, 125) : undefined,
    { sleep: async (ms, _, { signal }) => { assert.ok(signal instanceof AbortSignal); waits.push(ms); } });
  try {
    await h.polling;
    assert.deepEqual(waits, [60000, 60000, 5000]);
  } finally { await h.bot.stop(); }
});

test('failed message retries are bounded and offset advances; a blocked user does not poison the queue', async () => {
  let polls = 0;
  let sends = 0;
  const waits = [];
  const h = harness((method) => {
    if (method === 'getUpdates' && polls++ === 0) return response([update('/start', 7), update('/play', 8)]);
    if (method === 'sendMessage') return ++sends <= 3 ? apiError(500) : apiError(403);
  }, { sleep: async (ms) => { waits.push(ms); } });
  try {
    await h.polling;
    assert.equal(sends, 4);
    assert.deepEqual(waits, [1000, 2000, 4000]);
    assert.equal(h.calls.filter((c) => c.method === 'getUpdates').at(-1).body.offset, 9);
  } finally { await h.bot.stop(); }
});

for (const code of [401, 404, 409, 403]) {
  test(`fatal API ${code} stops polling without uncontrolled retries or secret-bearing logs`, async () => {
    const h = harness(() => apiError(code));
    await h.bot.done;
    assert.equal(h.calls.filter((c) => c.method === 'getUpdates').length, 1);
    assert.ok(!JSON.stringify(h.logs).includes(TOKEN));
    assert.match(JSON.stringify(h.logs), /stopped/);
  });
}

test('invalid startup credentials stop once and do not affect the game process', async () => {
  const logs = [];
  let n = 0;
  const bot = startTelegram(CFG, { fetchImpl: async () => { n++; return apiError(401); },
    log: { error: (...a) => logs.push(a) } });
  await bot.done;
  assert.equal(n, 1);
  assert.match(JSON.stringify(logs), /invalid bot credentials/);
  assert.ok(!JSON.stringify(logs).includes(TOKEN));
});

test('existing webhook is detected, never deleted or logged, and polling does not start', async () => {
  const methods = [];
  const logs = [];
  const bot = startTelegram(CFG, {
    fetchImpl: async (url) => {
      const method = url.split('/').at(-1);
      methods.push(method);
      return response(method === 'getMe' ? { username: 'FixtureBot' } : { url: `https://private.example/${TOKEN}` });
    },
    log: { error: (...a) => logs.push(a) },
  });
  await bot.done;
  assert.deepEqual(methods, ['getMe', 'getWebhookInfo']);
  assert.ok(!JSON.stringify(logs).includes(TOKEN));
  assert.match(JSON.stringify(logs), /existing webhook/);
});

test('duplicate starts share one loop; shutdown cancels a pending poll immediately and is idempotent', async () => {
  const h = harness(() => undefined);
  try {
    assert.equal(startTelegram(CFG), h.bot);
    await h.polling;
    assert.equal(h.calls.filter((c) => c.method === 'getUpdates').length, 1);
    await Promise.all([h.bot.stop(), h.bot.stop()]);
    assert.ok(!JSON.stringify(h.logs).includes(TOKEN));
  } finally { await h.bot.stop(); }
});

test('shutdown cancels a rate-limit wait without waiting for retry_after', async () => {
  const waiting = deferred();
  const h = harness(() => apiError(429, 120), { sleep: async (_, __, { signal }) => {
    waiting.resolve();
    await abortable(signal);
  } });
  await waiting.promise;
  await h.bot.stop();
  assert.equal(h.calls.filter((c) => c.method === 'getUpdates').length, 1);
});

test('entry lifecycle starts one poll and SIGTERM aborts it; farm factories never start a bot', { timeout: 15000 }, async () => {
  const dataDir = tmpDataDir('telegram-entry');
  const script = `
    globalThis.fetch = async (url, opts) => {
      const method = String(url).split('/').at(-1);
      if (method === 'getUpdates') {
        console.log('FIXTURE_POLL');
        return new Promise((resolve, reject) => opts.signal.addEventListener('abort', () => {
          console.log('FIXTURE_ABORT'); reject(new Error('fixture'));
        }, { once: true }));
      }
      return { ok: true, status: 200, json: async () => ({ ok: true,
        result: method === 'getMe' ? { username: 'FixtureBot' } : { url: '' } }) };
    };
    const { main } = await import('./server/app.js');
    await main();
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
    env: { PATH: process.env.PATH, ...ENV, PORT: '0', HH_HOST: '127.0.0.1', HH_DATA_DIR: dataDir,
      HH_STARS_URL: 'off', HH_HELPER: 'off', HH_TELEMETRY: 'off', HH_QUIET: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  const done = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
  const polled = deferred();
  child.stdout.on('data', (b) => { out += b; if (out.includes('FIXTURE_POLL')) polled.resolve(); });
  child.stderr.on('data', (b) => { err += b; });
  const exitedEarly = done.then(() => { throw new Error('fixture exited before polling'); });
  try {
    await Promise.race([polled.promise, exitedEarly]);
    child.kill('SIGTERM');
    assert.equal(await done, 0);
    assert.equal(out.match(/FIXTURE_POLL/g)?.length, 1);
    assert.match(out, /FIXTURE_ABORT/);
    assert.ok(!(out + err).includes(TOKEN));
    for (const file of ['server/multi.js', 'server/farms.js', 'server/farm-host.js', 'server/farm-worker.js']) {
      assert.ok(!fs.readFileSync(file, 'utf8').includes('startTelegram('), file);
    }
  } finally {
    if (child.exitCode === null) child.kill('SIGTERM');
    await done;
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
