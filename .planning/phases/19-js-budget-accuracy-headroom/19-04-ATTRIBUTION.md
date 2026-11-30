# 19-04 Attribution: where the tool-page and landing boot bytes are, and which cuts were measured

Method: scratch sourcemap build of the configured target (config copy under the ignored `.tools/p19/`, nothing committed, no map files in git), `tools/cash-on-cash/` boot closure listed with the corrected oracle logic, mapped bytes scaled to each chunk's gzip size. KB = 1024 B, gzip level 9. Figures are after plan 03, before any plan 04 cut, configured build (cash-on-cash total 61.00 KB by attribution; the oracle prints 60.88 for the same page because the attribution script does not count the two tiny non-module script files).

## 1. Overage (KB gz before plan 04, from plan 03; bytes over the line after cut A)

Line: 59,392 B (58 KB) for gated routes, 61,440 B (60 KB) for the landing.

| Route | Root before | Conf. before | Root over line after A | Conf. over line after A |
|-------|------|------|------|------|
| landing index.html (report only) | 60.23 | 60.40 | 245 B (61,685 B) | 413 B (61,853 B) |
| feedback, for-agents, for-investors, for-renters, tools | under 58.00 | under 58.00 | none | none |
| tools/affordability | 60.62 | 60.78 | 2,689 B | 2,852 B |
| tools/cap-rate | 60.56 | 60.72 | 2,177 B | 2,340 B |
| tools/cash-on-cash | 60.72 | 60.88 | 2,340 B | 2,502 B |
| tools/dscr | 60.70 | 60.86 | 2,318 B | 2,479 B |

The four calculator pages are the overage; the largest is affordability, configured.

## 2. Ranked app-owned modules in the cash-on-cash boot closure (gz KB, configured)

Fixed framework cost, not cuttable here: Svelte runtime 19.44, Kit client runtime 9.40, devalue 3.82, other Kit 3.23, other Svelte 1.86, unmapped glue (import/export alias lists) 9.19, entry/app.js 1.51.

| # | Module | gz KB |
|---|--------|-------|
| 1 | content/tools/shared.ts | 1.16 |
| 2 | content/tools/cash-on-cash.ts | 0.97 |
| 3 | components/tools/ToolPage.svelte | 0.95 |
| 4 | components/layout/SiteFooter.svelte | 0.94 |
| 5 | components/tools/CalculatorShell.svelte | 0.73 |
| 6 | components/tools/calculator-form.svelte.ts | 0.66 |
| 7 | finance/money.ts (parsers + rounding) | 0.60 |
| 8 | components/layout/PortalSwitcher.svelte | 0.55 |
| 9 | finance/tool-inputs.ts | 0.54 |
| 10 | format/index.ts | 0.51 |
| 11 | components/tools/NumberField.svelte | 0.42 |
| 12 | finance/calculators.ts | 0.39 |
| 13 | components/tools/CashOnCashCalculator.svelte | 0.37 |
| 14 | seo/jsonld.ts | 0.29 |
| 15 | components/tools/Breadcrumb.svelte | 0.26 |
| 16 | seo/SeoHead.svelte | 0.25 |
| 17 | routes/+error.svelte | 0.23 |

App code is about 13 KB of the 61; about 47 KB is fixed framework.

## 3. Candidate trims

