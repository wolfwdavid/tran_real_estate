---
phase: 27
slug: gates-and-records-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-19
---

# Phase 27 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `27-RESEARCH.md` "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (root `vitest.config.ts`, projects incl. `scripts`, `scripts-serial`, `web`, `web-browser`, `core`); Playwright 1.65.1 for e2e |
| **Config file** | `vitest.config.ts`, `scripts/vitest.config.ts`, `scripts/vitest.serial.config.ts`, `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.ts` |
| **Quick run command** | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts scripts/transfer-compare.test.ts scripts/human-uat-ledger.test.ts scripts/readme.test.ts scripts/dependabot-config.test.ts scripts/supply-chain.test.ts` |
| **Full suite command** | `pnpm test:unit` then `pnpm lint`, `pnpm banned`, `pnpm ui:guard`, `pnpm check` |
| **Estimated runtime** | quick: under 60 seconds; full unit suite: several minutes |

---

## Sampling Rate

- **After every task commit:** the quick run command; add `pnpm banned` and `pnpm lint` when copy or markdown changed
- **After every plan wave:** `pnpm test:unit`, `pnpm check`, rebuild all three builds, then `pnpm csp:assert && pnpm seo:assert && pnpm budget:assert`
- **Before `/gsd:verify-work`:** full CI-equivalent set per target (`root`, `sub`, `configured`), e2e one project at a time with `--workers=2`, and `pnpm audit:deps`
- **Max feedback latency:** 60 seconds for the quick run

---

## Per-Task Verification Map

Task IDs are assigned by the planner; this table maps requirements to their proof and is filled per task during planning.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | DEBT-10 WR-01 | T-27 oracle fail-open | Backtick import, quoted `node_ids` or missing app fails closed | unit (fixture) | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | ✅ file / ❌ W0 cases | ⬜ pending |
| TBD | TBD | TBD | DEBT-10 WR-02 | T-27 oracle fail-open | Undercount fails at the default tolerance | unit | `pnpm exec vitest run --project scripts scripts/transfer-compare.test.ts` | ✅ file, pins change | ⬜ pending |
| TBD | TBD | TBD | DEBT-10 WR-03 | T-27 oracle fail-open | Tracker counted in headroom | unit + e2e `configured` | assert-budget test; `budget-transfer.configured.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | DEBT-10 WR-04 | T-27 oracle fail-open | A hard route missing from the list fails | unit | assert-budget test | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | DEBT-10 WR-05 | T-27 oracle fail-open | Payload not its own chunk fails | unit + one real mutation build | assert-budget test; `pnpm build:root && pnpm budget:assert` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | DEBT-11 | — | N/A | unit + ssr + browser + e2e | FMR vitest dirs; `hud-fmr.spec.ts`; `pnpm banned` | ✅ | ⬜ pending |
| TBD | TBD | TBD | DEBT-12 | — | N/A | unit | `pnpm exec vitest run --project scripts scripts/readme.test.ts` | ✅ file / ❌ W0 test | ⬜ pending |
| TBD | TBD | TBD | DEBT-13 | — | N/A | manual (record edits) | `pnpm lint`; `stale-records.test.ts` stays green | n/a | ⬜ pending |
| TBD | TBD | TBD | DEBT-14 | — | N/A | unit + recorded mutation run | load-once test; remove guard, expect red, restore | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | DEBT-15 | T-27 unreviewed bot PR | Owner approval per PR, fresh gates, SHA pin check, audit | manual, owner-gated | `pnpm verify` subset per PR; ci and live-smoke run IDs recorded | n/a | ⬜ pending |
| TBD | TBD | TBD | DEBT-16 | T-27 pass without proof | A passed row without a pointer fails | unit (planted) | `pnpm exec vitest run --project scripts scripts/human-uat-ledger.test.ts` | ✅ file / ❌ W0 test | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] New cases in `scripts/assert-budget.test.ts` (WR-01..WR-05 plants)
- [ ] Updated pins in `scripts/transfer-compare.test.ts` (default tolerance)
- [ ] A `loadOnce` helper with its test file (check lane classification rules in `scripts/test-lanes.test.ts`)
- [ ] Plants in `scripts/human-uat-ledger.test.ts` and `scripts/readme.test.ts`
- [ ] `.d.mts` updates for any new `assert-budget.mjs` exports

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Phase 18, 20, 21 record items closed | DEBT-13 | Edits to planning records, no runtime behavior | Read each named field after the edit; `pnpm lint` passes |
| Each Dependabot PR merged or closed with a reason | DEBT-15 | Needs owner approval per merge and a live deploy | For each PR: record gate results, the owner's go-ahead, the ci and live-smoke run IDs, or the closing reason |
| Ledger rows with no findable evidence | DEBT-16 | Only the owner sets a row's status | Report the row to the owner; do not change its status |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
