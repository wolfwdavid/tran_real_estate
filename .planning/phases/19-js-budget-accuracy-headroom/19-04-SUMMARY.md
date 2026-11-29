---
phase: 19-js-budget-accuracy-headroom
plan: 04
subsystem: web-bundle
tags: [budget, chunking, stop-condition]
requires: [19-03]
provides:
  - measured per-module attribution (19-04-ATTRIBUTION.md)
  - money parsers and date/range formatters split out of the calculator boot chunk
affects: [19-05]
key-files:
  created:
    - .planning/phases/19-js-budget-accuracy-headroom/19-04-ATTRIBUTION.md
    - packages/core/src/finance/cents.ts
    - packages/core/src/finance/parse.ts
    - packages/core/src/format/base.ts
    - packages/core/src/format/more.ts
  modified:
    - packages/core/src/finance/money.ts
    - packages/core/src/format/index.ts
requirements-completed: []
duration: 75min
completed: 2026-11-29
---

# Phase 19 Plan 04: Headroom cuts Summary

STOPPED at the plan's STOP CONDITION. The in-scope cuts saved only 0.43 to 0.44 KB on the calculator pages; the four calculator pages are still 2.18 to 2.85 KB over the 58.00 line and the landing is still over 60 KB. BUDGET-02 stays open and plans 05 and 06 should not run until the owner decides on the build-config option below.

## What was done

1. Measured attribution (scratch sourcemap build in the ignored `.tools/p19/`, no map files or config left behind): 19-04-ATTRIBUTION.md. The page is about 47 KB fixed framework; app code is about 13 KB, and the largest single module is 1.16 KB, so no in-scope cut can reach 2.8 KB without removing content.
2. Cut A (commit 09f57d7): `finance/money.ts` is now a re-export of `cents.ts` (rounding primitives) and `parse.ts` (parsers); `format/index.ts` re-exports `base.ts` (usd, pct, ratio) and `more.ts` (ranges, trimmed bps, rate label, dates). Public entry points and every importer are unchanged. Reason: all those functions sat in one shared chunk, so a calculator page downloaded parsers and four Intl formatters it never calls. Measured saving: cap-rate, cash-on-cash and dscr -0.43 to -0.44 KB; affordability +0.01 (it parses input); landing and legal pages unchanged.
3. Considered and not applied: client SeoHead removal (it sets the document title on client navigation, a behaviour change), copy dedupe in content/tools (user-visible text, at most 0.1 to 0.2 KB), footer/switcher markup (0.04 to 0.1 KB), ToolIcon split (about 0.15 KB, estimated).

## Final measured figures after the cuts (corrected oracle, KB gz; headroom = 58.00 minus figure)

Fresh `pnpm build:root` and `pnpm build:configured` from the committed tree.

| Route | Root | Root headroom | Configured | Conf. headroom |
|-------|------|------|------|------|
| index.html (report only, target under 60) | 60.24 | n/a | 60.40 | n/a |
| feedback/ | 56.68 | 1.32 | 56.86 | 1.14 |
| for-agents/ | 57.52 | 0.48 | 57.70 | 0.30 |
| for-investors/ | 57.58 | 0.42 | 57.77 | 0.23 |
| for-renters/ | 57.58 | 0.42 | 57.77 | 0.23 |
| tools/ | 53.15 | 4.85 | 53.31 | 4.69 |
| tools/affordability/ | 60.63 | -2.63 | 60.79 | -2.79 |
| tools/cap-rate/ | 60.13 | -2.13 | 60.29 | -2.29 |
| tools/cash-on-cash/ | 60.29 | -2.29 | 60.44 | -2.44 |
| tools/dscr/ | 60.26 | -2.26 | 60.42 | -2.42 |

`node scripts/assert-budget.mjs apps/web/build --require-tools` exits 1 and the same for `apps/web/build-configured` (4 FAIL each: the calculator pages are over the unchanged 60 KB hard limit by 0.13 to 0.79 KB; marketing pages for-agents, for-investors, for-renters pass the limit but have under 0.5 KB of the 2 KB headroom).

## Decision-ready report for the owner

Remaining overage against 58.00 (59,392 B), largest first: affordability 2.63 KB root / 2.79 KB configured; cash-on-cash 2.29 / 2.44; dscr 2.26 / 2.42; cap-rate 2.13 / 2.29. Landing over 60 KB by 0.24 KB root, 0.40 KB configured. The marketing pages for-agents/for-investors/for-renters are at 57.52 to 57.77, so already at 58.00 or below and not part of the overage.

Ranked remaining candidates:

| # | Cut | Saving | Product cost |
|---|-----|--------|--------------|
| 1 | Chunk grouping in `apps/web/vite.config.ts` (`rolldownOptions.output.codeSplitting` group `shell`, fragment in 19-04-ATTRIBUTION.md section 5): merges footer, portal switcher, header, SeoHead, jsonld, paths, ToolIcon, Breadcrumb, tools meta and Kit app/utils chunks into one shared chunk | MEASURED in a scratch build, both targets: calculators 57.00 to 57.47 root, 57.14 to 57.64 configured; landing 58.95 root, 59.10 configured; every gated route at or under 58.00 | no content or behaviour removed; touches the build config outside this plan's file list; rolldown `codeSplitting` is marked experimental; marketing pages rise 0.4 KB vs the merge-less probe (still 1.5 to 2.6 KB headroom to 58); not yet verified by the browser cross-check or E2E |
| 2 | Remove or shorten tool-page copy (FAQ, formula, per-tool copy: shared.ts 1.16 KB, per-tool 0.97 KB, ToolPage 0.95 KB) | up to about 2 KB, estimated from attribution | removes user-visible and SEO text, FAQPage JSON-LD content |
| 3 | Drop client SeoHead/JSON-LD runtime (0.54 KB attribution) | 0.54 KB, estimated | document title and head tags stop updating on client navigation |
| 4 | Footer/switcher markup, ToolIcon split, copy dedupe | 0.3 to 0.4 KB combined, estimated | low |
| 5 | A wider `codeSplitting` group over all app code | rejected: measured 418 KB per page | pulls portal code onto every route |

Combinations that cover the largest overage (2.79 KB, configured): option 1 alone (measured, calculators at 57.14 to 57.64). Options 2 + 3 + 4 together could reach it only by cutting content and changing head behaviour. The executor did not apply option 1 because `apps/web/vite.config.ts` is not in this plan's file list and the instruction was to stop at the plan's authority.

## Verification (after cut A, committed tree)

- `pnpm test:unit`: 376 files, 7566 tests passed.
- `pnpm check`: 0 errors, 0 warnings (web and extension).
- eslint and prettier on the six touched/new core files: clean. Full `pnpm lint` not run (the untracked `.tools/p19/` makes it exit 1, pre-existing).
- `pnpm seo:assert` and `pnpm csp:assert`: exit 0 on root, sub, configured (sub rebuilt after the scratch builds so the oracle ran on the real sub build).
- `playwright test tools.spec renter-demo-credible --project=root`: 58 passed. No network aborts, no reruns. The wider `seo a11y` suite was not run for this plan because only core number-formatting modules changed and the stop report was reached.
- No file under apps/web/tests, scripts/assert-budget.mjs or any limit edited.

## Deviations

- Plan 04 ended at its STOP CONDITION (Task 2), by design; task 2's "stop at first sufficient set" was not reached.
- Scratch builds wrote into the ignored `apps/web/build-configured` and `apps/web/build-sub` directories; both were rebuilt normally before verification.
- The Task 1 verify check passed before the attribution file was corrected for readability; content unchanged.

## Self-Check: PASSED
