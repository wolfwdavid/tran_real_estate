---
phase: 30-fmr-consumers
verified: 2026-12-26T15:41:37Z
status: human_needed
score: 55/56 must-haves verified (4/4 roadmap criteria; 51/52 plan truths, 3 of them by override; 1 awaiting the owner)
overrides_applied: 3
overrides:
  - must_have: "D-17: the block repeats the HUD attribution and is marked 'not a comparative market analysis or an appraisal' (AGT-12); the acronym CMA is never written."
    reason: "The banned-terms gate rejects the word 'appraisal'. The shipped caveat reads 'not a comparative market analysis or a professional valuation'. ROADMAP criterion 4 and AGT-12 were reworded to match in commit 5e77d95f, so the roadmap contract is met as written."
    accepted_by: "owner (recorded in 30-07-SUMMARY.md, Owner Checkpoint)"
    accepted_at: "2026-12-26"
  - must_have: "D-17: the printed block shows the attribution and 'not a comparative market analysis or an appraisal' caveat."
    reason: "Same wording decision as above (plan 30-06 restates the plan 30-05 truth)."
    accepted_by: "owner (recorded in 30-07-SUMMARY.md, Owner Checkpoint)"
    accepted_at: "2026-12-26"
  - must_have: "D-19: lazy-only code does not leak into the eager bundle: initial JS grows by at most 2,048 B gz on investor/analyze, renter/listing, agent/studio/snapshot and print/snapshot against the plan 01 baseline, and trust/ still passes budget:assert."
    reason: "Growth is +3,251, +3,215 and +3,177 B gz on three ungated routes (agent/studio/snapshot +1,405 is inside the ceiling). The lazy-only half holds: the history table, its copy and both extra loaders are reached only through dynamic imports. The 2,048 B figure is a planning default, not a gated budget; budget:assert is green."
    accepted_by: "owner (recorded as AR-30-02 in 30-SECURITY.md and in 30-BUDGET-BASELINE.md)"
    accepted_at: "2026-12-26"
human_verification:
  - test: "Open a saved Market Snapshot with the HUD Fair Market Rent section ticked and print it to PDF in Chrome."
    expected: "The HUD block, its table, the attribution line and the caveat 'not a comparative market analysis or a professional valuation' are on the page and legible; the block is not split awkwardly across pages."
    why_human: "Print rendering differs per browser and the e2e covers the DOM only. The owner approved the phase on 2026-12-26 without reporting this check. Not performed."
  - test: "On the built site with the committed real HUD files, look up one ZIP that has a Small Area figure and one ZIP that spans areas in the Deal Analyzer, then press Show past years on the first."
    expected: "The first shows the Small Area line with the area line under it; the second shows the spans line and no figure; the past-years table opens with up to five fiscal-year rows."
    why_human: "A live browser pass over real data, repeated after the next data refresh per docs/HUD-FMR-REFRESH.md. The owner approved the phase on 2026-12-26 without reporting this check. Not performed."
---

# Phase 30: FMR Consumers Verification Report

**Phase Goal:** Users see ZIP-level and historical HUD Fair Market Rent as caveated benchmarks, and agents get the same attributed block in Market Snapshot reports
**Verified:** 2026-12-26T15:41:37Z
**Status:** human_needed
**Re-verification:** No, initial verification

Verified against the code at `9ab78bb6` (HEAD is `5e77d95f`; `git diff --stat 9ab78bb6 HEAD` touches only `.planning/`). The working tree is clean and the branch is 44 commits ahead of `origin/main` (nothing pushed).

## What was and was not run by the verifier

- Read: every source file listed in the request, the core lookups in `packages/core/src/markets/fmr.ts`, the three e2e specs, the trust claims, the precache filter, the sample snapshot fixture.
- Ran: eight targeted unit files, 217 tests, all passed (`smallArea`, `copy`, `history-copy`, `fmr-block`, `build-record`, `snapshot-report`, `studio-storage`, `realFiles`).
- Ran: a read-only script over the three committed HUD files (results under "Real data check").
- Not run (machine constraint): the full unit suite, any build, Playwright, the browser component tests. For those the evidence is the gate logs in `.tools/30-07-gate3/` (all 20 stages exit 0 at `9ab78bb6`), where each Phase 30 e2e test was found by file and line with a pass mark.

