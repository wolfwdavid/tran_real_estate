# Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install) - Research

**Researched:** 2026-12-09
**Domain:** SvelteKit 3 static marketing pages inside an unusually dense gate set (budget, CSP, SEO, banned terms, axe, route drift)
**Confidence:** HIGH on repo integration (all files read this session); MEDIUM on JS sizes (measured with a standalone bundler pass and a stale local build, not the real route)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** The check runs when the visitor presses a "Check copy" button, not as they type. Results are announced once to assistive technology.
- **D-02:** Findings are read-only: each listed phrase is marked in the text, with its reason and suggested alternative shown. No one-click "Use alternative" and no "Copy text" button on this page.
- **D-03:** The page has a "Try an example" button that fills the box with an invented ad containing a few listed phrases. The banned-terms gate gets a narrow exemption for that example, with a non-vacuity test.
- **D-04:** Keep the lexicon's two severity levels (block and warn) with neutral labels, color plus icon. Labels carry no legal verdict (for example "Listed as discriminatory wording" and "Listed as wording to review"; exact wording is the planner's).
- **D-05:** The "never" list contains only statements that an existing test or gate already proves (about 6 to 8). No new tests are written to support extra claims, and no policy promises a test cannot prove.
- **D-06:** Each statement shows a public "how this is checked" link to its test or script file in the GitHub repo. A drift test fails when a linked file no longer exists.
- **D-07:** The "what does leave your browser" table has one row per destination, with columns for what is sent, to whom, when (after which user action) and how to see it in the browser's network tab. A test ties the table to the CSP host list.
- **D-08:** Chrome and Edge get separate numbered step lists, each with screenshots.
- **D-09:** Screenshots come from a re-runnable repo script that captures the browser's extensions page only (Developer mode switch, Load unpacked, the loaded card). No Zillow page, logo or UI appears in any image. Images are compressed and have alt text.
- **D-10:** The page shows the extension version read from the extension package at build time, pinned by a test. The SHA-256 is not printed on the site; the visitor compares against `SHA256SUMS.txt` on the release.
- **D-11:** Copy about the extension covers behaviour and permissions only (dims sponsored cards on zillow.com pages the user opens; `storage` and zillow.com; no network requests) plus the not-affiliated-with-Zillow line. No statements about Zillow's business.
- **D-12:** Paths are `/tools/fair-housing-checker/`, `/trust/` and `/extension/`. The trust page's heading is "What Tran never does".
- **D-13:** Footer placement: the checker link joins the Tools column, the trust link joins the Legal column, and the on-site extension page replaces the footer's external GitHub Releases link (the extension page itself links to Releases).
- **D-14:** The checker gets a card on the `/tools/` hub, and the footer label "All calculators" becomes "All tools".
- **D-15:** Pages live in the `(marketing)` route group so they are indexable and in the sitemap; never `(public)`, which is noindex.
- **D-16:** The checker reuses `@tran/core/fair-housing` unchanged (no fork of the lexicon), states its scope and lexicon version, and reads "no listed phrases found" on zero findings, never "pass" or "compliant".
- **D-17:** The checker loads as a lazy island; the phase's first task is a JS-size measurement on a throwaway build before committing to that design.
- **D-18:** The install page links to the Releases list, not `releases/latest`, and makes no GitHub API call.
- **D-19:** The three new routes join the budget `HARD` list (research recommendation; owner did not object).

### Claude's Discretion
- Exact label and empty-state wording on the checker, within D-04 and D-16.
- Input length limit for the checker box.
- Trust page tone, ordering and its last-updated date.
- Which gates the trust statements cite, as long as each exists today.
- Whether `budget-transfer.spec.ts` counts the lazy checker chunk; document the choice honestly in the plan.
- Page titles, descriptions and share cards for the three pages.

### Deferred Ideas (OUT OF SCOPE)
None. Out of scope per the phase boundary: AI on the checker, storing pasted text, new npm dependencies, new CSP hosts, carried v1.2 debt, any other v1.3 feature.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PUB-01 | Paste ad copy, see flagged phrases with reasons and alternatives, zero network | `checkFairHousing` + `LEXICON` in core (pure, no I/O); `segmentText` move to core; zero-network e2e recorder pattern from `tools.spec.ts` |
| PUB-02 | Scope and lexicon version stated; never a pass state | **No version field exists today** (see Pitfall 1): add `LEXICON_VERSION` to core + a drift test; wording rules |
| PUB-03 | Trust page: statements, what-leaves table, verify steps, each bound to a test/gate | Existing gate inventory (table below); CSP `CONNECT` + `img-src` host list to tie the table to |
| PUB-04 | Extension install page | `docs/EXTENSION-INSTALL.md` parity, `apps/extension/package.json` version, release `ext-v0.1.0` exists, screenshots script |
| PUB-05 | Footer, sitemap, indexable, axe 2.2 AA, <60 KB JS, CSP unchanged | Registry table and gate collisions below |
</phase_requirements>

## Summary

Phase 22 is three static pages plus one small client island. Nothing here needs a new dependency, CSP host, or schema. The real work is not the pages; it is that the repo has about ten independent oracles that each enumerate pages or pattern-match paths, and a `tools/<slug>/` path is treated by several of them as a *calculator*. The most important findings:

