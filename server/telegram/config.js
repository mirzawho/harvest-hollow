// Only the public multi-farm front door may be advertised by a public bot.
export function telegramConfig(env = process.env, mode = env.HH_MODE || 'single') {
  const endpoint = env.TELEGRAM_BOT_ENDPOINT || '';
  const token = env.TELEGRAM_BOT_TOKEN || '';
  const miniAppUrl = env.TELEGRAM_BOT_MINI_APP_URL || '';
  if (!endpoint && !token && !miniAppUrl) return null;
  if (!endpoint || !token || !miniAppUrl) {
    throw new Error('TELEGRAM_BOT_ENDPOINT, TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_MINI_APP_URL must all be configured');
  }
  if (mode !== 'multi') throw new Error('Telegram requires HH_MODE=multi; refusing to advertise a private single farm');
  if (!/^\d+:[A-Za-z0-9_-]{20,200}$/.test(token)) throw new Error('TELEGRAM_BOT_TOKEN has an invalid format');
  const api = httpsUrl(endpoint, 'TELEGRAM_BOT_ENDPOINT');
  const game = httpsUrl(miniAppUrl, 'TELEGRAM_BOT_MINI_APP_URL');
  // The public landing remains root-mounted. Never advertise a private farm/key-bearing path.
  if (game.pathname !== '/') throw new Error('TELEGRAM_BOT_MINI_APP_URL must be the public game origin without a path');
  const cfg = { endpoint: api.href.replace(/\/+$/, ''), miniAppUrl: game.origin };
  // Config is server-only; incidental object inspection/JSON logging must not print the token.
  Object.defineProperty(cfg, 'token', { value: token });
  return Object.freeze(cfg);
}

function httpsUrl(raw, key) {
  let url;
  try { url = new URL(raw); } catch { /* never echo configuration values */ }
  if (!url || !/^https:\/\/[^@/?#\\\s]+(?:\/[^?#\\\s]*)?$/.test(raw)
    || /%(?![a-f0-9]{2})/i.test(raw) || url.protocol !== 'https:' || !url.hostname
    || url.username || url.password || url.search || url.hash) {
    throw new Error(`${key} must be a valid HTTPS URL with no credentials, query or fragment`);
  }
  return url;
}
