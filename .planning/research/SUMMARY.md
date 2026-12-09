# Project Research Summary: v1.3 Portal Features

**Project:** Tran Real Estate (Tran Real Estate Tools)
**Domain:** Browser-only, $0, static SvelteKit 3 real-estate tools site
**Researched:** 2026-12-09
**Confidence:** MEDIUM overall (HIGH on repo integration, MEDIUM on iCalendar and sizes, LOW on HUD terms and crosswalk)

> The v1.0 research overrides remain in force: raw-fetch LLM adapters, print CSS first, prerender with no `[param]` routes, the RentCast 40-of-50 budget and TTLs, key handling, first-party analytics only, origin, brand, data hygiene and commit rules. They live in `CLAUDE.md` ("Research Reconciliation Overrides") and in the archive at `.planning/milestones/v1.0-research/`.

## Executive Summary

v1.3 adds eight features to a live app. None needs a new npm dependency, a backend, a new CSP host or a new secret.

- Six are derivations or static pages over data the repo already has: badges over stored listing history, sliders over the unchanged pure `analyze()`, `.ics` from the date-only `Task` model, and three prerendered public pages.
- Owned portfolio needs the milestone's only Dexie bump (`version(8)`) plus backup registration.
- HUD Fair Market Rent is the only feature with real unknowns.

The approach keeps each feature on an existing seam: pure core functions with an injected `now` and thin Svelte wrappers; a hand-written `.ics` serializer; the Fair Housing checker as a lazy island; HUD data as a build-time static JSON asset fetched same-origin. The HUD live API is rejected for the browser: it needs a bearer token and sends no CORS headers (probed on 2026-12-09 by three researchers independently).

The main risks are wording and honesty: "likely rented" inferred from absence, "Fair Market Rent" read as "fair rent", the checker read as legal clearance, and trust-page absolutes that the code later breaks. The second risk class is gates: each new public page touches seven registries, the checker threatens the 60 KB route budget, and the portfolio table must land in backup and its pinned tests together.

## Key Findings

### Stack additions

- Zero new npm dependencies. Do NOT add `ics`, `ical-generator`, `ical.js`, `xlsx`, a CORS proxy, or a HUD token field.
- `buildIcs()` in core is about 40 lines following RFC 5545: CRLF, 75-octet fold on UTF-8 boundaries, TEXT escaping, stable UID, `DTSTAMP`, all-day `VALUE=DATE` with exclusive end. It downloads via Blob and needs no CSP change.
- HUD FMR is a static JSON built by `scripts/gen-hud-fmr.mjs` (native fetch, run yearly by the owner in October to November) from HUD's public ArcGIS `Fair_Market_Rents` table. The full national table measured 179 KB raw and 56 KB gzipped (2,622 areas). It counts as data, not JS, against the 60 KB budget.
- Repo touches for HUD: an ESLint fetch allowlist entry for `lib/data/hud`, an `isPrecacheable` exclusion for the service worker, a synthetic FMR fixture for sample mode, and a distinct `hud` provenance type.
- Small Area FMR by ZIP is deferred.

### Table stakes

- **Badges:** "Price dropped" chip with amount, percent and date, scoped to the current listing episode, at 0 RentCast calls and with an "as of" stamp. "No longer listed" only on positive evidence (a stored delisted event or Inactive status), never from absence in a search.
- **Sliders:** rent, rate and vacancy, each with a paired number input; baseline vs adjusted with deltas; a reset; no write-back without an explicit "Apply to deal"; at baseline the result equals the saved result exactly.
- **Portfolio:** user-entered rows with per-property math through the same analyzer, and rollups; "Mark as owned" from a saved deal; included in backup and import.
- **`.ics`:** per-task and bulk export as all-day events with a stable UID and correct escaping and folding; completed and deleted tasks excluded; no `METHOD` and no `ATTENDEE`; contact PII off by default.
- **Fair Housing checker:** paste, inline marks, reasons and alternatives; proven zero-network; a scope statement; never a "pass" state.
- **Trust page:** true "never" statements; a "what leaves your browser" table; how to verify; a last-updated date.
- **Install page:** separate Chrome and Edge steps; Releases link; checksum steps; permissions; a non-affiliation line.
- **HUD benchmark:** shown beside the RentCast estimate, never merged with it; labelled "HUD Fair Market Rent, FY, area, bedrooms"; caveat that it is a 40th-percentile gross rent for voucher programs, not a market rent.
- **Differentiators (cheap):** evidence line under badges, slider break-evens, lease-end list, `.ics` preview, lexicon version stamp, claim-to-evidence links.
- **Defer:** rate x rent grid, portfolio print view, loan balance and equity, FMR history, FMR in Market Snapshot, SAFMR by ZIP, VALARM, per-property auto-refresh. Voucher filtering: never.

### Architecture

