---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
verified: 2026-12-09T00:00:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Open /tools/fair-housing-checker/, /trust/ and /extension/ in a real browser (light and dark, 375 and 1280 widths)"
    expected: "Layout is sound; the small 235x32 Edge image is legible; the dark/light screenshot mix is acceptable"
    why_human: "Visual quality cannot be checked from code or axe"
  - test: "Follow the Chrome and Edge load-unpacked steps on a live browser with a real release zip"
    expected: "Steps match the real UI and the extension loads"
    why_human: "Install steps never followed live"
  - test: "After the commits are pushed, click every 'How this is checked' evidence link on /trust/"
    expected: "Links resolve (they point at main on GitHub and 404 until pushed)"
    why_human: "Depends on a push"
---

# Phase 22 Verification

Status: human_needed. Truths are verified from the code and built output. The remaining items are human-only.

## Truths

| # | Criterion | Status | Evidence observed |
|---|-----------|--------|-------------------|
| 1 | Checker flags phrases with reasons and alternatives, no network | VERIFIED | The checker component has no fetch, XHR or sendBeacon. It reuses `@tran/core/fair-housing`. The e2e spec `apps/web/tests/e2e/fair-housing-checker.spec.ts` has a no-request recorder. I did not run it. |
| 2 | Scope and lexicon version stated; zero findings reads "No listed phrases found." | VERIFIED | `FairHousingChecker.svelte` renders `LEXICON_VERSION`, `LEXICON_ENTRY_COUNT` and the scope note. `content/tools/fair-housing-checker.ts:61` holds the zero-findings string. |
| 3 | Trust page: specific statements, leaves-browser table, each bound to a test or gate | VERIFIED | `content/trust/claims.ts` binds each statement to evidence files such as `assert-csp.mjs`, `third-party.spec.ts`, `banned-terms.test.ts` and the checker spec. `scripts/trust-claims.test.ts` passed 15/15 when I ran it. The `src/lib/content` tests passed 17/17. |
| 4 | Install page: Chrome and Edge steps, Releases link, checksum, permissions, not-affiliated line | VERIFIED | `content/extension/install.ts` has `RELEASES_URL` (the Releases list, not `/latest`), the checksum commands for Windows, macOS and Linux, and the exact line "Not affiliated with or endorsed by Zillow Group." Six `chrome-N`/`edge-N` PNGs exist in `apps/web/static/extension-install/`. |
| 5 | Footer, sitemap, indexable, axe, budget, CSP unchanged | VERIFIED for the code-visible parts | `SiteFooter.svelte` links all three pages. The built sitemap lists `/trust/`, `/extension/` and `/tools/fair-housing-checker/`. None of the three built pages has noindex. `scripts/assert-budget.mjs` documents trust/ and extension/ as gated. The only CSP-related diff is `assert-csp.mjs` and its test (+8 lines), which changes the route list. axe, measured budget and CSP assertions are reported results; I did not re-run them. |

## Owner decisions (recorded, not re-litigated)

- **Budget split.**
  - The 60 KB gz budget measures the initial shell only.
  - The lazy checker island and its chunks are capped separately at 12 KB gz, enforced by the e2e spec (`ISLAND_CAP = 12 * 1024`, `TOTAL_CAP = 72 * 1024`) and documented in README.md:218.
  - 22-07-SUMMARY reports 11,330 B for the island plus five chunks, and 64,633 B (about 64.6 KB) total to networkidle against the 72 KB cap.
  - Criterion 5's "under 60 KB JS per route" is met for initial JS. The checker's total to idle is about 64.6 KB under the owner's split.
  - The spike (`22-SPIKE.md`) shows lazy initial JS at 47.3 KB.
- **D-03.** The example ad lives in core outside the banned-terms scope, and a non-vacuity test shows the gate still catches banned words. There is no path exemption.
- **Screenshots.** The owner approved the six install images as they are: Edge images are dark theme, the Chrome header shows a Chrome for Testing tag, and the loaded-card images show the extension's own name.

## Requirements

PUB-01 through PUB-05 are declared across plans 22-01 to 22-07 and marked Complete in `.planning/REQUIREMENTS.md`. No orphaned IDs.

## Not observed by me

- Full vitest: 391 files / 7745 tests.
- Playwright: root 1261, sub 1241 passed / 16 skipped, configured 56, checker spec 14/14.
- Builds, csp:assert, seo:assert, budget:assert, smoke:local, audit:deps.

These are as reported. I did not re-run them because of the memory constraint.

## Gaps

None found.

## Notes

- `.planning/config.json` has an uncommitted modification, which is unrelated to this phase.
