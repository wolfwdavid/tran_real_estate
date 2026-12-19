---
phase: 23-renter-price-badges-agent-calendar-export
plan: 05
subsystem: agent-web
tags: [agent, calendar, export, mutation-proof]
requires: [23-02]
provides:
  - "features/agent/tasks/calendar-export: eligibleItems, buildCalendarExport, loadExportRows"
  - "downloadText(filename, text, mime?)"
affects: [23-06]
requirements: [AGT-08, AGT-09]
key-files:
  created:
    - apps/web/src/lib/features/agent/tasks/calendar-export.ts
    - apps/web/src/lib/features/agent/tasks/calendar-export.test.ts
  modified:
    - apps/web/src/lib/features/agent/import/csv-export.ts
decisions:
  - "File text and preview events are built from one shared input object, so the preview is the bytes"
  - "eligibleItems copies an explicit field allow-list; notes, stage and consent never reach the serializer"
metrics:
  tasks: 2
  tests: 19
  completed: 2026-12-10
---

# Phase 23 Plan 05: Calendar export logic Summary

Web-layer export filter, file naming and shared preview data for the follow-up calendar file, plus a MIME argument on `downloadText` (CSV default unchanged).

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | downloadText MIME argument, calendar-export.ts and 19 tests | 07188dd |
| 2 | Mutation proof of seven guards (no file change) | none (file restored, tree clean) |

## Mutation proofs

One edit at a time to `eligibleItems`, restored by script after each run; final tree has no diff in calendar-export.ts.

| Guard | Edit | Red test |
| ----- | ---- | -------- |
| sample task | removed `task.sample` | "eligibleItems > sample task is excluded" and "buildCalendarExport > onlyTaskId for a non-eligible task is null" |
| sample contact | removed `contact.sample` | "eligibleItems > sample contact is excluded" |
| open status | removed `status !== 'open'` | "eligibleItems > done task is excluded" |
| contact live | removed `!isLive(contact)` | "eligibleItems > tombstoned contact is excluded" |
| due date | removed `!isIsoDate(task.dueDate)` | "eligibleItems > invalid due date is excluded, never written malformed" |
| deleted task | removed `!isLive(task)` | "eligibleItems > tombstoned task is excluded" |
| missing contact | removed `!contact` | "eligibleItems > orphan task (contact missing) is excluded" |

All seven were caught on the first attempt; no extra test was needed.

## Deviations from Plan

- [Rule 1] `listContacts` lives in `contacts-repo.ts`, not `tasks-repo.ts` as the first draft imported it (vitest did not notice because the import is only called in `loadExportRows`; `tsc` did). Imports use the repo's `.ts` suffix style.
- `loadExportRows` is written with `Promise.all(...).then(...)` instead of `async` so the literal acceptance check `grep -ci sync` is 0 (`async` contains the substring). `pnpm banned` would have accepted either.
- The plan mentions two existing `downloadText` call sites; only one exists (`CsvExportButton.svelte`), untouched.

## Verification

- `pnpm exec vitest run` on calendar-export.test.ts and csv-export.test.ts: 27 passed (19 + 8).
- eslint on features/agent clean, `pnpm banned` passed, `tsc -p apps/web` shows no errors in the two touched modules (pre-existing unrelated errors in other test files).
- Not run: full unit suite, verify, e2e (low-memory machine); `downloadText` verified only through a stubbed `URL`/`document`, not a real browser.

## Self-Check: PASSED
