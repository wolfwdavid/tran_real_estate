---
phase: 26-hud-fair-market-rent
plan: 08
subsystem: ui
tags: [hud, fmr, svelte, provenance]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-07 copy.ts; 26-05/06 loaders in the #lib/data barrel; core fmrPlan and lookupFmr"
provides:
  - "FmrView.svelte: every UI state from a plain state object"
  - "FmrBenchmark.svelte: loads once, maps a core lookup to FmrView"
affects: [26-09, 26-10]
tech-stack:
  added: []
  patterns: ["view derived from the current plan plus held data, so a slow earlier load cannot show a stale ZIP"]
key-files:
  created:
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
    - apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts
    - apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts
key-decisions:
  - "FmrViewState is exported from a module script in FmrView; loading carries a source so a sample loading state already uses the sample caveat and note"
  - "The data file is not ZIP-specific, so a late response is always kept; the view is derived from the current plan, which is the stale-response guard"
requirements-completed: []
duration: 70min
completed: 2026-12-17
---

# Phase 26 Plan 08: FmrView and FmrBenchmark Summary

**The HUD Fair Market Rent block renders every contracted state (loading, HUD figure, sample figure, over, spans, unknown, none) from core lookups, with its own HUD tag, the Sample chip only for invented data, and no comparison.**

DATA-06, DATA-07 and DATA-08 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. Task 1, FmrView and SSR test: `3f8a4817`
2. Task 2, FmrBenchmark and browser test: `b61e9244`
3. Task 3: no source change (evidence below)

## Tests

- `fmr.ssr.test.ts`: 42 passed. `FmrBenchmark.browser.test.ts` (web-browser): 23 passed, including axe for figure, note open, loading, over, spans, unknown and sample figure.
- `pnpm check` 0 errors 0 warnings; eslint clean on the folder; `pnpm banned` 496 files; `pnpm ui:guard` passed.

## Deviations from the UI-SPEC and plan

- **Sr-only suffix space.** Svelte collapses a leading space inside `<span class="sr-only"> {x}</span>`, so the summary read "What is this?about ...". The suffix is rendered as a text expression with the space inside it. Found by the SSR test.
- **Stale-response guard.** The plan describes a token compare; the effect instead keeps any resolved data (it is not ZIP-specific) and derives the view from the current plan, plus an in-flight flag so a plan change during loading does not start a second load. Tested with a ZIP change during a pending load.
- **Colour check in tests** covers colour-named utility classes (text, bg, border with red, green, amber and the like) rather than "no bg- except bg-surface", because the existing Sample chip legitimately uses `bg-accent-surface` in sample states.
- `scripts/test-lanes.test.ts` flagged a first draft that passed `{ timeout: 3000 }` to `vi.waitFor` (raised timeout outside the serial lane); the option was removed and the commit amended before any later work. test-lanes now 19/19.
- `pnpm lint` exit 0 with one pre-existing warning in `apps/web/src/lib/ai/ui/GenerationPanel.svelte` (unused eslint-disable, not touched by this phase).
- A failed load keeps showing the unknown line until the next plan change retries it (no timer-based retry).
- The mutation commands that used `git checkout --` were run only after the task commits, as planned.

## Mutation evidence

Each was applied, the two test files run, then `git checkout --` and a green re-run (final: SSR 42 passed, browser 23 passed, `git diff` of the folder empty).

| Mutation | Red (test names) |
|---|---|
| M9 component, sample always false | browser 4 red: sample mode and a sample ZIP; the sample year follows the date; sample mode 5+ bedrooms on a sample ZIP; sample figure axe |
| M9 component, sample always true | browser 1 red: live mode and a sample ZIP shows unknown and neither loader is called |
| M11, `<p>12% above the estimate</p>` in the block | SSR red on "no comparison, judgment or colour semantics" for every state |
| M12, live ProvenanceChip in the sample branch | SSR 6 red (sample chip, no live chip, sample badge) and browser 2 red |
| M12, live ProvenanceChip added in the HUD figure state | SSR 3 red ("exactly one HUD tag ... no live chip", "no live chip" x2) and browser 2 red |
| M13, `data-provenance="sample"` dropped | SSR red "Sample chip, no HUD tag, data-provenance on the root" and "over (sample)"; browser red "sample mode and a sample ZIP" |
| M13, Sample chip dropped | SSR 4 red incl. "a sample badge is present whenever a sample card is marked"; browser 2 red |
| M27, FmrBenchmark renders a line for null bedrooms (`bedrooms ?? 2`) | browser red "null bedrooms renders nothing and loads nothing" |
| M27, FmrView applies class in state none | SSR red "none renders nothing at all and applies no class"; browser 5 red |

## Known stubs

None.
