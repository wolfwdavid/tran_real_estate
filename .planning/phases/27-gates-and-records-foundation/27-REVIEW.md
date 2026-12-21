---
phase: 27
depth: standard
reviewed: 2026-12-20
files_reviewed: 33
findings:
  critical: 0
  warning: 5
  info: 4
  total: 9
status: fixed
---

# Phase 27: Code Review Report

**Depth:** standard (per-file, with cross-reads of callers and the CI wiring). Diff base `a4fb5ee1`, head `origin/main`.
**Not done:** I did not run the test suites or any build. Regex behaviour in WR-02 and IN-02 was confirmed with small Node runs. Everything else is from reading the code.

## Summary

The budget oracle is mostly fail-closed. A missing file, an out-of-root ref, an unrecognised Kit layout, a missing `node_ids`, a missing `entry/app` and a missing payload chunk all throw or produce an error. Each of those has a planted test. D-06 is implemented as written, and `docs/RUNBOOK.md` states it correctly. The README Routes table is pinned by a real planted-defect test. `load-once.ts` is sound for SSR and for the retry case. The FmrView move and the `'label'` to `'text'` rename are clean: no stale callers remain, and the heading ID is unchanged.

The weak points are in two places.
- One fail-open path remains in the budget gate. A build with no recognisable tracker chunk passes.
- The DEBT-16 evidence-pointer rule can be satisfied by non-evidence, and in CI (shallow clone) it checks nothing beyond a token's shape.

There are no critical findings.

## Warnings

### WR-01: Tracker lookup is fail-open and picks the first match (budget gate)

**File:** `scripts/assert-budget.mjs:151-160` (consumers at 212-214 and 236); `scripts/assert-budget.test.ts:341-345`; `apps/web/tests/e2e/helpers/js-transfer.ts:64-67`

**Issue:** `findTrackerGz` returns `null` when no chunk under `_app/immutable/chunks` contains the literal `/api/send`. `checkBudget` then skips the 1,024 B tracker cap, and rule (b) uses `trackerGz ?? 0`. Nothing says the `build-configured` build must have a tracker. CI runs `assert-budget.mjs apps/web/build-configured --require-tools` with no such expectation.

The test "a build with no tracker chunk reports null and passes" enshrines this. The gate therefore passes silently if the tracker is renamed, if the endpoint string is built so it no longer appears literally in one chunk, or if the beacon is inlined into an entry or node file (only `chunks/` is scanned). The same applies when more than one chunk contains the string, because only the first in `readdirSync` order is measured. The browser helper `findTracker` copies the same first-match logic, so the two stay in step and neither catches the problem. In the helper, a missing tracker also means no beacon-tagged user agent and no tracker assertion.

Practical effect today is small, because rule (b) cannot trip alone while rule (a) and the cap hold (see IN-03). The 1,024 B cap does silently stop being enforced, though. The D-06 premise, "the tracker is measured and capped", is unchecked on the build that ships.

**Fix:** Make the configured build assert that exactly one tracker exists. For example, have `findTrackerGz` return all matches and error if there is more than one. Add a CLI option such as `--expect-tracker`, passed for `build-configured` in `ci.yml` and in the `budget:assert` script, that errors when none is found. Keep the root build as `null`. Add planted tests for "expected but absent" and "two chunks match".

### WR-02: The commit-SHA branch of `hasPointer` accepts non-evidence, and in CI it only checks shape

**File:** `scripts/human-uat-ledger.test.ts:123-126`; test at 432-434

**Issue:** `\b[0-9a-f]{7,40}\b` matches any 7 to 40 character hex-alphabet token. I ran it and confirmed it matches all of these:
- `deadbeef`
- the compact date `20261030`
- the decimal number `44534979713 users`
- the word `defaced`

On the shallow CI checkout, `git.isShallow()` is true, so each one is accepted with no lookup. A passed row whose evidence is `tested by 1234567 users` therefore satisfies DEBT-16 in CI. On a full clone, existence is checked, but only for the first matching token that exists, so any real commit hash anywhere in the prose suffices. Nothing ties the commit to the row.

