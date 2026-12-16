---
name: game-testing
description: Select and execute honest full-suite and affected-system validation for game, economy, co-op, saves and localized UI changes.
---

# Game testing

**Prerequisites:** Node 24 (`.nvmrc`; package engine is >=24), `npm ci`, fixture/temporary data, available test ports.
Inspect the current `package.json` and script headers before use; this table is not evidence of execution.
Read [KNOWN-ISSUES](../../../docs/cat/KNOWN-ISSUES.md), but never treat historical failures as automatically acceptable.

## Select by impact

| Change / category | Commands or evidence |
|---|---|
| Every normal delivery: unit, integration, regression | `npm test` (Node test runner, concurrency 4); targeted `node --test test/<affected>.test.js` while iterating |
| Shared rules / deterministic behavior | `test/purity.test.js`, `test/tx.test.js`, affected `rules.*`, `invariants*`, `sync*`, `coop*` tests |
| Economy / rewards / timers / content | `node tools/gen-content.mjs --check`; `node tools/econ-sim.mjs --checks`; `node tools/real-sim.mjs --checks` for real-rule pacing changes |
| Gameplay / multiplayer sync | `npm run test:e2e -- --port 3310 --screens <temporary-output>`; affected sync/race/server tests; test concurrent actions, disconnect/reconnect and restart |
| Hosted multiplayer / farm isolation | affected `server.multi`, `server.keys`, `server.mods*`, session tests; inspect `tools/e2e-multi.mjs` prerequisites for browser coverage |
| Persistence / migrations | `test/persist*.test.js`, affected `server.*save*` tests, old fixture saves and replay/crash/restart cases |
| Localization / RTL | `node tools/i18n-scan.mjs`; `node --test test/i18n*.test.js test/rtl-*.test.js test/integrate.eager-graph.test.js`; `node tools/e2e-fa.mjs` |
| Localized layout / visual regression | `node tools/i18n-shots.mjs --lang fa --device all --out <temporary-output>`; repeat en/bg for affected UI; compare before/after images |
| Mobile input/layout | `node tools/e2e-mobile.mjs --port 3604 --screens <temporary-output>`; narrow portrait/landscape/tablet screenshots |
| Any visual change | `npm run shot -- --port 3308 --out <temporary-output.png>` and affected-state before/after screenshots, visually reviewed |
| Performance / cold boot | full-suite budget tests; inspect `tools/boot-perf.mjs` / `tools/look-perf.mjs` flags and prerequisites before measurements; record hardware/browser/conditions |
| Gameplay quality | Human playtesting of the approved scenario, with owner feedback; automation cannot prove fun |

`econ-sim` is a simplified model, not a replay of every real rule; `real-sim` exercises the real L1–25 pacing
with seeds 7/11/23 and a fake clock. Do not substitute one for the other when real progression changes.
Regression fixes should have a test that fails before and passes after where practical.

## Browser prerequisites and isolation

`puppeteer-core` does **not** download a browser. Install/use an authorized local Chrome and set `CHROME` to its
executable if the script's default does not exist (many scripts default to Linux Chrome). Do not publish that path.
Scripts start their own temporary `HH_DEV=1` server; do not start a second server on their port. Ports 3000/3300
are reserved by these tools: use their dedicated test ports and inspect conflicts first.
Co-op/mobile scripts may use a LAN address: verify network permission rather than exposing a production server.
Direct screenshots/layout tools may write into `docs/qa` by default: override to temporary output where supported.
`shot --data` **reuses** data; never point it at production/user saves. Avoid any production-save input even if a
different script offers to copy it. Keep test servers isolated; use mock providers, not real Harvey sign-ins.

Test fresh/saved en/bg/fa language choices, language switching both ways, mixed-direction player text, numbers/dates,
clipping and unchanged farm coordinates/camera. `i18n-shots --device all` means desktop, iPhone portrait,
small portrait and iPhone landscape, not all browsers/physical devices. `--no-walk` is not exhaustive coverage.
Chrome device emulation is not Safari or a real iPhone. Software-GPU latency is functional evidence, not device FPS.
Screenshots are visual evidence, not an automatic pixel-diff approval system; review them and preserve sanitized
before/after evidence for visual PRs. Physical-device/Safari and enjoyable-gameplay acceptance need humans.

CI currently runs Linux Node 24 model checks and `npm test`; browser gates are task-specific, not silently assumed.
Do not add browser CI until prerequisites and a reliable baseline justify it. No deployment or secrets are needed.

## Results, failures and stopping

Record command, revision, Node/OS/browser where relevant, counts, exact failed test identifiers, sanitized reasons
and visual evidence. Distinguish **passed, failed, skipped, not executed, blocked by environment, previously
documented baseline failure, newly introduced regression**. A test can be failed and previously documented;
that does not make the run green. Compare the same code/command/environment before assigning causality.
Separate environment failures (GNU `script`, Linux `/proc`, macOS symlink permissions) from application defects.
CI failure and local failure are independent evidence; Linux is not proven green by a macOS report.

Never delete failing tests, weaken assertions, skip to hide failures, fabricate results, raise performance ceilings
to conceal regressions or claim unexecuted checks passed. Investigate once, make targeted evidence-driven retries
(maximum three attempts for one cause per WORKFLOW), then preserve work and report a blocker.
Do not fix unrelated defects during a scoped task. A blocked draft PR can preserve work with truthful red results.
Final gameplay acceptance belongs to the owner, not a test count or the development agent.
