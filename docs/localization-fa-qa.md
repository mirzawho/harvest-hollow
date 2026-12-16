# Persian localization QA

## Scope

- 26 UI areas, 4,986 keys, with exact English key and interpolation-parameter parity.
- 759 localized content names and 1,323 content-text leaves, including tutorials, letters, quests and appearance labels.
- Persian is the unsaved-device default; saved English, Bulgarian and Persian preferences are retained.
- Native RTL is scoped to the interface. World geometry, camera controls, gestures, protocol values, saves and economy remain unchanged.
- Vazirmatn v33.003 is self-hosted with its SIL OFL notice. No translation or font service is used.

## Automated checks

The localization/RTL/startup-budget group passes **60/60**:

```sh
node --test test/i18n*.test.js test/rtl-*.test.js test/integrate.eager-graph.test.js
```

Front-door/privacy/DOM/session checks pass **38/38**:

```sh
node --test test/front.test.js test/privacy-page.test.js test/ui-privacy.test.js test/i18n.fa-dom.test.js test/server.sessions.test.js
```

`node tools/i18n-scan.mjs` passes. Existing startup ceilings were not raised:
eager gzip is **2054.697266 KiB** (ceiling 2056.510);
code-only gzip is **1313.570313 KiB** (ceiling 1313.580).
The latter has only about ten bytes of headroom, so rerun the budget test after editing cold-boot modules.

The final completed `npm test` run reports **3,030 passed, 14 skipped and 11 failed out of 3,055 tests**.
Every failure is one of the independently reproduced baseline issues listed below; there are no new failures.
Supplementary Harvey runtime/workspace tests verify `lang: 'fa'` acceptance and the unchanged bilingual mod schema;
their only failure is the same baseline sandbox assertion.

## Browser checks

The Persian browser gate passes all six checks, producing 23 screenshots with **zero errors and zero warnings**.
A separate deterministic browser probe verifies the landing page's compact star count in Persian,
English and Bulgarian, including live switching back to Persian.

`tools/e2e-fa.mjs` covers the default locale and lazy catalogs, Persian canvas badge text,
mixed-script nameplates, two farmers using different languages, planting/harvesting and converged inventory,
live `fa → en → bg → fa` switching, reload persistence, unchanged world coordinates, representative panel bounds
at five viewport sizes, landing/privacy pages and a keyless per-farm PWA manifest.

Representative screenshots include Settings, Market, Barn and Journal at desktop (1366×768),
phone (390×844), small phone (360×640), landscape (844×390) and tablet (1024×768).
Viewport emulation is not testing on physical phones or Safari.

The existing `tools/i18n-shots.mjs` additionally checks clipping and scripted UI states.
`--no-walk` does not constitute an exhaustive panel/tab walk.
Its first four-device run covered 40 scripted states and produced 76 screenshots, with no missing keys,
console errors or warnings. It found a 6px Hand-tooltip overflow on portrait phones: the baseline scaling entrance
changed the rectangle after the placer measured it. The Persian tooltip now fades without scaling;
`test/rtl-tooltip.test.js` checks the real placer at 360px and 390px without changing physical anchors.
The narrow-phone rerun passes all 20 scripted states with **no failures, overflow, missing keys, errors or warnings**.
The corrected tooltip screenshots were also inspected visually.

Final numeric-display review localized the HUD level, folded-place and unread-note badges, toast/story counts,
workshop output/hurry amounts, barge progress and other small counters. The Masterwork preview rounds numeric
beauty before interpolation; it never divides localized display text. Regression checks cover Persian Fair-point
fractions and the folded-place badge as well as the browser's HUD level and landing star count.

On the macOS QA host, concurrent forced SwiftShader rendering stalled browser runs.
Native-GPU Chrome was used by a temporary `CHROME` launcher that removed only
`--enable-unsafe-swiftshader` and `--use-angle=swiftshader`; application behavior and test assertions were unchanged.

## Known baseline limitations

The macOS baseline has 11 independently reproduced failures unrelated to localization:
eight Claude pseudo-terminal tests require GNU `script -qfec`, one sandbox assertion differs on macOS symlink
permissions, one snapshot test requires Linux `/proc/self/fd`, and one telemetry-redaction test exposes a preexisting
gap for macOS `/Volumes` and `/private` paths. These tests were not removed, skipped or weakened.

Player-authored text and generated provider/mod replies are not automatically translated.
The generated mod schema remains English/Bulgarian; its Persian UI uses the documented English fallback.

## Existing co-op browser gate

The isolated existing `tools/e2e-coop.mjs` run completed **98 passing checks out of 99**, with no skipped
gameplay checks or console/page errors. This includes harvesting races, building, production, Golden Hour,
real camera input, offline prediction/reconnection, M1b and M2 flows. Its final zero-warning check failed on
two state-version-gap resync warnings (`have v60, got v71`) around fixture/restart transitions.
This is **not a green co-op gate**; no warning filter or test assertion was weakened to hide it.