The SHA256 exclusion is also fragile. The lookbehind is case-sensitive and requires the literal `SHA256` immediately before the token. I confirmed these are all accepted as commit pointers:
- `sha256 ec756e6d…ee27`
- `SHA-256 ec756e6d…ee27`
- a second hash in the same cell: `SHA256 aaaaaaaa, bbbbbbbb` yields `bbbbbbbb`

The ledger's L90 row relies on the ellipsis rule. Its test uses only the exact `SHA256 ` spelling.

**Fix:** Require the commit shape to look like a commit reference.
- Require a keyword prefix such as `commit ` or `sha `, or a `/commit/<sha>` URL, and require at least one letter and one digit in the token (`(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)`).
- Make the exclusion case-insensitive and tolerant of `-`, for example `(?<!sha-?256[:= ]*)` with the `i` flag.
- State plainly in the test header that a shallow clone checks shape only.
- Add plants for `deadbeef`, `20261030` and `sha-256 …`.

### WR-03: The `docs/launch-proof/` pointer accepts directories and `..` traversal; the smoke rule is looser than the pointer rule

**File:** `scripts/human-uat-ledger.test.ts:119-122, 185`

**Issue:** The path branch uses `existsSync(join(ROOT, m[0]))`.
- A directory counts. `docs/launch-proof/2026-10-30/` or `docs/launch-proof/` alone passes. The directory exists in the repo.
- `docs/launch-proof/../../README.md` also counts. The character class allows `.` and `/`, and `join` normalises the path to a file outside `docs/launch-proof/`.
- The run-ID branch accepts any `/actions/runs/<6+ digits>` for any repository or host.
- The smoke check at line 185 only needs the substring `/actions/runs/`, with no digits. A smoke row can therefore pass with pointer A (a path or SHA) plus a dangling `/actions/runs/` string.

**Fix:** Resolve the path and require it to be a file under the proof directory:
```ts
const p = resolve(ROOT, m[0]);
if (p.startsWith(join(ROOT, 'docs', 'launch-proof') + sep) && statSync(p).isFile()) return true;
```
Pin the run ID to this repo with `github\.com/wolfwdavid/tran_real_estate/actions/runs/\d{6,}`. Reuse that same regex in the smoke rule.

### WR-04: The real-ledger test depends on git state and history

**File:** `scripts/human-uat-ledger.test.ts:97-115, 126, 309`

**Issue:** `ledgerProblems(rows, originIds)` in the real-ledger test defaults to `realGit`.
- `isShallow` calls `execFileSync('git', …)` with no try/catch, unlike `commitExists`. If `git` is absent, the directory is not a repository (a tarball or a `.git`-less Docker context), or git reports "dubious ownership", the whole test throws rather than reporting a ledger problem.
- In a full clone, every passed-row SHA must exist locally. A single-branch, partial or filtered clone, or a rewritten or squashed history, fails the test for a reason unrelated to the ledger. This is the same class of failure that already broke CI once in this phase.
- `.some((sha) => git.isShallow() || …)` spawns a process per candidate token.

**Fix:** Wrap `isShallow` in try/catch and treat an error as "cannot check, skip existence" (return `true`). Evaluate `isShallow()` once per call. Or default the real-ledger test to a stubbed probe (`isShallow: () => true`). Keep one separate, explicitly opt-in test for local history existence.

### WR-05: The `loadOnce` pin test is source-text matching that a broken wiring can pass

**File:** `apps/web/src/lib/features/shared/affordability/AffordabilityResult.loadonce-pin.test.ts:28-48`

**Issue:** The pin searches raw text, comments included.
- A no-op callback satisfies it: `requestSlider(() => {}, () => {})` inside `$effect`. The slider never renders, but the pin passes.
- A commented-out line such as `// requestSlider(` placed inside an `$effect` body satisfies "called inside `$effect`".
- A `loadOnce(` that sits inside any function other than `$effect` passes the "top level" rule.
- A static (non-type) `import { Slider } from '…/slider/index.js'` is not matched by `SLIDER_IMPORT`. The pin accepts it, and only the byte budget would catch it.
- A double-quoted or template-literal `import("…")` escapes the single-quote literal match.
- The planted negatives cover only 2 of the 4 rules: `loadOnce(` inside `$effect`, and the literal outside `loadOnce(`. The rules for "exactly once" and "requestSlider inside `$effect`" have no dedicated plant. Case 4 hits them only as a side effect.

