---
phase: 20-ci-release-gates
verified: 2026-12-08T17:00:00Z
status: human_needed
score: 4/4 must-haves verified (1 residual runner-only item)
overrides_applied: 0
re_verification: false
noted_risks:
  - "EXT-10: the ci-status step has never run on a real ext-v* tag push with the workflow token (actions: read). Logic proven by unit tests and one read-only real-API call; the token scope is unproven."
  - "CI-01: a failing smoke blocking deploy is proven by tests, mutants and job structure, not by a red smoke on a runner."
  - "ci-status requires a push-triggered ci run on main for the exact tag SHA; a commit whose ci was cancelled by cancel-in-progress, or a tag on a non-tip commit, fails closed (intended, documented in RUNBOOK)."
  - "Delivery took two ci runs: the first (48158499782) was red at pnpm audit:deps on a new minimatch advisory, unrelated to the phase; fixed by merging Dependabot PR #24."
---

# Phase 20: CI & Release Gates Verification Report

**Phase Goal:** A broken build, a malformed workflow, a hygiene violation, or an unverified tag can no longer reach deploy or release.
**Verified:** 2026-12-08 against HEAD 806b56f (gates delivered in b432ade..6ec6c29, runner proof on b79fc02)
**Status:** human_needed (all four criteria verified in code and on the runner; one runner-only behaviour needs a real tag push)
**Re-verification:** No, initial verification. SUMMARY claims were not relied on; files and runner data were read directly.

## Observable truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | ci.yml runs smoke against the local build before deploy; a failing smoke blocks deploy | VERIFIED (blocking path proven structurally, not by a red run) | `.github/workflows/ci.yml:154-162`: step `Smoke (local Pages emulator)` runs `node scripts/smoke.mjs --local --target ${{ matrix.target }}` in the `quality` matrix, with the same six-variable env as Build; no `if`, no `continue-on-error`. It sits after `E2E + axe` (143) and before `Upload Pages artifact` (185-189). `deploy` has `needs: [hygiene, quality]` (194), so a red smoke fails quality and the deploy job is skipped. `scripts/workflow-gate.test.ts:269-312` pins: exactly one smoke step, order after E2E and before the upload, not blocking-bypassable (`continue-on-error`, `\|\| true`, `if`), env equals Build env line for line, deploy needs. Runner: ci 48162908487 (success, sha b79fc02) shows `Smoke (local Pages emulator)` success on root, sub and configured legs and `deploy` success. |
| 2 | actionlint runs in CI over every workflow file and a workflow error fails the run | VERIFIED | `ci.yml:19-20` pins ACTIONLINT 1.7.12 plus SHA-256; `ci.yml:53-61` (hygiene job) installs it with `sha256sum -c` then runs `node scripts/actionlint.mjs`. The script lints every `.github/workflows/*.yml\|yaml`, exits 1 on an empty list or a missing binary, and passes `result.status` through (`scripts/actionlint.mjs:63-83`). `PINNED_VERSION = '1.7.12'` (line 15) equals the workflow value, pinned by `workflow-gate.test.ts:462-516` (version equality, checksum, ordering, no third-party action, only pinned release URLs). A version mismatch is fatal under CI via `scripts/lib/actionlint-version.mjs:11-14` (`env.CI` gives `fail`), covered by `scripts/actionlint.test.ts`. Local run `node scripts/actionlint.mjs` exit 0. Runner: ci 48162908487 hygiene job shows `Install actionlint (pinned, checksum-verified)` and `Lint workflows` both success. |
| 3 | `pnpm verify` runs the same commit-hygiene history check as CI, with the parity pinned by a test | VERIFIED | `package.json:31` `"hygiene:commits": "node scripts/commit-hygiene.mjs --history"`; `package.json:45` verify chain contains `pnpm hygiene:commits` once, before `pnpm secrets:canary`. CI runs the identical command at `ci.yml:34-35`. `scripts/verify-parity.test.ts` parses the hygiene job, fails on any non-install `run:` step with no verify counterpart (compared by script body, one explicit gitleaks pairing, block `run:` fails closed), and has seven mutants (extra step, removed hygiene:commits, changed body, removed secrets:scan, removed lint:workflows, block run). All pass. |
| 4 | extension-release.yml creates no release unless ci concluded success for the tagged commit; gate test in the same commit | VERIFIED in code and tests; runner behaviour with the workflow token not exercised (see human item 1) | `extension-release.yml:42-46`: step `Tag commit has a green ci run`, `if: github.event_name == 'push'`, `GH_TOKEN: ${{ github.token }}`, runs `ci-status`; it precedes the draft release step (77-81) and follows `ancestor` (39-41). The job holds `contents: write` + `actions: read` (25-27), no `continue-on-error` anywhere. `checkCiGreen` (`scripts/extension-release-checks.mjs:~86-125`) fails closed: validates repo and 40-hex SHA, one API call, non-200 is a problem, truncated list is a problem, and it accepts only an event `push`, branch `main`, exact `head_sha`, `completed/success` run; fetch errors are caught as problems. Same commit: `git log --stat` shows `7b8d1bb` changing both `.github/workflows/extension-release.yml` and `scripts/extension-release-gate.test.ts` (and `df3adae` adding the script change with its test `extension-release-checks.test.ts`). `extension-release-gate.test.ts:58-73` (`ciGateProblems`: exists, push-only, after ancestor, before release, no fail-open, `actions: read`) and `:128-136` (token only on the two steps) cover it. |