1. **The checker already exists and is pure** (`packages/core/src/fair-housing`: `checkFairHousing(text, lexicon?, allow?) -> Finding[]`, 63 lexicon entries, two severities `block`/`warn`, 12 categories). It has **no version field**. PUB-02 needs one, so core gains an additive exported constant (`LEXICON_VERSION`) plus a drift test. This does not fork the lexicon (D-16 holds).
2. **`tools/fair-housing-checker/` is auto-captured by three oracles written for calculators:** `HARD` budget regex `^tools/[^/]+/index.html$` (good: gated for free), `assert-seo.mjs` `TOOL_PAGE` (bad: requires `WebApplication` + `FAQPage` JSON-LD and a visible `<section id="questions" aria-labelledby="questions-heading">` whose `<h3>`s equal the JSON-LD question names), and the `/tools/` hub grid typed by `ToolSlug`. Do **not** add the route to `TOOL_ROUTES` (`tools.spec.ts` exercises calculator fields and `disclaimers.spec.ts` asserts exactly 4 calculators).
3. **JS size is a real risk but likely fits.** Tree-shaken core checker (matcher + 63-entry lexicon) is **5.6 KB gz** (measured: rolldown, minified, entry importing only `checkFairHousing` and `CATEGORY_LABELS`). Importing the core barrel `@tran/core/fair-housing` untreated is 7.4 KB gz because `suite.ts` test data is in the barrel. The local build (dated 2026-12-08, stale versus LAUNCH-AUDIT) gives prose-page baselines of 48.6 to 52.1 KB (legal pages) and 50.8 KB for `/tools/`. A static import would land roughly 56 to 60 KB, and `budget-transfer` also demands 2,048 B of headroom (<= 58 KB). A lazy island is the safe design; the spike should still be run first, as the CONTEXT note says.
4. **A trap in the lazy-island design:** `budget-transfer` compares the oracle with real Chromium transfer on every gated route and fails if they differ by more than 1,024 B. A chunk fetched from `onMount` shows up in the browser figure but never in the oracle. So the checker route must **not** be added to the `GATED` list in `apps/web/tests/e2e/helpers/js-transfer.ts` (trust and extension routes can be). The oracle's `HARD` regex still gates its initial JS. Document this honestly (it is the discretion item in CONTEXT).
5. **Banned-terms has no allowlist by design** (`banned-terms-rules.mjs`: "There is deliberately no allowlist"). D-03 requires a narrow exemption anyway. The cheapest correct design is to avoid needing one: put the example ad string in `packages/core` (not in `SCOPE`) and import it into the island; only if the planner keeps the string under `apps/web/src/routes` or `lib/components` is a new exemption mechanism with a non-vacuity test required. Whichever route is taken, the example must be built from phrases that are in the lexicon `examples`, and a test must prove each flagged.

**Primary recommendation:** Task order: (1) size spike; (2) core changes (`LEXICON_VERSION`, `segmentText` move, example text); (3) registries and oracle accommodations in one commit (routes.ts, footer, CSP EXPECTED_PAGES, budget HARD, launch-audit, README, assert-seo TOOL_PAGE decision); (4) extension page with parity test; (5) checker island; (6) trust page last, re-read against shipped code.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Phrase matching and findings | Browser / Client (lazy island) | Shared package (`@tran/core`) | Pure function, must make zero requests; core owns the lexicon |
| Marking text with findings (`segmentText`) | Shared package (`@tran/core/fair-housing`) | Browser | Moves out of `lib/ai/ui` so marketing may import it (ESLint bans `lib/ai` from marketing) |
| Lexicon version and scope statement | Shared package (constant) | Static page copy | One source of truth, drift-tested |
| Trust, install pages | CDN / Static (prerendered HTML) | — | Pure prose; no JS needed beyond shell |
| Extension version on install page | Build time (Vite `define`) | — | Read from `apps/extension/package.json`; no runtime fetch (D-18) |
| Screenshots | Repo script (dev-time) producing committed static assets | CDN / Static | Re-runnable, no Zillow content |
| Sitemap, indexing | Build (glob over `(marketing)/**/+page.svelte`) | — | Automatic once the route is in `(marketing)` |

## Standard Stack

No new packages. Everything below is already installed. [VERIFIED: repo read of package.json files, pnpm workspace]

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@tran/core` (workspace) | n/a | `checkFairHousing`, `LEXICON`, `CATEGORY_LABELS`, `Finding` types | The existing deterministic checker; D-16 mandates reuse |
| SvelteKit / Svelte | 3.4.1 / 5.58.0 | Pages, `resolve()` links, prerender | Project stack [CITED: CLAUDE.md] |
| `@lucide/svelte` | 1.82.0 | Severity icons (per-icon imports, as `FairHousingText.svelte` does) | Already used; tree-shakes |
| Playwright + `@axe-core/playwright` | 1.65.1 / 4.14.1 | e2e zero-network and axe WCAG 2.2 AA | Existing gate |
| Vitest | 5.1.2 | Drift and parity tests | Existing gate |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| New `bits-ui` popover per finding (as `FindingPopover`) | Plain `<mark>` + a findings list under the text | Popover lives in `lib/ai/ui` (banned import) and adds chunks; D-02 needs read-only display only. Use the list. |
| Add `ics`-style or screenshot libraries | Playwright (already a devDependency) for the screenshot script | No new dependency |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed by this phase. Packages removed due to slopcheck: none. Packages flagged suspicious: none. (slopcheck not run: nothing to check.)

## Architecture Patterns

### System Architecture Diagram

```
Visitor browser
  |
  |-- GET /tools/fair-housing-checker/ (prerendered HTML, shell JS only)
  |        |
  |        +-- onMount: dynamic import('./CheckerIsland.svelte')  [same-origin chunk, once, at load]
  |                |
  |                +-- imports @tran/core/fair-housing (checkFairHousing, LEXICON_VERSION, segmentText)
  |
  |-- user types/pastes in <textarea>  (no handler fires a request)
  |-- "Check copy" click --> checkFairHousing(text) --> Finding[] (pure, in memory)
  |        |--> segmentText --> <mark> spans (text nodes only) + findings list (reason, alternative)
  |        |--> single polite live-region message: "N listed phrases found" | "No listed phrases found"
  |-- "Try an example" --> fills textarea with example string from core (not scanned by banned-terms)
  |
  |-- GET /trust/      (static prose + table tied to CSP lists + claims-to-evidence list)
  |-- GET /extension/  (static prose + version from build-time define + 2 step lists + screenshots)
        |
        +-- outbound links only: github.com/wolfwdavid/tran_real_estate/{releases, blob/main/<test path>}
            (github.com is already in EXTERNAL_HOSTS; links are not connect-src)