## Goal Achievement

### Observable Truths (roadmap contract)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User sees the Small Area FMR for a listing's ZIP as a separate caveated line, falling back to the area figure where HUD publishes none | VERIFIED | `smallArea.ts:62-80` maps core `lookupSmallArea` to `safmr` / `metro-fallback`; `FmrBenchmark.svelte:166-209` builds the view; `FmrView.svelte:227-253` renders the main line, the smaller area line (`data-fmr-area-line`) and the fallback note; caveat always shown (`FmrView.svelte:261-263`). Both hosts render the shared block: `AnalyzerForm.svelte:49`, `FairRentCheck.svelte:51` (via `ListingDetail` on `renter/listing`). e2e `hud-fmr.spec.ts:690, 709, 745` passed in `12.log` and `13.log`. |
| 2 | For a ZIP that spans several areas or is not on file, the app says so and shows no guessed figure | VERIFIED | `smallArea.ts:81-84` returns `spans` / `unknown` with no figure; `FmrView.svelte:151-167` shows `FMR_SPANS` or `FMR_UNKNOWN`. A failed `safmr.json` is its own state with no figure and a retry (`smallArea.ts:49-50`, `FmrView.svelte:231-260`). No majority or nearest-area rule exists in `fmr.ts:167-196`. e2e `hud-fmr.spec.ts:388, 762, 837` passed. See the note on 147 ZIPs below. |
| 3 | User opens up to five fiscal years of FMR as a plain per-year table with gaps shown and no trend or forecast wording | VERIFIED | `FmrBenchmark.svelte:33, 144-154` loads `FmrHistory.svelte` by dynamic import on the first press; `FmrHistory.svelte:100-148` is a real table with caption and scoped headers, one row per year, a gap row reading "Not comparable" plus one note (`:127-133, 151-153`). `history-copy.ts` holds no trend, change or direction word (scan clean; `pnpm banned` green in `03.log`). The committed `history.json` holds five years, 2023 to 2027, with 635 gap tuples. e2e `hud-fmr.spec.ts:776, 819, 861` passed. |
| 4 | The Market Snapshot report shows an attributed HUD FMR block marked "not a comparative market analysis or a professional valuation", and snapshots saved before v1.4 still open | VERIFIED | `SnapshotReport.svelte:182-184` renders `SnapshotFmrBlock` when the section is ticked and the block passes the guard; `report-copy.ts:43-46` carries the caveat and the HUD attribution; `SnapshotFmrBlock.svelte:104-109` prints both. `fmr` is optional on the record (`types.ts:134`), whitelisted (`tables.ts:64`) and checked only when present (`tables.ts:144`); `STUDIO_STORES` and `db.ts` are unchanged across the phase (no Dexie version bump). e2e `snapshot-builder.spec.ts:531, 567, 581` and `snapshot-print.spec.ts:451, 497` passed. Print-to-PDF legibility is a human item. |

**Score:** 4/4 roadmap criteria verified in code.

### Plan must-have truths (52 across seven plans)

