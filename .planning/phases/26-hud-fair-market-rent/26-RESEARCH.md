# Phase 26: HUD Fair Market Rent - Research

**Researched:** 2026-12-16
**Domain:** Static federal benchmark data (generator script, one same-origin JSON asset, a shared caveated line in two portals, build gates)
**Confidence:** HIGH on repo gates and on what the live sources contain; MEDIUM on HUD terms (HUD pages are behind a WAF; read through an archive mirror); LOW on the exact column names of HUD's FY2027 workbook and on population-weighted ZIP coverage

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Where the line appears**
- **D-01:** The HUD line appears in two places: the renter fair-rent check (both the rent estimate result and the ZIP median result) and under the investor analyzer's rent estimate. Nowhere else in this phase.
- **D-02:** The line shows as soon as a ZIP and a bedroom count are known. It does not need a RentCast estimate on screen and does not need a key. It costs 0 calls, so a keyless visitor outside sample mode still sees it.

**Side by side, no difference**
- **D-03:** When both numbers are on screen, only the two numbers show. No dollar difference, no percent, no colour, no arrow, no ordering by size. The HUD figure never changes the fair-rent verdict, the analyzer inputs or any other figure.
- **D-04:** The line carries a full label and its own tag. Shape: "HUD Fair Market Rent, FY2027, Tulsa metro area, 2 bedrooms: $1,180 a month including utilities", with a "HUD benchmark" tag in place of the RentCast or Sample tag. Fiscal year, area name and bedroom count are on the line itself, not hidden in the note.

**The caveat**
- **D-05:** One always-visible short line sits with the figure (shape: "A government benchmark for voucher programs, not a market rent.") plus a "What is this?" control that opens the fuller note.
- **D-06:** The opened note covers, in this order: (1) the figure is about the 40th percentile of gross rents, set by HUD for voucher programs, and is not a market rent, a price limit or an offer; (2) it includes utilities, while an asking rent usually does not; (3) for voucher holders, the local housing authority sets the payment standard and decides what qualifies; (4) an ordinary link to HUD's Fair Market Rent page; (5) a line saying the site is not affiliated with or endorsed by HUD (research confirms HUD's required wording).
- **D-07:** No voucher filtering, ranking or steering anywhere. The housing-authority sentence is information only.

**Missing or unclear cases**
- **D-08:** Five or more bedrooms: no number. The line says HUD publishes figures up to 4 bedrooms (shape: "HUD publishes Fair Market Rents up to 4 bedrooms."). Nothing is extrapolated and the 4-bedroom figure is not substituted.
- **D-09:** No single HUD area matched (unknown ZIP, or a ZIP that spans several HUD areas), or the file fails to load: one short line (shape: "No HUD Fair Market Rent on file for this ZIP."). Never a guess, never another area's number, never one line per candidate area.

**Carried forward (decided before this discussion)**
- **D-10:** Static same-origin data only. The live HUD API is rejected (needs a token, sends no CORS headers; probed 2026-12-09). No new CSP host, no sixth provider key; the CSP host oracle stays unchanged.
- **D-11:** The loader sits outside the RentCast gateway: no ledger row, no call-meter change, no Dexie row. HUD values get their own provenance type, never the `rentcast` or `sample` chip.
- **D-12:** Sample mode shows invented FMR figures for the invented metros, badged as sample data. Real HUD numbers never appear beside a fictional metro, and invented numbers never appear beside a real ZIP.
- **D-13:** Bedroom mapping, fiscal-year labelling and the lookup key are pure functions in `packages/core` (`markets/fmr`); Svelte components only render.
- **D-14:** The data is fetched, not imported into JS, so it does not count against the 60 KB route budget. The service worker must not precache it.
- **D-15:** A generator script with a `--check` mode, run yearly by the owner; the fiscal-year staleness check fails the build. Prefer extending an existing `verify` step over adding a new root script (README commands table and `readme.test.ts` are pinned).
- **D-16:** Copy rules: write "HUD Fair Market Rent" and "benchmark"; never "fair market value", "market value", "appraised", "fair rent", "overpriced" or "bargain". The banned-terms gates cover the new copy. Light theme only.
- **D-17:** No new npm dependency. Integer cents or whole dollars as the data provides; no rounding that invents precision.

### Claude's Discretion
- The join from a listing or ZIP to a HUD area (ZIP shards with a build-time crosswalk, county name plus state, or both), after research. Any ambiguity resolves to D-09.
- Whether the data file is committed (as documented public federal data, with source and fiscal year in a header) or generated at deploy, depending on HUD's terms.
- File shape, shard size and count, and in-memory memoization.
- Which fiscal year ships (FY2026 or FY2027), from what HUD has published, and the exact staleness rule.
- Where the yearly refresh command is documented, and the exact wording of every label, note, tag and "not available" line.
- What shows while the file is loading (nothing, or a quiet placeholder) so the layout does not jump.

