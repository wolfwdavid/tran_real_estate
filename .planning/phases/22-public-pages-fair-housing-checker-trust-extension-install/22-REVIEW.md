---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
reviewed: 2026-12-09T21:08:41Z
depth: standard
diff_base: 4f8d7ef
files_reviewed: 54
files_reviewed_list:
  - README.md
  - apps/extension/e2e/capture-install-shots.capture.ts
  - apps/extension/package.json
  - apps/web/src/app.d.ts
  - apps/web/src/lib/ai/ui/panel-controller.ts
  - apps/web/src/lib/ai/ui/panel-controller.test.ts
  - apps/web/src/lib/build-info.ts
  - apps/web/src/lib/build-info.test.ts
  - apps/web/src/lib/components/layout/SiteFooter.svelte
  - apps/web/src/lib/components/legal/LegalPage.svelte
  - apps/web/src/lib/components/tools/FairHousingChecker.svelte
  - apps/web/src/lib/components/tools/ToolCard.svelte
  - apps/web/src/lib/content/extension/install.ts
  - apps/web/src/lib/content/tools/fair-housing-checker.ts
  - apps/web/src/lib/content/tools/hub.ts
  - apps/web/src/lib/content/tools/shared.ts
  - apps/web/src/lib/content/trust/claims.ts
  - apps/web/src/lib/precache-filter.ts
  - apps/web/src/lib/precache-filter.test.ts
  - apps/web/src/routes/(marketing)/extension/+page.svelte
  - apps/web/src/routes/(marketing)/tools/+page.svelte
  - apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte
  - apps/web/src/routes/(marketing)/trust/+page.svelte
  - apps/web/tests/e2e/fair-housing-checker.spec.ts
  - apps/web/tests/e2e/helpers/js-transfer.ts
  - apps/web/tests/e2e/layout.spec.ts
  - apps/web/tests/e2e/routes.ts
  - apps/web/tests/e2e/tools.spec.ts
  - apps/web/tests/smoke/seo.smoke.ts
  - apps/web/vite.config.ts
  - docs/RUNBOOK.md
  - packages/core/package.json
  - packages/core/src/fair-housing/example.ts
  - packages/core/src/fair-housing/example.test.ts
  - packages/core/src/fair-housing/index.ts
  - packages/core/src/fair-housing/limits.test.ts
  - packages/core/src/fair-housing/segment.ts
  - packages/core/src/fair-housing/segment.test.ts
  - packages/core/src/fair-housing/version.ts
  - packages/core/src/fair-housing/version.test.ts
  - scripts/assert-budget.mjs
  - scripts/assert-budget.test.ts
  - scripts/assert-csp.mjs
  - scripts/assert-csp.test.ts
  - scripts/assert-seo.test.ts
  - scripts/banned-terms.test.ts
  - scripts/extension-install-page.test.ts
  - scripts/launch-audit.mjs
  - scripts/launch-audit.test.ts
  - scripts/privacy-contact.test.ts
  - scripts/public-pages.test.ts
  - scripts/test-lanes.test.ts
  - scripts/trust-claims.test.ts
  - tooling/vitest/lanes.ts
findings:
  critical: 1
  warning: 10
  info: 6
  total: 17
status: issues_found
---

# Phase 22: Code Review Report

**Reviewed:** 2026-12-09T21:08:41Z
**Depth:** standard
**Files Reviewed:** 54
**Status:** issues_found

## Summary

Reviewed the 54 files changed since `4f8d7ef` for the three public pages (Fair Housing checker, trust page, extension install page) and their gates. The review was by reading code and the evidence files the trust page cites; no test suite, build or browser run was executed for this review. The one measurement taken was the gzip size of the analytics tracker chunk in the existing `apps/web/build-configured` output (875 B).

What held up:

