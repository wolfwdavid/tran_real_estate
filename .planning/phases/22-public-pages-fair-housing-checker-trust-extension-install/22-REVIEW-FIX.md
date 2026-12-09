---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
fixed_at: 2026-12-09T21:45:00Z
review_path: .planning/phases/22-public-pages-fair-housing-checker-trust-extension-install/22-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 11
skipped: 0
status: all_fixed
---

# Phase 22: Code Review Fix Report

**Fixed at:** 2026-12-09T21:45:00Z
**Source review:** .planning/phases/22-public-pages-fair-housing-checker-trust-extension-install/22-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 11 (CR-01, WR-01 to WR-10)
- Fixed: 11
- Skipped: 0
- Not attempted (out of scope): IN-01 to IN-06
- Not run: the full `pnpm test:unit` (stopped by the system for low memory before any test reported)

Every finding was checked against the code first; all eleven held. WR-01 was committed before
CR-01 so the trust sentence about the checker was never stronger than the test it cites.

## Fixed Issues

### CR-01: Trust page sentences are stronger than the files they cite

**Files modified:** `apps/web/src/lib/content/trust/claims.ts`, `apps/web/src/routes/(marketing)/trust/+page.svelte`, `scripts/trust-claims.test.ts`, `scripts/public-pages.test.ts`
**Commit:** 25f96fe
**Applied fix:** Wording only; nothing was strengthened.

| Where | Before | After |
|-------|--------|-------|
| Statement 1 | A lint rule stops page code from calling fetch outside four adapter folders: RentCast, AI providers, lead forms and first-party analytics. | A lint rule rejects a fetch call in the site code outside four adapter folders (RentCast, AI providers, lead forms and the usage counter) and the service worker file. |
| Statement 1 context | The calculators and checks live outside those folders, so they cannot make a request of their own. | The calculators and the Fair Housing checker live outside those places, so a fetch call written in them fails the lint check. The rule looks for fetch calls only; it does not cover other ways a page can make a request. |
| Statement 5 | The Fair Housing checker sends nothing. | Pressing Check copy on the Fair Housing checker sends nothing. |
| Statement 5 context | A browser test pastes text, presses Check copy and fails on any request. | A browser test fills in an example ad, presses Check copy, waits one second and fails if the page made any request in that time, to this site or any other. |
| Destinations intro | These are the only places your browser sends anything, and what triggers each one. | Your browser loads the pages and their files from this site's own address. Apart from that, the hosts below are the only ones the pages' content security policy lets your browser contact, and a test compares this table with that list. Each row says what triggers the request. |

New tests pin: the count of places the fetch rule is switched off in `eslint.config.js` (four folders, one file), the recorder's shape and one-second settle in the checker spec, and the absence of "only places".

### WR-01: Zero-network recorder has gaps and no settle wait

**Files modified:** `apps/web/tests/e2e/fair-housing-checker.spec.ts`
**Commit:** b1b457c
**Applied fix:** The recorder reports every request the page makes after the island has loaded (any resource type, same origin included; only `data:` and `blob:` are ignored) and WebSocket connections through `page.on('websocket')`. The vacuous `'websocket'` resource-type entry is gone. The assertion waits 1,000 ms after the last press. Controls: fetch, beacon, image, and a beacon deferred by 500 ms. Stated limits: service-worker requests, WebRTC, and a send deferred longer than one second.
**Mutation check:** a `setTimeout(() => navigator.sendBeacon(...), 300)` planted in the island's Check handler turned the zero-network test red (two `ping` requests reported). Reverted with `git checkout`; SHA-256 of the island file identical before and after.

### WR-02: `(?<!-)` lets hyphenated pass-state words through the copy gate

**Files modified:** `scripts/public-pages.test.ts`
**Commit:** 1f89562
**Applied fix:** Lookbehind removed. Only the Tailwind variant `motion-safe:` (followed by a class token) is stripped before the scan. Non-vacuity cases added: Fair Housing-compliant, all-clear, pre-approved, FHA-approved, fail-safe, re-verified. The scan scope was not extended: the page, island and content module already hold the meta description, ogAlt, JSON-LD text and the loading, noscript, failed and findings copy; the hole was the regex. Lexicon explanation text from `@tran/core` is not scanned (unchanged).

### WR-03: Lazy-size test attributes by request order

**Files modified:** `apps/web/tests/e2e/fair-housing-checker.spec.ts`
**Commit:** f60d16e
**Status:** fixed: requires human verification (bucket logic)
**Applied fix:** Buckets follow the import graph. Shell = scripts named in the prerendered HTML plus their static imports. Lazy = the island chunk plus its static imports not already in the shell. The tracker chunk is found by the shared `/api/send` rule and counted in neither bucket. A script with no measured size fails the test. Caps unchanged (58 KB, 12 KB, 72 KB); the 72 KB assertion carries a comment that it is a backstop implied by the other two.

