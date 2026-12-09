---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 02
subsystem: web-marketing
tags: [fair-housing, checker, lazy-island, tools-hub, footer]
requires: ["22-01"]
provides:
  - "/tools/fair-housing-checker/ prerendered page with lazy checker island"
  - "Fifth /tools/ hub card and footer link; footer label All tools"
  - "PUBLIC_PAGE_ROUTES registry and CSP EXPECTED_PAGES entry"
affects: [22-03]
tech-stack:
  added: []
  patterns: ["lazy island imported from onMount", "named core subpath imports", "one FAQ array feeds h3s and JSON-LD"]
key-files:
  created:
    - apps/web/src/lib/content/tools/fair-housing-checker.ts
    - apps/web/src/lib/components/tools/FairHousingChecker.svelte
    - apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte
  modified:
    - apps/web/src/lib/components/tools/ToolCard.svelte
    - apps/web/src/lib/content/tools/shared.ts
    - apps/web/src/lib/content/tools/hub.ts
    - apps/web/src/routes/(marketing)/tools/+page.svelte
    - apps/web/src/lib/components/layout/SiteFooter.svelte
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/tools.spec.ts
    - scripts/assert-csp.mjs
    - scripts/assert-csp.test.ts
decisions:
  - "Scope para 3 drops 'reviewed by hand' (UI-SPEC A9): lexicon header says legal review is still advised"
  - "Checker is a fifth hub card via CHECKER_CARD; TOOL_SLUGS, TOOL_CARDS, hub h1 untouched"
metrics:
  tasks: 2
  completed: 2026-12-09
---

# Phase 22 Plan 02: Fair Housing checker page Summary

The checker page is prerendered with a lazy island (imported from onMount), linked from the footer and hub, and registered in the route and CSP lists. Every build oracle that runs without a browser passes.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1. Content module and island | cf8987e | Native elements, one `role="status"`, no network or storage, no `{@html}` |
| 2. Page, hub card, footer, registrations | 4e287a9 | `PUBLIC_PAGE_ROUTES` spread into MARKETING_ROUTES, not TOOL_ROUTES |

## Measured sizes (fresh `pnpm build:root`)

| Measure | Result | Cap |
|---------|--------|-----|
| Checker route initial JS | 51.8 KB gz | 58 KB |
| Island chunk (own file) | 3.0 KB gz | 12 KB |
| Island plus lexicon chunk it pulls in | about 8.7 KB gz | 12 KB |

The other gated rows moved slightly because of the footer link (calculators 56.9 to 57.4, hub 51.1); all ten gated rows PASS under 60 KB. Spike predicted 47.3 KB; the real page is 4.5 KB higher (content, scope section, FAQ, footer entry).

## Verification run

- `pnpm check`: 0 errors, 0 warnings (extension and web)
- `pnpm exec eslint apps/web scripts`: 0 errors, 1 warning (pre-existing unused directive in `lib/ai/ui/GenerationPanel.svelte`, not touched)
- `pnpm exec vitest run apps/web/src/lib/content scripts/assert-csp.test.ts`: 118 tests, first run 1 failure (see deviation), then 101/101 in assert-csp after the fix; content tests passed
- `pnpm build:root`: success, `apps/web/build/tools/fair-housing-checker/index.html` exists and contains `2026-12-09.1`
- `assert-csp` (46 pages), `assert-seo` (45 pages), `assert-budget --require-tools` (10 gated PASS, 5 reported), `banned-terms` (458 files): all passed
- Greps: no barrel import, no fetch/beacon/storage/`@html`, one `role="status"`, no `name=` on the textarea, no Use alternative/Copy text/Apply

## Deviations from Plan

**1. [Rule 3 - Blocking] assert-csp.test.ts pins EXPECTED_PAGES length**
- **Found during:** Task 2 verification
- **Issue:** `EXPECTED_PAGES` length pinned at 48; adding the checker page made 49.
- **Fix:** Updated the pin to 49 and added a `toContain` for the new page. Plan listed only assert-csp.mjs.
- **Files:** scripts/assert-csp.test.ts
- **Commit:** 4e287a9

**2. FAQ answer 2 has no link to the trust page.** The UI-SPEC links to `/trust/`, which does not exist until a later plan; JSON-LD and the visible answer are plain text, so they match. Add the link when `/trust/` ships.

## Left unverified

- No browser run: the e2e specs (tools.spec footer test now expects six links with All tools, axe, zero-request recorder) were edited but not executed here; plan 03 owns them.
- Visual layout, CLS and the lazy-load failure state were not viewed in a browser.
- `pnpm exec vitest` for the whole repo was not run, only the plan's subset.

## Known Stubs

None.

## Self-Check: PASSED

Files exist, commits cf8987e and 4e287a9 present.
