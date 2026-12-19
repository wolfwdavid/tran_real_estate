# Phase 24: Investor Sensitivity Sliders - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-11
**Phase:** 24-investor-sensitivity-sliders
**Areas discussed:** Slider ranges and inputs, Comparison layout, Apply to deal behaviour, Break-even readouts

---

## Slider ranges and inputs

| Question | Options presented | Selected |
|----------|-------------------|----------|
| What the number box shows | Actual value / Change from baseline / You decide | Actual value |
| Rent range | ±20% in 1% steps / ±30% in 1% steps / ±10% in 0.5% steps | ±20% in 1% steps |
| Rate range | ±3 points in 0.25 steps / ±2 points in 0.125 steps / ±5 points in 0.25 steps | ±3 points in 0.25 steps |
| Vacancy | ±10 points around baseline / Fixed 0% to 25% / You decide | ±10 points around baseline |
| Typed value off-step or out of range | Accept exact, cap at range / Snap to nearest step / Accept anything typed | Accept exact, cap at range |

**Notes:** All recommended options taken.

---

## Comparison layout

| Question | Options presented | Selected |
|----------|-------------------|----------|
| Which results are compared | Four headline results / Headline four plus NOI and payment / Every result | Four headline results |
| Placement | Under the results / Inside the results panel / You decide | Under the results |
| Open state | Collapsed, opens on tap / Always open / Open on desktop, collapsed on phone | Collapsed, opens on tap |
| Marking the what-if figures | "What if" label plus a note / Labels only / You decide | "What if" label plus a note |

**Notes:** All recommended options taken.

---

## Apply to deal behaviour

| Question | Options presented | Selected |
|----------|-------------------|----------|
| Guard on Apply | Apply at once, with Undo / Confirm first / Apply at once, no Undo | Apply at once, with Undo |
| Apply scope | All together / Per slider as well | All together |
| Form edits while sliders are moved | Reset only the edited lever / Reset all sliders on any edit / Keep everything | Reset only the edited lever |

**Notes:** All recommended options taken.

---

## Break-even readouts

| Question | Options presented | Selected |
|----------|-------------------|----------|
| DSCR target | DSCR 1.0 only / Add an editable lender target | DSCR 1.0 only |
| Basis | Follow the sliders / Saved deal only / Both columns | Follow the sliders |
| No break-even or out of slider range | Show real figure, or reason / Only within slider range / You decide | Show real figure, or reason |

**Notes:** All recommended options taken.

---

## Claude's Discretion

- Internal representation that reconciles exact typed values with integer-step sliders
- Rate break-even search bound and solver method
- Wording, announcements, Undo duration
- Sample-deal availability (default yes)

## Deferred Ideas

- Editable lender DSCR target as a fifth break-even