- **XSS in the checker:** no `{@html}`; pasted text reaches the DOM only through Svelte text interpolation (`seg.value`, `seg.finding.phrase`, which is `text.slice(start, end)` of the original string). JSON-LD is built from static copy only. No finding.
- **Single live region:** exactly one `role="status"` in the island; the failed-load path uses a separate `role="alert"` that only exists when the island does not, and it is exercised by an e2e test.
- **Install page:** no SHA-256 printed, Releases list (not `releases/latest`), no API call, version from a build-time define that fails the build when missing. The "ignore class attributes" exclusion in `extension-install-page.test.ts` is tight (it removes only `class=` attribute values) and does not hide copy.
- **Pins:** `assert-csp.test.ts` (48 to 51), `seo.smoke.ts` (count now follows `INDEXABLE`, with set equality kept), and the `lanes.ts` serial entry are not vacuous.

What did not hold up:

- The trust page (D-05: no statement stronger than its evidence) has sentences that the cited files do not prove (CR-01), an evidence list that omits the file proving "runs in CI" (WR-04), and destination cells that leave out when requests happen (WR-05).
- Several gates are weaker than their comments say: the zero-network recorder (WR-01), the `(?<!-)` forbidden-word exclusion (WR-02), the lazy-size test (WR-03) and the capture script's URL guard (WR-06).
- Docs: README states the owner's budget decision correctly. `docs/RUNBOOK.md` does not contradict it but is stale and does not record it (WR-07).

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Trust page sentences are stronger than the files they cite (violates D-05)

**Classification:** BLOCKER
**Files:**
- `apps/web/src/lib/content/trust/claims.ts:27-28` (statement 1 context)
- `apps/web/src/lib/content/trust/claims.ts:49-50` (statement 5 context)
- `apps/web/src/routes/(marketing)/trust/+page.svelte:53-56` ("the only places your browser sends anything")

**Issue:** D-05 allows only statements an existing test or gate proves. Three public sentences go beyond their evidence. No security impact; the defect is that a page whose purpose is exact, checkable statements publishes inexact ones.

1. Statement 1 context: "The calculators and checks live outside those folders, so they **cannot make a request of their own**." The cited rule (`eslint.config.js:11-23`) bans only `fetch(...)` and `window|globalThis|self.fetch(...)` call expressions. For `apps/web/src` nothing bans `XMLHttpRequest`, `navigator.sendBeacon`, `new Image().src`, `WebSocket` or `EventSource` (those bans at `eslint.config.js:155-173` are scoped to `apps/extension/src`; the `sendBeacon`/XHR bans near line 356 bind `lib/ai` only). An aliased call (`const f = fetch; f(url)`) also passes. The rule also has a fifth exemption, `service-worker/index.ts` (`eslint.config.js:185-190`), while the statement says "four adapter folders".
2. Statement 5 context: "A browser test pastes text, presses Check copy and **fails on any request**." The recorder (`fair-housing-checker.spec.ts:47-52`) fails only on resource types `fetch`, `xhr`, `websocket`, `eventsource`, or on a cross-origin URL. A same-origin `sendBeacon` (type `ping`), image or script request passes. See WR-01.
3. Trust page: "These are **the only places** your browser sends anything." The table omits the site's own host (GitHub Pages serves every page and asset, and the app polls `version.json`), which CSP allows as `'self'`. The drift test compares only `https://` hosts, so it cannot catch this.

**Fix:** Reword to what the files prove, for example:

```ts
// statement 1 context
context: 'The calculators and checks live outside those folders, so a fetch call in them fails the lint check.',
// statement 5 context
context: 'A browser test fills in text, presses Check copy and fails on any fetch or XHR request, or any request to another site.',
```

```svelte
<!-- trust/+page.svelte -->
Apart from loading the pages themselves from this site, these are the only places ...
```

Either add the service worker to statement 1 ("outside four adapter folders and the service worker") or say "page and component code". Alternatively strengthen the evidence (WR-01) and keep the wording for statement 5.

## Warnings

### WR-01: Zero-network recorder has gaps and no settle wait

