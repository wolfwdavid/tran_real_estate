---
phase: 30
slug: fmr-consumers
status: executed
nyquist_compliant: false
wave_0_complete: true
created: 2026-12-25
---

# Phase 30 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: `30-RESEARCH.md` section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5 (node + browser projects via vitest-browser-svelte), Playwright e2e with axe |
| **Config file** | `apps/web/vitest.browser.config.ts`, `vitest.serial.config.ts`, `vitest.browser-serial.config.ts`, `apps/web/playwright.config.ts`; lanes in `tooling/vitest/lanes.ts` |
| **Quick run command** | `pnpm --filter web exec vitest run <touched test file>` then `pnpm banned` |
| **Full suite command** | `pnpm test:unit`, `pnpm check`, `pnpm lint`, then `pnpm build:root` and Playwright one `--project` at a time with `--workers=2` |
| **Estimated runtime** | quick ~30 seconds; full suite about an hour on this machine |

---

## Sampling Rate

- **After every task commit:** Run the touched unit/browser test file plus `pnpm banned`
- **After every plan wave:** Run `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm budget:assert` (after `pnpm build:root` and `pnpm build:configured`)
- **Before `/gsd:verify-work`:** `pnpm verify` stages green, run stage by stage (the single invocation is killed for low memory); rebuild after the last commit because the build stamp is the commit SHA
- **Max feedback latency:** 60 seconds for the per-task sample

---

## Per-Task Verification Map

Task IDs are filled in by the planner; rows below are the requirement-level contract the plans must map onto.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 30-01-T2,T3 | 01 | 1 | DATA-10 | — | Small Area line shown with the area line beside it; fallback note; sample mode unchanged | component (browser) | `FmrBenchmark.browser.test.ts` | ✅ extend | ✅ green |
| 30-03-T2 | 03 | 3 | DATA-10 | TBD | `safmr.json` fetched only when the area needs it; exact same-origin URL, empty query string, no ZIP in any URL | e2e | `apps/web/tests/e2e/hud-fmr.spec.ts` | ✅ extend | ✅ green |
| 30-01-T3, 30-03-T2 | 01, 03 | 1, 3 | DATA-11 | — | "spans several areas" and "not on file" lines show no figure; a failed load is a distinct line and "Try again" works | component + e2e | `FmrBenchmark.browser.test.ts`, `hud-fmr.spec.ts` | ✅ extend | ✅ green |
| 29 (core) | 29 | n/a | DATA-11 | — | Small Area file from another fiscal year never yields a figure | unit | `packages/core/src/markets/fmr.test.ts` | ✅ verify | ✅ green |
| 30-02-T1,T2, 30-03-T2 | 02, 03 | 2, 3 | DATA-12 | TBD | `history.json` fetched 0 times before the control is opened, once after, once after reopening; up to five year rows, gap rows shown; caption names the area | component + e2e | `FmrHistory.browser.test.ts`, `hud-fmr.spec.ts` | ❌ W0 | ✅ green |
| 30-02-T1 | 02 | 2 | DATA-12 | — | No trend or forecast wording in new copy | unit | `copy.test.ts`, `pnpm banned` | ✅ extend | ✅ green |
| 30-05-T1,T2 | 05 | 5 | AGT-12 | — | Seventh report section on by default; unticking removes the block; HUD attribution and the "not a comparative market analysis or a professional valuation" caveat (the banned-terms gate rejects "appraisal"; wording kept by the owner 2026-12-26) present | component | `snapshot-components.test.ts`, `snapshot-report.test.ts` | ✅ extend | ✅ green |
| 30-04-T1,T2 | 04 | 4 | AGT-12 | TBD | A record saved before v1.4 (no `fmr`, no `hudFmr`) renders and opens; `snapshotViolations` accepts `fmr` and still rejects unknown keys; `addSnapshot` round trip | unit | `build-record.test.ts`, snapshots repo tests | ✅ extend | ✅ green |
| 30-06-T2 | 06 | 6 | AGT-12 | — | Save still succeeds when the FMR files fail, and prints no figure | e2e | `snapshot-builder.spec.ts`, `snapshot-print.spec.ts` | ✅ extend | ✅ green |
| 30-04-T2 | 04 | 4 | AGT-12 | TBD | `fmr` never reaches the AI prompt facts | unit | studio prompt tests, `boundaries.test.ts` | ✅ extend | ✅ green |
| 30-01-T1, 30-07-T1 | 01, 07 | 1, 7 | all | — | Initial JS growth at most 2,048 B gz on each touched ungated route; gated routes (incl. `trust/`) still pass | script | before/after `initialJs` measurement, `pnpm budget:assert` | ✅ | ⚠️ gated routes green; investor/analyze +3,251, renter/listing +3,215 and print/snapshot +3,177 exceed 2,048 (accepted by the owner, AR-30-02) |
| 30-03-T2, 30-06-T2 | 03, 06 | 3, 6 | all | — | axe clean at 375 and 1280; no horizontal scroll at 320 | e2e | `hud-fmr.spec.ts` | ✅ extend | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] Baseline `initialJs` for each touched ungated route, measured on a fresh build (also settles which route hosts `FairRentCheck`)
- [x] e2e stubs for `safmr.json` and `history.json` with matching fiscal years, and an `fmr.json` stub with at least one area outside `noSmall`
- [x] `FmrHistory.browser.test.ts` scaffold for DATA-12
- [x] Sample snapshot fixture carrying an `fmr` block (if the plans adopt it)
- [x] Decision recorded on whether `hudFmr` counts toward the at-least-one-section rule, before the toggle tests are written

