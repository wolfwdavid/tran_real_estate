# Technology Stack: v1.4 "Debt Closure and Depth" (additions only)

**Project:** Tran Real Estate Tools
**Researched:** 2026-12-19
**Scope:** only what the new v1.4 features need. The v1.3 stack (CLAUDE.md "Technology Stack" and PROJECT.md Validated) is not re-researched.

## Verdict

**No new npm dependency is required for any v1.4 feature.** No new CSP host except one (`https://gateway.umami.is`) and only if the owner turns GTM-04 on. The work is data files, a generator extension, ICS string lines, and one owner-side account.

| Feature | Stack change |
|---------|--------------|
| Rate-by-rent sensitivity grid | None. Pure functions in `packages/core` (finance), rendered as an accessible HTML `<table>` (heatmap via CSS classes), not a chart. |
| Printable portfolio summary | None. Existing print CSS plus `window.print()`. pdfmake stays optional and unused. |
| Calendar reminders | None. Add `BEGIN:VALARM` lines in `packages/core/src/agent/ics.ts` (hand-rolled generator, `foldLine`/`escapeText` already exist). Do not add `ics` or `ical-generator`. |
| SAFMR by ZIP | New static JSON file, extend `scripts/gen-hud-fmr.mjs` and `scripts/lib/hud-fmr-rules.mjs`. No library. |
| FMR history | New static JSON file, same generator. No library. |
| FMR in Market Snapshot report | None. Reuse the existing FMR loader and `FmrBenchmark` copy rules. |
| Usage counts (GTM-04) | None in code: `apps/web/src/lib/analytics/{beacon,payload,consent}.ts`, `PUBLIC_ANALYTICS_HOST`, `PUBLIC_ANALYTICS_WEBSITE_ID`, CI vars and `analytics.smoke.ts` already exist (Phase 19, then cut by owner decision P13-4 (b)). Needs an Umami Cloud Hobby website and two repo variables. |
| Debt (budget oracle, extension proof, Dependabot, README routes table) | None. Dependabot PRs follow the pins already in CLAUDE.md (TS `~6.0.3`, Vitest majors matched). |

## 1. HUD Small Area FMR (SAFMR) and history

### Source and format

