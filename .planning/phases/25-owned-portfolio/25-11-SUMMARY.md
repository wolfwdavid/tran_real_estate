---
phase: 25-owned-portfolio
plan: 11
subsystem: investor-portfolio
tags: [gates, validation, uat, task-id-map]
requires: [25-10]
provides: [phase gate record, task id map, owner UAT record]
affects: []
requirements: [INV-10, INV-11, INV-12, INV-13, INV-14]
requirements-completed: [INV-10, INV-11, INV-12, INV-13, INV-14]
key-files:
  created:
    - .planning/phases/25-owned-portfolio/25-HUMAN-UAT.md
  modified:
    - .planning/phases/25-owned-portfolio/25-VALIDATION.md
    - apps/web/tests/e2e/investor/portfolio.spec.ts
decisions:
  - "Owner UAT delegated 2026-12-18: wording and default decisions kept at the recommended defaults; machine-checkable rows run on the owner's behalf; the real phone row is deferred."
metrics:
  tasks: 2
  completed: 2026-12-18
---

# Phase 25 Plan 11: Phase gate, task id map and owner UAT Summary

The phase gate was run on fresh builds, the validation map was filled with task ids, and the owner UAT is closed with one row deferred because it needs a real phone. The deferred row is open debt, not a pass.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1a | Drop `test.slow()` from the 375 px portfolio test (runs in under 6 s) | e0620027 |
| 1b | Expect the privacy page's new last-updated date | 03cdda42 |
| 1 | Gate run, task id map, owner UAT rows | a3159e45 |
| 2 | Owner UAT (delegated, see below) | this close-out |

Post-checkpoint commits: verification report (234bf31e), code review (c9117635) and its fixes WR-01 to WR-03, IN-03, IN-04 (074ff016, 6a35d40c, 2550f5ba, 7b5d1c03, 9337fcb4, report f55ae541), security audit (aa017bbb), and the dependency overrides that cleared the open audit item (8557837c css-what to 8.1.0, cb6b5cba semver to 7.8.6 for GHSA-rfgr-cjwv-66j6).

## Gate evidence (25-VALIDATION.md, run 25-11-T1, 2026-12-16)

check, lint, banned, ui:guard, test:unit (418 files, 8253 tests), three builds, csp, seo, budget, Playwright root (whole suite), sub (whole suite) and configured (56), smoke:local, guard, fixtures, hygiene, secrets, workflows all green. `pnpm audit:deps` then reported one moderate advisory (semver, dev toolchain, not from this phase); it was cleared by cb6b5cba and the milestone gate at 90ec8a66 (2026-12-18) records `pnpm audit:deps` clean. Mutation evidence (10 mutations, each with an observed failing test and reverted) is in the SUMMARYs of plans 01, 02, 03 and 10 (mutation 9, zero calls, in 25-10-SUMMARY).

## Owner UAT outcome (25-HUMAN-UAT.md, 16 rows)

The owner delegated the UAT on 2026-12-18. Result: 15 passed or accepted, 1 deferred.

- Passed (checked on the owner's behalf by Playwright script, spec or arithmetic): rows 1, 2, 5, 6, 7, 13. Not covered: a real phone with an on-screen keyboard; row 6 used synthetic figures, not the owner's own property.
- Accepted on delegation, recommended default kept: rows 3, 4, 8, 9, 10, 11, 12, 14, 16.
- Deferred, still open: row 15 (real iPhone or Android with the on-screen keyboard).

## Deviations from Plan

- Task 2 was not a live owner session: it was delegated, as above.
- The one open gate item (audit:deps) was closed by dependency overrides made outside this plan (8557837c, cb6b5cba), not by a change in this phase.

## Known Stubs

None.

## Self-Check: PASSED

25-HUMAN-UAT.md and 25-VALIDATION.md exist; commits a3159e45, e0620027, 03cdda42 present.
