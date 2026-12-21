---
phase: 27-gates-and-records-foundation
verified: 2026-12-20T23:30:00Z
status: passed
score: 5/5 roadmap success criteria verified (7/7 requirements DEBT-10..DEBT-16 satisfied)
overrides_applied: 0
re_verification: false
gaps: []
human_verification: []
---

# Phase 27: Gates and Records Foundation Verification Report

**Phase Goal:** The gates that guard every later phase fail closed, and the carried debt records are closed or honestly deferred before new features land.
**Verified:** 2026-12-20, HEAD `f664cf89` on `main`
**Status:** passed
**Re-verification:** No, initial verification

Method: SUMMARY claims were not used as evidence. I ran the eight named script test files (8 files, 198 tests, all pass), ran `pnpm budget:assert` (both builds pass), and ran 9 single-line mutations against the source, restoring each by hand (`git diff` afterwards shows only the already-modified `.planning/config.json`, which I did not touch). I also read the code, checked cited commits with `git show --stat`, and read PR states with `gh pr view`.

## Success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Budget oracle fails the build on a missing route, tracker or shell-split regression, or exceeded tolerance; WR-01..WR-05 each proven by a planted failure | VERIFIED | See WR table below. `pnpm budget:assert` exits 0 (12 gated routes within 60 KB, both builds). `node scripts/assert-budget.mjs apps/web/build --require-tools --expect-tracker` exits 1 with "no tracker chunk ... --expect-tracker is set" (the flag really bites). |
| 2 | A "passed" ledger row with no evidence pointer fails the ledger check, shown by planting one | VERIFIED | `scripts/human-uat-ledger.test.ts:240-242` pushes `passed without an evidence pointer`; plant at 461-466 and the "evidence pointer rule" describe (7 tests). Mutation: replacing `!hasPointer(r.evidence, git)` with `false` turns 7 tests red; restored. Real ledger is green (`HUMAN-UAT.md` L03, L26, L36, L88 carry `commit 74c799e0`, which exists; L90 carries `commit f1dd1607` plus a run URL; L91 reset to `pending (owner)`). |
| 3 | README Routes table lists every route; a test fails when table and registry disagree | VERIFIED | 48 `+page.svelte` files, 48 built `index.html`, 48 README rows, ROUTES registry pinned to the build by `routes-drift.spec.ts` (per its header). `scripts/readme.test.ts:41-73` checks missing, extra and duplicate rows. Mutation: deleting the `/tools/dscr/` README row turns "lists every route in routes.ts exactly once" red; restored. |
| 4 | Phase 26 IN-01..IN-07 and Phase 18/20/21 items fixed or closed with a reason; slider once-only guard fails a mutation test when removed | VERIFIED | Dispositions present in all five record files (table below). Slider mutation: deleting `if (started) return;` in `load-once.ts` turns 2 tests red in `load-once.test.ts` ("invokes the loader exactly once", "does not retry"); restored. |
| 5 | Every Dependabot PR open at phase start is merged or closed with a recorded reason on fresh gate runs | VERIFIED | `gh pr view`: #29 MERGED `ae17e500` (2026-12-21T02:46Z UTC), #25 MERGED `2684f4cb`, #11 MERGED `1c418eea`, #21 CLOSED, #13 CLOSED, #23 CLOSED 2026-12-10. `27-DEPENDABOT-LOG.md` records per-PR fresh ci run ids, owner approvals, post-merge ci and live-smoke ids. `ae17e500` ci and live-smoke are `success` per `gh run list`. Svelte still `5.58.0` (`package.json:58`, `apps/web/package.json:38`, `pnpm-lock.yaml`). #30 is open and out of scope by D-01. |

### WR-01..WR-05: planted failures and whether each is a real negative

