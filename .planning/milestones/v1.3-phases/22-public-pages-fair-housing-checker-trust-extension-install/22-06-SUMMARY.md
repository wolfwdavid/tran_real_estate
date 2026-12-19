---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 06
subsystem: web-marketing
tags: [extension, install-page, footer, version-define, parity-test]
requires: ["22-05"]
provides:
  - "/extension/ install page with separate Chrome and Edge step lists and six screenshots"
  - "EXTENSION_VERSION build-time constant read from apps/extension/package.json"
  - "Footer Learn link now points at /extension/ (GitHub Releases link removed from footer)"
  - "extension-install-page.test.ts parity gate against docs/EXTENSION-INSTALL.md"
affects: [22-07]
key-files:
  created:
    - apps/web/src/lib/build-info.test.ts
    - apps/web/src/lib/content/extension/install.ts
    - apps/web/src/routes/(marketing)/extension/+page.svelte
    - scripts/extension-install-page.test.ts
  modified:
    - apps/web/vite.config.ts
    - apps/web/src/app.d.ts
    - apps/web/src/lib/build-info.ts
    - apps/web/src/lib/components/legal/LegalPage.svelte
    - apps/web/src/routes/(marketing)/trust/+page.svelte
    - apps/web/src/lib/components/layout/SiteFooter.svelte
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/layout.spec.ts
    - scripts/assert-csp.mjs
    - scripts/assert-csp.test.ts
    - scripts/privacy-contact.test.ts
    - scripts/public-pages.test.ts
decisions:
  - "Version string comes from a Vite define (__EXTENSION_VERSION__) reading the extension package.json; value 0.1.0"
  - "Images are sized with width/height attributes plus an inline max-width equal to the file width, so the 235 px Edge image is not upscaled"
metrics:
  tasks: 3
  completed: 2026-12-09
---

# Phase 22 Plan 06: Extension install page Summary

`/extension/` is live in the build: separate numbered Chrome and Edge lists, three screenshots each, checksum commands, permissions copy and the verbatim non-affiliation line. The footer's extension link now goes to this page.

## Tasks

| Task | Commit |
|------|--------|
| 1. Build-time extension version, install content module, version test | 269280b |
| 2. Install page, LegalPage list styles, trust-page link | d8486e2 |
| 3. Footer swap, route and CSP registrations, rewritten pins, parity tests | d7a705c |

## Key facts

- Footer: the Learn column's external `https://github.com/wolfwdavid/tran_real_estate/releases` anchor (label "Sponsored Listing Filter extension") was replaced by an internal `resolve('extension/')` link with the same label, id `/(marketing)/extension`. The privacy page keeps its Releases link; the install page links the Releases list (never `releases/latest`).
- Version: `__EXTENSION_VERSION__` in `vite.config.ts` reads `apps/extension/package.json` (throws if `version` is not a string); `build-info.ts` exports `EXTENSION_VERSION`. Value: 0.1.0. A test pins it to the package and to the `## [0.1.0]` changelog heading, and checks no `.svelte` file hand-types it.
- No SHA-256 value is printed; the page gives the three commands from the guide and says to compare with `SHA256SUMS.txt`.
- Screenshots: copy and alt text describe what the images show (Edge captions say "dark theme"); explicit width/height from the PNG headers, `loading="lazy"`.
- Trust page closing sentence now links the install page.

## Budget (fresh `pnpm build:root`, `assert-budget --require-tools`, JS gz KB)

feedback 55.2, for-agents 56.1, for-investors 56.1, for-renters 56.1, tools/affordability 57.5, cap-rate 57.0, cash-on-cash 57.2 (prior 57.1), dscr 57.1, fair-housing-checker 52.1, tools hub 51.2: all PASS under 60 KB. Reported only: index 58.9, legal 48.7 to 52.2. `/extension/` and `/trust/` are not in the oracle's route set; measured with `initialJs`: extension 51.4, trust 52.9 (under 58). No cap or headroom changed.

## Verification

- `pnpm exec vitest run` on `extension-install-page`, `public-pages`, `privacy-contact`, `extension-docs`, `assert-csp` and `apps/web/src/lib`: 226 files, 3175 tests; after one fix to my own new test (Tailwind `block` class matched the banned-word scan; class strings are now excluded) the new file passes 18/18 and the rest passed (3174).
- `pnpm check`: 0 errors, 0 warnings (web, extension, core). `eslint apps/web scripts`: 0 errors; 1 pre-existing warning (GenerationPanel.svelte).
- `pnpm build:root` ok; `assert-csp` 48 pages, `assert-seo` 47 pages, `assert-budget` pass, `banned-terms` pass (462 files).
- Built `extension/index.html`: one h1, `Version 0.1.0`, `id="chrome"` and `id="edge"`, six `<img>` all with non-empty alt, non-affiliation line present (2 occurrences: under the version and in the aside), 0 `releases/latest`, 0 64-hex strings.
- Playwright `root` project: layout, a11y, seo, routes-drift, disclaimers, tools, csp, third-party specs: 628 passed, 0 failed (axe, including image-alt, on `extension/` included via ROUTES).
- `git diff scripts/extension-docs.test.ts`: empty. `assert-csp.mjs` diff: one EXPECTED_PAGES line.

## Deviations

1. [Rule 3] `scripts/assert-csp.test.ts` pin 50 to 51 (not in the plan file list; required by the new page).
2. [Rule 1] Kit 3 `asset()` takes no leading slash; first draft used `/extension-install/...` and failed `svelte-check`. Fixed.
3. [Rule 1] My own parity test first scanned Tailwind class strings for banned words (`block`); excluded class attributes instead of weakening the regex.
4. `install.ts` was reformatted by prettier after its first commit; the formatting diff landed in the task 3 commit.
5. The guide (`docs/EXTENSION-INSTALL.md`) describes permissions in words and never prints `*://*.zillow.com/*`; parity test asserts the words (`extension storage`, `It runs only on zillow.com pages.`) and pins the pattern in the content module only.
6. UI-SPEC says no Zillow text in any screenshot pixel. `chrome-3-loaded.png` and `edge-3-loaded.png` show the extension's own name ("Sponsored Listing Filter — for Zillow") and description from its manifest. The owner approved these images in 22-05; alt text and file names contain no "zillow".

## Requirements

PUB-04 (on-site install page: steps, screenshots, version, checksum guidance, Releases link) is complete for the page itself. PUB-05 (indexable, in route and CSP lists) is satisfied for the extension page; left open pending 22-07 which owns the remaining phase-level checks.

## Left unverified

- `configured` and `sub` Playwright projects, full-repo vitest and the visual layout of the page in a real browser beyond axe and the no-horizontal-scroll specs.
- Step wording against the screenshots was read by eye only (all six images viewed); Edge's step order was not checked in a live Edge.
- Nothing pushed.

## Known Stubs

None.

## Self-Check: PASSED

Created files exist; commits 269280b, d8486e2 and d7a705c present.