### WR-04: Statement 6 says "runs in CI" but the evidence list omits the workflow

**Files modified:** `apps/web/src/lib/content/trust/claims.ts`, `apps/web/src/routes/(marketing)/trust/+page.svelte`, `scripts/trust-claims.test.ts`
**Commit:** e28639e
**Applied fix:** `.github/workflows/ci.yml` added as evidence. Statements 4 and 8 had the same defect (they said "build" for checks that are CI steps) and were corrected the same way.

| Where | Before | After |
|-------|--------|-------|
| Page lead | Each statement below is backed by a test or a build check in the public repository. Follow the link under a statement to read the file that checks it. If a file stops existing, the build fails. | Each statement below is backed by a test or an automated check in the public repository. Follow a link under a statement to read a file that checks it. If one of those files stops existing, a test fails in CI. |
| Statement 4 | The browser extension is checked on every build for network calls, and for permissions beyond storage and zillow.com pages. | The browser extension is checked in CI for network calls, and for permissions beyond storage and zillow.com pages. |
| Statement 6 context | This is how API keys are kept out of the public repository. | The scan reads the full repository history and is there to catch a committed API key. A scanner cannot show that none exists. |
| Statement 8 | Site copy is scanned during the build for banned claims, such as presenting Tran as a brokerage or promising results. | Site copy is scanned in CI for banned claims, such as presenting Tran as a brokerage or promising results. |
| Statement 8 context | A hit fails the build. | A hit fails the CI run. |

Statement 6 text is unchanged. A test checks that every statement saying CI cites the workflow and that the workflow still runs each cited step.

### WR-05: Destination "When" cells leave out request triggers

**Files modified:** `apps/web/src/lib/content/trust/claims.ts`, `scripts/trust-claims.test.ts`
**Commit:** ea7d2bb
**Applied fix:**

| Where | Before | After |
|-------|--------|-------|
| AI rows, sent | The text of the draft request you write, which can include details of a listing or contact you chose, and your own key. | (same) + A key test sends your key without any draft text. |
| AI rows, when | You press a draft button after adding a key for X. | You press a draft button, or test your key, after adding a key for X. |
| RentCast, when | You run a search or lookup with your own key. Sample data makes no request. | You run a search or lookup with your own key, or test your key. Saved searches that are due also run when you open a portal with your key added; the app asks first when more than three are due. Sample data makes no request. |
| Analytics row, who | This site's own usage counter | Umami usage counter |
| Analytics row, sent | The page path without anything after a ? or #, ... | This site's host name and counter id, the page path without anything after a ? or #, ... |

