# Feature Landscape: v1.4 "Debt Closure and Depth" (feature half)

**Domain:** Browser-only, BYOK, $0 real estate tools (renter / investor / agent portals)
**Researched:** 2026-12-19
**Scope:** only the new v1.4 features. Debt items are not researched here. Everything under Validated in PROJECT.md is built and is only named as a dependency.
**Overall confidence:** MEDIUM. Competitor behaviour comes from general knowledge of tools like DealCheck, Stessa, Rentometer, Zillow and Apple/Google Calendar. Only the HUD and VALARM points were checked against sources in this session. The repo facts (beacon, CSP, budget) were read in code and docs.

Standing rules apply to every item: no brokerage, appraisal or investment-advice implication; Fair Housing-safe; no scraping; no new CSP host unless the owner approves it; 60 KB route budget (tightest gated route is 57.3 KB); synthetic fixtures only; sample mode must work without a key.

---

## 1. Investor: rate-by-rent sensitivity grid (INV-V2-03)

**What comparable tools do.** DealCheck and similar analyzers show a 2D table of one output (cash flow, cash-on-cash or DSCR) with one input on each axis. Rows and columns are steps around the base case (for example rate -1%, -0.5%, base, +0.5%, +1%; rent -10% to +10%). The base cell is highlighted. Cells are colour-coded good or bad by a threshold such as cash flow below 0 or DSCR below 1.0. Spreadsheet-style templates do the same with an Excel data table.

### Table stakes

| Feature | Why expected | Complexity | Notes |
|---|---|---|---|
| Rent on one axis, interest rate on the other, steps around the saved deal's values | This is the definition of the feature | Low | Reuse `applySensitivity()` from Phase 24 for every cell. No new maths. |
| One metric per grid with a selector: cash flow, cash-on-cash, DSCR | A single fixed metric feels arbitrary | Low | Three grids or a toggle. Choose the toggle to protect the JS budget. |
| Base case cell marked and equal to the saved result exactly | Trust. Phase 24 already proved this property for sliders. | Low | Reuse the "reset equals saved result" invariant as a test. |
| Negative or failing cells flagged by icon and text as well as colour | WCAG, and the existing Highest/Lowest marks use colour plus icon | Low | Threshold values are the analyzer's own (cash flow below 0, DSCR below 1.0). |
| Data-table semantics, readable at 375 px | Axe and overflow gates already run on every route | Med | Real `<table>` with row and column headers. Horizontal scroll inside a container is the usual phone answer. |
| No saved-deal mutation | Matches INV-08 | Low | Grid is read-only. A cell click may preload the Phase 24 sliders but must not apply. |

### Differentiators

| Feature | Value | Complexity | Notes |
|---|---|---|---|
| Click a cell to load that rent and rate into the existing what-if sliders (Apply stays explicit) | Joins the two features with almost no new code | Low | Depends on Phase 24 slider state class. |
| Break-even contour (the cells where cash flow crosses 0 get a visible border) | Reads at a glance | Low | Derived from the same grid values, not from the Phase 24 solver. |
| Editable step size (fixed presets, not free text) | Lets a user widen the range | Low | Presets only, to avoid validation work. |
| Grid in the printed memo | Memo already prints | Med | Only if the memo numeric post-check (INV-06) is extended to accept grid numbers. Otherwise defer. |

### Anti-features

| Anti-feature | Why avoid | Instead |
|---|---|---|
| "Best cell", "recommended rate" or any buy/hold verdict | Reads as investment advice | Show numbers and the flag rules only. |
| Forecast or probability labels ("likely", "expected") | Same | Label the axes "what if", not "scenario likelihood". |
| Monte Carlo or rent-growth projections | Scope and advice risk | Not now. |
| Third axis (vacancy) | A 3D grid is unreadable on a phone | Vacancy stays a slider. |

**Complexity:** Low to Medium. Maths exists. The work is the table component, the budget on `/investor/analyze/`, and the a11y/overflow tests.
**Dependencies:** INV-01 analyzer, INV-07..09 sensitivity core (`applySensitivity`), INV-03 compare styling for mark conventions. No schema change. Lazy-load like the Phase 24 panel.
**Budget risk:** `/investor/analyze/` headroom was measured in Phase 24, so Phase 1 of this feature should re-measure before building.

---

## 2. Investor: printable portfolio summary (INV-V2-04)

**What comparable tools do.** Stessa, Baselane and DealCheck produce a one-to-two page report: property list with rent, expenses, cash flow, debt, equity; totals row; date stamp; optional lease-end list. Users take it to a lender, accountant or partner. Table stakes are that it prints cleanly from the browser and is dated.

