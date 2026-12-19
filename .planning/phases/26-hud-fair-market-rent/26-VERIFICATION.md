---
phase: 26-hud-fair-market-rent
verified: 2026-12-18T00:00:00Z
status: human_needed
score: 4/4 success criteria verified in code (DATA-06..09 implemented; owner UAT pending by design)
overrides_applied: 0
re_verification: false
gaps: []
human_verification:
  - test: "26-HUMAN-UAT.md rows 1-9 (real ZIP in analyzer without key, renter card placement, wording tone, share of spans/not-on-file ZIPs, one block per card, generator defaults 60-day grace and 65% floor, sample rows)"
    expected: "Owner answers pass / change for each row"
    why_human: "Wording tone, coverage acceptability and default thresholds are owner decisions; plan 26-13 is stopped at this checkpoint on purpose"
---

# Phase 26: HUD Fair Market Rent Verification Report

**Phase Goal:** A user sees the HUD Fair Market Rent for a listing's area and bedroom count as a clearly separate, correctly caveated benchmark, with no live third-party call and no spent RentCast call.
**Verified:** 2026-12-18 at HEAD 083df224 (base 6a8cd4fd)
**Status:** human_needed (no code gaps; only the deliberate owner checkpoint remains)
**Re-verification:** No

Out of scope by design (not counted as gaps): `26-13-SUMMARY.md` absent; DATA-06..09 still "Pending" in REQUIREMENTS.md.

## Success Criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Separately labelled HUD FMR line (FY, area, bedrooms) beside the RentCast estimate, never merged or scored | VERIFIED | Line built by `fmrLineHud` in `features/shared/fmr/copy.ts:198` ("HUD Fair Market Rent, FY2027, <area>, 2 bedrooms: $X a month including utilities"). Rendered by `FmrView.svelte:130-144`, own heading and tag (`:117-123`). Mounted on renter card `FairRentCheck.svelte` (added after both tiers, last-child sibling, `class="border-t..."`) and analyzer `AnalyzerForm.svelte` (Income fieldset, outside the `port.source()` guard so keyless users see it). No delta/percent/colour in FmrView. Tests: `FairRentCheck.browser.test.ts` (sibling placement, block text must not match comparison regex, judgment-word-free), `fmr.ssr.test.ts`, `AnalyzerForm.fmr.browser.test.ts`, e2e `hud-fmr.spec.ts:219,252,287`. |
| 2 | Caveat explaining 40th-percentile gross-rent voucher benchmark, not a market rent | VERIFIED | Always-visible caveat `FMR_CAVEAT` (`copy.ts:168`, rendered `FmrView.svelte:145-147`); "What is this?" native `<details>` (`:148-168`) with `FMR_NOTE_1` (40th percentile, voucher programs, not a market rent), utilities note, housing-authority note, ordinary HUD link, and non-endorsement sentence `FMR_NOTE_5` (`copy.ts:181-182`). Sample mode swaps in `FMR_NOTE_SAMPLE`. Tests: `copy.test.ts`, `fmr.ssr.test.ts`, e2e note test `hud-fmr.spec.ts:391`; banned-terms scope extended over the new folder (`scripts/lib/banned-terms-rules.mjs`, `pnpm banned` green per validation). |
| 3 | No HUD/third-party call, no token, no RentCast call; sample mode shows invented figures for invented metros | VERIFIED | Only fetch is `lib/data/hud/load.ts:41`, `fetch(asset('data/hud-fmr/fmr.json'))` (same-origin, memoised, schema-validated `:13-35`, memo cleared on failure `:47-50`). `huduser.gov` appears in src only as the anchor href (`copy.ts:180`), the legal page and the loader's none; CSP/config files unchanged since base (`git diff` empty for hooks/csp scripts); ESLint fetch allowlist adds only `lib/data/hud/**` (`eslint.config.js`). No gateway import. File excluded from SW precache: `precache-filter.ts` adds `hud-fmr` clause, used by `service-worker/index.ts`; pinned in `precache-filter.test.ts:16-22`, `service-worker-guard.test.ts:92`, `pwa.spec.ts:64`. E2E asserts one request, `net.external == []`, zero RentCast calls with a key and stored rows (`hud-fmr.spec.ts:252-286, 529`). Sample mode (D-20): `fmrSource` in `packages/core/src/markets/fmr.ts:81-86` routes sample-prefix ZIPs (742/702/858) to the synthetic fixture only in sample mode (live mode: "unknown", never reads the fixture), real ZIPs always read the real file; fixture loaded lazily (`data/hud/sample.ts`), labelled "Sample Fair Market Rent" with Sample chip, never says HUD (`FmrView.svelte:67-73`, `copy.ts:199`). Tests: `fmr.test.ts`, `sample.test.ts`, `FmrBenchmark.browser.test.ts`, e2e sample sweep. |
| 4 | Build fails when bundled file's fiscal year is stale; refresh is a documented single command | VERIFIED | `scripts/gen-hud-fmr.mjs --check` chained in `package.json:29` (`fixtures:check`, which `verify` runs) and its own CI step `.github/workflows/ci.yml:103`; chain pinned by `scripts/workflow-gate.test.ts:378-391`. Spot-checks run here: `--check` OK (FY2027, 2423 areas, 24963 ZIPs); `--now 2027-11-29` exit 0 with refresh warning; `--now 2027-11-30` exit 1 "stale"; current date exit 0. Rules in `scripts/lib/hud-fmr-rules.mjs` (60-day grace, tests in `hud-fmr-rules.test.ts`, spawned CLI in `gen-hud-fmr.test.ts`). Refresh guide `docs/HUD-FMR-REFRESH.md` (107 lines) with the generator command, drift-tested by `scripts/hud-fmr-docs.test.ts`. |