| WR | Rule in code | Planted test | Mutation I ran | Real or vacuous |
|----|--------------|--------------|----------------|-----------------|
| WR-01 fail-open boot parse | `assert-budget.mjs:98, 105-111` throw on missing app chunk, node loaders, `node_ids`; backtick and quoted forms parsed at 90, 101, 108 | `assert-budget.test.ts` "WR-01: ..." four tests at 231-265, plus tracker fail-open tests at 347-369 | Replaced `if (!nodeIds) {` with `if (false) {`: 1 red ("a boot script with no node_ids throws"). Replaced `if (expectTracker && trackerGz === null` with `if (false && ...`: 1 red. | Real |
| WR-02 1,024 B tolerance | `transfer-compare.mjs:7` `TRANSFER_TOLERANCE_BYTES = 0` (was 1024 at `a4fb5ee1`) | `transfer-compare.test.ts` "rejects a 902 B undercount at the default tolerance", "tolerance is 0 bytes", "rejects an oracle that undercounts by 3,070 B" | Not mutated: the test asserts the constant and the 902 B rejection directly, so reverting the constant to 1024 fails it by construction | Real |
| WR-03 tracker in headroom | `routeLimitErrors` (`assert-budget.mjs:192-209`), `TRACKER_MAX_GZ` cap at 238-240; shared with the browser spec (`js-transfer.ts:153`) | "rule (a)", "rule (b), integrated", "rule (b), by figures", "a 2 KB tracker chunk fails its own cap" | Replaced `if (jsGz > line) {` with `if (false) {`: 2 red. Replaced `trackerGz > TRACKER_MAX_GZ` with `false`: 2 red. | Real |
| WR-04 hard-coded routes | `routeSetErrors` (292-305), `CROSS_CHECK_ROUTES` (11) plus `CROSS_CHECK_EXEMPT` (1); `js-transfer.ts` derives the loop and has a self-check at 128-130; `public-pages.test.ts:7` imports the lists | "WR-04: ..." four tests at 280-300 | Replaced `const listed = [...CROSS_CHECK_ROUTES, ...CROSS_CHECK_EXEMPT];` with `const listed = hard;`: 2 red | Real |
| WR-05 shell split | `payloadChunkErrors` (313-322) run by the CLI (line 353 in the main block); `vite.config.ts:70-74` regex anchored to `runtime/client/payload.js` | "WR-05: ..." four tests at 307-331 | Replaced `.includes(\`./${payload}\`) ? [] : [error]` with an always-empty result: 1 red ("start.js that does not reference the payload chunk fails"). Both real builds pass the check today. | Real at the function level. I did not rebuild to mutate the vite regex itself (builds forbidden); I rely on the 27-01 summary for that one real-build mutation and on the guard running against both real builds. |

Constants unchanged against `a4fb5ee1`: `BUDGET_BYTES = 60 * 1024` (line 17), `HEADROOM_BYTES = 2048` (20), `TRACKER_MAX_GZ = 1024` (24).

### Post-review warning fixes are in the code and wired

| Fix | Evidence |
|-----|----------|
| WR-01 `--expect-tracker` (`21b1d5fa`) | `package.json:24` `budget:assert` passes it for `build-configured` only; `.github/workflows/ci.yml:143` passes it on the `configured` matrix target; `assert-budget.mjs:233-237`, 165-175 (two matching chunks throw), 350 (CLI flag). Tests at `assert-budget.test.ts:347-369`. |
| Evidence-pointer tightening (`0c5cc0ad`, `85d3f8b6`) | `human-uat-ledger.test.ts:119-129` keyword-prefixed `COMMIT` regex requiring a letter and a digit, `RUN_URL` pinned to this repo, `isProofFile` (file under `docs/launch-proof/`, no `..`, no directory); smoke rule at 244 reuses `RUN_URL`. |
| Non-throwing git probe | `makeGit` (`human-uat-ledger.test.ts:97-123`) never throws, memoises; tests "WR-04: ..." at 568-596. |
| Slider wiring (`3f61b13d`) | `AffordabilityResult.loadonce-pin.test.ts` (comment-stripped, 8 negative plants) plus `AffordabilityResult.slider-loads.browser.test.ts`. Component calls `loadOnce` once (`AffordabilityResult.svelte:24, 40, 44`). I ran the node-side tests only; the browser test needs Playwright and was not run. |

### Record dispositions (criterion 4)