**Classification:** WARNING
**File:** `apps/web/tests/e2e/fair-housing-checker.spec.ts:47-52, 67-78`
**Issue:** This test is the trust page's evidence for "The Fair Housing checker sends nothing".
- Same-origin requests of type `ping` (sendBeacon), `image`, `script`, `other` are not offending (line 51 only rejects other origins).
- `expect(seen).toEqual([])` runs immediately after the status text appears. A deferred send (`setTimeout`, `requestIdleCallback`, debounce) fires after the assertion and is missed.
- `'websocket'` is in the list, but to my knowledge Playwright reports WebSocket connections through `page.on('websocket')`, not `page.on('request')`, so that entry gives no coverage. Not verified by running it.
- The non-vacuity control proves only that a same-origin `fetch` is caught.

**Fix:** After the page is idle, treat every request as offending, and settle before asserting:

```ts
function recordOffending(page: Page): string[] {
	const seen: string[] = [];
	page.on('request', (r) => seen.push(`${r.resourceType()} ${r.url()}`));
	page.on('websocket', (ws) => seen.push(`websocket ${ws.url()}`));
	return seen;
}
// in the test, before the assertion
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1000); // or poll: stays empty for 1 s
expect(seen).toEqual([]);
```

Add a second control that plants `navigator.sendBeacon` to a same-origin path.

### WR-02: `(?<!-)` lets hyphenated pass-state words through the copy gate

**Classification:** WARNING
**File:** `scripts/public-pages.test.ts:42-44`
**Issue:** The lookbehind was added to skip the Tailwind variant `motion-safe:`, but it skips every forbidden word that follows a hyphen anywhere in the three sources. "Fair Housing-compliant", "all-clear", "pre-approved", "FHA-approved", "fail-safe" and "re-verified" all pass. These are the pass-state phrasings PUB-02 forbids. The e2e forbidden-word test (no lookbehind) reads `main` `innerText` in the empty and zero-findings states only, so a hyphenated word in the findings-state explainer, the meta description, `ogAlt`, JSON-LD, or the loading, noscript and failed strings passes both gates. The non-vacuity samples ("This copy is X now.") do not include a hyphenated case.
**Fix:** Remove the thing being excluded instead of widening the regex:

```ts
const FORBIDDEN = /\b(pass|passes|passed|compliant|clear|safe|safely|approved|verified|certified)\b/i;
/** Tailwind variants such as motion-safe: are class syntax, not copy. */
const noVariants = (s: string) => s.replace(/\bmotion-safe:/g, '');
// ...
const all = collapse(noVariants(code([page, island, content].join('\n'))));
// add to the non-vacuity test
expect('Fair Housing-compliant copy').toMatch(FORBIDDEN);
```

### WR-03: Lazy-size test attributes by request order; the tracker chunk can land in the 12 KB bucket, and the 72 KB assertion cannot fire

