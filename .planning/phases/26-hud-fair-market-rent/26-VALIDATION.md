---
phase: 26
slug: hud-fair-market-rent
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-17
---

# Phase 26 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `26-RESEARCH.md` § Validation Architecture. Where this file and the research differ from `26-CONTEXT.md` D-18 to D-23, the context wins. Phase base commit: `6a8cd4fd`.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (projects core, web, scripts and web-browser, with serial lanes), Playwright 1.65.1 + @axe-core/playwright, fast-check |
| **Config file** | root `vitest.config.ts`, `packages/core/vitest.config.ts`, `apps/web/vite.config.ts`, `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.ts`, lane manifest `tooling/vitest/lanes.ts` |
| **Quick run command** | `pnpm exec vitest run <touched test file> --maxWorkers=2` (browser files add `--project web-browser`) |
| **Full suite command** | `pnpm test:unit`, then Playwright one project at a time with `--workers=2`; gates `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard && pnpm guard && pnpm fixtures:check`; the phase gate ends with `pnpm ext:build && pnpm ext:assert && pnpm ext:test:browser && pnpm ext:e2e` as the repo `verify` does |
| **Staleness gate** | `node scripts/gen-hud-fmr.mjs --check` (inside `pnpm fixtures:check` and one CI step); never a Vitest test against the real clock, tests inject `--now` or `now` |
| **Estimated runtime** | quick ~20 seconds; full unit ~3 minutes |

---

## Sampling Rate

