---
phase: 23-renter-price-badges-agent-calendar-export
plan: 07
subsystem: agent-web
tags: [e2e, calendar, gates, uat]
requires: [23-06]
status: partial-awaiting-owner-checkpoint
requirements: [AGT-08, AGT-09, RENT-09, RENT-10, RENT-11]
key-files:
  created:
    - apps/web/tests/e2e/agent-calendar.spec.ts
    - .planning/phases/23-renter-price-badges-agent-calendar-export/23-HUMAN-UAT.md
  modified:
    - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
---

# Phase 23 Plan 07: Calendar e2e, phase gates and owner UAT (PARTIAL)

Tasks 1 and 2 are done. Task 3 (owner UAT) is a blocking checkpoint and is NOT done; nothing in 23-HUMAN-UAT.md has been checked.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1a | Fix: bulk button stays enabled so focus returns to it | 7d0d2a5 |
| 1 | agent-calendar Playwright spec (7 tests) | 44c3341 |
| 2 | Gates at final head and 23-HUMAN-UAT.md | 43c4d8a |

## Gates (head 43c4d8a, builds made at this head)

| Gate | Result |
| ---- | ------ |
| pnpm banned | passed (466 files) |
| pnpm check | 0 errors, 0 warnings (web 3259 files, extension 1067) |
| eslint on all phase source files | exit 0 |
| prettier --check on phase source files | clean, except results-ui.test.ts: working copy has CRLF, the committed blob is LF and formats clean at base and head (checkout artifact, not a defect) |
| 6 unit files (core price-badge, ics, web price-badges, calendar-export, since-counts, saved-searches) | 113 passed |
| CalendarExport.browser.test.ts | 6 passed |
| agent-calendar.spec.ts, root | 7 passed |
| renter-badges.spec.ts + agent-calendar.spec.ts, sub | 12 passed |
| build:root, build:sub, build:configured (separate, in order) | all done |
| budget:assert | passed, 12 gated routes within 60 KB |
| csp:assert | passed, 48 pages x 3 builds |
| seo:assert | passed, 47 pages x 3 builds |
| pnpm audit:deps | no known vulnerabilities |
| diff vs phase_base: csp script, package.json files, lockfile, data dir, format.ts/dates.ts/history.ts | empty |
| changed files vs phase_base | only plan files_modified and planning files; .planning/config.json not committed |

Not run (by instruction): pnpm verify, full unit suite, pnpm test:e2e, smoke:local. Later docs commits (this SUMMARY) move HEAD past the build stamp; no source changed after the builds.

## Spec coverage (T-23-05, T-23-03)

Real download name and bytes (no BOM, CRLF, 2 VEVENTs, overdue task keeps its date, no phone or email by default); preview text equals file bytes; opt-in adds phone and email, reopen resets box and closes details; per-task button gives 1 event; compact queue and Done today rows have no export button; sample-only empty state; axe clean closed and open (box ticked, contents open); focus into the title, Tab and Shift+Tab trapped, focus returns after Escape, Cancel and download for both bulk and per-task openers; zero RentCast requests in every test.

## Deviations from Plan

**1. [Rule 1 - Bug] Focus was not returned to the bulk button after the dialog closed.**
- Found by the new focus test (plan 06 left this unverified).
- Cause: the bulk button had `disabled={pending}`; a disabled button drops focus in Chromium, so the dialog recorded no opener and returned focus to body.
- Fix: removed `disabled={pending}` (start() already ignores a second press). 1 line plus a comment.
- File: apps/web/src/lib/features/agent/tasks/CalendarExport.svelte, commit 7d0d2a5. Rebuilt, 7/7 root and 12/12 sub pass; browser test still 6/6.

**2. Test data.** The plan's phone '555-0100' fails quick-add validation (10 digits needed); the spec uses '(555) 555-0100'.

**3. Acceptance count.** `grep -c expectHydrated` is 4, not 6: it is called inside the shared `seed` and `openToday` helpers used by all tests, rather than inline per test.

**4. Preview-vs-file.** The preview text equals the file byte for byte (folded lines included); the phone/email assertions on file text unfold RFC 5545 line folds first.

## Known Stubs

None.

## Awaiting

Task 3, owner UAT, rows 1 to 8 in 23-HUMAN-UAT.md.
