---
name: game-development
description: Implement scoped game changes while preserving deterministic rules, economy, saves, co-op sync and localization.
---

# Game development

**Prerequisites:** approved Issue/criteria, project-context, relevant GDD/accepted decisions and source/tests.
Examine an existing neighboring implementation before adding abstractions.

1. **Trace the action.** Rules live in `shared/rules/actions/` and register in `shared/rules/index.js`.
   Use `{schema, check, apply}` and `makeCtx`. All writes go through `Tx`; read state is not mutable scratch space.
   Arrays are replaced whole; sort map keys when order affects results. Preserve rollback and integer invariants.
2. **Determinism.** No DOM/browser globals, Node-only APIs, ambient clocks/timers or `Math.random()` in `shared/`.
   Take time from `ctx.now`, calendar from `shared/rules/calendar.js` and `state.meta.tz`.
   Use `ctx.rng` with replicated seed/cycle/roll state, never client-chosen IDs/args/time as random keys.
   Money/items use safe integers and basis points, not locale/approximate float math.
   See `test/purity.test.js` and the contract header in `shared/rules/index.js`.
3. **Authority and sync.** Persistent state is decided by `server/engine.js`, journaled before broadcast;
   clients send intents, never authoritative prices/rewards/time. System changes use the same action pipeline.
   Preserve `public/js/net/sync.js` undo/replay, pending action/reconnect/dedupe/version-gap behavior.
   Predicted feedback is immediate; celebrations remain confirmation-only.
   Bump `shared/rules/version.js` when rule outcomes change so content hashes invalidate stale clients.
4. **Economy/content.** Trace `tools/economy-model.mjs` → `tools/gen-content.mjs` →
   generated `shared/content/` files; change authoritative inputs/formulas, regenerate and check output.
   Some authored content lives in `shared/content/authored.js`, `wishes*.js` and other hand-authored modules:
   inspect headers before editing. Never manually patch generated numbers or introduce ad hoc currency paths.
   Use established spend/earn, inventory/overflow, reservation, confirmation and transaction helpers.
   Check no duplication, negative state, invalid capacity or arbitrage. See GDD §4 and design economy review.
5. **Compatibility and concurrency.** Keep permanent content IDs; retire rather than rename/remove existing defs.
   Consider schema migration, additive backfill, old saves, journal replay and mod overlays.
   Inspect `server/migrations.js` and `server/app.js`; backfill is shallow, not arbitrary nested migration.
   Exercise simultaneous harvest/spend/consume, rejection, reconnect and restart where affected.
6. **Client/rendering.** Reuse existing controller/UI/render patterns and lazy imports.
   Respect startup ceilings (`test/integrate.eager-graph.test.js`), batching/instancing and quality tiers;
   do not raise budgets to hide regressions.
7. **Localization.** Follow [localization](../../../docs/localization.md) and its glossary.
   Ship UI catalogs/overlays in en/bg/fa with matching keys/placeholders; English remains fallback.
   Use existing locale number/date helpers. Preserve saved `hh.lang`, Persian new-device default and display-only
   Persian calendar. Scope RTL to HTML/CSS interface, not the 3D world, coordinates, camera or physical controls.
8. Add relevant regression tests and use [game-testing](../game-testing/SKILL.md); update affected design/project
   knowledge through [project-memory](../project-memory/SKILL.md).

**Decision rule:** ordinary internal engineering choices are yours; material gameplay/economy/product tradeoffs
require the owner. Do not rewrite unrelated subsystems, replace frameworks/dependencies/persistence or extend
Harvey without approved scope. Its mod-only restrictions are not a restriction on approved repository engineering,
nor a grant of development permissions.

**Output:** minimal scoped implementation, tests, compatibility/impact notes and accurate docs in the task PR.
Stop safely for unresolved intent, security risk or repeated failures under WORKFLOW's retry limit.
