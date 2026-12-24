# Phase 29: FMR Data v2 - Research

**Researched:** 2026-12-24
**Domain:** Static data generation (xlsx to compact JSON), build-time size and staleness gate, pure lookup functions. No UI, no new dependency.
**Confidence:** HIGH on every number (measured on the real workbooks today); MEDIUM on HUD policy context (web search summary only)

## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** The five extra HUD files are downloaded during research through the owner's Chrome (owner approved browser use on 2026-12-24): the FY2027 Small Area FMR workbook and the FY2023, FY2024, FY2025 and FY2026 county-level FMR workbooks. They go to `../hud-source/`, outside the repository, beside the FY27 county workbook and the two Census files already there. Never committed.
- **D-02:** If any workbook is missing when building starts (download blocked, file renamed), the generator, the checks and the tests are built and proven on small invented workbooks kept in the repo as fixtures. The real `safmr.json` and `history.json` are generated when the real files arrive. The phase is not complete until the real files are generated and committed.
- **D-03:** Record each workbook's file name, size and sha256 in the refresh document, the way the Census files are recorded today.
- **D-04:** One command reads the new county workbook, the new Small Area workbook and the history already on file, and rewrites `fmr.json`, `safmr.json` and `history.json` together. If anything it needs is missing or fails a rule, it writes nothing. No partial refresh: the three files never disagree on the fiscal year.
- **D-05:** Each refresh adds the new fiscal year to the history and drops the oldest, so the history always holds at most five years.
- **D-06:** The size limit for `safmr.json` is 400 KB compressed (gzip). This replaces the "about 250 KB" figure in the milestone research.
- **D-07:** Measure the real compressed size with every ZIP HUD publishes, first. If it fits under 400 KB, ship every ZIP. If it does not, ship HUD-designated Small Area FMR metros only; other ZIPs fall back to the area figure, which Phase 30 already handles. The measured figure and the choice made are recorded.
- **D-08:** The build check enforces a compressed size limit per data file and a total limit for everything under `apps/web/static/data/`. A data file that is not on the list fails the check as unlisted.
- **D-09:** All three files follow the existing `fmr.json` staleness rule: a file one fiscal year behind fails 60 days after 1 October, two or more years behind fails at once, and a warning shows from 1 October. The three files must also carry the same fiscal year, or the check fails.
- **D-10:** The check is proven by a planted oversize file and a planted stale file (roadmap success criterion 2), each shown failing and then removed.
- **D-11:** `history.json` holds fiscal years 2023 to 2027.
- **D-12:** A past year counts for an area only when that year's HUD area code and area name are both identical to today's. Any other year is a gap for that area. A figure from a differently named or differently drawn area is never shown as this area's history. This replaces the "drop the whole area" default in the milestone research.
- **D-13:** If an older workbook cannot be read (different layout, missing columns), that year is left out for every area, the generator prints which year and why, and the file records which years it holds. The other years still ship.
- **D-14:** `fmr.json` is repacked more tightly with every figure, area and ZIP kept. The compressed download must be under the 157 KB v1.3 baseline, and the measured before and after figures are recorded (DATA-15). No numeric target beyond "smaller than the baseline".
- **D-15:** Whole files only, fetched lazily and only when a feature needs them. No ZIP, area code or state in any request URL. The service worker does not precache them (26 D-14, D-19; milestone decision D3).
- **D-16:** `safmr.json` stores Small Area figures as differences from the metro figure; the 90% and 110% payment-standard columns are not stored. Areas in `fmr.json` carry a flag so a user whose area has no Small Area figures never fetches `safmr.json` (milestone research, FMR delivery).
- **D-17:** The Small Area lookup uses HUD's own ZIP-keyed table, never a majority or population-weighted rule. The lookup returns one of four states: `safmr`, `metro-fmr-only`, `spans`, `not-on-file` (milestone research, pitfalls; 26 D-18).
- **D-18:** Static same-origin data only; the live HUD API stays rejected. No new CSP host, no new npm dependency, no Dexie row, no call-meter change. Lookup and mapping logic are pure functions in `packages/core` (`markets/fmr`) (26 D-10, D-11, D-13, D-17).
- **D-19:** The generator keeps its existing refusals: it fails below a 65% ZIP match rate or with zero matches in any state, and the committed files hold no run of ten or more digits (26 D-22).
- **D-20:** Prefer extending the existing `fixtures:check` / `verify` steps over adding root scripts; the README commands table and its test are pinned (26 D-15).

### Claude's Discretion
- The packing format of all three files (arrays against objects, key order, how differences are encoded), schema names and version numbers.
- The per-file limits for `fmr.json` and `history.json`, and the total limit, set from measured sizes with a small stated margin.
- Whether the size check lives in the generator's `--check`, in `scripts/assert-budget.mjs`, or in a new script wired into an existing step.
- The shape and size of the invented workbook fixtures.
- How the loader memoizes a fetched file and what it returns while loading or on a failed fetch (any failure resolves to "not on file", never a guess).
- Whether `history.json` is keyed by area code alone or carries the area name for the equality test in D-12.

### Deferred Ideas (OUT OF SCOPE)
None. Out of scope per the phase boundary: every screen and every line of user-facing copy showing a Small Area figure, the history table or the Market Snapshot FMR block (Phase 30); live HUD API calls; any new CSP host or provider key; ZIP or state shards; trend, forecast or ranking of any kind.