### Table stakes

| Feature | Why expected | Complexity | Notes |
|---|---|---|---|
| Chrome-free print route (like `/print/memo/`) with property rows, totals, debt, equity | Core of the feature | Med | Reuse the existing print-route pattern and the Phase 25 view-model and totals strip. |
| "From your own entries" wording and a generated-on date | Phase 25 already labels all values as owner entries | Low | Reuse the copy module and the entered-date stamp. |
| Not-investment-advice, not-an-appraisal disclaimer top and bottom | INV-06 precedent | Low | Reuse the memo disclaimer. |
| Lease-end list | Already computed (INV-13) | Low | Include as a section. |
| Empty and sample states behave like the portfolio page | Sample figures must never print as real | Med | Sample mode must print a visible "Sample data" banner, or refuse to print. Decide in requirements. |
| Page breaks that keep a property row whole | Printing 15+ properties | Low | CSS `break-inside: avoid`. |

### Differentiators

| Feature | Value | Complexity | Notes |
|---|---|---|---|
| Option to hide addresses (initials or "Property 1..n") | Share with a lender or partner without exposing locations | Low | Contact details off unless opted in is the established pattern (AGT-09). |
| Owner-entered notes line per property | Context | Low | Only if notes already exist on the entity. |

### Anti-features

| Anti-feature | Why avoid | Instead |
|---|---|---|
| AI narrative on the portfolio summary | Would need the numeric post-check, adds advice risk, and is not asked for | Plain numbers. No AI. |
| Valuation language ("worth", "market value") | Appraisal implication | Say "your estimate of value", as Phase 25 does. |
| Tax or depreciation lines | Tax advice | Leave out. |
| Server-side PDF or share link | No backend | `window.print()` is the primary path per project rules. |

**Complexity:** Medium (mostly the print layout and the sample rule).
**Dependencies:** INV-10..14 portfolio (Dexie v8, view-model, totals), INV-06 print route pattern, the banned-terms gate over the new copy. No schema change.

---

## 3. Renter: calendar reminders on exported viewings (AGT-V2-03 as written, renter-side in scope)

**Note on wording.** The requirements file lists this as an agent item (VALARM on the existing agent task export). The milestone brief calls it renter viewings. Confirm which `.ics` exporters get alarms: agent follow-up export (AGT-08/09) is documented in the roadmap; the renter viewing export is described in the brief but is not in the v1.3 roadmap I read. Both likely share one ICS builder. If they do, one change serves both.

**What comparable tools do.** Apple Calendar, Outlook and Google Calendar all accept `VALARM` inside a `VEVENT`. The usual choice is a relative trigger before the start (`TRIGGER:-PT1H`, `-P1D`). The standard needs `ACTION` and `TRIGGER`, plus `DESCRIPTION` for the display action. Booking tools (Calendly, Zillow tour confirmations) typically add one reminder, often 1 hour or 1 day before.

### Table stakes

| Feature | Why expected | Complexity | Notes |
|---|---|---|---|
| One or two reminders per exported viewing (for example 1 day and 1 hour before) | The feature as named | Low | Add `BEGIN:VALARM ... END:VALARM` with `ACTION:DISPLAY`, `TRIGGER`, `DESCRIPTION`. |
| User picks the lead time before download (none, 1 hour, 1 day, 2 days) | Defaults annoy people | Low | Small select next to the existing preview. |
| Reminders shown in the existing preview | Preview-before-download is established in AGT-09 | Low | Preview must list the alarm lines. |
| Stable event ids unchanged so a re-import updates, not duplicates | Existing behaviour | Low | Alarms must be part of the event body only. Do not touch UID. Add a regression test. |
| Honest copy about client behaviour | Clients differ | Low | See pitfall below. |
| Alarm description carries no contact details or tenant-sensitive text | Contact details are opt-in today | Low | Reuse the opt-in rule. |

### Differentiators

| Feature | Value | Complexity | Notes |
|---|---|---|---|
| Two-step default (1 day and 1 hour) as a single choice | Renters usually need travel time | Low | One preset. |
| Travel-time buffer ("leave by") as a third alarm | Useful for viewings | Low | Fixed option, no maps call. |

### Anti-features

| Anti-feature | Why avoid | Instead |
|---|---|---|
| Email or SMS alarms (`ACTION:EMAIL`) | Clients mostly ignore it, and the app never sends email | Display alarms only. |
| In-app push or notification permission | Needs a service worker push backend. Out of scope. | Calendar app does the alerting. |
| "Guaranteed reminder" language | Not true everywhere | "Your calendar app decides how to show it." |

