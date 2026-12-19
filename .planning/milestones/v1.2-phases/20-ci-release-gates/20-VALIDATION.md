---
phase: 20
slug: ci-release-gates
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-08
---

# Phase 20 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `20-RESEARCH.md`, section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5 (project `scripts`; confirm the project name in the Vitest config before writing plan commands) |
| **Config file** | `scripts/vitest.config.ts` (parallel), `scripts/vitest.serial.config.ts` |
| **Quick run command** | `pnpm vitest run scripts/workflow-gate.test.ts scripts/extension-release-gate.test.ts scripts/extension-release-checks.test.ts scripts/live-smoke-gate.test.ts` |
| **Full suite command** | `pnpm test:unit`, then `node scripts/actionlint.mjs` |
| **Estimated runtime** | seconds for the quick command; several minutes for `pnpm test:unit` |

---

## Sampling Rate

- **After every task commit:** the quick run command plus `node scripts/actionlint.mjs`
- **After every plan wave:** `pnpm test:unit` and `pnpm lint`
- **Before `/gsd:verify-work`:** `pnpm test:unit` green, `node scripts/actionlint.mjs` exit 0, every mutation proof run once and reverted, then the single owner-approved push judged by a green `ci` and a green chained `live-smoke` (D-16, D-17)
- **Max feedback latency:** 30 seconds for the quick command

---

## Per-Task Verification Map

Requirement-level map (task IDs are assigned by the planner; every task must cite one of these rows):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| CI-01 | The smoke step exists once in `quality`, after `E2E + axe`, before `Upload Pages artifact`, blocking, with the same env block as Build | unit (text) | `pnpm vitest run scripts/workflow-gate.test.ts` | extend | ⬜ pending |
| CI-01 | Mutants: step deleted, moved after the upload, `continue-on-error`, `\|\| true`, a skipping `if:` each turn the test red | unit (mutant) | same | ❌ W0 | ⬜ pending |
| CI-01 | Smoke exit-code behaviour is unchanged | unit | `pnpm vitest run scripts/smoke.test.ts` | exists | ⬜ pending |
| CI-01 | The smoke step passes on a Linux runner on all three legs | CI run | `gh run view <id>` after the push | n/a | ⬜ pending |
| CI-02 | Workflow actionlint version equals `PINNED_VERSION`, SHA-256 pinned and checked, install before lint, in `hygiene` | unit (text) | `pnpm vitest run scripts/workflow-gate.test.ts` | extend | ⬜ pending |
| CI-02 | A version mismatch exits 1 when `CI` is set and warns otherwise | unit (stub binary) | `pnpm vitest run scripts/actionlint.test.ts` | ❌ W0 | ⬜ pending |
| CI-02 | All workflow files lint clean | script | `node scripts/actionlint.mjs` | exists | ⬜ pending |
| CI-03 | `verify` contains the commit-hygiene history script and the script body is exact | unit | `pnpm vitest run scripts/workflow-gate.test.ts` (or the parity test file) | extend | ⬜ pending |
| CI-03 | Every non-install `run:` step of `hygiene` has a counterpart in `verify`; a planted extra step and a removed script each turn the test red | unit (mutant) | parity test | ❌ W0 | ⬜ pending |
| EXT-10 | ci-status check matrix: success, in progress, cancelled, failure, wrong event, wrong SHA, non-200, thrown error | unit | `pnpm vitest run scripts/extension-release-checks.test.ts` | extend | ⬜ pending |
| EXT-10 | The ci-status step exists, is push-only, runs before the draft release, is not skippable, and the job has `actions: read` | unit (text + mutants) | `pnpm vitest run scripts/extension-release-gate.test.ts` | extend | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `scripts/actionlint.test.ts` — stub-binary version-mismatch test
- [ ] The verify/CI parity test (new file or a `describe` in `scripts/workflow-gate.test.ts`)
- [ ] ci-status cases in `scripts/extension-release-checks.test.ts`
- [ ] Planted mutants for the new gates in `scripts/workflow-gate.test.ts` and `scripts/extension-release-gate.test.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The push is green: `ci` (all three legs with the smoke step, `hygiene` with actionlint) and the chained `live-smoke` | CI-01, CI-02 | Needs a push to `main`, which needs owner approval; it is also the first Linux run of the smoke suite and the first actionlint run with shellcheck present | After `pnpm test:unit` is green, push once with owner approval; record the `ci` and `live-smoke` run ids; a red run is root-caused, not retried |
| A real tag push is refused without a green `ci` | EXT-10 | Creating a release tag is an owner action; the workflow is covered by text and unit tests | Optional: owner pushes a throwaway `ext-v*` tag on a commit with no `ci` run and confirms no draft release appears, then deletes the tag |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** plan check passed 2026-12-08 (one revision: phase made fully serial)
