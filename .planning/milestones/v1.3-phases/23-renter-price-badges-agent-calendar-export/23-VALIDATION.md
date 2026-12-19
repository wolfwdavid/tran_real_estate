---
phase: 23
slug: renter-price-badges-agent-calendar-export
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-10
---

# Phase 23 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `23-RESEARCH.md` §"Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (core node, web node, web browser) and Playwright 1.65.1 with `@axe-core/playwright` 4.14.1 |
| **Config file** | `vitest.config.ts`, `packages/core/vitest.config.ts`, `apps/web/vite.config.ts`, `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.ts` |
| **Quick run command** | `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts packages/core/src/agent/ics.test.ts --maxWorkers=2` |
| **Full suite command** | `pnpm exec vitest run --maxWorkers=2`, then `pnpm build:root && pnpm budget:assert && pnpm csp:assert && pnpm seo:assert && pnpm banned`, then the Playwright `root` project for the touched specs with `--workers=2` |
| **Estimated runtime** | ~20 seconds quick; the full path is minutes and must run one Playwright project at a time on this machine |

---

## Sampling Rate

- **After every task commit:** the touched test file(s) via `pnpm exec vitest run <file> --maxWorkers=2`, plus `pnpm exec eslint <touched files>`
- **After every plan wave:** `pnpm banned`, `pnpm check`, and the touched Vitest project
- **Before `/gsd:verify-work`:** the phase specs green on Playwright `root` and `sub`, `pnpm budget:assert` after one `build:root`
- **Max feedback latency:** 60 seconds for the per-task check

---

## Per-Task Verification Map

