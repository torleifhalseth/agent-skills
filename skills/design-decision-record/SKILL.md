---
name: design-decision-record
description: This skill applies to requests to write, review, or supersede a design decision record (DDR), such as “document why we chose this interaction” or “record when this design pattern applies.” It covers product and UX decisions, including their evidence, alternatives, and exceptions.
---

# Design Decision Record

Write a short, traceable record when a design choice is consequential, non-obvious, disputed, or likely to be revisited. Preserve the reasoning and boundaries of the decision—not just a description of the final screen.

## Choose the right artifact

- **Design annotation:** clarify a local detail that is understandable in context and unlikely to need durable rationale (for example, what a control does in one mockup).
- **Ticket or task:** assign and track work, acceptance criteria, or a one-off implementation detail. Link a DDR when the rationale should outlive the task.
- **Design decision record:** document a product or interaction choice whose rationale, scope, trade-offs, exceptions, or future validation matter beyond the current artifact.
- **Architecture decision record (ADR):** use the team's ADR for a primarily technical or architectural decision. If it materially constrains the user experience, link a focused DDR or add the user-facing implications to the ADR rather than duplicating its technical rationale.

Check existing records and pattern guidelines first. If the example simply applies an established rule, link to it. If the example changes the rule, name the exception. Match the team's template, location, language, naming, and approval conventions where they exist. Otherwise use the short Markdown template below; no ID scheme or design tool is needed. Link directly to the relevant flow, component state, or research finding rather than leaving readers to search an entire file.

## Write the record

1. **Establish context.** State the user need or problem, who is affected, and where it occurs. Cite observed evidence and its source when available. Clearly label assumptions, unknowns, or constraints; never present invented research or consensus as fact.
2. **Make the decision precise.** Record the selected behavior or design, its scope, and meaningful exceptions. Describe what is included and what is not, so implementation and review can distinguish this decision from adjacent cases.
3. **Show the choice.** Include realistic alternatives considered—including the status quo when relevant—and why each was accepted or not. Ground rationale in evidence where possible; otherwise say what judgment or assumption the choice depends on. Avoid straw alternatives.
4. **Capture implications.** Note important benefits, costs, accessibility or content implications, dependencies, and risks. Include only relevant consequences; an empty list of generic pros and cons adds little.
5. **Make it verifiable.** Say how to check both the intended behavior and the assumption behind it. Distinguish a visual or accessibility check from evidence that people understand the design. Give a concrete reason to revisit when one is known.
6. **Keep the history clear.** Use Proposed if approval is unknown; a mockup is not a sign-off. Revise a proposal in place. If an accepted decision changes, link the replacement in both directions once it is accepted and preserve the original rationale.

## Template

Copy and omit optional headings that do not help. Follow local conventions for status, ownership, dates, and links.

```markdown
# <Decision title>

- Status: <local status>
- Decision authority / owner: <person, role, or group; or pending>
- Date: <date, if useful>
- Related: <design, ticket, research, ADR, code, or other stable references>

## User need and context
<Who needs what, where, and why? Cite evidence and its source. Mark assumptions
and unknowns explicitly.>

## Decision and scope
<What exactly are we choosing? State where it applies, what it excludes, and
any meaningful exceptions.>

## Alternatives and rationale
- **Chosen: <option>** — <why; evidence or stated assumption>
- **<alternative>** — <why not, or when it might be preferable>
- <Add only alternatives actually considered.>

## Consequences
<Material benefits, costs, risks, dependencies, or impacts. Omit if none are
usefully stated.>

## Validation and revisit
<How and when will we check whether this works? What evidence or change would
prompt a revisit? If not yet known, say so and assign the next step if useful.>

## History
<If changed: link the superseding decision and summarize the transition.>
```

## Small illustrative example

Illustrative proposal, not a usability finding:

```markdown
# Use one navigation cue per search result

- Status: Proposed

## User need and context
People scanning results need to recognize which rows open a destination. We
assume one visible cue is enough; we have no usability evidence for that yet.

## Decision and scope
End a navigable search-result row with a chevron. If its title is already
underlined, omit the chevron. The whole row remains one link in either case.
This rule does not apply to inline links elsewhere.

## Alternatives and rationale
- **One cue per row:** follows the existing list pattern and leaves more room
  for long titles when the underline already signals a link.
- **Chevron on every row:** gives the list a uniform right edge but repeats the
  navigation cue beside an underlined title.

## Consequences
Rows with and without chevrons have different visual endings. The chevron is
decorative; it must not become a second focus stop or accessible link name.

## Validation and revisit
Check that Tab focuses each row once and that its title wraps at narrow widths.
In a task test, ask people to open a result without prompting them where to
click. Revisit if they repeatedly miss rows that rely on the underline alone.
```
