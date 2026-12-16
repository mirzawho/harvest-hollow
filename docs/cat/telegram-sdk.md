# Vendored Telegram Mini App SDK

## Provenance and byte identity

- Artifact: [`public/js/telegram-web-app.js`](../../public/js/telegram-web-app.js).
- Original official source: <https://telegram.org/js/telegram-web-app.js>.
- Downloaded: **2026-12-16** over HTTPS, HTTP **200**, no redirects.
- Response type: `application/javascript`; length: **127,770 bytes**.
- Upstream `Last-Modified`: `Mon, 09 Nov 2026 13:28:58 GMT`.
- SHA-256: **`baa788a6f686f4238db1b82ce8e76470930af7411b18b521ebb95a2c1480a267`**.
- `node --check` passed; the file is JavaScript, not an HTML error/redirect page.
- The artifact is an **unmodified byte-for-byte copy**. No minification, bridge reimplementation, appended
  copyright header, patched network behavior or unofficial SDK substitution is performed.

`test/telegram.sdk.test.js` pins the checksum, validates syntax, and verifies local serving and versioning.
The existing Dockerfile's `COPY public ./public` includes this file; startup/build/container scripts never download it.

## Rights and notices — review required before integration

The downloaded official artifact contains **no embedded copyright notice, license text or SPDX identifier**.
All original bytes/comments are retained. Do not infer that this third-party file is licensed under this
repository's MIT license, or invent an MIT/BSD/GPL notice for it.
The adjacent `public/js/telegram-web-app.NOTICE.md` records this provenance/rights boundary and is included by
the existing Docker `COPY public` step too; it is not an invented upstream license.

Reviewed official references on 2026-12-16:

- [Telegram Mini Apps documentation](https://core.telegram.org/bots/webapps) describes use of this official SDK.
- [Bot Platform Developer Terms](https://telegram.org/tos/bot-developers), especially §8 (Telegram ownership) and
  §8.3 (individual open-source licenses take precedence within their scope).
- [Telegram API Terms](https://core.telegram.org/api/terms) concern API/client use, not an identified standalone
  redistribution license for this SDK artifact.

**A standalone redistribution grant for these exact bytes has not been established from those sources.**
The vendored copy is included in this explicitly owner-requested **draft** for review, not asserted to have
completed legal clearance. Before public release/integration, the owner must obtain/confirm applicable
redistribution permission (e.g. from Telegram) and retain any required notice/license beside this artifact.
No permission is inferred from third-party npm wrappers, mirrors or the licenses of unrelated Telegram repos.
This remains a delivery blocker, distinct from technical SDK availability. Do not substitute an unofficial
implementation or change the artifact to disguise provenance.

## Loading and security

`server/static.js` emits `hh-telegram-sdk` metadata on landing/game/privacy pages with a **same-game-origin**
content-versioned URL and SHA-256 SRI. Even when other assets use `HH_ASSET_ORIGIN`, this SDK remains on the
game server. `public/js/telegram.js` creates its asynchronous script only after detecting a Mini App session,
sets the pinned integrity and `no-referrer`, and initializes after its `load` event.
There is **no external download or runtime fallback**. Ordinary browsers do not fetch the SDK at all.
HTML/build/static caches include the vendored bytes and version dependencies. No CSP/CORS/Origin policy is weakened.

### Runtime network review

The inspected SDK does not automatically download scripts, fonts or remote assets during initialization.
The startup events (`web_app_request_theme`, viewport, safe area) use Telegram's **native WebView bridge**
(`TelegramWebviewProxy.postEvent`, `window.external.notify`, or parent-frame `postMessage`). Those are client
communications, **not browser HTTP downloads**. An embedded Telegram Web client itself still needs its own
network connectivity; vendoring does not make Telegram operate offline.

The unmodified SDK also includes optional functionality not invoked by this integration:

- `openLink` / `openTelegramLink` can request native link opening or, on older clients, use `window.open` /
  `https://t.me` navigation. The `web.telegram.org` strings relate to frame messaging/style-origin checks.
- `Utils.openProtoUrl` may create an iframe/navigation for `tg:`, `tgb:` or `web+tg:` protocol URLs.
- `WebApp.Serverless` can `fetch('/api/' + name)` on the **game origin**, sending launch initData in a `TMA`
  authorization header when explicitly invoked. This game does **not** invoke it or implement Telegram authentication.
- Optional native cloud storage, payments, contacts, downloads and other methods can cause Telegram-client network
  operations if an application invokes them. This integration invokes only its existing ready/expand/events.
- The artifact also contains media-device permission/shim code, including `getUserMedia` integration. Native
  camera/microphone handling may therefore participate when a feature such as the existing QR reader requests
  media. No new media capture call is added here; real-device permission/QR behavior still needs manual testing.
- SDK event diagnostics use the upstream console logger; do not record/share arbitrary bridge payloads, launch
  hashes or initData in screenshots/support logs. The game adapter does not read/send Telegram user data.

No such optional functionality is removed or reimplemented. The focused browser gate executes the actual local
SDK with only the native host bridge mocked and blocks **all external browser requests**, including Telegram.
It is not real Telegram/iOS/Android acceptance.

### Localization boundary

The existing literal scanner scans this required `public/js/` vendor path as well as authored UI. Five exact
upstream literals use its existing reviewed-exception mechanism in `test/i18n-allowlist.json`: `Continue` and
`Cancel` are defaults for SDK buttons this game does not show, `Requested device not found` / `Permission denied`
are optional media errors, and `Endpoint ` is an optional Serverless error prefix. They are **not new game UI**.
The SDK is not edited/translated. No application file is allowlisted, no scanner/assertion is weakened or skipped,
and every other vendor literal remains scanned. A new test restricts the exceptions to this exact five-string set;
the pinned checksum independently guards all upstream bytes. This narrow vendor classification requires human
review with the SDK addition; it does not authorize untranslated authored game text.

## Manual update procedure

Updates are a reviewed maintenance action, never an application build/startup step:

1. Fetch the **official** URL into an isolated temporary file with HTTPS-only, failed-status and redirect rejection:
   ```sh
   curl --proto '=https' --fail --show-error --silent --max-redirs 0 \
     --dump-header <temporary-headers> --output <temporary-sdk> \
     https://telegram.org/js/telegram-web-app.js
   node --check <temporary-sdk>
   shasum -a 256 <temporary-sdk>
   ```
2. Require **HTTP 200**, inspect MIME type and full source; reject redirect/HTML/error content (`curl --fail`
   alone does not reject every 3xx response; do not add redirect following). Review upstream changes, runtime network
   behavior and **applicable redistribution rights/notices**. Stop if the official download or permission is unavailable.
3. Copy the approved bytes unchanged to `public/js/telegram-web-app.js`. Preserve all upstream notices; update this
   provenance record/checksum and the pinned test expectation in the **same PR**. Do not change a checksum to hide
   an unexplained mismatch.
4. Run `node --test test/telegram*.test.js test/integrate.eager-graph.test.js`, the local SDK browser gate
   (`node tools/e2e-telegram-sdk.mjs` with `CHROME` if needed), and `npm test`.
5. Recheck the actual test bot on iOS/Android/Desktop and the existing safe-area/viewport limitation before release.
   Review through a task PR targeting `cat`; no direct integration or deployment.
