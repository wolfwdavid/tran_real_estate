# Phase 26: HUD Fair Market Rent - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning

<domain>
## Phase Boundary

A user sees the HUD Fair Market Rent (FMR) for an area and bedroom count as a separate, caveated benchmark line beside the RentCast rent estimate, on the renter fair-rent check and under the investor analyzer's rent estimate. The figures come from a static same-origin file: no call to HUD or any third party, no token, no RentCast call. Sample mode shows invented figures for the invented metros. A check fails the build when the bundled file's fiscal year is stale, and the yearly refresh is one documented command. Covers DATA-06, DATA-07, DATA-08 and DATA-09. No new dependency, no new route, no Dexie change.

Out of scope: Small Area FMR by ZIP (DATA-V2-01); FMR history and FMR in the Market Snapshot report (DATA-V2-02); live HUD API calls or a HUD token field; any "fair rent", "market rent", "overpriced" or "bargain" label; prefilling rent from FMR; filtering or ranking listings by voucher status; FMR in the owned portfolio, the memo or print views.

</domain>

<decisions>
## Implementation Decisions

### Where the line appears
- **D-01:** The HUD line appears in two places: the renter fair-rent check (both the rent estimate result and the ZIP median result) and under the investor analyzer's rent estimate. Nowhere else in this phase.
- **D-02:** The line shows as soon as a ZIP and a bedroom count are known. It does not need a RentCast estimate on screen and does not need a key. It costs 0 calls, so a keyless visitor outside sample mode still sees it.

### Side by side, no difference
- **D-03:** When both numbers are on screen, only the two numbers show. No dollar difference, no percent, no colour, no arrow, no ordering by size. The HUD figure never changes the fair-rent verdict, the analyzer inputs or any other figure.
- **D-04:** The line carries a full label and its own tag. Shape: "HUD Fair Market Rent, FY2027, Tulsa metro area, 2 bedrooms: $1,180 a month including utilities", with a "HUD benchmark" tag in place of the RentCast or Sample tag. Fiscal year, area name and bedroom count are on the line itself, not hidden in the note.

### The caveat
- **D-05:** One always-visible short line sits with the figure (shape: "A government benchmark for voucher programs, not a market rent.") plus a "What is this?" control that opens the fuller note.
- **D-06:** The opened note covers, in this order: (1) the figure is about the 40th percentile of gross rents, set by HUD for voucher programs, and is not a market rent, a price limit or an offer; (2) it includes utilities, while an asking rent usually does not; (3) for voucher holders, the local housing authority sets the payment standard and decides what qualifies; (4) an ordinary link to HUD's Fair Market Rent page; (5) a line saying the site is not affiliated with or endorsed by HUD (research confirms HUD's required wording).
- **D-07:** No voucher filtering, ranking or steering anywhere. The housing-authority sentence is information only.

### Missing or unclear cases
- **D-08:** Five or more bedrooms: no number. The line says HUD publishes figures up to 4 bedrooms (shape: "HUD publishes Fair Market Rents up to 4 bedrooms."). Nothing is extrapolated and the 4-bedroom figure is not substituted.
- **D-09:** No single HUD area matched (unknown ZIP, or a ZIP that spans several HUD areas), or the file fails to load: one short line (shape: "No HUD Fair Market Rent on file for this ZIP."). Never a guess, never another area's number, never one line per candidate area.

### Carried forward (decided before this discussion)
- **D-10:** Static same-origin data only. The live HUD API is rejected (needs a token, sends no CORS headers; probed 2026-12-09). No new CSP host, no sixth provider key; the CSP host oracle stays unchanged.
- **D-11:** The loader sits outside the RentCast gateway: no ledger row, no call-meter change, no Dexie row. HUD values get their own provenance type, never the `rentcast` or `sample` chip.
- **D-12:** Sample mode shows invented FMR figures for the invented metros, badged as sample data. Real HUD numbers never appear beside a fictional metro, and invented numbers never appear beside a real ZIP.
- **D-13:** Bedroom mapping, fiscal-year labelling and the lookup key are pure functions in `packages/core` (`markets/fmr`); Svelte components only render.
- **D-14:** The data is fetched, not imported into JS, so it does not count against the 60 KB route budget. The service worker must not precache it.
- **D-15:** A generator script with a `--check` mode, run yearly by the owner; the fiscal-year staleness check fails the build. Prefer extending an existing `verify` step over adding a new root script (README commands table and `readme.test.ts` are pinned).
- **D-16:** Copy rules: write "HUD Fair Market Rent" and "benchmark"; never "fair market value", "market value", "appraised", "fair rent", "overpriced" or "bargain". The banned-terms gates cover the new copy. Light theme only.
- **D-17:** No new npm dependency. Integer cents or whole dollars as the data provides; no rounding that invents precision.

