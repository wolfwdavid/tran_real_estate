# Requirements: Tran Real Estate — v1.4 Debt Closure and Depth

**Defined:** 2026-12-19
**Core Value:** A visitor in any of the three portals can go from "what I'm looking for" to an actionable result in minutes instead of hours, using only legitimate data sources.

Owner decisions at scoping (2026-12-19): monetization deferred; reminders on the agent export only; usage counts go to Umami Cloud, named as a third party; extension proof is a dry run followed by a real `ext-v0.1.1` tag; FMR data stays in whole files (Phase 26 D-19).

## v1.4 Requirements

### Investor

- [x] **INV-15**: Investor can view a rate-by-rent sensitivity grid for a saved deal, one metric at a time, where the baseline cell equals the saved analysis exactly
- [x] **INV-16**: The grid is a real table that works with a screen reader and at phone width, marks the baseline in text, and never ranks cells or calls one "best"
- [x] **INV-17**: Investor can print a dated portfolio summary with totals and the not-advice disclaimer, with no property row split across pages
- [x] **INV-18**: A portfolio summary printed from sample data carries a visible "Sample data" banner

### Agent

- [ ] **AGT-10**: Agent can add one reminder per event to the follow-up calendar export, with a chosen lead time shown in the preview; exports without a reminder stay byte-identical and re-import updates events instead of duplicating them
- [ ] **AGT-11**: A visitor with no keys or data can try the calendar export from sample data, and sample tasks never enter a real export
- [x] **AGT-12**: The Market Snapshot report shows the HUD Fair Market Rent benchmark as a separate attributed block marked "not a comparative market analysis or a professional valuation"; snapshots saved before v1.4 still open

### Data

- [x] **DATA-10**: User sees the Small Area Fair Market Rent for the listing's ZIP where HUD publishes one, as a separate caveated line, falling back to the area figure
- [x] **DATA-11**: When a ZIP spans several areas or is not on file, the app says so and never guesses
- [x] **DATA-12**: User can open Fair Market Rent history for up to five fiscal years as a plain per-year table with gaps shown, with no trend or forecast wording
- [x] **DATA-13**: The new figures load from static same-origin whole files, fetched only when needed, with no ZIP or area in any URL
- [x] **DATA-14**: A check fails the build when a bundled data file is over its size limit or stale, and the yearly refresh is one documented command
- [x] **DATA-15**: The existing FMR file's download size is lower than the v1.3 baseline (157 KB gzip), with the measured figure recorded

### Usage Counts

- [ ] **GTM-04**: Owner sees pageviews and named feature events from the live site in Umami, sent only when the two build variables are set and never when the visitor signals GPC or Do Not Track
- [ ] **GTM-05**: The privacy and trust pages name Umami Cloud as a third party and list exactly what is sent; events carry an event name and portal only
- [ ] **GTM-06**: Automated test and smoke runs are never counted

### Debt and Release

