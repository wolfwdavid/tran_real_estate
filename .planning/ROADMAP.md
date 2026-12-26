# Roadmap: Tran Real Estate Tools

## Milestones

- ✅ **v1.0 MVP** — Phases 1-11 (shipped 2026-10-29) — full details in `milestones/v1.0-ROADMAP.md`
- ✅ **v1.1 Launch & Hardening** — Phases 12-17 (shipped 2026-11-20) — full details in `milestones/v1.1-ROADMAP.md`
- ✅ **v1.2 Maintenance & Release Hygiene** — Phases 18-21 (shipped 2026-12-08) — full details in `milestones/v1.2-ROADMAP.md`
- ✅ **v1.3 Portal Features** — Phases 22-26 (shipped 2026-12-19) — full details in `milestones/v1.3-ROADMAP.md`
- 🚧 **v1.4 Debt Closure and Depth** — Phases 27-33 (in progress, started 2026-12-19)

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

Requirements 14/14 (BUDGET-03, DOCS-02 and EXT-10 with warnings). Live at `https://wolfwdavid.github.io/tran_real_estate/` (`main` and the `v1.2` tag pushed at `28e21b1`). Milestone audit: `milestones/v1.2-MILESTONE-AUDIT.md` (status `tech_debt`).

</details>

<details>
<summary>✅ v1.3 Portal Features (Phases 22-26) — SHIPPED 2026-12-19</summary>

- [x] Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install) (7/7 plans) — completed 2026-12-10
- [x] Phase 23: Renter Price Badges & Agent Calendar Export (7/7 plans) — completed 2026-12-18
- [x] Phase 24: Investor Sensitivity Sliders (7/7 plans) — completed 2026-12-18
- [x] Phase 25: Owned Portfolio (11/11 plans) — completed 2026-12-18
- [x] Phase 26: HUD Fair Market Rent (13/13 plans) — completed 2026-12-18

Requirements 22/22. Live at `https://wolfwdavid.github.io/tran_real_estate/` at `4c817f38`. Nine UAT rows that need a real device or account are deferred, not passed. Milestone audit: `milestones/v1.3-MILESTONE-AUDIT.md` (status `tech_debt`).

</details>

## v1.4 Debt Closure and Depth (Phases 27-33)

Owner decisions: monetization deferred; reminders on the agent export only; usage counts to Umami Cloud (named third party); extension proof = dry run then a real `ext-v0.1.1` tag; FMR data stays in whole files (Phase 26 D-19).

**Owner-dependent marker:** a success criterion tagged **[OWNER]** cannot be completed by Claude alone (device checks, the Umami account and repo variables, approving pushes and the tag, downloading HUD workbooks). No phase may mark an owner-only UAT row passed; only the owner sets row status.

- [x] **Phase 27: Gates and Records Foundation** - Fail-closed budget oracle, evidence-required UAT ledger, README route pin, debt records, Dependabot decisions (completed 2026-12-21)
- [x] **Phase 28: Investor Depth** - Rate-by-rent sensitivity grid and dated portfolio print summary (completed 2026-12-21)
- [x] **Phase 29: FMR Data v2** - Lazy whole-file SAFMR and history data, size and staleness gate, smaller FMR file, one-command refresh (completed 2026-12-25)
- [x] **Phase 30: FMR Consumers** - SAFMR line, five-year history table, Market Snapshot FMR block (completed 2026-12-26)
- [ ] **Phase 31: Calendar Depth** - Agent export reminders and a keyless sample-data calendar try-out
- [ ] **Phase 32: Usage Counts** - Umami Cloud pageviews and named events, consent-respecting, disclosed, never from tests
- [ ] **Phase 33: Release Proof and Closing Records** - ext-v0.1.1 release gate proof, owner UAT recipes, regenerated launch audit

## Phase Details (v1.4)

### Phase 27: Gates and Records Foundation

