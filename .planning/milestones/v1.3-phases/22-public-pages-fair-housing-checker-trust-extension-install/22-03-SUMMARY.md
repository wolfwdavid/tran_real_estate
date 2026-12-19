---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 03
subsystem: web-marketing-tests
tags: [fair-housing, checker, playwright, axe, source-scan, seo-oracle]
requires: ["22-02"]
provides:
  - "fair-housing-checker.spec.ts: zero-network, read-only, announce-once, XSS, forbidden-word, axe, lazy-size and no-JS tests"
  - "public-pages.test.ts: source-scan copy gate (checker block; trust and extension blocks come in later plans)"
  - "assert-seo.test.ts: checker slug cases"
affects: [22-04, 22-06]
tech-stack:
  added: []
  patterns: ["request-order definition of lazy chunks", "comment-stripped source scan with non-vacuity samples"]
key-files:
  created:
    - apps/web/tests/e2e/fair-housing-checker.spec.ts
    - scripts/public-pages.test.ts
  modified:
    - scripts/assert-seo.test.ts
    - apps/web/src/lib/components/tools/FairHousingChecker.svelte
decisions:
  - "Budget (owner decision): the 60 KB route budget measures the INITIAL shell only; the lazy checker (island, lexicon, icons) is capped separately at 12 KB gz, so the page is at most 72 KB gz total. The plan's single 60 KB total gate could not hold (measured about 64.4 KB) and the owner chose this split. No cap was loosened."
metrics:
  tasks: 2
  completed: 2026-12-09
---

# Phase 22 Plan 03: Checker tests and copy gate Summary

The checker page's promises are now enforced by a 13-test browser spec (root and sub), a 12-test source-scan gate and two seo-oracle cases. All pass.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 2. Source-scan copy gate and seo case | 6aad252 | `public-pages.test.ts` 12 tests, `assert-seo.test.ts` +2 cases; 48/48 in the two files |
| 1. Playwright spec for the checker | 97777a6 | 13 tests, plus the `data-fh-checker` marker on the island root |

## Budget decision (owner's)

The plan asked for a 60 KB gz total across all JS up to network idle. Measured, the page cannot meet it: initial shell 51.8 KB by the budget oracle (53,089 B in the browser, which also counts the 250 B `frame-guard.js` and 351 B `pwa-capture.js`), plus 11,286 B for the island and everything it pulls in, gives 64,375 B (64,405 B on sub). The owner decided that the 60 KB budget covers the initial shell only and the lazy island is budgeted separately. The spec header says so plainly. Test 8 asserts:

- initial shell at most 58 KB gz (the phase page cap; not loosened, the oracle still enforces 60 KB per route)
- lazy set (island plus every chunk requested after it) at most 12 KB gz
- total at most 72 KB gz
- none of the lazy chunk names appears in the prerendered HTML; the island chunk is the single chunk containing `data-fh-checker`; no `.js` request after Check copy

"Lazy" is defined by request order (the island chunk and everything the browser asked for after it), not by hard-coded hashes.

## Measured

| Measure | Root | Sub |
|---------|------|-----|
| Island chunk | 3,016 B gz | 3,019 B |
| Island plus dependencies (lexicon and check engine 5,671, Icon base 1,519, three icons 497, 322, 261) | 11,286 B | 11,300 B |
| Initial shell (browser) | 53,089 B | 53,105 B |
| Total to networkidle | 64,375 B | 64,405 B |

Island headroom against the 12 KB cap is under 1 KB (about 950 B on root, 988 B on sub); adding any lexicon entry or icon will likely trip it. No analytics tracker chunk is in this build, so none is in the totals.

## Verification run

- `fair-housing-checker.spec.ts` on root and sub: 26 passed (13 per project)
- `tools.spec.ts`, `routes-drift.spec.ts`, `fair-housing-checker.spec.ts` on root and sub (before the test 8 rewrite): 128 passed, 2 failed (the old 60 KB total assertion, since replaced)
- `a11y`, `marketing`, `csp`, `seo`, `layout`, `third-party`, `disclaimers`, `pwa`, `routing` specs, root only: 625 passed
- `vitest run scripts/public-pages.test.ts scripts/assert-seo.test.ts`: 48 passed
- eslint and prettier clean on the spec and both Task 2 files
- Mutation check: adding `fetch('/x')` to the island's Check handler turned the zero-network test red; reverted and rebuilt clean
- axe WCAG 2.2 AA: zero violations in empty, findings and zero-findings states at 375 and 1280

## Deviations from Plan

**1. [Owner decision] 60 KB total gate replaced by initial-shell budget plus a 12 KB lazy cap (72 KB total).** See above.

**2. [Rule 3] Spec bugs fixed (the product was fine):** the XSS test looked for text "Your copy" in a `p` that is an `h3`; the no-JS test could not use role or visibility queries because `frame-guard.js` keeps `<html hidden>` until script runs (site-wide), Playwright reads `<noscript>` text as empty (so it checks `innerHTML`), and the button count is scoped to "Check copy".

**3. [Rule 1] Forbidden-word regex in `public-pages.test.ts` uses `(?<!-)`** so the Tailwind variant `motion-safe:` in the island's class string is not read as the word "safe". Comments are stripped before scanning, because the content file's header names the banned words.

**4. Plan said `data-fh-checker` only if 22-02 lacked it:** it did; added to the island root.

No product defects were found by the tests.

## Requirements

PUB-01 (paste copy, see flagged phrases with reasons and alternatives, nothing sent) and PUB-02 (scope and version stated, never a pass state) are complete end to end for the checker page, proven by the passing browser tests and the source gate. PUB-05 is left open: the trust and extension pages are not built yet, so "three new pages" linked, in the sitemap, axe-clean and in budget is not yet true. PUB-03 and PUB-04 are untouched.

## Left unverified

- The `configured` Playwright project was not run.
- The other `routes.ts` importers (agent-*, studio-*, renter-demo-credible, a11y-keyed) were not run, and the nine specs above were run on root only.
- The "checker could not load" failure state (page `role="alert"`) is not exercised by any test.
- Visual layout and CLS were not inspected in a browser.
- No full-repo vitest run.

## Known Stubs

None.

## Self-Check: PASSED

Spec and gate files exist; commits 6aad252 and 97777a6 present.