### Settled after research (2026-12-17, owner-approved)
- **D-18:** A ZIP matches only when every county (or New England town) it touches resolves to one HUD area. No majority or population-weighted rule. About 74% of ZIPs match; a ZIP spanning two or more HUD areas shows the "not on file" line, worded so it says the ZIP spans more than one HUD area (shape: "No single HUD Fair Market Rent for this ZIP: it spans more than one HUD area."). A ZIP that is simply unknown keeps the D-09 wording.
- **D-19:** FY2027 ships (published 2026-09-01, effective 2026-10-01). The source is HUD's "County Level Data" workbook, downloaded in a real browser because huduser.gov blocks scripted requests; the generator reads that local file. One committed file, `static/data/hud-fmr/fmr.json`, not ZIP3 shards (a shard URL would reveal the first three digits of the user's ZIP).
- **D-20:** With sample data on, a real ZIP shows its real HUD figure with the "HUD benchmark" tag. Invented figures show only for the invented sample ZIPs, badged as sample data, and the sample label never says "HUD". This refines D-12.
- **D-21:** HUD's area name is shown unchanged (shape: "Tulsa, OK HUD Metro FMR Area"). This replaces the tidied name in the D-04 shape.
- **D-22:** [informational] Defaults taken from research, to be listed for owner acceptance at UAT: one card-level HUD block in the renter fair-rent check (covers both results in D-01); a 60-day grace period after 1 October before a one-year-old file fails the build; the generator fails below a 65% ZIP match rate or zero matches in any state; non-endorsement wording "This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User."; the trust page's count of folders that may call `fetch` changes from four to five.

- **D-23:** [informational] The FY2027 workbook was downloaded on 2026-12-17 through the owner's browser and is kept outside the repo at `../hud-source/FY27_FMRs.xlsx` (375,708 bytes, never committed). Verified layout of sheet 1: 4,764 data rows, header `stusps, state, hud_area_code, countyname, county_town_name, metro, hud_area_name, fips, pop2024, fmr_0, fmr_1, fmr_2, fmr_3, fmr_4`. `fips` is 10 digits: 2 state + 3 county + 5 county-subdivision (`99999` outside New England). New England rows carry the town in `county_town_name` (example: `CT, 09, METRO25540M25540, Capitol Planning Region, Andover town, ..., 0911001080`). Rents are whole dollars. Example row: `OK, 40, METRO46140M46140, Tulsa County, , 1, Tulsa, OK HUD Metro FMR Area, 4014399999, 680794, 947, 1007, 1229, 1611, 1882`. This confirms research assumption A1. The generator takes the workbook path as an argument; the 10-digit `fips` must never be written into the committed JSON (it trips the real-data guard's phone rule).