- No structural change. New pieces: pure core modules (`renter/badges`, `finance/sensitivity`, `finance/portfolio`, `crm/ics`, `fair-housing/segment`, `markets/fmr`), one Dexie table, one static data directory, three marketing routes and a generator script.
- Badges derive from `Listing.history`. The "no longer listed" badge is wired only to shortlist, detail and the saved-search "gone" count, because search is Active-only.
- `applySensitivity(inputs, deltas)` produces `DealInputs`, and the unchanged `analyze()` runs twice. Slider state lives outside `AnalyzerForm`; it never autosaves and never reaches memo or print.
- A portfolio row is a copy of the deal inputs, not a pointer, and is a built-in backup registry entry.
- The checker is a marketing-safe island importing only `@tran/core/fair-housing`. `segmentText` moves to core. It loads by dynamic `import()`, which the budget oracle does not count (document this honestly and measure it).
- The HUD loader sits outside the RentCast gateway with its own provenance type, so the 50-call meter is untouched.
- A new public page changes seven registries: route, footer link and sitemap glob; CSP `EXPECTED_PAGES`; budget `HARD` and launch-audit; E2E `routes.ts`; README. An unlinked route fails the build, so do all three public pages in one phase.

### Critical pitfalls

1. **"Likely rented" from absence.** Absence has many causes (truncation, filters, stale cache, relisting). Use positive evidence only, with an "as of" date and hedged copy.
2. **Slider drift and write storms.** Integer cents and basis points; slider-at-centre equals the saved result on the nine reference deals; zero Dexie writes while dragging; mutation-prove the reset guard.
3. **New Dexie table without full registration.** One additive `version(8)`; update `backup-registry.ts` and the pinned tests (`db.test.ts` verno 7 in three places, `backup-registry.test.ts`, `schema-registry.test.ts`, the DEBT-05 seed count); test importing an old backup that lacks the table.
4. **HUD framed as live API or "fair rent".** Static asset only. Never average or colour against RentCast, never prefill rent, never filter or rank by voucher status.
5. **Public copy that over-promises.** The checker gets no pass state. Each trust claim is bound to a test in a claims-to-evidence table, with a drift test.
6. **Gate collisions.** The checker budget (lexicon alone about 5.2 KB gz, `/tools/` at 52.3 KB, calculators about 59.7 KB); the banned-terms gate trips on example phrases; `(public)` is noindex, so use `(marketing)`; footer links add shared JS everywhere.

## Resolved Disagreements

| # | Disagreement | Decision | Reason |
|---|---|---|---|
| 1 | Native range (PITFALLS) vs shadcn slider (STACK) | Use the installed shadcn slider with a paired number input. Measure the `/investor/analyze/` budget before and after as the phase's first task; fall back to native `<input type="range">` only if headroom is too small. | Already in `components/ui/slider`, so no dependency. The route is tight, but that is measurable. |
| 2 | VALARM toggle (FEATURES) vs leave out (PITFALLS) | Leave VALARM out of v1.3. The UI promises only "adds events to your calendar". | Smallest complete change; Google may ignore imported alarms (unverified), so reminders cannot be promised. |
| 3 | Releases list (ARCHITECTURE, PITFALLS) vs `releases/latest` (STACK) | Link to the Releases list, the URL the footer already uses. | `latest` breaks as soon as any non-`ext-v*` release exists. No GitHub API call (would need a new `connect-src` host). |
| 4 | RentCast county | Settled from the code: `listingSchema` (`apps/web/src/lib/data/rentcast/schemas.ts` line 44) has `county: str` (a nullish name); `mappers.ts` and the domain `Listing` (`packages/core/src/listings/types.ts`) do NOT carry it; no `countyFips` anywhere. | Today the join key is ZIP plus city and state. Passing county through is a one-field mapper change, but stored snapshots would lack it. The key choice goes to the HUD research phase. |
| 5 | "Likely rented" vs hedged label | Default to "No longer listed" with an "as of" date and evidence ("Delisted <date>"). No "rented" in the label. | Absence is not proof, and a RentCast removal also covers withdrawn listings. Owner may choose otherwise (Open Decision 1). |

Other reconciliations:

- **Drop window and noise floor:** one pure core function; 14 days as a named constant plus a minimum delta, both labelled assumptions. Null rents never badge. A relist at a lower price shows "Relisted", not a drop.
- **Sample mode:** invented metros get synthetic FMR from a fixture. Real HUD numbers never appear next to fictional metros.
- **Committing the HUD JSON:** treat it as public federal data with the source and fiscal year in the file header; tests use a synthetic mini-table. If the HUD terms check fails, generate it in CI and keep it out of git.

## Implications for Roadmap (phases continue at 22)

**Phase 22: Public pages (trust, extension install, Fair Housing checker).** Independent of everything else; edits the shared registries once and surfaces budget risk early. Inner order: size spike on a throwaway build; install page with a parity test against `docs/EXTENSION-INSTALL.md`; checker (move `segmentText` to core, lazy island, banned-terms exemption with a non-vacuity test); trust page last, re-read against the shipped code.