## Required behaviours (from task brief)

| Behaviour | Status | Evidence |
|-----------|--------|----------|
| Five-plus-bedroom line | VERIFIED | `bedroomColumn` returns 'over' for >4 (`fmr.ts:58-61`), plan 'over' (`:96`), line `FMR_OVER_HUD` / `FMR_OVER_SAMPLE` (`copy.ts:162-163`); loader not called (renter test `FairRentCheck.browser.test.ts` 5-bedroom row; e2e `hud-fmr.spec.ts:287`) |
| Not-on-file line, including load failure | VERIFIED | `lookupFmr` unknown path (`fmr.ts:118`); `FmrBenchmark.svelte:130-132` maps a failed load to `unknown` (retries on next plan change); `FMR_UNKNOWN` copy; e2e "failed or invalid file; the next change retries" (`hud-fmr.spec.ts:350`) |
| Spanning-ZIP line | VERIFIED | `spanZips` branch `fmr.ts:118`; `FMR_SPANS` (`copy.ts:164`); same e2e + SSR tests |
| No input (no ZIP / null bedrooms) renders nothing | VERIFIED | `fmrPlan` returns none (`fmr.ts:89-93`); renter test null-bedrooms row |

## Artifacts and wiring

All present, substantive, imported and rendered: `packages/core/src/markets/fmr.ts` (exported via `markets/index.ts`), `lib/data/hud/{load,sample}.ts` (barrel `data/index.ts`), `features/shared/fmr/{FmrBenchmark,FmrView}.svelte` + `copy.ts`, `static/data/hud-fmr/fmr.json` (803 KB, FY2027, generator-validated), `scripts/gen-hud-fmr.mjs`, `scripts/lib/{hud-fmr-rules,xlsx-mini,make-xlsx}.mjs`, `docs/HUD-FMR-REFRESH.md`, data-coverage page section, `tests/e2e/hud-fmr.spec.ts`. Data flow: the file is fetched at runtime from static, validated, looked up by ZIP and column, rendered (not hardcoded or empty).

## Behavioral spot-checks

| Check | Result |
|-------|--------|
| `node scripts/gen-hud-fmr.mjs --check` | exit 0 |
| `--now 2027-11-29` / `2027-11-30` | exit 0 with warning / exit 1 stale |
| vitest: `fmr.test.ts`, `data/hud`, `hud-fmr-docs`, `workflow-gate`, `precache-filter`, `fmr.ssr`, `copy`, `hud-fmr-rules` | 9 files, 386 tests passed |
| Full gate (26-VALIDATION.md run evidence, not re-run) | all green; one external-host allowlist failure fixed in dd131169 |

Not re-run by this verifier: browser component tests, Playwright, builds, mutation ledger (recorded in 26-VALIDATION.md and plan summaries).

## Anti-patterns

None blocking. No TBD/FIXME/XXX markers found in the new feature files reviewed (copy, FmrView, FmrBenchmark, load, fmr.ts). `nyquist_compliant: false` in 26-VALIDATION.md is by design until owner UAT answers.

## Observations (not gaps)

- "One documented command" is `gen-hud-fmr.mjs` with the year and file arguments after two manual browser/curl downloads; this matches the research constraint that huduser.gov blocks scripted requests, and the doc states it.
- Real-ZIP coverage is about 74 percent (24,963 of ZIPs match exactly one area); the remainder reads "spans" or "not on file". Owner UAT row 4 asks for acceptance.
- Staleness grace (60 days) and coverage floor (65 percent) are defaults awaiting owner acceptance (UAT row 6).

## Human Verification Required

Owner UAT in `26-HUMAN-UAT.md` (9 rows, all `[pending]`): wording tone, coverage acceptance, one-block-per-card placement, generator defaults, sample-mode rows. Plan 26-13 task 2 stays open until the owner answers.

## Gaps Summary

No code gaps. All four success criteria and DATA-06..09 trace to existing, wired, tested code. Phase can be closed (requirements marked complete, `phase.complete`) once the owner UAT checkpoint is answered.

---

_Verified: 2026-12-18_
_Verifier: Claude (gsd-verifier)_

## UAT outcome (2026-12-18)

The owner delegated the UAT on 2026-12-18. Of 16 rows in 26-HUMAN-UAT.md: 14 passed or accepted (rows 1, 2, 8, 9, 15 checked on the owner's behalf by script, spec or 375 px emulation; rows 3, 4, 5, 6, 10, 11, 12, 13, 14 accepted at the recommended default), 2 deferred (row 7, HUD's data-page terms read in a browser; row 16, a real screen reader). Status stays `human_needed` for the two deferred rows, carried as open debt, not as passes.