### Claude's Discretion
- The join from a listing or ZIP to a HUD area (ZIP shards with a build-time crosswalk, county name plus state, or both), after research. Any ambiguity resolves to D-09.
- Whether the data file is committed (as documented public federal data, with source and fiscal year in a header) or generated at deploy, depending on HUD's terms.
- File shape, shard size and count, and in-memory memoization.
- Which fiscal year ships (FY2026 or FY2027), from what HUD has published, and the exact staleness rule.
- Where the yearly refresh command is documented, and the exact wording of every label, note, tag and "not available" line.
- What shows while the file is loading (nothing, or a quiet placeholder) so the layout does not jump.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/ROADMAP.md` § Phase 26 — goal, four success criteria, the research note
- `.planning/REQUIREMENTS.md` — DATA-06 to DATA-09, deferred DATA-V2-01 and DATA-V2-02, and the Out of Scope rows on live HUD calls and HUD labelling

### Milestone research
- `.planning/research/SUMMARY.md` — HUD decisions, open questions 4 and 5, confidence table
- `.planning/research/ARCHITECTURE.md` § 8 "HUD Fair Market Rent benchmarks" and row H8 — join-key problem, service-worker precache gotcha, ESLint fetch allowlist, fixture rules, UI placement
- `.planning/research/FEATURES.md` § 8 — what FMR is, table stakes, anti-features
- `.planning/research/PITFALLS.md` Pitfalls 12, 13, 14, 15 and 30 — CORS and token, apples to oranges, stale year and crosswalk, size, provenance

### Project rules and conventions
- `CLAUDE.md` § Research Reconciliation Overrides — routing, brand and copy rules, data hygiene, commit rules
- `.planning/phases/25-owned-portfolio/25-CONTEXT.md` and `.planning/phases/24-investor-sensitivity-sliders/24-CONTEXT.md` — most recent investor decisions and conventions
- `.planning/phases/24-investor-sensitivity-sliders/24-UI-SPEC.md` — most recent UI contract touching the analyzer

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/src/lib/features/renter/fair-rent/`: `FairRentCheck.svelte`, `RentEstimateResult.svelte`, `RentEstimateTier.svelte`, `ZipMedianResult.svelte` — renter placement.
- `apps/web/src/lib/features/investor/analyzer/`: `EstimateResult.svelte` under `AutofillButton` — investor placement.
- `ProvenanceChip` and the `Provenance` type — pattern for the tag; HUD gets its own type instead of widening the existing source union (the shortlist zod enum pins `['rentcast','sample']`).
- `scripts/gen-fixtures.mjs` with `--check`, and `fixtures:check` in the `verify` chain — shape to copy for the HUD generator and the staleness gate.
- `scripts/lib/real-data-rules.mjs` (`SAMPLE_ZIP3`: 742, 702, 858) — sample ZIP prefixes route to the synthetic fixture.

### Established Patterns
- Decision logic is pure in `packages/core` with an injected `now`; Svelte components only render.
- `fetch` is allowed only in listed folders (`eslint.config.js`); a new `lib/data/hud` entry needs an `eslint-rules.test.ts` case.
- `service-worker/index.ts` precaches every file under `static/`; `lib/precache-filter.ts` `isPrecacheable` is the exclusion point (unit-tested).
- New test files must be placed in the right vitest lane (`tooling/vitest/lanes.ts`, checked by `scripts/test-lanes.test.ts`).
- The domain `Listing` carries `zipCode`, `city`, `state` but no county or FIPS; `listingSchema` has a nullish `county` name that the mapper drops.

### Integration Points
- New `packages/core/src/markets/fmr.ts`, `apps/web/src/lib/data/hud/`, a shared `FmrBenchmark` component, `apps/web/static/data/hud-fmr/`, `scripts/gen-hud-fmr.mjs`.
- `eslint.config.js` fetch allowlist, `lib/precache-filter.ts`, the fixture set (`fixtures/*.json`, `FixtureSet`, `meta.json` counts).
- Banned-terms scopes (`RENTER_BANNED`, `INVESTOR_BANNED`), the CSP host oracle (must not change), the JS budget oracle, the data-coverage and privacy/trust pages if their wording about data sources needs a HUD line.

</code_context>

<specifics>
## Specific Ideas

- Line shape: "HUD Fair Market Rent, FY2027, Tulsa metro area, 2 bedrooms: $1,180 a month including utilities".
- Always-visible caveat shape: "A government benchmark for voucher programs, not a market rent."
- Five or more bedrooms shape: "HUD publishes Fair Market Rents up to 4 bedrooms."
- No match shape: "No HUD Fair Market Rent on file for this ZIP."

</specifics>

<deferred>
## Deferred Ideas

- A plain dollar difference between the estimate and the HUD figure: declined, reads as a score.
- One line per HUD area for a ZIP that spans several: declined for this phase.
- Small Area FMR by ZIP (DATA-V2-01); FMR history and FMR in the Market Snapshot report (DATA-V2-02).
- FMR on owned-portfolio cards.

</deferred>

---

*Phase: 26-hud-fair-market-rent*
*Context gathered: 2026-12-16*
