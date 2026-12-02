---
name: architecture-decision-record
description: This skill applies to requests to write an ADR, review an architecture decision record, document why a system uses one technical approach over another, or supersede an earlier architecture decision. It covers choices about system boundaries, data, contracts, infrastructure, and operations.
---

# Architecture Decision Records

Write an ADR when a choice constrains future work: for example, which service owns data or what consistency a cache promises. Keep ordinary implementation details in a PR or guide. For a rule about what people see or do in an interface, prefer a design decision record. Link the two only when there are two distinct decisions.

## Workflow

1. **Find the precedent and format.** Search existing records by topic before allocating an ID. If an ADR already settles the same question, cite it and identify what would change before drafting another. Read repository instructions, the local template, and representative recent records where available. In a repository with `architecture-decision-record/template.md`, use that file for the section order and adjacent records for the numbered heading and filename. Local conventions take precedence over the fallback below.
2. **Identify one decision.** Name the affected systems, the constraint driving the choice, and what remains outside its scope. Separate confirmed facts from assumptions. Record known authors and deciders; mark unknowns as pending rather than inferring a decision owner or approval date from Git history.
3. **State the rule.** Write a sentence another engineer could use to choose between two implementations. For example, “Invalidate cached pages that reference the changed document” defines a behavior; “Improve caching” does not. Keep rollout steps in a linked implementation plan.
4. **Explain the trade-off.** Compare options actually considered, including keeping the current approach where relevant. Identify the constraint that tipped the decision. For each material benefit, cost, or failure mode, explain who or what it affects. Distinguish a measurement from an expectation; link benchmarks with their environment and limitations when they matter.
5. **File and verify.** Check that the identifier, filename, heading, and links agree. Update an index only if the repository maintains one. Read the record once as a future maintainer: is it clear what would justify revisiting this choice?

## Status, authority, and history

- Use the project's status lifecycle exactly. A common lifecycle is **Proposed** (seeking a decision), **Accepted/Approved** (decided), **Deprecated** (no longer recommended, but not necessarily replaced), and **Superseded** (replaced by a linked decision). Projects may use different terms; do not normalize them without instruction.
- Default an unconfirmed decision to Proposed. An implementation is evidence of current behavior, not of approval; likewise, an accepted ADR does not prove rollout is complete.
- Revise proposals in place. To reverse an accepted decision, write a successor explaining what changed. Once accepted, mark the predecessor superseded and link both records according to local practice. Preserve the earlier reasoning; a draft replacement alone does not retire it.

## Portable starting template

Use this fallback when there is no local template. Omit unused optional sections. If the record replaces another, add `supersedes` to the frontmatter when that matches local practice.

```markdown
---
title: <Short, descriptive title>
status: Proposed
date: <YYYY-MM-DD>
author: <Person or team>
deciders: <People or team with decision authority>
---

# ADR-<NN>: <Short, descriptive title>

## Context

Describe the problem, why a decision is needed, and relevant constraints,
assumptions, goals, and evidence. Do not present the chosen solution here as
though it were already settled.

## Decision

State what is decided and its scope clearly enough to guide implementation.

## Consequences

### Positive

- <Expected benefits>

### Negative

- <Costs, risks, trade-offs, and accepted limitations>

## Alternatives Considered

- **<Option, including the status quo where relevant>** — <why it was chosen
  or rejected against the decision criteria>

## Notes (optional)

Related ADRs, sources, follow-up work, verification, or links to a replacement.
```

## Numbering and links

For a numbered series, match the local shape (for example `architecture-decision-record/adr-07-cache-invalidation.md` and `# ADR-07: Cache invalidation`). Inspect existing and pending records, including WIP directories: companion plans can share a number, so counting files is unreliable. Take the next unallocated number at the end of the sequence; leave historical gaps and collisions alone. Use relative Markdown links between repository files so the reasoning travels with the code.
