---
phase: 30
slug: fmr-consumers
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| TBD | TBD | TBD | DATA-10 | — | Small Area line shown with the area line beside it; fallback note; sample mode unchanged | component (browser) | `FmrBenchmark.browser.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | DATA-10 | TBD | `safmr.json` fetched only when the area needs it; exact same-origin URL, empty query string, no ZIP in any URL | e2e | `apps/web/tests/e2e/hud-fmr.spec.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | DATA-11 | — | "spans several areas" and "not on file" lines show no figure; a failed load is a distinct line and "Try again" works | component + e2e | `FmrBenchmark.browser.test.ts`, `hud-fmr.spec.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | DATA-11 | — | Small Area file from another fiscal year never yields a figure | unit | `packages/core/src/markets/fmr.test.ts` | ✅ verify | ⬜ pending |
| TBD | TBD | TBD | DATA-12 | TBD | `history.json` fetched 0 times before the control is opened, once after, once after reopening; up to five year rows, gap rows shown; caption names the area | component + e2e | `FmrHistory.browser.test.ts`, `hud-fmr.spec.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | DATA-12 | — | No trend or forecast wording in new copy | unit | `copy.test.ts`, `pnpm banned` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | AGT-12 | — | Seventh report section on by default; unticking removes the block; HUD attribution and the "not a comparative market analysis or an appraisal" caveat present | component | `snapshot-components.test.ts`, `snapshot-report.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | AGT-12 | TBD | A record saved before v1.4 (no `fmr`, no `hudFmr`) renders and opens; `snapshotViolations` accepts `fmr` and still rejects unknown keys; `addSnapshot` round trip | unit | `build-record.test.ts`, snapshots repo tests | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | AGT-12 | — | Save still succeeds when the FMR files fail, and prints no figure | e2e | `snapshot-builder.spec.ts`, `snapshot-print.spec.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | AGT-12 | TBD | `fmr` never reaches the AI prompt facts | unit | studio prompt tests, `boundaries.test.ts` | ✅ extend | ⬜ pending |
| TBD | TBD | TBD | all | — | Initial JS growth at most 2,048 B gz on each touched ungated route; gated routes (incl. `trust/`) still pass | script | before/after `initialJs` measurement, `pnpm budget:assert` | ❌ W0 baseline | ⬜ pending |
| TBD | TBD | TBD | all | — | axe clean at 375 and 1280; no horizontal scroll at 320 | e2e | `hud-fmr.spec.ts` | ✅ extend | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Baseline `initialJs` for each touched ungated route, measured on a fresh build (also settles which route hosts `FairRentCheck`)
- [ ] e2e stubs for `safmr.json` and `history.json` with matching fiscal years, and an `fmr.json` stub with at least one area outside `noSmall`
- [ ] `FmrHistory.browser.test.ts` scaffold for DATA-12
- [ ] Sample snapshot fixture carrying an `fmr` block (if the plans adopt it)
- [ ] Decision recorded on whether `hudFmr` counts toward the at-least-one-section rule, before the toggle tests are written

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Printed Market Snapshot shows the HUD block legibly on paper/PDF | AGT-12 | Print rendering differs per browser; e2e covers the DOM only | Open a saved snapshot, print to PDF in Chrome, confirm the block, attribution and caveat are on the page |
| Real HUD data path (non-sample Small Area file) | DATA-10, DATA-11 | The committed sample data returns "not on file" for every ZIP; real workbooks live outside the repo | After a data refresh per `docs/HUD-FMR-REFRESH.md`, look up one ZIP with a Small Area figure and one that spans areas |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
