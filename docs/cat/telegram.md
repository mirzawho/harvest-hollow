# Telegram bot and Mini App

Status: feature branch / pending human integration into `cat`. No production deployment or real-bot acceptance
has been performed by this change. **Blocked draft:** browser validation currently fails at viewport shrink;
this feature is not ready for acceptance/integration. See [CAT-012](KNOWN-ISSUES.md#telegram-feature-validation-2026-12-16).

## Experience and boundaries

Open the bot in a **private chat** → `/start` (or `/play`) → **🎮 شروع بازی** → the existing game inside Telegram.
The Persian welcome uses an inline keyboard **`web_app`** button, not an ordinary URL button or Telegram Games API.
Groups/channels and unrelated commands are ignored. `/start parameter` and `/start@BotUsername parameter` work;
parameters are ignored, never used as URLs, farm keys or authentication.

The public multi-farm landing page is unchanged: explicitly create a farm, return to a remembered farm, or use
an invitation/personal link through the existing onboarding. Opening the Mini App does **not** create a farm,
seat everyone on one farm, or associate a Telegram account with a farmer.

**This is not Telegram authentication.** The adapter never reads or sends `initData`/`initDataUnsafe`, user names,
photos or Telegram IDs. The SDK itself receives Telegram's launch context. Browser-local identities, private
links, invitation tokens, saves and multiplayer authority remain the existing game systems. Telegram's WebView
storage may be separate from an ordinary browser or another Telegram client/device: there is **no shared login,
cross-device identity mapping or guaranteed shared storage**. Keep your existing personal farm link privately;
do not paste it into bot commands or deployment configuration.

## Configuration

Node 24 and the existing container are sufficient; no framework, dependency, database, service or port is added.

| Environment variable | Meaning |
|---|---|
| `TELEGRAM_ENDPOINT` | Public HTTPS **game origin**, e.g. `https://game.example.com`. This is NOT the Bot API endpoint. |
| `TELEGRAM_BOT_TOKEN` | BotFather token, injected only into the server environment through a secret. |
| `HH_MODE` | Must be `multi` when Telegram is configured. Single-farm advertising is refused. |

Omit **both** Telegram variables to disable the integration with the existing single/multi behavior unchanged.
Empty values count as absent. A partial pair, invalid token syntax, non-HTTPS or malformed endpoint fails boot
with a sanitized configuration error (exit 78). Environment values are not echoed.

The endpoint deliberately permits **only an origin** (optional trailing slash/port): no path, user/password,
query or fragment. This matches this game's root-mounted multi-farm landing/routing. Never put a farmer's key,
invite, credentials or any other secret in it. Subpath reverse-proxy hosting is not introduced here.
Operators must verify public DNS, a trusted TLS certificate, reachability from Telegram, and the existing
same-origin **WSS upgrade** path. Validation checks URL syntax, not DNS/TLS availability or whether a proxy
actually serves multi mode. Do not point the bot at a different private single-farm deployment.

The token is never put into client HTML, status responses or logs. Telegram API exceptions are replaced with
fixed messages and numeric codes; upstream descriptions, native fetch errors/causes and request URLs are discarded.
Do not enable outbound HTTP tracing/APM that captures Telegram request URLs: the official API protocol embeds
the token in its URL. Never put real credentials into Git, screenshots, support reports or command arguments.

## BotFather setup

1. In the official **@BotFather**, use `/newbot` and choose your bot's display name and username.
2. Save its token directly in your secret manager; inject it into `TELEGRAM_BOT_TOKEN`. Do not send it to a
   development agent or paste it in an Issue/PR.
3. Deploy the existing multi-farm server with the public origin in `TELEGRAM_ENDPOINT`.
4. In your bot's private chat send `/start`, then press the native launch button.
5. Optionally configure *Bot Settings → Menu Button* (`/setmenubutton`) with the same origin and button text.
   A Main Mini App/profile launch button can also be configured manually in BotFather. Neither is necessary
   for `/start`. This implementation does not overwrite menu buttons, descriptions or command registrations.
   `/newgame` is not needed.

If the bot already has a webhook, review its existing purpose first. The server **never deletes a webhook**.
Only its operator may intentionally remove it through Telegram's documented API after approving the switch
to polling. Do not experiment with a production token while another deployment is running.

## Lifecycle, reliability and replicas

`server/telegram/` contains the isolated config, native-fetch client and command/polling loop. Only the entry's
`main()` starts it, after the HTTP server is listening and shutdown handlers are installed. `startServer()`,
individual farm contexts and mod workers do not start bots. A process-wide start guard shares one loop.
SIGINT/SIGTERM abort in-flight HTTP and retry waits immediately, while the existing farms save/close.

Startup checks `getMe` and `getWebhookInfo`, then uses `getUpdates` with 30-second long polling and a 40-second
HTTP timeout. Only message updates are requested; old unwanted updates are safely consumed. Offsets advance
after handling/skipping each update and duplicate IDs in a running loop are ignored. Offsets are in memory:
Telegram acknowledges them on the next poll. A restart/network ambiguity can replay an unacknowledged command
or duplicate its welcome, **not gameplay or farm creation**. No exactly-once chat-delivery guarantee is claimed.

Network/5xx failures back off exponentially from 1 to 60 seconds. `429 retry_after` is honored in full using
abortable timer chunks of at most 60 seconds. Message delivery gets at most three attempts before consuming
that update with a sanitized warning; the user can send `/play` again. A blocked chat/bad message is skipped.
Invalid credentials and polling conflicts stop the bot loop with an actionable log, **not the game server**.
Fix the configuration/conflict and restart deliberately. Health checks remain game health checks; bot failure
does not make healthy farms unavailable. Watch `telegram:` logs separately.

**Exactly one active poller may use a bot token**, across all processes/hosts. Telegram rejects another poller
or an active webhook with a conflict. There is no automatic webhook deletion or leader election.
The current authoritative game/volume architecture already requires one server instance; do not horizontally
replicate its in-memory farm state. Any future compatible multi-replica architecture must designate one poller
(omit both Telegram variables on non-polling processes) or introduce a separately approved alternative.
Use non-overlapping/recreate rollouts; a rolling update with old/new pods both polling can stop a bot loop.

## Deployment examples (documentation only)

The existing Dockerfile copies `server/` and `public/` and needs no changes. Provide the token from an already
populated host environment/secret mechanism, not a command literal:

```sh
docker build -t harvest-hollow .
docker run --name harvest-hollow \
  -p 3000:3000 -v hh-data:/data \
  --env HH_MODE=multi \
  --env TELEGRAM_ENDPOINT=https://game.example.com \
  --env TELEGRAM_BOT_TOKEN \
  harvest-hollow
```

Terminate TLS at your existing reverse proxy and forward HTTP plus `/ws` upgrades to the same container.
No Telegram ingress/webhook route is needed: polling uses outbound HTTPS to **api.telegram.org:443**.
The optional frontend SDK uses **telegram.org**. Keep current health checks, persistence and proxy Origin/CORS
checks; do not globally relax CSP or integrity checks. This repository adds no CSP exception; if an operator
already has a CSP, review a narrowly scoped `script-src https://telegram.org` allowance for this SDK only.

Kubernetes/k3s: create the Secret through your approved secret-management process, **not by committing a real
manifest value**. Illustrative placeholder only:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: harvest-hollow-telegram
type: Opaque
stringData:
  bot-token: your_bot_token_here
```

In the existing one-replica Deployment/StatefulSet/container:

```yaml
env:
  - name: HH_MODE
    value: multi
  - name: TELEGRAM_ENDPOINT
    value: https://game.example.com
  - name: TELEGRAM_BOT_TOKEN
    valueFrom:
      secretKeyRef:
        name: harvest-hollow-telegram
        key: bot-token
```

Keep the current persistent volume, existing port/health probes and HTTPS/WSS ingress configuration.
Use a rollout strategy that stops the old poller before starting the new one. No deployment, secret creation
or cluster administration is performed by this feature.

## Frontend and local development

The same HTML/module/Three.js application is used. A small deferred **local** module entry is versioned by
`server/static.js`, including its existing integrity handling when served by an asset host. It is outside the
game's `main.js` imports and never waits on Telegram before the game boots. Its shared asset helper already
belongs to the existing page graphs; styles use the existing asset URL/integrity pipeline. Ordinary browsers make **no Telegram
request**. Launch platform/version markers or an existing supported bridge cause an asynchronous load of the
official `https://telegram.org/js/telegram-web-app.js`, with `no-referrer`. A session-only boolean UI hint keeps
SDK loading working after same-origin landing → farm/privacy navigation; it is not authentication.

With a supported bridge, `ready()` runs when the existing DOM/boot shell is available, and `expand()` requests
the available viewport. Stable viewport/keyboard resizing publishes a height and CSS attempts to bound the
existing canvas/UI; **actual shrink is currently blocked by CAT-012**, so keyboard accessibility is not validated.
Safe/content-safe insets feed the existing physical safe-area tokens. Activation requests the existing
socket's liveness probe, not a new network/identity path. Unsupported methods/events are optional; SDK failure
leaves ordinary game startup functional. No full-screen/orientation lock or global gesture disabling is added.
The adapter makes no gameplay, locale, controls, audio or save changes.

Local HTTP/localhost is not a production Telegram launch URL. Use mocks for development; real acceptance needs
an operator-approved public HTTPS test deployment with WSS and a **separate test bot**. Do not expose dev routes
or private saves through a tunnel. Do not run the same bot token on a local server and production simultaneously.

## Automated validation

All Telegram API tests use fixtures/mocks, not real bot credentials:

```sh
node --test test/telegram.test.js test/telegram.frontend.test.js test/integrate.eager-graph.test.js
npm test
node tools/e2e-telegram.mjs --screens <temporary-output-directory>
```

The browser tool requires separately installed Chrome (`CHROME` if not at its Linux default). It starts its own
loopback multi-farm server with temporary saves, helper/telemetry/stars disabled and a mocked official SDK;
other external requests are blocked. It is intended to cover normal/unavailable SDK startup, ready/expand, safe areas,
portrait/landscape/small/desktop layouts, en/bg/fa preferences, existing creation/invitation, replication and
reconnection/reopening. A keyboard-like bridge resize is **not** a real virtual-keyboard test. Browser emulation
does not establish native Telegram, Safari, real iOS/Android gestures, GPU performance or physical-device usability.
Current execution passes nine checks through creation/onboarding and the touch farm menu, then fails stable
viewport shrink (430px published; canvas/HUD remain 844px). Landscape, invitation/replication, reconnect/reopen,
small/desktop and saved en/bg checks later in that tool are **not executed**, not passed.
See the feature PR for full-suite counts/failures; these commands are not a claim of success.

## Manual acceptance (pending until executed)

Use fixture farms and a separate test bot/deployment. Never include real tokens, personal links, player data or
launch initData in evidence. Record Telegram/OS version and each actual outcome on **iOS, Android and Desktop**:

1. With Telegram unset, open ordinary single and multi deployments; verify normal onboarding, farms and saves.
   Verify a partial pair/invalid endpoint refuses boot without echoing values.
2. Start the configured multi server once; verify polling begins. `/start`, `/start parameter`, `/start@YourBot`
   and `/play` in private chat show Persian welcome + **🎮 شروع بازی**. In a group they must not launch anything.
3. Press the button: it opens the configured origin in Telegram's **Mini App**, not an external browser.
   The landing remains Persian/RTL on fresh storage; saved en/bg/fa choices remain intact.
4. Create one farm explicitly, choose/name a farmer, plant/harvest, hear audio after a gesture. Close/reopen the
   Mini App: use the remembered farm and keep identity/progress; **no automatic new farm**.
5. Invite a second fixture player through the existing interface. Join using the existing link-opening flow;
   play simultaneously and check both sides see actions. Check personal-link recovery on a fresh test profile.
6. On phones test portrait, supported landscape and a small screen. Pan, pinch-zoom, rotate, tap plots, scroll/open
   Market, farm menu and bottom sheets, close dialogs. Check safe areas/status/header/home bars and RTL.
7. Focus name/chat/form fields to show the real keyboard; verify inputs, sheet close/actions and controls remain
   reachable and recover after closing the keyboard. Repeat after rotation.
8. Background/lock/reopen; switch Wi-Fi/mobile data or briefly disconnect; verify reconnection and authoritative
   state without duplicated actions. Repeat on Desktop after minimization.
9. Temporarily block Telegram API egress in a test environment: the game stays healthy, sanitized retry logs appear,
   and polling recovers. Check token is absent from game responses/browser resources/logs.
10. Stop during a pending poll/rate-limit wait; process exits promptly and saves remain intact. With a separate
    fixture webhook/second poller, verify conflict diagnostics without deletion or tight retry loops.

Do not mark real-device/deployed-HTTPS acceptance passed until actually exercised by a human.

## Troubleshooting

| Symptom | Check |
|---|---|
| Exit 78 at startup | Both variables present, valid BotFather token syntax, HTTPS root origin, `HH_MODE=multi`. No config values are logged. |
| Invalid bot credentials | Correct/rotate the secret via BotFather/secret manager, restart the single poller. Never publish raw request errors. |
| Webhook warning / 409 conflict | Stop other pollers; review existing webhook before intentional removal by its operator. Never delete it blindly. |
| Temporary failure / 429 | Outbound DNS/TLS/connectivity to official Bot API; allow backoff and full `retry_after`. The game should remain available. |
| No button response | Use private chat, correct bot username, `/play`; inspect sanitized bot logs. Three failed sends may have consumed an update. |
| Button opens wrong site or game fails | Verify configured origin, public certificate/proxy and same-origin WSS upgrades; do not add farm keys to the origin. |
| No expansion / clipping | Supported Telegram client/bridge and SDK reachability; actual safe areas and viewport/keyboard events. Ordinary browser remains fallback. |
| Farm absent on another device/browser | Expected separate storage; use the existing private farm recovery/invitation flow. No Telegram shared login is provided. |

Official references: [Bot API](https://core.telegram.org/bots/api),
[getUpdates](https://core.telegram.org/bots/api#getupdates),
[InlineKeyboardButton](https://core.telegram.org/bots/api#inlinekeyboardbutton),
[Mini Apps](https://core.telegram.org/bots/webapps). Consulted for polling offsets/conflicts/rate limits,
private `web_app` restrictions, SDK initialization, stable viewport and safe-area support.