## Project Constraints (from CLAUDE.md)
- No backend, browser-only; static same-origin data only; no new CSP host; synthetic fixtures only (never commit real RentCast or CoStar data). HUD figures are public federal data and the committed `fmr.json` already carries them; the workbooks themselves are never committed.
- Copy must never imply brokerage, appraisal or investment advice; never imply HUD endorsement. (No user-facing copy in this phase, but the `notice` strings in the files keep the non-endorsement sentence.)
- Commit messages: focused on the change, no AI mention (the global attribution reminder is overridden by the user's global rule: no Claude/AI in commits).
- GSD workflow: all repo edits go through a GSD command.
- `packages/core` is pure (no DOM, no clock, no user-facing strings); `fetch` is allowed only in `apps/web/src/lib/data/hud` (and 4 other adapter folders), so the new loaders MUST live in `apps/web/src/lib/data/hud/`.
- The real-data guard (`PHONE` rule) is never weakened; committed data holds no run of 10+ digits.

## Phase Requirements

<phase_requirements>
| ID | Description | Research Support |
|----|-------------|------------------|
| DATA-13 | New figures load from static same-origin whole files, fetched only when needed, no ZIP/area in any URL | Fixed file names `data/hud-fmr/{safmr,history}.json` already outside the precache (`precache-filter.ts` excludes the whole `hud-fmr/` dir); loaders in `lib/data/hud/` using `asset()`; area flag `noSmall` in `fmr.json`; section "Loader" |
| DATA-14 | Check fails the build on over-size or stale bundled data; yearly refresh is one documented command | Gate inside `gen-hud-fmr.mjs --check` (already in `fixtures:check`, CI quality, `verify`); measured limits; staging design; section "Size and staleness gate" and "Refresh command" |
| DATA-15 | Existing FMR file download below 157 KB gzip with measured figure recorded | Measured: v1 156,007 B (gzip default) / 152,312 B (level 9) -> v2 88,444 B / 87,901 B (44 percent smaller than baseline in bytes shipped) |
</phase_requirements>

## Summary

All three real data sets fit comfortably. Measured on the real FY2027 workbooks: every one of the 38,601 ZIPs HUD publishes in `FY27_safmrs.xlsx` fits in `safmr.json` at about **173 KB gzip** (limit 400 KB), so D-07 resolves to "ship every ZIP" and designated-metros-only is not needed. The five-year `history.json` is about **103 KB gzip**. The repacked `fmr.json` is about **88 KB gzip** against the 157 KB baseline, with every area, ZIP and spanning ZIP kept (round-trip verified). The three together are about 364 KB gzip. [VERIFIED: measured with node zlib on the real files, scratch scripts outside the repo]

Three findings change how the plan should be written, and one of them contradicts a locked decision. (1) **D-16's "differences from the metro figure" makes `safmr.json` bigger, not smaller** (218 KB vs 188 KB absolute vs 165 KB with successive-bedroom differences, all gzip level 9), and the metro base does not exist for 13,652 of the 38,601 ZIPs. Recommend successive-bedroom differences (still differences, still no 90/110 columns) and flag this to the owner. (2) **The SAFMR workbook lists a ZIP once per HUD area it touches** (51,871 rows, 38,601 distinct ZIPs, 10,093 ZIPs under 2 to 6 areas) and the figures are **identical across every row of the same ZIP** (10,093 of 10,093), so "spans" in the HUD table is about which metro to compare against, not about which figure is right. (3) The workbook has no "designated" column, and since FY2025 it includes non-metro (`NCNTY...`) areas, so the mandatory-metro list must come from a separate HUD PDF if it is ever needed. Good news: the repo's `xlsx-mini.mjs` reads every workbook with Node built-ins, no CSV step and no dependency, but its `MAX_CELLS` cap (1,000,000) is only 6.6 percent above the SAFMR sheet (933,696 cells) and must be raised.

**Primary recommendation:** Extend `gen-hud-fmr.mjs` (generate and `--check`) and `hud-fmr-rules.mjs` to write/validate three version-2 files atomically, put the size/stale/unlisted/same-year gate in `--check` (no new root script), ship every ZIP with absolute-then-successive-bedroom-difference packing, and keep the in-memory `FmrData` shape unchanged so `FmrBenchmark`, `lookupFmr` and the sample fixture keep working.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| xlsx parsing, ZIP join, repack, refresh staging | Build tooling (`scripts/`, Node) | — | Runs on the owner's machine only; inputs live outside the repo; no runtime role |
| Size / stale / unlisted / same-year gate | Build tooling (`--check`, CI quality, `verify`) | `assert-budget.mjs` (optional built-output echo) | Static JSON is not counted by the JS-only budget oracle |
| Serving `fmr.json`, `safmr.json`, `history.json` | CDN / Static (GitHub Pages) | — | Whole files, fixed names, same origin; no precache |
| Fetch, validate (zod), memoize, decode wire format | Browser / Client (`apps/web/src/lib/data/hud/`) | — | Only folder where `fetch` is lint-allowed; validates the trust boundary |
| Four-state lookup, history rows, "needs safmr" predicate | Pure core (`packages/core/src/markets`) | — | Pure, no DOM/clock/strings (D-18); Phase 30 calls it |
| User-visible copy for the states | Phase 30 | — | Out of scope here |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node built-ins (`node:zlib`, `node:fs`, `node:util parseArgs`) | Node 24.18 (local), CI Node 24 | xlsx unzip, gzip measurement, CLI, staging renames | Already how Phase 26 works; D-18 forbids new dependencies |
| `scripts/lib/xlsx-mini.mjs` | in repo | Reads sheet1 of any of the six workbooks | Verified below to read all of them directly |
| `zod/mini` (existing) | 4.6.7 | Wire-format validation in the web loaders | Same pattern as `parseHudFmr` |
| Vitest | 5.1.2 | All tests, including spawned-CLI tests | Existing lanes |
| `scripts/lib/make-xlsx.mjs` | in repo | Builds invented workbooks at test time | D-02 fixtures without committing binaries |

### Supporting
None to install.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Differences vs metro figure (D-16 as written) | Successive-bedroom differences, absolute 0BR | Measured smaller by 24 percent and needs no metro base; see Measured Sizes |
| Per-area flag array | `noSmall` exception index list | Only 4 of 2,423 areas lack Small Area figures, so a 4-number list carries the same "flag" for a few bytes |
| New root script for the size gate | Extend `--check` | D-20; `workflow-gate.test.ts` pins that `fixtures:check` chains `gen-hud-fmr.mjs --check` and that no npm script key matches `/hud/i` |

**Installation:** none. `npm install` is not run in this phase.

**Version verification:** no external packages are added.

## Package Legitimacy Audit

No external packages are recommended; nothing to audit. slopcheck not run (not needed).

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Measured Facts (the research questions, answered on the real files)

All figures below were produced by throwaway scripts in a scratch directory outside the repo and outside `../hud-source/`; workbooks were parsed as zip plus XML only, nothing from them was executed. [VERIFIED: ran today, 2026-12-24]

### 1. `FY27_safmrs.xlsx`
- One sheet, named `SAFMRs`, which is `xl/worksheets/sheet1.xml` (the existing reader's assumption holds). The zip has odd `[trash]/000N.dat` entries and `customXml`; the reader ignores them (it indexes the central directory by name).
- Header (cells contain embedded newlines; whitespace-collapsed form shown): `ZIP Code`, `HUD Area Code`, `HUD Fair Market Rent Area Name`, then for each of 0BR to 4BR three columns: `SAFMR nBR`, `SAFMR nBR - 90% Payment Standard`, `SAFMR nBR - 110% Payment Standard`. 18 columns. Pin the header after collapsing `\s+` to one space.
- 51,871 data rows (51,873 rows from the reader including the header and one blank tail row; skip all-empty rows). All ZIPs are 5-digit text, leading zeros intact. All 15 figure columns are positive whole numbers (0 failures).
- **38,601 distinct ZIPs**, **2,600 distinct HUD areas** (649 `METRO...`, 1,951 `NCNTY...`); every area has exactly one name; no duplicate (ZIP, area) pair.
- **A ZIP appears under more than one area for 10,093 ZIPs** (28,508 under one area; 7,422 under two; 2,213 under three; 415 under four; 38 under five; 5 under six). **The five figures are identical across every row of the same ZIP** (10,093 of 10,093). [VERIFIED]
- The 90 and 110 percent columns are exactly `Math.round(0.9 x)` and `Math.round(1.1 x)` of the figure for all 259,355 values, so dropping them (D-16) loses nothing; the generator can assert this as a refusal rule.
- Area codes share the namespace of `fmr.json` / the county workbook: all 2,419 SAFMR areas that appear in `fmr.json` match on code AND name exactly; all 2,600 SAFMR area codes exist in the FY27 county workbook. 181 SAFMR areas are not in `fmr.json` (no matched ZIP uses them). Of the 2,423 `fmr.json` areas, 2,419 have Small Area rows; the 4 without are `NCNTY66010N66010 Guam`, `NCNTY78010N78010`, `NCNTY78020N78020`, `NCNTY78030N78030` (Virgin Islands), which own 13 ZIPs.
- No SAFMR row equals its area's county-level FMR (0 of 51,871), so Small Area figures are always distinct data, never copies of the metro figure.
- Versus `fmr.json`: of 38,601 SAFMR ZIPs, 24,949 are in `fmr.zips` (every one lists `fmr.json`'s area among HUD's areas for that ZIP: 24,949 of 24,949), 8,796 are in `spanZips` (all 8,796 are in the SAFMR table; 147 of them have a single HUD row), and 4,856 are in neither (ZIPs Census has no ZCTA for). 14 `fmr.zips` ZIPs are absent from the SAFMR table (13 of them are the territory areas above). 1,435 `fmr.zips` ZIPs have more than one HUD row. So the Census join and HUD's table disagree on "spanning" for about 1,580 ZIPs, which is why D-17 says use HUD's own table.
- **Designated (mandatory) metros cannot be identified from this workbook**: no column, no sheet. HUD publishes the list as a separate PDF (`huduser.gov/portal/datasets/fmr/fmr2025/designated-safmr-areas.pdf`, 65 metros: 24 from the 2016 rule plus 41 from 1 January 2025). I did not fetch it (huduser blocks scripts). It is not needed because D-07 resolves to "all ZIPs". [CITED: web search summary of HUD notice and list; MEDIUM] Since FY2025 HUD also calculates SAFMRs for non-metropolitan areas, which explains the 1,951 `NCNTY` areas. [CITED: same search; MEDIUM] Consequence for Phase 30 copy (not this phase): a Small Area figure exists for ZIPs in non-designated areas where a housing authority may still use the area figure; do not imply it is "the" payment standard.

### 2. Real `safmr.json` size (gzip; "default" = zlib level 6, "9" = level 9; the repo's budget oracle uses level 9)
| Format (all 38,601 ZIPs) | Raw bytes | gzip 9 | notes |
|---|---|---|---|
| Object `{"zip":[5 absolute]}` | 1,307,884 | 276,969 | worst |
| ZIP deltas + flat absolute figures | 1,000,363 | 188,249 | |
| Column-major absolute | 1,000,373 | 238,025 | worse |
| Object keyed by ZIP, differences from metro base | 1,101,516 | 310,476 | D-16 literal, worse |
| ZIP deltas + flat differences from metro base | 793,995 | 218,288 | D-16 literal, flat |
| **ZIP deltas + `[0BR, then each next BR minus previous]` flat** | **836,156** | **165,180** | best simple form |
| Same, plus multi-area index list | 857,082 | 170,635 (172,785 default) | **recommended candidate** |
| Dictionary of unique tuples + index (23,812 unique) | 756,661 | 202,457 | worse |
| Difference vs previous ZIP row | 841,001 | 196,838 | worse |
| Text lines `zdelta f0 .. f4` (space separated) | 1,000,349 | 196,806 | also trips the phone rule risk; avoid |

Differences from the metro figure: mean absolute difference 157 dollars, range -1,923 to +2,656, only 1.4 percent of values equal to the metro figure, so there is no entropy to win; and the metro base exists only for ZIPs in `fmr.zips` (24,949); for 9,039 more it would have to be a guessed "first METRO row" and for 4,613 a first `NCNTY` row. **Recommend not using the metro base.** Rents are non-decreasing by bedroom in all 38,601 ZIPs (0 negative successive differences), so successive-bedroom differences are non-negative. Min 0BR 430, max 4BR 7,450.

Candidate wire format and measured result (round-trip decode equals the source for every ZIP, figure and multi-area flag; real-data guard `findProblems` returns 0 problems; no 10-digit run):
```json
{
  "schema": "tran-hud-safmr", "version": 1, "fiscalYear": 2027, "effective": "2026-10-01",
  "source": {"workbook": "FY27_safmrs.xlsx"}, "notice": "...",
  "zips":  [501, 100, ...],          // ascending ZIP as number: first absolute, then positive deltas
  "rents": [910, 10, 230, 340, 300, ...],   // 5 per ZIP: 0BR, then 1BR-0BR, 2BR-1BR, ...
  "multi": [3, 1, ...]               // deltas of ZIP positions listed under more than one HUD area (10,093 entries, 5,143 B gzip)
}
```
Decode ZIP with `String(n).padStart(5,'0')` (2,338 of the 24,963 `fmr.zips` ZIPs start with 0). Without the `multi` list: 167,385 B gzip default. **Size verdict: 172,785 B gzip (default), 43 percent of the 400 KB limit. D-07: ship every ZIP.** Designated-only is not identifiable; for scale, the ZIPs that have any `METRO` row (24,867) would be 106,733 B gzip, so even the fallback would not have been needed.

### 3. County workbooks FY23 to FY27 (history)
- All five have one data sheet (sheet1) plus a `Field_Descriptions` sheet (FY24 to FY27; FY23 has one sheet). Each has 4,764 data rows. Distinct areas: FY23 2,602; FY24 2,602; FY25 2,601; FY26 2,622; FY27 2,606. 1,605 New England town rows in every year except FY26 (1,604). No area has conflicting names or rents across its rows in any year; every rent is a positive whole number; every `fips` is 10 digits.
- **Layout differences:**
  - FY24, FY25, FY26, FY27: identical header except the population column name (`pop2020`, `pop2022`, `pop2023`, `pop2024`): `stusps,state,hud_area_code,countyname,county_town_name,metro,hud_area_name,fips,pop20XX,fmr_0..fmr_4`. The current `WORKBOOK_HEADER` hard-fails on all four prior years purely because of the `pop` column name.
  - **FY23 reorders and renames**: `fips,hud_area_name,hud_area_code,countyname,county_town_name,State,state_alpha,metro,pop2020,fmr_0..fmr_4`.
  - So a prior-year reader must locate columns by name (`hud_area_code`, `hud_area_name`, `fmr_0..fmr_4`, plus `fips` for diagnostics) and ignore the rest. The current-year (FY27) strict header refusal stays as is (D-19).
- **Revised file choice:** FY26, FY25 and FY23 `_revised` workbooks were used; FY24 has no revised file. The contents give no reason to doubt the choice (all parse cleanly, identical row counts, no internal conflicts). The FY26 revised file has two truncated area names (see below), which are the only content oddity found. [VERIFIED]
- **How many current `fmr.json` areas (2,423) match a prior year on code AND name (D-12):**

| Year | Code match | Code and name match | Gap | Gap rate | All 2,606 FY27 areas, code+name |
|---|---|---|---|---|---|
| FY26 (revised) | 2,423 | 2,421 | 2 | 0.1% | 2,604 |
| FY25 (revised) | 2,304 | 2,227 | 196 | 8.1% | 2,406 |
| FY24 | 2,304 | 2,227 | 196 | 8.1% | 2,406 |
| FY23 (revised) | 2,302 | 2,225 | 198 | 8.2% | 2,404 |

  198 areas have at least one gap; 2 have no prior year at all. Name-only mismatches are real renames (`Aguadilla, PR MSA` vs `Aguadilla-Isabela, PR MSA`, `Asheville, NC MSA` vs `Asheville, NC HUD Metro FMR Area`). The two FY26 name mismatches are **truncation by HUD** at 65 characters (`...VA HUD Nonmet` for Alleghany and Rockbridge counties); strict equality (D-12) correctly makes those FY26 gaps. The `fmr.json` FY27 rents equal the FY27 workbook rents for all 2,423 areas.
- **Residual risk beyond D-12:** among areas whose code and name match, **8 (FY26), 11 (FY25), 12 (FY24), 12 (FY23)** have a different set of counties/towns than FY27 (same code and name, redrawn). D-12 as written counts those years. See Open Question 2.
- **Real `history.json` size** (2,423 areas, areas aligned to `fmr.json` order, gap = five zeros):

| Format | Raw | gzip default |
|---|---|---|
| Aligned flat, 5 years incl. FY27, `years` list | 267,090 | 90,804 |
| **Same + `codes` array (self-verifying alignment)** | ~310,000 | **102,918** |
| Keyed by area code, flat | — | 106,919 |
| Object by code, nested arrays with `null` gaps | 337,970 | 110,677 (gz9) |
| FY23-26 only as difference from FY27 (needs a separate gap mask) | 213,976 | 65,429 |

### 4. Repacked `fmr.json` (D-14)
Current file: 803,814 B raw; gzip default **156,007 B**, gzip level 9 **152,312 B**, brotli q11 95,144 B. (The "157 KB" baseline and the "about 154 KB" in the Phase 26 records are both within about 1.5 KB of these; record both measurements and the exact method in the refresh doc. GitHub Pages serving encoding is [ASSUMED] gzip; brotli would be smaller still.)

| Format (every area, ZIP, spanning ZIP kept) | Raw | gzip 9 | gzip default |
|---|---|---|---|
| **R1: `areas` as `[code,name,r0..r4]` rows; `zips` as ascending deltas; parallel `zipArea` index list; `spanZips` as deltas** | 342,884 | 87,901 | **88,444** |
| R3: R1 with areas reordered by first ZIP | 346,737 | 86,480 | 87,099 |
| R6: columnar (`codes`,`names`,`rents` flat) + deltas + idx | 337,966 | 83,818 | 84,316 |
| R2/R4: run-length of area index over sorted ZIPs | ~314,000 | ~88,700 | ~89,400 |
| R5: area-major with per-area ZIP deltas | 261,804 | 86,438 | 86,859 |
| Text lines `zdelta idx` | 346,719 | 92,183 | 92,489 |

Recommend R1 (readable, same area order as today, 43 percent smaller than the baseline in gzip bytes: 88,444 vs 156,007; 44 percent vs level 9). R6 saves 4 KB more and is not worth the readability loss. Component sizes (gzip 9): area rows 48.7 KB, ZIP deltas 10.6 KB, area index list 15.0 KB, span deltas 6.0 KB. Round trip verified: decoding R1 reproduces `zips` and `spanZips` exactly. `findProblems` on R1: 0 problems; no 10-digit run. Add `"noSmall": [indices of areas with no Small Area rows]` (4 entries in FY27). Version becomes 2.

### 5. Recommended limits (D-08), gzip level 9, decimal bytes
Measured at gzip default (Pages-like): fmr 88,444; safmr 172,785; history 102,918; total 364,147.

| File | Measured | Limit | Margin |
|---|---|---|---|
| `hud-fmr/fmr.json` | 88,444 | **100,000** | +13% (and far below the 157,000 baseline, which DATA-15 also asserts) |
| `hud-fmr/safmr.json` | 172,785 | **400,000** (D-06, locked) | 2.3x headroom, as owner chose |
| `hud-fmr/history.json` | 102,918 | **120,000** | +17% |
| Total under `apps/web/static/data/` | 364,147 | **450,000** | +24% |

Use gzip level 9 in the gate to match `assert-budget.mjs` (`gzipSync(buf, {level: 9})`); level 9 is within about 1 percent below default, and the margins cover it. Gate on bytes, state limits in the doc in KB (1 KB = 1,000 bytes here, matching how "157 KB" was quoted; say so in the code comment).

## Architecture Patterns

### System Architecture Diagram
```
 ../hud-source/ (outside repo, browser downloads, sha256 recorded in doc)
   FY28_FMRs.xlsx --+                                     existing on-file inputs
   FY28_safmrs.xlsx-+--> gen-hud-fmr.mjs (generate) <-- fmr.json (old) + history.json (old)
   tab20 county/cousub -+        |
                                 | readXlsxRows (sheet1) -> parse by rules in hud-fmr-rules.mjs
                                 | join ZIPs (existing, strict) ; safmr rows -> per-ZIP figures
                                 | roll history (drop oldest, append new year, reset identity on rename)
                                 v
                    in-memory texts for fmr / safmr / history
                                 |  full check of the SET (each file + same FY + alignment + refusals)
                                 |  any problem -> print, write nothing, exit 1
                                 v
              write *.tmp in apps/web/static/data/hud-fmr/ -> rename x3 (rollback on failure)
                                 |
        committed static files (never precached; hud-fmr/ is filtered in precache-filter.ts)
                                 |
   CI quality / pnpm verify -> fixtures:check -> gen-hud-fmr.mjs --check
        scan apps/web/static/data/** : unlisted? gz size per file? total? each file stale? same FY? valid?
                                 |
 browser: feature needs it -> lib/data/hud/{load,loadSafmr,loadHistory}.ts (fixed URL via asset(), one GET,
          memo, zod validate, decode) -> packages/core markets (pure) -> lookupSmallArea / historyRows -> Phase 30 UI
```

### Recommended structure
```
scripts/gen-hud-fmr.mjs            # generate (3 files, staged) + --check (set + size gate)
scripts/lib/hud-fmr-rules.mjs      # extend: v2 renderers/checkers, prior-year parser, history roll, DATA_LIMITS
scripts/lib/xlsx-mini.mjs          # raise MAX_CELLS / MAX_ROWS (see pitfalls)
apps/web/static/data/hud-fmr/{fmr,safmr,history}.json
apps/web/src/lib/data/hud/{load.ts,loadSafmr.ts,loadHistory.ts}   # fetch allowed only here
packages/core/src/markets/fmr.ts   # + SafmrData, lookupSmallArea, needsSafmr, historyRows (or a sibling file, same barrel)
```

### Pattern 1: Keep the in-memory `FmrData` shape, change only the wire format
`parseHudFmr` validates the v2 wire format with zod, then expands to the existing `{fiscalYear, areas:[{code,name,rent}], zips: Record<string, number>, spanZips: string[]}` (plus optional `noSmall: readonly number[]`, default `[]`). `lookupFmr`, `FmrBenchmark.svelte`, `FmrView`, `copy.ts`, `sampleFmrData` and the sample fixture then need **no change**. Decode once at load, so lookups stay O(1) (`Object.hasOwn`). `fmr.json`'s checker (`checkFmrFile`) and `parseHudFmr` stay twins: "a file the loader rejects must fail here" (comment in `hud-fmr-rules.mjs`).

### Pattern 2: Four lookup states as pure functions (D-17)
Inputs: `FmrData | null`, `SafmrData | null`, `zip`, `column`. Recommended decision table (HUD's table decides; no majority rule):

| Order | Condition | State |
|---|---|---|
| 1 | ZIP in `safmr` and listed under more than one HUD area (`multi`) | `spans` (no figure, no metro comparison) |
| 2 | ZIP in `safmr`, one HUD area | `safmr` `{fiscalYear, rentDollars, metro: {areaCode, areaName, rentDollars} \| null}`; `metro` is filled only when `fmr.zips` resolves the ZIP (never guessed otherwise) |
| 3 | ZIP not in `safmr`, `fmr.zips` resolves it to an area (covers the 13 territory ZIPs and the 14 absent ZIPs) | `metro-fmr-only` `{... area rent}` |
| 4 | everything else, including `null` data or failed fetch | `not-on-file` |

Plus `needsSafmr(fmr, zip): boolean`: false when `fmr.zips[zip]` points at an area index in `noSmall` (then the answer is `metro-fmr-only` with no fetch, D-16); true otherwise (including ZIPs `fmr` does not resolve). History: `historyRows(history, areaCode): {fiscalYear, rent: readonly number[] | null}[]`, where the stored all-zero tuple decodes to `null` (a gap), never to a figure. Reject on decode any tuple that is partially zero.

### Pattern 3: One loader shape, fixed URLs, failures resolve to "not on file"
`loadHudSafmr()` and `loadHudHistory()` mirror `loadHudFmr`: `asset('data/hud-fmr/safmr.json')`, one memoised promise, `parse` validates and decodes; unlike `loadHudFmr` (which throws), resolve `null` on any HTTP, parse or network failure and clear the memo so a later call retries. A literal constant URL guarantees no ZIP or area is ever in a request URL (DATA-13). Do not import these from any route module until Phase 30 so they stay tree-shaken; export from `lib/data/index.ts` like `loadHudFmr`.

### Anti-Patterns to Avoid
- **Concatenated ZIP strings** (`"0100102134..."`) and **space-separated digit text lines**: the `PHONE` rule flags 10-digit runs and `ddd ddd dddd` patterns. Comma-separated JSON number lists measured 0 problems. Never weaken `PHONE`.
- **Metro-base differences** in `safmr.json`: bigger and base-less for 13.6k ZIPs.
- **Keying history by index with no check**: use the `codes` array so a mismatch with `fmr.json` is detectable.
- **Writing the three files one after another with validation in between**: validate the whole set in memory before touching disk.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| xlsx reading | A new reader or a CSV export step | `xlsx-mini.mjs` `readXlsxRows` | Reads all six real workbooks directly (FY27 SAFMR 1.25 s, county files 0.1 s); capped and hardened for untrusted input |
| Invented workbook fixtures | Committed binary `.xlsx` | `scripts/lib/make-xlsx.mjs` in the test, written to a temp dir | Already how `gen-hud-fmr.test.ts` works; no binaries in git, no real HUD data in the repo |
| ZIP join | A second join for the SAFMR workbook | The existing strict `joinZips` for `fmr.json`; HUD's own table for `safmr.json` | D-17/D-18; keeps two answers for two questions |
| Staleness | A second date rule | `staleness()` / `federalFiscalYear()` in `hud-fmr-rules.mjs`, applied to each file | One rule (D-09), already tested with injected `now` |
| gzip size | `gzip-size` package | `zlib.gzipSync(buf, {level: 9})` | Same as `assert-budget.mjs`; no dependency |
| CLI parsing | A parser lib | `node:util parseArgs` (already used; `multiple: true` for repeatable flags) | |

## Runtime State Inventory

Not a rename/refactor phase, but the format bump touches stored state. Explicit answers:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | None. No Dexie row, no localStorage for FMR (D-18; the loader "stores nothing"). | None — verified by reading `load.ts` |
| Live service config | None. | None |
| OS-registered state | None. | None |
| Secrets/env vars | None. | None |
| Build artifacts | `apps/web/build-sub/`, `apps/web/build-configured/` hold copies of the v1 `fmr.json` and the old service worker; stale after the repack. They are build output (not committed) and regenerate on the next build. A browser that cached a v1 `fmr.json` is served the v2 file at the same URL on the next fetch; the loader rejects v1 (`version` literal) as "unknown" rather than misreading it. | Rebuild; no migration. Keep the `version: 2` literal in the loader so a stale cached v1 can never be read as v2. |

## Common Pitfalls

### Pitfall 1: `xlsx-mini` caps will reject the real SAFMR sheet next year
**What goes wrong:** the SAFMR sheet is 933,696 cells against `MAX_CELLS = 1_000_000` (6.6 percent headroom) and 51,873 rows against `MAX_ROWS = 100_000`; FY28 growth or a few more ZIPs trips "xlsx sheet is too large".
**How to avoid:** raise `MAX_CELLS` to about 2,500,000 and `MAX_ROWS` to 200,000 (they bound memory, not the format), update `xlsx-mini.test.ts` if it pins the numbers, and keep the test that an oversize sheet throws.
**Warning signs:** the refresh fails with "xlsx sheet is too large" on a real file.

### Pitfall 2: Strict FY27 header is wrong for older years
FY23 reorders columns and every year renames `popYYYY`. Using `parseWorkbook` on prior years fails all of them. Use a name-based prior-year parser; unreadable year -> omitted for all areas, message printed (D-13); `years` in `history.json` lists what it really holds. Never fall back to positional guessing.

### Pitfall 3: Multi-area rows are not conflicts
A ZIP appears once per HUD area. Do not treat repeated ZIPs as duplicates (that would refuse the real file). The right rule is: all rows of one ZIP must carry identical figures (true 10,093 of 10,093); disagree -> refuse. Keep the "ZIP appears twice" duplicate rule only for the output file's `zips` list (strictly increasing deltas).

### Pitfall 4: History identity on a rolled refresh
D-04 reads "the history already on file", which carries no names. Resolve it without storing names: on a roll, compare the new year's (code, name) with the (code, name) of the **old `fmr.json`** (same atomic set). Equal -> carry every stored year and gap; different or new area -> all prior years become gaps and the new year starts fresh. This is exact for D-12 because every stored year was already equal to the old identity; it is conservative only in that a year that was a gap because of a past rename stays a gap. Refuse (write nothing) when the old `fmr.json` and old `history.json` disagree on fiscal year or area codes. First-time build (this phase) uses a bootstrap path: `--history-xlsx` (repeatable) for FY23 to FY26, applying D-12 directly against the FY27 identity.

### Pitfall 5: Twin validators drift
`checkFmrFile` (script) and `parseHudFmr` (web) must accept and reject the same files; the Phase 26 comment says so. Add the same twin pair for safmr and history, and a test that parses the committed real files with both. Existing tests that hard-code v1 must change in the same plan: `load.test.ts` (its "a wrong version" case uses `version = 2`, which will become the valid one), `hud-fmr-rules.test.ts`, `gen-hud-fmr.test.ts`, the e2e `STUB_FILE` in `hud-fmr.spec.ts`, `AnalyzerFmrHarness`, `FmrBenchmark.browser.test.ts` data builders if they construct wire JSON (they construct `FmrData`, which does not change).

### Pitfall 6: Digits and the guard
The generator already refuses 10+ digit runs; the guard also scans `.json` under any `data/` folder. Keep every list comma-separated JSON. (Measured clean for all three candidates.)

### Pitfall 7: Writing three files "atomically" on Windows and POSIX
Rename is atomic per file, not across three. See Refresh section: validate everything first, write temps, then rename with rollback, and make `--check` detect any residual disagreement (same-FY rule, history `codes` equals `fmr` area codes).

### Pitfall 8: Planted-failure tests that touch the real directory
The gate must take `--data-dir <path>` (default `apps/web/static/data`) so the planted oversize and stale files live in a temp dir copy. Never plant into the real directory.

## Size and staleness gate (where it lives)

**Recommendation: inside `gen-hud-fmr.mjs --check`, backed by pure functions in `hud-fmr-rules.mjs`.**
- `pnpm fixtures:check` already runs `node scripts/gen-hud-fmr.mjs --check`; CI quality runs the same command once (`ci.yml` line 103); `pnpm verify` runs `fixtures:check`. `workflow-gate.test.ts` pins both facts and that no npm script key matches `/hud/i`. Extending `--check` keeps all of that green and adds no root script, no README table row (the pinned `fixtures:check` row text says "committed HUD Fair Market Rent file is defective or stale"; update its wording to "files" only if `readme.test.ts` allows; otherwise leave it, it is still true).
- `assert-budget.mjs` stays JS-only for the route budget. Optional (recommended, small): add `dataFileErrors(dir)` there, reusing the same limits table imported from the rules module, to assert the **built output** `<build>/data/**` (what Pages actually serves; "bundled data file" in the success criterion) on both `budget:assert` builds. It echoes the existing `payloadChunkErrors(dir)` pattern. If the planner wants the smallest change, `--check` alone satisfies DATA-14.
- `--check` behaviour (all problems collected, exit 1): (a) walk `--data-dir` recursively; any file not in `DATA_LIMITS` -> "unlisted data file"; (b) gz level 9 size per listed file over its limit -> fail; (c) total over limit -> fail; (d) each of the three files passes its own checker (schema, version, structure, 10-digit rule, guard); (e) each file's fiscal year passes `staleness()` (warning from 1 Oct, fail 60 days after for one year behind, fail at once for two or more, "future" for more than one ahead); (f) the three fiscal years are equal; (g) `history.years` ends at the fiscal year, `history.codes` equals `fmr.areas` codes in order, and last-year rents equal `fmr` rents where not a gap; (h) a listed file that is missing fails.
- A single missing-or-corrupt file must not hide the others: report per file.
- Proofs (D-10), as spawned-CLI tests over a temp copy: plant `safmr.json` content whose gzip exceeds 400,000 (valid JSON with an incompressible hex string) -> red naming the file and both sizes; remove -> green. Plant a stale `history.json` (`fiscalYear` two behind, with `--now`) -> red; remove -> green. Plant an unlisted `extra.json` -> red; remove -> green. Never read the real clock in a Vitest test (inject `--now`).

## Refresh command (D-04, D-05)

One command, extending the existing flags (the docs test pins flags to the generator source):
```
node scripts/gen-hud-fmr.mjs --xlsx ../hud-source/FY28_FMRs.xlsx --safmr-xlsx ../hud-source/FY28_safmrs.xlsx \
  --zcta-county ../hud-source/tab20_zcta520_county20_natl.txt --zcta-cousub ../hud-source/tab20_zcta520_cousub20_natl.txt --fy 2028
```
Optional `--out-dir <dir>` (default `apps/web/static/data/hud-fmr`, replacing `--out`) so tests never write into the real dir; `--history-xlsx <file>` (repeatable) for the one-time bootstrap only. Both workbook names must carry `FYyy` equal to `--fy` (existing rule, extended to the SAFMR name `FY27_safmrs.xlsx`).

Staging order (write nothing on any failure):
1. Read and validate all inputs (existence, header, FY-in-name, sha256 digests printed).
2. Build all three texts in memory; run the full set check from `--check` against them with `now` = the new effective date (as the generator does today for `fmr.json`), plus generation-only refusals: ZIP match share under 65 percent, zero matches in any New England state (D-19), SAFMR rows of one ZIP disagree, 90/110 columns not equal to `round(0.9x)`/`round(1.1x)`, `fmr`-resolved area absent from HUD's area list for that ZIP, old `fmr.json` and old `history.json` mismatch.
3. Write `fmr.json.tmp`, `safmr.json.tmp`, `history.json.tmp` in the destination dir (same volume, so rename is a replace). Re-read and re-check the temps.
4. Rename old files to `*.bak`, rename temps into place, delete backups; if any rename fails, rename backups back and exit 1. Cross-file atomicity is not available from the OS; the window is milliseconds and `--check` (same-FY plus alignment rules) detects any leftover disagreement. State this honestly in the doc.
5. Print counts, the three sizes (raw, gzip), the digests of every input (workbook, SAFMR workbook, both Census files) for the record.

`docs/HUD-FMR-REFRESH.md` is rewritten for three files: new download steps (the SAFMR workbook name `FYyy_safmrs.xlsx`, browser download), the single command, a D-03 input record table (all six workbooks, the table at the top of this brief gives names, bytes and sha256 verbatim), the new limits table, measured sizes, and the D-14 before/after figures. `scripts/hud-fmr-docs.test.ts` currently pins `--xlsx --zcta-county --zcta-cousub --fy`, `--check`, every `--flag` in the doc, Census URLs and digests, staleness dates; extend it to `--safmr-xlsx` and the new digests, and keep the "doc flags exist in generator source" test.

## Invented workbook fixtures (D-02)

Build in the test with `makeXlsx(rows)` (single sheet, rows of strings), written to a temp dir, as `gen-hud-fmr.test.ts` already does. Do not commit binaries. Shapes:
- County workbook FY27 (14 strict columns): reuse the existing `inputs()` helper (areas G1, G2, NE-xx, the sample-prefix ZIP, unresolved ZIPs).
- SAFMR workbook (18 columns, header with `\n` inside cells to mimic HUD): about 8 ZIPs: one ZIP under one `METRO` area, one under a `METRO` plus an `NCNTY` area (multi, same figures), one under a non-matching area, one ZIP in no county table (SAFMR-only), one whose rows disagree (must refuse), one with a 90 percent column off by one (must refuse), a territory-like area with no rows (`noSmall`), a sample-prefix ZIP (must not appear; the real file has none but keep the rule).
- Prior-year workbooks: FY26 same header as FY27 with `pop2023`; FY25 with a renamed area (gap), FY24 with a missing area (gap); **FY23 with the real reordered header** (proves name-based parsing); and an "unreadable" year (missing `fmr_3` column) proving D-13 (year omitted, others ship, `years` records it).
- Keep every ZIP, area and name invented (`Area one`, ZIPs `30001`...), as today; nothing real.

## Consumers touched by the format change (checklist for the plan)

| Consumer | File | Change |
|---|---|---|
| Generator | `scripts/gen-hud-fmr.mjs`, `scripts/lib/hud-fmr-rules.mjs` | v2 renderer for fmr, new safmr/history builders and checkers, prior-year parser, history roll, set check, gate, staged writes, new flags |
| xlsx reader | `scripts/lib/xlsx-mini.mjs` (+ test) | raise caps |
| `--check` | same | scans `--data-dir`, set rules |
| Core | `packages/core/src/markets/fmr.ts` (+ `fmr.test.ts`), `index.ts` barrel | `FmrData.noSmall?`, `SafmrData`, `HistoryData`, `lookupSmallArea`, `needsSafmr`, `historyRows`; existing `FmrLookup`/`lookupFmr` unchanged |
| Web loader | `apps/web/src/lib/data/hud/load.ts` (+ `load.test.ts`), new `loadSafmr.ts`, `loadHistory.ts`, `lib/data/index.ts` | v2 zod schema + expansion; two new loaders; the committed-file test reads the real file |
| Sample fixture | `apps/web/src/lib/data/fixtures/fmr.json`, `sample.ts`, `gen-fixtures.mjs` | **No change** (it feeds `sampleFmrData`, which builds the in-memory shape); no sample safmr/history needed until Phase 30 decides |
| Component | `FmrBenchmark.svelte`, `FmrView.svelte`, `copy.ts` | None (in-memory shape unchanged) |
| e2e | `apps/web/tests/e2e/hud-fmr.spec.ts` | `STUB_FILE` becomes the v2 wire shape; the "no ZIP in any URL" assertion keeps passing. New files have no UI caller yet, so DATA-13 is proven for them at the unit level (see Validation) |
| Service worker | `apps/web/src/lib/precache-filter.ts` (+ test, `service-worker-guard.test.ts`) | Dir filter `/hud-fmr/` already excludes the new files; add `safmr.json` and `history.json` rows to the tests; update the size comment |
| Docs | `docs/HUD-FMR-REFRESH.md`, `scripts/hud-fmr-docs.test.ts` | Rewrite for three files |
| Trust page | `apps/web/src/lib/content/trust/claims.ts` `HUD_FILE_ROW` (`seeIt: Filter ... "fmr.json"`), `trust-claims.test.ts` | Leave until Phase 30 makes the new files reachable; note for Phase 30 |
| CI / verify | `ci.yml`, `package.json fixtures:check`, `workflow-gate.test.ts` | No change if the gate stays in `--check` |
| Lanes | `tooling/vitest/lanes.ts` (serial lane lists `gen-hud-fmr.test.ts` as heavy) | The new spawned-CLI tests are slower (SAFMR sized fixtures stay tiny; only the real-file tests are heavy); keep tests small |
| Guard | `scripts/guard-real-data.mjs` | Real files must pass; verified for all three candidates |
| Prettier | `.prettierignore` already lists `apps/web/static/data/hud-fmr/` | None; never run Prettier on the files |

## Code Examples

### Reading the SAFMR workbook with the existing reader (verified to work)
```js
// Source: scripts/lib/xlsx-mini.mjs (repo), run on FY27_safmrs.xlsx: 51,873 rows, 933,696 cells, 1.25 s
import { readXlsxRows } from './lib/xlsx-mini.mjs';
const rows = readXlsxRows(readFileSync(path));
const header = rows[0].map((h) => h.replace(/\s+/g, ' ').trim());
// pin the 18-name list, then: zip=r[0], code=r[1], name=r[2], figure(b)=r[3+3*b]
```

### Wire decode (all three files use the same delta idiom)
```ts
// zips: first value absolute, then positive deltas; pad to 5 digits (2,338 real ZIPs start with 0)
let acc = 0;
const zips = wire.zips.map((d) => String((acc += d)).padStart(5, '0'));
// rents: per ZIP [0BR, 1BR-0BR, ...] -> absolute
const rent = (i: number) => { let a = 0; return [0,1,2,3,4].map((c) => (a += wire.rents[i*5 + c])); };
```

### Prior-year parse by column name (D-13)
```js
const need = ['hud_area_code', 'hud_area_name', 'fmr_0', 'fmr_1', 'fmr_2', 'fmr_3', 'fmr_4'];
const at = Object.fromEntries(need.map((n) => [n, header.indexOf(n)]));
if (Object.values(at).some((i) => i < 0)) throw new Error(`FY${fy}: missing column ${...}`); // caller drops the year, prints why
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SAFMR only for metros | HUD publishes SAFMRs for metro and non-metro areas | FY2025 [CITED: search summary] | The workbook has 1,951 `NCNTY` areas; a ZIP can have a figure with no designated metro |
| SAFMR sheet with 90/110 columns | Same, but derivable exactly | FY27 file | Safe to drop (verified lossless) |

**Deprecated/outdated:** the milestone estimate "about 250 KB" for `safmr.json` (real: 173 KB with all ZIPs); the "drop the whole area" default for history (replaced by D-12 per-year gaps).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | GitHub Pages serves these JSON files gzip-compressed (not brotli), so the gzip figures are the transfer sizes | Measured Facts 4 | Real transfer would be smaller (brotli measured 95 KB for v1), so the gate is conservative; no harm |
| A2 | HUD's mandatory-SAFMR list is the 65-metro PDF (24 + 41) and non-metro SAFMRs began in FY2025 | Measured Facts 1 | Only affects Phase 30 copy and the unused designated fallback; not fetched or verified from the PDF |
| A3 | The "157 KB v1.3 baseline" equals the v1 file at gzip default (156,007 B) rounded up | Measured Facts 4 | If measured differently, still true that 88 KB is below any plausible reading |
| A4 | Whether `spans` (HUD lists the ZIP under more than one area) should withhold the Small Area figure | Pattern 2, Open Question 1 | Wrong choice either hides a valid figure or shows it against an ambiguous metro; the file stores the multi-area flag so Phase 30 can flip it without a data change |
| A5 | Replacing D-16's metro-base differences with successive-bedroom differences is acceptable to the owner | Measured Facts 2 | Needs owner confirmation; the literal D-16 form is 18 to 30 percent larger and still fits |

## Open Questions (RESOLVED)

All four are settled in 29-CONTEXT.md: item 1 by D-24, item 2 by D-23, item 3 by D-22, item 4 by D-16 (flag kept).

1. **What does `spans` mean now that HUD's figures are identical across a ZIP's areas?**
   - Known: 10,093 ZIPs list 2 to 6 areas with one set of figures; the Census join says 8,796 span and HUD's table says about 1,580 of the two sets disagree.
   - Unclear: whether a user should see the one HUD figure with no metro comparison, or nothing.
   - Recommendation: implement D-17 as written (`spans` carries no figure), keep the per-ZIP multi-area list in `safmr.json` (5 KB gzip), and put the choice to the owner or discuss-phase for Phase 30 copy.
2. **Should D-12 also require the same county/town set?** Measured 8 to 12 areas per prior year are same code and name but redrawn. Recommendation: accept D-12 as written (no extra storage), but let the bootstrap generator count and print these per year so the owner sees the number; adding a rule needs an owner decision.
3. **D-16 deviation (A5).** Recommendation: ask the owner once; default to the measured-better encoding.
4. **Level of `noSmall` in `fmr.json`:** only 4 of 2,423 areas (13 ZIPs) benefit in FY27, so the flag spares almost no fetches today. Keep it (locked, 10 bytes) but do not expect it to change traffic; Phase 30 should still fetch for the ~13,650 ZIPs `fmr.json` cannot resolve.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | generator, gate, tests | ✓ | 24.18.0 | — |
| pnpm | `fixtures:check`, tests | ✓ (repo pinned) | 12.x | — |
| Six HUD workbooks in `../hud-source/` | real generation (D-02) | ✓ | sha256 as in the brief | invented fixtures (already the plan for tests) |
| Census tab20 files in `../hud-source/` | `fmr.json` regeneration | ✓ | digests in the existing doc | — |
| huduser.gov scripted fetch | — | ✗ (blocked by design) | — | browser download only; the generator never downloads |

**Missing dependencies with no fallback:** none. Phase must regenerate `fmr.json` v2 from the same FY27 workbook plus the two Census files, so those files must remain in `../hud-source/` during execution.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (projects incl. `scripts`, core node project, web browser project); Playwright 1.65.1 for e2e |
| Config file | `scripts/vitest.config.ts`, `scripts/vitest.serial.config.ts`, `tooling/vitest/lanes.ts` |
| Quick run command | `pnpm vitest run scripts/lib/hud-fmr-rules.test.ts scripts/hud-fmr-docs.test.ts packages/core/src/markets/fmr.test.ts apps/web/src/lib/data/hud` (adjust to the lane that owns each file) |
| Full suite command | `pnpm test:unit` then `pnpm fixtures:check`; phase gate `pnpm verify` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DATA-13 | Loader URL is the fixed constant for each new file; no ZIP/area in any URL; failure resolves `null` | unit (fake fetch) | `pnpm vitest run apps/web/src/lib/data/hud` | ❌ Wave 0 (`loadSafmr.test.ts`, `loadHistory.test.ts`) |
| DATA-13 | `hud-fmr/` (all three) never precached | unit | `pnpm vitest run apps/web/src/lib/precache-filter.test.ts scripts/service-worker-guard.test.ts` | ✅ extend |
| DATA-13 | New files built into `build*/data/hud-fmr/` | smoke after build | `node -e` existence check in the `dataFileErrors` helper | ❌ Wave 0 |
| DATA-13 | Existing e2e (one `fmr.json` GET, no ZIP in URL) still green on v2 stub | e2e | `pnpm --filter web exec playwright test hud-fmr.spec.ts` | ✅ update stub |
| DATA-14 | Planted oversize file fails then passes; planted stale fails then passes; unlisted fails; mixed FY fails; alignment fails | spawned CLI over temp copy | `pnpm vitest run scripts/gen-hud-fmr.test.ts` | ✅ extend |
| DATA-14 | One command writes all three or none (inject a failing rule, assert no file changed; inject rename failure, assert rollback) | spawned CLI | same | ❌ Wave 0 |
| DATA-14 | Doc pins the command, flags, digests, limits | text oracle | `pnpm vitest run scripts/hud-fmr-docs.test.ts` | ✅ extend |
| DATA-14 | Real committed files pass the gate | CLI | `node scripts/gen-hud-fmr.mjs --check` | ✅ |
| DATA-15 | Real `fmr.json` gz level 9 and default < 157,000 and recorded in doc | CLI/test | `--check` reports the figure; doc test pins the recorded number | ❌ Wave 0 |
| D-12/D-13 | Gap on code or name difference; unreadable year omitted, `years` lists survivors | rules unit + CLI | `pnpm vitest run scripts/lib/hud-fmr-rules.test.ts` | ✅ extend |
| D-17 | Four states, `needsSafmr`, history gap decode, failed-load -> `not-on-file` | core unit | `pnpm vitest run packages/core/src/markets/fmr.test.ts` | ✅ extend |
| D-19 | Refusals still fire (65 percent, New England zero, 10-digit run) | CLI | `pnpm vitest run scripts/gen-hud-fmr.test.ts` | ✅ |
| Round trip | Decode(real file) equals source rows (every ZIP, figure, multi flag) | real-file test over committed JSON | web loader test "the committed file" pattern | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** the quick command for the touched file group.
- **Per wave merge:** `pnpm test:unit` and `node scripts/gen-hud-fmr.mjs --check`.
- **Phase gate:** `pnpm verify` green (includes `fixtures:check`, `guard`, `budget:assert`, `test:e2e`).
- Mutation-prove the guards (project habit): plant an oversize file, a stale file, an unlisted file, a mixed-year set, and a corrupted rename; each red, then green after removal. Mutation-check the new per-ZIP figure-agreement refusal and the 90/110 derivation refusal too.

### Wave 0 Gaps
- [ ] `apps/web/src/lib/data/hud/loadSafmr.test.ts`, `loadHistory.test.ts` — DATA-13
- [ ] Fixtures-as-code helpers for the SAFMR and prior-year workbooks in the test (via `makeXlsx`) — D-02
- [ ] Extend `gen-hud-fmr.test.ts` (set check, gate, staging/rollback) and `hud-fmr-rules.test.ts`
- [ ] No framework install needed.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Workbooks are untrusted: `xlsx-mini` caps (entry size, rows, cells, columns), strict header pins, per-cell numeric regex; web loaders validate the wire format with zod before use; all failures resolve "not on file" |
| V6 Cryptography | no (sha256 recorded for provenance only, via `node:crypto`) | — |
| V12 Files and Resources | yes | Output limited to the three listed paths; temp files in the destination dir; no path from workbook data is ever used as a filesystem path |
| V14 Config / supply chain | yes | No new dependency; no new CSP host; `connect-src 'self'` unchanged |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Zip bomb / oversized sheet in a downloaded workbook | DoS | Existing `maxOutputLength`, `usize` check, row/cell caps (raise, do not remove) |
| Malformed or poisoned data file served to the app | Tampering | zod schema, `version` literal, index range checks, all-or-nothing decode; a bad file reads as unknown, never a figure |
| Stale or mixed-year data presented as current | Repudiation/Info | Same-FY rule, staleness gate, loader `fiscalYear` carried into every lookup result |
| Real-looking phone/PII pattern in committed data | Info disclosure | Real-data guard unchanged; comma-separated lists only |
| Request URL leaking a ZIP or area | Info disclosure | Constant URLs through `asset()`; unit test asserts the exact string |
| Partial refresh leaving files disagreeing | Integrity | Validate set in memory, staged rename with rollback, `--check` same-FY and alignment rules |

## Sources

### Primary (HIGH confidence)
- Measured today on `../hud-source/*.xlsx` and the committed `apps/web/static/data/hud-fmr/fmr.json` with Node 24.18 `zlib`, `scripts/lib/xlsx-mini.mjs`, `scripts/lib/real-data-rules.mjs` (scratch scripts outside the repo).
- Repo files read: `scripts/gen-hud-fmr.mjs`, `scripts/lib/hud-fmr-rules.mjs`, `scripts/lib/xlsx-mini.mjs`, `scripts/lib/make-xlsx.mjs`, `scripts/assert-budget.mjs`, `packages/core/src/markets/fmr.ts`, `apps/web/src/lib/data/hud/{load,sample}.ts`, `precache-filter.ts`, `docs/HUD-FMR-REFRESH.md`, `scripts/hud-fmr-docs.test.ts`, `scripts/gen-hud-fmr.test.ts`, `scripts/workflow-gate.test.ts`, `eslint.config.js`, `.github/workflows/ci.yml`, `package.json`.

### Secondary (MEDIUM confidence)
- Web search summaries of HUD documents (not fetched; huduser blocks scripts): Federal Register FY2026/FY2027 FMR notices and the HUD designated SAFMR areas list (`https://www.huduser.gov/portal/datasets/fmr/fmr2025/designated-safmr-areas.pdf`, `https://www.hud.gov/sites/dfiles/PA/documents/List_Required_Metropolitan_Areas.pdf`, `https://www.huduser.gov/portal/datasets/fmr/FY26-Public-SAFMR-Methodology.docx`).

### Tertiary (LOW confidence)
- None used.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; reader verified on all real files.
- Architecture and formats: HIGH — every size measured and every decode round-tripped.
- Pitfalls: HIGH for the measured ones (caps, header differences, multi-area rows, phone rule); MEDIUM for the rename-staging design (not exercised yet).
- HUD policy context (designated list, non-metro SAFMR since FY2025): MEDIUM.

**Research date:** 2026-12-24
**Valid until:** until HUD publishes FY28 (about 2027-08/09); file layouts and counts above are FY27-specific.
