# Requirements: Tran Real Estate, milestone v1.3 Portal Features

**Defined:** 2026-12-09
**Core Value:** A visitor in any of the three portals can go from "what I'm looking for" to an actionable result — matching listings, an analyzed deal, or a ready-to-send message — in minutes instead of hours, using only legitimate data sources.

## v1 Requirements

Requirements for milestone v1.3. Each maps to one roadmap phase. IDs continue from earlier milestones.

### Renter

- [x] **RENT-09**: Renter sees a "Price dropped" badge on a listing whose rent fell within the current listing episode, showing the amount, percent, date and an "as of" stamp, at 0 RentCast calls
- [x] **RENT-10**: Renter sees a "No longer listed" badge with the evidence and its date on a shortlisted or saved listing only when a stored delisted event or inactive status exists, never because a listing is absent from a search
- [x] **RENT-11**: Renter sees, on each saved search, how many listings had a price drop and how many were recorded as no longer listed since their last visit, using the same rules as RENT-09 and RENT-10, at 0 RentCast calls

### Investor

- [x] **INV-07**: Investor can adjust rent, interest rate and vacancy with sliders (each paired with a number input) and see baseline and adjusted results side by side with deltas
- [x] **INV-08**: Investor's saved deal, autosave, memo and print stay on the baseline until the investor presses "Apply to deal"; a reset returns the sliders to the baseline, where results equal the saved result exactly
- [x] **INV-09**: Investor sees break-even points: the rent, vacancy and rate at which cash flow is zero, and the rent at which DSCR is 1.0
- [x] **INV-10**: Investor can add, edit and remove owned properties, by manual entry or "Mark as owned" from a saved deal, with per-property results from the same analyzer math
- [x] **INV-11**: Investor sees portfolio rollups (total rent, expenses, cash flow, occupancy) labelled as from their own entries
- [x] **INV-12**: Investor can record a loan balance and their own value estimate per property and see total debt and equity
- [x] **INV-13**: Investor sees upcoming lease end dates across owned properties
- [x] **INV-14**: Investor's portfolio is included in the JSON backup export and import, and an older backup without it still imports

### Agent

- [x] **AGT-08**: Agent can export one follow-up task or all open tasks to a calendar file (.ics) that imports as all-day events, and re-importing updates the same events instead of duplicating them
- [x] **AGT-09**: Agent sees a preview of what the calendar file will contain before download; contact details are left out unless the agent opts in

### Public Pages

- [x] **PUB-01**: Visitor can paste ad copy into a public Fair Housing checker page and see flagged phrases with reasons and suggested alternatives, with nothing sent over the network
- [x] **PUB-02**: The checker page states its scope and lexicon version and never shows a pass or compliant state (zero findings reads "no listed phrases found")
- [x] **PUB-03**: Visitor can read a "What Tran never does" trust page with specific statements, a table of what does leave the browser, and how to verify; each statement is bound to a test or gate
- [x] **PUB-04**: Visitor can follow an on-site extension install page with separate Chrome and Edge load-unpacked steps, the GitHub Releases link, checksum steps, the permissions statement and a not-affiliated-with-Zillow line
- [x] **PUB-05**: The three new pages are linked from the footer, listed in the sitemap and indexable, pass axe WCAG 2.2 AA, and stay within the 60 KB per-route JS budget with no change to the CSP host list

### Data

- [x] **DATA-06**: User sees the HUD Fair Market Rent for the listing's area and bedroom count beside the RentCast estimate, as a separately labelled line with fiscal year and area, never merged with or scored against the estimate
- [x] **DATA-07**: User can open a caveat explaining that HUD Fair Market Rent is a 40th-percentile gross rent benchmark for voucher programs, not a market rent
- [x] **DATA-08**: HUD figures load from a static same-origin file with no runtime third-party call, no token and no RentCast call spent; sample mode shows invented figures for the invented metros
- [x] **DATA-09**: A check fails the build when the bundled HUD file's fiscal year is stale, and the yearly refresh is a documented one-command step

