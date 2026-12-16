// Only the public multi-farm front door may be advertised by a public bot.
export function telegramConfig(env = process.env, mode = env.HH_MODE || 'single') {
  const endpoint = env.TELEGRAM_ENDPOINT || '';
  const token = env.TELEGRAM_BOT_TOKEN || '';
  if (!endpoint && !token) return null;
  if (!endpoint || !token) throw new Error('TELEGRAM_ENDPOINT and TELEGRAM_BOT_TOKEN must both be configured');
  if (mode !== 'multi') throw new Error('Telegram requires HH_MODE=multi; refusing to advertise a private single farm');
  if (!/^\d+:[A-Za-z0-9_-]{20,200}$/.test(token)) throw new Error('TELEGRAM_BOT_TOKEN has an invalid format');
  let url;
  try { url = new URL(endpoint); } catch { /* never echo configuration values */ }
  // Reject URL parser repairs, credentials and *all* paths/parameters: no farmer's key can enter this button.
  if (!url || !/^https:\/\/[^@/?#\\\s]+\/?$/.test(endpoint) || url.protocol !== 'https:'
    || !url.hostname || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('TELEGRAM_ENDPOINT must be an HTTPS public origin with no credentials, path, query or fragment');
  }
  const cfg = { endpoint: url.origin };
  // Config is server-only; incidental object inspection/JSON logging must not print the token.
  Object.defineProperty(cfg, 'token', { value: token });
  return Object.freeze(cfg);
}
