// Never retain response bodies, Telegram descriptions, URLs, causes or native fetch exceptions in errors.
export class TelegramError extends Error {
  constructor(code = 0, retryAfter = 0) {
    super(code ? `Telegram API error (${code})` : 'Telegram connection or response failed');
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const METHODS = new Set(['getMe', 'getWebhookInfo', 'getUpdates', 'sendMessage']);

export function telegramClient(config, { fetchImpl = globalThis.fetch } = {}) {
  return async (method, body = {}, signal) => {
    if (!METHODS.has(method)) throw new TelegramError();
    try {
      const res = await fetchImpl(`${config.endpoint}/bot${config.token}/${method}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(method === 'getUpdates' ? 40_000 : 15_000)]),
      });
      if (res.redirected || (res.status >= 300 && res.status < 400)) throw new TelegramError(res.status);
      const data = await res.json();
      if (!res.ok || data?.ok !== true) {
        const code = Number.isSafeInteger(data?.error_code) ? data.error_code : res.status;
        const seconds = data?.parameters?.retry_after;
        throw new TelegramError(code, Number.isSafeInteger(seconds) && seconds > 0 ? seconds * 1000 : 0);
      }
      return data.result;
    } catch (err) {
      if (err instanceof TelegramError) throw err;
      throw new TelegramError();
    }
  };
}
