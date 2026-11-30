---
phase: 19-js-budget-accuracy-headroom
plan: 04
subsystem: web-bundle
tags: [budget, chunking, stop-condition, grouping-applied]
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
requirements-completed: [BUDGET-02]
duration: 75min
completed: 2026-11-30
---

# Phase 19 Plan 04: Headroom cuts Summary

RESOLVED on the second attempt (see "Resolution" at the end); the text below records the first attempt. STOPPED, unresolved after the owner-approved fallback. Cut A saved 0.43 to 0.44 KB. The owner then approved the build-config chunk grouping (19-04-ATTRIBUTION.md sections 5 and 6); it met every size target on both builds but broke the 404 fallback page (reload loop; `a11y.spec.ts` "axe on the 404 page" fails), so it was reverted uncommitted per the no-tuning rule. The committed tree is at cut A: calculator pages 60.13 to 60.79 KB, landing 60.24/60.40, BUDGET-02 open, plans 05 and 06 wait for a new owner decision. See the 2026-11-30 addendum at the end.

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

## Addendum 2026-11-30: owner-approved chunk grouping applied, failed E2E, reverted

Applied the section 5 group (`shell`, `minShareCount: 2`) to `apps/web/vite.config.ts`, rebuilt root, sub, configured. Sizes matched the probe (KB, root / configured): landing 58.95 / 59.10; affordability 57.47 / 57.64; cap-rate 57.00 / 57.14; cash-on-cash 57.17 / 57.31; dscr 57.14 / 57.28; feedback 55.39 / 55.60; for-agents 56.22 / 56.43; for-investors and for-renters 56.29 / 56.50; tools/ 50.95 / 51.12. Full table and headroom in 19-04-ATTRIBUTION.md section 6.

Green with the grouping: `pnpm budget:assert` exit 0, `test:unit` 7566 passed, `check` 0 errors, `seo:assert` and `csp:assert` exit 0, eslint and prettier on the config clean, E2E (seo, a11y, tools, renter-affordability, renter-demo-credible, renter-search, agent-shell, marketing, csp; root project) 379 passed, 1 failed. No portal library in any marketing or tool boot closure.

Failed: `a11y.spec.ts` "axe on the 404 page". An unknown URL serves the 404.html fallback, which reloads in a loop (no page error). It failed in the full run and again in isolation (not a network abort) and passes on the un-grouped build. Dropping the Kit segment from the pattern gave identical sizes and the same failure. Per the owner's rule (no tuning, no further cuts, no weakened tests) the change was reverted without committing, all three targets were rebuilt, and the 404 test passes again; `pnpm budget:assert` exits 1 again.

Next owner decision: diagnose the 404 fallback reload loop so the grouping can be used, or pick one of the content/behaviour cuts in the ranked list.

Deviations: none beyond the above; no test, oracle, limit or route list changed. A scratch probe spec and a scratch pattern variant were created and discarded.

## Resolution (2026-11-30, commit 08c27b5)

RESOLVED. This supersedes the "STOPPED, unresolved" status at the top. The reload loop was root-caused and the grouping is committed in `apps/web/vite.config.ts`; BUDGET-02 is met locally.

Root cause: a rolldown group also takes the dependencies of the modules its `test` captures, so Kit's `runtime/client/payload.js` was merged into `shell`. `start.js` imports that module before `init()` sets the payload, and `version` is read from it at module load, so `version` stayed `undefined`, `updated.check()` was always true, and Kit's `navigate()` reloaded every status >= 400 page. Fix: the group's `name` is a function that puts the payload module in its own `kit-payload` chunk, whose name sorts before `shell` so it is cut first. Full evidence: `.planning/debug/resolved/shell-group-404-reload-loop.md`.

Final figures, corrected oracle, KB gz (root / configured): landing 59.03 / 59.19; feedback 55.47 / 55.69; for-agents 56.30 / 56.53; for-investors 56.37 / 56.60; for-renters 56.37 / 56.60; tools/ 51.04 / 51.22; affordability 57.57 / 57.73; cap-rate 57.09 / 57.25; cash-on-cash 57.26 / 57.42; dscr 57.23 / 57.39. Every gated route is at or under 58.00 on both builds; the tightest is affordability on configured, 0.27 KB under.

Verified on the final config: three builds exit 0; `pnpm budget:assert` exit 0; `test:unit` 7566 passed; `check` 0 errors; `seo:assert` and `csp:assert` exit 0; E2E root (seo, a11y incl. the 404 test, tools, renter-affordability, renter-demo-credible, renter-search, agent-shell, marketing, csp) 265 passed; E2E sub (a11y, routing, tools, marketing) 203 passed; no portal library in any marketing, tool or legal boot closure. Not run: the full E2E suite and the configured E2E project.

Risk carried forward: the chunk name ordering is undocumented rolldown behaviour. If a rolldown bump changes it, the payload merges back into `shell` and every error page loops. Guards: the 404 test in `a11y.spec.ts` on root and sub, and the invariant that `entry/start.*.js` imports the payload chunk separately. A Vite or rolldown bump must re-run both plus `pnpm budget:assert`.

## Self-Check: PASSED