| Item | Finding | Confidence |
|------|---------|------------|
| What SAFMR is | ZIP-level rents (0 to 4 BR) built from ACS gross rents at ZIP level, published with 90% and 110% payment-standard columns; mandatory for a HUD-designated list of metro areas (65 as of HUD's Aug 2024 designation document; 24 from the 2016 rule plus 41 added, effective 2025-01-01). Once designated, always designated. | MEDIUM (HUD list PDF via search snippet) |
| Bulk file | HUD User publishes SAFMR as an `.xlsx` of all ZIPs with 90%/110% columns (one search snippet says about 2 MB, another about 4.2 MB for a different year; size not pinned). Data.gov mirrors FY2026 as CSV/XLSX/GeoJSON (ZCTA layer, "Dataset Last Updated 2025-10-01"). The Data.gov/ArcGIS copy is a year behind (FY2026), same trap as the FMR layer in Phase 26. | MEDIUM |
| FY2027 availability | The FY2027 FMR notice (FR-6553-N-03, effective 2026-10-01) is published; a FY2027 SAFMR workbook exists per third-party ZIP lookups, but I could not read HUD's page (WAF 403 / empty to automated fetch, same as Phase 26). The exact FY2027 filename must be read by the owner in a browser. | LOW on filename |
| Access path | Same as Phase 26: owner downloads the workbook once a year in a real browser; the generator never downloads. A HUD API token path exists (CORS `*`, bearer token) but is out of scope: it would add a CSP host, a user token field, and a per-ZIP request that tells HUD the user's ZIP. Do not use it. | HIGH (repo decision, v1.3 CONTEXT out-of-scope list) |
| Licence/terms | HUD FMR data on Data.gov: access "Public", no licence named, no-warranty disclaimer only. US Government work. Redistribution in a public repo is consistent with what Phase 26 concluded; HUD's own terms page was unreadable, so the owner should skim it once. Keep the non-endorsement notice in the file header. | MEDIUM |
| Historical FMR | HUD keeps prior-year FMR county/metro files per fiscal year on `huduser.gov/portal/datasets/fmr.html` (same workbook family as `FYnn_FMRs.xlsx`). I did not verify exact filenames or how far back the xlsx layout is compatible. Area codes and names change when OMB redelineates metros (large change at FY2025), so a year-over-year join by area code can silently mismatch. | LOW (could not open HUD pages) |

### Size and delivery (the decision)

Measured from the committed FY2027 `apps/web/static/data/hud-fmr/fmr.json`: 803,814 B raw, 157,358 B gzip. Parts, compact-JSON gzip: `areas` (2,423) 54.9 KB; `zips` (24,963 to area index) 69.9 KB; `spanZips` 20.7 KB. The single file was chosen in Phase 26 because ZIP3 shards (834 files, 553 KB total) make the Pages host see the first three digits of the user's ZIP (privacy decision, DATA-08 "a static same-origin file"). Keep that rule.

Recommended delivery, in order of preference:

1. **Separate lazy files, each one fetched whole, no ZIP in the URL.** Do not grow `fmr.json`.
   - `static/data/hud-fmr/safmr.json`: `{ fy, zips: { "02108": [r0,r1,r2,r3,r4], ... } }`, SAFMR only. **Do not store the 90%/110% columns**: they are a fixed percentage of the SAFMR and are derivable at render time (verify the rounding rule against the workbook in the generator, assert equality in a test, then drop them). Store each value as a delta against the matching metro FMR in `fmr.json` (small signed ints) so gzip does well.
   - Estimate: about 25k ZIPs if HUD publishes every metro ZIP. Raw about 0.5 to 0.9 MB, gzip about 120 to 330 KB (a random-number synthetic test gave 335 KB gzip as the worst case; real rents correlate inside a metro, so expect the lower half). **LOW confidence: measure with the real workbook in the first plan of the phase.** If it exceeds about 250 KB gzip, restrict to the designated SAFMR areas only (about 65 metros, roughly a third of ZIPs) and mark every other ZIP "metro FMR applies" (which is also the correct payment-basis fact).
   - Load only when the user's ZIP is in a SAFMR area. `fmr.json` already knows the area; add a one-bit `safmr: true` flag per area so non-SAFMR users never download the file.
2. **`static/data/hud-fmr/history.json`**: `{ years: [2023..2027], areas: { code: [[r0..r4] per year] } }` keyed by the same area code as `fmr.json`. Area table only (about 55 KB gzip per year if stored naively, delta-encoded across years about 20 to 30 KB each), so 5 years is about 100 to 150 KB gzip, loaded only when the history view or the Market Snapshot report asks for it. **Cap at 5 fiscal years** and drop any area whose code or name changed across the span (render "no history on file", per D-09 "never a guess"). Pre-OMB-2023 years need a crosswalk this project does not have.
3. Rejected: ZIP3 or state shards (leaks ZIP prefix or state to the host; per-state sharding also fails the "no other lookup tells the host where you are" rule, and the files are small enough that it buys nothing); HUD API (CSP host + token + ZIP leak); a service-worker precache (Phase 26 rule: never precache, `cache.addAll` is all-or-nothing); bundling the data into JS (would count against the 60 KB route budget and BUDGET-02).

### Integration points

- `scripts/gen-hud-fmr.mjs --check` and `hud-fmr-rules.mjs` gates: extend to the two new files (staleness, coverage, header assert, no emails/phones via `real-data-rules.mjs`). Add the new directory to `.prettierignore` (already needed for `hud-fmr/`).
- `scripts/lib/xlsx-mini.mjs` (the in-repo xlsx reader) is reused for the SAFMR and prior-year workbooks. Do not add `xlsx`/`sheetjs` (supply-chain surface, and the npm `xlsx` package is unmaintained on npm).
- Copy rules unchanged: "HUD Fair Market Rent" and "benchmark"; never "fair rent", "market rent", "overpriced", "bargain"; HUD figures are never differenced against the RentCast estimate (PROJECT.md key decision). History must be shown as plain figures per fiscal year, with no trend arrows, percent change, or colour (D-03 spirit). The FMR benchmark in the Market Snapshot report is a two-number line, not a verdict.
- The generator's ZIP-to-area join (Census ZCTA relationship files) is not needed for SAFMR itself, because SAFMR is natively ZIP-keyed. SAFMR ZIPs are ZCTAs in HUD's file, so ZIPs that are not ZCTAs (PO box, unique-organisation ZIPs) will not appear. Show the existing D-09 "No HUD Fair Market Rent on file for this ZIP." line, never a nearby ZIP's value.

## 2. .ics VALARM

Emit one `VALARM` inside each `VEVENT`, last property before `END:VEVENT`:

```
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:<same text as SUMMARY, escaped>
TRIGGER:-PT15M
END:VALARM
```

Rules, with sources:

| Rule | Why | Confidence |
|------|-----|------------|
| `ACTION:DISPLAY`, `DESCRIPTION` and a **negative DURATION `TRIGGER`** (`-PT15M`, `-PT1H`, `-P1D`), related to start (default). | RFC 5545 requires ACTION, TRIGGER and (for DISPLAY) DESCRIPTION. Outlook ignores ACTION and DESCRIPTION on import, treats every VALARM as a reminder, and **ignores any VALARM whose TRIGGER is not a DURATION** (so no absolute `VALUE=DATE-TIME` triggers). | HIGH (Microsoft MS-STANOICAL section 2.2.48, updated 2024-08) |
| **One VALARM per VEVENT.** | Outlook uses only the first VALARM with a valid TRIGGER and ignores the rest. Multiple reminders (for example 1 day and 1 hour) will silently collapse in Outlook, so do not promise two. | HIGH (same source) |
| Do not use `REPEAT`/`DURATION` on the alarm, `RELATED=END`, `X-` props, or `ACTION:EMAIL/AUDIO`. | Ignored or not implemented by Outlook. | HIGH (same source) |
| VALARM must be nested in a VEVENT. | Ignored elsewhere. | HIGH (same source) |
| **Existing events are all-day** (`DTSTART;VALUE=DATE`). A relative trigger counts from local midnight at the start of that day, so `-PT15M` fires at 23:45 the previous evening. For all-day follow-ups use a time-of-day offset such as `-PT15H` (09:00 the previous day) or a positive `PT9H` (09:00 the same day). Prefer the negative form for Outlook safety (positive durations are valid RFC 5545 but untested here). For timed viewing events, `-PT15M`/`-PT1H` is right. | RFC 5545 semantics; Outlook behaviour for all-day alarms not verified | MEDIUM |
| **Apple Calendar (macOS, iOS)** honours VALARM on import of an `.ics`. | Long-standing behaviour; a search result also notes Apple's app kept alarms where Google and Outlook did not when subscribing by URL. | MEDIUM (training knowledge plus one forum report) |
| **Google Calendar**: treat VALARM as best-effort, not a guarantee. Multiple user reports say alarms from a generated `.ics` are dropped or only apply when imported by file (not by URL) or on a second import, with no official Google statement either way. | I found no authoritative Google documentation. | LOW (user-reported only: Google support thread 9627602, Stack Overflow 35863320, 7393774) |

**Product consequence:** the reminder offer must say "most calendar apps show this reminder; Google Calendar may use your default reminder instead". The export is read-only and never contacts a calendar API (no OAuth, no new host), so the honest fallback is the in-app due list that already exists. Add a Playwright/vitest check that the emitted text has exactly one VALARM per VEVENT with a DURATION trigger (a unit test on the string, no device needed), and keep the device checks (Apple, Google, Outlook import) as `UAT` rows like the nine deferred ones. Do not claim they are passed without a device.

Keep existing fields: bump nothing in `UID`; reminders change `SEQUENCE` (already derived from export minute) so re-importing updates in Apple/Outlook. A keyless demo of calendar export (debt item W2) uses the same builder.

## 3. Usage counts (GTM-04): what receives the beacon

**Recommendation: Umami Cloud Hobby, via the beacon that already exists. Build nothing.**

| Fact | Value | Confidence |
|------|-------|------------|
| Plan | Hobby: $0, up to 100,000 events/month, **1 website**, 6 months retention. (Some third-party sites say 3 websites; Umami's own pricing page says one. One is enough.) | HIGH (umami.is/pricing fetched 2026-12-19; docs.umami.is FAQ confirms free + 6-month retention) |
| Overage | No free overage; past 100K the account must move to Pro ($20). Events and stored event-data properties each count. Keep it to pageviews plus `data.portal` as today. | MEDIUM |
| Send endpoint | `POST https://gateway.umami.is/api/send`, no auth, valid User-Agent required (a browser supplies one). The older `cloud.umami.is/api/send` appears in v2 docs and is outdated. | HIGH (docs.umami.is/docs/api/sending-stats); probe 2026-12-19: `gateway.umami.is/api/send` returns 405 to a bare HEAD, i.e. it is live and expects POST |
| CORS | Not needed: the beacon is `mode: 'no-cors'`, `text/plain` string body, `credentials: 'omit'`, `keepalive`, so no preflight and the response is opaque. | HIGH (own code, `beacon.ts`) |
| CSP | Add exactly `https://gateway.umami.is` to `connect-src` through the existing single-sourced analytics host (the CSP builder already takes an optional analytics host). Nothing else changes. No `<script>` tag, no `script-src` change. | HIGH (repo: v1.0 audit, `buildCsp`) |
| Privacy | Payload is whitelisted (path, coarse screen class, portal, external referrer origin); GPC/DNT disables it; no cookie. Umami Cloud is a third-party processor of those events, which `privacy` copy must name once the host is live. | HIGH (own code) / MEDIUM (copy owed) |

**What the owner must do (not buildable):** create an Umami Cloud account and a website for `wolfwdavid.github.io`, copy the website id, set repo variables `PUBLIC_ANALYTICS_HOST=https://gateway.umami.is` and `PUBLIC_ANALYTICS_WEBSITE_ID=<id>` (CI already reads them for the `root` target only), redeploy, then run `analytics.smoke.ts` against the live origin and watch one real pageview arrive in Umami. This is the proof Phase 13 could not produce; mark it a UAT row, not a code requirement.

**Free-tier cap gap:** one website per Hobby account matters because the shared `wolfwdavid.github.io` origin hosts other projects. Use the website id for this site only and keep the `hostname`+`url` base-stripping in `payload.ts`; do not add a second website.

### Alternatives considered for the receiver

| Option | Verdict |
|--------|---------|
| **Umami Cloud Hobby** | Chosen. Zero code, already wired and tested, $0, matches the "first-party fetch beacon, named host in connect-src" rule. |
| Self-hosted Umami | Needs a server and a DB; violates "no backend, $0". |
| Cloudflare Worker + KV/Analytics Engine as the receiver | Stays $0 (free Workers tier) and puts you in control of the data, but it is a new deployable, a new CSP host, an abuse surface (anyone can POST counts), and a rewrite of `payload.ts` to a custom contract. Only worth it if Umami Hobby's 100K cap is hit or Umami changes terms. LOW (not verified in this run). |
| GoatCounter | Free for non-commercial use and has a simple count endpoint; this site is a GTM/lead-generation product, so "non-commercial" is arguable. Not verified. LOW. Rejected. |
| Cloudflare Web Analytics / GA4 / Plausible script | Script tags on an origin that stores user keys. Forbidden by the standing rule. |
| Counting from GitHub Pages traffic insights | Only 14 days, owner-only, repo-level, no pages by portal. Not a product feature. |
| Static counter image/pixel to a third host | Same CSP host cost as Umami with worse data and no consent-gating. |

## 4. Installation

```bash
# Nothing to install for v1.4 features.
# Debt only: Dependabot PRs land through pnpm; keep the pins in CLAUDE.md
#   (typescript ~6.0.3, vitest + @vitest/browser-playwright same major, pnpm 12.18.0).
```

## What NOT to add

| Avoid | Why | Instead |
|-------|-----|---------|
| `ics`, `ical-generator`, `ical.js` | A 30-line string builder already exists with RFC 5545 folding and escaping; the library adds weight and Outlook-specific behaviour is a byte-level concern. | Extend `buildIcs` |
| `xlsx` / SheetJS in the web app or generator | Already have `xlsx-mini.mjs`; avoid the heavy, off-npm-registry package. | `scripts/lib/xlsx-mini.mjs` |
| HUD User API, a HUD token field, runtime HUD fetches | New CSP host, secret storage, ZIP leak to a third party. | Committed static JSON |
| ZIP3 / per-state shards for SAFMR | Tells the Pages host (and the logs it keeps) the user's ZIP prefix or state. | Whole-file lazy fetch, flagged by area |
| Umami's `script.js`, GA4, Plausible, Cloudflare beacon | Third-party script tags on a key-holding origin. | Existing fetch beacon |
| A new charting library for the sensitivity grid | A rate-by-rent grid is a 2-D table of numbers; a table is more accessible and prints cleanly. | HTML `<table>` with CSS-class cell shading plus text values (contrast-safe, no colour-only meaning) |
| pdfmake for the portfolio summary | Print CSS is the primary export path (CLAUDE.md override). | Print stylesheet |
| Precaching the new HUD files in the service worker | Phase 26 rule and `cache.addAll` all-or-nothing install risk. | Runtime fetch, in-memory memo |

## Sources

- [Microsoft MS-STANOICAL, RFC 5545 section 3.6.6 Alarm Component](https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/908dc008-2a3a-48c1-88d0-633cdc0aaeee) (Outlook VALARM import rules, updated 2024-08-20). HIGH
- [Google Calendar help thread "Google Calendar ignores Alarms (Notifications) in Events!"](https://support.google.com/calendar/thread/9627602?hl=en), Stack Overflow [valarms not recognized by google calendar](https://kaweah.freedombox.rocks/kiwix/stackoverflow.com_en_all_2023-11/questions/35863320/valarms-from-icalendars-ics-not-being-recognized-by-google-calendar), [ics alarms not appearing in Google Calendar or Outlook](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/7393774/ics-alarms-are-not-appearing-in-google-calendar-or-outlook). LOW (user reports; thread body truncated on fetch)
- [Umami pricing](https://umami.is/pricing) (fetched 2026-12-19: Hobby $0, 100K events, 1 website, 6 months). HIGH. [Umami Cloud FAQ](https://docs.umami.is/docs/cloud/faq). HIGH
- [Umami: Sending stats](https://docs.umami.is/docs/api/sending-stats) (`gateway.umami.is/api/send`, User-Agent required). HIGH. Live HEAD probe 2026-12-19. HIGH
- [Data.gov: SAFMR Zip Code Tab Areas (FY2026)](https://catalog.data.gov/dataset/safmr-zip-code-tab-areas) (formats, public access, disclaimer, no licence). MEDIUM
- [HUD SAFMR methodology FY26](https://www.huduser.gov/portal/datasets/fmr/FY26-Public-SAFMR-Methodology.docx), [HUD list of required metropolitan areas](https://www.hud.gov/sites/dfiles/PA/documents/List_Required_Metropolitan_Areas.pdf), [HUD designated SAFMR areas](https://www.huduser.gov/portal/datasets/fmr/fmr2025/designated-safmr-areas.pdf): visible only as search snippets (the pages are behind a WAF for automated fetch). MEDIUM/LOW
- [FY2027 FMR notice FR-6553-N-03](https://public-inspection.federalregister.gov/2026-17891.pdf) (search snippet). MEDIUM
- Repo evidence: `apps/web/static/data/hud-fmr/fmr.json` measured 2026-12-19; `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-RESEARCH.md` (Q1 terms, Q4 shard decision); `apps/web/src/lib/analytics/*`; `packages/core/src/agent/ics.ts`; `.github/workflows/ci.yml`. HIGH