**Phase 23: Renter badges + agent `.ics`.** Two parallel plans, schema-free.

**Phase 24: Investor sensitivity sliders.** Schema-free; lands before HUD because both touch the analyzer and estimate components. Includes the mutation test on the reset guard.

**Phase 25: Owned portfolio.** The one Dexie bump. Field allowlist (no tax, depreciation, IRR or sell signals) and no auto-refresh.

**Phase 26: HUD Fair Market Rent.** Most uncertainty and most gates. Delivers the generator plus `--check`, the static JSON, the service-worker precache exclusion and ESLint allowlist, a synthetic fixture, the `FmrBenchmark` component and `hud` provenance type, and a fiscal-year staleness gate.

**Research flags**

- **Phase 26 needs its own research before planning.** Open: HUD terms and attribution, FY2026 vs FY2027 availability, the county/ZIP-to-FMR-area crosswalk, SAFMR scope, shard size.
- Phase 22 needs a measurement spike, not research.
- Phases 23, 24 and 25 are standard patterns. Phase 23 should confirm the `Task` date shape (read as `YYYY-MM-DD` by one researcher).

## Confidence

| Area | Confidence | Notes |
|---|---|---|
| Stack | MEDIUM | Zero-dependency conclusion is HIGH. The HUD half is MEDIUM to LOW (terms page unreadable behind a WAF). |
| Features | MEDIUM | HUD definition and the Chrome/Edge steps are from official sources. Badge, landlord and calendar conventions are LOW. |
| Architecture | HIGH for integration, MEDIUM for sizes | Registries were read. No build was run. |
| Pitfalls | MEDIUM | Repo findings and RFC 5545 are HIGH. Per-client behaviour and HUD timing are LOW. |

**Not verified (carry into planning):**

- **HUD:** terms and licence and the "not endorsed by HUD" wording; FY2027 publication (FY2026 data was last updated 2026-04-20); Small Area FMR (the ZIP layer has no rent columns, the xlsx was not fetched); the crosswalk method; whether the authenticated API adds CORS (inferred no, untested with a token).
- **Calendar clients:** Google, Outlook and Apple handling of UID re-import, SEQUENCE, VTODO and alarms. Treat as owner UAT rows, not claims.
- **All JS size figures:** the checker's 8 to 10 KB gz estimate, the HUD loader cost, slider cost on `/investor/analyze/`, and the footer-link effect on shared chunks. The 56 KB gz HUD JSON figure was measured.
- Whether live RentCast payloads carry `history`, and whether they return `county`.
- Whether older backups without `portfolio` import cleanly.
- The `kit.csp` directives beyond `connect-src`.
- iOS Safari blob `.ics` download behaviour.

## Open Decisions for the Owner

1. "Likely rented" wording: hedged default ("No longer listed") vs "Likely rented" paired with evidence.
2. VALARM stays out unless the owner says otherwise.
3. Slider control: the installed shadcn slider with a measured fallback, or native range up front.
4. HUD key: ZIP shards with a build-time crosswalk, county name plus state (needs a mapper change), or both. Decide after the HUD research.
5. Commit the HUD JSON as a documented public-data exception, or generate it at deploy and keep it out of git. Depends on the HUD terms.
6. Confirm the three public pages should be indexable (they go in `(marketing)`).
7. Badge rules: 14-day window, minimum delta, and whether a relist at a lower price counts as a drop (proposed: no).
8. Trust page path (`/trust/` or `/never/`), and whether to add the new routes to the budget `HARD` list (recommended yes).
9. Owner rows to open: lexicon counsel review (H10), Zillow ToU (L93), `.ics` on three clients plus iOS, trust-claim sign-off.

## Sources

- **Primary (HIGH):** repo reads (`schemas.ts` line 44, `listings/types.ts`, `analyze.ts`, `db.ts`, `backup-registry.ts`, `eslint.config.js`, the budget and CSP oracle scripts, `docs/LAUNCH-AUDIT.md`, `PROJECT.md`); live probes on 2026-12-09 of the HUD API (401, rate limit 60, no CORS) and the HUD ArcGIS `Fair_Market_Rents` service (CORS `*`, 2,622 records, size measured); npm registry; Chrome and Edge load-unpacked docs.
- **Secondary (MEDIUM):** Data.gov FMR entry, Federal Register FY2026 notice and revision, RFC 5545 (partly read).
- **Tertiary (LOW):** HUD terms snippets, SAFMR xlsx details, calendar-client behaviour, rental-badge and landlord-tracker conventions, FY2027 publication state.

---
*Synthesized 2026-12-09 from STACK.md, FEATURES.md, ARCHITECTURE.md and PITFALLS.md for milestone v1.3*