## v2 Requirements

Deferred. Tracked but not in this roadmap.

### Renter

- **RENT-V2-02**: Renter receives email alert digests for saved searches (requires backend)

### Investor

- **INV-V2-03**: Investor can view a rate-by-rent sensitivity grid
- **INV-V2-04**: Investor can print a portfolio summary

### Agent

- **AGT-V2-02**: Agent receives leads live in-app via webhook (requires backend)
- **AGT-V2-03**: Calendar export includes reminders (VALARM)

### Data

- **DATA-V2-01**: User sees Small Area Fair Market Rent by ZIP
- **DATA-V2-02**: User sees Fair Market Rent history and the benchmark in the Market Snapshot report

### Platform & GTM

- **PLAT-V2-01**: User can sign in and sync data across devices (requires backend)
- **PLAT-V2-02**: User can pay for a subscription via Stripe (requires backend and a non-Pages host)
- **GTM-04**: Umami usage counts from the deployed origin with GPC respected
- **EXT-V2-02**: Extension listed on the Chrome Web Store ($5 one-time fee)

### Carried debt and owner items (no phase in v1.3)

- v1.2 debt in `.planning/milestones/v1.2-MILESTONE-AUDIT.md`: budget oracle warnings WR-01 to WR-05, EXT-10 on a real `ext-v*` tag, Dependabot PRs #23, #21, #13 and #11, the README Routes table
- LIVE-05: Search Console reads the submitted `sitemap.xml` (HUMAN-UAT L86/L99)
- Pending owner rows in `.planning/HUMAN-UAT.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Live HUD API calls from the browser | The API needs a token and sends no CORS headers (probed 2026-12-09); a token in a public bundle would leak |
| Filtering or ranking listings by voucher status | Fair Housing steering risk |
| Labelling HUD figures "fair rent", "market rent" or "overpriced" | HUD FMR is a program benchmark, not a market rent |
| "Likely rented" wording | A delisting also covers withdrawn listings; owner chose "No longer listed" on 2026-12-09 |
| Portfolio tax, depreciation, IRR, appraisal or sell/hold signals | Not accounting software and not investment advice |
| Automatic refresh of portfolio properties | Every RentCast call goes through the cost-labelled gateway |
| Calendar feeds (webcal), OAuth calendar push, attendees | Needs a backend or sends invitations; export is a file the agent imports |
| AI on the public checker page, or storing pasted text | The page is deterministic and zero-network |
| A new npm dependency for `.ics`, sliders or HUD | Hand-written or already installed |
| Carried v1.2 debt | Owner decision 2026-12-09: features only |
| Hosted tier, accounts, billing, custom domain | Needs a backend or costs money; $0 budget stands |

## Traceability

Which phases cover which requirements. Filled during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| PUB-01 | Phase 22 | Complete |
| PUB-02 | Phase 22 | Complete |
| PUB-03 | Phase 22 | Complete |
| PUB-04 | Phase 22 | Complete |
| PUB-05 | Phase 22 | Complete |
| RENT-09 | Phase 23 | Complete |
| RENT-10 | Phase 23 | Complete |
| RENT-11 | Phase 23 | Complete |
| AGT-08 | Phase 23 | Complete |
| AGT-09 | Phase 23 | Complete |
| INV-07 | Phase 24 | Complete |
| INV-08 | Phase 24 | Complete |
| INV-09 | Phase 24 | Complete |
| INV-10 | Phase 25 | Complete |
| INV-11 | Phase 25 | Complete |
| INV-12 | Phase 25 | Complete |
| INV-13 | Phase 25 | Complete |
| INV-14 | Phase 25 | Complete |
| DATA-06 | Phase 26 | Complete |
| DATA-07 | Phase 26 | Complete |
| DATA-08 | Phase 26 | Complete |
| DATA-09 | Phase 26 | Complete |

**Coverage:**
- v1 requirements: 22 total
- Mapped to phases: 22
- Unmapped: 0

---
*Requirements defined: 2026-12-09 at the start of milestone v1.3*
