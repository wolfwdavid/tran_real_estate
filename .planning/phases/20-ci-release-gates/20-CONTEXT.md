# Phase 20: CI & Release Gates - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

A broken build, a malformed workflow, a hygiene violation, or an unverified tag can no longer reach
deploy or release. Four requirements, all changes to existing workflow files, `package.json` scripts and
their gate tests: CI-01 (smoke before deploy), CI-02 (actionlint in CI), CI-03 (verify/CI hygiene
parity), EXT-10 (extension release gated on a green `ci`). No app code, no UI, no new product behaviour.

</domain>

<decisions>
## Implementation Decisions

### CI-01: smoke before deploy
- D-01: The smoke suite runs as a step in the existing `quality` matrix job, once per leg, with
  `node scripts/smoke.mjs --local --target ${{ matrix.target }}`, after `E2E + axe` and before
  `Upload Pages artifact`. No new job: `deploy` already `needs: [hygiene, quality]`, so a red smoke
  step blocks both the artifact upload and the deploy.
- D-02: The step gets the same six-variable env block as Build / CSP / SEO / E2E (the stamp and site
  URL must match the build it reads).
- D-03: Zero retries and no 429 tolerated, as in Phase 18. Exit 2 (stale build or precondition) is a
  failure in CI, not a skip.
- D-04: A gate test fails if the smoke step is removed, moved after the artifact upload, or made
  non-blocking (`continue-on-error`, `|| true`, an `if:` that skips it on push to main).

### CI-02: actionlint in CI
- D-05: actionlint runs in the `hygiene` job through the existing `node scripts/actionlint.mjs`
  (lints every workflow file, fails closed on an empty list).
- D-06: The binary is installed the way gitleaks is: pinned version (1.7.12, the version
  `scripts/actionlint.mjs` pins) plus a SHA-256 checked download from the official release, put on PATH.
  No third-party action. A test pins that the workflow version equals the script's `PINNED_VERSION`.
- D-07: A version mismatch is a failure in CI (today the script only warns).

### CI-03: verify/CI hygiene parity
- D-08: `pnpm verify` gains the commit-hygiene history check (`node scripts/commit-hygiene.mjs --history`)
  through a named package script, placed with the other hygiene steps.
- D-09: A parity test reads `ci.yml` and `package.json` and fails when a `run:` step of the `hygiene`
  job has no counterpart in the `verify` chain (install steps excepted by an explicit allowlist), so the
  next hygiene step added to CI cannot be forgotten locally.

### EXT-10: release gated on green ci
- D-10: Before `Create draft release`, on tag push only, a new `extension-release-checks.mjs` subcommand
  asks the GitHub API for `ci` workflow runs on the tagged commit SHA and passes only when a run on
  `main` concluded `success`.
- D-11: Fail closed, no polling: a missing, in-progress, failed or cancelled `ci` run, or a failed API
  call, stops the workflow with a message telling the owner to re-run it once `ci` is green.
- D-12: The job gets `actions: read` in addition to `contents: write`; the token reaches only that step
  and the release step.
- D-13: `extension-release-gate.test.ts` is updated in the same commit as the workflow change
  (requirement text), covering: step exists, runs before the release step, is not skippable on push.
- D-14: A manual `workflow_dispatch` run still never creates a release, so the gate is not required there.

### Process
- D-15: Every new gate is mutation-proved (remove or weaken it, watch the test go red) as in earlier phases.
- D-16: Run the full `pnpm test:unit` before any push that touches a workflow file (lessons.md rule:
  `ci.yml` facts are asserted in more than one test file).
- D-17: One push at the end of the phase, with owner approval; the push is judged by a green `ci` and a
  green chained live-smoke.

### Claude's Discretion
Step names, script names, test file layout, and the exact GitHub API call (REST through `gh api` or
`fetch`) are open, as long as the decisions above hold and house patterns are followed.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/smoke.mjs`: `--local`, repeatable `--target <root|sub|configured>`, exit codes 0/1/2/3/4.
- `scripts/actionlint.mjs`: fail-closed runner, `ACTIONLINT_BIN` override, `PINNED_VERSION = '1.7.12'`.
- `scripts/commit-hygiene.mjs --history`: already the first step of the CI `hygiene` job.
- `scripts/extension-release-checks.mjs`: subcommands `ancestor`, `version`, `probe`, `notes`, `summary`;
  add the ci-status check here.
- Gate tests: `scripts/workflow-gate.test.ts`, `live-smoke-gate.test.ts`, `extension-release-gate.test.ts`,
  `flaky-gate.test.ts`.

### Established Patterns
- Third-party binaries in CI: pinned version + SHA-256 in workflow `env`, curl, `sha256sum -c`, `$GITHUB_PATH`.
- Actions are SHA-pinned with a version comment; a test counts the pinned `uses:` lines.
- `pnpm verify` is one `&&` chain in root `package.json`; CI repeats the steps explicitly.
- Builds are stamped with the commit SHA; smoke exits 2 on a stale build.

### Integration Points
- `.github/workflows/ci.yml` (`hygiene` and `quality` jobs), `.github/workflows/extension-release.yml`.
- Root `package.json` `verify` script.
- `docs/RUNBOOK.md` and `README.md` mention the verify chain; README correction is Phase 21 (DOCS-02).

</code_context>

<specifics>
## Specific Ideas

No specific requirements beyond the roadmap success criteria and audit items W3, W4, I1, I2.

</specifics>

<deferred>
## Deferred Ideas

- README verify-chain text and script table: Phase 21 (DOCS-02).
- Open Dependabot PRs (#11, #13, #21, #23, #24): outside this milestone's requirements.

</deferred>
