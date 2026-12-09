# Technology Stack: v1.3 "Portal Features" additions

**Project:** Tran Real Estate
**Researched:** 2026-12-09
**Scope:** Only what the 8 new features need. The v1.0 stack (Kit 3, Svelte 5, Dexie, bits-ui, LayerChart, etc.) is validated and not re-researched. The v1.0 research is archived at `.planning/milestones/v1.0-research/`.

## Headline Findings

1. **Net new npm dependencies for the whole milestone: ZERO.** Sliders already exist (`slider` is installed under `apps/web/src/lib/components/ui/`), `.ics` is a ~40-line pure function, and HUD FMR data ships as a static JSON asset.
2. **HUD USER FMR API is NOT usable from the browser.** It needs a Bearer token, and it sends no CORS headers (measured, see below). Do not offer a bring-your-own-HUD-token flow.
3. **Recommended HUD source: bundle a compact FMR table as a lazy static JSON asset** (about 179 KB raw, 56 KB gzipped for all 2,622 FMR areas, measured). It loads via `fetch(resolve('/data/hud-fmr-fy26.json'))`, so there is no CSP change, no third-party call at runtime, and it counts as data, not JS, against the 60 KB budget.
4. **Open problem the roadmap must resolve: the address-to-FMR-area crosswalk.** RentCast's schema in this repo carries `county` (name), `state`, `zipCode`, not county FIPS (`apps/web/src/lib/data/rentcast/schemas.ts`). Non-metro areas are named "Washington County, OH" and match by county name plus state. Metro areas (about half the population) are named like "Abilene, TX MSA" and need a county-to-FMR-area crosswalk that I could NOT download (HUD's file host sits behind an AWS WAF JS challenge). See "Crosswalk" below.
5. **ZIP-level Small Area FMR is not available as a clean $0 programmatic source.** The only ArcGIS "Small Area Fair Market Rents" layer is ZIP polygons with no rent columns. Ship county/metro FMR for v1.3 and defer SAFMR by ZIP.

## Recommended Stack (additions only)

### Per-feature decisions

| # | Feature | Addition | Why | Confidence |
|---|---------|----------|-----|------------|
| 1 | Price-dropped / likely-rented badges | None. Pure function over stored listing history in Dexie. | Data already stored; badges are derivations. | HIGH |
| 2 | Sensitivity sliders (rent, rate, vacancy) | None. Reuse the installed shadcn `slider` (bits-ui 2.22.0). Pair with the existing integer-cents deal math in a `$derived`. | The slider component is already in `ui/`. A live-recompute is a rune derivation; no library. Keep inputs in integer units (basis points for rate and vacancy, cents for rent) and format at the edge. Verify keyboard step and `aria-valuetext` in the existing axe E2E run. | HIGH |
| 3 | Owned-portfolio tracking | None. New Dexie table via the existing schema-versioning path. | Same pattern as CRM tables. Validate imports with the existing `zod/mini`. | HIGH |
| 4 | Follow-up tasks to `.ics` | None. Hand-written RFC 5545 serializer (see below). Do NOT add `ics`. | See below. | HIGH |
| 5 | Fair Housing checker page | None. Mount the existing deterministic checker on a new prerendered route. | Logic exists. | HIGH |
| 6 | "What Tran never does" page | None. Static prerendered copy. | | HIGH |
| 7 | Extension install page | None. Static page linking the GitHub Release zip. | See CSP note below on outbound links. | HIGH |
| 8 | HUD FMR benchmarks | None (npm). One build-time script plus one static JSON asset. | See HUD section. | MEDIUM |

### `.ics` generation: hand-write it

`ics` is at 3.12.4 on npm (verified 2026-12-09); its dependencies are `yup`, `nanoid`, `runes2`. That is a validation library plus an id generator for what is a plain-text format. Per the repo rule "never add a dependency for a few lines", write a ~40-line `buildIcs(tasks)` pure function in `$lib` and unit-test it with Vitest.

Rules the function must enforce (RFC 5545; MEDIUM confidence, from the RFC and training knowledge, not re-fetched):

- `CRLF` (`\r\n`) line endings, and a trailing CRLF.
- Fold lines longer than 75 octets (octets, not characters; fold on UTF-8 boundaries, continuation line starts with one space).
- Escape `\`, `;`, `,` and newlines in TEXT values (`\\`, `\;`, `\,`, `\n`).
- Required: `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, and per event `UID`, `DTSTAMP` (UTC, `YYYYMMDDTHHMMSSZ`), `DTSTART`, `SUMMARY`.
- Use all-day events for due dates (`DTSTART;VALUE=DATE:YYYYMMDD`) unless the CRM stores a time. This avoids timezone/VTIMEZONE complexity entirely.
- `UID` must be stable per task (for example `${task.id}@tran-real-estate`) so re-exporting updates instead of duplicating in the calendar app.
- Use `VTODO` only if the owner wants task semantics; calendar apps import `VEVENT` more reliably. Recommend `VEVENT` plus an optional `VALARM` (`TRIGGER:-PT15M`, `ACTION:DISPLAY`).
- Download via `Blob` + `URL.createObjectURL` + a temporary `<a download>`. `blob:` navigation needs no `connect-src` entry.
- Privacy: do not put client PII in `SUMMARY` by default. The file lands in third-party calendar apps. Make "include client name" an explicit opt-in.
- Test with a fixture round-trip and a long-line fold test (multi-byte characters straddling byte 75).

