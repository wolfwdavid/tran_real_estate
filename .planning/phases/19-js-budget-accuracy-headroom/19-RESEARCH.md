# Phase 19: JS Budget Accuracy & Headroom - Research

**Researched:** 2026-11-29
**Domain:** Initial-JS size oracle (`scripts/assert-budget.mjs`) over a SvelteKit 3 / Vite 8 static build; Playwright transfer measurement; Dependabot grouped updates
**Confidence:** HIGH on root cause, corrected figures, PR status and the Svelte regression (all measured in this session); MEDIUM on the byte savings of the cut options (one measured, the rest estimated)

## User Constraints

No 19-CONTEXT.md exists (owner chose to plan from research and requirements only). Constraints come from the orchestrator brief, REQUIREMENTS.md and CLAUDE.md.

### Locked Decisions
- The 60 KB limit (`BUDGET_BYTES = 60 * 1024`) is NOT raised. This phase makes the gate stricter.
- BUDGET-01: oracle agrees with a measured browser transfer within a stated tolerance on every gated route; a planted undercount turns a test red.
- BUDGET-02: every gated route under 60 KB gzipped by the corrected count with at least 2 KB headroom (so at most 58 KB, 59,392 B).
- BUDGET-03: Dependabot PR #18 or its successor is green on both budget steps and merged.
- No AI-assistant mentions in code or commits; never write environment-assignment style strings in docs (secret-scan hook); synthetic fixtures only; plain `pnpm`.

### Claude's Discretion
- How to correct the oracle, which tolerance to state, how to build the planted-undercount test, which bytes to cut and how to unblock the weekly update.

### Deferred Ideas (OUT OF SCOPE)
- Phases 20 and 21 (smoke before deploy, actionlint in CI, extension work, docs). Raising the limit.

## Project Constraints (from CLAUDE.md)

- Static site on GitHub Pages, browser-only, no backend; SvelteKit 3 + adapter-static; pnpm workspace; TypeScript 6.x; Vitest 5 (the `scripts` project hosts oracle tests).
- Research Reconciliation Overrides: raw `fetch` LLM adapters, print-CSS PDF, prerender every route, keep marketing routes free of heavy libraries, first-party analytics beacon only, commits never mention AI assistants.
- GSD workflow: all edits happen through a GSD command; UI work follows the UI/UX skill. Lessons file rule: every change touching shared code must be re-measured on the build production ships (analytics on, the `configured` build).
- Prior phase rule: Phase 18 forbade editing `assert-budget.mjs`; Phase 19 is the phase that changes it.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| BUDGET-01 | Oracle counts the JS a route really loads under Kit 3, agrees with measured transfer within a stated tolerance, planted undercount turns a test red | Root cause section; prototype oracle reproduces the measured number to the byte on all 9 gated routes (root); Validation Architecture (cross-check spec + mutation tests) |
| BUDGET-02 | Every gated route under 60 KB with at least 2 KB headroom by the corrected count | Corrected figure table: only the four tool calculator pages exceed 58 KB; cut options ranked |
| BUDGET-03 | Weekly Dependabot minor/patch update is green on both budget steps and merged | PR #19 analysis: it fails at `pnpm lint` (never reaches the budget steps) AND would fail the budget because Svelte 5.58.1+ adds about 4 KB to every route |
</phase_requirements>

## Summary

**Root cause of the 59.78 vs 62.85 KB gap (measured).** The oracle sums `modulepreload` links, boot-script `import("...")` targets and `<script src>`. Kit 3's client `start()` also eagerly imports the root layout node AND the root error node (`nodes[0]` and `nodes[1]` in `entry/app.js`) in parallel with the route's own nodes (`default_error_loader = _app.nodes[1]; await Promise.all([default_layout_loader(), default_error_loader()])`, `@sveltejs/kit@3.1.1/src/runtime/client/client.js` lines 498-500). Kit does not emit a `modulepreload` link for the error node, so the oracle never sees `nodes/1.*.js` or any chunk only that node imports. On root build tool pages that is `nodes/1` (888 B gz) + the `ButtonLink` chunk (567 B) + the icon chunk (1,689 B) = 3.07 KB; on `/for-*/` pages only `nodes/1` (0.87 KB). A Chromium transfer measurement on tools/cash-on-cash gives exactly 62.85 KB (= the audit figure), so the audit's measurement was right and the oracle undercounts by exactly the error-node closure.

**Corrected oracle (prototyped, not yet in the repo).** Add (a) the root layout and error nodes (`nodes[0]`, `nodes[1]`, resolved through the `nodes` array in `entry/app.js`) plus the `node_ids` named in the boot script, and (b) the static-import closure of everything counted. The prototype (`.tools/p19/oracle2.mjs`, scratch, ignored) reproduces the browser-measured figure to the byte on all 9 gated routes of the root build. On the configured build the only remaining gap is the analytics tracker chunk (859 B gz, a dynamic `import()` after first `afterNavigate`).

**Headroom.** Under the corrected count only the four tool calculator pages break the 58 KB line (62.7 to 63.0 KB). The audience pages, feedback and `/tools/` already have at least 2.3 KB of headroom. `/tools/affordability/` has a second, separate problem: it really transfers 84 KB (root) because `AffordabilityResult.svelte` imports the bits-ui slider chunk set (21.2 KB gz) in `onMount`, before any result exists; the oracle cannot see that and must not be taught to, so the import must move behind "a result exists".