Task IDs are `{plan}-T{n}` (plan files `23-NN-PLAN.md`). Waves are fully serial: plan NN is wave N.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 23-01-T1 | 01 | 1 | RENT-09, RENT-10, RENT-11 | T-23-01, T-23-02, T-23-09 | Drop rule (1% integer floor, 30-day inclusive window, rise/relist/delisting cancel), evidence only from stored data, counts strictly after visit day | unit | `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-01-T2 | 01 | 1 | RENT-09, RENT-11 | T-23-02, T-23-09 | Mutation proof: floor `>`, window +1, future guard, delisted-episode guard, `>=` visit day each turn a named test red | mutation | same command, five flips | n/a | green |
| 23-02-T1 | 02 | 2 | AGT-08, AGT-09 | T-23-04, T-23-05, T-23-06, T-23-07 | CRLF, 75-octet byte folding, escaping, control and line-break strip, all-day dates with rollover, stable UID, rising SEQUENCE, opt-in exclusion, strict validator with planted-violation controls, fast-check property | unit + property | `pnpm exec vitest run packages/core/src/agent/ics.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-02-T2 | 02 | 2 | AGT-08, AGT-09 | T-23-04, T-23-05, T-23-06 | Mutation proof: line-break strip, control strip, opt-in condition, 74 limit, byte count | mutation | same command, five flips | n/a | green |
| 23-03-T1 | 03 | 3 | RENT-09, RENT-10 | T-23-01, T-23-08 | Exact badge copy, sample as-of flip, hedge sentence, wording scan over all outputs | web node SSR | `pnpm exec vitest run apps/web/src/lib/features/shared/listings/price-badges.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-03-T2 | 03 | 3 | RENT-09, RENT-10 | T-23-01, T-23-03 | Hosts mount badges per D-05/D-06/D-26; no delisted badge on search; no gateway.get; host cases live in the renter-side results-ui.test.ts (shared tests may not import renter code) | SSR + browser component | `pnpm exec vitest run apps/web/src/lib/features/renter/search/results-ui.test.ts apps/web/src/lib/features/shared/listings/price-badges.test.ts apps/web/src/lib/features/shared/listings/shared-listings.test.ts apps/web/src/lib/features/renter/shortlist/shortlist-ui.test.ts --maxWorkers=2` and `pnpm exec vitest run --project web-browser apps/web/src/lib/features/renter/shortlist/ShortlistCard.browser.test.ts --maxWorkers=2` | exists, results-ui.test.ts needs edit | green |
| 23-03-T3 | 03 | 3 | RENT-09, RENT-10 | T-23-01, T-23-03 | Badges on card, shortlist, detail; relist shows none; gone fixture shows hedged evidence; zero RentCast calls; live row without history shows nothing; axe | e2e | `pnpm --filter web exec playwright test renter-badges.spec.ts --project=root --workers=2` (after `pnpm build:root`) | W0 (created in task) | green |
| 23-04-T1 | 04 | 4 | RENT-11 | T-23-01 | Count-line copy, zero parts omitted, no line for zero or sample | unit + SSR | `pnpm exec vitest run apps/web/src/lib/features/shared/data/copy/since-counts.test.ts apps/web/src/lib/features/shared/data/copy/relative-time.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-04-T2 | 04 | 4 | RENT-11 | T-23-09, T-23-03 | Counts only after the visit day; delisted only for shortlisted dated evidence; absence never counted; cache-only reads | web node | `pnpm exec vitest run apps/web/src/lib/features/renter/saved/saved-searches.test.ts --maxWorkers=2` | exists, needs edit | green |
| 23-04-T3 | 04 | 4 | RENT-11 | T-23-03, T-23-09 | Count line in a real browser (drop case, cleared after visit, none for sample), zero calls | e2e | `pnpm --filter web exec playwright test renter-saved.spec.ts --project=root --workers=2` (after `pnpm build:root`) | exists, needs edit | green |
| 23-05-T1 | 05 | 5 | AGT-08, AGT-09 | T-23-11, T-23-05 | Export filter (open, live, non-sample, contact exists, valid date), single-task export, file name, preview equals file, `downloadText` MIME | web node | `pnpm exec vitest run apps/web/src/lib/features/agent/tasks/calendar-export.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-05-T2 | 05 | 5 | AGT-08 | T-23-11 | Mutation proof: sample task, sample contact, done task, tombstoned contact, invalid date | mutation | same command, five flips | n/a | green |
| 23-06-T1 | 06 | 6 | AGT-08, AGT-09 | T-23-05, T-23-08, T-23-10 | Dialog, bulk and per-task buttons, opt-in reset, no `{@html}`, no banned wording | lint + gate | `pnpm exec eslint apps/web/src/lib/features/agent/tasks && pnpm banned && pnpm check` | W0 (created in task) | green |
| 23-06-T2 | 06 | 6 | AGT-08, AGT-09 | T-23-05 | Phone and email absent by default, present after ticking, reset on reopen, preview equals download; mutation proof on checkbox gating | browser component + mutation | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts --maxWorkers=2` | W0 (created in task) | green |
| 23-07-T1 | 07 | 7 | AGT-08, AGT-09 | T-23-05, T-23-03 | Real download bytes, opt-in on bytes, axe with dialog open, focus trap and return, zero RentCast requests | e2e | `pnpm --filter web exec playwright test agent-calendar.spec.ts --project=root --workers=2` (after `pnpm build:root`) | W0 (created in task) | green |
| 23-07-T2 | 07 | 7 | all | T-23-12 | Banned wording, type check, budget, CSP and SEO oracles at one head after root, sub and configured were each rebuilt; no CSP, dependency or schema change (diffed against `phase_base`) | gate | `pnpm banned && pnpm check && pnpm build:root && pnpm build:sub && pnpm build:configured && pnpm budget:assert && pnpm csp:assert && pnpm seo:assert` | exists | green |
| 23-07-T3 | 07 | 7 | AGT-08, RENT-09, RENT-10 | T-23-10 | Owner UAT: three calendar apps, two phones, badge tone, flagged defaults | manual | see Manual-Only Verifications | n/a | owner UAT: 5 of 9 rows passed or accepted, rows 1, 2, 6, 8 deferred (device or account) |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `packages/core/src/renter/price-badge.ts` and `.test.ts` — RENT-09, RENT-10, RENT-11
- [x] `packages/core/src/agent/ics.ts` and `.test.ts`, with a strict line validator and planted-violation controls — AGT-08
- [x] `apps/web/src/lib/features/shared/listings/price-badges.test.ts` — badge component SSR proof (no portal imports); ListingCard host cases and the empty-history proof go in `apps/web/src/lib/features/renter/search/results-ui.test.ts`
- [x] `apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` and `CalendarExport.browser.test.ts`
- [x] `apps/web/tests/e2e/renter-badges.spec.ts` and `agent-calendar.spec.ts`
- [x] Mutation proof: flip the 1% floor to `>`, the window to `<= 31`, and remove the control-character strip; each must turn a named test red

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Importing the file into Google Calendar, Apple Calendar and Outlook creates all-day events on the right day; importing again updates rather than duplicates | AGT-08 | No vendor documents the re-import rule; needs real accounts | Export, import, export again (once with the box ticked), import again, count events per client |
| iOS Safari and Android hand the download to the calendar app or save it | AGT-08 | Real-device behaviour | Download from `/agent/today/` on each device |
| Badge wording reads honestly next to a real shortlisted listing | RENT-09, RENT-10 | Judgement of tone | Owner reads both hedges in the browser |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated gates green 2026-12-18; owner UAT delegated 2026-12-18, rows 1, 2, 6 and 8 deferred (real calendar apps, phones, one live RentCast call) and carried as open debt