**Pitfall (MEDIUM confidence, community reports only, no current official Google text found):** Google Calendar's handling of imported `VALARM` is inconsistent. Reports say file import usually keeps popup alarms, URL subscription drops them, and email alarms are not kept. Apple Calendar and Outlook are reported to honour alarms. So reminders must be described as "included in the file", and the manual UAT row needs a real Google, Apple and Outlook import by the owner. This matches the existing deferred "import into real calendar apps not checked" status.

**Complexity:** Low (a few lines in the ICS builder, one select, tests).
**Dependencies:** AGT-08/09 ICS exporter, the viewing calendar export, the keyless demo for calendar export (W2 debt item), the ICS folding and escaping already in place.

---

## 4. FMR depth (DATA-V2-01, DATA-V2-02)

**What HUD provides (verified by search):** Small Area FMRs are set per USPS ZIP code inside a designated metro area. They are mandatory for some metros and optional for others. HUD began producing SAFMRs for non-metropolitan areas in FY2025. The standard FMR is a 40th-percentile gross rent benchmark, and HUD's SAFMR files carry 90% and 110% payment-standard limits per bedroom count. Exact mandatory-designation rules were not confirmed in full: check 24 CFR 888.113 and the FY2027 methodology before writing copy. Sources: [HUD FMR page](https://www.huduser.gov/portal/datasets/fmr.html), [SAFMR final rule](https://www.huduser.gov/portal/datasets/fmr/fmr2016f/SAFMR-Final-Rule.pdf), [FY26 SAFMR methodology](https://www.huduser.gov/portal/datasets/fmr/FY26-Public-SAFMR-Methodology.docx).

Comparable tools (Rentometer, voucher-landlord sites, Section 8 guides) show the ZIP-level figure by bedroom count next to the metro figure, state the fiscal year, and say it is a voucher benchmark. History is usually a small table or line of the same ZIP or county across years.

### 4a. Small Area FMR by ZIP

| Table stakes | Complexity | Notes |
|---|---|---|
| ZIP-level figure by bedroom count, labelled with fiscal year, area name and "Small Area FMR" | Med | Same labelled, separate line as DATA-06; never merged with the RentCast estimate. |
| Falls back to county/metro FMR with a clear line when the ZIP is not in a SAFMR area | Low | Most ZIPs are not in SAFMR metros, so this is the common case. Say "this ZIP has no Small Area figure; showing area FMR". |
| Caveat: voucher benchmark, 40th percentile, not market rent, not an appraisal | Low | Existing caveat copy; add a SAFMR sentence. |
| No network call, no token | Med | Same static same-origin file model. |
| Staleness gate and one-command refresh cover the new data | Med | Extend the existing generator and `--check`. |

| Differentiator | Complexity | Notes |
|---|---|---|
| Show the ZIP figure beside the metro figure with the difference | Low | Plain difference in dollars. No "good/bad" colouring. |
| Shard by state or by first digit of ZIP and lazy-load | Med | Required by the size constraint below. |

| Anti-feature | Why avoid |
|---|---|
| Scoring a listing as over or under "FMR" or "fair" | Existing rule: never scored against RentCast. Also reads as appraisal. |
| Voucher-acceptance, eligibility or "qualifies for Section 8" language | Housing-eligibility decisions are out of scope and a Fair Housing risk. |
| Calling the figure a "market rent" | HUD says it is not. |
| Source-of-income implications or filtering listings by voucher | Fair Housing risk. Present data only. |

**Hard constraint:** `fmr.json` is already 804 KB raw (154 KB compressed) and is a named debt item. ZIP data for roughly 30,000 ZIPs by 0-4 bedrooms would multiply that. Do not ship it as one file. Plan sharded, lazily fetched files and a precache exclusion like the existing one. Research the file size in the phase, not before. LOW confidence on final sizes.
**Complexity:** Medium to High (data volume, the crosswalk, and refresh tooling matter more than UI).
**Dependencies:** DATA-06..09 FMR file, loader, fetch allowlist trio, generator and staleness gate, ZIP extraction from the address, `FmrView`/`FmrBenchmark` components, the fmr.json size debt item (do together). Needs a licence/attribution re-read of HUD terms (US government data is generally public; confirm wording).

### 4b. FMR history across years