| Item set | Where | Cited commits checked with `git show --stat` |
|----------|-------|---------------------------------------------|
| Phase 26 IN-01..IN-07 | `26-REVIEW.md:207-217`. IN-01, 02, 05, 06, 07 fixed; IN-03, 04 closed as "folded into Phase 29" (matches CONTEXT) | `afbfd1f3` touches `FmrView.svelte`, `ProvenanceChip.svelte`, `provenance-base.ts` (IN-01, IN-07); `0161a5ac` touches `markets/fmr.ts` (IN-02); `72b64da3` touches `FmrView.svelte`, `copy.ts` (IN-05, IN-06). All real. |
| Phase 18 (SMOKE-08, nyquist, W1-W6, 1,535 projection) | `18-05-SUMMARY.md:30` lists SMOKE-08; `18-VALIDATION.md:5` stays `false` with the reason at line 91; `18-VERIFICATION.md:237-254` dispositions | Records only. Honest: nothing marked fixed that was not. |
| Phase 19 WR/IN | `19-REVIEW.md` disposition | `d5e38870`, `4819a886`, `71d73d25`, `7632de42`, `432eb1db`, `ea11d0ee`, `a9d5fbb1`, `e834e700`, `adb4ec85`, `b8f109f6`, `e88d511f` all exist and touch the cited files. |
| Phase 20 IN-01..04, Phase 21 IN-01..07 | `20-REVIEW.md`, `21-REVIEW.md` disposition tables; IN-05 fixed by `f91a7eed`/`01d7be64` | Earlier fixes `feb2aa8`, `a35fdfe`, `4f5f1c5`, `5276d62`, `4a606b4`, `bfa3763`, `053217c` all exist and touch the cited test or doc files. |

## Requirement traceability

| Requirement | Plans | Status | Evidence |
|-------------|-------|--------|----------|
| DEBT-10 budget oracle fail-closed (WR-01..WR-05) | 27-01, 27-02, 27-04 | SATISFIED | WR table above; `pnpm budget:assert` green |
| DEBT-11 Phase 26 IN-01..IN-07 | 27-07, 27-08 | SATISFIED | `26-REVIEW.md` disposition, commits verified |
| DEBT-12 README Routes table plus pin | 27-05 | SATISFIED | 48/48/48, mutation red |
| DEBT-13 Phase 18/20/21 records | 27-09 | SATISFIED | five record files carry dispositions |
| DEBT-14 slider once-only mutation-proven | 27-03 | SATISFIED | `load-once.ts` mutation red; source pin plus behavioural test |
| DEBT-15 Dependabot PRs decided | 27-10..27-14 | SATISFIED | six PR states checked via `gh`; log has run ids and approvals |
| DEBT-16 UAT evidence rule | 27-06 | SATISFIED | mutation red; real ledger green |

All seven IDs appear in plan frontmatter and in REQUIREMENTS.md (lines 40-46, traceability 102-108). No orphaned requirement.

## Owner-approved deviations (not gaps)

1. **D-06 budget rule (decided at the 27-04 checkpoint, after plan 27-02 was written).** The 2,048 B headroom applies to page code only; page code plus the tracker must be at or under 60 KB; the tracker cap stays 1,024 B. Plan 27-02's must_have ("the tracker counted against the headroom line", commit `71d73d25`) and plan 27-04's must_have ("every route under 58 KB with the tracker, or a trim") describe the stricter rule that was superseded by `7632de42`. No trim was made. The 60 KB limit and constants are unchanged. The implemented rule matches `27-CONTEXT.md` D-06 and the RUNBOOK per the review. On the current build the tightest gated route is `tools/affordability/` at 57.7 KB; the D-06 rule is satisfied on all 12 gated routes on both builds.
2. **L91 reset from passed to pending** by owner decision (27-06); L03, L26, L36, L88, L90 pointers confirmed by the owner.
3. **Plan 27-12 merged #11 without a second rebase** after main moved (owner choice, logged); fresh ci on the pre-merge head and post-merge ci and live-smoke are green.
4. **#25 and #29 updated by `update-branch` rather than `@dependabot rebase`** (Dependabot did not act); fresh ci ran on exactly the tree that landed for #29.

## Residual limitations (judged against the phase goal)