---

## Gate Run (plan 30-07, final HEAD `9ab78bb6` after the code-review fixes, 2026-12-25, stage by stage)

| Stage | Result |
|-------|--------|
| `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard` | green |
| `pnpm test:unit --maxWorkers=2` | green: 446 files, 9,201 tests |
| `pnpm build:root`, `build:sub`, `build:configured` | green |
| `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert` | green |
| Playwright `--project=root --workers=2` | green: 1,396 passed |
| Playwright `--project=sub --workers=2` | green: 1,374 passed, 18 skipped |
| Playwright `--project=configured --workers=2` | green: 58 passed |
| `pnpm smoke:local` | green: 132 passed on each of 3 targets |
| `pnpm guard`, `fixtures:check`, `hygiene:commits`, `secrets:canary`, `secrets:scan` | green |

Not run here: `pnpm audit:deps` (runs with push approval), `lint:workflows` and the extension stages (no workflow or extension file changed in this phase).

Found and fixed by this gate before the green run: 10 stale unit/browser tests outside `shared/fmr` and `studio` (`5324cd5b`), eager loaders (`aad4edfe`), and the HUD report table widening the sample printout to 585 px at 375 px (`a7b999d1`). The gate was green at `a7b999d1` (9,172 unit tests, same Playwright counts) and was run again in full after the review fixes `f1b440ee`..`e73f7947`. No new timing-sensitive unit test, so `tooling/vitest/lanes.ts` is unchanged.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Printed Market Snapshot shows the HUD block legibly on paper/PDF | AGT-12 | Print rendering differs per browser; e2e covers the DOM only | Open a saved snapshot, print to PDF in Chrome, confirm the block, attribution and caveat are on the page. **Owner approved the phase 2026-12-26 without reporting this check; not performed, carried to the Phase 33 owner UAT.** |
| Real HUD data path (non-sample Small Area file) | DATA-10, DATA-11 | The committed sample data returns "not on file" for every ZIP; real workbooks live outside the repo | After a data refresh per `docs/HUD-FMR-REFRESH.md`, look up one ZIP with a Small Area figure and one that spans areas. **Owner approved the phase 2026-12-26 without reporting this check; not performed, carried to the Phase 33 owner UAT.** |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