**Classification:** WARNING
**File:** `apps/web/tests/e2e/fair-housing-checker.spec.ts:15-20, 280-328`
**Issue:**
- "Lazy" is the island chunk plus every `.js` requested after it. On a build with analytics configured, the root layout lazily imports the tracker on the first `afterNavigate` (`apps/web/src/routes/+layout.svelte:17-22`), after hydration. CI's root leg builds with the owner's analytics variables (`.github/workflows/ci.yml:107-114`; its comment says production ships with analytics configured), and this spec runs on `root`. If the tracker request follows the island request it is counted as island bytes: 11,330 B measured (22-07 summary) plus 875 B (tracker chunk gz in `build-configured`, measured for this review) is 12,205 B against a 12,288 B cap. That leaves 83 B, and a failure would blame the island for a chunk it does not own. `helpers/js-transfer.ts:8-11` already defines a tracker rule; this spec does not apply it. The phase verified this spec only on local builds without the analytics variables.
- Request order also misattributes the other way: a dependency requested before the island chunk (preload ordering is the bundler's choice) is counted as initial, where there is about 4.9 KB of slack, so island growth could hide there.
- `sum()` uses `gz.get(p) ?? 0` (line 309), so a `.js` request with no recorded response counts as zero bytes silently.
- `INITIAL_CAP` (58 KB) plus `ISLAND_CAP` (12 KB) is 70 KB, so the `TOTAL_CAP` 72 KB assertion at lines 326-328 is unreachable. It does not measure anything the other two do not. The header comment and README are consistent with the owner's decision (60 KB initial shell, 12 KB lazy, 72 KB total); the assertion is simply redundant.

**Fix:** Exclude the tracker by the shared rule and fail on unmeasured files:

```ts
const tracker = (p: string) => trackerBody.has(p); // set in the response handler: body includes '/api/send'
const lazy = order.slice(order.indexOf(islandPath)).filter((p) => !tracker(p));
for (const p of order) expect(gz.has(p), `no measured size for ${p}`).toBe(true);
```

Either drop the `TOTAL_CAP` assertion or note in the comment that it is implied by the other two.

### WR-04: Statement 6 says "runs in CI" but the evidence list omits the workflow; the lead says "the build fails"

**Classification:** WARNING
**File:** `apps/web/src/lib/content/trust/claims.ts:54-56`; `apps/web/src/routes/(marketing)/trust/+page.svelte:28-32`
**Issue:** "Secret scanning runs in CI" cites `scripts/gitleaks.mjs` and `scripts/gitleaks-canary.mjs`. CI does not call `gitleaks.mjs`: `.github/workflows/ci.yml:46` runs `gitleaks git ...` directly. Only `ci.yml` proves the "runs in CI" half, and it is not in the list (22-04-SUMMARY says it is). A reader following the link sees a local runner script. Separately, the page lead says "If a file stops existing, the build fails", but the drift check is a vitest test (`scripts/trust-claims.test.ts`) run by `pnpm test:unit` in CI, not part of the build.
**Fix:**

```ts
evidence: ['.github/workflows/ci.yml', 'scripts/gitleaks-canary.mjs', 'scripts/gitleaks.mjs']
```

and change the lead to "If a file stops existing, a test fails and the site is not deployed."

### WR-05: Destination "When" cells leave out request triggers; the analytics row does not name the operator

**Classification:** WARNING
**File:** `apps/web/src/lib/content/trust/claims.ts:72-78, 82-87, 109-117`
**Issue:** D-07 requires the "when" column to say after which user action data is sent.
- AI providers: "You press a draft button after adding a key". The app also has a key connection test (`apps/web/src/lib/ai/providers/test-connection.ts`, `TestConnectionResult.svelte`) that sends the key without any draft.
- RentCast: "You run a search or lookup with your own key". There is also a RentCast key test (`apps/web/src/lib/data/key-test.svelte.ts`), and due saved searches run when the app opens (`apps/web/src/lib/data/alerts.ts:43-60`, called from `DataShell.svelte`). That path takes a `confirm` callback; I did not trace when it prompts.
- Analytics row: `who` is "This site's own usage counter" and statement 1 calls it "first-party analytics". `docs/RUNBOOK.md:25` gives `https://gateway.umami.is` as the example host, and the privacy page names Umami. If production uses Umami's hosted gateway, every other row names the company that receives the data and this one does not. The host string is shown, so nothing is hidden, but the label is weaker than the rest of the table.
- 22-04-SUMMARY states the cells were not audited field by field; this confirms the gap.

**Fix:** Extend the cells, for example "You press a draft button, or test a key, after adding a key for X" and "You run a search or lookup, test your key, or open the app when a saved search is due". For the analytics row use `who: 'Usage counter (Umami)'` or derive the label from the configured host. Add a test line that the provider `when` text mentions the key test.

### WR-06: Capture script's URL guard checks only the scheme, and the http(s) guard starts after launch

**Classification:** WARNING
**File:** `apps/extension/e2e/capture-install-shots.capture.ts:115-121, 127`
**Issue:** The header comment says the only URLs navigated are the two extensions pages, the URL is asserted before every screenshot, and any http(s) request fails the run.
- Line 127 asserts `page.url().startsWith('chrome://')` or `'edge://'` (it slices the URL at `//`). `edge://newtab/` or `chrome://settings/` satisfies it. In practice the locators exist only on the extensions page, so a wrong page would fail on the locator, but the stated guard is not the one implemented.
- `ctx.on('request')` and `ctx.route()` are attached after `launchPersistentContext` returns (lines 115-120). Requests made by the browser's start page before that are neither blocked nor recorded. Browser-level traffic (update checks, telemetry) is never visible to a context listener, so "any http(s) request fails the run" holds only for page requests after line 120.

**Fix:**

```ts
expect(page.url()).toBe(t.url); // both targets already end with '/'
```

Assert `ctx.pages()` has length 1 after `goto`, and reword the header to "any http(s) request a page makes after start-up fails the run". If start-up traffic matters, add `--no-first-run --disable-background-networking` to `args`.

### WR-07: Runbook budget section is stale and does not record the lazy-island cap; deploy checklist still says 14 URLs

**Classification:** WARNING
**File:** `docs/RUNBOOK.md:361-371`; `docs/DEPLOY-CHECKLIST.md:239` (pinned by `scripts/deploy-checklist.test.ts:155`)
**Issue:**
- `README.md:216-218` states the owner's decision correctly (60 KB covers the initial shell; the checker's lazy island is capped separately at 12 KB). No wording in README or RUNBOOK claims the 60 KB covers lazy code.
- RUNBOOK "JS budget" still says the oracle "gates the nine tool, audience and feedback routes". After this phase it gates twelve (checker, trust, extension added). The section never mentions the 12 KB island cap, the 72 KB total, or that the checker is the one gated route excluded from the browser cross-check, so "every gated route" in the cross-check bullet is now wrong for the checker.
- The sitemap has 17 URLs after this phase. `seo.smoke.ts` was updated, but the deploy checklist still tells the operator to "confirm it is read with 14 URLs", and a test pins that text. 22-07-SUMMARY lists this as an open item.

