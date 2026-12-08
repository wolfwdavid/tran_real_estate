---
phase: 20-ci-release-gates
plan: 04
subsystem: ci-release-gates
tags: [ci, actionlint, workflow-gate, mutation-proof]
requires: [20-01, 20-02, 20-03]
provides:
  - ci.yml hygiene job installs a pinned, checksum-verified actionlint and runs node scripts/actionlint.mjs (step "Lint workflows")
  - workflow-gate tests pinning version parity, checksum line, step order, no marketplace action, URL allowlist
affects: [20-05, 20-06]
key-files:
  modified:
    - .github/workflows/ci.yml
    - scripts/workflow-gate.test.ts
key-decisions:
  - "Install mirrors the gitleaks step (curl, sha256sum -c - before tar, RUNNER_TEMP on GITHUB_PATH); no third-party action, uses: count stays 8"
requirements-completed: []
completed: 2026-12-08
---

# Phase 20 Plan 04: actionlint in hygiene Summary

The hygiene job now installs actionlint 1.7.12 from the rhysd/actionlint release, verifies the SHA-256 before extraction, puts it on PATH, and runs `node scripts/actionlint.mjs` in the final step "Lint workflows" (CI is set on runners, so a version mismatch is fatal per the 20-01 helper). CI-02 is not marked complete (phase-level verification owns that). The first Linux run happens at the plan 20-06 push.

## Commits
- 16e4c3e ci(20-04): lint workflows in hygiene with a pinned, checksum-verified actionlint (ci.yml + workflow-gate.test.ts, one commit)

## Task 1: release asset check (A3 closed)
- Downloaded `actionlint_1.7.12_linux_amd64.tar.gz` (2353908 bytes) into a new scratchpad subdirectory; never executed.
- Computed SHA-256: `8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8`; pinned value is identical (EQUAL).
- `tar -tzf` members: LICENSE.txt, README.md, docs/README.md, docs/api.md, docs/checks.md, docs/config.md, docs/install.md, docs/reference.md, docs/usage.md, man/actionlint.1, actionlint. `actionlint` is a top-level member, so `tar -xzf ... actionlint` is correct.

## Verification
- `pnpm vitest run scripts/workflow-gate.test.ts scripts/live-smoke-gate.test.ts scripts/extension-release-gate.test.ts`: 3 files, 105 passed
- `node scripts/actionlint.mjs`: exit 0
- `pnpm lint`: exit 0 (the one pre-existing GenerationPanel.svelte warning); `pnpm check`: 0 errors in both apps
- Full `pnpm test:unit`: 377 files, 7602 tests, all passed (123 s)
- grep: `uses: ` 8, `ACTIONLINT_SHA256` 2

## Mutation proofs (D-15), each restored and `cmp`-identical to the scratchpad reference
1. ACTIONLINT_VERSION 1.7.11: 1 failed (parity test)
2. PINNED_VERSION 1.7.11 in actionlint.mjs: 1 failed (parity test)
3. sha256sum line deleted: 1 failed (install/order test)
4. Lint workflows moved before install: 1 failed (install/order test)
5. ACTIONLINT_SHA256 cut to 63 hex chars: 1 failed (digest shape test)
6. `uses: rhysd/actionlint@v1` added: 3 failed (pin-SHA, exactly 8 uses, no-action tests)

## Deviations from Plan
None. The URL allowlist test was widened to the two release-download prefixes as planned.

## Not verified
- The Linux install path and shellcheck over the new run block have not run on a real runner; first run is the plan 20-06 push.