| Limitation | Verdict | Why |
|------------|---------|-----|
| Shallow clone (CI) checks only the shape of a commit pointer; any one valid pointer in a cell satisfies the row; nothing binds a pointer to its row | Accepted | The criterion is "no evidence pointer fails", and prose, dates, bare hex and SHA256 tokens are now rejected (tests at 507-556). Existence is enforced locally on a full clone. Binding evidence to meaning needs a human; only the owner sets row status. |
| "Exactly once" for the slider load is held by a comment-stripped source pin (the browser module cache hides the count) | Accepted | The behaviour is mutation-proven at the `loadOnce` unit, and the pin plants 8 negatives including a no-op callback and a commented-out call. A real component count is not observable in the browser. |
| Rule (b) (page code plus tracker over 60 KB) is unreachable while the tracker obeys its 1,024 B cap and rule (a) holds | Accepted | This is D-06 as decided and is a backstop for the cap. Review IN-03 suggested a one-clause RUNBOOK note and importing `TRACKER_MAX_GZ` in `js-transfer.ts` (currently a literal 1024); neither blocks the goal. |
| `index.html` (landing) is reported-only, not gated; 165 B under 60 KB with the tracker on the configured build (log: 61,275 B vs 61,440 B), above the 58 KB line | Accepted, flagged for a later decision | The ROADMAP and the oracle header define the landing page as report-only (UI-SPEC). The phase goal covers the gates as designed, not widening the gated set. It is the nearest page to the hard limit and should be a conscious decision in a later phase. Running `budget:assert` today shows it at 59.0 KB (page code, tracker excluded) on the root build. |
| Review Info items IN-01..IN-04 of 27-REVIEW (unhandled rejection if `onOk` throws, quadratic regex in `zipFromAddress`, `resolveRef` on Windows UNC, spec literal 1024) | Accepted | Not in the phase goal, rated Info by the reviewer; they are not claimed as fixed. |
| Proof-path check does not resolve symlinks; a hex-only or letter-only real commit is rejected | Accepted | Strictness in the safe direction; documented in the review. |
| Phase 18 W1/W2/W3/W5, 1,535 projection, Phase 20 IN-02/IN-04, Phase 21 IN-01..IN-04, IN-06, IN-07 stay "Carried" | Accepted | The goal says "closed or honestly deferred". Each carries a recorded reason; none is claimed fixed. Several say "no named phase", which is honest but leaves them unscheduled. |

## Anti-patterns

Scanned the phase's code files (`assert-budget.mjs`, `transfer-compare.mjs`, `load-once.ts`, the test files above): no TBD, FIXME, XXX or placeholder markers in files I read. No stubs; every artifact is wired (CLI main block calls `routeSetErrors` and `payloadChunkErrors`; `js-transfer.ts` and `public-pages.test.ts` import from the oracle).

## Caveats on what I did not verify

- CI for HEAD `f664cf89` was in progress when I checked, so I report nothing about it. It follows a docs-only change that records the review fixes in `27-REVIEW.md` (the fix commits `21b1d5fa`..`85d3f8b6` themselves touch scripts and CI wiring, and their ci results were not separately read). The previously deployed `ae17e500` is green on ci and live-smoke.
- I did not run the full unit suite, Playwright, or the browser-mode slider test, and did not rebuild to mutate the `vite.config.ts` shell regex.
- The per-PR gate tables in `27-DEPENDABOT-LOG.md` (local measurements, owner approvals) are logged claims; I verified only the PR end states, merge SHAs, the green ci and live-smoke on `ae17e500`, and the Svelte pin.

## Gaps Summary

No gaps. All five roadmap success criteria hold in the code, each planted failure turns red under a one-line mutation, and DEBT-10..DEBT-16 are accounted for. The landing-page `index.html` headroom is the one item I would put in front of the owner as a future decision, not a Phase 27 failure.

---

_Verified: 2026-12-20_
_Verifier: Claude (gsd-verifier)_

## Orchestrator addendum (2026-12-21)

- The ci run that was in progress during verification finished: run 50725237767 passed on root, sub and configured for HEAD `f664cf89` (the first ci run to exercise the code review fixes), the deploy succeeded, live-smoke 50728115003 passed, and `_app/version.json` on the live site is `f664cf89`.
- Correction to the deviations above: only PR #29 was brought up to date with `gh pr update-branch`. Dependabot rebased #25 itself after #11 merged.
