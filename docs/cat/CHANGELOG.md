# Owner-version changelog

Meaningful product/maintenance milestones, not every Git commit. Exact implementation history remains in Git.
Branch work stays under **Unreleased / pending integration** until an authorized human integrates it into `cat`.

## Unreleased / pending integration

### 2026-12-16 — Publish private SDK-free Docker image

- **Category:** Infrastructure / hosting fix, owner-assigned follow-up on `fix/ghcr-publication`.
- **Change:** Use the owner's supplied checkout/Buildx/GITHUB_TOKEN login/build-and-push workflow directly:
  cat-only, Linux amd64, serialized concurrency, layer cache, `push: true`, only
  `ghcr.io/mirzawho/harvest-hollow:latest`. No clearance flag or custom operational gates.
- **SDK handling:** Keep Dockerfile and SDK source bytes unchanged; exclude the SDK through `.dockerignore`
  before COPY, verify exclusion locally, support the existing same-origin/SRI loader through an operator-local
  read-only file/ConfigMap mount. This is not SDK redistribution clearance or a private-use legal exemption.
- **Status:** Pending human PR integration into cat and actual registry publication verification. No main,
  Kubernetes template, game mechanics or application code changes; no new images/tags or deployment automation.
  Prior gate decisions below are historical, superseded by this explicit owner request. CAT-012/CAT-013 stay open.

### 2026-12-16 — CAT-013 publication-gate evidence review (blocked)

- **Category:** Infrastructure / third-party provenance documentation.
- **Finding:** Confirmed the official Telegram SDK repository's MIT grant at an immutable commit, but its
  56,926-byte SDK is not the 127,770-byte current vendored artifact. Exact-artifact scope clearance is still
  unestablished; no claim that redistribution is prohibited merely because the files differ.
- **Status:** Owner-approved evidence-only blocked follow-up on `docs/ghcr-sdk-clearance` while Issues remain
  disabled. `PUBLICATION_CLEARED` stays false; no SDK replacement, new tags, authentication changes or publication.
  The supplied cat workflow run built/smoke-tested successfully but skipped GHCR login/push.