### Sliders: nothing more needed

Do not add another slider or form library. bits-ui `Slider` (2.22.0 installed; 2.24.0 is latest on npm, no need to bump for this milestone) already gives ARIA slider semantics and keyboard control. Throttle nothing: deal math is pure integer arithmetic and trivially fast. If LayerChart is used to chart sensitivity, it is already in the graph and lazy.

## HUD Fair Market Rent: evidence and decision

### Option A: HUD USER FMR API (`https://www.huduser.gov/hudapi/public/fmr`)

| Question | Finding | Source | Confidence |
|----------|---------|--------|------------|
| Token required | Yes. Unauthenticated `GET /hudapi/public/fmr/listStates` returns `401 Unauthorized`. HUD guidance: create a token in the HUD USER portal and send `Authorization: Bearer <token>`. | Live request 2026-12-09; web search of HUD guidance | HIGH (401) / MEDIUM (flow) |
| CORS | **No CORS headers.** A `GET` (401) with `Origin: https://wolfwdavid.github.io` returned no `Access-Control-Allow-Origin`. An `OPTIONS` preflight (`Access-Control-Request-Headers: authorization`) returned `200` with `Allow: GET,HEAD` and no `Access-Control-Allow-*` headers. A browser would block the Authorization-bearing call. | Live curl 2026-12-09 | HIGH for the unauthenticated endpoint and preflight; the authenticated path cannot differ for a preflight, which carries no token |
| Rate limit | Response header `X-RateLimit-Limit: 60`. Search results cite the HUD API terms page as 60 queries per minute. | Live header; search snippet of HUD terms | HIGH (header) / MEDIUM (terms text) |
| Terms | HUD may monitor use for compliance; HUD data must not be altered while still presented as HUD's. I could not read the terms page itself. | Search snippet only | LOW |
| Fits BYOK? | **No.** Even with a user-supplied token, CORS blocks it. The only workaround is a proxy, which the project forbids (no backend, and public proxies would see the token). Also adds `huduser.gov` to `connect-src` for nothing. | Derived | HIGH |