- **After every task commit:** the touched file's test, plus `pnpm banned` after any copy edit and `pnpm guard` after any data edit
- **After every plan:** `pnpm test:unit` is NOT required per plan; run `pnpm check`, `pnpm lint`, `pnpm ui:guard` and the plan's own tests; the full unit run happens in plan 26-12 and 26-13
- **Before `/gsd:verify-work`:** plan 26-13 gate: fresh `build:root`, `build:sub`, `build:configured`, `csp:assert`, `seo:assert`, `budget:assert`, Playwright root, sub and configured one at a time, `audit:deps`
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Behavior | Test Type | Automated Command | Status |
|---------|------|------|-------------|----------|-----------|-------------------|--------|
| 26-01-T1 | 01 | 1 | DATA-06, DATA-08 | `fmr.ts` pure functions exist and are exported, no clock, no label strings | typecheck + unit | `pnpm exec tsc -p packages/core --noEmit && pnpm exec vitest run packages/core/src/markets --maxWorkers=2` | ✅ green |
| 26-01-T2 | 01 | 1 | DATA-06, DATA-08 | bedroom column, ZIP from address, source routing, plan, lookup, fiscal year, sample data | core unit tables | `pnpm exec vitest run packages/core/src/markets/fmr.test.ts --maxWorkers=2` | ✅ green |
| 26-01-T3 | 01 | 1 | DATA-06, DATA-08 | mutations M2 (core), M9 (core), M10, M27 (core) | mutation | same command, red then green | ✅ green |
| 26-02-T1 | 02 | 2 | DATA-09 | xlsx reader with built-ins and in-memory builder | unit | `pnpm exec vitest run scripts/lib/xlsx-mini.test.ts --maxWorkers=2` | ✅ green |
| 26-02-T2 | 02 | 2 | DATA-09 | staleness, workbook parsing, strict join, coverage floor, file check, core parity | unit | `pnpm exec vitest run scripts/lib/hud-fmr-rules.test.ts --maxWorkers=2` | ✅ green |
| 26-02-T3 | 02 | 2 | DATA-09 | mutations M1, M2 (script), M3, M5, M6, M7, M8, M25, M26 | mutation | same command, red then green | ✅ green |
| 26-03-T1 | 03 | 3 | DATA-09 | generator CLI with generate and `--check` modes, no download | CLI smoke | `node scripts/gen-hud-fmr.mjs --check --file does-not-exist.json` exits 1; no args exits 2 | ✅ green |
| 26-03-T2 | 03 | 3 | DATA-08, DATA-09 | spawned CLI over synthetic xlsx and Census tables, `--now` boundaries, planted defects; serial lane row | CLI unit (serial lane) | `pnpm exec vitest run scripts/gen-hud-fmr.test.ts --maxWorkers=2` and `scripts/test-lanes.test.ts` | ✅ green |
| 26-03-T3 | 03 | 3 | DATA-09 | mutations M4, M8 and M22 (each layer alone, then both), M26 (CLI) | mutation | same command, red then green | ✅ green |
| 26-04-T1 | 04 | 4 | DATA-08 | `hud-fmr/` excluded from precache in filter, tests and pwa e2e | unit + e2e | `pnpm exec vitest run apps/web/src/lib/precache-filter.test.ts --maxWorkers=2`; `scripts/service-worker-guard.test.ts`; `playwright test tests/e2e/pwa.spec.ts --project=root` | ✅ green |
| 26-04-T2 | 04 | 4 | DATA-08, DATA-09 | real FY2027 `fmr.json` generated, Prettier-ignored, passes check, guard, lint, secrets scan | CLI + guard | `node scripts/gen-hud-fmr.mjs --check && pnpm guard && pnpm lint` | ✅ green |
| 26-04-T3 | 04 | 4 | DATA-08 | mutations M18, M22 (real file) | mutation | same commands, red then green | ✅ green |
| 26-05-T1 | 05 | 5 | DATA-08 | five fetch folders: ESLint, trust claim, both tests together | lint-rule + claim unit | `pnpm exec vitest run scripts/trust-claims.test.ts --maxWorkers=2`; `scripts/eslint-rules.test.ts` | ✅ green |
| 26-05-T2 | 05 | 5 | DATA-08 | loader: schema, memo, retry, one URL, barrel export, no gateway | web unit (injected fetch) | `pnpm exec vitest run apps/web/src/lib/data/hud/load.test.ts --maxWorkers=2` | ✅ green |
| 26-05-T3 | 05 | 5 | DATA-08 | mutations M14, M15, M16, M19, M20, M21 | mutation | same commands, red then green | ✅ green |
| 26-06-T1 | 06 | 6 | DATA-08 | synthetic `fmr.json` fixture, registry, counts, pinned test | generator + guard unit | `node scripts/gen-fixtures.mjs --check`; `scripts/gen-fixtures.test.ts`; `scripts/fixtures-guard.test.ts` | ✅ green |
| 26-06-T2 | 06 | 6 | DATA-08 | sample loader, disjoint from real data, routing | web unit | `pnpm exec vitest run apps/web/src/lib/data/hud --maxWorkers=2` | ✅ green |
| 26-06-T3 | 06 | 6 | DATA-08 | mutation M23 | mutation | `scripts/fixtures-guard.test.ts` and `pnpm guard`, red then green | ✅ green |
| 26-07-T1 | 07 | 7 | DATA-06, DATA-07 | banned-terms scope over the new folder under global, renter, investor and FMR lists, pinned lists untouched | rules unit + CLI | `pnpm exec vitest run scripts/banned-terms.test.ts --maxWorkers=2 && pnpm banned` | ✅ green |
| 26-07-T2 | 07 | 7 | DATA-06, DATA-07 | every string in `copy.ts`, contract wording, no judgment words | web unit | `pnpm exec vitest run apps/web/src/lib/features/shared/fmr/copy.test.ts --maxWorkers=2` | ✅ green |
| 26-07-T3 | 07 | 7 | DATA-06, DATA-07 | mutation M24 (planted terms; scope removal) | mutation | `pnpm banned`; `scripts/banned-terms.test.ts`, red then green | ✅ green |
| 26-08-T1 | 08 | 8 | DATA-06, DATA-07 | `FmrView` every state, hooks, tag, chip, note order, escaping, no comparison | SSR unit | `pnpm exec vitest run apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts --maxWorkers=2` | ✅ green |
| 26-08-T2 | 08 | 8 | DATA-06, DATA-08 | `FmrBenchmark` loading, one load, retry, sample routing, stale-response guard, axe | component browser | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/shared/fmr/FmrBenchmark.browser.test.ts --maxWorkers=2` | ✅ green |
| 26-08-T3 | 08 | 8 | DATA-06, DATA-08 | mutations M9 (component), M11, M12, M13, M27 (component) | mutation | SSR and browser tests, red then green | ✅ green |
| 26-09-T1 | 09 | 9 | DATA-06 | renter card block, harness stub, sibling placement, no comparison with a RentCast estimate, JUDGMENT-clean | component browser + SSR | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/renter/fair-rent/FairRentCheck.browser.test.ts --maxWorkers=2` | ✅ green |
| 26-09-T2 | 09 | 9 | DATA-06 | mutation M11 (card level), inside-estimate placement | mutation | same command, red then green | ✅ green |
| 26-10-T1 | 10 | 10 | DATA-06, DATA-08 | analyzer block from address and bedrooms, no key, no writes, `fmrLoad` pass-through defaults to the real loader, harness outside features/investor, boundary test | component browser + unit | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/investor/analyzer/AnalyzerForm.fmr.browser.test.ts --maxWorkers=2`; `investor-port.test.ts` | ✅ green |
| 26-10-T2 | 10 | 10 | DATA-06 | mutations X3 (inside the key guard), X4 (ZIP source) | mutation | same command, red then green | ✅ green |
| 26-11-T1 | 11 | 11 | DATA-09 | `fixtures:check` runs both checks; CI step; README row | unit + chain | `pnpm fixtures:check`; `scripts/workflow-gate.test.ts`; `scripts/readme.test.ts` | ✅ green |
| 26-11-T2 | 11 | 11 | DATA-07, DATA-08, DATA-09 | refresh doc matches generator usage; data-coverage section | docs unit + e2e | `pnpm exec vitest run scripts/hud-fmr-docs.test.ts --maxWorkers=2`; marketing spec on root | ✅ green |
| 26-11-T3 | 11 | 11 | DATA-09 | mutations X1 (chain, CI step), X2 (doc drift); real-file `--now` dates | mutation | workflow-gate and docs tests, red then green | ✅ green |
| 26-12-T1 | 12 | 12 | DATA-06, DATA-07, DATA-08 | e2e placements, zero RentCast, one request, states, note, axe, overflow, sample sweep | e2e | `playwright test tests/e2e/hud-fmr.spec.ts --project=root --workers=2` | ✅ green |
| 26-12-T2 | 12 | 12 | DATA-06, DATA-08 | specs green on root and sub fresh builds; renter spec extended | e2e | `playwright test tests/e2e/hud-fmr.spec.ts tests/e2e/renter-fair-rent.spec.ts --project=sub --workers=2` | ✅ green |
| 26-12-T3 | 12 | 12 | DATA-08 | mutation M17 | mutation | hud-fmr spec on root, red then green | ✅ green |
| 26-13-T1 | 13 | 13 | DATA-06..DATA-09 | full gate on fresh builds including ext:build, ext:assert, ext:test:browser, ext:e2e; CSP unchanged (M28); mutation ledger; validation sign-off | gate | see plan 26-13 task 1 | ✅ green |
| 26-13-T2 | 13 | 13 | DATA-06..DATA-09 | owner UAT | manual | `26-HUMAN-UAT.md` | owner UAT delegated 2026-12-18: 14 of 16 rows passed or accepted, rows 7 and 16 deferred (open debt) |

Run evidence (26-13-T1, 2026-12-18): check 0 errors, lint (one pre-existing warning), banned, ui:guard, test:unit (429 files, 8706 tests), three fresh builds, csp, seo, budget, Playwright root 1340 of 1341 (the one failure was the external-host allowlist, fixed in dd131169 and the routing spec then passed on root and sub), sub 1320 passed, 16 skipped by design and the same single failure, configured 56 passed, smoke:local 130 x3, audit:deps no known vulnerabilities, guard, fixtures:check, hygiene, secrets canary and scan, lint:workflows, ext:build, ext:assert, ext:test:browser (13), ext:e2e (7) all green. Row 26-13-T2 (owner UAT) closed on 2026-12-18 by delegation with rows 7 and 16 deferred.

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Requirement-level view

| Requirement | Implemented in | Proven by |
|-------------|----------------|-----------|
| DATA-06 (separate caveated line, FY, area, bedrooms, never scored) | 26-01-T1, 26-07-T2, 26-08-T1, 26-08-T2, 26-09-T1, 26-10-T1 | 26-01-T2, 26-08-T1, 26-09-T1, 26-12-T1 |
| DATA-07 (caveat and ordered note) | 26-07-T2, 26-08-T1 | 26-07-T2, 26-08-T1, 26-12-T1 |
| DATA-08 (static same-origin, no token, no RentCast spend, sample figures) | 26-04-T2, 26-05-T2, 26-06-T1, 26-06-T2 | 26-04-T1, 26-05-T2, 26-12-T1, 26-12-T3, 26-13-T1 |
| DATA-09 (staleness check, one documented command) | 26-02-T2, 26-03-T1, 26-11-T1, 26-11-T2 | 26-02-T3, 26-03-T3, 26-11-T3, 26-13-T1 |

### Mutation tests to run and record (apply, see a named test fail, revert, record)

Each of M1 to M28 from `26-RESEARCH.md` is assigned to exactly one plan below (a guard with a script and a component twin is proven in each place and listed in both). None is dropped. Extra mutations added by the plans are X1 to X4.

| # | Guard | Mutation | Plan and task |
|---|-------|----------|---------------|
| M1 | Staleness grace end | `<` to `<=`; `GRACE_DAYS` to 0 or 365; drop `cur - 1` | 26-02-T3 |
| M2 | FY boundary | `getUTCMonth() >= 9` to `>= 10` or `>= 8` | 26-01-T3 (core twin), 26-02-T3 (script) |
| M3 | Future-FY typo guard | delete the `cur + 1` branch | 26-02-T3 |
| M4 | `--check` exit code | make a stale result exit 0 | 26-03-T3 (real-file dates re-shown in 26-11-T3) |
| M5 | Spanning ZIP omission | first or majority area for a two-area ZIP | 26-02-T3 |
| M6 | Clean multi-county ZIP kept | require one county | 26-02-T3 |
| M7 | New England uses towns | county join for state 25 | 26-02-T3 |
| M8 | Sample-prefix exclusion | remove the 742/702/858 skip in `joinZips`, the check in `checkFmrFile`, then both together | 26-02-T3 (rules), 26-03-T3 (each layer alone is "still caught by the other layer"; both together go red) |
| M9 | Real ZIP never reads fixture | flip `sampleMode` or delete the prefix test | 26-01-T3 (core), 26-08-T3 (component) |
| M10 | Bedroom cap | `> 4` to `> 5`; map 5 to column 4; null as 0 | 26-01-T3 |
| M11 | No difference (D-03) | add a delta, percent or "above" beside both numbers | 26-08-T3 (subtree), 26-09-T2 (card level) |
| M12 | Not "RentCast" provenance | ProvenanceChip with live provenance in the block | 26-08-T3 |
| M13 | Sample chip present | drop the Sample chip or `data-provenance` | 26-08-T3 |
| M14 | Memo does not stick on failure | remove `memo = null` in `.catch` | 26-05-T3 |
| M15 | Single request | remove `memo ??=` | 26-05-T3 |
| M16 | Schema validation | skip `parseHudFmr` | 26-05-T3 |
| M17 | Zero RentCast spend | one gateway call from the block | 26-12-T3 |
| M18 | Precache exclusion | remove the `hud-fmr` clause | 26-04-T3 (exclusion itself lands in 26-04-T1, before fmr.json in 26-04-T2) |
| M19 | ESLint allowlist | remove `lib/data/hud/**` | 26-05-T3 |
| M20 | Barrel-only import | allow `#lib/data/hud/load.ts` from shared | 26-05-T3 |
| M21 | Trust claim count | leave "four" | 26-05-T3 |
| M22 | Real-data guard on HUD file | plant a 10-digit fips; remove `findProblems` and the `\d{10,}` rule in `checkFmrFile` one at a time (each "still caught by the other layer") then both plus the generate-time call | 26-02-T2 (rules, planted string), 26-03-T3 (CLI), 26-04-T3 (real file copy) |
| M23 | Fixture rules | real ZIP in `zipCodes`; id without a sample prefix | 26-06-T3 |
| M24 | Banned terms | plant `fair rent`, `market value`, `appraised`; remove the scope | 26-07-T3 |
| M25 | `--check` integrity | each planted defect | 26-02-T3 |
| M26 | Coverage floor | floor to 0; drop the per-state rule | 26-02-T3 (rules), 26-03-T3 (CLI) |
| M27 | No-input handling | line for `bedrooms = null` or an invalid ZIP | 26-01-T3 (core), 26-08-T3 (component) |
| M28 | CSP unchanged | add `https://www.huduser.gov` to `connect-src` | 26-13-T1 |
| X1 | Verify chain | drop the HUD check from `fixtures:check` or the CI step | 26-11-T3 |
| X2 | Refresh doc drift | rename a flag in the doc | 26-11-T3 |
| X3 | Keyless placement (D-02) | block moved inside `{#if port.source()}` | 26-10-T2 |
| X4 | Address-tail rule | ZIP taken from the wrong field or the middle of text | 26-10-T2 |

---

## Wave 0 Requirements

- [x] `packages/core/src/markets/fmr.ts` and `fmr.test.ts` (26-01)
- [x] `scripts/lib/{xlsx-mini,make-xlsx,hud-fmr-rules}.mjs` with tests, `scripts/gen-hud-fmr.mjs` and `gen-hud-fmr.test.ts` with its serial-lane row (26-02, 26-03)
- [x] Precache filter and its four pinned places, then `apps/web/static/data/hud-fmr/fmr.json` (planned about 500 KB raw; actual 803,814 bytes raw, about 154 KB gzipped) and `.prettierignore` entry (26-04, in that order)
- [x] Fetch allowlist trio (ESLint, trust claim, `trust-claims.test.ts`, `eslint-rules.test.ts`) and `lib/data/hud/{load,sample}.ts` with tests and barrel lines (26-05, 26-06)
- [x] Fixture registry set: `gen-fixtures.mjs`, `fixtures/fmr.json`, `meta.json`, `gen-fixtures.test.ts` (26-06)
- [x] Banned-terms scope group and `features/shared/fmr/copy.ts` (26-07)
- [x] `features/shared/fmr/` components with SSR and browser tests; the two placements and their harness (26-08, 26-09, 26-10)
- [x] Verify chain group, `docs/HUD-FMR-REFRESH.md`, docs test, data-coverage section (26-11)
- [x] `tests/e2e/hud-fmr.spec.ts` (26-12)
- [x] Each new test file placed in the correct lane (`tooling/vitest/lanes.ts`; only `gen-hud-fmr.test.ts` is serial)

Source file (not committed, outside the repo): `../hud-source/FY27_FMRs.xlsx` plus the two Census files fetched into `../hud-source/` in plan 26-04. No framework install, no dependency.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Defaults from research (card-level block, 60-day grace, 65 percent floor, non-endorsement wording, trust page "five folders") | DATA-06, DATA-08, DATA-09 | Product and wording decisions | Owner UAT rows 5, 6 and 8 |
| About 74 percent ZIP coverage is acceptable | DATA-06 | Product judgement on omission rate | Owner UAT row 4 |
| HUD data-page terms skim (HUD pages are WAF-blocked for scripts) | DATA-08 | Needs a real browser | Owner UAT row 7 |
| HUD link opens in the same tab | DATA-07 | Convention choice | Owner UAT row 10 |
| Sample-mode note and the real-ZIP-in-sample-mode reading | DATA-08 | Product reading | Owner UAT row 9 |
| Wording incl. "two or more HUD areas" | DATA-06, DATA-07 | Tone judgement | Owner UAT rows 3 and 4 |
| UI/UX Pro Max pass wanted or not | DATA-06 | Owner preference | Owner UAT row 14 |
| Real device at 375 px, long area name, tap targets | DATA-06, DATA-07 | Real-device layout | Owner UAT row 15 |

---

## Validation Sign-Off

- [x] All tasks have an automated verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all missing references
- [x] No watch-mode flags
- [x] Feedback latency under 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated gate green 2026-12-18; owner UAT delegated 2026-12-18 (14 of 16 rows passed or accepted, rows 7 and 16 deferred, open debt)

Run evidence (re-run after the WR-05 polite-announcement change, 2026-12-18, HEAD e6db7140): every command exited 0, on three fresh builds, run one at a time in the repo verify order. check 0 errors 0 warnings (extension 1067 files, web 3325 files); lint clean (prettier clean, eslint 0 errors, the same one pre-existing unused-directive warning); banned, ui:guard; test:unit 429 files, 8723 tests (was 8706; +17 from the review-fix commits and the new announcement test); build:root, build:sub, build:configured; csp:assert, seo:assert, budget:assert; Playwright root 1341 passed, sub 1321 passed with 16 skipped by design, configured 56 passed (no failures, no flakes, no retries needed); smoke:local 130 x3; audit:deps no known vulnerabilities; guard, fixtures:check, hygiene:commits, secrets:canary, secrets:scan, lint:workflows; ext:build, ext:assert, ext:test:browser 13, ext:e2e 7. 26-HUMAN-UAT.md gained row 16 (screen-reader announcement, pending).

M28 evidence (CSP host oracle, re-run 2026-12-18 at the close-out because the run was not recorded in this file earlier): `https://www.huduser.gov` was added to `connect-src` in `apps/web/src/lib/csp-policy.js`. `pnpm exec vitest run scripts/provider-hosts.test.ts` stayed green (7 of 7 passed), so that test alone does not guard the host list. After `pnpm build:root`, `node scripts/assert-csp.mjs apps/web/build --target root` exited 1 with "CSP assertion failed (49)": every one of the 49 pages showed the extra host in `connect-src`. The edit was reverted with `git checkout -- apps/web/src/lib/csp-policy.js`. `git diff 6a8cd4fd..HEAD` over `csp-policy.js`, `scripts/assert-csp.mjs` and `scripts/provider-hosts.test.ts` is empty.

UAT sign-off (2026-12-18): the owner delegated 26-HUMAN-UAT.md. Rows 1, 2, 8, 9 and 15 were checked on the owner's behalf; rows 3, 4, 5, 6, 10, 11, 12, 13 and 14 were accepted at the recommended default; rows 7 (HUD data-page terms read in a browser) and 16 (real screen reader) are deferred and remain open manual checks.
