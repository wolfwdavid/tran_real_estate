---
phase: 23-renter-price-badges-agent-calendar-export
plan: 06
subsystem: agent-web
tags: [agent, calendar, export, dialog, mutation-proof]
requires: [23-05]
provides:
  - "CalendarExport.svelte: bulk button, status lines, preview dialog, openFor(taskId)"
  - "Per-task 'Calendar file' button on open, non-sample rows of the full Today queue"
affects: [23-07]
requirements: [AGT-08, AGT-09]
key-files:
  created:
    - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
    - apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts
  modified:
    - apps/web/src/lib/features/agent/tasks/TodayQueue.svelte
    - apps/web/src/lib/features/agent/tasks/TaskRow.svelte
decisions:
  - "One derived export object feeds the event list, the file text and the download"
  - "Opt-in reset is a $effect on open; Dialog.Content unmounts on close, so details and scroll regions reset naturally"
  - "siteUrl is a required prop; only TodayQueue imports SITE_URL"
metrics:
  tasks: 2
  completed: 2026-12-10
---

# Phase 23 Plan 06: Calendar export dialog Summary

Preview dialog plus bulk and per-task actions on the full Today queue; phone and email are opt-in per open and the shown file text is the exact download.

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | CalendarExport.svelte, TodayQueue and TaskRow mounting | fe57073 |
| 2 | Browser tests (6) and mutation proof | 0163d53 |

## Tests

- Node: task-ui.test.ts + calendar-export.test.ts, 31 passed.
- Browser (`vitest.browser.config.ts`, project web-browser): CalendarExport.browser.test.ts, 6 passed.
- eslint, `pnpm banned`, `pnpm check` (0 errors, 0 warnings) green.

## Mutation proofs

One edit at a time to `CalendarExport.svelte`, reverted by hand; tree has no mutation.

| Guard | Edit | Red test |
| ----- | ---- | -------- |
| checkbox gates details | derived `build(includeDetails)` to `build(true)` | "opens a preview ... no phone or email by default"; "reopening starts unticked ..." |
| reset on reopen | open effect `includeDetails = false` to `= includeDetails` | "reopening starts unticked with the file contents closed" |
| download text source | download uses `build(false).text` instead of the shown result | "the file that downloads is exactly the text shown" |

All three caught on the first attempt; no extra test needed.

## Deviations from Plan

- The browser project is named `web-browser` but lives in `apps/web/vitest.browser.config.ts`; it is run with `--config`, not `--project`, from `apps/web`.
- The test unfolds RFC 5545 folded lines (`\r\n `) before searching the file text for "Email: ..." (the real file folds at 75 octets).
- Two `svelte-ignore a11y_no_noninteractive_tabindex` comments on the two `role="region" tabindex="0"` scroll regions (UI-SPEC requires them focusable).
- `grep -ci sync` is 1 in CalendarExport.svelte and TaskRow.svelte: both are the keyword `async` (allowed; `pnpm banned` passes).

## Not verified

Focus return to the opening button after close, 375px/1280px layout widths, axe on the open dialog (plan 07 e2e), and the dialog's visual look. The per-task button's wiring through TodayQueue (`exporter.openFor`) is covered by type-check only; TaskRow button presence is browser-tested.