**Verdict: reject the live API for the browser.** It could only be used at build time (a script run by the owner with the owner's own token, output committed as static data), which is Option B.

### Option B (RECOMMENDED): bundle FMR as a static, lazily loaded JSON asset

| Question | Finding | Confidence |
|----------|---------|------------|
| Licence | HUD marks the dataset Access Rights "Public" on Data.gov; no named licence, and a disclaimer of warranty. US federal government work, effectively public domain, but attribution plus an "as of FY2026, not a rent guarantee" label is the safe use. I did not find an explicit "public domain" statement on huduser.gov (page not fetchable). | MEDIUM |
| Update cadence | Annual; FMRs take effect October 1. Data.gov shows the FY2026 layer last updated 2026-04-20 (a revised FY2026 notice for seven areas was published 2026-04-21 in the Federal Register). FY2027 FMRs should publish around Aug-Sep 2027. | MEDIUM |
| Size | All 2,622 FMR areas (metro + non-metro county, 0 to 4 bedrooms): **179,222 bytes raw, 56,339 bytes gzipped**, as a compact array-of-arrays `[code, name, br0, br1, br2, br3, br4]`. Measured from the live ArcGIS table, geometry excluded. GitHub Pages serves gzip, so the transfer is about 56 KB. A per-state split (about 52 files, 1-5 KB each) cuts that further and is the better choice if the benchmark appears only on a property detail view. | HIGH |
| Cost against 60 KB JS budget | None. It is a fetched JSON asset, not bundled JS. Fetch on demand (property detail or analyzer), cache in Dexie keyed by dataset year. | HIGH |
| CSP | No change: same-origin `fetch` is covered by `connect-src 'self'`. | HIGH |
| Small Area FMR by ZIP | HUD publishes SAFMR by ZIP (large, around 2.2 MB xlsx in the FY2024 listing per search snippet), but the file is behind HUD's WAF challenge and I could not fetch it or verify the FY2026 name, size, or coverage. HUD's ArcGIS "Small Area Fair Market Rents" feature layer (`HUD_PDR_Small_Area_Fair_Market_Rents`, 33,791 ZIP polygons) has only ZCTA geometry fields, no rent columns. SAFMR also covers only designated metros. | HIGH (layer has no rents) / LOW (xlsx details) |

### How to build the asset (build-time, not runtime)

Add a Node script `scripts/build-hud-fmr.mjs` (no new dependency; native `fetch` plus `JSON.stringify`) that:

1. Pages through the public HUD ArcGIS Feature Service `https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services/Fair_Market_Rents/FeatureServer/0/query` with `returnGeometry=false`, `resultOffset`/`resultRecordCount=1000` (server `maxRecordCount` is 1000, 3 pages), `orderByFields=OBJECTID`, `f=json`.
2. Writes `apps/web/static/data/hud-fmr-fy26.json` as `{ fy: 2026, source, fetchedAt, rows: [...] }` in whole dollars.
3. Is run manually once a year (October to November), and the diff is reviewed.

Verified on that service: CORS `Access-Control-Allow-Origin: *`, no token, fields `FMR_CODE, FMR_AREANAME, FMR_0BDR..FMR_4BDR`, 2,622 records, `FMR_CODE` always 16 chars (`METRO10180M10180` for metros, `NCNTY39167N39167` for non-metro counties where `39167` is the county FIPS-style key). This is HUD's own ArcGIS organisation (owner id `VTyQ9soqVukalItT`, "U.S. Department of Housing and Urban Development" copyright text), so the data is legitimate. HUD's `data.gov` entry lists this exact service and a CSV export.

Fixtures: the committed asset is real federal data, not third-party licensed data, but the repo rule is "never commit real third-party data responses". Resolve in the plan: either (a) accept the asset as an explicit, documented exception because it is public federal data, or (b) generate it in CI at deploy time and keep it out of git. Unit and E2E tests must still use a hand-authored synthetic mini-table (about 5 fictional areas), never the real file.

### Why not call ArcGIS from the browser at runtime

CORS is open (`*`), so it would technically work, but: it needs `https://services.arcgis.com` added to the strict `connect-src`, it sends the user's coordinates to a third party if used for point-in-polygon, it can break silently if HUD re-hosts the layer, and the data changes once a year, so a runtime fetch buys nothing. Rejected.

### Crosswalk (needs a decision before the HUD phase)

The FMR table is keyed by FMR area, not by county or ZIP. Matching rules:

- **Non-metro counties (`NCNTY` codes):** match on county name plus state against `FMR_AREANAME` ("Washington County, OH"). RentCast supplies `county` and `state`. Normalise suffixes (Parish, Borough, City).
- **Metro areas (`METRO` codes, names like "Reno, NV HUD Metro FMR Area"):** need a county-to-area crosswalk. HUD's county-level FMR workbook carries it (county FIPS plus HUD area code), but I could not download it (WAF challenge). Two options for the plan:
  1. Build the crosswalk offline by point-in-polygon: query the ArcGIS layer with each county's Census centroid (3,200 queries, once a year, build-time only). Slow but fully automatable with no new dependency, and it never reaches production.
  2. The owner downloads HUD's county-level FMR xlsx manually in a browser and the script converts it. Simpler, but a manual step.
- Add a `countyFips` field to the RentCast Zod schema only if the live API actually returns it (the repo schema does not model it today; `countyFips` appears only in a test file). Verify against a real response before relying on it. Otherwise key by county name plus state.
- ZIP to county is NOT 1:1; ZIPs cross counties. If only a ZIP is known, show the FMR only when the ZIP maps to one FMR area, otherwise label "multiple areas".

Mark this whole feature as the **phase most likely to need `/gsd-research-phase`**.

### UI and legal guardrails for the HUD benchmark

- Label clearly: "HUD Fair Market Rent, FY2026, area: <name>" next to the RentCast estimate. FMR is a 40th-percentile gross rent (base rent plus utilities) used for Section 8 payment standards, **not a market rent comparison and not an appraisal**. Never merge or average it with the RentCast number. This matters under the "never implies appraisal or investment advice" brand rule.
- Show the dataset year and an "outdated after October" hint when the loaded year is older than the current federal fiscal year.
- Do not alter HUD values (terms snippet); display as published, in whole dollars.

## What NOT to add

| Avoid | Why | Instead |
|-------|-----|---------|
| `ics` (3.12.4), `ical-generator`, `ical.js` | Pulls in `yup`, `nanoid` and friends for a ~40-line text serializer; repo rule against dependencies for a few lines. | Hand-written `buildIcs` plus tests. |
| A HUD API token field in Settings | CORS blocks the browser call, so the field could never work. | Static asset. |
| CORS proxy or Cloudflare Worker for HUD | Violates "no backend"; public proxies see the token. | Static asset. |
| Runtime fetch from `services.arcgis.com` | Needs a new `connect-src` host, third-party dependency, no benefit for annual data. | Build-time script. |
| A second slider or form-state library | `slider` already installed. | Existing shadcn `slider` plus `$state`/`$derived`. |
| Bundling the JSON into JS (`import data from ...`) | Counts against the 60 KB gzipped route budget and blocks first paint. | `fetch()` from `static/` on demand. |
| `xlsx` / SheetJS or CSV parsers | Only needed if parsing HUD xlsx at runtime. Do the conversion at build time. If the owner chooses manual xlsx download, run the conversion in a throwaway local script, not as an app dependency. | Build script emits JSON. |
| SAFMR-by-ZIP in v1.3 | No clean programmatic tabular source verified; large; covers only designated metros. | Defer; revisit when HUD's ZIP file is reachable. |
| `Content-Security-Policy` change for `.ics` or the extension zip | Not needed. The release zip is a normal `<a href>` navigation to `github.com` / `objects.githubusercontent.com`, which `connect-src` does not govern. | Plain link with `rel="noopener noreferrer"`. If the CSP meta also sets `navigate-to` or `form-action` restrictions, check (this repo's exact CSP directives were not re-read). |

## Feature 7 notes (extension install page)

The extension ships as a GitHub Release zip. A static page can link to the Releases URL (the stable `https://github.com/wolfwdavid/tran_real_estate/releases/latest` page) rather than hardcode an asset URL, which changes per version. Avoid fetching the GitHub API from the browser for the latest version: it would need `https://api.github.com` in `connect-src` and is rate limited to 60 requests per hour per IP unauthenticated. Optionally bake the version into the page at build time from `apps/extension/package.json` (no runtime call). Load-unpacked steps are static copy with screenshots (self-hosted).

## Installation

```bash
# Nothing to install for v1.3.
# New files only:
#   scripts/build-hud-fmr.mjs                    (build-time, native fetch)
#   apps/web/static/data/hud-fmr-fy26.json       (generated asset, ~179 KB raw / ~56 KB gzip)
#   apps/web/src/lib/ics/build-ics.ts + test     (~40 lines)
```

## Version notes (verified on npm 2026-12-09)

| Package | In repo | Latest | Action |
|---------|---------|--------|--------|
| bits-ui | 2.22.0 | 2.24.0 | No bump required for this milestone. |
| ics | not installed | 3.12.4 | Do not add. |

## Not verified (explicit gaps)

- HUD USER API terms page and the HUD FMR dataset page: not readable (WAF JS challenge returns an empty 202; web fetcher returned nothing). Terms content and the 60/min figure beyond the response header come from search snippets (LOW to MEDIUM).
- Whether the authenticated HUD API adds CORS headers: inferred NO from the unauthenticated GET and preflight; a preflight carries no token, so this is strong but not a test with a real token.
- HUD's FY2026 county-level xlsx and SAFMR-by-ZIP file names and sizes: not fetched.
- Whether RentCast returns county FIPS: not verified against a live response.
- An explicit HUD licence/public-domain statement: not found; relied on Data.gov "Public" access rights.
- The repo's current `kit.csp` directives were not re-read; the CLAUDE.md summary shows only `connect-src`.

## Sources

- Live requests 2026-12-09 to `https://www.huduser.gov/hudapi/public/fmr/listStates` (401, `X-RateLimit-Limit: 60`, no ACAO, OPTIONS with no CORS headers). HIGH
- Live requests to `https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services/Fair_Market_Rents/FeatureServer/0` (CORS `*`, 2,622 records, schema, paging, size measurement) and `.../HUD_PDR_Small_Area_Fair_Market_Rents/FeatureServer/0` (33,791 ZIP polygons, no rent fields). HIGH
- [Data.gov: Fair Market Rents](https://catalog.data.gov/dataset/fair-market-rents): service and CSV URLs, "Public" access rights, annual cadence, last updated 2026-04-20. MEDIUM
- [HUD FMR dataset page](https://www.huduser.gov/portal/datasets/fmr.html), [HUD FMR API page](https://www.huduser.gov/portal/dataset/fmr-api.html): referenced by search results, content not retrievable. LOW
- [Federal Register, FY2026 FMR notice (2025-08-22)](https://www.govinfo.gov/content/pkg/FR-2025-08-22/html/2025-16060.htm) and [revision (2026-04-21)](https://www.govinfo.gov/content/pkg/FR-2026-04-21/html/2026-07741.htm): annual cadence, seven-area revision. MEDIUM
- [apis.io HUD FMR API listing](https://apis.io/apis/hud/hud-fair-market-rents-api/): base URL and endpoints. LOW
- npm registry (`npm view ics`, `npm view bits-ui`), 2026-12-09. HIGH
- Repo inspection: `apps/web/src/lib/components/ui/slider/`, `apps/web/src/lib/data/rentcast/schemas.ts`, `CLAUDE.md`. HIGH
