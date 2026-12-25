# Phase 30: FMR Consumers - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 30-fmr-consumers
**Areas discussed:** Small Area line layout, Spans / not-on-file wording, History table, Snapshot report block

---

## Small Area line layout

| Question | Options presented | Selected |
|----------|-------------------|----------|
| What the block shows when HUD has a ZIP figure | Both, ZIP first / Both, metro first / ZIP figure only | Both, ZIP first |
| Fallback when there is no ZIP figure | Metro line plus a note / Metro line, no note | Metro line plus a note |
| When `safmr.json` is fetched | Automatically / On request | Automatically |
| Where the line appears | Both existing blocks / Deal Analyzer only / Fair Rent Check only | Both existing blocks |

**User's choice:** the recommended option on all four.
**Notes:** none.

---

## Spans / not-on-file wording

| Question | Options presented | Selected |
|----------|-------------------|----------|
| ZIP under more than one area | Plain statement / Name the areas | Plain statement |
| ZIP not in HUD's files | Keep today's line / Add a pointer to HUD | Keep today's line |
| `safmr.json` fails to load | Say it could not load, with retry / Treat as not on file / Show metro figure with a warning | Say it could not load, with retry |

**User's choice:** the recommended option on all three.
**Notes:** none.

---

## History table

| Question | Options presented | Selected |
|----------|-------------------|----------|
| How it opens | Expand under the block / Dialog / Always visible | Expand under the block |
| Bedroom sizes | All five sizes / Selected size only | All five sizes |
| Labelling when the main line is a ZIP figure | Label it as the area's history / Hide history when the ZIP figure is shown | Label it as the area's history |
| How a gap is shown | Row with "Not comparable" / Row with a dash / Leave the year out | Row with "Not comparable" |

**User's choice:** the recommended option on all four.
**Notes:** none.

---

## Snapshot report block

| Question | Options presented | Selected |
|----------|-------------------|----------|
| Fit in the builder | Seventh toggle, on by default / Seventh toggle, off by default / Always included | Seventh toggle, on by default |
| Figures | ZIP figure with metro beside it / Metro figure only | ZIP figure with metro beside it |
| Bedroom sizes | All five as a small table / Match the rent-by-bedroom table | All five as a small table |
| History in the report | No, current year only / Yes, add the history table | No, current year only |

**User's choice:** the recommended option on all four.
**Notes:** none.

---

## Claude's Discretion

- Exact wording of new lines, notes, captions and labels.
- How sample (keyless demo) mode keeps showing a sample figure.
- What a snapshot does when the FMR files fail to load while it is built.
- Loading states, retry mechanics, component structure, the shape of the frozen `fmr` key, table markup and narrow-screen layout.

## Deferred Ideas

- Naming the candidate areas for a spanning ZIP (needs a data change).
- A link to HUD's lookup page on the "not on file" line.
- The five-year history inside the Market Snapshot report.