The saved-search sentence follows `scheduler.ts` and `CONFIRM_ABOVE = 3` (pinned in the test). The analytics label names the software the code speaks to (`/api/send` in Umami's format); it does not say who operates the host. See "Needs the owner".

### WR-06: Capture script's URL guard and start-up coverage

**Files modified:** `apps/extension/e2e/capture-install-shots.capture.ts`
**Commit:** 6db2c8b, c55e303 (type fix found by `pnpm check`)
**Applied fix:** Each screenshot requires `page.url()` to equal the extensions page address. The context is created with `offline: true`, the only page must still be `about:blank` when the recorder and block attach, and no second tab may open. Header reworded to say browser-level background traffic is not covered. `CAPTURE_OUT_DIR` added for dry runs. Dry run to a temp folder: 2 passed (Chrome and Edge); the six committed PNGs were not touched (`git status` clean for them).

### WR-07: Runbook budget section stale; deploy checklist says 14 URLs

**Files modified:** `docs/RUNBOOK.md`, `docs/DEPLOY-CHECKLIST.md`, `scripts/deploy-checklist.test.ts`
**Commit:** 1b990ad
**Applied fix:** Runbook lists the twelve gated routes, the 12 KB island cap, the 72 KB total, and why the checker is left out of the browser cross-check. Checklist says 17 URLs; the test derives the number from `MARKETING_ROUTES` + `LEGAL_ROUTES`. `docs/LAUNCH-AUDIT.md` and `docs/audit/seo.txt` still say 14 (generated files, owner pre-push step).

### WR-08: `.legal li + li` rule changes spacing on existing legal pages

**Files modified:** `apps/web/src/lib/components/legal/LegalPage.svelte`, `scripts/public-pages.test.ts`
**Commit:** 253b212
**Applied fix:** Selector is now `.legal :global(ol > li + li)`. Against the pre-phase file the only additions are `ol` rules, and the four legal pages contain no `ol`, so their `ul` spacing is as before the phase. Checked by diff, not by a visual comparison. The bullet lists on `/extension/` lose the 8px item gap and match the legal pages.

### WR-09: "Try an example" leaves the caret at the end

**Files modified:** `apps/web/src/lib/components/tools/FairHousingChecker.svelte`, `apps/web/tests/e2e/fair-housing-checker.spec.ts`
**Commit:** b82c44c
**Applied fix:** Finding confirmed in the browser first (caret at 132, expected 0). `fillExample` now awaits `tick()` before focusing and setting the selection. The example test asserts focus and selection `[0, 0]`.

### WR-10: Install page names an exact release the test does not prove exists

**Files modified:** `apps/web/src/routes/(marketing)/extension/+page.svelte`, `apps/web/src/lib/build-info.test.ts`, `scripts/extension-install-page.test.ts`, `docs/RUNBOOK.md`
**Commit:** 3d72193
**Applied fix:**

- Before: "Open the releases page and download two files from the newest ext-v{version} release: {zip} and SHA256SUMS.txt."
- After: "Open the releases page and download two files from the newest release listed there: the zip, named like {zip}, and SHA256SUMS.txt." plus "This page was built from version {version} of the extension. If the newest release on the list has a different version number, use its file name in the commands below."

Test renamed to "the changelog has a heading for this version". Runbook release section says to publish the draft with the deploy that carries a version bump. No GitHub call added.

## Needs the owner

1. **Analytics host and operator (WR-05).** The repo does not say what `PUBLIC_ANALYTICS_HOST` is in production. If it is Umami's hosted service, the row should name that company as the receiver, like the other rows.
2. **Is `ext-v0.1.0` published? (WR-10).** A local tag exists; whether the GitHub release is out of draft was not checked. The page wording is safe either way.
3. **Statement 5 scope (CR-01).** Narrowed from "The Fair Housing checker sends nothing" to "Pressing Check copy ... sends nothing". Confirm the narrower sentence is wanted.
4. **`/extension/` bullet spacing (WR-08).** Add a page-scoped rule if the 8px gap on its two bullet lists was wanted.
5. **Regenerate `docs/LAUNCH-AUDIT.md`** (`pnpm audit:launch`) before pushing; it still shows 14 sitemap URLs.

## Not attempted

IN-01, IN-02, IN-03, IN-04, IN-05, IN-06 (Info; outside `critical_warning` scope).

## Verification

| Command | Result |
|---------|--------|
| `pnpm check` | 0 errors, 0 warnings (web 3,245 files, extension 1,067 files, core, brand) |
| eslint on the 12 touched code files | 0 errors, 0 warnings |
| prettier `--check` on all touched files | clean |
| vitest: public-pages, trust-claims, extension-install-page, assert-csp, runbook, deploy-checklist, extension-docs, banned-terms, build-info | 9 files, 398 tests passed |
| `pnpm test:unit` (full repo) | NOT RUN to completion: stopped by the system for low memory before any result |
| `pnpm build:root` | built |
| `assert-csp` root | 48 pages passed |
| `assert-seo` root | 47 pages, 17 sitemap URLs, 6 share cards |
| `assert-budget` root | 12 gated pass, 5 reported; tightest `tools/affordability` 57.5 KB; checker 52.0; trust 53.2 (was 52.9); extension 51.5 |
| `pnpm banned` | passed, 462 files |
| `pnpm build:configured` | built |
| `assert-csp` / `assert-seo` configured | 48 pages / 47 pages, 17 URLs |
| `assert-budget` configured | 12 gated pass; affordability 57.6, checker 52.2, trust 53.4, extension 51.7 |
| Playwright `root`, `--workers=2`: fair-housing-checker, a11y, layout, tools, seo | 578 passed, 0 failed (4.3 min) |
| Checker spec on the configured build (temporary config, not committed) | 17 passed |
| Capture dry run (`CAPTURE_OUT_DIR`) | 2 passed |

Island bytes (gz): root island 3,044, island plus chunks 11,331, initial 53,299, total 64,630, no tracker. Configured island 2,979, island plus chunks 11,263, initial 53,462, total 64,725, tracker 859 (excluded). Cap 12,288.

Not run: `build:sub` and the `sub` Playwright project; the full Playwright suite; `csp:assert` / `seo:assert` for the sub target; `pnpm lint` over the whole repo; `ext:assert`, `ext:e2e`. Nothing pushed or deployed.

---

_Fixed: 2026-12-09T21:45:00Z_
_Fixer: gsd-code-fixer_
_Iteration: 1_