```

### Recommended Project Structure
```
packages/core/src/fair-housing/
  version.ts            # LEXICON_VERSION (+ re-export in index.ts)           [new]
  segment.ts            # segmentText + Segment type (moved from lib/ai/ui)   [new]
  example.ts            # EXAMPLE_AD invented text (outside banned-terms SCOPE) [new]
apps/web/src/
  routes/(marketing)/tools/fair-housing-checker/+page.svelte
  routes/(marketing)/trust/+page.svelte
  routes/(marketing)/extension/+page.svelte
  lib/components/tools/FairHousingChecker.svelte      # the lazy island (marketing-safe folder)
  lib/content/trust/claims.ts                          # claims + evidence paths + destinations table
  lib/content/extension/install.ts                     # step lists, permissions copy
apps/web/static/extension-install/                      # compressed screenshots (committed)
scripts/capture-extension-install-shots.mjs             # re-runnable, browser extensions page only
```
`lib/components/tools/**` is already in `MARKETING_SAFE` (ESLint), so the island may live there without a lint change. Marketing routes cannot import `lib/ai/**`, storage, data or portal features.

### Pattern 1: Lazy island by dynamic import from `onMount`
**What:** page renders static shell (heading, scope text, version, disabled-until-ready button); `onMount` imports the island.
**When:** only if the spike shows the static design exceeds ~57 KB gz (2 KB headroom rule).
**Example:** follow `apps/web/src/lib/features/shared/listings/map/ListingMap.svelte` / `MapTab.svelte` (the existing lazy map). Static imports never match the oracle's `from|import "…js"` regex when written as `import(` so the chunk is uncounted (by design; see `assert-budget.mjs` header).

### Pattern 2: Version-from-package via Vite `define`
Existing pattern: `vite.config.ts` `define` block (`__BUILD_YEAR__`, `__SITE_URL__`, …) plus a typed `apps/web/src/app.d.ts` declaration and a single wrapper module (`lib/build-info.ts`: ".svelte files fail ESLint no-undef on a bare define"). Add `__EXTENSION_VERSION__` read with `readFileSync` of `../extension/package.json` in `vite.config.ts`, a wrapper in `build-info.ts`, and a test that equals `apps/extension/package.json` `.version` and matches the CHANGELOG top entry. Currently `0.1.0`; release `ext-v0.1.0` is published (verified via `gh release list`). [VERIFIED: gh CLI, repo read]

### Anti-Patterns to Avoid
- **Adding the checker to `TOOL_ROUTES`:** breaks `disclaimers.spec` (`expect(calculators).toHaveLength(4)`) and makes `tools.spec` try calculator interactions. Add a separate constant and spread it into `MARKETING_ROUTES`.
- **Rendering findings with `{@html}`:** use text segments only (as `FairHousingText.svelte` does).
- **A "pass"/"compliant"/"clear"/"safe" word anywhere on the checker page,** including `aria-label`s and the live region. Add a test scanning the built page for these words.
- **Printing the SHA-256 on the site** (D-10): it would be stale the moment a release is cut.
- **`releases/latest`** (D-18): `ext-v*` tags are not the only possible release.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Phrase detection | A second matcher or a copy of the lexicon | `checkFairHousing` from `@tran/core/fair-housing` | D-16; the lexicon has per-entry example uniqueness tests (`engine.test.ts`, `mutation.test.ts`) |
| Marking segments | New splitter | Move the existing `segmentText` to core and re-export from `panel-controller.ts` | Single implementation; `panel-controller.test.ts` already tests it (move/duplicate its tests to core) |
| Sitemap entries | Manual sitemap edit | The `import.meta.glob('/src/routes/(marketing)/**/+page.svelte')` in `routes/sitemap.xml/+server.ts` | Automatic for `(marketing)` pages |
| Share cards | New og endpoints | `ogImage="default"` in `SeoHead` | `SeoHead`'s `ogImage` type is `'default' | 'tools' | ToolSlug`; reusing `default` avoids three new PNG endpoints and the `seo.spec` `OG_CARDS` list |
| Zero-network proof | New recorder | `recordOffending` pattern in `tools.spec.ts` (non-vacuity control included) | Existing |
| Drift of links to repo files | Prose promises | Vitest test that `existsSync` every evidence path in the claims list | D-06 |

## Existing Fair Housing checker: API, size, version (requested)