**Fix:** Strip comments before matching. Assert that the first argument of `requestSlider(` assigns `Slider` (`/requestSlider\(\s*\(\s*m\s*\)\s*=>\s*\(Slider\s*=\s*m\.Slider\)/`). Reject any non-type `from '…/slider/…'` import. Better, replace the text pin with a real component test that mounts the component with a rejecting and a resolving loader and asserts the Slider and failed-state branches. The CONTEXT line "proven by removing it and watching a test fail" is better served by that.

## Info

### IN-01: `load-once.ts` can leak an unhandled rejection when `onOk` throws

**File:** `apps/web/src/lib/features/shared/affordability/load-once.ts:8`

**Issue:** `loader().then(onOk, onFail)` returns a promise that is dropped. If `onOk` throws, that promise rejects unhandled. `onFail` does not run, because it is the second argument of the same `.then`. The doc comment says failures are "never thrown". In the component `onOk` is a plain assignment, so this cannot happen today. The once-only and no-retry semantics are correct, and SSR is safe because `$effect` does not run on the server.

**Fix:** `loader().then(onOk).catch(onFail)`. This also routes an `onOk` throw to `onFail`, so decide whether that is wanted.

### IN-02: `zipFromAddress` has quadratic backtracking and a unit-number false positive

**File:** `packages/core/src/markets/fmr.ts:74`

**Issue:** `/[\s,]+(?:u\.?s\.?a?\.?|united states)$/i` is quadratic on a long internal run of whitespace or commas that is not followed by a country. I measured about 0.4 s at 40,000 spaces and about 1.5 s at 80,000. `AnalyzerForm` sets no `maxlength` on the address, so a paste can freeze the tab. This is a local self-inflicted slowdown, not a remote attack.

The behaviour is otherwise correct for the cases you listed:
- A 5-digit house number does not match.
- A ZIP+4 is handled.
- `USA`, `US`, `U.S.A.` and `United States` are stripped.
- `United States of America` falls through to `null`, which is the safe direction.

A 5-digit unit or suite number immediately before a country, as in `1 Main St, Unit 54321, USA`, is read as a ZIP.

**Fix:** Anchor the strip on a fixed character class and bound it, for example `/[\s,]{1,5}(?:…)$/i`. Alternatively, cap the input length (`address.length > 300 → null`) before matching.

### IN-03: Rule (b) is unreachable unless the tracker cap is already violated; one spec hard-codes the cap

**File:** `scripts/assert-budget.mjs:177-194`; `apps/web/tests/e2e/helpers/js-transfer.ts:134`

**Issue:** With `TRACKER_MAX_GZ` at 1,024 and `HEADROOM_BYTES` at 2,048, rule (b) fails only when the tracker is already over its own cap. That is correct per D-06. The test and the RUNBOOK say so as well, so I am not calling it a bug. The effective rule is "page code at most 58 KB and tracker at most 1 KB". The RUNBOOK could say that outright, because the "with the tracker" wording suggests a looser check than it is.

Separately, `js-transfer.ts` hard-codes `1024` instead of importing `TRACKER_MAX_GZ`. `fair-housing-checker.spec.ts` still says the tracker is counted in neither figure, while the oracle gates that route under D-06. Both are one-line consistency fixes.

**Fix:** Import `TRACKER_MAX_GZ` in the spec. Add one clause to the RUNBOOK sentence noting that rule (b) is a backstop for the cap.

### IN-04: `resolveRef` containment is not airtight on Windows

**File:** `scripts/assert-budget.mjs:45-52`

**Issue:** `relative(root, file)` returns an absolute path when the target is on another drive or a UNC share, and that does not start with `..`. A ref of `\\host\share\x.js` is not rejected by the scheme or leading-`/` test. Also, `rel.startsWith('..')` wrongly rejects a legitimate `..foo` file name. Build output is trusted, so the practical risk is nil. Confidence: low-impact, confirmed only by reading the code.

**Fix:** `const inside = rel !== '' && !rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel);`

## Checked and found sound

