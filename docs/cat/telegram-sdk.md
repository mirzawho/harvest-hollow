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
The Dockerfile remains unchanged, but `.dockerignore` excludes this file from its build context before
`COPY public ./public`: **the distributed image does not contain these SDK bytes in any layer**.
Startup/build/container scripts never download it.

## Current container handling: SDK-free private image

The owner's publication fix supersedes the earlier evidence-only gate decision below. Docker publication is
not conditional on this document or a clearance environment flag. The package is intended to remain **Private**;
private access is not treated as a licensing exemption. Instead, the SDK artifact is excluded from the image.
The repository copy/checksum remain unchanged for provenance and local tests; CAT-013 for redistribution of
that artifact remains unresolved. Removing the workflow gate is **not** a legal clearance finding.

An operator may supply an appropriately authorized local file, read-only, at
`/app/public/js/telegram-web-app.js` **before the server starts**. Existing metadata/static serving supplies
same-origin content versioning and SRI without code changes or runtime Telegram downloads. Without a local SDK,
normal browser gameplay starts and the existing Telegram loader has no SDK metadata to load.
See [local file/ConfigMap mounts and private pulls](../../deploy/cloud.md#optional-locally-supplied-telegram-sdk).
The adjacent provenance notice remains in the image; it does not contain the SDK implementation or grant rights.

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
This remains a blocker for redistributing the SDK itself, **not for publishing the SDK-free image**.
Do not substitute an unofficial implementation or change the artifact to disguise provenance.

### CAT-013 follow-up: official MIT source found, current artifact not cleared

Review date: **2026-12-16**. Telegram's own
[`TelegramMessenger/TGMiniAppsJsSDK`](https://github.com/TelegramMessenger/TGMiniAppsJsSDK) repository
contains a JavaScript SDK and an **MIT license**, not merely an unofficial wrapper's license.
The inspected `master` tip was
[`e086c60734519ff816c3af5cf95def3edd7d12fc`](https://github.com/TelegramMessenger/TGMiniAppsJsSDK/commit/e086c60734519ff816c3af5cf95def3edd7d12fc),
dated **2024-02-01**, with message **“Updated to Bot API 7.0”**.

Immutable evidence:

- [Official LICENSE at that commit](https://github.com/TelegramMessenger/TGMiniAppsJsSDK/blob/e086c60734519ff816c3af5cf95def3edd7d12fc/LICENSE),
  copyright **(c) 2022 Telegram Messenger**. It expressly permits copying, publishing, distributing,
  sublicensing and selling copies of that software, subject to including its copyright and permission notice.
  The full license, including its warranty disclaimer, must accompany copies covered by it.
  License blob: `3df2875174cb554d04aff202198d1755f0569c67`; **1,075 bytes**;
  SHA-256: `1b6cf72927d4a211b66ca409e001dcaa85d29c79d04e4470ff0ced87073d483f`.
- [Official SDK at the same commit](https://github.com/TelegramMessenger/TGMiniAppsJsSDK/blob/e086c60734519ff816c3af5cf95def3edd7d12fc/telegram-web-app.js):
  blob `368f7763beec8b70f02ebcc0da748a622597aaac`; **56,926 bytes**;
  SHA-256: `fd5e505fa90dba9312fdc2fa679f5e340c2f38a7fddbf1db8b53b26b32139159`.
- Current vendored artifact: **127,770 bytes**;
  SHA-256: `baa788a6f686f4238db1b82ce8e76470930af7411b18b521ebb95a2c1480a267`.
  The downloaded GitHub file and local file were compared directly: **not byte-identical**.

**Conclusion:** redistribution of the inspected official GitHub version is expressly permitted under MIT
with its notices. This does **not** establish that the newer, different CDN artifact currently vendored here
is covered in full by that grant. A version/hash mismatch alone is not proof redistribution is prohibited;
the missing evidence is a rights-holder statement/license scope connecting the grant to the current artifact.
No such connection was established from the inspected repository, README, license or available issue search.
This project therefore does not assert clearance for those newer bytes or mark CAT-013 resolved.
New requests to the Telegram Mini App documentation and Bot Developer Terms timed out during this follow-up;
the earlier terms review above remains historical evidence, not a successfully refreshed review.

At the prior follow-up, the owner explicitly selected **document the evidence and deliver a blocked PR**,
keeping the current SDK and publication gate unchanged, rather than an unapproved SDK downgrade or inferred clearance.
Next action: obtain an attributable Telegram permission/license statement covering the exact current download
(identify the canonical URL, download date and SHA-256 above), including self-hosting and distribution in a
public Docker image, and retain every required notice. Alternatively, using an exactly licensed SDK revision
requires separately approved compatibility work; it is not a silent replacement in this investigation.

### Historical gated publication and current verification

[Run 49878517361](https://github.com/mirzawho/harvest-hollow/actions/runs/49878517361/job/153707514348)
on `cat` revision `7f80410174b1e60dc2a48a3ed0fb1a71f2f3492e` was inspected through the Actions API:
build, HTTP/SIGTERM smoke test and freshness check **succeeded**; GHCR login and publication were **skipped**.
The workflow's overall success is not a registry publication result or an authentication failure.
At that revision `PUBLICATION_CLEARED: "false"` intentionally skipped publication; the current workflow removes it
and excludes the SDK from the image instead.
The follow-up authenticated package metadata request returned HTTP **404**; that alone does not distinguish
absence from inaccessible package metadata and is not evidence of a published or publicly pullable image.

The current SDK-free publication fix uses the owner's supplied standard Buildx/login/build-and-push workflow
with built-in `GITHUB_TOKEN` authentication and serialized concurrency, without custom operational gates.
Only a human integrates it into `cat`; then verify the resulting cat run's login **and Build and Push steps**,
its registry `latest` digest, and an authenticated pull by an authorized user. The package is intended to remain
private, not anonymously pullable. Record the run URL, source commit and registry digest; do not report success
based solely on a green workflow or merge.
The only publication reference remains `ghcr.io/mirzawho/harvest-hollow:latest`; no extra tags or manual bypass.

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
