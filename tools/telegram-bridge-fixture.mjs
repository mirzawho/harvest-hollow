// Browser-only native host fixture, serialized by Puppeteer. It does NOT replace or patch the vendored SDK.
export function installTelegramBridge() {
  const calls = [];
  const events = [];
  const app = { viewportStableHeight: innerHeight };
  const receive = (name, data) => window.Telegram.WebView.receiveEvent(name, data);
  const emit = (name, data = {}) => {
    if (name === 'viewportChanged') receive('viewport_changed', {
      height: app.viewportStableHeight, is_state_stable: data.isStateStable !== false, is_expanded: true,
    });
    else if (name === 'activated') receive('visibility_changed', { is_visible: true });
  };
  window.__telegramFixture = { calls, events, app, emit, sdkReadyAtSignal: false };
  window.TelegramWebviewProxy = {
    postEvent(name) {
      events.push(name);
      if (name === 'web_app_ready') {
        calls.push('ready');
        window.__telegramFixture.sdkReadyAtSignal = typeof window.Telegram?.WebApp?.ready === 'function';
      }
      if (name === 'web_app_expand') calls.push('expand');
      const replies = {
        web_app_request_viewport: ['viewport_changed', { height: app.viewportStableHeight, is_state_stable: true, is_expanded: true }],
        web_app_request_safe_area: ['safe_area_changed', { top: 24, bottom: 20, left: 0, right: 0 }],
        web_app_request_content_safe_area: ['content_safe_area_changed', { top: 40, bottom: 0, left: 0, right: 0 }],
      };
      if (replies[name]) queueMicrotask(() => receive(...replies[name]));
    },
  };
}
