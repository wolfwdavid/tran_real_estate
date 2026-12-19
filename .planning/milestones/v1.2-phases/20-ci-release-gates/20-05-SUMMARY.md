---
phase: 20-ci-release-gates
plan: 05
subsystem: ci-release-gates
tags: [ci, verify, parity, commit-hygiene, mutation-proof]
requires: [20-03, 20-04]
provides:
  - package.json script hygiene:commits (node scripts/commit-hygiene.mjs --history), in verify once, directly before pnpm secrets:canary
  - scripts/verify-parity.test.ts: CI hygiene job vs verify chain parity (9 tests)
affects: [20-06]
key-files:
  created:
    - scripts/verify-parity.test.ts
  modified:
    - package.json
    - docs/RUNBOOK.md
    - docs/DEPLOY-CHECKLIST.md
key-decisions:
  - "Parity compares CI run commands to script bodies named by pnpm tokens in verify; install steps (name starts with Install) are the only exemption; a non-install block run fails closed"
  - "Single documented pairing: CI gitleaks git command <-> secrets:scan"
requirements-completed: []
completed: 2026-12-08
---

# Phase 20 Plan 05: verify/CI hygiene parity Summary

`pnpm verify` now runs `pnpm hygiene:commits`, and a new test fails when a non-install step of the CI hygiene job has no counterpart in the verify chain. CI-03 is not marked complete (phase verification owns that).

## Commits
- 3391a8e ci(20-05): run the commit-hygiene history check in verify and pin CI parity (package.json + verify-parity.test.ts)
- 9cf4910 docs(20-05): list smoke, commit hygiene and workflow lint among the gates (RUNBOOK, DEPLOY-CHECKLIST)

## verify chain order (new part)
`... pnpm audit:deps && pnpm guard && pnpm fixtures:check && pnpm hygiene:commits && pnpm secrets:canary && pnpm secrets:scan && pnpm lint:workflows && pnpm ext:build ...`

## Verification
- `pnpm vitest run scripts/verify-parity.test.ts scripts/workflow-gate.test.ts scripts/test-lanes.test.ts scripts/test-lane-rules.test.ts scripts/supply-chain.test.ts`: 5 files, 291 passed
- `pnpm vitest run scripts/runbook.test.ts scripts/deploy-checklist.test.ts scripts/extension-docs.test.ts`: 3 files, 76 passed
- Full `pnpm test:unit`: 378 files, 7611 tests, all passed (129 s)
- `pnpm lint` exit 0 (the one pre-existing GenerationPanel.svelte warning); `pnpm check` 0 errors both apps; `node scripts/actionlint.mjs` exit 0
- `pnpm hygiene:commits`: 1612 commits scanned, 0 with assistant attribution
- prettier --check clean on all touched files; README.md untouched

## Mutation proofs (D-15), each restored from scratchpad and `cmp`-identical
1. `pnpm hygiene:commits && ` removed from verify: red (5 tests)
2. `Dummy gate` step (`run: node scripts/x.mjs`) added to hygiene job: red (5 tests)
3. hygiene:commits body changed (no `--history`): red (5 tests)
4. `pnpm lint:workflows` removed from verify: red (5 tests)
5. banned-terms step rewritten as `run: |` block: red (2 tests: fail-closed and extractor floor)

## Deviations from Plan
None.

## Not verified
- No `pnpm verify` run (out of scope by instruction); the new chain entry was exercised only through the parity test and a direct `pnpm hygiene:commits`.
