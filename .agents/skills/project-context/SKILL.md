---
name: project-context
description: Reconstruct relevant Harvest Hollow context at task startup or resumption without reading unrelated history.
---

# Project context

**Prerequisites:** read root AGENTS, WORKFLOW and SECURITY. Do not implement until the assigned scope is understood.

1. Verify `origin` is `mirzawho/harvest-hollow`; inspect branch/status, including staged/untracked user files.
   Read-only examples:
   ```sh
   git remote get-url origin
   git status --short
   git branch --show-current
   git branch -avv
   git log --oneline -20
   git log origin/main..origin/cat --oneline
   git diff --stat origin/main...origin/cat
   ```
   Remote comparisons need a successful recent fetch. A failed request is not proof of absence.
   `main` already contains Persian/RTL commit `f624887`; comparing `main..cat` cannot reveal customizations
   made before `cat` was created. Inspect `git show f624887` and parent history when relevant. Never alter `main`.
2. Read [PROJECT](../../../docs/cat/PROJECT.md) and [VISION](../../../docs/cat/VISION.md).
   Retrieve the assigned Issue and existing work with [github-issue](../github-issue/SKILL.md).
3. Search [decision records](../../../docs/cat/decisions/README.md), [changelog](../../../docs/cat/CHANGELOG.md)
   and [known issues](../../../docs/cat/KNOWN-ISSUES.md) for affected systems.
   Locate the relevant GDD section; architecture research requires GDD Appendix F's corrections.
4. Follow the affected path through shared action/content → authoritative engine/persistence → sync →
   controller/UI/rendering. Search imports/call sites and matching `test/` files, not every source file.
   For UI read localization guidance; for economy inspect the model, generator and both simulators.
5. Check whether the requested behavior already exists. Use targeted history:
   ```sh
   git log -8 --oneline -- shared/rules/actions/farming.js
   git log -S 'DEFAULT_LANG' -- public/js/i18n/core.js
   git show <commit> -- <relevant-file>
   ```
   Inspect linked PRs/Issues for reasoning and unfinished/rejected approaches.
6. Compare documentation with current code, tests and verified runtime evidence. Record discrepancies relevant
   to the task, label inherited/historical designs, and ask about intent conflicts rather than fabricating approval.

**Output:** a short task context: current behavior, requested behavior, acceptance criteria, affected dependencies,
applicable decisions, tests and readiness/blockers. Cite repository-relative paths and commits.
Never expose local filesystem paths, usernames or credentials. If GitHub is unavailable, report what context is
missing; do not pretend an Issue is ready from its number alone.
