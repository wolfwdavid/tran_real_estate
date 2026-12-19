---
phase: 20-ci-release-gates
plan: 03
subsystem: ci-release-gates
tags: [ci, extension-release, workflow-gate, mutation-proof]
requires: [20-01, 20-02]
provides:
  - extension-release.yml step "Tag commit has a green ci run" (push-only, fail closed) before any build step
  - actions: read on the release job; GH_TOKEN on exactly the ci-status and draft-release steps
  - gate test that pins existence, order, exact if and permissions, with planted mutants
  - owner docs for the tip-commit rule
affects: [20-04, 20-05, 20-06]
key-files:
  modified:
    - .github/workflows/extension-release.yml
    - scripts/extension-release-gate.test.ts
    - docs/RUNBOOK.md
    - docs/DEPLOY-CHECKLIST.md
key-decisions:
  - "ci-status gate predicate (ciGateProblems) lives in the gate test and is exercised against planted mutants in the same file"
requirements-completed: []
completed: 2026-12-08
---

# Phase 20 Plan 03: Extension release gated on ci Summary

An `ext-v*` tag push now runs `node scripts/extension-release-checks.mjs ci-status` right after the ancestor check and before vitest, zip, oracle and the draft release. The step is push-only (exact `if: github.event_name == 'push'`), has no `continue-on-error` and no polling. Manual `workflow_dispatch` runs stay ungated and still never release. EXT-10 is not marked complete (phase-level verification owns that).

## Commits
- 7b8d1bb ci(20-03): gate the extension release on a green ci run for the tagged commit (extension-release.yml + extension-release-gate.test.ts, one commit)
- 76b0ae5 docs(20-03): tag the commit ci ran on before releasing the extension (RUNBOOK.md, DEPLOY-CHECKLIST.md)

## Verification
- `pnpm vitest run scripts/extension-release-gate.test.ts scripts/extension-release-checks.test.ts scripts/live-smoke-gate.test.ts`: 3 files, 110 passed
- `pnpm vitest run scripts/runbook.test.ts scripts/deploy-checklist.test.ts scripts/extension-docs.test.ts`: 3 files, 76 passed
- `node scripts/actionlint.mjs`: exit 0
- `pnpm lint`: exit 0 (the one pre-existing GenerationPanel.svelte warning); `pnpm check`: 0 errors in both apps
- Full `pnpm test:unit`: 377 files, 7599 tests, all passed (123 s)
- grep counts: `actions: read` 1, `actions: write` 0, `GH_TOKEN: ${{ github.token }}` 2, `uses: ` 3 (unchanged); "tip commit" present in both docs; README.md untouched

## Mutation proofs (D-15), each restored and `cmp`-identical to the scratchpad reference
1. ci-status step deleted: 6 failed
2. `if:` weakened to `'push' || true`: 1 failed (ciGateProblems)
3. `if:` line removed: 2 failed
4. step moved after Create draft release: 3 failed
5. `actions: read` deleted: 2 failed
6. `continue-on-error: true` added to the step: 1 failed
7. GH_TOKEN added to the Zip step: 2 failed

## Deviations from Plan
- The pre-existing planted-mutant case for the draft step replaced the first `if: push` + `env:` occurrence, which is now the ci-status step; it was retargeted to the draft step block so it still tests the draft step. Test-only fix, same commit.

## Not verified
- The live behaviour of the ci-status step on a real tag push (no remote run was started; push/tag are out of scope). The optional owner check in the docs covers it.

## Known Stubs
None.
