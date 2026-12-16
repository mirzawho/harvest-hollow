# Contributing to Harvest Hollow

Thanks for wanting to help. Bug reports, ideas and pull requests are all welcome.

For this owner's version, read [AGENTS.md](AGENTS.md) and the [development workflow](.agents/WORKFLOW.md).
`main` is frozen (including its existing Persian/RTL changes); all task branches originate from `cat` and PRs
explicitly target **`cat`**. Only an authorized human integrates them. Do not push task changes directly to `cat`.
Use `issue/<number>-<short-description>` for assigned tasks. The bootstrap alone uses `chore/agentic-bootstrap`.
Issues must be enabled by the owner before templates/Issue assignments can be used.

## Report a bug or suggest an idea

- **Bugs:** open a [bug report](https://github.com/mirzawho/harvest-hollow/issues/new?template=bug_report.yml).
  Say whether it happened on the hosted game or on your own server, which browser and device, and what you did just
  before. A screenshot helps a lot.
- **Ideas:** open an [idea](https://github.com/mirzawho/harvest-hollow/issues/new?template=idea.yml). The upstream hosted
  game also has an ideas box on its landing page.
- **Security problems** (anything that lets one player read or change another farm): please do not open a public
  issue. Contact this version's owner, [@mirzawho](https://github.com/mirzawho), through an agreed private channel first.
  For an upstream report, the original maintainer is [@KrasimirKralev](https://github.com/KrasimirKralev).

## Run it locally

You need [Node.js 24](https://nodejs.org/) (`.nvmrc` pins it).

```sh
git clone https://github.com/mirzawho/harvest-hollow.git
cd harvest-hollow
npm ci
npm run dev      # http://localhost:3300, a separate ./data-dev save, dev routes on (time warp)
```

`npm run dev` sets `HH_DEV=1`, which turns on the developer routes (the time warp the tests use). Never set it on a
server other people play on. `PORT=3310 npm run dev` picks another port.

## Before you open a pull request

```sh
npm test                          # full unit/integration suite; report every failure honestly
node tools/econ-sim.mjs --checks  # run it when you touch prices, timers, rewards or content tables
npm run test:e2e -- --port 3310   # two headless browsers end to end (needs Chrome; CHROME=<path>), for gameplay changes
```

See [game-testing](.agents/skills/game-testing/SKILL.md) for affected-system checks and
[known issues](docs/cat/KNOWN-ISSUES.md) for historical versus fresh baseline evidence. A previously documented
failure does not make a run green; do not weaken tests or hide failures. Preserve blocked work in a draft PR.

A few rules keep the game working for two players at once:

- **`shared/` is the game.** The rules engine runs in the browser (to predict an action) and on the server (to decide
  it), so code there must stay pure and deterministic: no `Date.now()`, no `Math.random()`, no DOM, no Node APIs.
  `test/purity.test.js` checks this.
- **Content comes from the economy model.** Prices and timers are generated (`tools/economy-model.mjs`,
  `tools/gen-content.mjs`); change the model, not a single number, and run the simulator checks.
- **Ship UI text in English, Bulgarian and Persian.** Add matching keys in `public/js/i18n/en/`,
  `public/js/i18n/bg/` and `public/js/i18n/fa/`; `test/i18n.scan.test.js` checks for hard-coded English.
  English is the source/fallback. Read [localization.md](docs/localization.md) and the
  [Persian glossary](docs/localization-fa-glossary.md) for catalog registration, content overlays and formatting.
- **Keep pull requests small**: one fix or feature, with a test that fails without it. For a visual change, add a
  before/after screenshot.

Commit messages follow `type: description` in lowercase (`fix: …`, `feat: …`, `docs: …`, `test: …`).

## Localization changes

`public/js/i18n/core.js` owns `LANGUAGES` metadata; `catalogs.js` supplies
`[area, en, bgLoader, faLoader]` rows. Use `register(area, en, { bg, fa })` and the lazy
`names`/`text` data overlays rather than changing generated content. Preserve placeholders and English fallback.
New devices start in Persian, ignoring browser locale; saved `hh.lang` values `en`, `bg` and `fa` must survive.

Persian wording uses native half-spaces and punctuation, singular count nouns with quantities, and locale formatters.
`fa-IR`'s default Persian calendar is display-only: never change farm scheduling or saved timestamps.
RTL CSS must be scoped to the UI, not mirror the world, camera or controls. Use the self-hosted Vazirmatn
v33.003 variable WOFF2 (SIL OFL 1.1); do not add external translation/font services.
Keep user-authored text and original brand artwork intact. Harvey's AI-generated mod schema remains `en`/`bg`:
custom content falls back to English unless an explicit `fa` names overlay is supplied.

```sh
npm start
npm test
node tools/i18n-shots.mjs --lang fa --device all
node tools/e2e-fa.mjs
```

Browser checks need Chrome (`CHROME=<path>` if needed). Check fresh and saved language choices, switching
RTL/LTR, mixed-direction player text and phone layouts. Include actual check results and screenshots in the
pull request; the commands above are not a claim that checks have passed.

## Where things are

- `shared/`: content tables and the rules engine
- `server/`: Express + `ws`, the save, the journal and backups
- `public/`: the Three.js client and the HTML/CSS interface
- `tools/`: the economy model and simulators, asset scripts, end-to-end tests
- `docs/GDD.md`: inherited game design and later amendments; verify relevant sections against source/tests
- `docs/cat/`: owner's vision, verified project overview, meaningful history, known issues and approved decisions

## Code of Conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

By contributing, you agree that your contribution is released under the project's [MIT licence](LICENSE).
