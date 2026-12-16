// English boot catalogs and per-language loaders; see docs/localization.md.
// Keep literal import() paths: server/static.js versions the module graph from these specifiers.
import core from './en/core.js';
import shell from './en/shell.js';
import hud from './en/hud.js';
import toolbar from './en/toolbar.js';
import toasts from './en/toasts.js';
import moments from './en/moments.js';
import settings from './en/settings.js';
import social from './en/social.js';
import game from './en/game.js';
import multi from './en/multi.js';
import league from './en/league.js';
import weekly from './en/weekly.js';
import feed from './en/feed.js';
import goals from './en/goals.js';
import market from './en/market.js';
import farm from './en/farm.js';
import collect from './en/collect.js';
import home from './en/home.js';
import keep from './en/keep.js';
import privacy from './en/privacy-game.js';
import front from './en/front-game.js';
import dock from './en/dock.js';
import cheer from './en/cheer.js';
import feat from './en/feat.js';
import boot from './en/boot.js';

/** [area, English boot catalog, Bulgarian loader, Persian loader] in load order. */
export const AREAS = [
  // lane A: core and shell
  ['core', core, () => import('./bg/core.js'), () => import('./fa/core.js')],
  ['shell', shell, () => import('./bg/shell.js'), () => import('./fa/shell.js')],
  ['hud', hud, () => import('./bg/hud.js'), () => import('./fa/hud.js')],
  ['toolbar', toolbar, () => import('./bg/toolbar.js'), () => import('./fa/toolbar.js')],
  ['toasts', toasts, () => import('./bg/toasts.js'), () => import('./fa/toasts.js')],
  ['moments', moments, () => import('./bg/moments.js'), () => import('./fa/moments.js')],
  ['settings', settings, () => import('./bg/settings.js'), () => import('./fa/settings.js')],
  ['social', social, () => import('./bg/social.js'), () => import('./fa/social.js')],
  ['game', game, () => import('./bg/game.js'), () => import('./fa/game.js')],
  ['multi', multi, () => import('./bg/multi.js'), () => import('./fa/multi.js')],
  // lane B: league and weekly panels (the content names table is i18n/bg/names.js)
  ['league', league, () => import('./bg/league.js'), () => import('./fa/league.js')],
  ['weekly', weekly, () => import('./bg/weekly.js'), () => import('./fa/weekly.js')],
  // lane C: feed, Journal, goals and quests
  ['feed', feed, () => import('./bg/feed.js'), () => import('./fa/feed.js')],
  ['goals', goals, () => import('./bg/goals.js'), () => import('./fa/goals.js')],
  // lane D: economy, collect and home panels
  ['market', market, () => import('./bg/market.js'), () => import('./fa/market.js')],
  ['farm', farm, () => import('./bg/farm.js'), () => import('./fa/farm.js')],
  ['collect', collect, () => import('./bg/collect.js'), () => import('./fa/collect.js')],
  ['home', home, () => import('./bg/home.js'), () => import('./fa/home.js')],
  // multi-farm hosting: the keys (a lost device's way back), privacy, and the landing page's words (also the game's
  // ideas card and star card). 'keep' and 'front' are also registered on their own (i18n/keep.js, i18n/front.js) by
  // the modules the landing page shares: register() keeps the first.
  ['keep', keep, () => import('./bg/keep.js'), () => import('./fa/keep.js')],
  ['privacy', privacy, () => import('./bg/privacy.js'), () => import('./fa/privacy.js')],
  ['front', front, () => import('./bg/front.js'), () => import('./fa/front.js')],
  // release 1.0 (docs/agent-briefs/release-scope.md §3 step 0): one new area per lane, so no two lanes share a
  // catalog. dock: ui-shell; cheer: life-feel; feat: features; boot: infra (harvey keeps 'harness', infra 'front').
  ['dock', dock, () => import('./bg/dock.js'), () => import('./fa/dock.js')],
  ['cheer', cheer, () => import('./bg/cheer.js'), () => import('./fa/cheer.js')],
  ['feat', feat, () => import('./bg/feat.js'), () => import('./fa/feat.js')],
  ['boot', boot, () => import('./bg/boot.js'), () => import('./fa/boot.js')],
];

/**
 * Areas registered on demand by their own entry, not with the page (the tests check them like the others):
 * [area, () => import(en), () => import(bg)]. 'harness': the in-game helper (i18n/harness.js, loaded by
 * ui/harness/boot.js only when the farm's server offers the helper).
 */
export const LAZY_AREAS = [
  ['harness', () => import('./en/harness.js'), () => import('./bg/harness.js'), () => import('./fa/harness.js')],
];

/** Every area with its English catalog loaded: [area, en, () => import(bg)] (tests and tools). */
export const allAreas = async () => [
  ...await Promise.all(AREAS.map(async ([a, en, bg, fa]) => [a,
    a === 'front' ? (await import('./en/front.js')).default : a === 'privacy' ? (await import('./en/privacy.js')).default : en, bg, fa])),
  ...await Promise.all(LAZY_AREAS.map(async ([a, en, bg, fa]) => [a, (await en()).default, bg, fa])),
];