| Item | Finding |
|------|---------|
| Location | `packages/core/src/fair-housing/` (`index.ts` barrel: types, pattern, allow, lexicon, check, apply, suite). Import path `@tran/core/fair-housing` resolves via the `"./*": "./src/*/index.ts"` export. [VERIFIED: package.json, file read] |
| API | `checkFairHousing(text: string, lexicon = LEXICON, allow = ALLOW_PHRASES): Finding[]`. Runs on the original text; offsets exact; returns merged groups (`Finding` = one `<mark>`, `members[]` carry `explanation`, `alternative`, `categoryLabel`, `scope`, `severity`, `source`). `''` alternative means "Remove phrase". `CATEGORY_LABELS`, `STATE_SCOPE_NOTE` also exported. |
| Lexicon | `LEXICON: readonly LexiconEntry[]`, 63 entries (count of `id:` lines in `lexicon.ts`), source `lexicon.ts` 23 KB raw. Header comment: legal review advised before public GTM push. |
| Size | **5.6 KB gz** tree-shaken (matcher + lexicon + labels; rolldown minified, measured). **7.4 KB gz** if the whole barrel is bundled (pulls `suite.ts` BAD_PHRASES test data). Import named symbols only so `suite.ts` is dropped. Add UI code (~2 to 3 KB, estimate) for a roughly 8 to 9 KB island, matching the milestone estimate. |
| Version field | **None.** Grep of `packages`, `apps/web/src`, `scripts`, `docs` finds no `LEXICON_VERSION`/`lexiconVersion` (only research docs mention it as a to-do). |
| Where it is used today | Portals via `apps/web/src/lib/ai/` (panel controller, `FairHousingText.svelte`, `FindingPopover`, `FindingsSummary`). |
| `segmentText` | Currently in `apps/web/src/lib/ai/ui/panel-controller.ts` lines 173 to 191 (not importable from marketing). |

**Recommended `LEXICON_VERSION`:** a hand-set string such as `2026-12-09.1` (or `1.0.0`) in `version.ts`, plus a Vitest drift test that hashes `JSON.stringify(LEXICON)` (and `ALLOW_PHRASES`) against a pinned digest stored next to the version, so editing the lexicon without bumping the version fails. Mutation-prove it (change one pattern, expect failure). Page shows version, entry count (`LEXICON.length`), and the date. [ASSUMED: exact version string format; owner/planner choice]

## Runtime State Inventory

Not a rename/refactor/migration phase. Omitted.

## Registries and gates a new public page must pass (verified by reading each file)

| # | Registry / gate | File | What to change for the three routes | Gotcha |
|---|-----------------|------|--------------------------------------|--------|
| 1 | Routes drift | `apps/web/tests/e2e/routes.ts` | Add `tools/fair-housing-checker/`, `trust/`, `extension/` to `MARKETING_ROUTES` (not `TOOL_ROUTES`; use a new `PUBLIC_PAGE_ROUTES`/similar spread in). `ROUTES`, `CHROME_ROUTES` derive. | `routes-drift.spec` fails on any built `index.html` not listed. `third-party.spec.ts` timeouts scale with `ROUTES.length` (comments say "44"; update comments). |
| 2 | CSP oracle | `scripts/assert-csp.mjs` `EXPECTED_PAGES` | Add the three `…/index.html` | `csp.smoke.ts` loops `ROUTES`. CSP host lists (`CONNECT`, `EXACT`) untouched. |
| 3 | Budget | `scripts/assert-budget.mjs` `HARD` | Checker is **already matched** by `^tools/[^/]+/index.html$`. Add `^trust/index.html$` and `^extension/index.html$` (D-19). | Also `scripts/launch-audit.mjs` `PERF_ROUTES` and the pinned shapes in `scripts/launch-audit.test.ts` (it asserts the performance rows list); `docs/LAUNCH-AUDIT.md` regenerated by `pnpm audit:*` flow. |
| 4 | Budget vs browser | `apps/web/tests/e2e/helpers/js-transfer.ts` `GATED` | Add `trust/`, `extension/`. **Do not add the checker** if it ships a lazy chunk. | See Pitfall 3. |
| 5 | Footer | `apps/web/src/lib/components/layout/SiteFooter.svelte` | `tools` array: add checker link (id `/(marketing)/tools/fair-housing-checker`), rename "All calculators" to "All tools". `legal`: add `/(marketing)/trust`. Replace the Releases `<a>` (lines ~101 to 108) with an internal `resolve('extension/')` entry in `learn` (id `/(marketing)/extension`), keep the visible label. | Tests pinning old behaviour: `layout.spec.ts` ("footer links the extension Releases page", asserts href = github Releases) and `scripts/privacy-contact.test.ts` ("footer has a literal Releases anchor, rel=external"). Both must be rewritten; the **privacy page keeps its own Releases link**. `tools.spec.ts` and `content/tools/shared.ts` also contain "All calculators" (grep hit) , check whether those are the hub breadcrumb/other copy before changing. |
| 6 | Sitemap | `routes/sitemap.xml/+server.ts` glob | Nothing | Automatic for `(marketing)`. `assert-seo` cross-checks sitemap against built pages. |
| 7 | SEO oracle | `scripts/assert-seo.mjs` | Unique title and description per page; canonical; og:image must exist. **`TOOL_PAGE` regex captures the checker** | See Pitfall 2. |
| 8 | Banned terms | `scripts/lib/banned-terms-rules.mjs` | `SCOPE` includes `apps/web/src/routes`, `lib/components`, `lib/content`, `lib/seo`. Banned: appraisal, guarantee(d), risk-free, testimonial, "trusted by", "thousands of", star glyphs, etc. No allowlist. | The checker/trust copy will want to say "guarantee" when explaining the advertising category and "trusted"; avoid or phrase around. See Pitfall 4. |
| 9 | axe | `a11y.spec.ts` loops `ROUTES`, tags `wcag2a,wcag2aa,wcag21a,wcag21aa,wcag22aa` | Nothing to register; add a checker-state axe test (after a check with findings, with the popover-free list) | `launch-audit.test.ts` pins axe spec naming. |
| 10 | e2e head tags | `seo.spec.ts` loops `MARKETING_ROUTES + LEGAL_ROUTES` | None; requires exactly one `h1`, no `robots` meta | Share card `default`. |
| 11 | Disclaimers | `disclaimers.spec.ts` `CHROME_ROUTES` footer and brokerage text | Automatic; pages use the marketing layout so the footer is present | Calculator-specific check uses `TOOL_ROUTES` (keep checker out). |
| 12 | README | `README.md` "Routes" table + sentence "Adding a page means updating two lists" | Add three rows | `readme.test.ts` exists; check what it pins. |
| 13 | Live smoke | `routes.ts` `LIVE_THIRD_PARTY_SAMPLE` and `docs/RUNBOOK.md` volume table | The sample is one route per group (9). New pages are in the existing marketing group, so **leave the sample unchanged**; the live ceiling (1,600) arithmetic does not move. The RUNBOOK "44 loads and 3,337 requests locally" row becomes 47 loads locally: update the note text only if re-measured; `runbook.test.ts` checks integers, sum and ceiling, not the 44. | Don't change sample unless wanted. |
| 14 | ESLint | `eslint.config.js` marketing block | Nothing if only `lib/components/tools`, `lib/content`, core are imported | `fetch` ban: the island must not call `fetch`. |
| 15 | Hub | `routes/(marketing)/tools/+page.svelte`, `lib/content/tools/{meta,hub}.ts`, `ToolCard.svelte` | Add a checker card. `ToolSlug`/`TOOL_SLUGS` are pinned by `content/tools.test.ts` (`toEqual` the four calculators) and typed through `ToolCard` icon union and `ogImage`. Add the card as a separate content entry, not a new `ToolSlug`. | CTA text in `ToolCard` is hard-coded "Open the calculator"; add a prop or a separate card text. |