**Dependabot.** PR #18 was closed 2026-11-26 (superseded); the live successor is PR #19 (23 updates). PR #19 fails all three matrix legs at the `pnpm lint` step (Prettier 3.10.1 + prettier-plugin-svelte 4.2.0 want to reformat 118 files), so it never reaches the budget steps. Behind that, the budget would fail anyway: I rebuilt PR #19's dependency set and bisected it. **Svelte 5.58.1 adds about 3.9 KB (runtime chunk 22.2 to 26.7 KB gz) to every page; 5.59.0 adds 0.4 KB more; 5.59.2 (latest) is the same as 5.59.1.** Every other dependency in the PR adds about 0.2 KB. No amount of cutting app code reaches 58 KB with Svelte at 5.59.x (cash-on-cash would be 65.3 KB even after the error-node fix).

**Primary recommendation:** (1) Make the oracle count the Kit 3 boot closure (root and error nodes plus static-import closure) and add a Playwright transfer cross-check with a stated 1 KB tolerance, plus mutation tests; (2) slim `+error.svelte` (measured -2.2 KB on tool pages) and defer the affordability slider to "result exists", then take about 3 KB more from tool-page app code, with a sourcemap attribution task first; (3) hold Svelte at or below 5.58.0 with a Dependabot `ignore` entry for `svelte` versions `>=5.58.1` and fix the Prettier formatting drift, so the successor PR carries only the other 22 updates and turns green.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Initial-JS size oracle | Build tooling (node script over `apps/web/build*`) | CI (two steps) | Pure function of built files; no runtime |
| Real transfer measurement | Test tooling (Playwright E2E against Pages emulator) | Browser | Needs a real browser to prove what loads; emulator is the repo's standard static host |
| Slider and error-node deferral | Browser / Client (Svelte components) | — | What loads at idle is decided by component code (`onMount`, error route) |
| Dependency pinning | Repository config (`.github/dependabot.yml`) | CI | Controls which updates Dependabot proposes |
| CDN compression | CDN / Static (GitHub Pages) | — | Serves `Content-Encoding: gzip` only; no Brotli (measured) |

## Standard Stack

No new packages. Everything below is already in the workspace.

### Core
| Library | Version (in repo) | Purpose | Why Standard |
|---------|-------------------|---------|--------------|
| `node:zlib` `gzipSync(level 9)` | Node 24.18 | Oracle's size unit | Existing unit; stays the unit (see CDN section: live wire gzip is +0.4% over level 9) |
| `@playwright/test` | 1.65.0 | Transfer cross-check spec | Already the E2E runner; `page.on('response')` + `response.body()` gives decoded bytes to gzip-9 |
| Vitest | 5.1.0 (`scripts` project) | Oracle unit and mutation tests | Existing `scripts/assert-budget.test.ts` (13 tests, 0.6 s) |
| `@sveltejs/kit` | 3.1.1 | Source of the `nodes` array and boot script shape | The oracle must parse what Kit 3 emits |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Static closure parsing of built JS | Playwright-measured transfer as the gate | Browser gate needs Chromium on the budget step and is slower; keep the static oracle as the gate and the browser as the cross-check |
| Counting only `modulepreload` | Counting every `import()` target found in counted chunks | Would count lazy imports (AI, storage, forms) and wrongly fail marketing pages; rejected |
| Teaching the oracle the analytics chunk | Tolerance of 1 KB | Chunk name and call site are hashed and gated by `__ANALYTICS_HOST__`; static detection is fragile; the tolerance plus the 2 KB headroom covers it |

**Installation:** none.

**Version verification (measured 2026-11-29):** `npm view svelte dist-tags` gives latest 5.59.2; `npm view @sveltejs/kit version` gives 3.4.1.

## Package Legitimacy Audit

No external package is installed or recommended by this phase. slopcheck not run (nothing to check). Packages removed: none. Packages flagged: none.

## Architecture Patterns

### System Architecture Diagram

```
 built route HTML (apps/web/build*/<route>/index.html)
   |-- <link rel=modulepreload>  -----------------\
   |-- <script src> (frame-guard.js)  -------------+--> root set R
   |-- boot script import("start.js"/"app.js")  ---/
   |-- boot script  node_ids: [0, 5, 46]  ----+
                                              v
   entry/app.js  `nodes` array: i -> nodes/<i>.<hash>.js
        (always add node 0 root layout, node 1 root ERROR node, then node_ids)
                                              v
   closure walk: static  from"x.js" / import"x.js"   (NOT import( ... ))
        every file must exist, else error (fail closed)
                                              v
   sum(gzip-9(file)) once per distinct file  ==> initialJs(route)
        |                                         |
        v                                         v
   checkBudget: > 60 KB FAIL (unchanged)     tests/e2e cross-check (Chromium, SW blocked,
   headroom 2 KB asserted by a repo test      Pages emulator): sum gzip-9(decoded .js bodies)
                                              |measured - oracle| <= 1024 B  (root: 0 B measured)
```

### Recommended Project Structure
```
scripts/assert-budget.mjs        # corrected oracle (closure + nodes 0/1/node_ids)
scripts/assert-budget.test.ts    # Kit-3-shaped fixtures + planted undercount tests
scripts/lib/transfer-compare.mjs # compareTransfer(oracle, measured, tol): pure, unit-tested (new, small)
apps/web/tests/e2e/budget-transfer.spec.ts            # root project: 9 gated routes
apps/web/tests/e2e/budget-transfer.configured.spec.ts # configured project (ships analytics)
apps/web/tests/e2e/helpers/js-transfer.ts             # measureJs(page, url) -> bytes + file list
```