- `routeLimitErrors`: the "exceeds" branch comes first, then rule (a), then rule (b), with correct at-or-under boundaries. Boundary tests exist.
- `checkBudget`: a per-route parse failure is recorded in `errors` and does not drop a hard route. `routeSetErrors` and `--require-tools` cover an empty set.
- The static-import closure regex, the `node_ids` regex and the backtick `import()` handling. I found no ReDoS risk and no unanchored greedy match.
- `CROSS_CHECK_ROUTES` (11) plus `CROSS_CHECK_EXEMPT` (1) equals the 12 hard routes. The RUNBOOK's "twelve routes" is correct.
- `vite.config.ts`: the tightened `shell` test regex still matches `runtime/client/payload.js` in Kit 3.5.3 (verified in `node_modules`), and `payloadChunkErrors` guards the payload chunk.
- README Routes table: pinned both ways with planted tests, and the table in the repo satisfies them.
- FmrView: the non-endorsement paragraph is rendered when `!sample`, so it also appears in the `spans`, `unknown` and real-source `loading` states. This preserves the old note behaviour and is harmless. DOM order is covered by a test.

## Dependency-bump risk

- Nothing in the hand-written code looks broken by Kit 3.5.3 or Vite 8.4.4. The `shell` group regex still matches. The rolldown `codeSplitting` option is flagged experimental in the code's own comment, so a bump must re-run `budget:assert` and the exact-compare (tolerance 0) specs. I did not run them.
- Tolerance 0 in `transfer-compare` is brittle against any Playwright or Chromium change in which JS responses it sees. It is also brittle against CDN or service-worker behaviour. A Playwright 1.66.0 difference would show as a hard failure, not a drift.

## Fixes

All five warnings are fixed. The four Info items (IN-01 to IN-04) are not in scope and are unchanged. WR-02, WR-03 and WR-04 share one commit because they edit the same functions in one file; a follow-up commit corrected the file's encoding.

| Finding | Commit | Planted-failure evidence |
|---------|--------|--------------------------|
| WR-01 | `21b1d5fa` | `scripts/assert-budget.test.ts`: with the pre-fix `assert-budget.mjs` restored, "no tracker chunk fails when a tracker is expected" and "two chunks containing /api/send fail" were RED (`expected [] to deeply equal [ Array(1) ]`; `expected [Function] to throw an error`); GREEN with the fix. `pnpm budget:assert` now passes `--expect-tracker` for `build-configured` only (also `ci.yml`); a real run of the flag against `apps/web/build` (no tracker) exits 1. |
| WR-02, WR-03 | `0c5cc0ad` (+ `85d3f8b6`) | With the old loose rules planted back, 4 pointer tests were RED (proof paths, run pointers, non-commits, second hash); GREEN with the fix (34 passed). Rules: commit = `commit <7-40 hex with a letter and a digit>` or this repo's `/commit/<sha>` URL; proof = existing file under `docs/launch-proof/`; run = `https://github.com/wolfwdavid/tran_real_estate/actions/runs/<6+ digits>`; the smoke rule uses the same run regex. No ledger cell was edited: every currently passed row satisfies the tightened rule. |
| WR-04 | `0c5cc0ad` | `makeGit` never throws, asks git once and memoises lookups. The pre-fix test file run with `GIT_DIR` at a missing path failed (6 tests RED); the new file passes in a full clone, a depth-1 clone and with a broken `GIT_DIR` (34 passed in each). |
| WR-05 | `3f61b13d` | New behavioural test `AffordabilityResult.slider-loads.browser.test.ts` (2 tests): with the success callback planted as a no-op both were RED, GREEN restored. The source pin was rewritten with comment stripping and 8 rules, each with a planted negative; the old pin passed the no-op plant (4 passed), the new pin fails it, a commented-out call and a static import planted into the real component. `AffordabilityResult.svelte` and `load-once.ts` are unchanged, so no page bytes moved. |

**Still loose after the fixes:** a shallow clone (CI) checks only the shape of a commit pointer, and any one valid pointer in a cell satisfies the row; nothing ties it to that row. A real commit whose hex is all digits or all letters is rejected (write a longer abbreviation). The proof-path check does not resolve symlinks. The load-once count cannot be observed in a browser test (the module cache hides it), so "exactly once" is held by the source pin only.

---

_Reviewed: 2026-12-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
