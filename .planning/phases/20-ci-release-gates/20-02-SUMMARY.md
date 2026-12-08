---
phase: 20-ci-release-gates
plan: 02
subsystem: ci-release-gates
tags: [ci, smoke, workflow-gate, mutation-proof]
requires: [20-01]
provides:
  - Smoke (local Pages emulator) step in the quality job, blocking, before Pages artifact upload
  - workflow-gate tests that fail when the smoke step is removed, moved, or made non-blocking
affects: [20-03, 20-04]
key-files:
  modified:
    - .github/workflows/ci.yml
    - scripts/workflow-gate.test.ts
key-decisions:
  - "Smoke env is a verbatim copy of the Build env and a test compares the two line for line"
requirements-completed: []
completed: 2026-12-08
---

# Phase 20 Plan 02: Smoke before deploy Summary

`quality` now runs `node scripts/smoke.mjs --local --target ${{ matrix.target }}` on every matrix leg, after E2E + axe and before the Pages artifact upload, with the same six-variable env as Build. A red smoke fails `quality`, and `deploy` needs `quality`.

## Commit
- edfc588 ci(20-02): smoke the local build before the Pages artifact upload (ci.yml + workflow-gate.test.ts)

## Verification
- `pnpm vitest run scripts/workflow-gate.test.ts scripts/live-smoke-gate.test.ts scripts/test-lanes.test.ts scripts/test-lane-rules.test.ts scripts/flaky-gate.test.ts scripts/smoke.test.ts`: 6 files, 402 passed
- `node scripts/actionlint.mjs`: exit 0
- `pnpm check`: 0 errors. `pnpm lint`: prettier clean; eslint reports 161 problems only in pre-existing untracked-ignored `.tools/p19/*` and tracked unmodified `apps/web/src/lib/ai/ui/GenerationPanel.svelte` (not touched by this plan, left alone)
- `grep -c "uses: "` ci.yml = 8; smoke command appears once; the smoke step slice has no if:, continue-on-error, `|| true`, fail-on-flaky
- Full `pnpm test:unit`: 377 files, 7598 tests, all passed (154 s)
- Counts updated: env blocks 6, owner blocks 5, gated BASE_PATH 5, vars.BASE_PATH 6

## Mutation proofs (D-15), each restored and `cmp`-identical
1. smoke step deleted: 5 failed
2. step moved after Upload Pages artifact: 1 failed (smoke order test)
3. `continue-on-error: true` added: 1 failed
4. ` || true` appended to run line: 1 failed
5. `if: github.event_name == 'push'` added: 1 failed
6. one env line dropped from smoke only: 2 failed

## Deviations from Plan
- Mutant 2 first run was an invalid mutant (inserted before the upload step, so still ordered correctly) and passed; the mutation script was corrected to insert after the upload and the rerun was red. No test change was needed.
- Test regex for env lines initially omitted digits (PUBLIC_WEB3FORMS_KEY); fixed before the first commit.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
