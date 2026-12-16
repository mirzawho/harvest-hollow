# Known issues and validation baseline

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
| CAT-001 | Claude login PTY tests assume GNU `script -qfec`; macOS/BSD `script` differs | macOS Node test suite; Linux assumptions | Open portability limitation, eight historical failures; `test/agent.claude.test.js`, provider PTY implementation and Persian QA | Fresh results recorded below |
| CAT-002 | Sandbox path/permission assertion differs with macOS temporary-directory symlinks | macOS filesystem | Open environment-sensitive test failure; `test/agent.tools.test.js` path checks; do not infer an exploitable escape from the failed assertion alone | Fresh results recorded below |
| CAT-003 | Snapshot/file-descriptor probe uses Linux `/proc/self/fd` | macOS (no Linux procfs) | Open test-portability problem; `test/server.qa2.test.js` SV-03 snapshot test | Fresh results recorded below |
| CAT-004 | Telemetry redaction misses some macOS path forms | macOS path inputs in telemetry tests | Open application privacy limitation, not merely a platform-specific missing executable; `test/telemetry.sender.test.js`, historical Persian QA. Keep raw diagnostics private | Fresh results recorded below |
| CAT-005 | Co-op gate reports version-gap resync warnings near fixture/restart transitions | Historical isolated Chrome two-client run | Open, cause not fully established; `tools/e2e-coop.mjs`, QA 98/99. Do not suppress warnings or call it green | No; browser co-op not rerun for documentation-only bootstrap |
| CAT-006 | Extremely small code-only eager-JS transfer headroom | Historical Node gzip measurement / cold boot | Risk, not a reproduced performance regression; QA: 2054.697266 KiB total / ceiling 2056.510, 1313.570313 KiB code-only / ceiling 1313.580. Enforced by `test/integrate.eager-graph.test.js` | Budget test is part of full suite; see fresh results |
| CAT-007 | Browser/device coverage incomplete; concurrent forced SwiftShader stalled past runs | Historical macOS Chrome / device emulation | Coverage/environment limitation; QA used a temporary native-GPU launcher, not changed assertions. Emulation does not establish Safari or physical-phone behavior | No browser/device or human playtest rerun |
| CAT-008 | User text, provider replies and generated mod content are not automatically Persian | All clients; Harvey mod schema en/bg | Documented localization limit, not automatically a defect; core fallback and `docs/localization.md` confirm it. Original artwork remains unchanged | Source/document inspection only |
| CAT-009 | Issue-driven workflow cannot accept tasks while Issues are disabled; branches lack protection | GitHub repository at bootstrap inspection | Administrative blocker: `has_issues=false`, no rulesets, protection API says not protected for main/cat. Default is already cat. Owner authorization required; no settings changed | Yes, GitHub API inspection |
| CAT-010 | Lockfile dependencies have published advisories | Existing dependency tree, 2026-12-16 npm audit | Open dependency-maintenance finding: 6 affected packages (5 high, 1 moderate), including transitive findings. `body-parser`, `ws`, `qs`, `puppeteer-core`, `chromium-bidi`, `zod`. Audit count is not six independently demonstrated exploits | Yes, `npm ci` and `npm audit --json`; no automatic fix/dependency changes |

All rows currently have **no linked Issue**. Administrative and audit observations can change; recheck rather than
treating this table as live GitHub state. Vulnerability assessment/remediation needs a separately scoped task;
do not publish private data or exploit details in a public Issue.

## Fresh bootstrap execution

Full-suite and model checks were launched during bootstrap. Final counts, failed identifiers and CI evidence
must be recorded here before delivery; until then this paragraph is explicitly **pending**, not a green baseline.
The host default runtime is Node 26.13.0; a separate Node 24.24.0 run was launched to match `.nvmrc`/CI.
`npm ci` succeeded; its pre-existing user lockfile edit is not part of the bootstrap commit.
`node tools/gen-content.mjs --check` passed without changing generated content; `node tools/i18n-scan.mjs` passed.
`node tools/econ-sim.mjs --checks` passed **23/23** (Node 26.13.0, macOS, 704.1 seconds).
Required-file/Markdown link validation passed (101 relative links in 17 Markdown files before the final walkthrough
link was added); all five skill names/YAML headers and the Claude single import were checked.
All five GitHub YAML files parsed; task fields, cat-only unprivileged CI triggers, timeout and action SHA pins passed
structural inspection. These local checks do not substitute for execution by GitHub Actions.

Browser co-op/mobile/Persian screenshots, real-rule pacing and human gameplay tests are **not executed** in this
infrastructure-only change. No claim is made that historical failures are resolved or Linux CI is green.
The minimal CI intentionally keeps failures visible; require its check in protection only after a stable green baseline.