## Common Pitfalls

### Pitfall 1: "States the lexicon version" has nothing to read
**What goes wrong:** the page claims a version that is hard-coded copy and drifts from the lexicon.
**How to avoid:** `LEXICON_VERSION` constant in core + drift test (hash pin, mutation-proven). Render version and `LEXICON.length` from the constant, never from prose.
**Warning signs:** the string appears only in a `.svelte` file.

### Pitfall 2: SEO oracle treats the checker as a calculator
**What goes wrong:** `assert-seo.mjs` `TOOL_PAGE = /^tools\/[^/]+\/index\.html$/` forces `WebApplication` and `FAQPage` JSON-LD and a visible FAQ section with matching `<h3>`s; the build fails at the seo gate.
**How to avoid (pick one, record in the plan):** (a) satisfy it: a `WebApplication` block (no ratings or reviews) plus 3 visible FAQ headings in `<section id="questions" aria-labelledby="questions-heading">` that equal the JSON-LD question names (the FAQ is also a good home for PUB-02 scope statements); or (b) narrow the regex to calculator slugs and add a test. Recommendation: (a). It keeps the oracle strict, and the answers are copy the page needs anyway. `assert-seo.test.ts` has fixtures; add a case for the checker slug.

### Pitfall 3: Lazy chunk versus `budget-transfer`
**What goes wrong:** the oracle excludes dynamic imports, but `js-transfer.ts` records every `.js` response to `networkidle`; a chunk fetched in `onMount` makes browser bytes exceed oracle bytes by about 8 KB (tolerance 1,024 B), failing `oracle matches the browser`.
**How to avoid:** keep the checker route out of `GATED`; assert separately (a dedicated e2e) that the lazy chunk gz is under a stated cap (for example 12 KB) and that total transfer to idle is under 60 KB + chunk. Record that the 60 KB gate measures the initial shell only, honestly, in the plan and in `docs/LAUNCH-AUDIT.md`.
**Also:** because the chunk loads at page load (not on click), the "Check copy" path makes no request, which is what the success criterion asks. Do not lazy-load on button press.

### Pitfall 4: Banned terms vs the example ad and the explanations
**What goes wrong:** the example ad or trust copy contains a banned word ("guarantee", "risk-free", "trusted by", "testimonial", "thousands of").
**How to avoid:** build the example only from lexicon `examples` entries whose text avoids those words (check `suite.ts` BAD_PHRASES and `lexicon.ts` `examples`); keep the string in core (`example.ts`), outside `SCOPE`, which needs no exemption. If the owner insists on an in-route example (D-03 as written), the planner must add an explicit, path-scoped exemption mechanism to `banned-terms-rules.mjs` (currently none exists) plus a non-vacuity test that the exemption passes the example file but still flags the same phrase in any other file. [ASSUMED: that the example phrases avoid banned words; verify when picking them]

### Pitfall 5: Moving `segmentText` breaks portal imports
`FairHousingText.svelte` imports it from `./panel-controller`; `panel-controller.test.ts` tests it. Move the function and `Segment` type to core, re-export from `panel-controller.ts` (`export { segmentText, type Segment } from '@tran/core/fair-housing'`) so no portal file changes, and run the AI-layer tests.

### Pitfall 6: Footer link churn adds shared JS and breaks pinned tests
`SiteFooter` is in the manual `shell` chunk group in `vite.config.ts` (`minShareCount: 2`); extra links are tiny but are on every route including calculators at the budget edge (LAUNCH-AUDIT shows 59.7 to 59.9 KB in the audited build; local stale build shows 56.7 to 57.2 KB). Measure all nine gated routes before and after the footer commit. `launch-audit` and `layout.spec` and `privacy-contact.test` pin old footer behaviour (registry row 5).

### Pitfall 7: Trust page over-claims
D-05: only statements already proven. Candidate claims and the artifact that proves each (all verified to exist in the repo this session):