| Table stakes | Complexity | Notes |
|---|---|---|
| Same area and bedroom count across several fiscal years, shown as a small table with the year labelled | Med | Table first, chart optional. |
| Years with no data shown as a gap, not zero | Low | Matches the null-month rule in INV-05. |
| Change since the earliest year shown as dollars and percent | Low | |
| Clear note that area definitions change across years | Low | HUD revises areas. State "same area name" only. |

| Differentiator | Complexity | Notes |
|---|---|---|
| Small sparkline using the existing LayerChart or the Phase 6 sparkline | Low to Med | Only if budget allows. |

| Anti-feature | Why avoid |
|---|---|
| Trend or forecast language ("rising", "will rise") | Advice and appraisal risk. Say "changed from X to Y". |
| Comparing to the RentCast trend dashboards in one chart | Mixing benchmark with market data is the thing the DATA-06 rules forbid. |
| Fetching past years from HUD live | No new host, no live call. |

**Complexity:** Medium. Each added year multiplies the file. Limit to the last N years (3 to 5) unless a measurement says otherwise.
**Dependencies:** the fiscal-year twin and generator from DATA-09. A multi-year generator input is new. The staleness gate must key on the latest year only.

### 4c. FMR benchmark in the agent Market Snapshot report

| Table stakes | Complexity | Notes |
|---|---|---|
| FMR line for the report ZIP by bedroom count, labelled "HUD Fair Market Rent, FY20xx", in a separate block from the RentCast figures | Med | Reuse `FmrBenchmark`. |
| The report still prints, and still says not a CMA or appraisal | Low | STU-04 wording stays. |
| Fair Housing gate and save-gate keep working | Med | Phase 9 gap rounds show the gate is fragile. Any new copy must pass the lexicon and the stale-edit recheck. |
| No FMR block when the file is missing; state the reason | Low | |

| Differentiator | Complexity | Notes |
|---|---|---|
| Include 1 to 2 years of FMR change if 4b ships | Low | Optional. |

| Anti-feature | Why avoid |
|---|---|
| Agent copy such as "rents here are above the voucher limit" aimed at tenants | Fair Housing steering and source-of-income risk |
| Advising a list price from FMR | Appraisal and brokerage-opinion implication |

**Complexity:** Medium (report layout and gates, not data).
**Dependencies:** STU-04 snapshot report, the agent FMR benchmark, the memo-style numeric checks if the snapshot has one, banned-terms gates for the agent scope (the FMR terms list may need an agent entry).

---

## 5. Usage counts for the owner (GTM-04)

**What comparable tools do.** Static-site owners use Umami, Plausible, Cloudflare Web Analytics or GoatCounter: cookie-free pageview and referrer counts in a dashboard, plus a handful of custom events. Respecting GPC/DNT is a trust signal.

**Repo state (read in code):** the tracker, payload builder, consent check (GPC/DNT) and a pinned test suite already exist in `apps/web/src/lib/analytics/`. The deploy build reads `PUBLIC_ANALYTICS_HOST` and `PUBLIC_ANALYTICS_WEBSITE_ID`. It was cut because no Umami website, probe or variable was ever set up (decision P13-4 b). The remaining work is largely the owner's account, plus proof. Note the beacon posts to `https://gateway.umami.is` (Umami Cloud), which is a third-party host. The CLAUDE.md rule says "first-party fetch beacon only, no third-party script tags". A POST beacon is not a script tag, but whether `connect-src` already lists that host needs checking against `csp-policy.js` (grep matched the file). **LOW confidence:** I did not read the CSP file contents.

### Table stakes

| Feature | Why expected | Complexity | Notes |
|---|---|---|---|
| Pageview counts per route, visible to the owner only | The goal | Low | Mostly done in code. Needs owner's Umami website id and CI variables. |
| GPC and DNT respected, nothing sent without a configured host | Privacy promise | Low | Done and tested. |
| Privacy page and trust page statements match reality | Trust claims are test-bound (PUB-03) | Med | Every statement on the trust page is bound to a test. Switching analytics on changes what leaves the browser: update "what does leave the browser" table and `claims.ts`. |
| Smoke suite keeps its single GPC-off analytics spec and beacon budget | Existing | Low | Already in RUNBOOK. |
| No PII, no ids, no keys or search text in the payload | Existing rule | Low | Payload tests exist. |

### Differentiators

| Feature | Value | Complexity | Notes |
|---|---|---|---|
| A few named events by portal (portal opened, sample data tried, export used) with no values | Shows which features get used | Low to Med | Event name only. Never listing, address, price or deal data. |
| Owner-only count view inside the app from local counters | Avoids any third party | Med | Counts only the visitor's own browser, so useless for "usage across visitors". Not recommended. |