### Deferred Ideas (OUT OF SCOPE)
- A plain dollar difference between the estimate and the HUD figure: declined, reads as a score.
- One line per HUD area for a ZIP that spans several: declined for this phase.
- Small Area FMR by ZIP (DATA-V2-01); FMR history and FMR in the Market Snapshot report (DATA-V2-02).
- FMR on owned-portfolio cards.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DATA-06 | HUD FMR for the listing's area and bedroom count beside the RentCast estimate, separately labelled with fiscal year and area, never merged or scored | Q3 (ZIP to area join), Q7 (placement), Q8 (tag), `markets/fmr` pure functions, Validation rows V-06a..e |
| DATA-07 | User can open a caveat: 40th-percentile gross rent benchmark for voucher programs, not a market rent | Q1 (verified definition from the FY2027 Federal Register notice), Q7 (native `<details>`), wording in Code Examples |
| DATA-08 | Static same-origin file, no runtime third-party call, no token, no RentCast call; sample mode shows invented figures | Q4 (one file), Q5 (committed), Q6 (ESLint, precache, CSP), Q9 (sample routing), fixture `fmr.json` |
| DATA-09 | A check fails the build when the file's fiscal year is stale; yearly refresh is one documented command | Q2 (rule and dates), `gen-hud-fmr.mjs --check` wired into `fixtures:check` and the CI quality job, `docs/HUD-FMR-REFRESH.md` |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Static site on GitHub Pages, no backend, no new infrastructure; secrets never committed; public repo. No token of any kind for this phase.
- Prerender every route, no dynamic `[param]` routes, `trailingSlash: 'always'`; internal links through `resolve()`; static files through `asset()` from `$app/paths` (Kit 3: `base` no longer exists, see the test stub at `apps/web/src/lib/testing/app-paths.stub.ts`).
- Brand and copy: public name "Tran Real Estate Tools"; copy never implies brokerage, appraisal or advice. Banned-terms gate covers `.svelte`, `.ts`, `.js`, `.md` under the listed scopes (JSON is not scanned).
- Data hygiene: never commit real RentCast responses or CoStar-derived data. HUD and Census figures are neither; they are public federal data (Q5).
- Commits: message describes the change only; no AI mention, no Co-Authored-By trailer (owner's global rule beats the harness reminder); each push needs owner approval; run GSD from inside the repo; plain `pnpm`; no new npm dependency; light theme only.
- Do not run the full suite with a single file and call it green (Phase 14 lesson in the milestone research); update every pinned fact in the same commit.

## Summary

HUD published the FY2027 Fair Market Rents on 2026-09-01 (91 FR 56156, effective 2026-10-01), so on 2026-12-16 the current federal fiscal year is FY2027 and FY2027 is what must ship. The tokenless machine-readable source the milestone research relied on, HUD's public ArcGIS `Fair_Market_Rents` feature service, still holds FY2026 data (last data edit 2025-09-30, 2,622 areas, no fiscal-year, state, county or metro-code field, polygon geometry only). It cannot supply FY2027, and it cannot supply a county join either. The FY2027 county-level workbook (`FY27_FMRs.xlsx`) is on HUD USER, which answers every scripted request with an empty HTTP 202 WAF challenge, so it must be downloaded once a year in a browser and handed to the generator. That is the one hard dependency of this phase and an owner action (Open Question 1).

The ZIP-to-area join is buildable without any token: Census 2020 ZCTA-to-county and ZCTA-to-county-subdivision relationship files are public, tokenless, 6.8 MB and 16 MB. A ZIP is matched only when every county (every town, in New England) it touches resolves to one HUD area; anything else is omitted, which is exactly D-09. Measured against the FY2026 polygons, 24,912 of 33,791 ZCTAs (73.7%) match cleanly, 8,799 span two or more HUD areas and are omitted, and about 80 do not resolve. The result is one 504 KB raw / 125 KB gzipped JSON file (not shards: one file keeps the visitor's ZIP on their device, which the milestone research already promised the privacy and trust pages). It is committed, because HUD's data is a US Government work with no redistribution licence and its only attribution clause (API terms) is a non-endorsement notice that the site will display.

**Primary recommendation:** Ship FY2027 as one committed `apps/web/static/data/hud-fmr/fmr.json` built by `scripts/gen-hud-fmr.mjs` from the owner-downloaded HUD county workbook (as CSV) plus two Census relationship files; fetch it lazily with `asset()` from a new `lib/data/hud` folder re-exported through the `#lib/data` barrel; render one shared `features/shared/fmr/FmrBenchmark.svelte` (props `zip`, `bedrooms`, `sample`) at card level in `FairRentCheck` and in the analyzer's rent slot; gate staleness with `gen-hud-fmr.mjs --check` chained into `fixtures:check` plus one extra CI step.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Source download, ZIP-to-area join, file emit, staleness `--check` | Build-time / owner desk (Node script) | CI (check only) | No runtime HUD call, no token; WAF forces a manual download |
| FMR data hosting | CDN / Static (`static/data/hud-fmr/fmr.json`) | — | Same-origin GET, `connect-src 'self'` already allows it |
| Bedroom mapping, FY label, ZIP extraction from address text, area lookup, source routing | Pure core (`packages/core/src/markets/fmr.ts`) | — | D-13: logic is pure and testable; components only render |
| Fetch + parse + validate + memoize | Browser data adapter (`apps/web/src/lib/data/hud/`) | — | The one new `fetch` site; outside the RentCast gateway (D-11) |
| Sample FMR figures | Committed synthetic fixture (`lib/data/fixtures/fmr.json`) | Generator `gen-fixtures.mjs` | Same rules as every sample fixture (D-12) |
| Rendering line, tag, caveat | Browser UI (`features/shared/fmr/FmrBenchmark.svelte`) | Portals pass props | One component for two portals without breaking portal boundaries |
| Not precached | Service worker filter (`lib/precache-filter.ts`) | — | `cache.addAll` is all-or-nothing and 125 KB is not worth install time |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Native `fetch`, `node:zlib`/`node:fs`/`node:crypto` | Node 24 (engines `>=24 <25`) | Generator download of Census files and hashing; browser fetch of the JSON | No new dependency (D-17); `scripts/gen-fixtures.mjs` already follows the script-only pattern |
| `zod/mini` (already installed, 4.6.7) | existing | Validate the fetched file's shape at the trust boundary | Repo rule: validate at every trust boundary; already used client-side |
| `date-fns` 4.4.0 (existing) | existing | Optional; the fiscal-year math is 3 lines of UTC arithmetic and does not need it | — |
| Prettier 3.10.1 (existing) | existing | Not used on the data file (ignored, see Q5) | — |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@lucide/svelte` 1.82.0 (existing) | existing | Tag icon (for example `landmark`) | One icon in the HUD tag; verify the icon name exists before use |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| One file | ZIP3 shards (834 files, max 1.8 KB each, 553 KB total, measured) | Smaller per lookup (about 0.4 KB gz) but the browser requests `.../741.json`, which tells the Pages host the first three digits of the user's ZIP. One file leaks nothing. Rejected on privacy and because DATA-08 says "a static same-origin file". |
| CSV export of the HUD workbook | A 70-line `node:zlib` xlsx reader | Direct xlsx removes the Excel "Save as CSV" step but needs a hand-built zip fixture to test. Recommended: CSV, left-pad FIPS to 10 digits and validate (Excel drops leading zeros if a column was numeric). xlsx reader is the upgrade if the CSV step proves error-prone. |
| Census ZCTA relationship files | HUD-USPS ZIP crosswalk | Needs a HUD token (forbidden), same WAF. Rejected. |
| ArcGIS polygons plus point-in-polygon | County table from HUD workbook | ArcGIS is FY2026 and tokenless but has no county field; the workbook has county rows directly and is FY2027. Polygons were used here only to measure coverage. |

**Installation:** none. `pnpm install` is unchanged; `pnpm-lock.yaml` must not change.

**Version verification:** no package is added. Existing pins were read from `package.json` and `CLAUDE.md`, not re-resolved.

## Package Legitimacy Audit

No external package is installed by this phase, so slopcheck does not apply.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| (none) | — | — | — | — | n/a | Nothing to install |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Answers to the Nine Open Questions

### Q1. HUD terms and attribution (confidence: MEDIUM)

What was read:
- **HUD USER API Terms of Service**, read through an Internet Archive snapshot of 2026-02-22 because huduser.gov blocks scripted fetches (empty HTTP 202). [CITED: web.archive.org/web/20260222221044id_/https://www.huduser.gov/portal/dataset/api-terms-of-service.html] Verbatim: "All services, which utilize or access the API, should display the following notice prominently within the application: 'This product uses the HUD User Data API but is not endorsed or certified by HUD User.' You may use the HUD User name in order to identify the source of API content subject to these rules. You may not use the HUD User name, or the like to imply endorsement of any product, service, or entity, not-for-profit, commercial or otherwise." Also: "You may not modify or falsely represent content accessed through the API and still claim the source is HUD User." These are API terms. This site does not use the API, so the "uses the HUD User Data API" sentence would be false if copied. The non-endorsement and no-modification principles are the part that carries over.
- **HUD USER "Disclaimer of Liability and Endorsement"** [CITED: web.archive.org snapshot of huduser.gov/portal/about/disclaimer.html, 2026-02-22]: HUD does not endorse commercial products or firms; reference to them "does not constitute endorsement, recommendation, or favoring".
- **Data.gov entry "Fair Market Rents"** [CITED: catalog.data.gov/dataset/fair-market-rents, fetched 2026-12-16]: access level Public; no licence named; rights text is a no-warranty disclaimer ("HUD, the dataset and metadata authors, and the U.S. government take no responsibility..."). Publisher: HUD Office of Policy Development and Research. The HUD ArcGIS item (`12d2516901f947b5bb4da4e780e35f07`) carries the same `licenseInfo` disclaimer. [VERIFIED: arcgis.com item JSON, 2026-12-16]
- Works of the US Government get no copyright protection in the US. [CITED: law.cornell.edu/uscode/text/17/105, "Copyright protection under this title is not available for any work of the United States Government..."]
- Census Bureau flat files (ZCTA relationship files) are the same kind of US Government work. The Census API notice ("not endorsed or certified by the Census Bureau") applies to its API, which the generator does not use. [CITED: census.gov/data/developers/about/terms-of-service.html]

Conclusion: HUD's FMR numbers may be committed to a public repo and redistributed. No HUD page read says otherwise, but the HUD data-page terms themselves were not readable (WAF), so this is MEDIUM and the owner should skim huduser.gov/portal/datasets/fmr.html in a browser once.

**Recommended wording** (put it in the opened "What is this?" note item 5, and again in the data-coverage page and the file header):
- Note: "This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User." (Combines the HUD disclaimer principle and the API notice wording without claiming API use.)
- Data-coverage page and file header: "Fair Market Rents are HUD's published figures for fiscal year 2027, unchanged. Matching a ZIP code to a HUD area uses Census Bureau relationship files and is this site's own work, not HUD's." This satisfies the no-modification principle: numbers and HUD area names are copied verbatim; the join is labelled as ours.
- Copy rules: banned-terms global list bans "appraisal", "appraised", "guarantee"; do not write "not an appraisal". D-06 item 1 wording avoids all of them.

**Flag for the owner:** wording above is the safest reading, not legal advice, and HUD's own data-use terms page was unreadable.

### Q2. Fiscal year, feature service, staleness (confidence: HIGH on facts, MEDIUM on the grace choice)

Facts verified 2026-12-16:
- FY2027 FMRs: Federal Register 91 FR 56156, doc 2026-17891, **published 2026-09-01**, "Effective Date of FY 2027 FMRs: October 1, 2026, unless HUD receives a valid request for reevaluation of specific area FMRs". [VERIFIED: federalregister.gov API and full-text, fetched]. HUD's methodology sentence: FMRs "represent HUD's best effort to estimate the 40th percentile gross rent paid by recent movers into standard quality units in each FMR area", gross rent = shelter rent plus utilities. [VERIFIED: same notice, lines 125-136 of the fetched text]. FY2026 notice was 2025-08-22 (90 FR 41096). Reevaluation requests are due 2026-10-01; revised FMRs follow later (third-party sources say April 2027; FY2026's revision was in the Federal Register 2026-04-21). [CITED: federalregister.gov; third-party: padmission.com, MEDIUM]
- The ArcGIS service **is not FY2027.** URL: `https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services/Fair_Market_Rents/FeatureServer/0`. `dataLastEditDate` = 1759276162016 = **2025-09-30T23:49Z**, which is before the FY2027 notice. Oklahoma City metro 2-bedroom in the layer is 1,244 while a third-party FY2027 table lists Oklahoma County at 1,264, and the layer has 2,622 areas (661 METRO, 1,961 NCNTY) against 2,588 in FY2027 per the same third-party source. [VERIFIED: live query; third-party comparison MEDIUM]. CORS `Access-Control-Allow-Origin: *` re-confirmed. The Data.gov/ArcGIS item "modified" stamp of 2026-04-20 is metadata only.
- **Fields in the layer:** `OBJECTID`, `FMR_CODE` (string, for example `METRO46140M46140` or `NCNTY29055N29055`), `FMR_AREANAME`, `FMR_0BDR`, `FMR_1BDR`, `FMR_2BDR`, `FMR_3BDR`, `FMR_4BDR` (all integer), `Shape__Area`, `Shape__Length`. **No fiscal-year, state, county FIPS or metro-code field.** The requested fields do not exist here; they exist in the HUD workbook (Q3).
- Tested queries (return JSON, no geometry):
  - Count: `.../FeatureServer/0/query?where=1%3D1&returnCountOnly=true&f=json` returns `{"count":2622}`.
  - By name: `.../query?where=FMR_AREANAME%20like%20%27%25Tulsa%25%27&outFields=*&returnGeometry=false&f=json` returns `Tulsa, OK HUD Metro FMR Area`, 933/987/1217/1602/1858 (FY2026).
  - Page size cap 1,000: page with `resultOffset` and `orderByFields=OBJECTID`.
- HUD's CSV/XLSX downloads for the layer, per Data.gov: `https://hudgis-hud.opendata.arcgis.com/api/download/v1/items/12d2516901f947b5bb4da4e780e35f07/csv?layers=0` (not downloaded here). [CITED: catalog.data.gov]

**Recommendation: ship FY2027.** FY2026 would fail any sane staleness rule today (federal FY of 2026-12-16 is 2027) and HUD's current payment standards derive from FY2027. The generator input is the FY2027 County Level Data workbook downloaded from `https://www.huduser.gov/portal/datasets/fmr.html` in a browser (direct file name seen via a third-party summary: `https://www.huduser.gov/portal/datasets/fmr/fmr2027/FY27_FMRs.xlsx`, 355 KB per HUD's page listing; not fetchable by script). [ASSUMED: file name and 355 KB from third-party and search-result text]

**Staleness rule** (pure, in `scripts/lib/hud-fmr-rules.mjs`, with an injected `now`):
- `federalFiscalYear(d)` = `d.getUTCMonth() >= 9 ? d.getUTCFullYear() + 1 : d.getUTCFullYear()` (Oct 1 starts the next FY).
- Fresh when `fileFy >= federalFiscalYear(now)`.
- Grace: a file one year behind stays valid until **60 days after Oct 1** of the current FY (so FY2027 data passes until 2027-11-29, fails from 2027-11-30). Inside the grace window `--check` prints a warning ("FY2028 is in effect; refresh due by 2027-11-30") and exits 0.
- Reject `fileFy > federalFiscalYear(now) + 1` as impossible (a typo guard); `fileFy === current + 1` is allowed because HUD publishes in Aug or Sep before Oct 1.
- A file two or more years behind fails with no grace.
- Why 60 days: HUD published 5 weeks (FY2027) and 6 weeks (FY2026) before Oct 1, so the owner can refresh before the FY starts; 60 days is slack, not need. [ASSUMED: owner may prefer 30 or 90; Open Question 4]

Staleness is evaluated only by the CLI `--check` (CI and `verify`), never by a Vitest test against the real clock; unit tests inject `now` (otherwise `pnpm test:unit` would turn red on a date, and `scripts/test-lanes.test.ts` forbids elapsed-time assertions outside the serial lane).

### Q3. ZIP to one FMR area (confidence: MEDIUM)

**Chosen join (build time, generator):**
1. HUD FY2027 county-level workbook (as CSV) gives county rows (and New England town rows) with the HUD area code, area name and five rents. [ASSUMED: the workbook has one row per county plus New England town rows with a FIPS column, an area name and fmr_0..fmr_4; a third-party summary states "county and New England town rows"; header names not seen. Generator must detect headers from an alias list and hard-fail on an unknown header.]
2. Census 2020 ZCTA-to-county relationship file: `https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt` (6,821,287 bytes, pipe-delimited, 47,863 rows, 33,791 ZCTAs, no token, Last-Modified 2021-12-09). Columns used: `GEOID_ZCTA5_20`, `GEOID_COUNTY_20`. [VERIFIED: downloaded and parsed]
3. For the six New England states (FIPS 09, 23, 25, 33, 44, 50) use the ZCTA-to-county-subdivision file `tab20_zcta520_cousub20_natl.txt` (16,262,349 bytes; columns `GEOID_ZCTA5_20`, `GEOID_COUSUB_20`; the 10-digit GEOID is state+county+cousub). [VERIFIED: header read]
4. A ZCTA is **matched** only if every county (every town in New England) it touches resolves to the same HUD area code. Different areas, or any unresolved piece, omits the ZIP (D-09). No majority rule, no largest-overlap rule.
5. The generator caches the two Census files in the gitignored `.tools/` folder and records their sha256 and URLs in the output header. ZIP is looked up as a ZCTA: PO-box-only and unique-organisation ZIPs are not ZCTAs and read "not on file".

**Measured with FY2026 polygons** (county and town internal points from the Census 2020 Gazetteer, queried point-in-polygon against the ArcGIS layer; an approximation of what HUD's county table will give, since the FY2027 table was not obtainable): [VERIFIED: computed in this session]

| Scope | ZCTAs | Single HUD area (matched) | Span 2+ HUD areas (omitted) | Unresolved |
|-------|-------|---------------------------|-----------------------------|------------|
| 50 states + DC + territories, county join | 31,945 | 23,238 (72.7%) | 8,650 | 57 |
| New England, town join | 1,846 | 1,674 (90.7%) | 149 | 23 |
| Total | 33,791 | **24,912 (73.7%)** | 8,799 | 80 |

- Ignoring overlaps under 1% of a ZCTA's land area would raise the non-New-England match to 74.4% only, so slivers are not the cause and a threshold is not worth the guess. Strict stays.
- Population-weighted coverage is unknown (no population in these files). Expect higher than 73.7% because dense ZIPs are mostly inside one county, but that is a guess. [ASSUMED]
- Of 10,186 multi-county ZCTAs, 1,413 are clean because all their counties share one HUD area (a clean match, as the task says).

**New England honest statement:** FY2026 areas in the layer are town-based ("Clinton town, CT Exception Area", "Voluntown town, CT Exception Area") and Connecticut uses planning regions ("Northeastern Connecticut Planning Region, CT"), while the Census 2020 files use CT's old counties and old towns. Joining on state plus 5-digit county-subdivision code should still work because town codes are unique within a state, but how FY2027's CT rows are keyed is unverified. [ASSUMED] The generator therefore prints matched/omitted counts per state and fails if the overall matched share is below 65% or any of the six states has zero matches; a CT mismatch is thus caught at generation, not by a user.

**(b) RentCast county pass-through rejected for this phase:** D-02 requires the line with only a ZIP and bedrooms. `listingSchema` has a nullish county name (`apps/web/src/lib/data/rentcast/schemas.ts:44`) that the mapper drops, and no FIPS anywhere. A county name could later break ties for omitted ZIPs, but it needs a mapper change and stored snapshots lack it. Out of scope (Deferred-adjacent); mention in the refresh doc.

**SAFMR note for the caveat:** the FY2027 listing marks Tulsa and Oklahoma City metros as Small Area FMR areas ("+" marker) per a third-party table. [CITED: fedratecalc.com Oklahoma page, MEDIUM] In such areas voucher payment standards may use ZIP-level figures, so the metro figure shown may not be what a housing authority applies. Add one clause to D-06 item 3 ("some areas use ZIP-level figures instead"); item order is unchanged.

### Q4. File shape, size, count, fetch, memo (confidence: HIGH on sizes)

**Recommended: one file**, `apps/web/static/data/hud-fmr/fmr.json`. Measured by building it from the 24,912 matched ZIPs and the 2,423 areas in use (FY2026 values, so FY2027 will differ by a few KB):

| Layout | Raw | gzip -9 |
|--------|-----|---------|
| `areas[]` once + `zips{ "74103": areaIndex }` (recommended, readable, one line per entry) | 503,842 B | 124,787 B |
| areas with ZIP arrays | 413,850 B | 126,567 B |
| areas with concatenated ZIP strings | 341,537 B | 119,797 B |
| ZIP3 shards (alternative) | 834 files, 553 KB total, max 1.8 KB, median 0.6 KB | median 0.3 KB each |

- Pages artifact and repo grow by about 0.5 MB once (one file); a yearly refresh rewrites one file. [VERIFIED: measured]
- Shape: `{ "schema": "tran-hud-fmr", "version": 1, "fiscalYear": 2027, "effective": "2026-10-01", "source": {...names, URLs, Census sha256s...}, "notice": "...", "areas": [{ "code": "METRO46140M46140", "name": "Tulsa, OK HUD Metro FMR Area", "rent": [933,987,1217,1602,1858] }], "zips": { "74103": 12 } }`. `rent[i]` is the i-bedroom whole-dollar FMR; `zips` values index `areas`. Never store 10-digit FIPS (Q5). Emit one area per line and one ZIP per line (stable, diff-friendly).
- Fetch: `fetch(asset('data/hud-fmr/fmr.json'))` from `apps/web/src/lib/data/hud/`. Kit 3 has `asset()`, not `base`; the service worker already does the same (`apps/web/src/service-worker/index.ts:26-33`). Works on all three builds (root with `BASE_PATH`, sub `/tran_real_estate`, configured `''`).
- Memo: a module-level `Promise` cached after the first call; a rejected or schema-invalid load **clears** the cache so a later call retries (do not memoize failure). The area is resolved by a pure `lookupFmr(data, zip, bedrooms)` over the parsed object.
- Parse once, validate with `zod/mini` (shape, `fiscalYear` integer, every `rent` a positive integer array of length 5, every `zips` value a valid index). Invalid means treated as load failure (D-09 line).
- Pages serves gzip and `max-age=600`; the first lookup per visit transfers about 125 KB. The loader runs only when a ZIP and a bedroom count of 0 to 4 are known (bedrooms 5+ and null need no fetch).

### Q5. Committed or generated, and the real-data guard (confidence: HIGH)

**Commit the file** (Q1: US Government work, no licence restriction found, non-endorsement notice carried). Generating at deploy would need the WAF-blocked download in CI and is not possible tokenless. The file carries source, FY, effective date and attribution in its header.

**Guard facts read from the code:**
- `scripts/lib/real-data-rules.mjs:5` `DATA_PATH = /(^|\/)(fixtures?|data|mocks?|samples?|seed)(\/|$)/i` matches `apps/web/static/data/hud-fmr/fmr.json`; `TEXT_EXT` (line 6) includes `json`; so every line is scanned for emails and US phone numbers (`EMAIL` line 7, `PHONE` lines 9-10). `scripts/guard-real-data.mjs:8-22` feeds every tracked file (`--all`) or staged blob (`--staged`).
- **Trap, measured:** the `PHONE` regex flags a bare 10-digit string such as a HUD 10-digit county FIPS (state + county + `99999`). Run through `findProblems` on `"fips":"<ssccc99999>"`, **1,691 of 3,154** county codes were flagged. Area codes (`METRO46140M46140`), 5-digit ZIPs, 5-digit rents, spaced numeric arrays, area names, pretty-printed and minified layouts all produced **0** problems. [VERIFIED: ran the real rules module on generated data]
- **Rule change needed: none**, provided the file never contains a run of 10 or more digits. Do not weaken `PHONE` to make HUD data pass. The generator test must run `findProblems('apps/web/static/data/hud-fmr/fmr.json', text)` on its output, plus a mutation that plants `"fips":"4014399999"` and asserts the guard flags it (documents why FIPS are excluded).
- The synthetic sample fixture is under `FIXTURE_PATH` (`real-data-rules.mjs:16`), so `findFixtureProblems` also applies: ZIP values must sit in arrays named `zipCodes` (checked) or keys named `zipCode`; a ZIP used as an **object key** is not checked; any key named `id` must contain a sample ZIP3 (742, 702, 858). Use `zipCodes` arrays and ids like `fmr-742`.
- `prettier --check .` (root `lint`) would reformat a 500 KB JSON: add `apps/web/static/data/hud-fmr/` to `.prettierignore` (no test pins that file; confirmed by grep). `.gitleaks.toml` uses the default ruleset with an allowlist; numeric-only JSON is not expected to trip it, but run `pnpm secrets:scan` after the first commit of the file. [ASSUMED: not run]

### Q6. Gates the phase touches (confidence: HIGH, read from code)

| Gate | What the code says | What must change |
|------|--------------------|------------------|
| ESLint fetch allowlist | `eslint.config.js:176-184` turns `no-restricted-syntax` off for four folders (`lib/data/rentcast`, `lib/ai/providers`, `lib/leads`, `lib/analytics`); messages at lines 15 and 21 list the folders | Add `${WEB}/lib/data/hud/**` to that `files` array; update both message strings. Tests: `scripts/eslint-rules.test.ts:129-143` (`test.each` adapter folders) gets `${WEB}/lib/data/hud`; add a control that `features/shared/fmr/x.svelte` still fails the fetch ban |
| Trust page claim | `scripts/trust-claims.test.ts:69-84` hard-pins **exactly four** `/**` folders and the substring "four adapter folders"; `apps/web/src/lib/content/trust/claims.ts:26` says "four adapter folders (RentCast, AI providers, lead forms and the usage counter)" | A fifth folder makes the public statement false and the test red. Change claim text to five folders (add "the HUD benchmark file"), the test to `toHaveLength(5)` and `/five adapter folders/`, in the same commit |
| DATA_INTERNALS | `eslint.config.js:28-39`, applied to portals, `features/shared`, marketing: only `#lib/data/index.ts` is importable | `FmrBenchmark` cannot import `#lib/data/hud/*`. Re-export `loadHudFmr` and types from `apps/web/src/lib/data/index.ts` (explicit, additive; its header says never re-export the RentCast client or fetch bridges: the HUD loader is neither) |
| Investor port rule | `features/investor/data/investor-port.test.ts:304-321`: no investor file other than `investor-port.ts` may value-import `#lib/data` | `FmrBenchmark` lives in `features/shared/fmr/` (not under `features/investor`), so it is allowed; investor files only pass props |
| Service worker precache | `service-worker/index.ts:26-33` precaches `precacheFiles(assets)`; `lib/precache-filter.ts:7` `isPrecacheable` excludes dotfiles and `extension-install/` | Add `&& !/(^|[\\/])hud-fmr[\\/]/.test(path)`; add cases to `precache-filter.test.ts` and `scripts/service-worker-guard.test.ts`; add one assertion to `e2e/pwa.spec.ts` precache test (`pwa.spec.ts:34`). The SW file itself is untouched (its `FORBIDDEN` list bans `https://` strings) |
| Fixtures | `FIXTURE_FILES` (`scripts/gen-fixtures.mjs:17-24`) lists six files; `--check` (`:530-545`) compares rendered bytes; `gen-fixtures.test.ts:47-56` pins the six names, `:96-105` pins counts; `fixtures-guard.test.ts:60-66` loops over `FIXTURE_FILES` with plant mutations; `meta.json` has `counts` | Add `fmr.json` (three areas, six ZIPs from `METROS`) and `counts.fmrAreas: 3`; update the pinned test lists. Do NOT add it to `FixtureSet`/`loadFixtureSet`/`fixture-fetch.ts` (those answer RentCast endpoints); `lib/data/hud/sample.ts` imports `../fixtures/fmr.json` dynamically so it lands in its own chunk |
| `verify` chain and README | `package.json:29` `fixtures:check` = `node scripts/gen-fixtures.mjs --check`; `:45` chain; `readme.test.ts:41-60` pins chain order and one Commands row per script; `workflow-gate.test.ts:373` needs `run: node scripts/gen-fixtures.mjs --check` after install in the `quality` job; `verify-parity.test.ts` only reads the `hygiene` job | Change `fixtures:check` to `node scripts/gen-fixtures.mjs --check && node scripts/gen-hud-fmr.mjs --check`; in `.github/workflows/ci.yml:101` leave that line and add `- run: node scripts/gen-hud-fmr.mjs --check` directly after it. No new package script, so `readme.test.ts` is untouched; only the README row text for `fixtures:check` (line 100) should mention HUD. `launch-audit.mjs:39` already runs `pnpm fixtures:check` |
| Banned terms | `scripts/lib/banned-terms-rules.mjs`: `SCOPE` folders scanned (`.svelte|.ts|.js|.md`, tests excluded), `RENTER_SCOPES`/`INVESTOR_SCOPES`/`SCOPED_LISTS`; `banned-terms.test.ts:239-250,340-356` pin the exact lists `RENTER_BANNED` (11) and `INVESTOR_BANNED` (8) and scope arrays | `features/shared/fmr/` is in neither renter nor investor scope, so D-16 would go unchecked. Add `FMR_SCOPE` (`apps/web/src/lib/features/shared/fmr/`, `apps/web/src/lib/data/hud/`, `packages/core/src/markets/fmr.ts`) and `FMR_BANNED` (`fair rent`, `fair market value`, `market value`, `appraised`, `overpriced`, `bargain`, and the investor/renter "good deal") as a new `SCOPED_LISTS` entry and into `SCOPE`; leave the two pinned lists alone; add a test file section like `STUDIO_BANNED` (`banned-terms.test.ts:499`). Global list bans "appraisal", "appraise", "guarantee": avoid in copy. `fair-rent` (hyphen) identifiers do not match `\bfair\s+rent\b` |
| CSP oracle | `csp-policy.js` connect-src `'self'` plus provider hosts; `assert-csp.mjs` | No change (D-10). Acceptance criterion: `git diff` of both files and `provider-hosts.test.ts` empty |
| JS budget | `assert-budget.mjs`: HARD gates tools, `for-*`, `feedback`, `trust`, `extension` pages at 60 KB; REPORT gates `index` and `legal/*`; portal routes are skipped | JSON counts 0. `FmrBenchmark` and the loader load only in portal chunks, which are not gated. Do not import either from a gated marketing page |
| Vitest lanes | `tooling/vitest/lanes.ts` `SERIAL` lists; `scripts/test-lanes.test.ts` forbids elapsed-time assertions outside the serial lane | New tests go in the default parallel lane (core, web, scripts, web-browser). A generator test that spawns a process or runs Prettier is slow: add it to `SERIAL.scripts` with a measured reason, like `gen-fixtures.test.ts` ("3.7 s under full load"). No timing assertions. Vitest bans `fetch` (`no-network.test.ts`), so the loader takes an injected `fetchFn` |
| E2E network sweeps | `e2e/support/network.ts`: deny-all for non-local hosts, same-origin allowed; `rentcastCalls(net)` counts RentCast; `e2e/renter-fair-rent.spec.ts:26` `JUDGMENT = /appraisal|apprais|value|overpriced|underpriced|good deal|bargain/i` must not match section text | Copy inside the `[data-fair-rent]` section must not contain "value" at all. Add e2e: line visible with `rentcastCalls(net) === 0` and `net.external` empty. Live smoke (`smoke/`) is not changed unless a spec opens a real-ZIP fair-rent page |
| Data pages | `apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte` lists RentCast as the only source; privacy page says requests go to "the services you choose"; trust page lists destinations (`claims.ts:92`) by host | Add a "Fair Market Rent benchmark" section to data-coverage (Q1 wording, coverage honesty "about three in four ZIP areas"). No new host, so the destinations table is unchanged. Privacy: with one file no ZIP leaves the device; no change needed. Pinned tests for data-coverage text: none found (`assert-csp.mjs:49` only lists its path) |
| Runbook | `scripts/runbook.test.ts` pins `## ` heading list and order | Do not add a RUNBOOK heading; put the yearly steps in new `docs/HUD-FMR-REFRESH.md` and in the generator's header comment |
| Prettier | `.prettierignore` | Add `apps/web/static/data/hud-fmr/` |
| `.gitignore` | `.tools/` already ignored | Census download cache goes in `.tools/hud-fmr/` |

### Q7. UI integration points (confidence: HIGH)

**Renter.** `ListingDetail.svelte:105` renders `<FairRentCheck {row} {provenance} />` with `row: Listing`. `FairRentCheck.svelte` already has `row.zipCode` (string) and `row.bedrooms` (`number | null`, `packages/core/src/listings/types.ts:45-49`) and a `sample` derived from `runtime.mode?.source !== 'rentcast'` (lines 18-19). Both are known **before any RentCast call**. `ZipMedianTier` and `RentEstimateTier` are self-contained tiers (the file comment says Tier 2 can be cut without touching Tier 1). **Recommended placement:** one `<FmrBenchmark zip={row.zipCode} bedrooms={row.bedrooms} {sample} />` block in `FairRentCheck.svelte`, after the existing `RentEstimateTier` block with the same `border-t border-border pt-6` wrapper. One line visible whether the estimate is loaded or not satisfies D-01 ("both the ZIP median result and the rent estimate result") and D-02; putting a copy inside each tier would print the same line twice. Owner to confirm this reading (Open Question 3).

**Investor.** `AnalyzerForm.svelte:34-40` renders the rent `AutofillButton` in the `incomeAutofill` snippet; `EstimateResult` only exists after a paid autofill, so placing the line inside `EstimateResult` would violate D-02. **There is no ZIP field**: the form has a free-text `address` and a `bedrooms` string (`form-model.ts:39-41`, `AnalyzerPage.svelte:460-506`). The ZIP must be parsed from the address text by a pure core function `zipFromAddress(address)` (last `\d{5}(-\d{4})?` token at the end of a string that contains a comma; otherwise null). Place `<FmrBenchmark zip={zipFromAddress(s.form.address)} bedrooms={parseBedrooms(s.form.bedrooms)} sample={port.mode() === 'sample'} />` in the `incomeAutofill` snippet **outside** the `{#if port.source()}` guard (the line needs no gateway or key). Bedrooms: a whole number 0 to 20 or null (form rule at `form-model.ts:74`).

**Boundaries.** `features/investor` may import `features/shared` and the port only (`eslint.config.js:259-278`, `investor-port.test.ts:304-321`); `features/shared` may not import a portal folder (`SHARED_NO_PORTALS`, line 311-313) and reaches data only via `#lib/data/index.ts`. So: component in `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte`, props only (`zip`, `bedrooms`, `sample`, optional `load` for tests, default the barrel's `loadHudFmr`), no runtime context needed. Not under `features/shared/markets/` (that is `INVESTOR_SCOPES` and would be scanned with the investor list only).

**Disclosure for "What is this?"** Use the native `<details>/<summary>` pattern already in `EstimateResult.svelte` ("Comparables used", classes `inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 ... focus-visible:outline-2`). It needs no popover library, works without JS, is keyboard and screen-reader native, and adds no bundle. Link with `<a href="https://www.huduser.gov/portal/datasets/fmr.html" rel="external noopener">` (a navigation is not `connect-src`). Follow existing tokens (`bg-surface`, `text-label`, `text-muted-foreground`); `scripts/ui-class-guard.mjs` is a verify step, so do not invent classes.

**Loading state:** reserve one `min-h` line with quiet muted text ("Checking HUD Fair Market Rent…", `aria-busy`, no live-region announcement) so the layout does not jump; unresolved or failed load swaps to the D-09 line. Bedrooms null: render nothing. Bedrooms 5+: D-08 line with no fetch.

### Q8. Provenance tag (confidence: HIGH)

`Provenance` is `{ source: 'rentcast' | 'sample'; fetchedAt: number; stale: boolean }` (`packages/core/src/request/errors.ts:2-6`). `ProvenanceChip` renders `provenance.source === 'sample'` as the "Sample data" chip (`data-provenance-chip="sample"`) and anything else as `RentCast · as of <time>`; the shortlist zod enum pins `['rentcast','sample']`. **Smallest change that widens nothing:**
- Live: a small inline `<span data-hud-tag>` inside `FmrBenchmark` using `ProvenanceChip`'s `BASE` class string and one lucide icon, text "HUD benchmark". Own markup, no `Provenance` object. It must never render `ProvenanceChip` with a live provenance (that would say "RentCast").
- Sample: reuse `<ProvenanceChip provenance={SAMPLE} now={0} />` with the same `SAMPLE` constant `FairRentCheck.svelte:21` already uses, and put `data-provenance="sample"` on the block. `sample-chip-check.ts` (`findUnbadgedSampleCards`) requires a visible `[data-provenance-chip="sample"]` inside any `[data-provenance="sample"]` card; this satisfies it.
- Sample line label must not claim HUD: "Sample Fair Market Rent, <invented area>, 2 bedrooms: $X a month including utilities" with the Sample chip. The sample fiscal-year label is `federalFiscalYear(now)` computed at render (the fixture stores no year), so it never looks stale.

### Q9. Sample mode routing (confidence: HIGH)

Detection: renter `runtime.mode?.source !== 'rentcast'` (`FairRentCheck.svelte:18`); investor `port.mode() === 'sample'` (`investor-port.ts` interface). A missing or locked key always resolves to sample (`data/mode.ts`). Routing is by ZIP, in the loader, with one pure function `fmrSource(zip, sampleMode)`:

| Input | Result |
|-------|--------|
| ZIP3 in `742`, `702`, `858`, sample mode | Fixture (`fmr.json`, the six invented ZIPs); line says "Sample ..." with the Sample chip; a ZIP in those prefixes that the fixture does not list reads "No HUD Fair Market Rent on file for this ZIP." |
| ZIP3 in the sample prefixes, live mode | "No HUD Fair Market Rent on file for this ZIP." (USPS-unassigned prefixes cannot be a real listing ZIP; never show invented numbers in live mode) |
| Any other ZIP, live mode | Real file |
| Any other ZIP, sample mode | **Recommended: real file, HUD tag.** The figure is real public data the user typed a real ZIP for; D-12 bars real numbers beside a *fictional metro* and invented numbers beside a *real ZIP*, neither of which happens. The only way to type a real ZIP in sample mode is the investor address field (sample listings carry sample ZIPs). Owner to confirm (Open Question 3); the strict alternative is "not on file" |

The real file contains no ZIP that starts with a sample prefix (the generator omits them and `--check` asserts it); a unit test with a mutation proves the routing both ways.

## Architecture Patterns

### System Architecture Diagram

```
 OWNER DESK, once a year (Oct-Nov)                     BUILD / CI
 ----------------------------------                    ---------------------------------------------
 browser download ──> FY27_FMRs.xlsx ──Save as CSV──>  gen-hud-fmr.mjs --fmr <csv>
 (WAF blocks scripts)                                      │  + Census ZCTA->county, ZCTA->cousub
 Census files (public, tokenless) ───native fetch───>      │    (cached in .tools/hud-fmr/, sha256 in header)
                                                           ▼
                                  join: ZCTA -> {counties|towns} -> HUD area; 1 area = keep, else omit
                                                           ▼
                                  apps/web/static/data/hud-fmr/fmr.json  (committed, 504 KB / 125 KB gz)
                                                           │
   fixtures:check = gen-fixtures --check && gen-hud-fmr --check  ──reads──┘  (integrity + staleness vs now)

 RUNTIME (browser, 0 RentCast calls, 0 third-party hosts)
 --------------------------------------------------------
 Renter: ListingDetail > FairRentCheck(row.zipCode, row.bedrooms) ─┐
 Investor: AnalyzerForm incomeAutofill snippet                      ├─> FmrBenchmark {zip, bedrooms, sample}
          (zipFromAddress(address), bedrooms)  ────────────────────┘          │
                                                                              ▼
                    core markets/fmr: bedroomColumn(b)  ── 5+ ──> "HUD publishes ... up to 4 bedrooms."
                                       fmrSource(zip, sample) ──┬─ real ──> loadHudFmr()  (barrel -> lib/data/hud)
                                                                 │             fetch(asset('data/hud-fmr/fmr.json'))
                                                                 │             zod/mini validate, memoize Promise
                                                                 └─ sample ─> dynamic import fixtures/fmr.json
                                       lookupFmr(data, zip, b) ──> line | "No HUD Fair Market Rent on file for this ZIP."
 Service worker: hud-fmr/ excluded from precache; request goes to network (same origin, GET)
```

### Recommended Project Structure
```
scripts/
├── gen-hud-fmr.mjs            # generator + --check (header documents the yearly command)
├── gen-hud-fmr.test.ts        # join, ambiguity, FY rule, guard, mutations (synthetic mini-tables)
└── lib/hud-fmr-rules.mjs      # pure: federalFiscalYear, staleness, join, validate
packages/core/src/markets/
├── fmr.ts                     # pure: bedroomColumn, zipFromAddress, fmrSource, lookupFmr, fiscalYearLabel, formatting
└── fmr.test.ts
apps/web/src/lib/data/hud/
├── load.ts                    # fetchFn-injectable loader, zod/mini schema, memo
├── sample.ts                  # dynamic import of ../fixtures/fmr.json
└── load.test.ts
apps/web/src/lib/data/fixtures/fmr.json          # synthetic, generated by gen-fixtures.mjs
apps/web/src/lib/features/shared/fmr/
├── FmrBenchmark.svelte        # line, tag, caveat, states
├── copy.ts                    # every label and note string, one place (banned-terms scoped)
└── FmrBenchmark.browser.test.ts / fmr.ssr.test.ts
apps/web/static/data/hud-fmr/fmr.json            # committed real data
docs/HUD-FMR-REFRESH.md
```

### Pattern 1: Pure core, thin component (D-13)
`markets/fmr.ts` owns every decision; the component maps a discriminated result to markup, like `ZipMedianResult` words a core comparison. `FmrResult = { kind: 'figure', fiscalYear, areaName, bedrooms, rent, source: 'hud'|'sample' } | { kind: 'too-many-bedrooms' } | { kind: 'no-match' } | { kind: 'no-input' }`.

### Pattern 2: Adapter folder with injected fetch
`lib/data/hud/load.ts` exports `loadHudFmr(fetchFn = fetch)`; the unit test passes a fake because Vitest bans real `fetch`. The `fetch(` call only appears in this folder (ESLint exemption).

### Anti-Patterns to Avoid
- **Routing through the gateway or ledger:** no `DataRequest`, no `EndpointId`, no Dexie row (D-11). An e2e asserts zero RentCast calls and an unchanged call meter.
- **Reading the file in `$effect` via gateway objects:** the ESLint spend rule only targets `gateway`/`scheduler`, but keep the load in `onMount`/`$effect` of the component, not at module import.
- **Importing `fmr.json` into JS:** `import data from '.../fmr.json'` puts 500 KB into a chunk (D-14).
- **Verbatim "fair"/"value" copy:** see Q6 banned list; also the e2e `JUDGMENT` regex bans the word "value" inside the card.
- **Memoizing a failed load.**
- **Picking the majority or biggest-overlap area for a spanning ZIP.**
- **Any delta, percent, colour, arrow, ordering or `above/below` wording when both numbers show (D-03).**

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| ZIP to area table | A hand-typed ZIP list or a majority-vote heuristic | Census relationship files plus HUD's county rows, strict single-area rule | Any guess shows another area's number confidently (Pitfall 14) |
| Currency format | A new formatter | `usd(dollars * 100)` from `@tran/core/format` (whole dollars, shared by both portals; `packages/core/src/format/base.ts:24`) | D-17: no invented precision; matches the other figures |
| Disclosure widget | A popover or dialog | Native `<details>/<summary>` as in `EstimateResult.svelte` | No bundle, accessible by default |
| Sample chip | A new sample badge | `ProvenanceChip` with the existing `SAMPLE` constant | `sample-chip-check` pins it |
| CSV parsing in the generator | `split(',')` | A 25-line quoted-field parser (HUD area names contain commas), covered by a test | `"Tulsa, OK HUD Metro FMR Area"` breaks naive splitting |
| Fiscal-year logic | Ad hoc date arithmetic in several places | One `federalFiscalYear` in `scripts/lib/hud-fmr-rules.mjs` and one twin in core, plus a parity test over a date matrix | Node scripts cannot import core TS (`.js` specifiers); duplication is small, drift is tested |

**Key insight:** the hard part is not the lookup, it is refusing to answer. Every guard in this phase is an omission rule, so each needs a mutation test that proves it still refuses.

## Runtime State Inventory

Not a rename or migration phase. Omitted.

## Common Pitfalls

### Pitfall 1: Shipping FY2026 because the tokenless ArcGIS layer is easy
**What goes wrong:** The layer works from a script with CORS `*` but is FY2026 (edited 2025-09-30). It has no FY field, so nothing in it can ever flag itself stale.
**How to avoid:** Generator input is the HUD workbook, and the file header stores `fiscalYear` from the owner's `--fy` argument, checked against the workbook's own title or filename. The ArcGIS layer is not a source for this phase.
**Warning signs:** `--fy 2026` in the refresh doc; a layer URL in `gen-hud-fmr.mjs`.

### Pitfall 2: A 10-digit FIPS in the committed JSON
**What goes wrong:** `guard-real-data` reads it as a phone number (1,691 of 3,154 county codes flagged), CI goes red, and the tempting fix is weakening `PHONE`.
**How to avoid:** Store area codes and 5-digit ZIPs only; test with `findProblems` on the generated bytes.
**Warning signs:** `real-looking US phone` lines in the guard output on `fmr.json`.

### Pitfall 3: The trust page and its test say "four adapter folders"
**What goes wrong:** Adding `lib/data/hud/**` to the ESLint exemption turns `trust-claims.test.ts:76-79` red and, worse, makes `/trust/` false if only the test is patched.
**How to avoid:** Change claim text, test and ESLint in one commit.

### Pitfall 4: Importing the loader past the barrel
**What goes wrong:** `#lib/data/hud/load.ts` from `features/shared` fails `DATA_INTERNALS`.
**How to avoid:** Re-export from `lib/data/index.ts`; add an `eslint-rules.test.ts` case (shared importing the barrel allowed, importing `#lib/data/hud/load.ts` rejected).

### Pitfall 5: The ZIP is not a ZCTA, or spans areas
**What goes wrong:** Many valid ZIPs read "No HUD Fair Market Rent on file" (about 26% of ZCTAs, more ZIPs than that because PO-box ZIPs are not ZCTAs). It is correct under D-09 but surprising.
**How to avoid:** Say it on the data-coverage page; keep the line short; never add a nearest-area fallback.

### Pitfall 6: Excel eats leading zeros or re-encodes names
**What goes wrong:** "Save as CSV" can turn `0100199999` into `100199999` and mangle non-ASCII.
**How to avoid:** Generator left-pads FIPS to 10 digits, requires UTF-8, rejects rows whose FIPS is not all digits, and asserts the matched share (65% overall, no New England state at zero).

### Pitfall 7: The staleness gate turns CI red on a date
**What goes wrong:** On 2027-11-30 every PR fails until the owner refreshes. That is the requirement (DATA-09) but it must not surprise.
**How to avoid:** Warn from Oct 1, document in `docs/HUD-FMR-REFRESH.md`, and keep the date check out of Vitest.

### Pitfall 8: FMR next to an estimate reads as a verdict
**What goes wrong:** Anything that orders, subtracts or colours the two numbers.
**How to avoid:** A test that renders both numbers and asserts the card text contains no `%`, `above`, `below`, `higher`, `lower`, `more than`, `less than` near the HUD block; a layout test that the HUD block is a sibling, not inside, the estimate block.

### Pitfall 9: SAFMR metros and housing-authority rules
**What goes wrong:** In Small Area FMR metros (Tulsa and Oklahoma City per the FY2027 table) the metro figure may not be the payment basis.
**How to avoid:** One clause in note item 3. Do not claim what a voucher will pay.

### Pitfall 10: The e2e `JUDGMENT` regex
**What goes wrong:** The word "value" anywhere in `[data-fair-rent]` fails `renter-fair-rent.spec.ts`.
**How to avoid:** Copy review; the new `FMR_BANNED` list includes `market value` and `fair market value`; also avoid plain "value".

## Code Examples

### Pure core (sketch; `packages/core/src/markets/fmr.ts`)
```ts
// Source: derived from CONTEXT D-08/D-13 and the FY2027 notice (federalregister.gov 2026-17891)
export const MAX_FMR_BEDROOMS = 4;
/** 0 to 4 whole bedrooms map to rent[0..4]; 5+ is 'over'; anything else is null (render nothing). */
export function bedroomColumn(b: number | null): 0 | 1 | 2 | 3 | 4 | 'over' | null {
	if (b === null || !Number.isInteger(b) || b < 0) return null;
	return b > MAX_FMR_BEDROOMS ? 'over' : (b as 0 | 1 | 2 | 3 | 4);
}
/** Last ZIP (or ZIP+4) token of a free-text address that contains a comma; else null. */
export function zipFromAddress(address: string): string | null {
	return /,.*?(?:^|[\s,])(\d{5})(?:-\d{4})?\s*$/.exec(address.trim())?.[1] ?? null;
}
export const SAMPLE_ZIP3 = ['742', '702', '858'] as const; // twin of scripts/lib/real-data-rules.mjs (parity test)
export function fmrSource(zip: string, sampleMode: boolean): 'sample' | 'real' | 'none' {
	if (!/^\d{5}$/.test(zip)) return 'none';
	if ((SAMPLE_ZIP3 as readonly string[]).includes(zip.slice(0, 3))) return sampleMode ? 'sample' : 'none';
	return 'real';
}
```

### Loader with injected fetch and non-sticky failure
```ts
// apps/web/src/lib/data/hud/load.ts  (the only new fetch site; ESLint exemption added for lib/data/hud/**)
import { asset } from '$app/paths';
let memo: Promise<HudFmr> | null = null;
export function loadHudFmr(fetchFn: typeof fetch = fetch): Promise<HudFmr> {
	memo ??= fetchFn(asset('data/hud-fmr/fmr.json'))
		.then((r) => (r.ok ? r.json() : Promise.reject(new Error('hud-fmr-http'))))
		.then(parseHudFmr) // zod/mini; throws on a bad shape
		.catch((e) => {
			memo = null; // never memoize a failure
			throw e;
		});
	return memo;
}
```

### Service worker filter (the entire change)
```ts
// apps/web/src/lib/precache-filter.ts
return !/(^|[\\/])\./.test(path) && !/(^|[\\/])extension-install[\\/]/.test(path)
	&& !/(^|[\\/])hud-fmr[\\/]/.test(path);
```

### ESLint exemption (one entry plus message strings)
```js
// eslint.config.js, the files list at lines 176-181
`${WEB}/lib/data/rentcast/**`, `${WEB}/lib/data/hud/**`, `${WEB}/lib/ai/providers/**`, ...
```

### Staleness rule
```js
// scripts/lib/hud-fmr-rules.mjs
export const GRACE_DAYS = 60;
export const federalFiscalYear = (d) => d.getUTCFullYear() + (d.getUTCMonth() >= 9 ? 1 : 0);
export function staleness(fileFy, now) {
	const cur = federalFiscalYear(now);
	if (fileFy > cur + 1) return { ok: false, reason: 'future' };
	if (fileFy >= cur) return { ok: true };
	const graceEnd = Date.UTC(cur - 1, 9, 1) + GRACE_DAYS * 86_400_000;
	return fileFy === cur - 1 && now.getTime() < graceEnd
		? { ok: true, warn: 'refresh due' }
		: { ok: false, reason: 'stale' };
}
```

### Copy (all strings in `features/shared/fmr/copy.ts`; shapes from CONTEXT, wording for owner review)
- Line: `HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month including utilities` (area name verbatim from HUD; D-04's "Tulsa metro area" is a shape, and editing HUD's name risks the no-modification clause; Open Question 3).
- Always visible: `A government benchmark for voucher programs, not a market rent.`
- Control: `What is this?` opening, in order: (1) "HUD sets this figure at about the 40th percentile of gross rents in the area, for voucher programs. It is not a market rent, a price limit or an offer." (2) "It includes utilities, while an asking rent usually does not." (3) "If you use a housing voucher, your local housing authority sets the payment standard and decides what qualifies. Some areas use ZIP-level figures instead." (4) link "HUD's Fair Market Rent page" to `https://www.huduser.gov/portal/datasets/fmr.html`. (5) The non-endorsement sentence from Q1.
- Over 4 bedrooms: `HUD publishes Fair Market Rents up to 4 bedrooms.` No match or load failure: `No HUD Fair Market Rent on file for this ZIP.`

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Live HUD API with token | Static committed file | Decided 2026-12-09 (401, no CORS) | No CSP host, no key |
| ArcGIS layer as tokenless FY source | HUD workbook download (browser) | Layer still FY2026 on 2026-12-16 | One manual step a year |
| HUD-USPS ZIP crosswalk (token) | Census ZCTA relationship files (tokenless) | n/a | Strict single-area match, about 74% of ZCTAs |
| ZIP3 shards (milestone research) | One file | This research | Privacy, one failure mode, DATA-08 wording |

**Deprecated/outdated:** the milestone assumption that the ArcGIS `Fair_Market_Rents` table is the generator source (it is FY2026 and has no county or FY field).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | HUD's FY2027 county-level workbook is `fmr2027/FY27_FMRs.xlsx`, about 355 KB, with one row per county plus New England town rows, a FIPS column, an area name and fmr_0..fmr_4 columns | Q2, Q3 | Generator header detection fails; owner must send the header row before the generator is written |
| A2 | Excel "Save as CSV UTF-8" from that workbook is usable if FIPS is padded to 10 digits | Q3, Pitfall 6 | Switch to a built-in xlsx reader |
| A3 | New England FY2027 rows join on state plus 5-digit county-subdivision code to Census 2020 town codes, including Connecticut's planning-region rows | Q3 | CT ZIPs all read "not on file"; caught by the per-state check |
| A4 | Population-weighted ZIP coverage exceeds 73.7% | Q3 | Owner expectation; no code impact |
| A5 | 60-day grace is acceptable to the owner | Q2 | Change one constant |
| A6 | HUD data-page terms (unreadable) do not add a redistribution restriction beyond the disclaimers read | Q1 | Move the file to CI-generated; blocked by the WAF, so this would stop the phase |
| A7 | Numeric-only JSON will not trip gitleaks | Q5 | Add an allowlist path |
| A8 | The FY2027 workbook's "revised" file (post-reevaluation, expected April 2027) uses the same layout | Q2 | April refresh needs a header tweak |
| A9 | Real ZIP typed in sample mode shows the real HUD figure | Q9 | Switch one branch to "not on file" |
| A10 | `@lucide/svelte` has a suitable icon (for example `landmark`) | Q8 | Pick another icon; trivial |

## Open Questions

1. **FY2027 source file** (blocking generation, not planning)
   - What we know: FY2027 is published; script access to huduser.gov is blocked; ArcGIS is FY2026.
   - What's unclear: the workbook's real header row.
   - Recommendation: owner downloads the FY2027 County Level Data workbook in a browser and puts it where Wave 0 can read it (or pastes the header row and first three rows), before the generator task. Without it the plan can build everything against a synthetic mini-table and leave the real data commit as a human-checkpoint task.
2. **Attribution wording** (needs owner sign-off)
   - Recommendation: the Q1 sentences; owner skims the HUD data page terms once in a browser (A6).
3. **Three small product readings:** (a) one card-level line in `FairRentCheck` rather than one in each tier; (b) real ZIP in sample mode shows the real HUD figure; (c) HUD's area name shown verbatim ("Tulsa, OK HUD Metro FMR Area") instead of "Tulsa metro area".
4. **Grace period** (60 days) and the 65% overall match floor in the generator.
5. **Coverage acceptance:** about 74% of ZCTAs match; the rest (spanning ZIPs, non-ZCTA ZIPs) read "not on file". A later RentCast county tie-break would raise it; out of scope here.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node (generator, checks) | `gen-hud-fmr.mjs` | yes | repo pins `>=24 <25` | — |
| Census `www2.census.gov` (HTTP 200, tokenless) | generator download | yes | 2020 files, 6.8 MB and 16.3 MB | cached copy in `.tools/` |
| HUD USER downloads (`huduser.gov`) | FY2027 workbook | **no for scripts** (HTTP 202 empty WAF page, every URL tried) | — | Owner browser download (Open Question 1) |
| ArcGIS `services.arcgis.com` | measurement only | yes (CORS `*`) | FY2026 | not a data source |
| Federal Register API | citation check | yes | — | — |
| Internet Archive | read HUD API terms | yes | snapshot 2026-02-22 | — |
| gitleaks, Playwright, Chromium | existing gates | not run this session | — | existing CI |

**Missing dependencies with no fallback:** the FY2027 HUD workbook (owner download).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (projects: core, web, scripts, web-browser, with `*-serial` lanes), Playwright 1.65.1 for e2e |
| Config file | `vitest.config.ts` (root projects), `apps/web/vitest.config`/`vite.config.ts`, `tooling/vitest/lanes.ts` |
| Quick run command | `pnpm exec vitest run --project core packages/core/src/markets/fmr.test.ts` (and the same with `--project scripts scripts/gen-hud-fmr.test.ts`, `--project web apps/web/src/lib/data/hud/load.test.ts`) |
| Full suite command | `pnpm test:unit` (all lanes, mandatory before the phase gate); then `pnpm test:e2e` and the Q6 oracles on fresh builds |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DATA-06 | `bedroomColumn`: 0 to 4 map, 5 and 20 are `over`, `-1`, `2.5`, `null` are null | unit (core) | `vitest run --project core packages/core/src/markets/fmr.test.ts` | Wave 0 |
| DATA-06 | `zipFromAddress` extracts `74103` and `74103-1234`, ignores `12345 Main St` without comma, ignores 4 and 6 digit tails | unit (core) | same | Wave 0 |
| DATA-06 | `lookupFmr` returns FY, area name, bedroom, whole-dollar rent; ZIP absent from `zips` gives no-match | unit (core) | same | Wave 0 |
| DATA-06 | Line text has FY, area, bedrooms, "including utilities" and the HUD tag; no `RentCast`/`rentcast` chip near it | component SSR | `vitest run --project web apps/web/src/lib/features/shared/fmr/fmr.ssr.test.ts` | Wave 0 |
| DATA-06 | With a RentCast estimate also on screen: no `%`, no above/below/higher/lower wording, no colour class, HUD block not inside the estimate block, estimate and HUD verdict unchanged | component browser | `vitest run --project web-browser FairRentCheck.browser.test.ts` (extend) | extend existing |
| DATA-06 | Investor: line appears with address `... , OK 74103` and bedrooms 2 with no autofill and no key; analyzer inputs and results unchanged | component browser | `vitest run --project web-browser` on a new `FmrBenchmark.browser.test.ts` | Wave 0 |
| DATA-07 | "What is this?" is a `<details>`; note has the five items in order, the HUD link `rel="external noopener"`, the non-endorsement sentence; banned-terms clean | component + banned gate | `vitest run --project web ...fmr.ssr.test.ts` and `pnpm banned` | Wave 0 |
| DATA-08 | Loader fetches only `asset('data/hud-fmr/fmr.json')`, one request for many lookups, rejects and retries, invalid shape treated as failure | unit (web, injected fetch) | `vitest run --project web apps/web/src/lib/data/hud/load.test.ts` | Wave 0 |
| DATA-08 | Zero RentCast calls and zero external requests while the line renders; call meter unchanged | e2e | `pnpm --filter web exec playwright test renter-fair-rent.spec.ts` (new case) | extend existing |
| DATA-08 | Sample ZIP in sample mode uses fixture and Sample chip; sample ZIP in live mode and unlisted sample-prefix ZIP read not-on-file; real ZIP never reads a fixture | unit (`fmrSource`) + component | core + web tests | Wave 0 |
| DATA-08 | `fmr.json` fixture passes `findProblems` (sample prefixes only) and is regenerated byte-for-byte | unit (scripts) | `vitest run --project scripts scripts/fixtures-guard.test.ts scripts/gen-fixtures.test.ts`; `node scripts/gen-fixtures.mjs --check` | extend existing |
| DATA-08 | `hud-fmr/` is not precached; dotfile and `extension-install` rules unchanged; similarly named path still precached | unit | `vitest run --project web apps/web/src/lib/precache-filter.test.ts` and `--project scripts scripts/service-worker-guard.test.ts` | extend existing |
| DATA-08 | `fetch` allowed in `lib/data/hud`, still banned in `features/shared/fmr`; shared may import the barrel but not `#lib/data/hud/load.ts`; trust claim says five folders | unit | `vitest run --project scripts scripts/eslint-rules.test.ts scripts/trust-claims.test.ts` | extend existing |
| DATA-08 | CSP oracle unchanged | oracle | `pnpm csp:assert` plus `git diff --exit-code apps/web/src/lib/csp-policy.js scripts/assert-csp.mjs` | existing |
| DATA-09 | `staleness`: FY2027 file on 2026-09-30, 2026-10-01, 2027-09-30 ok; 2027-10-01 and 2027-11-29 ok with warning; 2027-11-30 fails; FY2025 file fails on 2026-10-01; FY2029 file on 2026-12-16 fails (future) | unit (scripts) | `vitest run --project scripts scripts/gen-hud-fmr.test.ts` | Wave 0 |
| DATA-09 | `federalFiscalYear` in script and core agree over a date matrix | unit (parity) | scripts test importing core by relative path or a duplicated table | Wave 0 |
| DATA-09 | `gen-hud-fmr.mjs --check` passes on the committed file and fails on each planted defect (list below) | unit (scripts) with temp dir | scripts test | Wave 0 |
| DATA-09 | `fixtures:check` runs both checks; CI quality job has both lines; README row text names HUD | unit | `vitest run --project scripts scripts/readme.test.ts scripts/workflow-gate.test.ts` | extend existing |
| DATA-06..09 | Committed `fmr.json` passes the real-data guard | guard | `pnpm guard` | existing |

### Mutation tests that prove each guard

Each row: apply the mutation, the named test must fail, then revert. Run as an explicit Wave-N task (the owner's "mutation-test the guards" rule); a green suite alone proves nothing.

| # | Guard | Mutation | Test that must go red |
|---|-------|----------|-----------------------|
| M1 | Staleness grace end | change `<` to `<=`, set `GRACE_DAYS` to 0 or 365, drop `cur - 1` | boundary dates 2027-11-29/30 in `gen-hud-fmr.test.ts` |
| M2 | FY boundary | `getUTCMonth() >= 9` to `>= 10` or `>= 8` | 2026-09-30 / 2026-10-01 cases |
| M3 | Future-FY typo guard | delete the `cur + 1` branch | FY2029 case |
| M4 | `--check` exit code | make a stale result exit 0 | CLI test that spawns `--check` with `--now` and a stale file (serial lane) |
| M5 | Spanning ZIP omission | pick first or majority area for a multi-area ZIP | join test with a two-area ZCTA fixture expecting omission |
| M6 | Clean multi-county ZIP kept | require one county | join test with two counties in one area expecting a match |
| M7 | New England uses towns | use county join for state 25 | join test with a split-county ZCTA |
| M8 | Sample-prefix exclusion | remove the 742/702/858 skip in the generator | generator test plus `--check` planted sample-prefix ZIP |
| M9 | Real ZIP never reads fixture; sample ZIP in live reads none | flip `sampleMode` or delete the prefix test in `fmrSource` | four-case `fmrSource` table and the component test |
| M10 | Bedroom cap | `> 4` to `> 5`; map 5 to column 4; treat `null` as 0 | `bedroomColumn` table |
| M11 | No difference (D-03) | add a sentence with a delta, percent or arrow beside both numbers | browser test regex on card text |
| M12 | Not "RentCast" provenance | render `ProvenanceChip` with live provenance in the HUD block | SSR test: zero `[data-provenance-chip="live"]` inside `[data-fmr]`; exactly one `[data-hud-tag]` |
| M13 | Sample chip present | drop the Sample chip in sample mode | `findUnbadgedSampleCards` over the block |
| M14 | Memo does not stick on failure | remove the `memo = null` in `.catch` | loader test: reject then succeed |
| M15 | Single request | remove `memo ??=` | loader test: two lookups, one fetch call |
| M16 | Schema validation | skip `parseHudFmr` | loader test with `rent` of length 4, a negative rent, a bad index |
| M17 | Zero RentCast spend | route the loader through `gateway.get` | e2e `rentcastCalls(net) === 0` and ledger count test |
| M18 | Precache exclusion | remove the `hud-fmr` clause | `precache-filter.test.ts` and `pwa.spec.ts` |
| M19 | ESLint allowlist | remove `lib/data/hud/**` | `eslint-rules.test.ts` adapter-folder case; and with it present, fetch in `features/shared/fmr` still errors |
| M20 | Barrel-only import | import `#lib/data/hud/load.ts` from `features/shared` | `eslint-rules.test.ts` reject case |
| M21 | Trust claim count | leave "four" | `trust-claims.test.ts` |
| M22 | Real-data guard on HUD file | plant `"fips":"4014399999"` in a copy of the file | `findProblems` returns at least one problem (documents Q5) |
| M23 | Fixture rules | put a real ZIP in `fmr.json` fixture `zipCodes`, an `id` without a sample prefix | `fixtures-guard.test.ts` plant cases |
| M24 | Banned terms | plant `fair rent`, `market value`, `appraised` in `copy.ts` | `banned-terms.test.ts` FMR section; then remove `FMR_SCOPE` and confirm the non-vacuity test fails |
| M25 | `--check` integrity (each planted defect fails) | file without `fiscalYear`; non-integer, zero or negative rent; `rent` length not 5; `zips` value out of range; area not referenced; same ZIP twice; ZIP not 5 digits; header and filename FY disagree; Census sha256 missing | one test per defect in `gen-hud-fmr.test.ts` |
| M26 | Coverage floor | lower the 65% floor to 0 | generator test with a mostly unmatched table |
| M27 | No-input handling | render a line for `bedrooms = null` or an invalid ZIP | component test expects empty block |
| M28 | CSP unchanged | add `https://www.huduser.gov` to `connect-src` | `csp:assert`, `provider-hosts.test.ts` |

### Sampling Rate
- **Per task commit:** the quick command for the touched project (core, scripts or web) plus `pnpm banned` and `pnpm guard` when copy or data changes.
- **Per wave merge:** `pnpm test:unit`, `pnpm lint`, `pnpm check`, `pnpm fixtures:check`.
- **Phase gate:** `pnpm verify` order on fresh builds of all three targets (root, sub, configured): `build:*`, `csp:assert`, `seo:assert`, `budget:assert`, `test:e2e` one project at a time with `--workers=2` (owner memory), `pnpm audit:deps` before any push request, then `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `packages/core/src/markets/fmr.ts` and `fmr.test.ts` (DATA-06..08)
- [ ] `scripts/lib/hud-fmr-rules.mjs`, `scripts/gen-hud-fmr.mjs`, `scripts/gen-hud-fmr.test.ts` with a synthetic mini workbook CSV and two mini Census tables (DATA-09)
- [ ] `apps/web/src/lib/data/hud/{load.ts,sample.ts,load.test.ts}` and the barrel export
- [ ] `apps/web/src/lib/features/shared/fmr/` component, copy and tests
- [ ] `fmr.json` fixture generation inside `gen-fixtures.mjs` and its pinned tests
- [ ] Gate edits: ESLint entry, trust claim and test, precache filter and tests, banned-terms scope and tests, `.prettierignore`, `package.json fixtures:check`, `ci.yml` step, README row text
- [ ] Owner: FY2027 workbook (Open Question 1), then the real `fmr.json` and `docs/HUD-FMR-REFRESH.md`
- Framework install: none.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | no accounts; no token anywhere |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | `zod/mini` on the fetched file; strict `^\d{5}$` ZIP and integer bedroom checks in core; generator rejects malformed rows |
| V6 Cryptography | no (hashing only) | `node:crypto` sha256 of Census inputs for provenance; nothing secret |
| V10/V14 Config and supply chain | yes | no new dependency; CSP unchanged; no new host; file is data, not code |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Tampered or truncated data file shown as HUD fact | Tampering | `--check` integrity rules, committed file reviewed in git, schema validation at load, D-09 on failure |
| Misattribution (implying HUD endorsement, or "modified HUD data") | Repudiation | Verbatim numbers and area names, non-endorsement sentence, join labelled as ours |
| ZIP leaving the device | Information disclosure | One file, no per-ZIP URL; no third-party host |
| Wrong area shown with confidence | Spoofing (of data) | Strict single-area rule, omit on ambiguity |
| Stored XSS via area name | Tampering | Render area names as text (Svelte default escaping); never `{@html}` (the repo allows it only in the sanitizer) |
| Real person data in a public file | Information disclosure | `guard-real-data` over the file; data holds no personal data |

## Sources

### Primary (HIGH confidence)
- Federal Register API and full text, doc 2026-17891 (91 FR 56156, published 2026-09-01): effective date, 40th-percentile and gross-rent definition, reevaluation terms. Fetched 2026-12-16.
- HUD ArcGIS feature service `Fair_Market_Rents/FeatureServer/0` (layer JSON, fields, counts, `editingInfo`, CORS headers, county/town point-in-polygon queries). Queried 2026-12-16.
- ArcGIS item JSON `12d2516901f947b5bb4da4e780e35f07` (modified, licenseInfo). Fetched 2026-12-16.
- Census Bureau relationship files `rel2020/zcta520/tab20_zcta520_county20_natl.txt` and `..._cousub20_natl.txt`; 2020 Gazetteer counties and county subdivisions. Downloaded and parsed 2026-12-16.
- The repository at HEAD 0382a318 (all file and line references in Q6 to Q9; the real-data rules module executed on generated data).

### Secondary (MEDIUM confidence)
- Data.gov catalog entry "Fair Market Rents" (access level, rights text, publisher, resource list).
- HUD USER API Terms of Service and "Disclaimer of Liability and Endorsement", via Internet Archive snapshots of 2026-02-22 (huduser.gov itself is WAF-blocked; every scripted request returned HTTP 202 with an empty body, including the FMR page, the xlsx, the notice PDF and the `.ODN` summary).
- 17 U.S.C. 105 (law.cornell.edu); Census API terms page.
- Rhud R package README quoting the HUD API notice sentence (consistent with the archived terms).

### Tertiary (LOW confidence)
- Third-party FY2027 summaries (fedratecalc.com Oklahoma page: Oklahoma County 2BR 1,264 and workbook file name; StartBusinessByState and Padmission: 2,588 areas, reevaluation timeline, SAFMR markers; Novogradac was 403 to fetch). Used only to establish that the ArcGIS layer is not FY2027 and for the workbook file name.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new packages; sizes measured.
- Architecture: HIGH for gates and placement (read from code); MEDIUM for the New England join (unverified FY2027 keying).
- Pitfalls: HIGH for the real-data and trust-claim traps (measured or read); MEDIUM for HUD terms.
- FY2027 workbook format: LOW until the owner provides the file.

**Research date:** 2026-12-16
**Valid until:** 2027-01-15 for source facts (HUD may refresh the ArcGIS layer to FY2027 at any time, which would not change this plan); repo line references go stale with any commit touching the listed files.
