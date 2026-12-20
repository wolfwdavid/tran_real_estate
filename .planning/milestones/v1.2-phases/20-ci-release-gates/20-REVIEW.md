---
phase: 20-ci-release-gates
reviewed: 2026-12-08T00:00:00Z
depth: standard
files_reviewed: 14
files_reviewed_list:
  - .github/workflows/ci.yml
  - .github/workflows/extension-release.yml
  - package.json
  - eslint.config.js
  - scripts/actionlint.mjs
  - scripts/lib/actionlint-version.mjs
  - scripts/actionlint.test.ts
  - scripts/extension-release-checks.mjs
  - scripts/extension-release-checks.test.ts
  - scripts/workflow-gate.test.ts
  - scripts/extension-release-gate.test.ts
  - scripts/verify-parity.test.ts
  - docs/RUNBOOK.md
  - docs/DEPLOY-CHECKLIST.md
findings:
  critical: 0
  warning: 0
  warnings_fixed: 3
  info: 4
  total: 4
status: warnings_fixed
fixed:
  WR-01: feb2aa8
  WR-02: a35fdfe
  WR-03: 4f5f1c5
---

# Phase 20: Code Review Report

**Reviewed:** 2026-12-08
**Depth:** standard
**Files Reviewed:** 14
**Status:** findings

## Summary

Diff `b432ade..HEAD` (excluding `.planning` and the lockfile) was read in full. The pinned actionlint
SHA256 was verified by downloading the release tarball (it matches `8aca8db9...a3d8`).

`checkCiGreen` holds up. Filtering is done client-side (event, head_branch, head_sha, completed and
success), so fork PR runs, `workflow_dispatch` runs and runs for another SHA cannot satisfy it. A
re-run reports its latest attempt's conclusion, cancelled and superseded runs do not count, and a
tag on a non-tip commit finds no run and refuses. The list is refused when `total_count` exceeds the
page, and `AbortSignal.timeout(15s)` covers headers and body. Every `fail()` message carries
only the status code or the `e.message`, never the token. `GH_TOKEN` reaches only the `ci-status`
step and the draft step, and no untrusted `github.*` context is interpolated into a `run:` line
(`ref_name` goes through `env:` and `$GITHUB_REF_NAME`, quoted). The `ci.yml` actionlint install
verifies the checksum before extraction, and the smoke step's env is identical to the Build step's.
No Critical issues.

The weaknesses are in the tests that are meant to keep these gates from regressing, plus two small
validation gaps.

## Warnings

### WR-01: verify-parity extractor silently skips `- run:` hygiene steps

**Status: FIXED in feb2aa8** (extractor matches both forms; planted `- run:` mutant added and hand-verified red).

**File:** `scripts/verify-parity.test.ts:33-36`
**Issue:** `hygieneCommands` looks for `^ {8}run:` on every line of a step, including the first
line. A step written in the compact form `      - run: node scripts/new-gate.mjs` has its `run:`
on the `- ` line (6-space indent plus `- `), so the regex never matches, `run` is undefined, and the
step is dropped via `continue` with no problem recorded. The fail-closed "block run" guard also
cannot see it. The "extra hygiene step is reported" mutant only exercises the `- name:` form, so
the suite stays green. `ci.yml` already uses the compact form in the `quality` job
(`- run: pnpm check`), so the next author may well use it.
**Failing scenario:** Add `      - run: node scripts/new-gate.mjs` to the `hygiene` job and leave
`pnpm verify` untouched. `verify-parity.test.ts` passes, and the stated CI-03 guarantee (a hygiene
step cannot be forgotten locally) is broken.
**Fix:** Also match the first line, e.g. `/^ {6}- run: ?(.*)$|^ {8}run: ?(.*)$/`, and take the
captured group. Alternatively fail closed on any step that has neither `uses:` nor a parseable
`run:`. Add a mutant with the `- run:` form.

### WR-02: ci-status gate test does not detect `|| true` or an in-script fail-open

**Status: FIXED in a35fdfe** (run line must equal the exact command; `|| true` mutant added and hand-verified red).

**File:** `scripts/extension-release-gate.test.ts:70`
**Issue:** The "never allowed to fail open" check is only `src.includes('continue-on-error')`.
Changing the step to `run: node scripts/extension-release-checks.mjs ci-status || true` keeps the
`CI_STATUS` substring, keeps push-only and the ordering, and passes `ciGateProblems`. The
smoke-gate tests in `workflow-gate.test.ts` do check `|| true`, so the two gates are inconsistent.
The test also asserts step order via `indexOf`, which does not catch a step-level `if:` that was
widened (only the exact `PUSH_ONLY` line plus `env:` is matched, which is fine) but does not guard
the run line itself.
**Failing scenario:** Someone adds `|| true` to quiet a flaky API lookup. The gate becomes
advisory, the tests stay green, and a tag on a red commit publishes a draft.
**Fix:** In `ciGateProblems`, assert the step's `run:` line equals exactly
`run: node scripts/extension-release-checks.mjs ci-status` (no trailing text), and add a mutant
for `|| true`.

### WR-03: `versionVerdict` treats any non-empty `CI` as CI, including `CI=false` and `CI=0`

