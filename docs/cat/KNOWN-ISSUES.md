# Known issues and validation baseline

**Current publication approach (pending integration):** the owner-requested `fix/ghcr-publication` removes the
clearance workflow gate and excludes the SDK artifact from Docker's build context instead. CAT-013 remains an
SDK redistribution limitation, not a blocker for the SDK-free image. Earlier gated-run entries below are
historical. The workflow now matches the owner's minimal standard template. The GHCR package is intended to
remain **Private**; confirm the actual registry digest with an authorized pull after human integration.
See [current operation](../../deploy/cloud.md#github-actions-publication).

Source baseline: `f624887440d46c65ba8c3493c0121bbc06759d69`, inspected 2026-12-16.
Do not silently fix unrelated defects here or treat a documented failure as passed.
No linked GitHub Issues were available at inspection: the repository's Issues feature was disabled.
Add actual Issue links when the owner enables and assigns follow-up work; do not invent Issue numbers.

## Historical localization QA (not a fresh test result)

[Persian QA](../localization-fa-qa.md) explicitly records **3,055 tests: 3,030 passed, 14 skipped, 11 failed**.
It attributes eight failures to GNU `script` PTY assumptions, one to macOS symlink permissions, one to Linux
`/proc/self/fd` and one to telemetry path redaction. It also reports localization/startup 60/60 and front-door
checks 38/38, plus Persian browser checks/screenshots. Those claims are historical evidence, not a new audit of
every translation or scenario.

Its isolated co-op browser run was **98 passing checks out of 99**, not green: zero-warning failed on two
state-version-gap resync warnings around fixture/restart transitions. No skipped gameplay checks or page/console
errors were reported. Preserve the distinction between that warning failure and actual state corruption.

## Tracked limitations

| ID | Description / affected system | Environment | Status and evidence | Reproduced in bootstrap? |
|---|---|---|---|---|
| CAT-001 | Claude login PTY tests assume GNU `script -qfec`; macOS/BSD `script` differs | macOS Node test suite; Linux assumptions | Open portability limitation, eight historical failures; `test/agent.claude.test.js`, `server/agent/providers/claude.js` and Persian QA | Yes: six Claude-provider tests, agent E2E and first-run H4 failed in both partial local runs |
| CAT-002 | Sandbox symlink assertion differs on macOS (historical QA describes symlink permissions) | macOS filesystem / runtime | Open environment-sensitive failure; `test/agent.tools.test.js`: expected changed paths include `mod/link`, actual list omits it. Exact cause is not established here; do not infer an exploitable escape from this alone | Failed in partial Node 26 run; passed in isolated Node 24 run. Historical problem not universally resolved |
| CAT-003 | Snapshot/file-descriptor probe uses Linux `/proc/self/fd` | macOS (no Linux procfs) | Open test-portability problem; `test/server.qa2.test.js` SV-02 snapshot test | Yes, isolated Node 24 run: ENOENT |
| CAT-004 | Telemetry redaction misses some macOS path forms | macOS path inputs in telemetry tests | Open application privacy limitation, not merely a platform-specific missing executable; `test/telemetry.sender.test.js`, historical Persian QA. Keep raw diagnostics private | Yes, isolated Node 24 run: assertion `no path` fails |
| CAT-005 | Co-op gate reports version-gap resync warnings near fixture/restart transitions | Historical isolated Chrome two-client run | Open, cause not fully established; `tools/e2e-coop.mjs`, QA 98/99. Do not suppress warnings or call it green | No; browser co-op not rerun for documentation-only bootstrap |
| CAT-006 | Extremely small code-only eager-JS transfer headroom | Historical Node gzip measurement / cold boot | Risk, not a reproduced performance regression; QA: 2054.697266 KiB total / ceiling 2056.510, 1313.570313 KiB code-only / ceiling 1313.580. Enforced by `test/integrate.eager-graph.test.js` | Linux full-suite budget tests pass; no ceiling changed |
| CAT-007 | Browser/device coverage incomplete; concurrent forced SwiftShader stalled past runs | Historical macOS Chrome / device emulation | Coverage/environment limitation; QA used a temporary native-GPU launcher, not changed assertions. Emulation does not establish Safari or physical-phone behavior | No browser/device or human playtest rerun |
| CAT-008 | User text, provider replies and generated mod content are not automatically Persian | All clients; Harvey mod schema en/bg | Documented localization limit, not automatically a defect; core fallback and `docs/localization.md` confirm it. Original artwork remains unchanged | Source/document inspection only |
| CAT-009 | Issue-driven workflow cannot accept tasks while Issues are disabled; branches lack protection | GitHub repository at bootstrap inspection | Administrative blocker: `has_issues=false`, no rulesets, protection API says not protected for main/cat. Default is already cat. Owner authorization required; no settings changed | Yes, GitHub API inspection |
| CAT-010 | Lockfile dependencies have published advisories | Existing dependency tree, 2026-12-16 npm audit | Open dependency-maintenance finding: 6 affected packages (5 high, 1 moderate), including transitive findings. `body-parser`, `ws`, `qs`, `puppeteer-core`, `chromium-bidi`, `zod`. Audit count is not six independently demonstrated exploits | Yes, `npm ci` and `npm audit --json`; no automatic fix/dependency changes |
| CAT-011 | Additional timeouts, transient UI-state and performance assertions failed during concurrent local full-suite/model runs | macOS Node 24.24.0 / 26.13.0, partial interrupted runs | Open/untriaged environmental observation, **not** an approved baseline exemption or established new code regression. Same game source passes the full Linux suite. Exact identifiers below; needs a separately assigned focused follow-up if relevant | Yes, during partial local runs; not exhaustively isolated |

All rows currently have **no linked Issue**. Administrative and audit observations can change; recheck rather than
treating this table as live GitHub state. Vulnerability assessment/remediation needs a separately scoped task;
do not publish private data or exploit details in a public Issue.

## Fresh bootstrap execution (2026-12-16)

### Completed Linux baseline

[CI run 49823171583](https://github.com/mirzawho/harvest-hollow/actions/runs/49823171583) on bootstrap commit
`29c5b38d678fffac89b557fe20c75682080e2c3c`: **success**, Ubuntu 24.04, Node **24.22.3**, npm 11.19.1.
`npm ci`, generated-content check and **23/23** economy checks passed. The unmodified full `npm test` suite
completed in 182.403 seconds: **3,055 tests, 3,041 passed, 14 skipped, 0 failed, 0 cancelled**.
This establishes a Linux baseline, not a fix for macOS limitations or proof of browser/physical-device coverage.
The skipped tests are existing skips, not bootstrap additions. No assertions or performance ceilings changed.

### Local macOS attempts (incomplete, not green baselines)

`npm ci` passed; the pre-existing user lockfile edit remains outside bootstrap commits.
`node tools/gen-content.mjs --check` and `node tools/i18n-scan.mjs` passed without application edits.
`node tools/econ-sim.mjs --checks` passed **23/23** on Node 26.13.0 in 704.1 seconds.

Two full-suite attempts ran concurrently for part of the inspection and were explicitly stopped after prolonged
execution, once the completed Linux baseline was available. Local raw output is retained privately, not attached.
Runner summaries after interruption:

| Runtime / command | Passed | Failed | Cancelled | Skipped | Reported tests | Duration |
|---|---|---|---|---|---|---|
| Node 26.13.0, `npm test` | 2,290 | 15 | 85 | 12 | 2,402 | 1625.656 s |
| Node 24.24.0, equivalent package test runner (`node --test --test-concurrency=4 "test/**/*.test.js"`) | 1,270 | 12 | 211 | 12 | 1,505 | 1216.110 s |

**Reported totals are partial:** queued files/subtests cancelled by termination are not completed tests and these
counts cannot be compared directly with the full 3,055-test historical report. Do not report either attempt as
reproducing exactly the historical 11 failures.

Observed CAT-001 identifiers (both local runtimes):
- `test/agent.claude.test.js`: `sign-in relay: the binary's own login under a pseudo-terminal; only its URL goes out,
  only the code goes in`; `two sign-in starts at once share one login process (the check and the claim are one step)`;
  `a run: restricted flags, our MCP bridge, settings, clean env; the bridge reaches the farm's validator`;
  `runs that break the sandbox or lose the sign-in end honestly`; `cancel kills the agent process group`;
  `our code never reads inside a farmer's private Claude folders; sign-out removes them`.
- `test/agent.e2e.test.js`: `Claude Code (a fake binary) end to end in a real server: relayed sign-in, MCP bridge on
  the real port, applied`.
- `test/rel-harvey.firstrun.test.js`: `H4: cancelling a waiting Claude Code sign-in kills its login process;
  a new start spawns a fresh one`.

Additional actual failures, **not automatically attributed to the historical baseline**:
- Node 26: `test/agent.runtime.test.js` — `one job per farm: a second start is 409 BUSY with the current job;
  only the asker applies` (ready timeout); `test/agent.tools.test.js` — `sandbox: a change outside mod/ and
  summary.json is caught; the clean env carries no server setting` (symlink list differs).
- Node 26: `test/rel-harvey.honesty.test.js` H9 (still validating instead of ready);
  `test/rel-harvey.r2-server.test.js` H2-03 (`INVALID`); `test/render-qa2.test.js` RD-08 (texture timing);
  `test/rules.economy.perf.test.js` — `every common action applies in well under 1 ms on a late-game farm`
  (harvest median 4.259 ms).
- Node 24: `test/agent.race.test.js` — `a start refused after the claim (not signed in) frees the slot and the rate
  count again`; `"ask for changes" twice at once runs one round; an apply that arrives meanwhile is refused`
  (both ready timeouts); `test/protocol.test.js` — `server: the act bucket answers RATE when flooded` (message timeout).
- Both: `test/rel-harvey.r3-ui.test.js` H3-08 (expected temporary signed-in text was already replaced).

Interrupted files/children are cancellations, not independently established application failures.
No application code was changed to investigate or hide these outcomes. Causality of extra timing failures was
not established; a dedicated portability/stability task is preferable to expanding bootstrap into game debugging.

### Isolated macOS follow-up

After stopping the concurrent full-suite attempts, Node 24.24.0 ran:

```sh
node --test --test-concurrency=1 test/agent.tools.test.js test/server.qa2.test.js test/telemetry.sender.test.js test/integrate.eager-graph.test.js
```

Completed in **56.444 seconds: 39 tests, 36 passed, 2 failed, 1 skipped, 0 cancelled**.
Exact failures:
- `test/server.qa2.test.js`: `SV-02: the snapshot cut never fdatasyncs on the event loop; the cut file is complete
  and its fd is closed` — Linux descriptor probe returns ENOENT on macOS.
- `test/telemetry.sender.test.js`: `telemetry: a payload never carries a credential, an account, a farm id,
  a pid, a name field or a path` — `no path` assertion fails; raw path contents were not published.

The sandbox test and both eager-graph budget tests passed in this isolated Node 24 run.
This does not convert the interrupted full suites into completed runs or resolve Node 26/historical symlink behavior.

### Infrastructure checks and unexecuted gates

Required-file and relative Markdown-link validation, all five skill names/YAML headers, the Claude single import,
all five GitHub YAML files, task fields, cat-only unprivileged CI triggers, timeout, action SHA pins,
`git diff --check`, staged scope and credential/private-path inspection passed.
The simulated Issue #12 walkthrough and requested failure cases are documented in
[WORKFLOW](../../.agents/WORKFLOW.md#bootstrap-walkthrough-and-failure-case-validation).

Browser co-op/mobile/Persian screenshots, real-rule pacing and human gameplay tests are **not executed** in this
infrastructure-only change. No claim is made that historical co-op warnings or platform-specific problems are fixed.
The minimal CI keeps failures visible; the owner should require its check only after confirming a reliable baseline.

## Telegram feature validation (2026-12-16)

Feature branch `feat/telegram-mini-app`, based on `4433180`;
[draft PR #2](https://github.com/mirzawho/harvest-hollow/pull/2), pending integration, not a baseline exemption.

- **CAT-012 — Mini App stable-viewport shrink is ineffective (open, delivery blocker).**
  `tools/e2e-telegram.mjs` in local headless Chrome/mobile emulation with the official SDK request mocked,
  Node 24.18.0 on macOS: nine checks pass, then
  `stable Telegram viewport resizes canvas and HUD together` fails. The adapter publishes `430px`, the fixture
  bridge reports 430, the Telegram class/stylesheet are present and UI scale is 1, but canvas and HUD bounding
  heights remain 844px. This is a feature validation failure, not a known baseline exception. Three evidence-driven
  attempts reached the workflow retry limit; further debugging is stopped pending owner direction.
  Inspect effective canvas/HUD sizing (including existing inline sizing) against `public/css/telegram.css`,
  then rerun the browser gate before claiming keyboard/viewport acceptance. Unit mocks do not establish layout.
  Later landscape/invitation/replication/reconnect/device steps were not executed. Real Telegram is untested.
- Feature-focused API/config/lifecycle/frontend/budget/preload/asset routing plus isolated renderer tests:
  **64 passed, 0 failed**. The earlier newly introduced preload-order and asset-URL scan failures were corrected,
  with unchanged assertions/budgets. The isolated `render-world.qa2` timing test passed after failing in the first
  full run; that observation does not by itself establish the cause of the concurrent full-run failure.
- First feature full macOS suite: **3,102 tests, 3,075 passed, 13 failed, 14 skipped, 0 cancelled**.
  Failures included the corrected two integration regressions, the renderer timing assertion above, and existing
  CAT-001/CAT-003/CAT-004 identifiers (eight PTY-provider tests, the Linux descriptor probe, telemetry path redaction).
  No unrelated portability/privacy fixes or assertion changes are included.
- Final feature full macOS rerun, same Node 24.18.0: **3,103 tests, 3,079 passed, 10 failed, 14 skipped,
  0 cancelled**, 121.188 seconds. Only the existing documented CAT-001/CAT-003/CAT-004 identifiers fail:
  six `agent.claude.test.js` tests, `agent.e2e.test.js` Claude fake-binary flow, `rel-harvey.firstrun.test.js`
  H4, `server.qa2.test.js` SV-02 and `telemetry.sender.test.js` privacy payload assertion.
  Preload, asset routing, renderer timing and all Telegram tests pass in this rerun. This is still a **failed**
  full suite, not “passed with exceptions”; Linux and physical-device results cannot be inferred from it.
- Ordinary single-mode `npm run shot` (Telegram/helper/telemetry disabled, isolated fixture data): returned success
  with zero reported errors and one reviewed screenshot of the existing boot curtain. It is not evidence of
  completed gameplay or a real Telegram WebView. The localization literal scan and changed-document link checks pass.

### Restricted-network Telegram revision (2026-12-16)

Same draft PR #2, revision based on `eeee0d4`; not integrated. The three-variable custom API / independent
game URL refactor and self-hosted SDK do not change the existing CAT-012 layout code. That full gameplay
browser gate was not retried as part of this configuration/SDK task; its assertion remains in place.

- Final focused custom API/config/lifecycle/frontend/local SDK serving + startup/preload/asset-routing,
  asset-page/localization-scan and isolated renderer checks: **96 passed, 0 failed, 0 skipped**,
  Node 24.18.0/macOS. Assertions and performance ceilings remain unchanged.
- `tools/e2e-telegram-sdk.mjs`: **14/14 checks passed**, Chrome 159.0.8154.107, actual unchanged vendored SDK,
  mocked native host only, external browser requests blocked. Verified ordinary browser/no SDK request,
  local SDK byte identity/SRI/initialization order on landing/game-gate/privacy, and no external fallback.
  This is neither physical-device acceptance nor a full gameplay/invitation/reconnect test.
- **CAT-013 — Vendored SDK redistribution permission unresolved (open, integration/release blocker).**
  The official HTTPS JavaScript artifact was successfully downloaded and syntax/checksum verified, with all
  original bytes retained. It has no embedded license/copyright notice; a standalone redistribution grant
  was not established from reviewed official documentation/Bot Platform terms. Do not relabel it as project MIT.
  The owner must confirm/obtain applicable permission and required notices before integration/release.
  [Exact source, checksum, terms review and update procedure](telegram-sdk.md).
- First refactor full run: **3,122 tests, 3,095 passed, 13 failed, 14 skipped, 0 cancelled**, 204.069 seconds.
  Besides existing portability/privacy identifiers and the intermittent renderer timing assertion, two new
  integration failures were found: literal scanning of five unchanged upstream defaults/errors, and the
  self-served page's broad `integrity`-word guard matching SDK metadata. SDK hash metadata now uses `data-sha256`
  (the dynamically loaded script still has SRI). The existing exact-string allowlist classifies only those five
  immutable vendor literals, with a new test restricting that set; no authored UI exception, scanner exclusion,
  SDK modification or weakened assertion/budget. Those guards pass in the final focused run.
- Final full macOS run on source revision `2231d0b`: **3,123 tests, 3,099 passed, 10 failed, 14 skipped,
  0 cancelled**, 288.218 seconds. Failures match CAT-001/CAT-003/CAT-004: six Claude PTY provider cases,
  the Claude fake-binary E2E, first-run H4, SV-02 Linux descriptor probe and telemetry path-redaction assertion.
  The newly introduced integration mismatches and renderer timing assertion pass in this final run.
  It is still a failed macOS run, not a pass with exceptions.
- [CI run 49839648314](https://github.com/mirzawho/harvest-hollow/actions/runs/49839648314) on `2231d0b`:
  **success**, Ubuntu 24.04 / Node **24.22.3**. Locked install, generated-content check, economy-model check
  and full `npm test` passed. Full suite: **3,123 tests, 3,109 passed, 0 failed, 14 skipped, 0 cancelled**,
  134.121 seconds. This establishes this revision's Linux validation, not native-device acceptance,
  resolution of macOS failures or clearance of CAT-012/CAT-013.

## Docker publication / Kubernetes template (2026-12-16, pending integration)

[Draft PR #3](https://github.com/mirzawho/harvest-hollow/pull/3), `feat/docker-kubernetes`.

- Latest `cat` inspected at `6a67955`: Telegram PR #2 was merged, but CAT-012 and CAT-013 remain documented
  and unresolved. Merge is not proof of viewport acceptance or SDK redistribution permission.
- The new Docker workflow builds/tests but **does not log in or push** while committed
  `PUBLICATION_CLEARED` is `"false"`. CAT-013 applies even when Telegram is disabled because `COPY public`
  includes the SDK. Required owner permission/evidence/notices and reviewed gate change:
  [current publication handling](../../deploy/cloud.md#github-actions-publication).
- GHCR inspection: authenticated package metadata returned HTTP 404; anonymous pull-token request returned
  HTTP 403. Package existence/repository linkage/public access are not established. No image publication,
  successful anonymous pull or real-cluster deployment is claimed. Visibility/access changes require owner
  administrative authorization; [manual checks](../../deploy/cloud.md#ghcr-visibility-and-access-manual-owner-action).
- The Kubernetes template is not cluster acceptance: default storage, amd64 scheduling, Traefik, cert-manager
  or operator-provided TLS, DNS, trusted proxy topology and real WSS/Telegram connectivity require operator
  verification. Probes inspect HTTP status, not per-farm JSON health or polling-loop health.
- Task validation on macOS, Node **24.24.0**, unchanged application source from `6a67955`:
  - `npm test`: **3,123 tests, 3,099 passed, 10 failed, 14 skipped, 0 cancelled**, 115.590 seconds.
    Failed identifiers match documented CAT-001/CAT-003/CAT-004: six Claude PTY cases in
    `agent.claude.test.js`, Claude fake-binary `agent.e2e.test.js`, first-run H4, SV-02 and telemetry `no path`.
    This is still a failed full run, not a passed baseline. No tests/assertions/budgets changed.
  - `node --test test/server.multi.test.js test/telegram.test.js test/telegram.sdk.test.js test/config.test.js`:
    **79 passed, 0 failed/skipped/cancelled**.
  - Actionlint **1.7.11** passed (`-shellcheck=`; ShellCheck unavailable); kubeconform **0.7.0** strict
    Kubernetes **1.31.0** schemas: **5 valid, 0 invalid/errors/skipped**. YAML parsing plus explicit
    cat-only/gate/single-tag and namespace/selector/port/PVC/probe/Secret/Ingress invariants passed.
  - Local Docker build of the unchanged root Dockerfile passed with the exact image reference; image inspection
    confirmed **linux/amd64**. Local Buildx was unavailable, so the build used `DOCKER_BUILDKIT=0`; this does
    not claim GitHub Buildx/cache execution. Official action pins were verified against upstream refs/commits.
  - Temporary container/fresh volume: HTTP 200 with `ok:true`, multi mode and dev off; `/data` uid 1000 and PID 1
    uid 1000; all Telegram variables absent; local `.env`, Git, saves, tests and deployment files not copied;
    SDK provenance notice retained. SIGTERM stop within 30 seconds exited **0**, no OOM. Fixture container
    and volume removed. No real credentials/providers/player data were used.

## CAT-013 publication follow-up (2026-12-16, pending integration)

- Run [49878517361](https://github.com/mirzawho/harvest-hollow/actions/runs/49878517361) on `cat` `7f80410`:
  actual hosted Docker build, HTTP/SIGTERM smoke and stale-revision check succeeded; GHCR login and push were
  skipped because `PUBLICATION_CLEARED` is `"false"`. This is an intentional gate, not a failed registry login.
- Official `TelegramMessenger/TGMiniAppsJsSDK` commit `e086c60734519ff816c3af5cf95def3edd7d12fc`
  contains an MIT grant, copyright 2022 Telegram Messenger. Its **56,926-byte** SDK differs from the
  **127,770-byte** vendored CDN SDK. Direct byte/hash comparison does not connect that grant to the newer
  artifact; neither is the mismatch alone a finding that redistribution is prohibited.
  [Immutable primary sources, hashes, license conditions and evidence boundary](telegram-sdk.md#cat-013-follow-up-official-mit-source-found-current-artifact-not-cleared).
- **CAT-013 remains open.** Owner chose an evidence-only blocked PR; workflow gate and SDK code remain unchanged.
  Required: attributable permission/license-scope evidence for the current artifact and required notices before
  a reviewed gate-enabling PR. A separately approved exactly licensed SDK revision is an alternative, not a
  downgrade authorized by this investigation. Current Telegram documentation/terms refresh timed out.
- Authenticated GHCR package metadata again returned HTTP 404; no image publication, registry digest match,
  anonymous pull or Kubernetes deployment is claimed. Post-integration publication verification remains blocked
  until the clearance/gate change can actually be integrated by a human.
- Follow-up validation, macOS / Node **24.24.0**: `npm test` **failed** with **3,123 tests, 3,099 passed,
  10 failed, 14 skipped, 0 cancelled**, 113.841 seconds. Failures match CAT-001/CAT-003/CAT-004 identifiers
  listed in the prior Docker validation above; no tests or code were changed to hide them.
  Focused `test/telegram.sdk.test.js`: **4 passed**, no failures/skips/cancellations. Actionlint and unchanged
  gate/cat-only/single-tag/concurrency/stale/token/SDK-byte invariants passed, as did diff/privacy/local-link checks.
  Workflow, Kubernetes, Dockerfile, SDK JavaScript, other application source, dependencies and main are unchanged.

## SDK-free publication fix validation (2026-12-16, pending integration)

- Based on `cat` `8e0e14b`; supplied run [49887995630](https://github.com/mirzawho/harvest-hollow/actions/runs/49887995630)
  built/smoke-tested successfully but skipped login/push. The new implementation uses the owner's subsequently
  supplied minimal checkout/Buildx/login/build-and-push workflow, replacing the former clearance/custom smoke/
  stale-tip/post-push logic. Serialized concurrency and cat-only publishing remain; only latest is configured.
- **Local build/runtime passed:** unchanged root Dockerfile built as `linux/amd64` (local Buildx unavailable,
  `DOCKER_BUILDKIT=0` used). All **12 exported image layers** were scanned: no SDK path or exact SDK file bytes.
  Final filesystem also excludes SDK/Git/local env/saves/tests and retains the provenance notice.
- Both fresh temporary SDK-free and read-only local-SDK-mounted containers answered healthy multi-mode HTTP,
  with dev disabled. Landing/privacy pages work without SDK metadata/file; with the mount, actual served bytes,
  content versioning and SHA-256 SRI match. PID 1 and `/data` use uid 1000; no Telegram credentials; both stopped
  on SIGTERM within 30 seconds with exit **0**, no OOM. Fixture containers/volume removed; nothing deployed.
- macOS / Node **24.24.0** full `npm test`: **failed**, **3,125 tests, 3,101 passed, 10 failed, 14 skipped,
  0 cancelled**, 119.702 seconds. Failure identifiers match the recorded CAT-001/CAT-003/CAT-004 cases above.
  New regression cases cover SDK exclusion and optional file serving; no assertion/skip/budget was weakened.
  Focused SDK/frontend/asset-page/eager-graph tests: **24 passed**, no failures/skips/cancellations.
- Actionlint 1.7.11 (`-shellcheck=`, ShellCheck unavailable) and YAML/invariant checks passed:
  owner's exact standard sequence, no clearance flag/custom gates, cat-only/single tag, serialized concurrency,
  GITHUB_TOKEN permissions, `push: true` and layer caching. Operator patch JSON is valid.
  Dockerfile, `k8s.yaml`, existing CI, application/SDK code,
  dependencies and main are unchanged.
- **Registry publication remains pending human integration into cat.** Package metadata still returned 404;
  no registry digest, actual registry push/pull, or confirmed private package is claimed for this branch.
  After integration verify the actual Build and Push step, registry digest/run URL, Private visibility and
  authenticated operator pull. If login/build/push fails, the official action fails the workflow, not success.
