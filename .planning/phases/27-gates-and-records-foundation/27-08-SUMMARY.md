---
phase: 27-gates-and-records-foundation
plan: 08
subsystem: fmr
tags: [debt-11, review-fixes, fmr, copy]
requires: [27-07]
provides: [Phase 26 review IN-05, IN-06 fixed; IN-03, IN-04 closed; DEBT-11 complete]
affects: [apps/web FMR view]
key-files:
  modified:
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/copy.ts
    - apps/web/src/lib/features/shared/fmr/copy.test.ts
    - apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts
    - apps/web/tests/e2e/hud-fmr.spec.ts
    - .planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-REVIEW.md
requirements-completed: [DEBT-11]
completed: 2026-12-19
---

# Phase 27 Plan 08: FMR copy review items Summary

The HUD non-endorsement sentence now renders as its own paragraph under the caveat, visible with the note closed, and the note says HUD "generally" sets the figure at about the 40th percentile. IN-01..IN-07 are all recorded in 26-REVIEW.md.

## Commits

- 72b64da3 fix(27-08): show the HUD non-endorsement sentence beside the caveat, soften the percentile claim
- 39e5dc58 docs(27-08): record dispositions for the Phase 26 review findings IN-01 to IN-07

## Copy changes

- FMR_NOTE_1: "HUD sets this figure at about the 40th percentile ..." became "HUD generally sets this figure at about the 40th percentile ..." (rest unchanged).
- FMR_NOTE_5 ("This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User.") moved from the last paragraph inside the `<details>` note to `<p data-fmr-endorsement>` directly after the caveat paragraph, before `<details>`. Real-data states only; the sample state still omits it. Same muted `text-label` style as the caveat; the HUD tag is kept.

## Verification

- vitest web (fmr dir): 107 passed; web-browser (fmr dir): 25 passed; scripts project: green
- pnpm check 0 errors; pnpm lint 0 errors (1 pre-existing warning in ai/ui/GenerationPanel.svelte, unrelated); pnpm banned passed; pnpm ui:guard passed
- Playwright root: hud-fmr.spec.ts plus renter-fair-rent.spec.ts, 18 passed (hud-fmr includes the axe layout/accessibility cases at both widths for every state)
- Playwright sub: hud-fmr.spec.ts, 13 passed. configured project has no hud-fmr spec.
- Budget (`pnpm budget:assert`) passed both builds. affordability: root 57.6 KB JS gz, configured 57.8 KB (60 KB gate); other routes 48.8-59.1 KB JS gz, CSS 12.0-12.3 KB.

## Deviations

None.