### Pattern 1: Boot closure oracle
**What:** resolve `nodes[i]` from `entry/app.js` with the regex ``import\(`\.\./nodes/(\d+)\.([^`]+)`\)``, add nodes 0 and 1 and the `node_ids` from the boot script (`node_ids:\s*\[([^\]]*)\]`), then walk static imports with ``(?:from|import)\s*["'`]([^"'`]+\.js)["'`]`` (the dynamic form `import(` never matches because `(` follows).
**When to use:** every gated and reported route.
**Fail closed:** if `entry/app.js` is referenced but no node loaders match, throw "Kit layout not recognised" instead of silently counting less (a future Kit major must not silently re-open the undercount). Keep the existing "referenced file does not exist is an error" behaviour.
**Example (verified in the scratch prototype, `.tools/p19/oracle2.mjs`):**
```js
// Source: measured against apps/web/build (Kit 3.1.1); reproduces the Chromium transfer to the byte
const nodes = new Map([...appSrc.matchAll(/import\(`\.\.\/nodes\/(\d+)\.([^`]+)`\)/g)]
  .map((m) => [Number(m[1]), join(dirname(app), '..', 'nodes', `${m[1]}.${m[2]}`)]));
const ids = [0, 1, ...(/node_ids:\s*\[([^\]]*)\]/.exec(html)?.[1].split(',').map(Number) ?? [])];
```

### Pattern 2: Transfer measurement in Chromium
**What:** fresh context with `serviceWorkers: 'block'`, collect every response whose pathname ends `.js`, read `await res.body()` (decoded), gzip-9 each, sum. Wait for `load`, then `networkidle`, then a fixed 2,500 ms (the analytics tracker and the error node arrive after `load`). Scope statement: "JS fetched from navigation start to idle on an untouched page, service worker excluded."
**Why the service worker is excluded:** on install it precaches every immutable asset (about 380 entries), which is background cache fill, not what the route needs. It is a one-time cost on the first visit and independent of the route; it must be stated in the tolerance note, not measured.
**Example:** see `.tools/p19/measure.mjs` (scratch; spawns `scripts/serve-pages.mjs`, drives Chromium over the 9 routes, 28 s for a build).

### Anti-Patterns to Avoid
- **Counting dynamic imports inside chunks:** inflates marketing pages with AI/storage/forms code that is lazy on purpose.
- **Fixing the number by changing the unit** (level, brotli): the gap is files, not compression.
- **Raising tolerance to absorb the error node:** the 3 KB gap would hide inside any tolerance above 3 KB; 1 KB catches it (mutation-tested below).
- **Measuring with sourcemaps on:** a sourcemap build adds about 0.1 KB per route (61.01 vs 60.90 on cash-on-cash).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Static server for measurement | A new server | `scripts/serve-pages.mjs` (root port 4273, configured 4276) | Repo's Pages emulator; also serves `404.html` semantics |
| Browser transfer capture | CDP network tracing | `page.on('response')` + `response.body()` then `gzipSync` | Emulator does not compress, and Playwright returns decoded bodies; gzip-9 of the decoded body is the same unit as the oracle |
| Mutation of the oracle | A mutation framework | Fixture-based mutants in `assert-budget.test.ts` plus a pure comparator test | Existing tests already build fixtures under `os.tmpdir()` |
| Fixing Prettier drift | Hand edits to 118 files | `pnpm exec prettier --write .` in the same commit as the Prettier bump (or pin) | Mechanical |

## Runtime State Inventory

Not a rename/refactor/migration phase. Omitted. (One related fact: my measurement builds overwrote the previous `apps/web/build` and `apps/web/build-configured` ignored directories with fresh builds of HEAD 06614b0; `.tools/p19/pr19/` is a scratch tree with its own `node_modules` and can be deleted.)

## Corrected Per-Route Figures (measured)

Method: `pnpm build:root` and `pnpm build:configured` at HEAD 06614b0 (Kit 3.1.1, Svelte 5.57.3), then (a) `node scripts/assert-budget.mjs apps/web/build --require-tools` (current oracle), (b) scratch Chromium transfer over each route (`.tools/p19/measure.mjs`), (c) scratch corrected-oracle prototype (`.tools/p19/oracle2.mjs`). KB = 1024 B, gzip -9. "Headroom" is 60 minus the corrected count. The 58 KB line is the BUDGET-02 target.

| Route | Current oracle (root) | Corrected = browser (root) | Headroom root | Corrected (configured) | Headroom configured | Over 58 KB? |
|-------|-----------------------|----------------------------|---------------|------------------------|---------------------|-------------|
| feedback/ | 55.74 | 57.16 | 2.84 | 57.34 | 2.66 | no |
| for-agents/ | 56.57 | 57.44 | 2.56 | 57.63 | 2.37 | no |
| for-investors/ | 56.64 | 57.51 | 2.49 | 57.70 | 2.30 | no |
| for-renters/ | 56.64 | 57.50 | 2.50 | 57.69 | 2.31 | no |
| tools/ | 52.20 | 55.27 | 4.73 | 55.44 | 4.56 | no |
| tools/affordability/ | 59.68 | 62.75 (browser: 83.99, see slider) | -2.75 | 62.92 | -2.92 | **yes** |
| tools/cap-rate/ | 59.62 | 62.69 | -2.69 | 62.85 | -2.85 | **yes** |
| tools/cash-on-cash/ | 59.78 | 62.85 | -2.85 | 63.01 | -3.01 | **yes** |
| tools/dscr/ | 59.76 | 62.83 | -2.83 | 62.99 | -2.99 | **yes** |
| index.html (landing, REPORT only) | 59.29 | 60.16 | -0.16 | 60.33 | -0.33 | n/a, not gated |

Configured build measured transfer is 0.84 KB higher than the corrected count on every route (the analytics tracker, hashed chunk `CJG5g8Gp`, 859 B gz): tools/cash-on-cash 63.85 measured vs 63.01 corrected. After the cuts, the corrected count at 58.0 KB means a real browser sees at most about 58.9 KB on the configured build, still under 60. This is why the stated tolerance (1 KB) must not exceed the required headroom (2 KB).

**Measured (root build, Chromium, SW blocked), corrected count vs transfer, diff in KB:** feedback 0.00, for-agents 0.00, for-investors 0.00, for-renters 0.00, tools 0.00, cap-rate 0.00, cash-on-cash 0.00, dscr 0.00 (all to the byte, 2 decimals), affordability +21.2 (slider set). Configured: +0.84 each (analytics) plus the slider on affordability.

**What is missed, by file (root build, gz B):** `nodes/1.Dh7HYjU-.js` 888 (all routes); `chunks/KOWm-kC9.js` 567 (ButtonLink, tools pages + feedback + `/tools/`); `chunks/DPSEbxti.js` 1,689 (inline icon set used by ButtonLink's arrow, tools pages). These are imported only by the error node on these routes.

**Landing page note (not gated):** corrected 60.16 / 60.33 KB. `scripts/launch-audit.mjs` reads `checkBudget` and marks the landing FAIL over 60 KB (tasks/lessons.md), so `pnpm audit:launch` will go red on the landing once the oracle is corrected, even though `assert-budget` only reports it. Decision needed (see Open Questions).

## Why The Browser Number Is Trustworthy, And The Unit

- **CDN compression (measured 2026-11-29):** `curl -H "Accept-Encoding: gzip, br"` against the live site returns `Content-Encoding: gzip` only; Brotli is never offered. For `_app/immutable/chunks/DcVD7nDp.js`: raw 40,985 B, wire gzip 14,990 B, local gzip-9 14,930 B, gzip-6 14,934 B, Brotli 13,543 B. So the wire is +0.4% over gzip-9 (about +0.25 KB at 60 KB). The emulator (`scripts/serve-pages.mjs`) sends no `content-encoding` header at all; gzip size is therefore computed from the decoded body with `gzipSync(level 9)`, which is the oracle's own unit. [VERIFIED: curl against live origin]
- **Tolerance defended:** 1,024 B (1 KB) absolute. Measured agreement on the root build is 0 B; the 0.84 KB configured gap is the analytics tracker; CDN level skew is +0.25 KB. A 1 KB tolerance accepts all three and rejects the 3.07 KB error-node undercount and any Kit regression larger than a chunk. It is smaller than the 2 KB headroom, so an oracle pass implies a real transfer under 60 KB even in the worst accepted case (58.0 + 1.0 = 59.0).
- **Prior art:** `16-09-BUDGET-FORENSICS.md` section 3 measured the same gap (3.1 KB) and recorded it as a deviation; this research explains it and removes it.

## Cut Options, Ranked (needed: 5.0 KB on tool pages, configured build; aim for 5.5 to 6.0)

Required on the configured build (it ships): cash-on-cash 63.01 to at most 58.00 = 5.01 KB. If the other PR #19 updates land (+0.22 KB), 5.23 KB. The other three tool pages need 4.85 to 4.99 KB. Everything outside the four tool pages already has at least 2.3 KB.

What the 61 KB on cash-on-cash is made of (sourcemap attribution on a scratch build, scaled to gzip; `.tools/p19/attrib.mjs`; error-node fix applied): Svelte runtime 19.5, Kit client runtime 9.4, devalue 3.8, other Kit 3.3, other Svelte 1.9, unmapped glue 9.1 (import/export alias lists, mapDeps), app code about 13 (largest slices: tools/shared.ts 1.16, tools/cash-on-cash.ts 0.97, ToolPage 0.96, SiteFooter 0.95, CalculatorShell 0.74, calculator-form 0.67, finance/money 0.60, PortalSwitcher 0.56, tool-inputs 0.54, format 0.51, NumberField 0.44, calculators 0.39, jsonld 0.30, Breadcrumb 0.26, SeoHead 0.25). About 47 KB of the page is fixed framework cost.

| # | Option | Where | Saving | Status |
|---|--------|-------|--------|--------|
| 1 | Make `routes/+error.svelte` stop using `ButtonLink` (use a plain anchor carrying the primary classes inline, the precedent is `AffordabilityResult`) so `KOWm` and the icon chunk are no longer error-node-only dependencies of tool pages | `apps/web/src/routes/+error.svelte` | **-2.21 KB on tool pages (measured: deleting the import in a scratch build took cash-on-cash 63.11 to 60.90 on svelte 5.58.0), -0.57 KB feedback**; the inline anchor adds about 0.1 KB, so plan on -2.1 | measured (upper bound) |
| 2 | Move the affordability slider import from `onMount` to "first time `result !== null`" (an `$effect`) | `AffordabilityResult.svelte` | **0 KB on the oracle, -21.2 KB real transfer on an untouched `/tools/affordability/` (root, 83.99 to 62.75)**; required for BUDGET-01 to hold on that route | measured (the chunk set sums to 21.2 KB: DpcUXYIj 5,872 + CQgRZ8wk 8,845 + NGXvUlGP 3,550 + DmlZ4jVP 1,952 + CINU8Xmc 1,145 + CUkBxHe 379 gz) |
| 3 | Trim tool-page app code by about 3 KB: dedupe `tools/shared.ts` (1.16) and per-tool copy objects, collapse `finance/money.ts` + `tool-inputs.ts` + `format/index.ts` shared by all four calculators, inline-SVG already done, drop client-side JSON-LD/`SeoHead` runtime where the prerendered head already carries it (1.2 KB chunk `B4uF56Q6`; needs a hydration-safety check), shrink the footer/PortalSwitcher markup (1.5 KB) | `packages/core`, `apps/web/src/lib/components/tools`, `.../seo`, `.../layout` | estimated 2 to 3.5 KB; **needs a measured spike first** | estimated |
| 4 | Make the error node smaller still: it is 0.89 KB plus Header/Footer already in every tool page; the floor is about 0.3 KB if it does not repeat header/footer markup | `+error.svelte` | estimated 0.3 to 0.5 KB | estimated |
| 5 | Defer the analytics tracker past idle (`requestIdleCallback`/first interaction) | `routes/+layout.svelte` | 0 on oracle; shrinks measured configured transfer by 0.84 only if the tracker no longer lands before idle; hurts first-pageview accuracy | not recommended |
| 6 | `build.target: 'esnext'` | `vite.config.ts` | **0.00 KB (measured, identical output size)** | rejected |
| 7 | `output.chunkOptimization.mergeCommonChunks: false` | `vite.config.ts` | 0.0 KB (Phase 16 measurement) | rejected |
| 8 | Group framework code into one chunk with rolldown `codeSplitting.groups` | `vite.config.ts` | unknown; my scratch attempt failed to build (Kit also sets output options), not pursued | untested |

Options 1 + 3 together reach the target only if option 3 delivers at least 2.9 KB. If it does not, the remaining lever is removing content from tool pages (copy) or Kit/Svelte runtime pinning, which is a product decision. Recommendation: plan one measured spike (sourcemap attribution per candidate module on the configured build) as the first cut task, then apply options 1, 2, 3 in that order, and re-measure after each with `pnpm build:configured` (tasks/lessons.md rule).

**Not possible without a server:** Kit's `router.resolution: 'server'` would drop the client route table (`entry/app.js`, 1.7 KB) but needs server route resolution. [ASSUMED: from Kit's documented behaviour, not tested]

## Dependabot PR Status (BUDGET-03)

- **PR #18** (`npm-minor-patch-23e0f1f7f6`, 17 updates): CLOSED 2026-11-26T13:28:00Z, superseded by #19. Its run 44533871781: root and configured legs failed, sub leg passed, `deploy` skipped. Failing steps in root/configured were the budget steps (the sub leg has no budget step), matching audit W1. [VERIFIED: `gh pr view 18`, `gh pr checks 18`]
- **PR #19** (`npm-minor-patch-6aa4a399bc`, 23 updates, OPEN, MERGEABLE, created 2026-11-26): run 45829602643, all three matrix legs FAIL, `secrets + real-data guard` pass, `deploy` skipped. Root cause of the red legs: step 10 `pnpm lint` fails ("Code style issues found in 118 files"), so the build, the CSP/SEO oracles and both `JS budget` steps are SKIPPED, not failed. [VERIFIED: `gh run view 45829602643 --json jobs`]
  - Lint cause: Prettier 3.9.6 to 3.10.1 and prettier-plugin-svelte 4.1.1 to 4.2.0. Example of the new formatting: an inline `<a ...>{contactEmail}</a>.` is now broken onto separate lines. Reproduced locally in the scratch tree (`prettier --check .` lists 118 files, same count as CI). [VERIFIED]
  - Budget cause (behind the lint failure): the PR bumps Svelte 5.57.3 to 5.59.1 (plus Kit 3.1.1 to 3.4.0, bits-ui, lucide, tailwind, dexie, vite and others). Rebuilding the PR's dependency set at the same source: corrected count tools/cash-on-cash 62.85 to 67.34 KB (root), feedback 57.16 to 61.66, for-renters 57.50 to 61.98. **Even the current oracle fails every gated route on the PR** (feedback 60.24, for-* 61.04 to 61.11, tool pages 64.1 to 64.3).
- **Bisect (measured, root build, corrected count cash-on-cash, PR #19 dependency set with only Svelte changed):**

| Svelte | cash-on-cash | delta vs 5.57.3 |
|--------|--------------|-----------------|
| 5.57.3 | 63.07 | 0 |
| 5.58.0 | 63.11 | +0.04 |
| **5.58.1** | **66.98** | **+3.91** |
| 5.59.0 | 67.34 | +4.27 |
| 5.59.1 | 67.34 | +4.27 |
| 5.59.2 (latest) | 65.34 with the error-node fix applied, i.e. about 67.5 without | about +4.4 |

  The Svelte runtime chunk grows from 22,238 to 26,693 B gz and from 58.7 to 70.4 KB raw. `svelte@5.59.1` ships a new `src/internal/client/custom-renderer/` directory and `dom/reconciler.js`; the 5.58.1 changelog is batch/fork/teardown fixes. The attribution to a specific feature is inferred from the changelog and source diff, the byte jump itself is measured. All other PR updates together cost about +0.22 KB. [VERIFIED: scratch builds; changelog via github.com/sveltejs/svelte CHANGELOG.md]
- **Why cutting alone cannot absorb it:** with Svelte 5.59.x a tool page is about 67.5 KB corrected before cuts; reaching 58 KB needs -9.5 KB, which is more than all candidate options combined (about 5.5 to 6 KB).
- **Recommended path for BUDGET-03 (owner confirmation needed, see Assumptions):**
  1. Add to `.github/dependabot.yml` npm `ignore`: `dependency-name: 'svelte'`, `versions: ['>=5.58.1']`. (`versions` accepts ranges; [CITED: docs.github.com Dependabot options reference]). Svelte is pinned exactly in `package.json`, `apps/web/package.json` and `apps/extension/package.json`; Dependabot would otherwise re-add it to every group PR.
  2. Resolve the Prettier drift first: either pin `prettier`/`prettier-plugin-svelte` in the same ignore list, or land a standalone formatting commit (`prettier --write`) on main together with the bump so the PR rebases clean. Prefer the formatting commit (mechanical, 118 files); it must not change behaviour.
  3. Trigger a recreate of the group PR (a human comment, outside this research) so it drops svelte; confirm both `JS budget` steps are green; merge.
  4. Record the Svelte hold (reason: +3.9 KB runtime, measured here) in `.planning/` and revisit when Svelte ships a smaller runtime or the app has more headroom.
- Alternative the owner may prefer: accept the larger runtime and cut hard elsewhere. Not feasible within the 60 KB / 2 KB headroom rule per the numbers above.

## How The Two Budget Steps Run In CI

`.github/workflows/ci.yml`, job `quality`, matrix `root` / `sub` / `configured`. Order per leg: install, audit (root leg), playwright install, `pnpm check`, `pnpm lint`, `gen-fixtures --check`, `pnpm test:unit`, `Build`, CSP oracle, SEO oracle, then **`JS budget (deploy build)`** (`if: matrix.target == 'root'`, `node scripts/assert-budget.mjs apps/web/build --require-tools`) and **`JS budget (analytics-on build)`** (`if: matrix.target == 'configured'`, same against `apps/web/build-configured`), then E2E + axe. The sub leg has no budget step. `scripts/workflow-gate.test.ts` pins both step texts, forbids an `env:` block on them and requires exactly two occurrences of `scripts/assert-budget.mjs`; any CI change (for example running the cross-check) must update that test in the same commit. The cross-check spec belongs in the E2E step (already runs per leg, root and configured projects) so no new CI step is needed. `pnpm budget:assert` runs both builds locally; `pnpm audit:launch` reuses `checkBudget` (`scripts/launch-audit.mjs` line 15).

## Common Pitfalls

### Pitfall 1: Oracle parity with the browser drifts silently on the next Kit major
**What goes wrong:** the regexes stop matching and the oracle counts less, green by accident.
**How to avoid:** throw when `entry/app.js` is referenced but yields no node loaders; the E2E cross-check is the second line of defence.
**Warning signs:** oracle figures drop with no code change.

### Pitfall 2: Old fixtures encode the old shape
**What goes wrong:** `scripts/assert-budget.test.ts` fixtures (`page()` helper) have no `nodes` array and no `node_ids`; a fail-closed oracle would throw on all of them, a lenient one would pass tests that no longer prove anything.
**How to avoid:** extend the `page()` helper to emit a Kit-3-shaped `entry/app.js` (nodes array), a boot script with `node_ids`, and a root error node, then add the mutants below. Keep the existing 13 tests green.

### Pitfall 3: Measuring the wrong build or a stale one
**What goes wrong:** the build stamp is the commit SHA, bytes shift about 10 B per head; a stale `apps/web/build` gives a stale answer. **How to avoid:** rebuild root and configured immediately before measuring; the production (analytics-on) build is the one that ships.

### Pitfall 4: The cross-check flakes on late requests
**What goes wrong:** the analytics tracker and error node load after `load`. **How to avoid:** `networkidle` plus a fixed settle window, no retries (the repo forbids retry and `toPass`); measure each route in a fresh context; compare with a tolerance, not equality.

### Pitfall 5: Windows build stamp
`pnpm build:*` requires a 40-hex commit SHA for the build stamp; a scratch tree outside git needs the build-stamp environment variable set to a 40-hex value. Use the repo's HEAD SHA.

### Pitfall 6: Cut that reintroduces the error-node closure
Anything the root `+error.svelte` imports ships on every page now. Add the oracle assertion that `nodes/1` and its exclusive closure stay under a stated size (suggest 1.5 KB gz) so a future error-page edit cannot silently spend headroom.

## Code Examples

### Measuring real JS transfer (scratch, proven here)
```js
// Source: .tools/p19/measure.mjs (this session). Chromium via Playwright 1.65.0, Pages emulator
const ctx = await browser.newContext({ serviceWorkers: 'block' });
const page = await ctx.newPage();
const seen = new Map(); const pending = [];
page.on('response', (res) => {
  const u = new URL(res.url());
  if (!/\.js$/.test(u.pathname)) return;
  pending.push(res.body().then((b) => seen.set(u.pathname, gzipSync(b, { level: 9 }).length)));
});
await page.goto(url, { waitUntil: 'load' });
await page.waitForLoadState('networkidle');
await page.waitForTimeout(2500);
await Promise.all(pending);
```

### Mutation tests in the existing scripts project
```ts
// scripts/assert-budget.test.ts (new cases; same build()/golden() helpers)
// Mutant A: a Kit-3-shaped fixture whose ROOT ERROR NODE imports a 200 KB incompressible chunk that is
// NOT modulepreloaded. The pre-fix oracle returned a small number; the corrected oracle must FAIL it.
test('a chunk reachable only from the root error node is counted (planted undercount)', () => {
  const files = kit3Golden({ errorNodeChunk: randomBytes(200 * 1024) });
  const { errors } = checkBudget(build(files));
  expect(errors).toContainEqual(expect.stringMatching(/^tools\/x\/index\.html: initial JS 2\d\d\.\d KB gz exceeds/));
});
// Mutant B: the same comparison the E2E spec uses, with a planted 3 KB undercount, must be rejected.
test('compareTransfer rejects an oracle that undercounts a measured transfer by 3 KB', () => {
  expect(compareTransfer({ oracle: 59_780, measured: 62_850, tolerance: 1024 }).ok).toBe(false);
  expect(compareTransfer({ oracle: 62_850, measured: 62_850, tolerance: 1024 }).ok).toBe(true);
  expect(compareTransfer({ oracle: 62_850 - 900, measured: 62_850, tolerance: 1024 }).ok).toBe(true); // CDN/analytics skew
});
// Mutant C (regression pin, no fixture): the number the audit recorded.
// With the real build absent, this is a fixture of the same shape: error-node closure 3,144 B gz must appear in initialJs.
```
The honest "mutation" of the live oracle is Mutant A: delete the node-0/1 handling and the test goes red, which is the planted undercount the success criterion asks for. The E2E cross-check is the end-to-end version (fails on the real build if the oracle regresses to the old behaviour: root measured 62.85 vs old oracle 59.78 is a 3.07 KB gap, over the 1 KB tolerance).

### Slider deferral (shape of the change)
```svelte
<!-- AffordabilityResult.svelte: load the slider chunk set only once a result exists -->
$effect(() => {
  if (result !== null && Slider === null) void import('#lib/components/ui/slider/index.js').then((m) => (Slider = m.Slider));
});
```
Existing E2E (`renter-affordability.spec.ts`) fills income and then uses the slider, so it keeps covering the path; the placeholder already holds 44 px.

## State of the Art

| Old approach | Current approach | When changed | Impact |
|--------------|------------------|--------------|--------|
| Kit 2: `modulepreload` set approximated the boot set | Kit 3: `start()` also eagerly imports root layout and error nodes; the error node is not preloaded | Kit 3 (Phase 16) | The oracle undercounts by the error-node closure |
| Svelte 5.57.x runtime 22.2 KB gz | 5.58.1+ runtime 26.7 KB gz | 2026-11-20 | +3.9 to +4.4 KB on every route; blocks weekly updates |

**Deprecated/outdated:** the Phase 16 plan wording that absolute transfer should sit within 0.5 KB of the oracle was never met (recorded as a deviation); this phase replaces it with a stated 1 KB tolerance that is actually met.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Owner accepts holding Svelte at or below 5.58.0 (ignore `>=5.58.1`) as the BUDGET-03 route, instead of a larger cut program | Dependabot | If not accepted, BUDGET-02/03 cannot both hold at a 60 KB limit; a product decision is needed |
| A2 | Removing client-side JSON-LD/`SeoHead` runtime is hydration-safe | Cut options #3 | Head tags could duplicate or vanish; needs the existing SEO E2E (`seo.spec.ts`) to prove it |
| A3 | Kit `router.resolution: 'server'` cannot work on static hosting | Cut options note | Low; not recommended either way |
| A4 | The Svelte jump is caused by new batch/renderer runtime code (inferred from changelog and the new `custom-renderer` directory); only the byte delta is measured | Dependabot | Low for planning: the remedy (hold the version) does not depend on the exact feature |
| A5 | Chunk roles (ToolPage, CalculatorShell, footer, etc.) were identified by string content and sourcemap attribution on a scratch build, not by an authoritative build report | Cut options | Savings estimates for option 3 are estimates |
| A6 | A fresh `pnpm install` for the phase will also pick Prettier 3.10.1; formatting drift is the only lint failure in PR #19 | Dependabot | Another lint rule may fail after formatting; verify with a full `pnpm lint` on the recreated PR |

## Open Questions

1. **Landing page at 60.16 / 60.33 KB corrected.**
   - Known: `assert-budget` only reports it; `audit:launch` FAILs it (lessons file).
   - Unclear: whether Phase 19 must bring it under 60 (it is outside BUDGET-02's "gated routes").
   - Recommendation: cut the landing under 60 only if it falls out of options 1 and 3 for free; otherwise record that `audit:launch` will show FAIL and let the owner decide whether the landing becomes gated.
2. **Does the owner accept the Svelte hold?** See A1. Recommendation: yes; it is the only measured way to merge routine updates without raising the limit.
3. **Will the Dependabot successor recreate cleanly?** Closing/recreating is a GitHub-side action outside this research.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | scripts, builds | yes | 24.18.0 (`.nvmrc` 24) | none needed |
| pnpm | builds, tests | yes | 12.18.0 | none needed |
| Playwright Chromium | transfer spec, scratch measurement | yes | browsers in the Playwright cache; chromium launched fine for 1.65.0 | none |
| `gh` CLI (read only) | PR status | yes | authenticated | none |
| Live origin (curl) | CDN encoding check | yes | reachable | the 0.4% skew is already small |

Missing dependencies: none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.0 (`scripts` project) for the oracle; Playwright 1.65.0 for the transfer cross-check |
| Config file | `scripts/vitest.config.ts` (project `scripts`); `apps/web/playwright.config.ts` (projects `root`, `sub`, `configured`) |
| Quick run command | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` (0.6 s, 13 tests green today) |
| Full suite command | `pnpm test:unit` then `pnpm build:root && pnpm build:configured && pnpm budget:assert` then `pnpm --filter web exec playwright test budget-transfer --project=root` and `--project=configured` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| BUDGET-01 | Oracle counts root error node and its exclusive closure (Kit 3 shaped fixture) | unit | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | extend existing; Wave 0 for the Kit 3 `page()` helper |
| BUDGET-01 | Planted undercount (error-node chunk uncounted) turns the test red | unit (mutant) | same | Wave 0 |
| BUDGET-01 | `compareTransfer` rejects a 3 KB undercount, accepts CDN/analytics skew | unit | `pnpm exec vitest run --project scripts scripts/transfer-compare.test.ts` | Wave 0 |
| BUDGET-01 | Oracle within 1 KB of measured Chromium transfer on all 9 gated routes (root and configured builds) | e2e | `pnpm --filter web exec playwright test budget-transfer --project=root` ; `... budget-transfer.configured --project=configured` | Wave 0 (new specs) |
| BUDGET-01 | Fail closed: referenced `app.js` with no node loaders throws | unit | assert-budget.test.ts | Wave 0 |
| BUDGET-02 | Every gated route at most 58 KB (59,392 B) by the corrected count, both builds | script | `pnpm build:root && pnpm build:configured && pnpm budget:assert` plus a headroom assertion (new `--headroom` option or a small test reading the CLI JSON) | Wave 0 |
| BUDGET-02 | Affordability makes no slider request before a result exists | e2e | the transfer spec on `/tools/affordability/` (oracle within tolerance proves it) | Wave 0 |
| BUDGET-03 | Dependabot successor green on both budget steps and merged | manual/CI | `gh pr checks <n>` shows both `JS budget` steps passed; merge | n/a (human gate) |
| BUDGET-03 | `.github/dependabot.yml` carries the svelte ignore entry | unit | a `scripts/*.test.ts` that reads the YAML (pattern: `workflow-gate.test.ts`) | Wave 0 |

