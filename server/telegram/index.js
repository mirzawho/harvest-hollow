// One cancellable polling loop in the entry lifecycle, never in a farm/worker. No Telegram identity is persisted.
import { setTimeout as delay } from 'node:timers/promises';
import { telegramClient, TelegramError } from './client.js';

const WELCOME = '🌱 به مزرعه خوش آمدید!\n\n'
  + 'مزرعه خودت را بساز، محصولات کشاورزی پرورش بده، حیوانات نگهداری کن و همراه دوستانت بازی کن.\n\n'
  + 'برای ورود به بازی، روی دکمه زیر بزن.';

export function playMessage(update, miniAppUrl, username) {
  const m = update?.message;
  if (m?.chat?.type !== 'private' || !Number.isSafeInteger(m.chat.id) || m.from?.is_bot
    || typeof m.text !== 'string') return null;
  const command = /^\/(start|play)(?:@([A-Za-z0-9_]+))?(?:\s|$)/.exec(m.text);
  if (!command || (command[2] && command[2].toLowerCase() !== username?.toLowerCase())) return null;
  // Everything after the command is deliberately ignored, including arbitrary /start parameters.
  return { chat_id: m.chat.id, text: WELCOME,
    reply_markup: { inline_keyboard: [[{ text: '🎮 شروع بازی', web_app: { url: miniAppUrl } }]] } };
}

let active = null;
const fatal = (err, sending) => err.code === 401 || err.code === 404 || (!sending && (err.code === 403 || err.code === 409));
const backoff = (attempt) => Math.min(60_000, 1000 * 2 ** Math.min(attempt, 6));

/** Starts immediately without delaying game boot. Repeated starts share the same process-wide loop. */
export function startTelegram(config, { log = console, fetchImpl, sleep = delay } = {}) {
  if (!config) return null;
  if (active) return active;
  const controller = new AbortController();
  const { signal } = controller;
  const call = telegramClient(config, { fetchImpl });
  // A long retry_after is honored in full, but no timer ever exceeds 60 s; every wait is abortable.
  const wait = async (ms) => {
    while (ms > 0 && !signal.aborted) {
      const chunk = Math.min(ms, 60_000);
      await sleep(chunk, undefined, { signal });
      ms -= chunk;
    }
  };
  const retry = async (method, body, sending = false) => {
    for (let attempt = 0; !signal.aborted; attempt++) {
      try { return await call(method, body, signal); } catch (err) {
        if (signal.aborted) return;
        if (fatal(err, sending)) throw err;
        // A blocked user or bad individual message must not poison the update queue.
        if (sending && err.code >= 400 && err.code < 500 && err.code !== 429) {
          log.warn('telegram: message refused; update skipped');
          return;
        }
        log.warn(err.code === 429 ? 'telegram: rate limited; waiting before retry' : 'telegram: temporary failure; retrying');
        await wait(Math.max(backoff(attempt), err.retryAfter || 0));
        if (sending && attempt >= 2) {
          log.warn('telegram: message delivery exhausted retries; use /play to try again');
          return;
        }
      }
    }
  };
  const run = async () => {
    const me = await retry('getMe', {});
    if (signal.aborted) return;
    if (!me?.username || typeof me.username !== 'string') throw new TelegramError();
    const webhook = await retry('getWebhookInfo', {});
    if (signal.aborted) return;
    if (!webhook || typeof webhook.url !== 'string') throw new TelegramError();
    if (webhook.url) {
      log.error('telegram: polling stopped; an existing webhook must be reviewed and removed by the operator');
      return;
    }
    log.info('telegram: long polling enabled (one instance per bot token)');
    let offset = 0;
    while (!signal.aborted) {
      const updates = await retry('getUpdates', { offset, timeout: 30, limit: 100, allowed_updates: ['message'] });
      if (signal.aborted) return;
      if (!Array.isArray(updates)) {
        log.warn('telegram: invalid updates response; retrying');
        await wait(1000);
        continue;
      }
      for (const update of updates) {
        if (signal.aborted) return;
        const id = update?.update_id;
        if (!Number.isSafeInteger(id) || id < offset || id < 0 || id >= Number.MAX_SAFE_INTEGER) continue;
        const payload = playMessage(update, config.miniAppUrl, me.username);
        if (payload) await retry('sendMessage', payload, true);
        if (signal.aborted) return;
        offset = id + 1;
      }
      // Telegram normally holds an empty poll 30 s; guard against a fast empty response spinning the process.
      if (!updates.length) await wait(250);
    }
  };
  const bot = { done: null, stop: async () => { controller.abort(); await bot.done; } };
  active = bot;
  bot.done = run().catch((err) => {
    if (signal.aborted) return;
    if (err instanceof TelegramError && (err.code === 401 || err.code === 404)) {
      log.error('telegram: polling stopped; invalid bot credentials (check TELEGRAM_BOT_TOKEN)');
    } else if (err instanceof TelegramError && err.code === 409) {
      log.error('telegram: polling stopped; conflict with a webhook or another polling instance');
    } else {
      log.error('telegram: polling stopped; check bot access and configuration');
    }
    // Deliberately no raw error, response, update, chat id or token in logging.
  }).finally(() => { if (active === bot) active = null; });
  return bot;
}
