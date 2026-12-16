---
name: project-memory
description: Maintain durable evidence-based project knowledge and resume incomplete tasks from Git, Issues, PRs and relevant documentation.
---

# Project memory

**Prerequisites:** verified implementation/task state, root instructions and an assigned task.

## Retrieve before writing

Read the relevant Issue/PR/reviews, task commits/diff, existing known issues, changelog and decision records.
On resumption also inspect the working tree, remote branch/PR head, actual test evidence and unresolved blockers.
Do not restart completed work or rely on a previous model's recollection.

## Update only what changed

| Durable fact | Home |
|---|---|
| How the product currently works | relevant existing docs; [PROJECT](../../../docs/cat/PROJECT.md) for structural changes |
| Approved mechanic/design change | affected GDD section; maintain model-derived numbers through the generator |
| Confirmed owner direction | [VISION](../../../docs/cat/VISION.md), with explicit approval/source |
| Why an important decision was made | numbered record under [decisions](../../../docs/cat/decisions/README.md) |
| Meaningful player/maintainer milestone | [CHANGELOG](../../../docs/cat/CHANGELOG.md) with date, category, impact, Issue/PR/commit if available |
| Verified defect or relevant historical limitation | [KNOWN-ISSUES](../../../docs/cat/KNOWN-ISSUES.md) with environment, evidence, reproduction/status |
| Task discussion, checkpoint, tests and delivery | assigned GitHub Issue/PR |
| Exact implementation history | Git commits/diffs |

1. Identify affected knowledge; avoid duplicate entries and unrelated rewrites. Link existing detailed docs instead
   of copying them. Correct outdated statements narrowly, explaining historical versus current behavior.
2. Product decisions can be accepted only from explicit owner approval. Proposals remain Proposed; significant
   unresolved decisions block implementation. Do not fabricate historical approvals or translate upstream “owner”
   assertions into decisions by this repository's owner.
3. Changelog branch work goes under **Unreleased / pending integration** until a human integrates it; do not claim
   it is already in `cat`. Cite available Issue/PR/commit identifiers; do not invent unavailable links.
4. Known issues distinguish observed now from documented historically; add exact test names, sanitized evidence,
   environments and reproduction status. Do not mark old problems fixed without evidence.
5. Include relevant updates in the same task PR; note documentation changes and unresolved discrepancies.

No conversation diary, raw prompts, hidden reasoning, personal information, unnecessary logs or provider-specific
memory files. Durable memory is project knowledge, not AI session state.

**Expected output:** concise auditable doc changes and an Issue/PR checkpoint if interrupted: branch/commit,
completed criteria, actual tests, remaining work/blocker and next step. If GitHub is unavailable, report the
checkpoint locally to the owner and provide delivery commands; never publish private environment details.