| Candidate | Module | Expected / measured | Risk |
|-----------|--------|---------------------|------|
| A. Split parsers out of money.ts and date/range/rate formatters out of format/index.ts (new cents.ts, parse.ts, format/base.ts, format/more.ts; entry points unchanged) | packages/core | measured -0.43 to -0.44 KB on cap-rate, cash-on-cash, dscr; +0.01 on affordability (it parses) | none: pure move, 2701 core tests green |
| B. Dedupe content/tools/shared.ts and per-tool copy | content/tools | at most 0.1 to 0.2 KB: it is almost all user-visible copy that gzips well; removing it is a content cut | product content |
| C. Drop client SeoHead/JSON-LD | seo | 0.54 KB, NOT taken: SeoHead sets document.title and head tags on client navigation between tool pages; removing it changes behaviour | behaviour change |
| D. Footer/PortalSwitcher markup | components/layout | about 0.04 to 0.1 KB (merging the four footer each-blocks; route-id based resolve() would change hrefs, rejected) | low value |
| E. ToolIcon: move the three affordability-only icons out of the shared chunk | components/tools | about 0.15 KB, estimated, not applied | low value |
| F. Chunk grouping in the build config (not in this plan's file list) | apps/web/vite.config.ts | measured, see section 5: -2.6 KB on tool pages, -1.7 to -2.1 KB on the landing | build config, needs owner approval |

## 4. Ordered trims and running total

1. A applied: root cash-on-cash 60.72 to 60.29, cap-rate 60.56 to 60.13, dscr 60.70 to 60.26. Running saving 0.43 KB of the roughly 2.3 to 2.8 KB needed.
2. B, D, E: together at most about 0.4 KB, estimated, not applied because they cannot close the gap.

## STOP CONDITION

The sum of safe in-scope trims (A measured 0.44 KB, B+D+E at most about 0.4 KB estimated) is below the largest overage (2.79 KB on tools/affordability, configured). The remaining way to reach 58.00 without removing content is a build-config chunk grouping (F), which is outside the files this plan lists, so it was probed in a scratch build only and returned to the owner for approval. No limit, oracle, test or gated-route list was touched.

## 5. Measured probe of F (scratch build, nothing committed)

Config fragment used, added to `build.rolldownOptions` in a scratch copy of the vite config:

    output: { codeSplitting: { groups: [{ name: 'shell', minShareCount: 2,
      test: 'components/layout/(SiteFooter|PortalSwitcher|SiteHeader)|lib/seo/(SeoHead|jsonld|paths)|components/tools/(ToolIcon|Breadcrumb)|content/tools/meta|@sveltejs/kit/src/(runtime/app|utils|messages)' }] } }

It merges the modules that every marketing and tool page already loads into one chunk, which removes per-chunk import/export glue and lets gzip share a dictionary. Corrected oracle, KB (headroom against 58.00), with cut A applied:

| Route | Root | Configured |
|-------|------|------------|
| index.html (landing) | 58.95 | 59.10 |
| feedback | 55.39 | 55.60 |
| for-agents | 56.22 | 56.43 |
| for-investors | 56.29 | 56.50 |
| for-renters | 56.29 | 56.50 |
| tools/ | 50.95 | 51.12 |
| tools/affordability | 57.47 (0.53) | 57.64 (0.36) |
| tools/cap-rate | 57.00 (1.00) | 57.14 (0.86) |
| tools/cash-on-cash | 57.17 (0.83) | 57.31 (0.69) |
| tools/dscr | 57.14 (0.86) | 57.28 (0.72) |

All gated routes at or under 58.00 and the landing under 60 on both builds. A wider group over all app code is not usable: it pulls portal code into every page (418 KB per page). Not verified in a browser (no cross-check, no E2E run on the probe), and rolldown `codeSplitting` is documented as experimental.

## 6. Owner-approved application of F on 2026-11-30: tried, failed E2E, reverted

The owner approved exactly the section 5 group on 2026-11-30. It was applied to `apps/web/vite.config.ts` as one `build.rolldownOptions.output.codeSplitting` group `shell` (`minShareCount: 2`, the section 5 `test` pattern), then built on root, sub and configured.

Measured on the real builds (corrected oracle, KB, headroom against 58.00), matching the section 5 probe to the second decimal:

| Route | Root | Root headroom | Configured | Conf. headroom |
|-------|------|------|------|------|
| index.html (landing) | 58.95 | n/a | 59.10 | n/a |
| feedback | 55.39 | 2.61 | 55.60 | 2.40 |
| for-agents | 56.22 | 1.78 | 56.43 | 1.57 |
| for-investors | 56.29 | 1.71 | 56.50 | 1.50 |
| for-renters | 56.29 | 1.71 | 56.50 | 1.50 |
| tools/ | 50.95 | 7.05 | 51.12 | 6.88 |
| tools/affordability | 57.47 | 0.53 | 57.64 | 0.36 |
| tools/cap-rate | 57.00 | 1.00 | 57.14 | 0.86 |
| tools/cash-on-cash | 57.17 | 0.83 | 57.31 | 0.69 |
| tools/dscr | 57.14 | 0.86 | 57.28 | 0.72 |

`pnpm budget:assert` exit 0, `test:unit` 7566 passed, `check` 0 errors, `seo:assert` and `csp:assert` exit 0, no portal library (Dexie, indexedDB, layerchart, pdfmake) in any marketing or tool boot closure, closures 16 to 24 files.

Failure: `a11y.spec.ts` "axe on the 404 page" (root project) failed twice (full run, then isolated rerun, so not a network abort; the same test passes on the un-grouped build). Opening an unknown URL such as `/does-not-exist/deeper/` returns the 404.html fallback, which then reloads itself in a loop (repeated 404 responses for the same URL, no page error, `nav[data-hydrated]` never appears). A probe that dropped the Kit part of the pattern (`@sveltejs/kit/src/...`) gave identical sizes and the same failure, so the cause is not that segment. Per the owner's instruction the pattern was not tuned further and no other cut was added: the config change was reverted (never committed), and root, sub and configured were rebuilt from the committed tree. BUDGET-02 stays open.