**Goal**: The gates that guard every later phase fail closed, and the carried debt records are closed or honestly deferred before new features land
**Depends on**: Nothing (first phase of v1.4)
**Requirements**: DEBT-10, DEBT-11, DEBT-12, DEBT-13, DEBT-14, DEBT-15, DEBT-16
**Success Criteria** (what must be TRUE):

  1. The budget oracle fails the build when a route is missing from its list, the tracker chunk or shell split regresses, or the tolerance is exceeded; each of WR-01..WR-05 is proven by a planted failure
  2. A UAT ledger row marked "passed" with no evidence pointer fails the ledger check, shown by planting one
  3. The README Routes table lists every route and a test fails when the table and the route registry disagree
  4. Phase 26 IN-01..IN-07 and the Phase 18, 20 and 21 record items are each fixed or closed with a recorded reason; the affordability slider once-only guard fails a mutation test when removed
  5. Every Dependabot PR open at phase start (#29, #25, #21, #13 and #11 on 2026-12-19; #23 already closed) is merged or closed with a recorded reason on fresh gate runs **[OWNER: approves merges and pushes]**

**Plans**: 14 plans

- [x] 27-01-PLAN.md - Oracle parser fail-closed, route-set check, payload-chunk check (WR-01, WR-04, WR-05)
- [x] 27-02-PLAN.md - Tolerance 0, tracker counted in headroom, derived route list (WR-02, WR-03)
- [x] 27-03-PLAN.md - Slider once-only helper and mutation proof (DEBT-14)
- [x] 27-04-PLAN.md - Tool-page headroom trim or owner report; budget specs on all projects
- [x] 27-05-PLAN.md - README Routes table pinned to the registry (DEBT-12)
- [x] 27-06-PLAN.md - UAT ledger evidence-pointer rule and owner-confirmed backfill (DEBT-16)
- [x] 27-07-PLAN.md - Phase 26 IN-01, IN-02, IN-07 code fixes
- [x] 27-08-PLAN.md - Phase 26 IN-05, IN-06 copy, IN-03/IN-04 closed, review disposition
- [x] 27-09-PLAN.md - Phase 18, 19, 20, 21 record dispositions (DEBT-13)
- [x] 27-10-PLAN.md - Owner-approved push of the hardened gates, ci and live-smoke watch
- [x] 27-11-PLAN.md - Dependabot: close #21 and #13, tailwind-variants ignore and pin
- [x] 27-12-PLAN.md - Dependabot: #11 (pnpm/action-setup), rebase and merge approvals
- [x] 27-13-PLAN.md - Dependabot: #25 (actions/setup-node), rebase and merge approvals
- [x] 27-14-PLAN.md - Dependabot: #29 whole, final disposition table

### Phase 28: Investor Depth

**Goal**: An investor can see how a saved deal moves across rate and rent, and print a dated portfolio summary
**Depends on**: Phase 27 (budget oracle first; JS headroom on the analyze route)
**Requirements**: INV-15, INV-16, INV-17, INV-18
**Success Criteria** (what must be TRUE):

  1. Investor opens a rate-by-rent grid for a saved deal, picks one metric, and the baseline cell equals the saved analysis exactly
  2. The grid is a real table with caption and scoped headers, reads correctly with a screen reader and at phone width, marks the baseline in text, and shows no "best" cell or ranking
  3. Investor prints a dated portfolio summary with totals and the not-advice disclaimer, and no property row splits across pages
  4. A summary printed from sample data carries a visible "Sample data" banner

**Plans**: 6 plans
Plans:
**Wave 1**

- [x] 28-01-PLAN.md — Pure rate-by-rent grid function, baseline guard with mutation proof, before JS measurement

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 28-02-PLAN.md — Grid copy, lazy loader and SensitivityGrid component with tests

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 28-03-PLAN.md — Mount the lazy grid on the analyzer, grid e2e, after JS measurement

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 28-04-PLAN.md — Summary model, copy, 25-property fixture, LeaseEnds prop, PortfolioSummary table

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 28-05-PLAN.md — /print/portfolio/ route, Print summary link, route registration

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 28-06-PLAN.md — Portfolio print e2e with page-break and privacy mutation proof, phase gate

**UI hint**: yes

### Phase 29: FMR Data v2

**Goal**: The new Fair Market Rent data exists as small, fresh, same-origin whole files that are fetched only when needed
**Depends on**: Phase 27 (static-data size gate rides the hardened oracle)
**Requirements**: DATA-13, DATA-14, DATA-15
**Research**: Needs phase research (SAFMR workbook name and layout, prior-year layout compatibility, real compressed sizes; above about 250 KB gzip restrict SAFMR to HUD-designated metros)
**Success Criteria** (what must be TRUE):

  1. The SAFMR and history files load as static same-origin whole files only when a feature needs them, and no request URL contains a ZIP or area **[OWNER: downloads the HUD workbooks the generator reads]**
  2. The build fails when a bundled data file is over its size limit or stale, proven by a planted oversize file and a planted stale file
  3. The yearly refresh is one documented command
  4. The existing FMR file downloads smaller than the 157 KB gzip v1.3 baseline, with the measured figure recorded

**Plans**: 5 plans
Plans:

**Wave 1**
- [x] 29-01-PLAN.md — Workbook parsers, the three packed file formats, history identity and roll, the size and stale gate rules

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 29-02-PLAN.md — One-command three-file refresh with rollback, `--check` as the data gate, planted-failure tests

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 29-03-PLAN.md — Core lookups: four Small Area states, fetch-needed test, history rows

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 29-04-PLAN.md — Web loaders, the real generated files with measurements, precache pins and e2e

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 29-05-PLAN.md — Refresh document and its pinning test, validation map, phase gate

### Phase 30: FMR Consumers

**Goal**: Users see ZIP-level and historical HUD Fair Market Rent as caveated benchmarks, and agents get the same attributed block in Market Snapshot reports
**Depends on**: Phase 29
**Requirements**: DATA-10, DATA-11, DATA-12, AGT-12
**Success Criteria** (what must be TRUE):

  1. User sees the Small Area FMR for a listing's ZIP as a separate caveated line, falling back to the area figure where HUD publishes none
  2. For a ZIP that spans several areas or is not on file, the app says so and shows no guessed figure
  3. User opens up to five fiscal years of FMR as a plain per-year table with gaps shown and no trend or forecast wording
  4. The Market Snapshot report shows an attributed HUD FMR block marked "not a comparative market analysis or a professional valuation", and snapshots saved before v1.4 still open

**Plans**: 7 plans
Plans:

**Wave 1**
- [x] 30-01-PLAN.md — Small Area FMR line in the shared block with spans, not-on-file and load-failure states; bundle baseline

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 30-02-PLAN.md — Five-fiscal-year history table behind a lazy control

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 30-03-PLAN.md — Trust page row for the three data files; e2e for exact URLs, lazy timing, failure and retry, axe

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 30-04-PLAN.md — Optional validated `fmr` block on the snapshot record and its pure builder

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 30-05-PLAN.md — HUD block in the Market Snapshot report, seventh section toggle, sample fixture

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 30-06-PLAN.md — Build the block at save time, never at print; save, failure and print e2e

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 30-07-PLAN.md — Bundle growth check, full gate, validation map, owner checkpoint
**UI hint**: yes

### Phase 31: Calendar Depth

**Goal**: Agents can add reminders to the follow-up calendar export, and anyone can try the export from sample data
**Depends on**: Phase 27 (independent of Phases 28-30)
**Requirements**: AGT-10, AGT-11
**Success Criteria** (what must be TRUE):

  1. Agent adds one reminder per event with a chosen lead time shown in the export preview; an export without a reminder is byte-identical to v1.3 and re-importing updates events instead of duplicating them
  2. A visitor with no keys or data can try the calendar export from sample data, and sample tasks never appear in a real export
  3. Whether Google, Apple or Outlook actually fires the reminder is not claimed anywhere **[OWNER: device check; UAT row stays with the owner]**

**Plans**: TBD
**UI hint**: yes

### Phase 32: Usage Counts

**Goal**: The owner can see pageviews and named feature events from the live site without compromising visitor privacy
**Depends on**: Phase 28, Phase 30, Phase 31 (event names cover what was built)
**Requirements**: GTM-04, GTM-05, GTM-06
**Success Criteria** (what must be TRUE):

  1. With the two build variables set, the live site's pageviews and named events appear in Umami; with them unset, nothing is sent **[OWNER: creates the Umami account and sets the repo variables; approves the deploy]**
  2. Nothing is sent when the visitor signals GPC or Do Not Track
  3. The privacy and trust pages name Umami Cloud as a third party and list exactly what is sent (event name and portal only)
  4. Automated test and smoke runs are never counted

**Plans**: TBD

### Phase 33: Release Proof and Closing Records

**Goal**: The extension release gate is proven on a real tag, the deferred owner rows are ready to walk, and the launch audit matches what is deployed
**Depends on**: Phase 32 (all feature work deployed)
**Requirements**: EXT-10, DEBT-17, DEBT-18
**Success Criteria** (what must be TRUE):

  1. A dry run of the extension release gate passes, and the failure case for a non-tip commit is shown to fail
  2. A real `ext-v0.1.1` tag with a changelog entry produces the release **[OWNER: approves the push and the tag; the tag is public and not undoable]**
  3. Each of the nine deferred owner rows (22/2, 23/1, 23/2, 23/6, 23/8, 24/9, 25/15, 26/7, 26/16) has a step-by-step recipe, and every one stays deferred until the owner sets its status; the two Phase 30 manual checks (HUD block print to PDF, real-data Small Area lookup; `30-VALIDATION.md`) are walked in the same pass **[OWNER: device and account checks]**
  4. `docs/LAUNCH-AUDIT.md` is regenerated at the deployed commit

**Plans**: TBD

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
| 27. Gates and Records Foundation | v1.4 | 14/14 | Complete    | 2026-12-21 |
| 28. Investor Depth | v1.4 | 6/6 | Complete    | 2026-12-24 |
| 29. FMR Data v2 | v1.4 | 5/5 | Complete    | 2026-12-25 |
| 30. FMR Consumers | v1.4 | 7/7 | Complete   | 2026-12-26 |
| 31. Calendar Depth | v1.4 | 0/TBD | Not started | - |
| 32. Usage Counts | v1.4 | 0/TBD | Not started | - |
| 33. Release Proof and Closing Records | v1.4 | 0/TBD | Not started | - |
