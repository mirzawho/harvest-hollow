# Decision records

Use a record for a consequential product/design choice or a durable architectural tradeoff that a future maintainer
cannot reconstruct from code alone. Routine implementation details and every conversation do not need records.
Search existing decisions first. Git records what changed; records explain **why**.

## Approval and status

- **Proposed:** awaiting a decision; not permission to implement a material product change.
- **Accepted:** explicitly approved. Product decisions require this repository owner's approval; technical decisions
  require the owner or an explicitly authorized human technical maintainer.
- **Superseded:** replaced by an approved newer record; link it in both directions.
- **Rejected:** considered but not approved; retain context so it is not repeatedly proposed.

Agents can draft records and capture evidenced approvals, never approve product direction on the owner's behalf.
Upstream GDD “owner decisions” remain inherited context unless explicitly adopted; do not fabricate retrospective
records. No numbered record is created merely to populate this directory.

## Naming and lifecycle

Use `NNNN-short-decision-title.md` with the next unused four-digit number, for example
`0001-example-title.md` (illustration only, not an existing decision).
Submit the record in the relevant task PR. Link its path from the Issue and PR, and link those discussions back
from the record. Quote a concise decision/approval source, not an entire conversation or private information.

Amend Proposed records in their PR. Minor clarifications to Accepted records need human review and retain the
approval source/date. A materially different decision gets a new record; retain the old one as Superseded.
Do not silently rewrite an accepted decision to match a new implementation.

## Record shape

```markdown
# NNNN — Short decision title

- Date: YYYY-MM-DD
- Status: Proposed | Accepted | Superseded | Rejected
- Kind: Product | Technical
- Related Issue/PR: link, or explicitly unavailable
- Source of approval: explicit owner/authorized-human approval link and date, or Pending

## Context
The problem, verified constraints and any relevant inherited design.

## Decision
What is proposed or explicitly approved. Keep uncertainties visible.

## Reasoning
Why this option fits the approved objective.

## Alternatives
Meaningful alternatives and tradeoffs, or Not applicable with reason.

## Consequences
Player/maintenance/economy/co-op/save/localization implications and follow-up work.

## Supersedes / superseded by
Record links when applicable.
```