- [x] **DEBT-10**: The budget oracle fails closed and covers the tracker chunk, the derived route list, the tighter tolerance and the shell split (WR-01..WR-05)
- [x] **DEBT-11**: Phase 26 review items IN-01..IN-07 are each fixed or closed with a recorded reason
- [x] **DEBT-12**: The README Routes table lists every route, and a test pins it to the route registry
- [x] **DEBT-13**: The Phase 18, 20 and 21 record items are closed
- [x] **DEBT-14**: The affordability slider's once-only guard is mutation-proven
- [x] **DEBT-15**: Every Dependabot PR open at phase start (#29, #25, #21, #13 and #11 on 2026-12-19; #23 already closed) is merged or closed with a recorded reason, on fresh gate runs
- [x] **DEBT-16**: The UAT ledger check rejects a "passed" row that has no evidence pointer, proven by planting one
- [ ] **DEBT-17**: Each of the nine deferred owner rows (22/2, 23/1, 23/2, 23/6, 23/8, 24/9, 25/15, 26/7, 26/16) has a step-by-step recipe; only the owner sets their status
- [ ] **DEBT-18**: `docs/LAUNCH-AUDIT.md` is regenerated at the deployed commit
- [ ] **EXT-10**: The extension release gate is proven by a dry run, then a real `ext-v0.1.1` tag with a changelog entry, including the failure case for a non-tip commit

## Future Requirements

Deferred. Tracked but not in this roadmap.

- **RENT-V2-02**: Renter receives email alert digests for saved searches (requires backend)
- **RENT-V2-03**: Renter can put a viewing date on a shortlisted listing and export it to a calendar with a reminder
- **AGT-V2-02**: Agent receives leads live in-app via webhook (requires backend)
- **PLAT-V2-01**: User can sign in and sync data across devices (requires backend)
- **PLAT-V2-02**: User can pay for a subscription via Stripe (requires backend and a non-Pages host)
- **EXT-V2-02**: Extension listed on the Chrome Web Store ($5 one-time fee)
- **LIVE-05**: Search Console reads the submitted `sitemap.xml` (owner, HUMAN-UAT L86/L99)
- Pending owner rows in `.planning/HUMAN-UAT.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Splitting FMR data by ZIP prefix or state | A shard URL reveals part of the user's ZIP (Phase 26 D-19) |
| Scoring or ranking listings against FMR or SAFMR | Fair Housing steering and appraisal risk |
| Voucher-eligibility or acceptance wording | Fair Housing risk |
| Labelling HUD figures "fair rent", "market rent" or a trend | HUD FMR is a program benchmark, not a market rent |
| A "best cell", verdict or recommendation in the sensitivity grid | Reads as investment advice |
| AI-written text on the grid, portfolio summary or FMR surfaces | Keeps the numbers deterministic and the prompt versions unchanged |
| Promising that a calendar reminder will fire | Calendar apps decide; Google's import handling is unproven |
| Calling the Umami beacon "first-party" | It is a named third party |
| A new npm dependency for `.ics`, xlsx, charts or analytics | Hand-written or already installed |
| Monetization, accounts, billing, a non-Pages host | Owner decision 2026-12-19; $0 browser-only rules stand |
| Marking an owner-only UAT row passed without the owner's evidence | Deferred rows are debt, not passes |

## Traceability

Which phases cover which requirements. Roadmap created 2026-12-19.

| Requirement | Phase | Status |
|-------------|-------|--------|
| INV-15 | Phase 28 | Complete |
| INV-16 | Phase 28 | Complete |
| INV-17 | Phase 28 | Complete |
| INV-18 | Phase 28 | Complete |
| AGT-10 | Phase 31 | Pending |
| AGT-11 | Phase 31 | Pending |
| AGT-12 | Phase 30 | Complete |
| DATA-10 | Phase 30 | Complete |
| DATA-11 | Phase 30 | Complete |
| DATA-12 | Phase 30 | Complete |
| DATA-13 | Phase 29 | Complete |
| DATA-14 | Phase 29 | Complete |
| DATA-15 | Phase 29 | Complete |
| GTM-04 | Phase 32 | Pending |
| GTM-05 | Phase 32 | Pending |
| GTM-06 | Phase 32 | Pending |
| DEBT-10 | Phase 27 | Complete |
| DEBT-11 | Phase 27 | Complete |
| DEBT-12 | Phase 27 | Complete |
| DEBT-13 | Phase 27 | Complete |
| DEBT-14 | Phase 27 | Complete |
| DEBT-15 | Phase 27 | Complete |
| DEBT-16 | Phase 27 | Complete |
| DEBT-17 | Phase 33 | Pending |
| DEBT-18 | Phase 33 | Pending |
| EXT-10 | Phase 33 | Pending |

**Coverage:**
- v1.4 requirements: 26 total
- Mapped to phases: 26
- Unmapped: 0

---
*Requirements defined: 2026-12-19*
