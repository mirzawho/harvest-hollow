// Optional shell entry. No identity, initData or farm keys are read/sent.
// A session-only hint carries SDK loading across same-origin landing -> farm navigation (which loses launch hash).
import { assetUrl, assetIntegrity } from './net/asset-base.js';

(() => {
  const win = window;
  const doc = document;
  const hint = 'hh.telegram';
  let launched = /(?:^#|[&#])tgWebApp(?:Platform|Version)=/.test(location.hash);
  try { launched ||= sessionStorage.getItem(hint) === '1'; } catch { /* storage may be blocked */ }
  const supported = (app) => app && typeof app.platform === 'string' && app.platform !== 'unknown';
  if (!launched && !supported(win.Telegram?.WebApp)) return;

  const init = () => {
    const app = win.Telegram?.WebApp;
    if (!supported(app) || doc.documentElement.classList.contains('hh-telegram')) return;
    try { sessionStorage.setItem(hint, '1'); } catch { /* only a UI hint, never authentication */ }
    const root = doc.documentElement;
    const invoke = (name) => { try { app[name]?.(); } catch { /* older/partial Telegram bridge */ } };
    const listen = (name, fn) => { try { app.onEvent?.(name, fn); } catch { /* unsupported event */ } };
    const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
    const layout = (event) => {
      if (event?.isStateStable === false) return; // do not chase Telegram's swipe animation with the HUD
      const height = positive(app.viewportStableHeight) || positive(app.viewportHeight) || win.innerHeight;
      const visible = positive(win.visualViewport?.height) || win.innerHeight;
      root.style.setProperty('--hh-tg-height', `${Math.min(height, visible, win.innerHeight)}px`);
      for (const side of ['top', 'right', 'bottom', 'left']) {
        const inset = Math.max(positive(app.safeAreaInset?.[side]), positive(app.contentSafeAreaInset?.[side]));
        root.style.setProperty(`--hh-tg-${side}`, `${inset}px`);
      }
      // Existing renderer/controller/viewport listeners re-read the canvas rect; no world or input transform.
      win.dispatchEvent(new Event('resize'));
    };
    const href = assetUrl('/css/telegram.css');
    const css = Object.assign(doc.createElement('link'), { rel: 'stylesheet', href });
    const integrity = assetIntegrity(href);
    if (integrity) Object.assign(css, { integrity, crossOrigin: 'anonymous' });
    doc.head.appendChild(css);
    root.classList.add('hh-telegram');
    layout();
    listen('viewportChanged', layout);
    listen('safeAreaChanged', layout);
    listen('contentSafeAreaChanged', layout);
    listen('activated', () => {
      layout();
      win.dispatchEvent(new Event('online')); // use the existing socket liveness/reconnect path
    });
    win.visualViewport?.addEventListener('resize', () => layout());
    win.addEventListener('orientationchange', () => layout());
    invoke('expand');
    invoke('ready'); // DOM and the existing boot/onboarding shell are available; gameplay loads independently
  };
  const whenReady = () => {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  };
  if (supported(win.Telegram?.WebApp)) whenReady();
  else {
    const meta = doc.querySelector('meta[name="hh-telegram-sdk"]');
    if (!meta) return; // unrendered page: the ordinary game still boots, never use an external fallback
    const sdk = doc.createElement('script');
    sdk.src = meta.content; // same-origin, content-versioned vendored SDK from server/static.js
    sdk.integrity = meta.getAttribute('data-sha256');
    sdk.async = true;
    sdk.crossOrigin = 'anonymous';
    sdk.referrerPolicy = 'no-referrer'; // invite query parameters must not leave this origin
    sdk.onload = whenReady;
    sdk.onerror = () => {}; // blocked/offline SDK must never prevent ordinary game startup
    doc.head.appendChild(sdk);
  }
})();
