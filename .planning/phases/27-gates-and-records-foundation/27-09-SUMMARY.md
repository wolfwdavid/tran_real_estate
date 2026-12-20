---
phase: 27-gates-and-records-foundation
plan: 09
subsystem: planning-records
tags: [DEBT-13, records-only, dispositions]
requires: [27-08]
provides:
  - Disposition (Phase 27) sections in 18-VALIDATION, 18-VERIFICATION, 19-REVIEW, 20-REVIEW and 21-REVIEW
  - SMOKE-08 listed in 18-05-SUMMARY requirements-completed
  - v1.2 audit "Phase 27 closure" section
key-files:
  modified:
    - .planning/milestones/v1.2-phases/18-live-smoke-stability/18-05-SUMMARY.md
    - .planning/milestones/v1.2-phases/18-live-smoke-stability/18-VALIDATION.md
    - .planning/milestones/v1.2-phases/18-live-smoke-stability/18-VERIFICATION.md
    - .planning/milestones/v1.2-phases/19-js-budget-accuracy-headroom/19-REVIEW.md
    - .planning/milestones/v1.2-phases/20-ci-release-gates/20-REVIEW.md
    - .planning/milestones/v1.2-phases/21-site-docs-rollback-drill/21-REVIEW.md
    - .planning/milestones/v1.2-MILESTONE-AUDIT.md
requirements-completed: [DEBT-13]
completed: 2026-12-19
---

# Phase 27 Plan 09: Phase 18 to 21 record dispositions Summary

Every Phase 18, 19, 20 and 21 record item now has a recorded disposition with a reason, commit or run id. No code file changed.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 Phase 18 records | 71e8fc72 | SMOKE-08 added to 18-05 requirements-completed; `nyquist_compliant` left false with reasons; W1-W6, I1-I3 and the 1,535 projection dispositioned in 18-VERIFICATION |
| 2 Phase 19-21 dispositions and audit | 74330320 | Disposition tables in the three reviews; audit gets a "Phase 27 closure" section |

## Dispositions

| Item | Disposition |
| ---- | ----------- |
| 19 WR-01 | fixed `d5e38870` (27-01) |
| 19 WR-02 | fixed `4819a886` (27-02) |
| 19 WR-03 | fixed `71d73d25` then final rule `7632de42` (27-02, 27-04, owner decision D-06: headroom on page code; page code plus tracker within 60 KB) |
| 19 WR-04 | fixed `432eb1db`, `ea11d0ee` |
| 19 WR-05 | fixed `432eb1db`, `a9d5fbb1` |
| 19 WR-06 | fixed earlier `e88d511f`, hardened by 27-03 (`e834e700`, `adb4ec85`) |
| 19 IN-01, IN-02, IN-05, IN-06 | open-info, with reasons |
| 19 IN-03 | carried to plan 27-11 (conditional on a one-line change) |
| 19 IN-04 | open-info (no plan changes it) |
| 20 IN-01 | closed, runner-supplied value, no code change |
| 20 IN-02 | carried, future work, no named phase |
| 20 IN-03 | closed as accepted design limit |
| 20 IN-04 | carried, not worth fixing now |
| 21 IN-05 | fixed in 27-05 (`f91a7eed`, `01d7be64`); README row checked |
| 21 IN-01, IN-02, IN-03, IN-04, IN-06, IN-07 | carried with reasons |
| 18 W1, W2, W3, W5, 1,535 projection | carried, with reasons; none fixed |
| 18 W4, W6 | already closed or closed by the 2026-11-28 drill |
| 18 SMOKE-08 field | fixed in the record |
| 18 nyquist_compliant | left false: sign-off rows cannot be ticked from recorded evidence |

## Verification

- `pnpm exec vitest run --project scripts scripts/stale-records.test.ts`: 9 passed.
- `pnpm lint`: 0 errors, 1 pre-existing warning (GenerationPanel.svelte); prettier clean.
- `pnpm exec vitest run --project scripts`: 54 files, 1735 tests passed.
- All cited SHAs verified with `git cat-file -e`; stats of the 27-01 to 27-05 commits read to confirm what each changed.

## Deviations from Plan

None. `.planning/config.json` was left unstaged. The `requirements-completed` line carries a trailing YAML comment citing the drill.

## Known Stubs

None.

## Self-Check: PASSED

Commits 71e8fc72 and 74330320 exist; all seven records edited.