| Plan | Truths | Verified | Override | Awaiting owner | Notes |
|------|--------|----------|----------|----------------|-------|
| 30-01 | 11 | 11 | 0 | 0 | D-01 to D-07, D-16, D-20, D-21 and the baseline. D-07: `safmr-failed` carries no metro figure (`smallArea.ts:36, 50`). D-03: sample source never reaches the Small Area effect (`FmrBenchmark.svelte:91`). |
| 30-02 | 7 | 7 | 0 | 0 | D-09: the selected column has a heavier bottom border, bold cells and an sr-only suffix (`FmrHistory.svelte:112-116, 137-139`). D-21: `historyRows(history, areaCode, fiscalYear)` with the `fmr.json` year (`FmrHistory.svelte:61`); empty result renders the empty line. |
| 30-03 | 7 | 7 | 0 | 0 | Exact-URL assertion `expectBareUrls` (`hud-fmr.spec.ts:660-668`); precache exclusion `precache-filter.ts:7-13` and e2e `:897`; trust row `claims.ts:119-126`, rendered at `routes/(marketing)/trust/+page.svelte:15`; trust 53.7 KB PASS in `11.log`. |
| 30-04 | 7 | 7 | 0 | 0 | `fmr-block.ts:54-93`; prompt isolation pinned by `boundaries.test.ts:110-113`. |
| 30-05 | 8 | 7 | 1 | 0 | D-17 wording by override. A pre-phase draft restores with the row unticked (`save-gate.ts:150-152`). Sample block at `fixtures/sample-snapshot.ts:182-189`. |
| 30-06 | 7 | 6 | 1 | 0 | D-17 wording by override. Save builds the block through lazy imports (`SnapshotBuilder.svelte:339-349`), only when `hudFmr` is ticked (`build-record.ts:183-185`). |
| 30-07 | 5 | 3 | 1 | 1 | D-19 growth ceiling by override. The owner-UAT truth is not met as written: the owner approved without doing the two checks. |

**Plan truths:** 48 verified, 3 passed by override, 1 awaiting the owner.

### Note on criterion 2 and the 147 ZIPs

`fmr.json` lists 8,796 ZIPs as spanning. In `safmr.json`, 8,649 of them are flagged multi-area (the app shows the spans line and no figure) and 147 are listed by HUD under a single area. For those 147 the app shows HUD's own published Small Area figure for the ZIP, with no area line and no past-years control (`fmr.ts:176-190`, metro is null). The figure is HUD's, not derived, so it is not a guess. The owner kept this behaviour on 2026-12-26.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `apps/web/src/lib/features/shared/fmr/smallArea.ts` | pure view-state mapping, exports `smallAreaView` | VERIFIED | 86 lines, core imports only; used by `FmrBenchmark.svelte` and `fmr-block.ts` |
| `apps/web/src/lib/features/shared/fmr/copy.ts` | Small Area strings | VERIFIED | The plan's `contains: FMR_LINE_SAFMR` does not match literally; the string is the builder `fmrLineSafmr` (`copy.ts:62`). Same content, different name. |
| `apps/web/src/lib/features/shared/fmr/FmrHistory.svelte` | lazy table with loading, failed, empty, table states | VERIFIED | 153 lines; reached only by dynamic import |
| `apps/web/src/lib/features/shared/fmr/history-copy.ts` | history strings, contains `FMR_HISTORY_GAP_NOTE` | VERIFIED | Imported only by `FmrHistory.svelte` |
| `apps/web/tests/e2e/hud-fmr.spec.ts` | safmr and history stubs, exact-URL assertions, axe | VERIFIED | Ten Phase 30 tests, all with pass marks in the gate log |
| `apps/web/src/lib/content/trust/claims.ts` | `HUD_FILE_ROW` covering three files | VERIFIED | Rendered on the trust page |
| `apps/web/src/lib/features/studio/snapshot/fmr-block.ts` | pure `buildFmrBlock` | VERIFIED | Takes one args object rather than five positional arguments |
| `apps/web/src/lib/storage/studio/types.ts` | `SnapshotFmr`, `hudFmr`, optional `fmr` | VERIFIED | Also holds the `fmrViolations` guard |
| `apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte` | report section, five kinds | VERIFIED | 110 lines; real table with caption and scoped headers |
| `apps/web/src/lib/features/studio/snapshot/report-copy.ts` | `SNAPSHOT_FMR_*`, contains `SNAPSHOT_FMR_CAVEAT` | VERIFIED | |
| `apps/web/src/lib/features/studio/snapshot/SnapshotBuilder.svelte` | save builds the block | VERIFIED | The plan's `contains: buildFmrBlock` does not match literally; the builder calls `buildFmrForSave` (which calls `buildFmrBlock`) inside `buildRecordForSave`. |
| `.planning/phases/30-fmr-consumers/30-BUDGET-BASELINE.md` | before and after table | VERIFIED | Baseline, two "after" tables, deltas |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `FmrBenchmark.svelte` | `loadHudSafmr` | import from `#lib/data/index.ts`, effect gated by `needsSafmr` | WIRED | `:18, 89-105` |
| `FmrBenchmark.svelte` | `smallArea.ts` | `smallAreaView` over held data | WIRED | `:111, 167` |
| `FmrBenchmark.svelte` | `FmrHistory.svelte` | `import('./FmrHistory.svelte')` in the click path only | WIRED | `:33, 148` |
| `hud-fmr.spec.ts` | `FmrBenchmark.svelte` | `page.route` on three files with request counts | WIRED | `:632-657` |
| `fmr-block.ts` | `smallArea.ts` | `smallAreaView` per bedroom column | WIRED | `:58-60` |
| `tables.ts` | `SNAPSHOT_RECORD_KEYS` | `'fmr'` whitelisted | WIRED | `:64, 144` |
| `SnapshotReport.svelte` | `SnapshotFmrBlock.svelte` | `on.has('hudFmr') && fmr` where `fmr = fmrPrinted(record)` | WIRED | `:86, 182-184` |
| `SnapshotBuilder.svelte` | `fmr-block.ts` | `import('./fmr-block.ts')` in the save path | WIRED | `:339-349, 400` |
| `data/index.ts` | `loadSafmr.ts`, `loadHistory.ts` | lazy wrapper exports | WIRED | `:45-48` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `FmrView.svelte` (Small Area line) | `view` | `loadHudFmr` + `loadHudSafmr`, same-origin files in `apps/web/static/data/hud-fmr/` | Yes: 38,601 ZIP rows in `safmr.json`, fiscal year 2027 in all three files | FLOWING |
| `FmrHistory.svelte` | `rows` | `loadHudHistory` then `historyRows` | Yes: 2,423 area codes, five years | FLOWING |
| `SnapshotFmrBlock.svelte` | `fmr` prop | the frozen record, built at save by `buildFmrForSave` from the same loaders | Yes (e2e `snapshot-builder.spec.ts:531` saves and reads `$950` back) | FLOWING |

