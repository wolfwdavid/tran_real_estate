# Phase 27: Gates and Records Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-19
**Phase:** 27-gates-and-records-foundation
**Areas discussed:** Dependabot PR policy

Areas offered: Dependabot PR policy, Budget gate tightening, UAT evidence rule, HUD benchmark look and wording. The owner selected the first only.

---

## Dependabot PR policy

### Which PRs the phase decides

| Option | Description | Selected |
|--------|-------------|----------|
| All open at phase start | Decide #29, #25, #21, #13, #11; record #23 as already closed; update the requirement wording | ✓ |
| Only the named ones | Decide #21, #13, #11; leave #29 and #25 as new debt | |

### The grouped PR #29 (22 updates)

| Option | Description | Selected |
|--------|-------------|----------|
| Merge whole if gates pass | Rebase, full gates, merge if green; on failure close, ignore the failing package, regroup | ✓ |
| Split by risk | Patch updates together, framework packages one at a time | |

### Failing or major-bump PRs

| Option | Description | Selected |
|--------|-------------|----------|
| Close with reason | Close stale or obsolete PRs; a major bump merges only if every gate passes with no code change | ✓ |
| Fix forward | Spend phase time making failing PRs pass | |

### Approval

| Option | Description | Selected |
|--------|-------------|----------|
| One approval per PR | Show gate results per PR and wait before each merge | ✓ |
| One approval for the batch | Approve once, merge green ones in sequence | |

**Notes:** none beyond the selections.

---

## Claude's Discretion

Budget gate tightening, UAT evidence rule, HUD benchmark look and wording (Phase 26 IN-05 and IN-06), record items, order and push cadence. Defaults are recorded in CONTEXT.md.

## Deferred Ideas

None.
