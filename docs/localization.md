# Localization

## Languages and device preferences

The game supports English (`en`), Bulgarian (`bg`, Български) and Persian (`fa`, فارسی).
**Persian is the default on devices without a valid saved language**, regardless of the browser's locale.
A saved `localStorage['hh.lang']` value of `en`, `bg` or `fa` is preserved. The loading screen,
landing page, farmer picker and Settings let a player change it. The choice belongs to the device,
not the farm: two farmers can use different languages on the same farm.

English remains the source language and fallback, not the new-device default.

## Catalogs and content data

- `public/js/i18n/core.js` exports the `LANGUAGES` registry. Each language has its native `name`,
  number `locale`, `dateLocale` and `dir` metadata. Pickers and formatting should use this registry
  rather than separate hard-coded lists.
- `public/js/i18n/catalogs.js` exports `AREAS` rows shaped as
  `[area, en, bgLoader, faLoader]`. English catalogs are imported with the entry; Bulgarian and
  Persian catalogs load on demand. Keep literal `import()` paths so the server can version the module graph.
- Register an area with `register(area, en, { bg: bgLoader, fa: faLoader })`. The older
  `register(area, en, bgLoader)` form is still supported for Bulgarian-only callers. New code should use
  the loader map. `LAZY_AREAS` holds areas such as Harvey that register only when opened.
- The game imports `public/js/i18n/index.js`; front-door entries register just the areas they need.
  Await `ready()` before the initial UI and `loaded()` when registering a late area.
- English `front-game.js` and `privacy-game.js` are source fragments used on the farm's cold boot.
  Their complete `front.js` / `privacy.js` sources compose those fragments and load with the corresponding
  page or form. Re-registering a shared area adds missing English fallback keys, without replacing its
  existing strings or translation loaders. `allAreas()` exposes complete catalogs to parity tests and tools.
- `registerData('names', { bg, fa })` and `registerData('text', { bg, fa })` load non-catalog
  content overlays. The localized files live in `public/js/i18n/bg/` and `public/js/i18n/fa/`.
  English names and text remain in the shared content definitions.

Use `t()` for sentences, `tn()` for counts and `tNodes()` for sentences containing DOM nodes.
Preserve named placeholders and their intent; use `{param:omit}` only when deliberately omitting a parameter.
Use `N()` / `Q()`, `name()` / `qty()` and `ctext()` for content names, quantities and descriptive fields.
Do not translate generated `shared/content/` files or assemble sentences from translated fragments.
Re-render language-dependent UI through `onLang()` rather than caching translated strings at module import.

Missing translation keys fall back to their English source; untranslated content names/text likewise use
the original English definition. A failed lazy load must not prevent play: English remains available,
and if no catalog for a requested language loads, the current language is retained. This is a local
catalog system, not machine translation: no external translation services or font services are contacted.

## Persian presentation

Follow [the Persian glossary](localization-fa-glossary.md) for terminology, half-spaces, punctuation,
counts, numbers and dates. Use the locale formatters in `core.js`, not hand-built localized numbers.
`fa-IR` uses Persian digits and its default Persian calendar for **display only**. Farm time zones,
timestamps, daily/weekly scheduling, reset boundaries and save data are unchanged.

Persian uses native RTL text and scoped UI CSS. Apply logical spacing/alignment and intentional
control ordering to interface surfaces; isolate mixed-direction names, links, codes and key labels where needed.
Do not mirror the Three.js world, canvas, camera, movement, farm coordinates, artwork or gameplay controls.
Switching back to English or Bulgarian restores LTR presentation.

Persian typography uses **Vazirmatn v33.003**, a self-hosted variable WOFF2 at
`public/assets/fonts/vazirmatn-variable.woff2`, under the **SIL Open Font License 1.1**.
Keep its accompanying OFL notice with the font in `public/assets/fonts/`. There is no Google Fonts/CDN request.
The Harness Hollow brand artwork and logo remain original, not translated or reflected.

## Deliberate limits

- Player-authored text (names, chat, farm names, wishes and other free text) is not translated.
- Harvey's AI-generated mod schema currently supplies **English/Bulgarian (`en`/`bg`)**, not Persian.
  Generated custom content therefore falls back to English in Persian UI unless a Persian names overlay
  is explicitly supplied through `setNameOverlay({ fa: { [id]: entry } })`.
A Persian UI does not imply automatic translation of mod content, provider replies or player text.
- Localization does not change game rules, economy, protocol identifiers or scheduler behavior.

## Adding another language

1. Add its code and native name, locales and direction to `LANGUAGES` in `core.js`.
2. Translate the **complete catalogs returned by `allAreas()`**, not just the boot fragments. Preserve
   keys, placeholder names and touch alternatives. Add content names and `ctext` overlays under the new
   language directory, reviewing English definitions as well as existing localized paths.
3. Add literal catalog imports in `catalogs.js` and the standalone `front`, `multi`, `keep`, `privacy`
   and `harness` entry modules; pass the new loader in the engine's language-to-loader maps.
   Add the content-data loaders in `names.js`. No engine-wide language-specific loading branch is needed.
4. Update the tiny first-paint pickers in the HTML entry points and the callback's language cards.
   Keep their default/preference policy consistent with `detectLang()`. Add a local PWA manifest and
   its allowed server route; never put a farmer's key in a server-generated manifest.
5. Add parity/formatting/content tests alongside the existing language tests. Test switching to/from
   every language, failed catalogs, saved preferences and mixed-script player text. Run the literal
   scanner and browser screenshot gate; layout direction must never alter physical game controls.

## Local checks

With Node.js 24 and dependencies installed:

```sh
npm start
npm test
node tools/i18n-shots.mjs --lang fa --device all
node tools/e2e-fa.mjs
```

`npm start` serves the local game at `http://localhost:3300`. The screenshot gate starts its own
temporary test server; browser checks need Chrome (`CHROME=<path>` when necessary).
The Persian end-to-end check is `tools/e2e-fa.mjs`.
These are commands to run, not a record of passing results.
See [Persian QA](localization-fa-qa.md) for verified coverage and environment limitations.

Review fresh storage under English and Bulgarian browser locales (both must start in Persian), all three
saved `hh.lang` choices, switching in both directions, and two farmers using different languages.
Check desktop, narrow phones and landscape for clipped text, shaping and mixed-direction content;
verify that the world and camera never mirror and that dates are localized without moving farm event times.
