---
phase: 23
slug: renter-price-badges-agent-calendar-export
status: draft
nyquist_compliant: false
wave_0_complete: false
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

Task IDs are assigned by the planner; rows are keyed by requirement until then.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | RENT-09 | — | Drop rule: latest decrease in the current episode, 1% floor, 30-day inclusive window, rise or delisting cancels, empty history gives nothing | unit | `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | RENT-09 | — | Badge renders amount, percent, date, as-of; nothing when `history: []` | web node SSR | `pnpm exec vitest run apps/web/src/lib/features/shared/listings/price-badges.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | RENT-09 | — | Visible on search card, shortlist card, detail header; RentCast call count unchanged | e2e | `pnpm --filter web exec playwright test renter-badges.spec.ts --project=root --workers=2` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | RENT-10 | — | Evidence only from stored status, removedDate or a delisted episode end; absence from a search never counts; hedged copy | unit + SSR + e2e | `price-badge.test.ts`, `price-badges.test.ts`, `renter-badges.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | RENT-11 | — | Counts only events strictly after the visit day; gone count from shortlisted listings only; zero calls | unit + e2e | `price-badge.test.ts`, `pnpm --filter web exec playwright test renter-saved.spec.ts --project=root --workers=2` | ❌ W0 / exists | ⬜ pending |
| TBD | TBD | TBD | AGT-08 | TBD | A task title cannot inject a property or event: CR, LF and Unicode line separators stripped; text escaped; lines folded at 75 octets on UTF-8 boundaries; CRLF throughout | unit + property | `pnpm exec vitest run packages/core/src/agent/ics.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | AGT-08 | — | All-day events, next-day exclusive end across rollovers, stable UID, rising revision fields, no METHOD/ATTENDEE/VALARM | unit | `ics.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | AGT-08 | — | Export filter: done, deleted, sample or orphan tasks excluded; single-task export is one event | web node | `pnpm exec vitest run apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | AGT-08, AGT-09 | TBD | Phone and email absent from the file unless the box is ticked; box unticked on every open; preview equals the downloaded bytes | browser component + e2e | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts`, `pnpm --filter web exec playwright test agent-calendar.spec.ts --project=root --workers=2` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | AGT-09 | — | Dialog passes axe WCAG 2.2 AA, traps and returns focus | e2e | `agent-calendar.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | D-21 | — | No "sync" wording in agent copy | gate | `pnpm banned` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/renter/price-badge.ts` and `.test.ts` — RENT-09, RENT-10, RENT-11
- [ ] `packages/core/src/agent/ics.ts` and `.test.ts`, with a strict line validator and planted-violation controls — AGT-08
- [ ] `apps/web/src/lib/features/shared/listings/price-badges.test.ts` — SSR and empty-history proof
- [ ] `apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` and `CalendarExport.browser.test.ts`
- [ ] `apps/web/tests/e2e/renter-badges.spec.ts` and `agent-calendar.spec.ts`
- [ ] Mutation proof: flip the 1% floor to `>`, the window to `<= 31`, and remove the control-character strip; each must turn a named test red

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Importing the file into Google Calendar, Apple Calendar and Outlook creates all-day events on the right day; importing again updates rather than duplicates | AGT-08 | No vendor documents the re-import rule; needs real accounts | Export, import, export again (once with the box ticked), import again, count events per client |
| iOS Safari and Android hand the download to the calendar app or save it | AGT-08 | Real-device behaviour | Download from `/agent/today/` on each device |
| Badge wording reads honestly next to a real shortlisted listing | RENT-09, RENT-10 | Judgement of tone | Owner reads both hedges in the browser |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