| Claim (draft) | Evidence path |
|---------------|---------------|
| Unit tests run with the network disabled / pure core never fetches | `tooling/vitest/no-network.ts`, `scripts/no-network.test.ts` |
| `fetch` is allowed only in adapter folders | `eslint.config.js` (`noFetch` selectors) and `scripts/eslint-rules.test.ts` |
| Pages can only connect to the listed provider hosts | `scripts/assert-csp.mjs` (`CONNECT`), `scripts/provider-hosts.test.ts` |
| The browser extension makes no network requests and asks only for `storage` + zillow.com | `scripts/assert-extension.mjs`, `scripts/assert-extension.test.ts`, `apps/extension/wxt.config.ts` (`POPUP_CSP`, `connect-src 'none'`) |
| No third-party scripts on any page | `apps/web/tests/e2e/third-party.spec.ts`, `scripts/assert-seo.mjs` (third-party script check) |
| Keys are never committed (secret scanning) | `scripts/gitleaks.mjs`, `scripts/gitleaks-canary.mjs` |
| No real RentCast data is committed | `scripts/guard-real-data.mjs`, `scripts/real-data-rules.test.ts`, `scripts/fixtures-guard.test.ts` |
| Copy never claims brokerage, appraisal or guarantees | `scripts/banned-terms.mjs`, `scripts/banned-terms.test.ts` |
| Fair Housing checker makes no requests | the new e2e from this phase |

**Do not claim** "no analytics" or "no tracking": the privacy page says "we don't count visits" but `lib/analytics` and `analytics.configured.spec.ts` show a first-party beacon exists when configured, and `CLAUDE.md` records "first-party fetch beacon only". Reconcile wording with `legal/privacy/+page.svelte` (line 95 to 97) before writing any analytics statement; list the beacon honestly in the destinations table if the production build configures it (planner must check `PUBLIC_ANALYTICS_*` env on the live build; unknown from the repo alone). [ASSUMED: live build analytics state]

Destinations table rows (from CSP, D-07): `api.rentcast.io`, `api.anthropic.com`, `api.openai.com`, `generativelanguage.googleapis.com`, `openrouter.ai`, `api.web3forms.com` (the six `connect-src` hosts, `scripts/assert-csp.mjs` `CONNECT`), plus `tile.openstreetmap.org` (`img-src`, live map only), plus the first-party analytics host when configured. A Vitest test imports `CONNECT` and `EXACT['img-src']` and asserts each host appears in the table content and each table host is in the lists (both directions, with a non-vacuity case). `README` says provider hosts are contacted only when the user brings a key.

### Pitfall 8: Install page parity and extension-docs rules
`scripts/extension-docs.test.ts` guards `docs/EXTENSION-INSTALL.md` and the Edge listing. The on-site page must agree with the guide (D-parity): same permissions (`storage`, `*://*.zillow.com/*`), same checksum commands (`Get-FileHash -Algorithm SHA256`, `shasum -a 256`, `sha256sum -c SHA256SUMS.txt`), same file naming `sponsored-listing-filter-<version>-chrome.zip` and `SHA256SUMS.txt`, and the exact non-affiliation sentence `Not affiliated with or endorsed by Zillow Group.` Reuse the test's banned-word approach on the new page content (`block|remove|official|Zillow's`). The guide mentions Brave; D-08 scopes the site page to Chrome and Edge, so write a parity test over the shared facts, not a full-text equality. Edge step list: `edge://extensions`, Developer mode toggle on the left side (per guide). The release workflow is gated by `EXTENSION_RELEASES_ENABLED`; a release exists (`ext-v0.1.0`, published 2026-11-19) so the link is not dead today. [VERIFIED: gh release list; .github/workflows/extension-release.yml]

### Pitfall 9: Screenshot script
Capture only `chrome://extensions` / `edge://extensions` pages. Chromium blocks automation of these `chrome://` pages in some modes and Edge needs a channel; if headless capture is unreliable, document a manual fallback and commit the images plus the script's checklist (a decision for the planner; the repo already has `apps/extension/e2e/capture-store-shots.capture.ts` and `playwright.capture.config.ts` as precedent). Compress (PNG quantization or WebP), keep each under a stated cap, assert alt text on every `<img>` in a test, and add a test that no image filename or alt text includes "zillow". Static asset path must work under `BASE_PATH` (use `resolve()`/`asset()`). [ASSUMED: headless capture of chrome://extensions works; verify in a spike]

### Pitfall 10: Indexing and `(public)`
`(public)` is noindex; only `(marketing)` pages enter the sitemap glob and `assert-seo` demands every indexable page be listed. Keep all three in `(marketing)`.

## Code Examples

### Version constant and drift test shape (core)
```ts
// packages/core/src/fair-housing/version.ts
export const LEXICON_VERSION = '2026-12-09.1'; // bump with any LEXICON or ALLOW_PHRASES change
```
```ts
// version.test.ts: pin a digest of the content so edits force a version bump
import { createHash } from 'node:crypto';
const digest = createHash('sha256').update(JSON.stringify([LEXICON, ALLOW_PHRASES])).digest('hex');
expect(`${LEXICON_VERSION}:${digest}`).toBe(PINNED); // PINNED updated together with the version
```

### Zero-network e2e (pattern from `tools.spec.ts`)
```ts
await open(page, 'tools/fair-housing-checker/');
await page.waitForLoadState('networkidle');   // lazy chunk already loaded here
const seen = await recordOffending(page);     // records every request after this point
await page.getByRole('textbox', { name: /ad copy/i }).fill(EXAMPLE);
await page.getByRole('button', { name: 'Check copy' }).click();
await expect(page.getByRole('status')).toContainText('listed phrases found');
expect(seen).toEqual([]);
```
Keep the non-vacuity control (a same-origin `fetch` is caught) as `tools.spec.ts` does.

