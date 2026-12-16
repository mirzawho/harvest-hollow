# Project overview

Initial source verification: **`f624887440d46c65ba8c3493c0121bbc06759d69`**, 2026-12-16.
The bootstrap branch adds development infrastructure, not game behavior. Treat its pending changes as unintegrated
until the human merges the PR. Test execution evidence is in [KNOWN-ISSUES](KNOWN-ISSUES.md).

## What exists

A real-time 3D browser farming game (in-game brand Harness Hollow), tuned primarily for two farmers on one shared
farm. Solo mode is available; configurable slots are bounded by content's player-slot definitions.
Single mode serves one farm; `HH_MODE=multi` hosts separate private farms with invitation/personal links.
The repository owner has not claimed ownership of the original public hosted service advertised in the README.

Verified content maps at the revision above contain 25 crops, 16 trees, 12 animal types/homes, 18 workshops,
131 recipes **plus 5 feeds** (the README's 136 includes feed recipes), 115 decor pieces, 64 quests, 68 live ribbons,
12 collections, 24 Town Projects and 40 furnishings. `shared/content/index.js` gates content at `MILESTONE = 'M2'`;
festival definitions exist but are not live. Definition presence is not proof every scenario has been playtested.

The main loop is plant/grow/harvest → feed animals or process goods in timed queues → sell/fill orders/complete
goals → coins and XP → unlock content, land and upgrades. Trees age with harvests; animals can produce/breed;
level-ups finish growing crops/trees/animals, not workshop queues. Shared coins, Acorns, barn/overflow, land and
farm XP coexist with personal XP, Hearts, appearance and pets. Longer-term systems include Mabel's orders,
quests/letters, mastery/ribbons, Fair/league, barge, restoration, village projects, fishing and interiors.
The [GDD](../GDD.md) contains detailed design; source/tests determine actual behavior.

## Stack and module map

ES modules, plain JavaScript; Node **24** (`.nvmrc`, engine `>=24`); Express 5, `ws` 8, Three.js 0.186.
`node:test` handles unit/integration tests; `puppeteer-core` and axe-core support browser/a11y tools.
There is **no application bundler/build step**. The server serves browser modules through an import map and
content-versioned static assets.

| Location | Responsibility / useful entry points |
|---|---|
| `shared/content/` | Validated content tables, authored inputs, economy config, content hash and live milestone |
| `shared/rules/` | Pure action registry/runner (`index.js`), `Tx`, state validation, economy, RNG, calendar, progress, system actions |
| `shared/net/` | Message schemas, IDs, clock estimation, interpolation and network constants |
| `server/index.js`, `app.js` | Startup, farm loading, lifecycle and HTTP/WebSocket wiring |
| `server/telegram/`, `public/js/telegram.js`, `public/css/telegram.css` | Optional entry-only bot polling through a configured trusted HTTPS Bot API and independent Mini App launch URL; feature branch pending integration, see [Telegram](telegram.md) |
| `public/js/telegram-web-app.js` | Source checkout SDK, excluded from Docker images; optional local deployment mount retains same-origin versioning/SRI without runtime downloads; [provenance/rights](telegram-sdk.md) |
| `server/engine.js` | Ordered authoritative actions, journaling, versioned deltas, deduplication and replay |
| `server/sessions.js`, `router.js`, `presence.js`, `together.js`, `outbox.js` | Authentication/session dispatch, cosmetic presence and co-op observations, transport batching |
| `server/persist.js`, `migrations.js`, `scheduler.js` | Save durability/recovery, schema/backfill and due system actions/snapshots |
| `server/multi.js`, `farms.js`, `farm-sessions.js`, `farm-host.js`, `farm-worker.js` | Multi-farm routing/keys/retention and per-farm contexts; modded farms use isolated workers |
| `public/js/main.js`, `net/`, `game/` | Browser boot, identity/socket, predicted state, input/controller/camera interactions |
| `public/js/render/` | Three.js WebGL rendering, batching/instancing, models, quality tiers and frame pacing |
| `public/js/ui/`, `public/css/`, `public/js/i18n/` | DOM panels, responsive/RTL layout, catalogs and locale formatting |
| `shared/mod/`, `server/mods/`, `server/agent/`, `server/harness/`, `server/telemetry/` | Existing Harvey data-mod validation/runtime/providers/opt-in sharing; **not** development-agent infrastructure |
| `tools/` | Economy model/generator/simulators, asset tools, browser gates and performance/screenshot tools |
| `test/` | Node unit/integration/invariant/regression tests, fixtures and isolated server helpers |
| `deploy/`, `Dockerfile`, `k8s.yaml` | Hosting guide, existing image and editable single-instance Kubernetes/Traefik template; manual deployment only |

## Authority and synchronization

```mermaid
flowchart LR
  I[Player intent] --> C[Browser SyncStore]
  R[Pure shared rules + generated content] --> C
  R --> E[Authoritative server Engine]
  C -- intent / seq --> E
  S[Scheduler system actions] --> E
  E --> J[Action journal before broadcast]
  J --> D[Versioned authoritative delta]
  D --> C
  C --> U[Undo pending / apply delta / replay]
  U --> V[DOM UI + Three.js world]
  J --> P[Atomic snapshot + backups]
```

Rules use `makeCtx`: injected server epoch time, actor, IDs, server-observed facts and deterministic seeded RNG.
`check` validates; `apply` writes only through `Tx`; exceptions roll back atomically. Sort state-map traversal when
order matters; integer/basis-point math preserves cross-runtime outcomes. Bump `RULES_VERSION` when outcomes change.

The server serializes actions, runs due system actions, validates intents and appends accepted actions before
broadcasting deltas; an append failure rolls back. Clients predict using those same rules, then rewind pending
actions/apply authoritative changes/replay once per incoming batch. Reconnect receives a fresh welcome;
dedupe, rejections and version gaps are handled explicitly. Celebrations wait for confirmation.
Presence is cosmetic, relayed at 15 Hz, not an authority for inventory/currency; co-op facts needed by rules are
observed/journaled by the server. Preserve real concurrent-action and restart behavior, not just single-client UI.

## Economy and content pipeline

`tools/economy-model.mjs` defines derived prices/timers/XP and progression. `tools/gen-content.mjs` combines its
JSON/Markdown with authored inputs into generated `shared/content/` tables. Inspect file headers: not every content
module is generated. Change inputs/model then regenerate; keep content IDs stable.
Rules use transaction-based economy/inventory/overflow helpers and confirmation/reservation safeguards.
Optional watering, production inputs, rewards and capacity must remain deterministic and replayable.

`econ-sim --checks` validates the simplified economy model (including later-level modeling);
**`real-sim --checks` is the real-rule L1–25 pacing gate**, not interchangeable with the simplified simulation.
See [GDD §4 and Appendix E](../GDD.md), [economy critique](../design/critique-economy.md) and tool headers.

## Persistence and compatibility

`shared/rules/state.js` currently uses **schema 2**. Per-farm snapshots contain
`{schema, savedAt, version, state, server}`; `server` is private sidecar data and is never replicated.
`farm.journal.jsonl` records accepted intents and replay context, including hashes/mod overlay where applicable.
Atomic snapshots, rotated journal cuts/archive and compressed backups support recovery.
Journal writes precede broadcast but disk sync is periodic (about one second), not a claim of zero data loss
under every power failure.

Load sequence in `server/app.js`: load/recover → pre-migration copy if needed → ordered migration → additive shallow
backfill → journal replay → starter backfill → validation/catch-up and snapshot. Replay failures quarantine evidence
and normally refuse boot; do not use `HH_REPLAY_ANYWAY` on user data as a testing shortcut.
`migrations.js` does not recursively fill arbitrary nested objects. Old-save/replay tests are needed for new fields.
Timezone comes from the save; explicit `HH_TZ` can change scheduling. Localized dates must not change it.

Default saves are gitignored `data/`; dev uses `data-dev/`; tests must use temporary fixtures, never either real save.
Multi mode stores each farm separately, unloads idle contexts and sweeps unvisited farms (default retention 7 days).
One server instance/volume is required: do not horizontally replicate in-memory authoritative farm state.

## Rendering, assets and localization

Three.js WebGL rendering uses batched/instanced geometry, quality/device tiers, lazy packs, LOD and demand-based frame
pacing. `test/integrate.eager-graph.test.js` enforces startup transfer ceilings with very little code-only headroom.
Asset outputs (GLBs/manifest/icons/audio/fonts) are committed; ordinary startup/CI does not regenerate them.
`tools/build-assets.mjs` needs excluded `assets-src/` packs and separate opt-in conversion tooling (`HH_ASSET_TOOLS`);
`make-icons.mjs` and `make-sfx.mjs` are related tools. Do not add their heavy dependencies for a normal task.
Keep [asset credits](../../public/assets/models/CREDITS.md), music credits and font OFL notices.

English is the source/fallback; Bulgarian/Persian catalogs and names/text overlays load lazily.
`public/js/i18n/core.js` owns language metadata and `hh.lang`. Fresh devices default to `fa`; valid saved en/bg/fa
choices survive. Use `t`/`tn`/`tNodes`, content helpers and locale formatters; maintain key/placeholder parity.
Persian uses self-hosted Vazirmatn and UI-scoped RTL, `fa-IR` numbers and display dates. World coordinates, camera,
controls, protocol, timestamps and economy remain unchanged. Player text/provider replies are not translated;
Harvey's generated mod schema remains en/bg with English fallback. See [localization](../localization.md),
[glossary](../localization-fa-glossary.md) and [historical QA](../localization-fa-qa.md).

## Development and validation

```sh
npm ci
npm run dev
npm test
node tools/gen-content.mjs --check
node tools/econ-sim.mjs --checks
node tools/real-sim.mjs --checks
npm run test:e2e -- --port 3310
node tools/e2e-mobile.mjs
node tools/e2e-fa.mjs
node tools/i18n-shots.mjs --lang fa --device all
npm run shot
```

`npm start` serves port 3300 and writes the configured save. `npm run dev` sets `HH_DEV=1`, watches files and uses
`data-dev/`; bind manual test servers to loopback and isolate their data. Never enable dev routes in production.
Browser tools require separately installed Chrome and often `CHROME`; they create their own fixture server.
See [game-testing](../../.agents/skills/game-testing/SKILL.md) for port/output/isolation prerequisites and test selection.
CI uses Linux Node 24, locked dependencies, economy checks and the full Node suite, with no deployment/secrets.
The separate cat-only Docker workflow uses the owner's standard checkout/Buildx/GITHUB_TOKEN login/build-push
sequence for `linux/amd64`, publishing only `ghcr.io/mirzawho/harvest-hollow:latest`. `.dockerignore` excludes the
Telegram SDK; its redistribution clearance (CAT-013) remains separate, not a workflow gate.
The package is intended to remain private. Availability requires actual cat push/digest and authorized pull evidence.
GHCR access,
manual rollout/restart, PVC/backup and Telegram Secret prerequisites are in [cloud hosting](../../deploy/cloud.md).

## Security-sensitive surfaces

Inspect session/key/invite handling, Origin checks, rate limits, private sidecars, HTTP uploads, dev/admin routes,
save recovery, worker boundaries, Harvey OAuth/provider execution/sandbox and telemetry before related work.
Private links, tokens, player text and local logs must not appear in public evidence.
Harvey is existing application functionality: this bootstrap neither changes it nor grants permission to use
real sign-ins/production services. Read [SECURITY](../../.agents/SECURITY.md) and [PRIVACY](../../PRIVACY.md).

## Documentation discrepancies and reading limits

| Historical statement | Verified current interpretation |
|---|---|
| Technical research was “final” for 4–6 build agents; refers to external checkouts and missing `docs/agent-notes/` / `docs/agent-briefs/` | Historical build organization, not current workflow or permission to access personal files; use repository source/tests and this infrastructure |
| Architecture example has `wallet.gems`, Savings Jars, watering yield multiplier, 24-hour dedupe and per-delta rebase | Actual code uses Acorns, Wishlist/keep safeguards, time-based watering, 7-day `CID_TTL_MS` and batched rebase; read GDD Appendix F and current implementation |
| GDD overview says LAN-only / English default; older section headings list smaller content totals | Later hosted/Persian amendments and code supersede those portions; runtime counts above include later content waves |
| GDD introductory pacing claim suggests every claim follows `econ-sim` | Appendix E and simulator headers distinguish simplified-model versus real-rule pacing |
| `docs/game-features.md`, `game-mechanics.md`, `mod-guide.md` reference `docs/catalog/` absent in checkout | Harvey job workspaces generate catalogs via `server/agent/workspace.js`; these are mod-assistant guides, not a standalone development runtime |
| README/PRIVACY include upstream hosted service and upstream attribution | Preserve legitimate attribution/service references; owner-specific contribution links target this fork; no claim this owner operates that service |
| Historical QA says 3,030 passing / 11 failing and co-op 98/99 | Historical measurements only; see KNOWN-ISSUES for fresh evidence and outstanding coverage |

Do not import upstream schedules/audience/approvals as new owner decisions, nor “fix” discrepancies by silently
changing gameplay. Use [VISION](VISION.md) and approved Issues/decisions for intent.