**Score:** 4/4

## Requirements coverage

| ID | Description | Status | Evidence |
|----|-------------|--------|----------|
| CI-01 | smoke before deploy, failure blocks deploy | SATISFIED | Truth 1; commit edfc588 changes ci.yml and workflow-gate.test.ts together. |
| CI-02 | actionlint over every workflow, fails the run | SATISFIED | Truth 2; commit 16e4c3e changes ci.yml and workflow-gate.test.ts together; b422051 makes mismatch fatal under CI. |
| CI-03 | verify runs commit-hygiene history check, parity test | SATISFIED | Truth 3; commit 3391a8e (package.json + verify-parity.test.ts). |
| EXT-10 | release refused unless ci green for tagged commit, gate test same commit | SATISFIED in code; token behaviour pending a real tag | Truth 4; commit 7b8d1bb. |

All four IDs are in REQUIREMENTS.md (lines 25-31, traceability rows 80-83, still marked Pending there; the checkbox/traceability update is a bookkeeping item for the orchestrator) and are claimed by the phase plans. No orphaned requirement. `docs/RUNBOOK.md` and `docs/DEPLOY-CHECKLIST.md` were updated in 76b0ae5 and 9cf4910 to describe the new gates.

## Behavioral spot-checks and runner evidence

| Check | Result |
|-------|--------|
| `pnpm vitest run` on workflow-gate, extension-release-gate, extension-release-checks, verify-parity, actionlint, live-smoke-gate | 6 files, 173 tests passed |
| `node scripts/actionlint.mjs` | exit 0 |
| `gh run view 48162908487` (ci on b79fc02) | conclusion success; hygiene success incl. `Install actionlint` + `Lint workflows`; quality root/sub/configured success, each with `Smoke (local Pages emulator)` success; root `Run pnpm audit:deps` success; `deploy` success |
| `gh run view 48168194839` | live-smoke, event workflow_run, head b79fc02, conclusion success |
| Probes | none declared by the phase |

## Anti-patterns

None found in the phase's workflow, script or test files: no TBD/FIXME/XXX, no `continue-on-error`, no skippable gate steps. Two commented `shortcut:` limits (single API attempt, no polling) are by design (D-11).

## Human verification required

### 1. ci-status step on a real tag push

**Test:** At the next owner-approved extension release, with `EXTENSION_RELEASES_ENABLED=true`, push an `ext-v*` tag on the commit that `ci` last ran green on (the tip of a push to main) and watch the `Tag commit has a green ci run` step; optionally also confirm a tag on a commit with no green ci run fails that step before `Create draft release`.
**Expected:** Step passes with `ci is green for <sha>` for the green tip, and fails with the re-run hint otherwise; no 403 from the Actions API.
**Why human:** Needs a real tag push (owner action, publishes nothing but creates a draft) and proves that `actions: read` on the workflow token is sufficient, which only the runner can show. The logic was exercised against the real GitHub API read-only (green push run passes, unpushed commit refused) and by unit tests, but not with the workflow token.

## Gaps Summary

No gaps. Each criterion is implemented, wired and pinned by tests with the workflow change and its gate test in the same commit. Open items, classified honestly: (a) the EXT-10 token scope is unproven on a runner (human item above, warning, low risk since the endpoint is read-only and fails closed); (b) the smoke-blocks-deploy path rests on job structure plus mutants rather than an observed red smoke (accepted, a deliberate red push to main would be needed); (c) the first post-push ci run was red at `pnpm audit:deps` due to an unrelated minimatch advisory, resolved by merging Dependabot PR #24, and the lesson is recorded in `tasks/lessons.md`.

---

_Verified: 2026-12-08_
_Verifier: Claude (gsd-verifier)_
