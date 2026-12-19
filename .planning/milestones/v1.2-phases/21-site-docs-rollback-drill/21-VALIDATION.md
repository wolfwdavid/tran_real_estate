---
phase: 21
slug: site-docs-rollback-drill
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-08
---

# Phase 21 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `21-RESEARCH.md`, section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5 (project `scripts` and siblings) for text oracles; Playwright for E2E, budget transfer and smoke |
| **Config file** | `vitest.config.ts`, `scripts/vitest.config.ts`, `apps/web/playwright.config.ts` |
| **Quick run command** | `pnpm vitest run scripts/extension-docs.test.ts scripts/runbook.test.ts scripts/supply-chain.test.ts scripts/readme.test.ts scripts/workflow-gate.test.ts` |
| **Full suite command** | `pnpm test:unit`, then `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard && pnpm audit:deps` |
| **Site gates** | `pnpm build:root && pnpm build:sub && pnpm build:configured`, then `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`, the budget-transfer specs, `pnpm test:e2e`, `pnpm smoke:local` |
| **Estimated runtime** | seconds for the quick command; about 2 minutes for `pnpm test:unit`; the site gates take tens of minutes |

---

## Sampling Rate

- **After every task commit:** the quick run command for the files touched, plus `pnpm lint`
- **After every plan:** `pnpm test:unit`
- **Before any push:** `pnpm test:unit`, `pnpm audit:deps`, `pnpm check`, `pnpm lint`, hygiene and secret scan, and, when site code changed, the site gates on fresh builds of the final commit
- **Phase gate:** green `ci` and green chained live-smoke for each push; the drill evidence recorded in `docs/RUNBOOK.md`
- **Max feedback latency:** 30 seconds for the quick command

---

## Per-Task Verification Map

Requirement-level map (task IDs are assigned by the planner; every task cites a row):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| DOCS-01 | The privacy page links the issue tracker URL; the old sentence and "before public launch" are absent; no `mailto:` and no `PUBLIC_CONTACT_EMAIL` read | unit (text oracle, mutant) | `pnpm vitest run scripts/extension-docs.test.ts` or a new `scripts/privacy-contact.test.ts` | ❌ W0 | ⬜ pending |
| DOCS-01 | The page's "Last updated" date matches the E2E literal | e2e | `pnpm --filter web exec playwright test --project=root marketing.spec.ts` | edit | ⬜ pending |
| EXT-11 | The Releases link is in the privacy extension section and the footer; `github.com` is allowlisted; https, existing external-link attributes | e2e | `pnpm --filter web exec playwright test --project=root routing.spec.ts` | edit `routes.ts` | ⬜ pending |
| EXT-11 | The install guide gives the Releases URL; banned-word and non-affiliation tests pass | unit | `pnpm vitest run scripts/extension-docs.test.ts` | extend | ⬜ pending |
| EXT-11 | Every gated route keeps its JS budget headroom on the root and configured builds | oracle + e2e | `pnpm budget:assert` and the budget-transfer specs | exists | ⬜ pending |
| DOCS-02 | README verify chain and script table equal `package.json`; a planted stale entry turns the test red | unit (mutant) | `pnpm vitest run scripts/readme.test.ts` | ❌ W0 | ⬜ pending |
| DOCS-03 | Audit ignore list equals the recorded exceptions; `pnpm audit:deps` exits 0 | unit + tool | `pnpm vitest run scripts/supply-chain.test.ts`; `pnpm audit:deps` | exists | ⬜ pending |
| DOCS-03 | The lane manifest is imported with its extension everywhere; the unit run log has no `configLoader` warning | unit (text oracle) + log grep | new oracle; `pnpm test:unit` output grep | ❌ W0 | ⬜ pending |
| DOCS-03 | No guard comment cites Vitest 4.1.12 | unit (text oracle) | same oracle | ❌ W0 | ⬜ pending |
| SMOKE-09 | `Upload Pages artifact` has `retention-days: 7`; a mutant without it is red | unit (text, mutant) | `pnpm vitest run scripts/workflow-gate.test.ts scripts/runbook.test.ts` | extend | ⬜ pending |
| SMOKE-09 | The RUNBOOK rollback section states the working mechanism and keeps its pinned tokens; the drill record is present | unit | `pnpm vitest run scripts/runbook.test.ts` | extend | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/readme.test.ts` (DOCS-02), mutation-proved
- [ ] The privacy contact oracle (DOCS-01)
- [ ] The config-import-extension and no-4.1.12 oracle (DOCS-03)
- [ ] Retention assertions in `scripts/workflow-gate.test.ts` and `scripts/runbook.test.ts` (SMOKE-09)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Each push is green: `ci` and the chained live-smoke | all | A push to `main` needs owner approval | Push once per stage with approval; record the run ids; a red run is root-caused, not retried |
| The live privacy page shows the issue tracker link and the Releases link is one click from any page | DOCS-01, EXT-11 | Only the live origin proves the deployed copy | After push 1 is green, fetch the live privacy page and a second page and check both links |
| The rollback drill on the live site | SMOKE-09 | Live, owner-approved, changes what visitors are served for a few minutes | With approval for each step: re-run the previous run's `deploy` job, confirm live `_app/version.json` is the previous SHA and that run's live-smoke is green, then re-run the newest run's `deploy` job, confirm the current SHA and a green live-smoke; record SHAs, run ids and times in `docs/RUNBOOK.md` |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** plan check passed 2026-12-08 (one revision)