### Sampling Rate
- **Per task commit:** the quick vitest command above.
- **Per wave merge:** `pnpm test:unit` and `pnpm budget:assert` on fresh `build:root` and `build:configured`.
- **Phase gate:** full suite green, cross-check specs green on both projects, recorded corrected-figure table with headroom for every gated route on both builds, then `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `scripts/assert-budget.test.ts`: Kit-3-shaped `page()`/`golden()` helpers (nodes array, `node_ids`, error node), planted-undercount mutant, fail-closed case.
- [ ] `scripts/lib/transfer-compare.mjs` + `scripts/transfer-compare.test.ts` (pure comparator, tolerance 1,024 B).
- [ ] `apps/web/tests/e2e/helpers/js-transfer.ts`, `budget-transfer.spec.ts`, `budget-transfer.configured.spec.ts`.
- [ ] `scripts/dependabot-config.test.ts` (ignore entry present) and an update to `scripts/workflow-gate.test.ts` only if CI steps change.
- [ ] A `.d.mts` for any new `.mjs` helper imported from TypeScript (pattern: `scripts/assert-csp.d.mts`).

## Security Domain

`security_enforcement` is not set to false, so it applies; this phase touches build tooling and one component, not auth or data handling.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | n/a |
| V3 Session Management | no | n/a |
| V4 Access Control | no | n/a |
| V5 Input Validation | yes (build artefacts) | The oracle reads only files under the build directory; keep the existing "resolves outside the build directory" and "non-relative ref" errors |
| V6 Cryptography | no | n/a |
| V14 Configuration / supply chain | yes | Dependabot `ignore` is a supply-chain control change; keep `pnpm audit:deps` unchanged; no new packages |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Path traversal through a crafted `href`/import in built output | Tampering | Existing resolve-and-contain check; apply the same containment to closure-walk imports |
| Oracle silently undercounts (false green) | Repudiation of the gate | Fail-closed parsing plus independent browser cross-check |
| Holding a dependency back hides a security fix | Elevation / supply chain | The ignore is version-bounded for `svelte` only; security advisories still surface through `pnpm audit:deps` (already a CI gate); revisit date recorded |

## Sources

### Primary (HIGH confidence)
- Built output inspected in this session: `apps/web/build/tools/cash-on-cash/index.html` (boot script, `node_ids`), `entry/app.*.js` (`nodes` array), `nodes/1.*.js`.
- `@sveltejs/kit@3.1.1` `src/runtime/client/client.js` lines 498-500 (eager root layout and error node import).
- Playwright transfer measurements and prototype oracle (scratch under `.tools/p19/`), both builds, 9 routes.
- `gh pr view 18/19`, `gh pr checks 18`, `gh pr diff 19`, `gh run view 45829602643 --json jobs` (read only).
- Live origin `curl` encoding checks (2026-11-29).
- `.planning/phases/16-toolchain-pnpm-12-sveltekit-3-vitest-5/16-09-BUDGET-FORENSICS.md` and `.planning/phases/14-carried-debt/14-09-SUMMARY.md` (prior measurements, consistent with this session).

### Secondary (MEDIUM confidence)
- [Svelte CHANGELOG](https://github.com/sveltejs/svelte/blob/main/packages/svelte/CHANGELOG.md) for 5.58.0 to 5.59.1 (read via fetch; first 100,000 characters only).
- [Dependabot options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference): `ignore` accepts `dependency-name`, `versions`, `update-types`.

### Tertiary (LOW confidence)
- Web search for a published Svelte 5.59 bundle-size regression issue found nothing; no upstream report is known.

## Metadata

**Confidence breakdown:**
- Root cause and oracle design: HIGH, prototype matches the browser to the byte on 9 routes.
- Tolerance: HIGH for the root build; MEDIUM for the configured build (analytics gap is a single chunk).
- Cut options: MEDIUM; option 1 and 2 measured, option 3 estimated.
- Dependabot: HIGH on status and the Svelte regression; MEDIUM on whether formatting alone clears lint.

**Research date:** 2026-11-29
**Valid until:** 2026-12-13 (Svelte and Kit release weekly; re-measure the runtime before pinning decisions)