### Island skeleton
Render text via `segmentText(text, findings)`; for `text` segments output `{seg.value}`, for `finding` segments `<mark>` with icon (`OctagonAlert`/`TriangleAlert` from per-icon imports), solid versus dashed underline, and a visually hidden prefix. The findings list under it shows phrase, category label, neutral severity label, explanation, alternative (`''` shown as "Remove the phrase"), and the `STATE_SCOPE_NOTE` when `scope === 'state'`. Reuse the class strings from `FairHousingText.svelte` (visual parity), copied rather than imported.

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Checker inside the AI layer only | Checker as a marketing-safe island over core | `segmentText` moves to core; no `lib/ai` imports |
| Footer links straight to GitHub Releases | On-site install page that links to Releases | Footer test and privacy-contact test rewritten |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `LEXICON_VERSION` format (`2026-12-09.1`) and a hash-pinned drift test | Existing checker | Low; planner/owner may prefer semver |
| A2 | Example ad phrases avoid banned words (not yet picked) | Pitfall 4 | Medium; if wrong, an exemption mechanism must be built |
| A3 | Headless capture of `chrome://extensions` / `edge://extensions` is feasible | Pitfall 9 | Medium; fallback is manual capture with a checklist |
| A4 | Live build analytics configuration (affects trust table row and any analytics claim) | Pitfall 7 | Medium; wrong claim on a trust page is the milestone's top honesty risk |
| A5 | Static (non-lazy) checker would land at about 56 to 60 KB | Summary | Low; the spike resolves it. Based on a stale local build (2026-12-08) and an isolated bundle measurement |
| A6 | Island UI code is about 2 to 3 KB gz | Existing checker | Low; spike measures |

## Open Questions (RESOLVED)

1. (RESOLVED, plan 22-02 and 22-03) **Does the owner want the SEO oracle satisfied (FAQ + `WebApplication`) or narrowed for the checker?** Recommendation: satisfy it (Pitfall 2). Resolved: the oracle is satisfied, not narrowed (22-02 page, 22-03 seo case).
2. **Example ad location (core vs route).** D-03 says "narrow exemption"; placing the string in core removes the need. Confirm the planner may choose that and still call D-03 met, or implement an exemption mechanism. (RESOLVED, plan 22-01: example ad lives in `packages/core`, no allowlist, with a non-vacuity test in `banned-terms.test.ts`. The banned-terms rules do not ban Fair Housing phrases, so no exemption is needed. Owner confirmation of this reading of D-03 is requested at plan handoff.)
3. **Analytics statement on the trust page.** Needs the live build's analytics state and the privacy page wording (A4). (RESOLVED, plan 22-04: the executor reads the privacy page and the analytics config and states what they say, with a source-scan test.)
4. **Chrome/Edge screenshot capture feasibility** (A3). (RESOLVED, plan 22-05: capture script plus a blocking human-action task to confirm or supply the six screenshots; fallback is manual capture.)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | scripts, build | yes | 24.18.0 | none needed |
| pnpm | all tasks | yes (repo-pinned 12.x) | per `packageManager` | none |
| Playwright Chromium | e2e, screenshot script | per repo devDependency (not probed) | 1.65.1 | none |
| Microsoft Edge (channel) | Edge screenshots | not probed | unknown | Chromium with `edge://` manual capture; document |
| `gh` CLI | verifying release exists | yes | n/a | none |
| Local build `apps/web/build` | spike baseline | present, dated 2026-12-08 (stale) | n/a | rebuild with `pnpm build:root` |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (unit; root `scripts/*.test.ts`, `apps/web/src/**/*.test.ts`, `packages/core`), Playwright 1.65.1 + `@axe-core/playwright` 4.14.1 (e2e) |
| Config files | `vitest.config.ts` (root), `scripts/vitest.config.ts`, `apps/web/vite.config.ts` (`test` block), `apps/web/playwright*.config.ts` |
| Quick run command | `pnpm exec vitest run packages/core/src/fair-housing scripts/<file>.test.ts` (confirm exact per-project invocation against root `package.json` scripts in Wave 0; I did not run it) |
| Full suite command | `pnpm test:unit` then `pnpm build:root && pnpm budget:assert && pnpm csp:assert && pnpm seo:assert` and the Playwright root project (script names to be confirmed against `package.json`; not run in this research) |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PUB-01 | Check returns marked phrases, reason, alternative for the example; read-only (no apply/copy buttons) | e2e | `playwright test fair-housing-checker.spec.ts` | Wave 0 |
| PUB-01 | Zero requests during check (with non-vacuity control) | e2e | same spec | Wave 0 |
| PUB-01 | `segmentText` in core behaves as before | unit | `vitest run packages/core/src/fair-housing/segment.test.ts` | Wave 0 (move from `panel-controller.test.ts`) |
| PUB-02 | Version and entry count rendered from constants; zero findings reads "no listed phrases found"; page text has none of pass/compliant/clear/safe | e2e + built-HTML scan | spec above + `scripts/public-pages.test.ts` | Wave 0 |
| PUB-02 | Lexicon content change without version bump fails | unit (mutation-proven) | `vitest run packages/core/src/fair-housing/version.test.ts` | Wave 0 |
| PUB-03 | Every evidence path in claims exists; every claim has one | unit | `vitest run scripts/trust-claims.test.ts` | Wave 0 |
| PUB-03 | Destinations table equals `CONNECT` + img-src hosts (both directions, non-vacuous) | unit | same | Wave 0 |
| PUB-04 | Install page facts match `docs/EXTENSION-INSTALL.md`; version equals `apps/extension/package.json`; Releases list link (not `latest`); non-affiliation sentence; Chrome and Edge lists; img alt text; no "zillow" in image names/alts | unit (source scan) | `vitest run scripts/extension-install-page.test.ts` | Wave 0 |
| PUB-05 | Footer has the three links and "All tools"; Releases anchor gone from footer, still on privacy page | unit + e2e | rewrite `privacy-contact.test.ts`, `layout.spec.ts` | exists, needs edit |
| PUB-05 | Sitemap lists, indexable, unique head tags | build oracle + e2e | `pnpm seo:assert`, `seo.spec.ts` | exists, auto-covers via `routes.ts` |
| PUB-05 | axe WCAG 2.2 AA on three routes and on checker-with-findings state | e2e | `a11y.spec.ts` (auto) + new state test | partial |
| PUB-05 | JS under 60 KB gz per route; CSP host list unchanged | build oracles | `pnpm budget:assert`, `pnpm csp:assert`, `provider-hosts.test.ts` | exists, needs `HARD`/`EXPECTED_PAGES` edits |
| PUB-05 | Routes drift | e2e | `routes-drift.spec.ts` | exists, edit `routes.ts` |