- **Evidence/next action:** [SDK rights follow-up and publication verification criteria](telegram-sdk.md#cat-013-follow-up-official-mit-source-found-current-artifact-not-cleared).
  Preserve build/smoke/concurrency/stale protections; require permission/notices, human-reviewed integration,
  then verified registry push/digest/source revision before claiming publication. Kubernetes and main unchanged.

### 2026-12-16 — Gated GHCR publication and manual Kubernetes template

- **Category:** Infrastructure / hosting.
- **Change:** Cat-only, SHA-pinned Docker Actions build/load, temporary HTTP/SIGTERM smoke test, layer cache,
  serialized publication and stale-revision rejection. Only `ghcr.io/mirzawho/harvest-hollow:latest`, Linux amd64.
  Registry login/push remain gated off until documented owner clearance of CAT-013 SDK redistribution rights.
- **Deployment:** Root `k8s.yaml`: one Recreate instance, persistent `/data` PVC, optional three-variable Telegram
  Secret, conservative probes, ClusterIP and editable Traefik/TLS Ingress. No automatic deployment or extra bot.
- **Status:** Owner-assigned task on `feat/docker-kubernetes`,
  [draft PR #3](https://github.com/mirzawho/harvest-hollow/pull/3), pending review/integration. Issues remain disabled;
  the owner explicitly approved this task's branch/PR without an Issue. No settings changed.
  CAT-012/CAT-013 remain open; merging prior Telegram PR #2 did not establish release clearance.
- **Operations:** [Hosting guide](../../deploy/cloud.md) covers package public access, domain/TLS prerequisites,
  storage/backups, manual `latest` restarts, single-instance limits and editable resource suggestions.
  Dockerfile, existing CI, gameplay, frontend, localization, persistence and Telegram source are unchanged.

### 2026-12-16 — Restricted-network Telegram configuration and local SDK

- **Category:** Hosting / Telegram integration revision.
- **Change:** Independent `TELEGRAM_BOT_ENDPOINT`, server-only `TELEGRAM_BOT_TOKEN` and
  `TELEGRAM_BOT_MINI_APP_URL`; trusted custom API base-path support with trailing-slash normalization,
  HTTPS/credential validation, redirect rejection and no official-API fallback.
  The old launch-URL setting is retired; see [migration](telegram.md#configuration-migration).
- **Frontend:** Official SDK downloaded unchanged into `public/js/telegram-web-app.js`, loaded conditionally
  from the game origin with existing content versioning and SRI. No startup/build download or CDN fallback.
- **Review status:** Same [draft PR #2](https://github.com/mirzawho/harvest-hollow/pull/2), not integrated.
  Existing CAT-012 viewport blocker remains; SDK redistribution clearance is also pending.
  [Provenance, checksum, terms review, runtime network audit and update procedure](telegram-sdk.md).

### 2026-12-16 — Optional Telegram bot and Mini App launch

- **Category:** Hosting / mobile integration.
- **Change:** Server-only native-fetch bot with private `/start` and `/play`, Persian welcome and configured
  HTTPS inline `web_app` launch button. One entry-lifecycle long-polling loop; abortable retries/rate limits,
  webhook/conflict detection and sanitized diagnostics. Requires multi-farm mode; absent config disables it.
- **Impact:** Existing landing/onboarding, invitations, farmer identity, co-op, en/bg/fa/RTL, game rules and saves
  are reused. Conditional official SDK integration adapts viewport/safe areas without a duplicate frontend,
  Telegram authentication, new dependencies or automatic deployment.
- **Reference:** Explicit owner feature assignment (2026-12-16), `feat/telegram-mini-app`,
  [draft PR #2](https://github.com/mirzawho/harvest-hollow/pull/2);
  [setup, security, deployment and manual acceptance](telegram.md). No Issue: repository Issues are disabled.
- **Coverage:** Mocked API/lifecycle/frontend tests and Chrome bridge emulation are distinct from real Telegram
  devices. Real-bot/deployed-HTTPS iOS, Android and Desktop acceptance remains pending; actual test evidence
  and unresolved baseline failures belong in the feature PR.

### 2026-12-16 — Repository-based agentic development

- **Category:** Infrastructure / documentation.
- **Change:** Shared agent entry point and Claude import; five focused skills; Issue-to-PR/security protocols;
  project knowledge/decision records; task/PR templates; status/classification labels and Linux Node 24 CI.
- **Impact:** Future assigned tasks can recover context, validate changes and deliver to `cat` under human control;
  no game rules, Harvey runtime, assets, saves or dependencies changed. Issues must be enabled by the owner
  before the Issue-driven loop can operate. Branch protections also require owner action.
- **Reference:** Owner's bootstrap mission (2026-12-16); `chore/agentic-bootstrap`;
  [PR #1](https://github.com/mirzawho/harvest-hollow/pull/1);
  initial infrastructure commit `29c5b38d678fffac89b557fe20c75682080e2c3c`.

## Existing customization (already in the frozen baseline)

### 2026-12-16 — Persian language and native RTL

- **Category:** Localization / UI.
- **Change:** Added Persian catalogs/content overlays and language controls; devices without a valid saved preference
  start in Persian regardless of browser language. Saved `hh.lang` choices en/bg/fa remain valid. English stays
  source/fallback. Native RTL is scoped to interface layouts and mixed-direction text, not a mirrored 3D world.
  Locale helpers present Persian numbers and `fa-IR` dates; farm scheduler/timestamps stay unchanged.
  Self-hosted Vazirmatn v33.003 variable WOFF2 includes its SIL OFL notice.
- **Impact:** Persian-first onboarding and localized desktop/touch UI while preserving existing language preferences,
  world coordinates, camera behavior, economy and saves. Player-written text, original branding and provider replies
  are not translated automatically. Harvey's en/bg mod schema remains unchanged; custom names need an explicit fa
  overlay or use English fallback.
- **Evidence:** Verified commit
  [`f624887440d46c65ba8c3493c0121bbc06759d69`](https://github.com/mirzawho/harvest-hollow/commit/f624887440d46c65ba8c3493c0121bbc06759d69)
  changes 119 files, including catalogs, UI/RTL CSS, fonts/notices, formatters, server language acceptance,
  tests, browser tools and documentation. Checked against `public/js/i18n/core.js`, `public/css/rtl.css`,
  [localization](../localization.md), [glossary](../localization-fa-glossary.md) and [QA](../localization-fa-qa.md).
- **Coverage limits:** QA reports key/placeholder parity, browser scenarios and screenshots, but this is not independent
  verification of every translation/gameplay scenario. Historical full-suite 11 failures and co-op 98/99 remain
  explicitly non-green reports; physical phones/Safari were not covered. See [KNOWN-ISSUES](KNOWN-ISSUES.md).
- **Issue/PR:** No associated Issue/PR was found during initial GitHub inspection; Issues were disabled.
  Both `main` and `cat` pointed at this commit at bootstrap start. `main` is therefore not untouched upstream.
