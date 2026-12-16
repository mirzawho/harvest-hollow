# Vision: the owner's version

## Identity and confirmed direction

Harvest Hollow is this repository's name; **Harness Hollow** is the inherited in-game brand.
It is currently a cozy, browser-based 3D farming game, designed around two people sharing a real-time farm,
also playable solo and hostable locally or as multiple private farms.

The current owner has expressed interest in **farming mechanics inspired by Hay Day**. This is a direction for
future discussion, not approval to copy or implement its systems. No specific new mechanic or roadmap is approved
by that statement.

Confirmed by the owner's infrastructure mission of 2026-12-16:
- Develop the owner's version through assigned GitHub Issues, tested task branches and human-reviewed PRs to `cat`.
- Preserve `main` as a frozen reference, **including** the Persian/RTL customization already in it.
- Keep the owner in control of gameplay direction, scope, priorities and final acceptance.
- Reuse the existing game and its knowledge; keep development infrastructure lightweight, repository-based,
  provider-independent and separate from Harvey.

Persian support, Persian default on new devices and native RTL are existing customizations verified at
`f624887440d46c65ba8c3493c0121bbc06759d69`; they must be preserved. See [CHANGELOG](CHANGELOG.md).
This document does not invent a separate retrospective product approval for that commit.

## Inherited experience and applicable design principles

[GDD §1](../GDD.md) describes an inviting, responsive farm with believable production chains, meaningful goals
and rewarding co-operation without blocking solo progress. Current development should preserve these established
contracts unless an approved task changes them:

- Coherent model-driven economy, no duplication/arbitrage or random progression dead ends.
- Shared ownership with predictable concurrent actions and instant predicted feedback.
- Cozy 3D presentation and usable desktop/touch interfaces.
- Kind progression: crops do not wither and animals do not die from absence.
- Persistent progress, compatible saves, en/bg/fa presentation and interface-only RTL.

These are inherited design foundations, not a newly approved business plan. The upstream GDD's reference couple,
FarmVille-2 inspiration, milestone dates and upstream “owner changes” must not be represented as this owner's
new audience, schedule or approvals.

## Potential directions, not assigned work

Hay Day-inspired production, orders, trading or other farming loops may be discussed individually with the owner.
Some related systems already exist (orders, timed workshops, shared inventory); inspect them before suggesting
duplicates. Nothing here authorizes a roadside shop, new economy, monetization or replacement of co-op.

## Open owner decisions

- Which specific Hay Day-inspired experience should be developed first, and with which acceptance criteria?
- Which inherited mechanics should stay, evolve or be removed?
- Should the current co-op emphasis or branding change?
- Priorities, intended audience, release plan and business/monetization model are **not defined** for this version.

Do not turn these questions into speculative Issues or a roadmap.

## Explicit non-goals of this infrastructure mission

No new gameplay, Harvey integration, orchestrator/multi-agent organization, custom runtime/harness, vector database,
external memory service or new application dependencies. No agent self-approval, auto-merge or unauthorized deployment.
The inherited game currently has no real-money purchases/ads (GDD §4.1); that historical design is not a newly
invented commercial commitment. Any future product change requires explicit owner approval.
