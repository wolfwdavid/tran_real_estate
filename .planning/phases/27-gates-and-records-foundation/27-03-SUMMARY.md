---
phase: 27-gates-and-records-foundation
plan: 03
subsystem: affordability-slider
tags: [DEBT-14, loadOnce, mutation-proof, source-pin]
requires: [27-02]
provides:
  - loadOnce helper (once-per-lifetime lazy load, failure reported not thrown)
  - component source pin that fails if AffordabilityResult bypasses loadOnce
key-files:
  created:
    - apps/web/src/lib/features/shared/affordability/load-once.ts
    - apps/web/src/lib/features/shared/affordability/load-once.test.ts
    - apps/web/src/lib/features/shared/affordability/AffordabilityResult.loadonce-pin.test.ts
  modified:
    - apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte
requirements-completed: [DEBT-14]
completed: 2026-12-19
---

# Phase 27 Plan 03: loadOnce helper, source pin, mutation proof Summary

The slider once-only guard now lives in a 12-line pure helper with a counting-loader unit test, the component calls it from a top-level `const requestSlider = loadOnce(() => import('#lib/components/ui/slider/index.js'))`, and a source pin fails if the component stops doing so. Removing the guard fails the test (recorded below).

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 helper + unit test | e834e700 | 4 tests: exactly-once, onOk, reject no-retry, sync throw to onFail |
| 2 component wiring + pin + bytes | adb4ec85 | `sliderRequested` removed; pin test has the real-source case, a good snippet, and 2 planted-failure cases |
| 3 mutation proof | (no files; restored) | red then green, see below |

## Mutation proof

Removed `if (started) return;` from `load-once.ts` by hand and ran `pnpm exec vitest run --project web .../load-once.test.ts`:

```
x invokes the loader exactly once across repeated calls
x reports a rejection through onFail and does not retry
AssertionError: expected "vi.fn()" to be called 1 times, but got 3 times
AssertionError: expected "vi.fn()" to be called 1 times, but got 2 times
Tests  2 failed | 2 passed (4)
```

Restored the line by hand; `git diff --stat` on `load-once.ts` is empty; re-run: 4 passed. No build was stale (the builds below were made from the restored source).

## Verification

- `pnpm exec vitest run --project web .../load-once.test.ts`: 4 passed.
- `pnpm exec vitest run --project web .../AffordabilityResult.loadonce-pin.test.ts`: 4 passed.
- `pnpm exec vitest run --project web-browser .../AffordabilityResult.browser.test.ts`: 1 passed (project name `web-browser` is correct).
- `pnpm exec vitest run --project scripts scripts/test-lanes.test.ts`: 32 passed (run after each new test file; new files fall in the default parallel lane, no lane entry needed).
- `pnpm check`: 0 errors (web 3328 files, extension 1067). prettier and eslint clean on the affordability folder.
- Root build: `node scripts/assert-budget.mjs apps/web/build --require-tools` passed, 12 gated routes within 60 KB.
- Configured build: fails as expected on the same four tool pages (affordability over by 627 B, cap-rate 59 B, cash-on-cash 235 B, dscr 202 B). Plan 27-04 resolves this; limits untouched.

## Per-route initial JS (gz bytes), before (27-02 oracle) and after

| Route | Root before | Root after | Configured before | Configured after |
| ----- | ----------- | ---------- | ----------------- | ---------------- |
| tools/affordability/ | 58918 | 58949 (+31) | 59127 | 59160 (+33) |
| tools/cap-rate/ | 58403 | 58405 (+2) | 58592 | 58592 (0) |
| tools/cash-on-cash/ | 58580 | 58582 (+2) | 58768 | 58768 (0) |
| tools/dscr/ | 58546 | 58548 (+2) | 58735 | 58735 (0) |
| extension/ | 52782 | 52784 (+2) | n/a | 52969 |
| feedback/ | 56591 | 56593 (+2) | n/a | 56815 |
| for-agents/ | 57452 | 57454 (+2) | n/a | 57682 |
| for-investors/ | 57576 | 57578 (+2) | n/a | 57806 |
| for-renters/ | 57559 | 57561 (+2) | n/a | 57790 |
| tools/ | 52633 | 52635 (+2) | n/a | 52843 |
| trust/ | 54678 | 54680 (+2) | n/a | 54872 |

Affordability grew by 31 B root and 33 B configured, well under the 100 B defect line. Root affordability 58949 B stays under the 59392 B headroom line (443 B spare). Configured affordability headroom overage grew from 594 B to 627 B; 27-04 must account for 627 B, not 594 B. The other three tool pages are unchanged in the configured build (+2 B in root is a shared-chunk hash/path effect).

## Deviations from Plan

None. Notes: pre-existing uncommitted `.planning/REQUIREMENTS.md` and `.planning/config.json` changes were not staged by the task commits. DEBT-14 is marked complete; DEBT-10 is not.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits e834e700 and adb4ec85 exist; all four source files present.
