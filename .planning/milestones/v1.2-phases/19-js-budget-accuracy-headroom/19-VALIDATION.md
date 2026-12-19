---
phase: 19
slug: js-budget-accuracy-headroom
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-29
---

# Phase 19 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `19-RESEARCH.md`, section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.0 (project `scripts`) for the oracle; Playwright 1.65.0 for the transfer cross-check |
| **Config file** | `scripts/vitest.config.ts`; `apps/web/playwright.config.ts` (projects `root`, `sub`, `configured`) |
| **Quick run command** | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` |
| **Full suite command** | `pnpm test:unit`, then `pnpm build:root && pnpm build:configured && pnpm budget:assert`, then the `budget-transfer` Playwright specs on the `root` and `configured` projects |
| **Estimated runtime** | ~1 second quick; several minutes full (two builds) |

---

## Sampling Rate

- **After every task commit:** Run the quick run command
- **After every plan wave:** `pnpm test:unit` and `pnpm budget:assert` on fresh `build:root` and `build:configured`
- **Before `/gsd:verify-work`:** Full suite green, cross-check specs green on both projects, corrected-figure table recorded with headroom for every gated route on both builds
- **Max feedback latency:** 5 seconds for the quick command

---

## Per-Task Verification Map

Task IDs: 19-01-T1 (oracle + tests), 19-01-T2 (comparator), 19-02-T1 (dependabot ignore + test), 19-03-T1/T2 (error page, slider, measure), 19-04-T1/T2 (attribution, trims), 19-05-T1/T2 (transfer specs), 19-06-T1/T2 plus 3 checkpoints (owner-gated delivery). Requirement-level map:

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| BUDGET-01 | Oracle counts the root error node and its exclusive closure (Kit 3 shaped fixture) [19-01-T1] | unit | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | ❌ W0 (extend) | ⬜ pending |
| BUDGET-01 | A planted undercount (uncounted error-node chunk) turns the test red [19-01-T1] | unit (mutant) | same | ❌ W0 | ⬜ pending |
| BUDGET-01 | Fail closed: a referenced `app.js` with no node loaders throws [19-01-T1] | unit | same | ❌ W0 | ⬜ pending |
| BUDGET-01 | The comparator rejects a 3 KB undercount and accepts small CDN or analytics skew [19-01-T2] | unit | `pnpm exec vitest run --project scripts scripts/transfer-compare.test.ts` | ❌ W0 | ⬜ pending |
| BUDGET-01 | Oracle within 1 KB of measured Chromium transfer on all 9 gated routes, root and configured builds [19-05-T1, 19-05-T2] | e2e | `pnpm --filter web exec playwright test budget-transfer --project=root` and the configured spec on `--project=configured` | ❌ W0 | ⬜ pending |
| BUDGET-02 | Every gated route at most 58 KB by the corrected count on both builds; limit still 60 KB [19-04-T2, 19-05-T1/T2] | script | `pnpm build:root && pnpm build:configured && pnpm budget:assert` plus a headroom assertion | ❌ W0 | ⬜ pending |
| BUDGET-02 | Affordability makes no slider request before a result exists [19-03-T1, 19-05-T1] | e2e | the transfer spec on `/tools/affordability/` | ❌ W0 | ⬜ pending |
| BUDGET-02 | Landing page corrected figure under 60 KB on both builds (D-02) [19-04-T2, 19-05-T1/T2] | script | `pnpm budget:assert` report line or the launch audit | ❌ W0 | ⬜ pending |
| BUDGET-03 | `.github/dependabot.yml` carries the svelte ignore entry (D-01) [19-02-T1] | unit | a `scripts/*.test.ts` reading the YAML | ❌ W0 | ⬜ pending |
| BUDGET-03 | Dependabot successor green on both budget steps and merged [19-06 checkpoints 2 and 3] | manual | `gh pr checks <n>` | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/assert-budget.test.ts` — Kit 3 shaped `page()` and `golden()` helpers, planted-undercount mutant, fail-closed case
- [ ] `scripts/lib/transfer-compare.mjs` and `scripts/transfer-compare.test.ts` — pure comparator, tolerance 1,024 B
- [ ] `apps/web/tests/e2e/helpers/js-transfer.ts`, `budget-transfer.spec.ts`, `budget-transfer.configured.spec.ts`
- [ ] `scripts/dependabot-config.test.ts` — ignore entry present
- [ ] A `.d.mts` for any new `.mjs` helper imported from TypeScript

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dependabot successor PR green on both budget steps and merged | BUDGET-03 | Needs pushes to `main`, a recreated Dependabot PR and a merge, each with owner approval | After the fixes are on `main`, have the group PR recreated; accept only if both `JS budget` steps ran and passed (not skipped); merge with owner approval; record the PR and run ids |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 5s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** plan check passed 2026-11-29
