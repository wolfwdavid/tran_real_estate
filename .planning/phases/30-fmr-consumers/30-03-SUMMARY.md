---
phase: 30-fmr-consumers
plan: 03
subsystem: testing
tags: [playwright, e2e, hud-fmr, trust-page, service-worker, axe]
requires:
  - phase: 30-fmr-consumers
    provides: Small Area line and past-years table (30-01, 30-02)
provides:
  - HUD_FILE_ROW disclosing fmr.json, safmr.json and history.json and when each loads
  - hud-fmr.spec.ts proof of exact bare URLs, lazy timing, failure and retry, precache exclusion, axe and overflow
affects: [30-04]
tech-stack:
  added: []
  patterns: [per-file page.route stubs with a shared request recorder asserting empty query and hash]
key-files:
  created: []
  modified:
    - apps/web/src/lib/content/trust/claims.ts
    - scripts/trust-claims.test.ts
    - apps/web/tests/e2e/hud-fmr.spec.ts
    - apps/web/src/lib/features/shared/fmr/FmrView.svelte
    - apps/web/src/lib/features/shared/fmr/FmrHistory.svelte
    - .planning/phases/29-fmr-data-v2/29-SECURITY.md
key-decisions:
  - "The built service worker is read over HTTP (page.request) so the precache check works on every Playwright project"
  - "The real-file e2e now reads the Small Area line from the committed safmr.json, because only 4 of 2423 real areas are in noSmall"
requirements-completed: []
duration: 80min
completed: 2026-12-26
---

# Phase 30 Plan 03: Three-file e2e and trust page disclosure Summary

The trust page now names all three HUD files and when each loads, and the built-site e2e proves every request to `data/hud-fmr/` is the bare file URL, that safmr.json and history.json load only when needed, and that failures retry.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1 Trust row | dc1e8540 | HUD_FILE_ROW host/when/seeIt name the three files; test pins safmr.json and history.json |
| 2 e2e | a02f677f | 11 new tests in hud-fmr.spec.ts, 29-SECURITY.md note closes IN-04, two layout fixes found by the new tests |

## Verification (real output)

- `vitest run src/lib/content` (web): passed. `vitest run --project scripts scripts/trust-claims.test.ts`: 21 passed. `pnpm banned`: passed. Prettier clean.
- `pnpm build:root && pnpm build:configured && pnpm budget:assert`: passed both builds; trust/ 53.4 KB JS gz (root) and 53.6 (configured) against the 60 KB gate (baseline 54616 B at 30-01 was measured on a different build; the row added a few dozen bytes).
- Playwright `hud-fmr.spec.ts --project=root --workers=2` after `pnpm build:root`: 23 passed, 0 failed.
- Playwright `hud-fmr.spec.ts --project=sub --workers=2` after `pnpm build:sub`: 23 passed, 0 failed.
- `configured` project: not run (it has no tests in this spec).
- Browser component tests for shared/fmr after the CSS fixes: 56 passed.
- Builds ran against the uncommitted tree for the test edits (build stamp stale vs HEAD is irrelevant to this spec).

## Deviations from Plan

**1. [Rule 1 - Test update] Existing tests adjusted for the Phase 30 behaviour.** Spans and unknown ZIPs now also fetch safmr.json, so `stubFmr` also stubs safmr.json (30305 in `multi`). The "real committed file" test picked a ZIP whose area needs Small Area figures (only 4 of 2423 real areas are noSmall), so it now decodes the committed safmr.json and asserts the verbatim Small Area line, the area line, 1 fmr.json request, 1 safmr.json request and 0 history.json requests.

**2. [Rule 1 - Bug] Past-years table widened the page at 320 px (found by the new tests).** Two causes in 30-02 code: the FMR block grid had an auto track that grew to the table's `min-w-[30rem]` (fixed with `grid-cols-1` in FmrView.svelte), and the absolutely positioned `sr-only` "(selected size)" span escaped the scroll region and added 17 px (fixed with `relative` on the scroll region in FmrHistory.svelte).

**3. Process note.** My first Playwright invocation used `pnpm test:e2e -- hud-fmr.spec.ts ...`; the `--` made the flags positional and it started the full suite on all projects. I killed it and used `pnpm test:e2e hud-fmr.spec.ts --workers=2 --project=<name>` (no `--`). Nothing was committed from that run.

## Extra check: spanZips vs safmr multi (report only)

Using the built static files: fmr.json `spanZips` holds 8,796 ZIPs; safmr.json `multi` holds 10,093. **147** ZIPs are in `spanZips` but not in `multi`. Examples: 00718, 02840, 02841, 06331, 12847. All 147 are present in safmr.json `zips`, so `lookupSmallArea` resolves them to a Small Area figure (or metro-only), not to the "unknown" line and not to the spans line. The case plan 30-01 worried about (in spanZips, absent from safmr entirely) is 0 ZIPs. Whether showing a Small Area figure for those 147 is the intended answer (the spans line is arguably the safer reading) is a product call, not changed here.

## Known Stubs

None.

## Threat Flags

None. The threat register items T-30-09, T-30-10 and T-30-11 are covered by the bare-URL assertions, the precache exclusion test and the trust row test.

## Self-Check: PASSED

Commits dc1e8540 and a02f677f exist; claims.ts, trust-claims.test.ts, hud-fmr.spec.ts, FmrView.svelte, FmrHistory.svelte and 29-SECURITY.md (at `.planning/phases/29-fmr-data-v2/29-SECURITY.md`, not archived) are modified as listed.