### Sampling Rate
- **Per task commit:** the touched unit test file(s) plus `eslint` on touched files.
- **Per wave merge:** `pnpm test:unit` plus a root build with `budget:assert`, `csp:assert`, `seo:assert`, `banned-terms`.
- **Phase gate:** full unit and Playwright root project green, all nine existing gated routes re-measured (footer change), before `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] Spike script/notes: throwaway build measuring the checker route static versus lazy, and the nine existing gated routes before the footer edit (baseline).
- [ ] `packages/core/src/fair-housing/{version,segment,example}.ts` and their tests.
- [ ] `apps/web/tests/e2e/fair-housing-checker.spec.ts` (zero-network, findings, announce-once, axe state).
- [ ] `scripts/trust-claims.test.ts`, `scripts/extension-install-page.test.ts`, public-pages copy gate test (forbidden words, `releases/latest` absent).
- [ ] If a banned-terms exemption is built: `banned-terms.test.ts` non-vacuity case.
- [ ] `assert-seo.test.ts` case for the checker slug (Pitfall 2).

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | none; no accounts |
| V3 Session Management | no | none |
| V4 Access Control | no | none |
| V5 Input Validation | yes | `<textarea maxlength>` (discretionary limit, e.g. 20,000 chars) to bound regex work; render only as text nodes (no `{@html}`); lexicon patterns are pre-vetted by `assertSafePattern` in `pattern.ts` (ReDoS guard) |
| V6 Cryptography | no | none (checksum steps are visitor-side) |
| V14 Config | yes | CSP unchanged; no new `connect-src`; `rel="external"` on outbound links, no `target` |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via pasted text | Tampering | Text segments only; never raw HTML; Svelte escapes |
| ReDoS on large paste | DoS | Input length cap; patterns validated by `assertSafePattern`; run in a test with a long adversarial string |
| Pasted text leaving the browser | Information disclosure | No `fetch`/beacon on the page; no persistence (no localStorage, no URL state); e2e request recorder; do not put the text in the query string |
| Install-page tampering misleading users | Spoofing | Link to Releases list, tell visitors to verify `SHA256SUMS.txt`; no hash printed on site |
| Page analytics capturing pasted text | Information disclosure | If a page-view beacon exists it must not include the textarea; confirm in the analytics spec |

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `22-CONTEXT.md`, `.planning/research/SUMMARY.md`, `CLAUDE.md`, `packages/core/package.json`, `packages/core/src/fair-housing/{index,types,check,lexicon}.ts`, `apps/web/src/lib/ai/ui/{FairHousingText.svelte,panel-controller.ts}`, `scripts/{assert-budget,assert-csp,assert-seo,banned-terms,launch-audit}.mjs`, `scripts/lib/banned-terms-rules.mjs`, `scripts/{extension-docs,privacy-contact,runbook,provider-hosts,no-network}.test.ts`, `apps/web/tests/e2e/{routes.ts,tools.spec.ts,disclaimers.spec.ts,seo.spec.ts,layout.spec.ts,budget-transfer.spec.ts,helpers/js-transfer.ts}`, `apps/web/src/lib/components/layout/SiteFooter.svelte`, `apps/web/src/routes/sitemap.xml/+server.ts`, `apps/web/src/lib/seo/{sitemap.ts,SeoHead.svelte}`, `apps/web/vite.config.ts`, `eslint.config.js`, `docs/{EXTENSION-INSTALL.md,RUNBOOK.md,LAUNCH-AUDIT.md}`, `apps/extension/{package.json,wxt.config.ts,CHANGELOG.md,src/lib/copy.ts}`, `.github/workflows/extension-release.yml`, `README.md`.
- Measurements: rolldown 1.3.4 minified bundle of core checker (5.6 KB gz tree-shaken; 7.4 KB gz full barrel); `node scripts/assert-budget.mjs apps/web/build` (build dated 2026-12-08).
- `gh release list --repo wolfwdavid/tran_real_estate`: `ext-v0.1.0` Latest, 2026-11-19.

### Secondary (MEDIUM)
- `.planning/research/{ARCHITECTURE,FEATURES,PITFALLS}.md` were not re-read in full; their conclusions are taken from `SUMMARY.md` only. The planner should read ARCHITECTURE H6/H7 and PITFALLS 9, 10, 11, 22, 23, 24, 29 as CONTEXT directs.

### Tertiary (LOW)
- None used.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new packages, all existing.
- Architecture and registries: HIGH, read directly. Not verified by running the suites.
- Sizes: MEDIUM, isolated bundle measurement plus a stale build; the real route needs the spike.
- Pitfalls: HIGH for oracle collisions (read source), MEDIUM for screenshot feasibility.

**Research date:** 2026-12-09
**Valid until:** about 30 days, or until any of the gate scripts above change.