**Status: FIXED in 4f5f1c5** (unset/empty/false/0, case-insensitive and trimmed, are not CI; test cases added).

**File:** `scripts/lib/actionlint-version.mjs:13`
**Issue:** `env.CI ? 'fail' : 'warn'` is truthiness on a string. `CI=false` and `CI=0` (both used by
developers and some IDEs and tools to say "not CI") make a local version mismatch fatal. The
tests cover `''`, unset, `'true'` and `'1'` but not `'false'` or `'0'`, so this is an unspecified
edge, not a decision.
**Failing scenario:** A developer with `CI=false` exported and actionlint 1.7.11 in `.tools/` runs
`pnpm verify`. It exits 1 with the "pinned version" message instead of the intended warning. The
behaviour is arguably safe for CI, but the contract (D-07: fatal under CI, warn locally) is violated
locally.
**Fix:** `const ci = /^(1|true)$/i.test(env.CI ?? '')`, and add `'false'`, `'0'` cases to the test
table. GitHub Actions sets exactly `CI=true`.

## Info

### IN-01: `repo` validation accepts dot-only segments

**File:** `scripts/extension-release-checks.mjs:95`
**Issue:** `[A-Za-z0-9._-]+` matches `..`, so `repo = '../..'` passes and is interpolated into the
URL; `fetch` normalises it to `https://api.github.com/actions/workflows/ci.yml/runs`, which 404s.
`GITHUB_REPOSITORY` is runner-supplied and trusted, so this is not exploitable, and the test's
`a/b/../c` case only fails on segment count.
**Fix:** `/^(?!\.{1,2}\/)(?!.*\/\.{1,2}$)[\w.-]+\/[\w.-]+$/` or reject segments that are only dots.

### IN-02: "token never appears in a problem string" test is vacuous

**Status: OPEN** (not a two-line test change; needs a redaction step in the catch).

**File:** `scripts/extension-release-checks.test.ts:-` (the `the token never appears` test)
**Issue:** None of the stubbed paths can echo the token (the stub ignores headers, and the thrown
error text is fixed), so the assertion passes regardless of the implementation. It would not catch a
future `${e}` that includes a request object or a `Bearer` echo from a real error.
**Fix:** Make one stub throw an error whose message includes `init.headers.authorization`, and assert
the problem string does not contain the token (which requires a redaction step in the catch), or drop
the claim.

### IN-03: A tag push runs the workflow file from the tagged commit

**File:** `.github/workflows/extension-release.yml:8-10`
**Issue (speculative, design limit):** On a tag push GitHub uses the workflow definition at the
tagged commit, so anyone who can push an `ext-v*` tag can tag a branch commit with the ancestor and
ci-status steps removed and still get `contents: write`. The gate protects against mistakes, not
against a writer. `EXTENSION_RELEASES_ENABLED` and the draft-only flow limit the damage.
**Fix:** If this matters, add a tag ruleset restricting who can create `ext-v*` tags (and optionally
require a protected `environment` on the job); document it in RUNBOOK.

### IN-04: Local and CI actionlint may disagree on shellcheck

**File:** `.github/workflows/ci.yml:53-61`, `scripts/actionlint.mjs`
**Issue (speculative):** actionlint runs shellcheck on `run:` blocks when it finds it on PATH.
ubuntu-24.04 runners ship shellcheck, while the Windows `.tools/` flow in the install hint does not
provide it. A shell finding can therefore fail CI hygiene without ever failing local `pnpm verify`,
which is the drift the parity work is meant to prevent. No concrete failing line was found in the
current workflows.
**Fix:** Pass `-shellcheck=` consistently (empty to disable, or document installing it locally).

---

_Reviewed: 2026-12-08_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Disposition (Phase 27)

Recorded 2026-12-19 under DEBT-13. Records only: no workflow or script changed. WR-01 to WR-03 were already fixed (frontmatter, `feb2aa8`, `a35fdfe`, `4f5f1c5`).

| Item | Disposition | Reason |
| ---- | ----------- | ------ |
| IN-01 repo regex accepts `..` | Closed, no code change | `repo` comes from `GITHUB_REPOSITORY`, a runner-supplied value, so it is not exploitable. As the reviewer found, `fetch` normalises the path and the request 404s, which the gate reports as a failure; the gate fails closed. Not worth a regex change. |
| IN-02 token-redaction test is vacuous | Carried (deferred to future work, no named phase) | A real test needs a redaction step in the catch, which is a code change, and `fail()` messages today carry only the status code or `e.message`, never a header. The claim remains untested rather than false. |
| IN-03 a tag push runs the workflow file from the tagged commit | Closed as accepted design limit | The gate protects against mistakes, not a writer with push access. The damage is bounded by `EXTENSION_RELEASES_ENABLED` and the draft-only flow. A tag ruleset is a repository setting for the owner, not a repo change. |
| IN-04 local and CI actionlint may disagree on shellcheck | Carried, not worth fixing now | No concrete failing line exists in the current workflows (reviewer's finding; `scripts/actionlint.mjs` and `ci.yml` still do not pass `-shellcheck`). Revisit if a CI-only shell finding appears. |
