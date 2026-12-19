# Roadmap: Tran Real Estate Tools

## Milestones

- ✅ **v1.0 MVP** — Phases 1-11 (shipped 2026-10-29) — full details in `milestones/v1.0-ROADMAP.md`
- ✅ **v1.1 Launch & Hardening** — Phases 12-17 (shipped 2026-11-20) — full details in `milestones/v1.1-ROADMAP.md`
- ✅ **v1.2 Maintenance & Release Hygiene** — Phases 18-21 (shipped 2026-12-08; final push pending) — full details in `milestones/v1.2-ROADMAP.md`
- 🚧 **v1.3 Portal Features** — Phases 22-26 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-11) — SHIPPED 2026-10-29</summary>

- [x] Phase 1: Foundation, Origin & Security Baseline (9/9 plans) — completed 2026-09-22
- [x] Phase 2: Brand System, Marketing & Legal Pages (12/12 plans) — completed 2026-10-05
- [x] Phase 3: Local Platform: Storage, Key Vault & Backup (17/17 plans) — completed 2026-10-05
- [x] Phase 4: Data Layer: RentCast Gateway, Budget Guard & Demo Fixtures (25/25 plans) — completed 2026-10-05
- [x] Phase 5: AI Layer: Providers, Streaming & Fair Housing Guardrails (16/16 plans) — completed 2026-10-05
- [x] Phase 6: Renter Portal (22/22 plans) — completed 2026-10-06
- [x] Phase 7: Investor Portal (21/21 plans) — completed 2026-10-06
- [x] Phase 8: Agent Portal: Profile, Lead Intake & CRM (27/27 plans) — completed 2026-10-07
- [x] Phase 9: Agent Content Studio & Market Snapshot Reports (25/25 plans) — completed 2026-10-13
- [x] Phase 10: Launch Hardening & Go-to-Market (23/23 plans) — completed 2026-10-14
- [x] Phase 11: Zillow Sponsored Listing Filter Extension (12/12 plans) — completed 2026-10-29

Every phase closed with verifier status `human_needed` (no code gaps); the owner rows live in each phase's `*-HUMAN-UAT.md`. Milestone audit: `milestones/v1.0-MILESTONE-AUDIT.md`.

</details>

<details>
<summary>✅ v1.1 Launch & Hardening (Phases 12-17) — SHIPPED 2026-11-20</summary>

- [x] Phase 12: Go-live Readiness & Local Smoke Suite (10/10 plans) — completed 2026-10-29
- [x] Phase 13: Live Origin: First CI Run, First Deploy, Post-Deploy Smoke & UAT Burn-down (21/21 plans) — completed 2026-11-01
- [x] Phase 14: Carried Debt (12/12 plans) — completed 2026-11-06
- [x] Phase 15: Load-Deterministic Test Lanes (11/11 plans) — completed 2026-11-11
- [x] Phase 16: Toolchain: pnpm 12 → SvelteKit 3 → Vitest 5 (13/13 plans) — completed 2026-11-16
- [x] Phase 17: Extension Release & Edge Add-ons Submission (5/5 plans) — completed 2026-11-20 (store submission cut by the owner; GitHub Release only)

Live at `https://wolfwdavid.github.io/tran_real_estate/`. Requirements 39/41: LIVE-05 partial (Search Console sitemap read carried), EXT-09 cut. Milestone audit: `milestones/v1.1-MILESTONE-AUDIT.md` (status `tech_debt`).

</details>

<details>
<summary>✅ v1.2 Maintenance & Release Hygiene (Phases 18-21) — SHIPPED 2026-12-08</summary>

- [x] Phase 18: Live Smoke Stability (5/5 plans) — completed 2026-11-28
- [x] Phase 19: JS Budget Accuracy & Headroom (6/6 plans) — completed 2026-12-02
- [x] Phase 20: CI & Release Gates (6/6 plans) — completed 2026-12-08
- [x] Phase 21: Site, Docs & Rollback Drill (7/7 plans) — completed 2026-12-08

Requirements 14/14 (BUDGET-03, DOCS-02 and EXT-10 with warnings). Live at `https://wolfwdavid.github.io/tran_real_estate/` at `dfd7615`; the drill record, review fixes, audit and archive are local until the final owner-approved push. Milestone audit: `milestones/v1.2-MILESTONE-AUDIT.md` (status `tech_debt`).

</details>

### 🚧 v1.3 Portal Features (Phases 22-26)

