---
phase: 27
slug: gates-and-records-foundation
status: draft
nyquist_compliant: true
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

All 14 plans run in serial waves (one plan per wave; no shared-file collisions). Task IDs are `27-NN-T`.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 27-01-1 | 01 | 1 | DEBT-10 WR-01 | T-27-01 | Backtick import, quoted `node_ids` or missing app fails closed | unit (fixture) | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | ✅ file / ❌ W0 cases | ⬜ pending |
| 27-01-2 | 01 | 1 | DEBT-10 WR-04, WR-05 | T-27-02, T-27-03 | Route not in list, or payload not its own chunk, fails the CLI | unit (fixture) | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | ❌ W0 | ⬜ pending |
| 27-01-3 | 01 | 1 | DEBT-10 WR-05 | T-27-03 | Payload merged into shell fails a real build; all three builds rebuilt after | mutation build | `pnpm build:root && pnpm build:sub && pnpm build:configured && pnpm budget:assert` | n/a | ⬜ pending |
| 27-02-1 | 02 | 2 | DEBT-10 WR-02 | T-27-05 | Undercount fails at the default tolerance | unit | `pnpm exec vitest run --project scripts scripts/transfer-compare.test.ts` | ✅ file, pins change | ⬜ pending |
| 27-02-2 | 02 | 2 | DEBT-10 WR-03, WR-04 | T-27-06, T-27-07 | Tracker counted in headroom and capped; derived route list; public-pages test re-pointed at CROSS_CHECK_ROUTES; stale tolerance prose gone | unit + typecheck | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts scripts/transfer-compare.test.ts scripts/public-pages.test.ts && pnpm check` | ❌ W0 | ⬜ pending |
| 27-02-3 | 02 | 2 | DEBT-10 WR-02 | T-27-05 | Root build browser diff is 0 B on all eleven routes | e2e `root` | `pnpm --filter web exec playwright test --project=root --workers=2 tests/e2e/budget-transfer.spec.ts` | ✅ | ⬜ pending |
| 27-03-1 | 03 | 3 | DEBT-14 | T-27-09 | Loader invoked once across repeated calls | unit | `pnpm exec vitest run --project web apps/web/src/lib/features/shared/affordability/load-once.test.ts` | ❌ W0 | ⬜ pending |
| 27-03-2 | 03 | 3 | DEBT-14 | T-27-10 | Component wired; source pin catches a loadOnce bypass (planted); failed chunk raises no unhandledrejection; bytes recorded | pin + browser + check | `pnpm exec vitest run --project web apps/web/src/lib/features/shared/affordability/AffordabilityResult.loadonce-pin.test.ts && pnpm exec vitest run --project web-browser apps/web/src/lib/features/shared/affordability/AffordabilityResult.browser.test.ts && pnpm check` | ✅ | ⬜ pending |
| 27-03-3 | 03 | 3 | DEBT-14 | T-27-09 | Removing the guard turns the test red (recorded), restore turns green | mutation | load-once test (red under mutation, green after restore) | ❌ W0 | ⬜ pending |
| 27-04-1 | 04 | 4 | DEBT-10 WR-03 | T-27-11, T-27-12 | Every route under 58 KB line including tracker, or measured report | build oracle | `node scripts/assert-budget.mjs apps/web/build-configured --require-tools && node scripts/assert-budget.mjs apps/web/build --require-tools` | ✅ | ⬜ pending |
| 27-04-2 | 04 | 4 | DEBT-10 | T-27-11 | Owner picks larger trim or halt when trim is not small (skipped if green); halt stops the phase before 27-10 | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-04-3 | 04 | 4 | DEBT-10 WR-02, WR-03 | T-27-13 | Browser cross-check on root and configured (no sub run), one project at a time | e2e | `pnpm --filter web exec playwright test --project=configured --workers=2 tests/e2e/budget-transfer.configured.spec.ts` | ✅ | ⬜ pending |
| 27-05-1 | 05 | 5 | DEBT-12 | T-27-14 | README route table and registry disagree in either direction fails (planted) | unit | `pnpm exec vitest run --project scripts scripts/readme.test.ts` | ❌ W0 test | ⬜ pending |
| 27-05-2 | 05 | 5 | DEBT-12 | T-27-14 | 13 missing rows added; paragraph and `pnpm check` row fixed | unit + format | `pnpm exec vitest run --project scripts scripts/readme.test.ts && pnpm exec prettier --check README.md` | ✅ | ⬜ pending |
| 27-06-1 | 06 | 6 | DEBT-16 | T-27-16 | Candidate pointers verified for each pointerless passed row | read-only | `git cat-file -e 74c799e0^{commit}` | n/a | ⬜ pending |
| 27-06-2 | 06 | 6 | DEBT-16 | T-27-18 | Owner confirms pointers and resolves L91 | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-06-3 | 06 | 6 | DEBT-16 | T-27-16, T-27-17 | A passed row without a pointer fails; committed ledger green | unit (planted) | `pnpm exec vitest run --project scripts scripts/human-uat-ledger.test.ts` | ✅ file / ❌ W0 test | ⬜ pending |
| 27-07-1 | 07 | 7 | DEBT-11 IN-02 | T-27-19 | Trailing country and 5-digit house number do not yield a wrong ZIP | unit | `pnpm exec vitest run --project core packages/core/src/markets` | ✅ | ⬜ pending |
| 27-07-2 | 07 | 7 | DEBT-11 IN-01, IN-07 | T-27-20 | Heading variant renamed, shared base class constant | unit + ssr + browser | `pnpm exec vitest run --project web apps/web/src/lib/features/shared/fmr && pnpm ui:guard && pnpm check` | ✅ | ⬜ pending |
| 27-08-1 | 08 | 8 | DEBT-11 IN-05, IN-06 | T-27-21, T-27-22, T-27-23 | Non-endorsement beside caveat; percentile wording; banned terms clean | unit + ssr + e2e | `pnpm exec vitest run --project web apps/web/src/lib/features/shared/fmr && pnpm banned` | ✅ | ⬜ pending |
| 27-08-2 | 08 | 8 | DEBT-11 IN-03, IN-04 | n/a | Closed "folded into Phase 29" with reason | manual (record) | `pnpm exec prettier --check .planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-REVIEW.md` | ✅ | ⬜ pending |
| 27-09-1 | 09 | 9 | DEBT-13 | T-27-24, T-27-25 | Phase 18 records closed or deferred with reasons | manual (record) | `pnpm exec vitest run --project scripts scripts/stale-records.test.ts && pnpm exec prettier --check .planning/milestones/v1.2-phases/18-live-smoke-stability` | ✅ | ⬜ pending |
| 27-09-2 | 09 | 9 | DEBT-13 | T-27-24 | Phase 19, 20, 21 dispositions and milestone audit updated | manual (record) | `pnpm exec prettier --check .planning/milestones/v1.2-phases .planning/milestones/v1.2-MILESTONE-AUDIT.md` | ✅ | ⬜ pending |
| 27-10-1 | 10 | 10 | DEBT-15 | T-27-27, T-27-28 | Every gate exits 0 (hard stop incl. budget:assert on both builds), fresh audit, no AI mention in unpushed commits | gate run | `pnpm audit:deps` | n/a | ⬜ pending |
| 27-10-2 | 10 | 10 | DEBT-15 | T-27-26 | Owner approves the push | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-10-3 | 10 | 10 | DEBT-15 | T-27-26 | Pushed; ci and live-smoke green, deployed SHA matches | CI | `gh run list --branch main --limit 3 --json databaseId,name,conclusion,headSha` | n/a | ⬜ pending |
| 27-11-1 | 11 | 11 | DEBT-15 | T-27-30 | tailwind-variants ignore and its pin change in one commit | unit | `pnpm exec vitest run --project scripts scripts/supply-chain.test.ts scripts/dependabot-config.test.ts` | ✅ | ⬜ pending |
| 27-11-2 | 11 | 11 | DEBT-15 | T-27-29 | Owner approves closing #21, #13 and the push | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-11-3 | 11 | 11 | DEBT-15 | T-27-31 | #21 and #13 closed with reasons; ci and live-smoke recorded | gh | `gh pr list --state open --json number,title` | n/a | ⬜ pending |
| 27-12-1 | 12 | 12 | DEBT-15 | T-27-32 | #11 diff and SHA-vs-tag verified (read-only) | gh | `gh pr view 11 --json state,mergeable` | n/a | ⬜ pending |
| 27-12-2 | 12 | 12 | DEBT-15 | T-27-33 | Owner approves #11 rebase then merge | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-12-3 | 12 | 12 | DEBT-15 | T-27-34 | #11 merged or closed; ci and live-smoke green | gh + CI | `gh pr view 11 --json state,mergeCommit` | n/a | ⬜ pending |
| 27-13-1 | 13 | 13 | DEBT-15 | T-27-32 | #25 diff, SHA-vs-tag and fresh local audit recorded (read-only) | gh | `gh pr view 25 --json state,mergeable` | n/a | ⬜ pending |
| 27-13-2 | 13 | 13 | DEBT-15 | T-27-33 | Owner approves #25 rebase then merge | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-13-3 | 13 | 13 | DEBT-15 | T-27-32, T-27-34 | #25 merged or closed; ci and live-smoke green | gh + CI | `gh pr view 25 --json state,mergeCommit` | n/a | ⬜ pending |
| 27-14-1 | 14 | 14 | DEBT-15 | T-27-35 | Owner approves #29 rebase | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-14-2 | 14 | 14 | DEBT-15 | T-27-35, T-27-36, T-27-37 | #29 full gate matrix on PR head, Svelte pin intact | gate run | `gh pr checks 29` | n/a | ⬜ pending |
| 27-14-3 | 14 | 14 | DEBT-15 | T-27-35 | Owner decides merge, or close plus ignore | manual (checkpoint) | n/a | n/a | ⬜ pending |
| 27-14-4 | 14 | 14 | DEBT-15 | T-27-38 | #29 merged or closed; final disposition table for all six PRs | gh + CI | `gh pr list --state open --json number,title` | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] New cases in `scripts/assert-budget.test.ts` (WR-01..WR-05 plants) — plans 27-01, 27-02
- [ ] Updated pins in `scripts/transfer-compare.test.ts` (default tolerance) — plan 27-02
- [ ] A `loadOnce` helper with its test file (check lane classification rules in `scripts/test-lanes.test.ts`) — plan 27-03
- [ ] Plants in `scripts/human-uat-ledger.test.ts` and `scripts/readme.test.ts` — plans 27-05, 27-06
- [ ] `.d.mts` updates for any new `assert-budget.mjs` exports — plans 27-01, 27-02

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Phase 18, 20, 21 record items closed | DEBT-13 | Edits to planning records, no runtime behavior | Read each named field after the edit; `pnpm lint` passes |
| Each Dependabot PR merged or closed with a reason | DEBT-15 | Needs owner approval per merge and a live deploy | For each PR: record gate results, the owner's go-ahead, the ci and live-smoke run IDs, or the closing reason |
| Ledger rows with no findable evidence | DEBT-16 | Only the owner sets a row's status | Report the row to the owner; do not change its status |
| Trim not small for the four tool pages | DEBT-10 | Gate is never loosened | Report measured figures; owner chooses a larger trim or a halt (no restatement option) |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify (checkpoints are single tasks between automated ones)
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending executor confirmation