### Anti-features

| Anti-feature | Why avoid | Instead |
|---|---|---|
| Any third-party `<script>` tag | The origin holds user keys, so any script can read them | Keep the fetch beacon. |
| Cookies, local ids, fingerprinting | Privacy page promise | Cookie-free as Umami does by design. |
| Logging search terms, addresses, deal figures, or key presence | PII and trust page claims | Page and event names only. |
| Per-user funnels or session replay | Needs identifiers | None. |
| Tracking inside the extension | EXT-03 says the extension collects no data | Never. |

**Complexity:** Low in code, with owner gates (account, variables, live proof). Medium for the documentation and trust-claim changes.
**Dependencies:** the analytics module, CSP `connect-src` list and its oracle, privacy and trust pages with their claim tests, smoke suite analytics spec, deploy variables in `ci.yml`. **Owner gate:** an Umami (or equivalent) website. The milestone can prepare and test; it cannot create the account or pass the live proof.
**Open question for requirements:** is Umami Cloud's host acceptable as "first-party"? If the owner wants no third party host at all, this feature has no $0 browser-only form (a counter needs somewhere to store counts). Flag to the owner.

---

## Feature Dependencies

```
INV-07..09 sensitivity core ──> rate-by-rent grid (cell loads sliders)
INV-10..14 portfolio + print-route pattern ──> printable portfolio summary
AGT-08/09 ICS exporter (and renter viewing export) ──> VALARM reminders
DATA-06..09 FMR file + generator + gate ──> SAFMR by ZIP ──> FMR history ──> agent snapshot FMR block
fmr.json size debt ──> SAFMR sharding (solve together)
analytics module + CSP + trust claims ──> GTM-04 (owner Umami account)
```

## MVP Recommendation (ordering for roadmap)

1. Sensitivity grid. Low risk, reuses Phase 24.
2. VALARM reminders. Smallest change, high user value; real-client UAT is owner-gated.
3. Printable portfolio summary. Reuses Phase 25 and the print route.
4. FMR depth, in this order: sharded ZIP data and the size debt, then SAFMR display, then the snapshot report block, then history (cut first if time runs short, since it multiplies data size).
5. GTM-04 last or in parallel as a small phase, because it is blocked on the owner's account. Put the owner decision (Umami Cloud host acceptable or not) at the start of requirements.

**Defer:** AI text on any new surface; email alarms; free-form grid steps; a third grid axis; FMR-based scoring.

## Flags for roadmap and requirements

- Confirm which exporters get VALARM (renter viewing versus agent tasks).
- SAFMR research needs its own pass before planning: ZIP counts and shard size, mandatory versus optional metros, the ZIP-to-SAFMR-area join, available fiscal years and licence wording.
- Every new copy string must pass the banned-terms gates and, for agent content, the Fair Housing check.
- JS budget: re-measure `/investor/analyze/`, the portfolio and the snapshot routes before building.

## Sources

- Repo files read: `.planning/PROJECT.md`, `v1.3-REQUIREMENTS.md`, `v1.3-ROADMAP.md`, `apps/web/src/lib/analytics/beacon.ts`, `docs/RUNBOOK.md` (analytics rows). HIGH for repo facts.
- HUD (via search results, not read in full): [HUD FMR datasets](https://www.huduser.gov/portal/datasets/fmr.html), [SAFMR final rule](https://www.huduser.gov/portal/datasets/fmr/fmr2016f/SAFMR-Final-Rule.pdf), [FY26 SAFMR methodology](https://www.huduser.gov/portal/datasets/fmr/FY26-Public-SAFMR-Methodology.docx), [24 CFR 888.113](https://www.ecfr.gov/current/title-24/subtitle-B/chapter-VIII/part-888/subpart-A/section-888.113). MEDIUM. The HUD SAFMR landing page fetch returned nothing.
- VALARM client behaviour: [Google Calendar help thread](https://support.google.com/calendar/thread/9627602?hl=en), [Microsoft note on missing VALARM](https://learn.microsoft.com/en-us/outlook/troubleshoot/calendaring/no-meeting-reminder-for-google-calendar-invites), and Stack Overflow reports. LOW to MEDIUM: community reports, no current official Google statement found. RFC 5545 field requirements from general knowledge, not re-fetched.
- Competitor behaviour (DealCheck, Stessa, Rentometer, Umami, Plausible): general knowledge, not re-verified this session. LOW to MEDIUM.