**Fix:** In RUNBOOK: "gates the twelve tool, audience, feedback, trust and extension routes at 60 KB gzip of initial JS. The Fair Housing checker's lazy island is not counted here; `fair-housing-checker.spec.ts` caps it at 12 KB gz (72 KB total), and that route is left out of the budget-transfer cross-check." Update the checklist and its test to 17, or word it as "as many URLs as `seo:assert` reports".

### WR-08: `.legal li + li` rule changes spacing on existing legal pages

**Classification:** WARNING
**File:** `apps/web/src/lib/components/legal/LegalPage.svelte:62-64`
**Issue:** UI-SPEC (Page 3 frame, assumption A6) says the new list styles apply to `.legal ol` so existing legal pages are unchanged. The added rule is `.legal :global(li + li) { margin-top: 8px }`, which also matches `ul` items. The legal pages already use `ul` (the component has a `ul` disc rule), so their bullet spacing changed. 22-06-SUMMARY does not list this as a deviation, and no visual check was run.
**Fix:**

```css
.legal :global(ol li + li) {
	margin-top: 8px;
}
```

If the `ul` spacing on `/extension/` is wanted, scope it there with a class.

### WR-09: "Try an example" probably leaves the caret at the end, not the start

**Classification:** WARNING
**File:** `apps/web/src/lib/components/tools/FairHousingChecker.svelte:80-87`
**Issue:** UI-SPEC says the example fill moves focus to the textarea with the caret at the start. `fillExample` sets `text`, then calls `setSelectionRange(0, 0)` in the same tick. Svelte writes the bound value to the DOM later, in its flush, and assigning `textarea.value` moves the caret to the end in Chromium. Found by reading; not run in a browser. No test checks the caret position.
**Fix:**

```ts
async function fillExample() {
	text = EXAMPLE_AD;
	findings = null;
	message = '';
	isError = false;
	await tick();
	textarea?.focus();
	textarea?.setSelectionRange(0, 0);
}
```

Add `expect(await box(page).evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(0)` to the example test.

### WR-10: Install page names an exact release that the test does not prove exists

