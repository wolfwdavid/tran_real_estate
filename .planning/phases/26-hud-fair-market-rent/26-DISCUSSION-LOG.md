# Phase 26: HUD Fair Market Rent - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-16
**Phase:** 26-hud-fair-market-rent
**Areas discussed:** Where the line appears, Side by side or with a difference, The caveat and wording, Missing or unclear cases

---

## Where the line appears

| Question | Options | Selected |
|----------|---------|----------|
| Placement | Renter and investor estimates; Renter fair-rent check only; Investor analyzer only | Renter and investor estimates |
| Trigger | Show with ZIP and bedrooms; Only beside an estimate | Show with ZIP and bedrooms |

**User's choice:** The recommended option in both.
**Notes:** None.

---

## Side by side or with a difference

| Question | Options | Selected |
|----------|---------|----------|
| Difference | Two numbers only; Plain dollar difference | Two numbers only |
| Label | Full label with a HUD tag; Short label, details in the note | Full label with a HUD tag |

**User's choice:** The recommended option in both.
**Notes:** None.

---

## The caveat and wording

| Question | Options | Selected |
|----------|---------|----------|
| Caveat presentation | Short line plus a note to open; Note to open only | Short line plus a note to open |
| Note content (multi-select) | Includes utilities; Housing authority sets the real amount; Link to HUD's page; "Not endorsed by HUD" line | All four |

**User's choice:** The recommended presentation, and all four content items.
**Notes:** None.

---

## Missing or unclear cases

| Question | Options | Selected |
|----------|---------|----------|
| Five or more bedrooms | Say it is not published; Show the 4-bedroom figure; Hide the line | Say it is not published |
| No single area matched | Short "not available" line; Hide the line; List each area for a split ZIP | Short "not available" line |

**User's choice:** The recommended option in both.
**Notes:** A failed file load shows the same "not available" line.

---

## Claude's Discretion

- The ZIP or county join to a HUD area, after research.
- Committed data file or generated at deploy, depending on HUD's terms.
- File shape, shard size, which fiscal year ships, the staleness rule.
- Wording, loading state, where the refresh command is documented.

## Deferred Ideas

- Plain dollar difference (declined).
- One line per area for a split ZIP (declined for this phase).
- Small Area FMR by ZIP; FMR history; FMR in the Market Snapshot report.
- FMR on owned-portfolio cards.
