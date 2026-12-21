---
phase: 28-investor-depth
plan: 05
subsystem: investor-portfolio-summary
tags: [print, route, INV-17, INV-18]
requires: ["28-04"]
provides:
  - "/print/portfolio/ prerendered, noindex, chrome-free route on PrintReport (?sample=1 only flag)"
  - "Print summary link on the portfolio page (real and sample states)"
  - "summarySubtitle(properties, today) helper"
  - "Route registered in every pinned list"
affects: [28-06]
key-files:
  created:
    - apps/web/src/routes/(print)/print/portfolio/+page.svelte
  modified:
    - apps/web/src/lib/features/investor/portfolio/PortfolioPage.svelte
    - apps/web/src/lib/features/investor/portfolio/summary-model.ts
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/disclaimers.spec.ts
    - apps/web/tests/e2e/investor/routes.spec.ts
    - scripts/assert-csp.mjs
    - scripts/assert-csp.test.ts
    - scripts/banned-terms.test.ts
    - scripts/lib/banned-terms-rules.mjs
    - apps/web/kit.options.js
    - apps/web/src/lib/seo/paths.test.ts
    - README.md
key-decisions:
  - "document.title is set only once rows are ready (date only), so empty and error views keep the static title"
  - "sitemap.test.ts left alone: it does not enumerate print routes by name beyond a generic ignore case"
requirements-completed: [INV-17, INV-18]
completed: 2026-12-21
---

# Phase 28 Plan 05: Print route and link

`/print/portfolio/` renders the dated portfolio summary and is registered everywhere routes are pinned. The page reads nothing before onMount, imports nothing from `lib/data`, and prints only from the toolbar button.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1 route page + Print summary link | 944a2835 | check 0 errors, lint 0 errors, 183 portfolio tests green |
| 2 register route everywhere | d70dd91f | seo 32, scripts 252 tests green, banned passed |
| test fix | 69df02e6 | route contract uses `.first()` for the back link |

## Tests observed

- `pnpm check`: 0 errors. `pnpm lint`: 0 errors (the one pre-existing GenerationPanel warning).
- vitest web `investor/portfolio`: 14 files, 183 passed. seo: 4 files, 32 passed. scripts (`assert-csp`, `banned-terms`): 252 passed. `pnpm banned` passed (506 files).
- `pnpm build:root`, `build:sub`, `build:configured`, then `pnpm csp:assert` (50 pages x3), `pnpm seo:assert` (49 pages x3) and `pnpm budget:assert` all passed. `print/portfolio/index.html` exists and contains `noindex` in all three builds.
- Playwright (root project only, workers 2): disclaimers `portfolio summary printout` (sample: sheet carries the disclaimer, short form in the header, no site banner), route contract for `print/portfolio/` and `print/memo/`: 5 passed.
- Portfolio page initial JS (measure-initial-js.mjs): root 242,509 B gz (before 240,900, +1,609), configured 242,823 B (before 241,216, +1,607). Under the 2,048 B ceiling but about 79% of it is used; the growth is the Printer icon, `buttonVariants` and the link. No summary module is in the page's eager graph.

## Deviations

- **investor/routes.spec.ts:** the plan said to add the portfolio entry only if the spec enumerates print routes. It does (print/memo), so I added a `back` field to the contract and the portfolio entry. The empty view shows both the toolbar back link and the panel link, so the assertion now uses `.first()`.
- **sitemap.test.ts** needed no change (no print route list there).
- First `pnpm csp:assert` failed on `build-sub` only because that build was stale; rebuilt sub and configured and it passed.

## Not verified

- Real (non-sample) printing with data in IndexedDB, the empty state, and the error state in a browser; the `?sample=1` hide-addresses flow; no-print-on-load count; 320/375px layout. These belong to plan 06 e2e.
- The `sub` and `configured` Playwright projects, and the full e2e suite.
- `boundaries.test.ts` (excluded from the web vitest project); the route has no `lib/data` import by grep.
- Print layout (page breaks) visually.

## Known Stubs

None.

## Threat Flags

None. T-28-14 (link carries only `?sample=1`, title is date only), T-28-15 (noindex confirmed in all three builds, seo:assert passed), T-28-16 (sample branch builds fixtures, real branch reads Dexie), T-28-17 (no inline style; csp:assert passed), T-28-18 (`window.print` only in `printNow`) mitigated. e2e proof of T-28-14 and T-28-18 is plan 06.

## Self-Check: PASSED

Route file exists; commits 944a2835 and d70dd91f present.