### Real data check (verifier's own script over the committed files, read-only)

| Measure | Value |
|---------|-------|
| Single-area ZIPs in `fmr.json` | 24,963 |
| of those with a Small Area figure in `safmr.json` | 24,949 |
| of those in a no-Small-Area area (never fetch `safmr.json`) | 13 |
| of those needing `safmr.json` but absent from it (metro fallback) | 1 |
| Spanning ZIPs in `fmr.json` | 8,796 (8,649 multi in `safmr.json`, 147 single, 0 absent) |
| Single-area in `fmr.json` but multi in `safmr.json` (shown as spans, no figure) | 1,435 |
| History years | 2023 to 2027, 635 gap tuples |

This is a data-and-logic check. It does not replace the owner's browser check.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lookup mapping, copy pins, snapshot block builder, record guard, real-file decode | `pnpm --filter web exec vitest run` on eight files, `--maxWorkers=2` | 8 files, 217 tests passed | PASS |
| Phase 30 e2e (ten in `hud-fmr.spec.ts`, three in `snapshot-builder.spec.ts`, two in `snapshot-print.spec.ts`) | not run; read from `.tools/30-07-gate3/12.log` | each found with a pass mark; 0 fail marks in the log | PASS (from log) |
| Browser component tests (`FmrBenchmark.browser`, `FmrHistory.browser`) | not run | covered only by the unit stage total in `summary.log` (446 files, 9,201 tests) | SKIP (not individually confirmed) |

### Probe Execution

Not applicable: the phase declares no probe scripts.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| DATA-10 | 30-01, 30-03, 30-07 | Small Area FMR for the listing's ZIP as a separate caveated line, falling back to the area figure | SATISFIED in code | Truth 1 |
| DATA-11 | 30-01, 30-03, 30-07 | Spanning or not-on-file ZIP says so and never guesses | SATISFIED in code | Truth 2 |
| DATA-12 | 30-02, 30-03, 30-07 | Up to five fiscal years as a plain table with gaps, no trend or forecast wording | SATISFIED in code | Truth 3 |
| AGT-12 | 30-04, 30-05, 30-06, 30-07 | Attributed HUD block with the caveat; pre-v1.4 snapshots still open | SATISFIED in code; print legibility NEEDS HUMAN | Truth 4 |