- [x] **Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install)** - Three indexable marketing pages, registered once, inside the 60 KB route budget (completed 2026-12-09)
- [x] **Phase 23: Renter Price Badges & Agent Calendar Export** - Price-drop and no-longer-listed badges from stored history; follow-up tasks to an `.ics` file (completed 2026-12-18)
- [x] **Phase 24: Investor Sensitivity Sliders** - Rent, rate and vacancy sliders with baseline vs adjusted results and break-evens (completed 2026-12-18)
- [x] **Phase 25: Owned Portfolio** - Owned properties, rollups, debt and equity, lease ends, and backup coverage (the milestone's only Dexie bump) (completed 2026-12-18)
- [x] **Phase 26: HUD Fair Market Rent** - Static same-origin HUD benchmark beside the RentCast estimate, with a staleness gate (completed 2026-12-18)

## Phase Details

### Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install)
**Goal**: A visitor can use a zero-network Fair Housing checker, read what Tran never does, and install the extension from the site, with all three pages indexable and inside the existing gates
**Depends on**: Nothing (independent of the other v1.3 phases; edits the shared page registries once)
**Requirements**: PUB-01, PUB-02, PUB-03, PUB-04, PUB-05
**Success Criteria** (what must be TRUE):
  1. Visitor pastes ad copy into the checker page and sees flagged phrases with reasons and suggested alternatives, and the browser network log shows no request while checking
  2. The checker states its scope and lexicon version, and an input with no findings reads "no listed phrases found", never "pass" or "compliant"
  3. Visitor reads the "What Tran never does" page with specific statements, a table of what does leave the browser and how to verify it, and each statement is bound to a test or gate
  4. Visitor follows the extension install page: separate Chrome and Edge load-unpacked steps, the GitHub Releases link, checksum steps, the permissions statement and a not-affiliated-with-Zillow line
  5. All three pages are reachable from the footer, appear in the sitemap, are indexable, pass axe WCAG 2.2 AA, stay under 60 KB JS per route, and the CSP host list is unchanged
**Plans**: TBD
**UI hint**: yes
**Note**: First task is a JS-size measurement of the checker page (lexicon about 5 KB gz; research estimates 8 to 10 KB gz for the island) before committing to the lazy-island design.

### Phase 23: Renter Price Badges & Agent Calendar Export
**Goal**: Renters see honest price-change and delisting evidence on listings they already hold, and agents can move follow-up tasks into their own calendar
**Depends on**: Nothing (schema-free; the two halves can be planned in parallel)
**Requirements**: RENT-09, RENT-10, RENT-11, AGT-08, AGT-09
**Success Criteria** (what must be TRUE):
  1. Renter sees a "Price dropped" badge on a listing whose rent fell within its current listing episode, with amount, percent, date and an "as of" stamp, and viewing it spends no RentCast call
  2. Renter sees "No longer listed" with its evidence and date on a shortlisted or saved listing only when a stored delisted event or inactive status exists; a listing merely missing from a search never gets it
  3. Agent exports one follow-up task or all open tasks to a `.ics` file that imports as all-day events, and importing the file again updates those events instead of duplicating them
  4. Agent sees a preview of the calendar file contents before download, and contact details are absent unless the agent opts in
**Plans**: TBD
**UI hint**: yes

### Phase 24: Investor Sensitivity Sliders
**Goal**: An investor can test rent, rate and vacancy changes against a saved deal without disturbing the saved deal
**Depends on**: Nothing (schema-free; lands before Phase 26 because both touch the analyzer and estimate components)
**Requirements**: INV-07, INV-08, INV-09
**Success Criteria** (what must be TRUE):
  1. Investor moves rent, interest rate and vacancy sliders (each paired with a number input) and sees baseline and adjusted results side by side with deltas
  2. While sliders are moved, the saved deal, autosave, memo and print stay on the baseline until the investor presses "Apply to deal"
  3. Pressing reset returns the sliders to the baseline, and the displayed results equal the saved result exactly
  4. Investor sees the rent, vacancy and rate at which cash flow is zero, and the rent at which DSCR is 1.0
**Plans**: 7 plans (7 serial waves)
- [x] 24-01-PLAN.md — Before-size measurement and the pure what-if core (`applySensitivity`)
- [x] 24-02-PLAN.md — Break-even solvers and no-solution reasons
- [x] 24-03-PLAN.md — Slider state class, Apply and Undo, isolation from the saved form
- [x] 24-04-PLAN.md — Lever control, inline Undo line and panel copy
- [x] 24-05-PLAN.md — What-if panel with lazy slider
- [x] 24-06-PLAN.md — Mount on the analyzer page, E2E, after-size measurement
- [x] 24-07-PLAN.md — Phase gate and owner UAT
**UI hint**: yes
**Note**: First task measures the `/investor/analyze/` JS budget before and after the shadcn slider; fall back to native range inputs only if headroom is too small.

### Phase 25: Owned Portfolio
**Goal**: An investor can track the properties they own, see what the portfolio is worth and earning from their own entries, and keep it in their backup
**Depends on**: Phase 24 (shared analyzer surface; the schema bump is otherwise independent)
**Requirements**: INV-10, INV-11, INV-12, INV-13, INV-14
**Success Criteria** (what must be TRUE):
  1. Investor adds, edits and removes owned properties by manual entry or "Mark as owned" from a saved deal, and each shows per-property results from the same analyzer math
  2. Investor sees portfolio totals for rent, expenses, cash flow and occupancy, labelled as coming from their own entries
  3. Investor records a loan balance and their own value estimate per property and sees total debt and equity
  4. Investor sees upcoming lease end dates across all owned properties
  5. The portfolio is in the JSON backup export, restores on import, and a backup made before this phase (with no portfolio) still imports
**Plans**: 11 plans
Plans:
- [x] 25-01-PLAN.md — Core portfolio math: all-cash analyze() shell, cash flow, DSCR, rollups, lease ends, entered-date stamp, with mutation proof
- [x] 25-02-PLAN.md — Portfolio schema, Dexie version(8), backup registry entry, every pinned test, and the old-backup import tests
- [x] 25-03-PLAN.md — Dates, Owned-tag helper, portfolio repo (tombstone, restore, firstRecordAt), synthetic sample fixture
- [x] 25-04-PLAN.md — ExpenseLines reuse spike, copy module with tone test, totals strip and lease ends panels
- [x] 25-05-PLAN.md — Pure view-model, property card and presentational portfolio body (empty, sample, real)
- [x] 25-06-PLAN.md — Form model with Mark-as-owned prefill, units editor and add/edit dialog with browser tests
- [x] 25-07-PLAN.md — Portfolio page wiring, sample-versus-real rule, remove with inline Undo, the new route
- [x] 25-08-PLAN.md — Mark as owned and Owned tag on saved deals, nav, overview card, route registries and their pinned tests
- [x] 25-09-PLAN.md — Privacy page, settings storage lists, README and the pinned privacy sentence name owned properties
- [x] 25-10-PLAN.md — E2E: functional flows, zero-call proof, axe and overflow sweeps, backup round trip, root and sub runs
- [x] 25-11-PLAN.md — Phase gate on fresh builds across all projects, validation map, owner UAT checkpoint
**UI hint**: yes
**Note**: The only Dexie schema bump of the milestone; the backup registry and its pinned tests change in the same phase.

### Phase 26: HUD Fair Market Rent
**Goal**: A user sees the HUD Fair Market Rent for a listing's area and bedroom count as a clearly separate, correctly caveated benchmark, with no live third-party call and no spent RentCast call
**Depends on**: Phase 24 (both touch the estimate and analyzer components)
**Requirements**: DATA-06, DATA-07, DATA-08, DATA-09
**Success Criteria** (what must be TRUE):
  1. User sees a separately labelled HUD Fair Market Rent line (fiscal year, area, bedroom count) beside the RentCast estimate, never merged or scored against it
  2. User opens a caveat explaining that the figure is a 40th-percentile gross rent benchmark for voucher programs, not a market rent
  3. The figure appears with no network call to HUD or any third party, no token and no RentCast call; sample mode shows invented figures for the invented metros
  4. The build fails when the bundled HUD file's fiscal year is stale, and the yearly refresh is a documented single command
**Plans**: 13 plans
Plans:
- [x] 26-01-PLAN.md — Core pure FMR logic: bedroom column, ZIP from address, source routing, plan and lookup, fiscal-year twin, with mutation proof
- [x] 26-02-PLAN.md — Generator rules: no-dependency xlsx reader, strict ZIP-to-area join, staleness rule, file integrity check, coverage floor, with mutation proof
- [x] 26-03-PLAN.md — gen-hud-fmr.mjs CLI (generate and --check), spawned-process test, serial lane row, mutation proof
- [x] 26-04-PLAN.md — Census download, real FY2027 fmr.json with its guards, and the precache exclusion with its pinned tests
- [x] 26-05-PLAN.md — Fetch allowlist trio (ESLint, trust claim, tests) then the validated memoized loader and barrel export
- [x] 26-06-PLAN.md — Synthetic sample fmr.json fixture registry set and the lazy sample loader
- [x] 26-07-PLAN.md — Banned-terms scope over the new folder (global, renter, investor, FMR lists) and the copy module
- [x] 26-08-PLAN.md — Shared FmrView and FmrBenchmark components with SSR and browser tests
- [x] 26-09-PLAN.md — Renter fair-rent card placement, harness stub and no-comparison proof
- [x] 26-10-PLAN.md — Investor analyzer placement from address and bedrooms, no key needed
- [x] 26-11-PLAN.md — Staleness gate in fixtures:check and CI, refresh doc, data-coverage section
- [x] 26-12-PLAN.md — E2E: placements, zero RentCast, one request, states, axe and overflow, root and sub runs
- [x] 26-13-PLAN.md — Phase gate on fresh builds across all projects, validation map, owner UAT checkpoint
**UI hint**: yes
**Note**: Needs its own research before planning: HUD terms and attribution wording, FY2026 vs FY2027 availability, the listing-to-FMR-area crosswalk (ZIP shards vs county name), shard size, and whether the JSON is committed or generated in CI.

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation, Origin & Security Baseline | v1.0 | 9/9 | Complete | 2026-09-22 |
| 2. Brand System, Marketing & Legal Pages | v1.0 | 12/12 | Complete | 2026-10-05 |
| 3. Local Platform: Storage, Key Vault & Backup | v1.0 | 17/17 | Complete | 2026-10-05 |
| 4. Data Layer: RentCast Gateway, Budget Guard & Demo Fixtures | v1.0 | 25/25 | Complete | 2026-10-05 |
| 5. AI Layer: Providers, Streaming & Fair Housing Guardrails | v1.0 | 16/16 | Complete | 2026-10-05 |
| 6. Renter Portal | v1.0 | 22/22 | Complete | 2026-10-06 |
| 7. Investor Portal | v1.0 | 21/21 | Complete | 2026-10-06 |
| 8. Agent Portal: Profile, Lead Intake & CRM | v1.0 | 27/27 | Complete | 2026-10-07 |
| 9. Agent Content Studio & Market Snapshot Reports | v1.0 | 25/25 | Complete | 2026-10-13 |
| 10. Launch Hardening & Go-to-Market | v1.0 | 23/23 | Complete | 2026-10-14 |
| 11. Zillow Sponsored Listing Filter Extension | v1.0 | 12/12 | Complete | 2026-10-29 |
| 12. Go-live Readiness & Local Smoke Suite | v1.1 | 10/10 | Complete    | 2026-10-29 |
| 13. Live Origin: First CI Run, First Deploy, Post-Deploy Smoke & UAT Burn-down | v1.1 | 21/21 | Complete   | 2026-11-01 |
| 14. Carried Debt | v1.1 | 12/12 | Complete    | 2026-11-06 |
| 15. Load-Deterministic Test Lanes | v1.1 | 11/11 | Complete    | 2026-11-11 |
| 16. Toolchain: pnpm 12 → SvelteKit 3 → Vitest 5 | v1.1 | 13/13 | Complete    | 2026-11-16 |
| 17. Extension Release & Edge Add-ons Submission | v1.1 | 5/5 | Complete    | 2026-11-20 |
| 18. Live Smoke Stability | v1.2 | 5/5 | Complete    | 2026-11-28 |
| 19. JS Budget Accuracy & Headroom | v1.2 | 6/6 | Complete    | 2026-12-02 |
| 20. CI & Release Gates | v1.2 | 6/6 | Complete    | 2026-12-08 |
| 21. Site, Docs & Rollback Drill | v1.2 | 7/7 | Complete    | 2026-12-08 |
| 22. Public Pages (Fair Housing Checker, Trust, Extension Install) | v1.3 | 7/7 | Complete    | 2026-12-10 |
| 23. Renter Price Badges & Agent Calendar Export | v1.3 | 7/7 | Complete    | 2026-12-18 |
| 24. Investor Sensitivity Sliders | v1.3 | 7/7 | Complete    | 2026-12-18 |
| 25. Owned Portfolio | v1.3 | 11/11 | Complete    | 2026-12-18 |
| 26. HUD Fair Market Rent | v1.3 | 13/13 | Complete    | 2026-12-18 |
