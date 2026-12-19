# Roadmap: Tran Real Estate Tools

## Milestones

- ✅ **v1.0 MVP** — Phases 1-11 (shipped 2026-10-29) — full details in `milestones/v1.0-ROADMAP.md`
- ✅ **v1.1 Launch & Hardening** — Phases 12-17 (shipped 2026-11-20) — full details in `milestones/v1.1-ROADMAP.md`
- ✅ **v1.2 Maintenance & Release Hygiene** — Phases 18-21 (shipped 2026-12-08) — full details in `milestones/v1.2-ROADMAP.md`
- ✅ **v1.3 Portal Features** — Phases 22-26 (shipped 2026-12-19) — full details in `milestones/v1.3-ROADMAP.md`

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