**Classification:** WARNING
**File:** `apps/web/src/routes/(marketing)/extension/+page.svelte:44-47`; `apps/web/src/lib/build-info.test.ts:24-27`
**Issue:** The page tells the visitor to download `sponsored-listing-filter-{version}-chrome.zip` from "the newest ext-v{version} release", with the version taken from `apps/extension/package.json` on `main`. The test named "is a released version" only checks that `CHANGELOG.md` has a `## [version]` heading. The release workflow creates a draft (`.github/workflows/extension-release.yml:81`, `gh release create --draft`), so between a version bump landing on `main` (site deploys) and the owner publishing the draft, the page names files that are not on the Releases page. The checksum commands print the same file name. D-18 rules out an API call, so the gap has to be closed in wording or process.
**Fix:** Rename the test to what it checks ("the changelog has a heading for this version"). Add a RUNBOOK release step: publish the draft release before merging the version bump, or bump the version in the same change that the release tag points at. Optionally soften the copy: "download two files from the newest release (ext-v{version} when this page was built)".

## Info

### IN-01: Input cap is three unlinked literals; ReDoS test covers six shapes and one lexicon entry

**File:** `apps/web/src/lib/components/tools/FairHousingChecker.svelte:24, 58-65`; `apps/web/src/lib/content/tools/fair-housing-checker.ts:26`; `packages/core/src/fair-housing/limits.test.ts:6-22`
**Issue:** 5,000 appears as `MAX_CHARS`, in the helper copy, and in the test, with nothing tying them. `check()` relies on `maxlength` alone, which does not apply to script-set values. The timing test uses six inputs, only `LEXICON[0]`'s example prefix, no allow-phrase prefixes, and a 1,000 ms bound, which would pass a one-second main-thread freeze. `pattern.ts` rejects nested unbounded quantifiers, so catastrophic cases are unlikely; I did not time the real lexicon.
**Fix:** Export one `CHECKER_MAX_CHARS` from core, use it in all three places, slice in `check()` (`text.slice(0, MAX_CHARS)`), and loop the test over every lexicon and allow entry with a tighter bound.

### IN-02: FAQ link is attached by array index; JSON-LD answer differs from the visible one

**File:** `apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte:134`
**Issue:** `{#if i === 1}` appends the trust link to whichever answer is second. Reordering `checkerFaq` moves the link silently. The visible answer then reads "...network tab. What Tran never does" while the JSON-LD answer has no such text.
**Fix:** Add an optional `link` field to the FAQ item and render from it.

### IN-03: Edge steps are derived by string replace; parity test is partial

**File:** `apps/web/src/lib/content/extension/install.ts:89-90`; `scripts/extension-install-page.test.ts:78-88`
**Issue:** `s.text.replace('Chrome loads', 'Edge loads')` is a silent no-op if the Chrome sentence is reworded, leaving "Chrome loads" under the Edge heading. The parity test checks a handful of substrings, not the step text.
**Fix:** Assert `JSON.stringify(STEPS.edge)` does not contain "Chrome".

### IN-04: Hub heading and title still say "calculators"

**File:** `apps/web/src/lib/content/tools/hub.ts` (`TOOLS_HUB.h1`, `docTitle`)
**Issue:** The hub now lists a checker and the footer label is "All tools" (D-14), but the hub `h1` and title remain "Free real estate calculators". UI-SPEC assumption A2 recommended "Free real estate tools". 22-02-SUMMARY records this as left untouched.
**Fix:** Owner decision; change both strings and the `tools.spec` pin together if wanted.

### IN-05: Banned-word list on the install page misses inflections

**File:** `scripts/extension-install-page.test.ts:28`
**Issue:** `\b(block|blocks|blocker|ad-free|remove|removes|official)\b` does not match "blocked", "blocking", "removed", "removing" or "officially". It mirrors `extension-docs.test.ts`, so it is consistent, but both share the gap.
**Fix:** Use `block\w*|remov\w*|official\w*` in both files.

### IN-06: Source side-effect scan is narrow

**File:** `scripts/public-pages.test.ts:45-46, 106-112`
**Issue:** `SIDE_EFFECTS` scans only the island and the page script, not the content module or the core modules they import, and does not list `new Image`, `WebSocket`, `EventSource`, `indexedDB` or `document.cookie`. It is a backstop behind the e2e recorder, so this matters mainly if WR-01 is left as is.
**Fix:** Add the missing tokens, or rely on the strengthened recorder from WR-01.

---

_Reviewed: 2026-12-09T21:08:41Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
