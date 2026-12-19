---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 04
subsystem: web-marketing
tags: [trust, csp, evidence-bound-copy, footer]
requires: ["22-03"]
provides:
  - "/trust/ page: 8 evidence-linked statements, destinations table tied to CSP hosts"
  - "claims.ts data module and trust-claims.test.ts drift gate"
  - "Footer Legal link, route and CSP page registrations, checker FAQ link to /trust/"
affects: [22-06, 22-07]
key-files:
  created:
    - apps/web/src/lib/content/trust/claims.ts
    - scripts/trust-claims.test.ts
    - apps/web/src/routes/(marketing)/trust/+page.svelte
  modified:
    - apps/web/src/lib/components/layout/SiteFooter.svelte
    - apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/layout.spec.ts
    - scripts/assert-csp.mjs
    - scripts/assert-csp.test.ts
    - scripts/public-pages.test.ts
decisions:
  - "Statements reworded to be no stronger than their evidence; none dropped (8 of 8 kept, 4 softened)"
metrics:
  tasks: 2
  completed: 2026-12-09
---

# Phase 22 Plan 04: Trust page Summary

`/trust/` ("What Tran never does") is live in the build with eight statements, each linking to a public repo file that a test asserts still exists, and a destinations table whose hosts a unit test ties to the CSP connect-src and img-src lists both ways.

## Tasks

| Task | Commit |
|------|--------|
| 1. Claims and destinations data, drift tests | 06e2aa4 |
| 2. Page, footer link, registrations, FAQ link, copy scan | 1c4c7bf |

## Statements shipped (evidence)

1. A lint rule stops page code calling fetch outside four adapter folders (RentCast, AI providers, lead forms, analytics). Evidence: `eslint.config.js` (noFetch selectors and the adapter-folder block), `scripts/eslint-rules.test.ts`. Softened from the draft "only the code that talks to a provider", which the rule does not say (leads and analytics are allowed; the service worker has its own block).
2. Built pages are checked against a fixed list of connect hosts. Evidence: `scripts/assert-csp.mjs`, `scripts/provider-hosts.test.ts`.
3. No page loads a script from another site. Evidence: `apps/web/tests/e2e/third-party.spec.ts` (every route's `script[src]` origin).
4. Extension is checked on every build for network calls and for permissions beyond storage and zillow.com. Evidence: `scripts/assert-extension.mjs` (NETWORK_TOKENS scan, permissions/host checks), its test. Softened: it says "checked for", not "makes none".
5. The Fair Housing checker sends nothing. Evidence: `fair-housing-checker.spec.ts` (zero-network test, mutation-checked in 22-03).
6. Secret scanning runs in CI, with a canary check. Evidence: `scripts/gitleaks.mjs`, `scripts/gitleaks-canary.mjs`, `.github/workflows/ci.yml`. Softened from "keys are not committed" (a scanner cannot prove absence).
7. Sample data is checked to use invented places, example email domains, fictional phones. Evidence: `scripts/guard-real-data.mjs`, `scripts/real-data-rules.test.ts`. Softened from "real RentCast responses are not committed": the guard checks structure and PII patterns, not provenance.
8. Site copy is scanned during the build for banned claims. Evidence: `scripts/banned-terms.mjs`, its test. Reworded without the banned words themselves (the scan has no allowlist).

Dropped: none outright. Not claimed: anything about analytics or tracking, or JS size.

Destinations: RentCast, Anthropic, OpenAI, Google Gemini, OpenRouter, Web3Forms, OpenStreetMap (hosts equal CONNECT plus img-src hosts). The analytics row is rendered only when `ANALYTICS.host` is set; this build has none, so the page shows "This site has no analytics switched on at the moment." Cells were checked against adapter code only at the level of what each adapter sends (key header, form body, tile requests); AI "text of the draft request" is a summary, not a field-level audit.

## Budget (fresh `pnpm build:root`, `assert-budget --require-tools`)

feedback 55.2, for-agents 56.0, for-investors 56.1, for-renters 56.1, tools/affordability 57.5, cap-rate 57.0, cash-on-cash 57.1, dscr 57.1, fair-housing-checker 52.0, tools hub 51.1 (all under 60 KB, PASS). Reported: index 58.8, legal 48.7 to 52.2. `/trust/` is not in the oracle's route set; measured with `initialJs`: 52.8 KB gz (under 58). No cap changed.

## Verification

- `pnpm check`: 0 errors, 0 warnings (web, extension, core)
- eslint on apps/web and scripts: 0 errors; 1 pre-existing warning (GenerationPanel.svelte)
- vitest `public-pages`, `trust-claims`, `assert-csp`, `assert-seo`: 174 passed (trust-claims 15)
- `pnpm build:root`: ok; assert-csp 47 pages, assert-seo 46 pages, banned-terms 460 files: pass
- Playwright root: a11y, seo, routes-drift, tools, layout, third-party, csp, fair-housing-checker: 575 passed, 0 failed (trust route axe at 375 and 1280 included); layout footer-links test re-run after adding the new link label: 42 passed
- Built `trust/index.html`: one h1, `fair-housing-checker.spec.ts` link present; checker page now links `/trust/` from FAQ answer 2 (JSON-LD answer text unchanged; oracle compares questions only)

## Deviations

1. [Rule 3] `assert-csp.test.ts` pin 49 to 50 and `layout.spec.ts` LEGAL_LINKS gained the new footer label (not in the plan's file list).
2. [Rule 1] A shell/regex escape slip in the new test (`\b` rendered as backspace) was caught by eslint and fixed.
3. Plan text for closing links mentions the extension page; omitted until plan 06 adds that route.
4. Checker FAQ link added to the visible answer only, per the carry-over note.

## Requirements

PUB-03 (trust page with evidence-bound statements and destinations table) complete. PUB-05 stays open: the extension page is not built.

## Left unverified

- `configured` and `sub` Playwright projects not run for the new page; no full-repo vitest run.
- Visual layout (table/card switch at 768px) not inspected in a browser beyond axe and no-horizontal-scroll specs.
- Destination cells not audited field by field against each adapter's request body.
- Nothing pushed; blob links point at `main` and will 404 until these commits are pushed.

## Known Stubs

None.

## Self-Check: PASSED

Created files exist; commits 06e2aa4 and 1c4c7bf present.