No orphaned requirement: REQUIREMENTS.md maps exactly these four to Phase 30. They are still unchecked and "Pending" there, which matches the plan 30-07 rule that they are not marked complete before the owner checks.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK` or placeholder marker in any phase file. No stub, empty handler or hardcoded empty data on a rendered path.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `packages/core/src/markets/fmr.ts` | 193-195 | A ZIP in `fmr.spanZips` that is absent from a loaded `safmr.json` falls through to `not-on-file`, so the app would say "No HUD Fair Market Rent on file" instead of the spans line | Info | No effect today: 0 of 8,796 spanning ZIPs are absent from `safmr.json`. No test pins that property of the files, so a yearly refresh could introduce the case without a failing test. No figure is shown either way. |
| `.planning/ROADMAP.md` | Phase 33, criterion 3 | Names nine deferred owner rows; none is a Phase 30 row | Warning | 30-VALIDATION.md and 30-07-SUMMARY.md say the two manual checks carry to the Phase 33 owner UAT, but the Phase 33 contract does not list them. They can be dropped unless Phase 33 is amended. |
| `.planning/phases/30-fmr-consumers/30-VALIDATION.md` | 96 | The manual row says the committed data "returns not on file for every ZIP" | Info | Stale: the committed files are real FY2027 data. The check instructions still apply. |
| `apps/web/src/lib/features/studio/snapshot/SnapshotFmrBlock.svelte` | 104-109 | The caveat and attribution are omitted for kind `unavailable` | Info | By design (plan 30-06: only the unavailable line prints). No figure is shown in that case. |
| `apps/web/src/lib/features/studio/snapshot/SnapshotSectionToggles.svelte` | 65-67 | `hudFmr` counts as a market-data section, so a report with only the HUD block passes the at-least-one-section rule | Info | Recorded as a decided point in 30-VALIDATION Wave 0. |
| `.planning/phases/30-fmr-consumers/30-VALIDATION.md` | 5, 102-109 | `nyquist_compliant: false`, sign-off boxes unticked, "Approval: pending" | Info | Record keeping only. |

### Human Verification Required

Both items were left undone when the owner approved the phase on 2026-12-26. They are open, not passed.

### 1. Printed HUD block on paper or PDF

**Test:** Open a saved Market Snapshot with the HUD Fair Market Rent section ticked and print it to PDF in Chrome.
**Expected:** The block, its table, the attribution line and the caveat are on the page and legible; the block is not split awkwardly across pages.
**Why human:** Print rendering differs per browser; the e2e covers the DOM only.

### 2. Real-data Small Area lookup in the browser

**Test:** On the built site, look up one ZIP with a Small Area figure and one that spans areas in the Deal Analyzer, then press Show past years on the first. Repeat after the next data refresh per `docs/HUD-FMR-REFRESH.md`.
**Expected:** The Small Area line with the area line under it; the spans line with no figure; the past-years table with up to five fiscal-year rows.
**Why human:** A live browser pass over real data. The verifier's script confirms the files and the lookup rules agree, not what the page shows.

### Gaps Summary

No code gap. All four roadmap criteria hold in the code, the wiring is complete, real data flows to each surface and the phase's e2e tests carry pass marks in the gate logs at the final code commit.

Three plan truths differ from what shipped and pass by override on the owner's recorded decisions: the caveat says "a professional valuation" where two plans said "an appraisal", and initial JS grew past the 2,048 B planning ceiling on three ungated routes.

The phase is not fully closed for two reasons, both for the owner: the two manual checks above were not performed, and the Phase 33 roadmap entry that is meant to receive them does not name them.

---

_Verified: 2026-12-26T15:41:37Z_
_Verifier: Claude (gsd-verifier)_
