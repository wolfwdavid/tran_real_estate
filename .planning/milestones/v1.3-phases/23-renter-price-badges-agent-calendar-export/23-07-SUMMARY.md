---
phase: 23-renter-price-badges-agent-calendar-export
plan: 07
subsystem: agent-web
tags: [e2e, calendar, gates, uat]
requires: [23-06]
status: complete-with-deferred-device-rows
requirements: [AGT-08, AGT-09, RENT-09, RENT-10, RENT-11]
requirements-completed: [AGT-08, AGT-09, RENT-09, RENT-10, RENT-11]
key-files:
  created:
    - apps/web/tests/e2e/agent-calendar.spec.ts
    - .planning/phases/23-renter-price-badges-agent-calendar-export/23-HUMAN-UAT.md
  modified:
    - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
metrics:
  completed: 2026-12-18
  tasks: 3
---

# Phase 23 Plan 07: Calendar e2e, phase gates and owner UAT Summary

The agent calendar export is proven end to end in a real browser, the phase gate was run at a fresh head, and the owner UAT is closed with four rows deferred because they need a real device or account. The deferred rows are open debt, not passes.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1a | Fix: bulk button stays enabled so focus returns to it | 7d0d2a5 |
| 1 | agent-calendar Playwright spec (7 tests) | 44c3341 |
| 2 | Gates at final head and 23-HUMAN-UAT.md | 43c4d8a |
| 3 | Owner UAT (delegated, see below) | this close-out |

Post-checkpoint commits: code review fixes (c1f957b3, 2f714b41, c2c78ba4, d4cfc574, 02be73fc, 59f6e2dc, dbe29673, 17ccedcc, 202528bc, 1f4e6310), the 375 px calendar button wrap (fdf12fa3), and from the milestone audit the calendar dialog containment fix when file contents are open (6ef19fbd).

## Gates (head 43c4d8a, builds made at this head; recorded in 23-VALIDATION.md)

| Gate | Result |
| ---- | ------ |
| pnpm banned | passed (466 files) |
| pnpm check | 0 errors, 0 warnings (web 3259 files, extension 1067) |
| eslint on all phase source files | exit 0 |
| 6 unit files (core price-badge, ics, web price-badges, calendar-export, since-counts, saved-searches) | 113 passed |
| CalendarExport.browser.test.ts | 6 passed |
| agent-calendar.spec.ts, root | 7 passed |
| renter-badges.spec.ts + agent-calendar.spec.ts, sub | 12 passed |
| build:root, build:sub, build:configured | all done |
| budget:assert, csp:assert, seo:assert | passed |
| pnpm audit:deps | no known vulnerabilities |
| diff vs phase_base: csp script, package.json files, lockfile, data dir | empty |

The whole-milestone gate on fresh builds at a later head is recorded in `.planning/milestones/v1.3-MILESTONE-AUDIT.md`.

## Spec coverage (T-23-05, T-23-03)

Real download name and bytes (no BOM, CRLF, 2 VEVENTs, overdue task keeps its date, no phone or email by default); preview text equals file bytes; opt-in adds phone and email, reopen resets box and closes details; per-task button gives 1 event; compact queue and Done today rows have no export button; sample-only empty state; axe clean closed and open; focus trap and return for bulk and per-task openers; zero RentCast requests in every test; (added 6ef19fbd) dialog fits at 375 and 320 with file contents open.

## Owner UAT outcome (23-HUMAN-UAT.md, 9 rows)

The owner delegated the UAT on 2026-12-18. Result: 5 passed (rows 4, 5, 7, 9 and 3 as accepted), of which 1 accepted by default on delegation (row 3) and 1 checked on the owner's behalf by script (row 4); 4 deferred: rows 1, 2, 6 and 8.

- Passed: row 4 (layout at 1280, 375, 320; found and fixed the dialog overflow, 6ef19fbd), row 5 (flagged defaults, accepted by the owner 2026-12-11), row 7 and row 9 (accepted 2026-12-11).
- Accepted on delegation: row 3 (badge tone).
- Deferred, still open: row 1 (import into Google, Apple, Outlook and re-import), row 2 (iOS Safari and Android download), row 6 (calendar wording versus what row 1 finds), row 8 (one live RentCast search to see whether payloads carry `history`).

Row 8 caveat: until it is run, the drop badge and the saved-search drop count may never appear on live results. This is unverified, not known to work.

## Deviations from Plan

**1. [Rule 1 - Bug] Focus was not returned to the bulk button after the dialog closed.** A disabled button drops focus in Chromium. Fix: removed `disabled={pending}` (start() already ignores a second press). Commit 7d0d2a5.

**2. Test data.** The plan's phone '555-0100' fails quick-add validation; the spec uses '(555) 555-0100'.

**3. Acceptance count.** `grep -c expectHydrated` is 4, not 6: it is called inside the shared helpers.

**4. Preview-vs-file.** Phone and email assertions on file text unfold RFC 5545 line folds first.

## Known Stubs

None.

## Self-Check: PASSED

agent-calendar.spec.ts and 23-HUMAN-UAT.md exist; commits 7d0d2a5, 44c3341, 43c4d8a present.
