---
phase: 18-live-smoke-stability
verified: 2026-11-25T07:17:03Z
status: passed
score: 4/4 roadmap success criteria (criterion 1 by owner override, criterion 3 by the runner drill of 2026-11-28); 24/24 plan must-haves hold
overrides_applied: 1
overrides:
  - must_have: "The suite's request volume against the live origin is measured and recorded, and the paced suite stays under the observed CDN limit"
    reason: "Volume is counted on the local Pages emulator serving the same build (per spec, and per route for the nine-route live sample) and projected to 1,535; not counted on the live origin. Three consecutive live runs show no 429."
    accepted_by: "owner"
    accepted_at: "2026-11-28"
human_verification:
  - test: "Exercise the superseded path once on a real runner. Cheapest way: re-run chained live-smoke run 45464746530 (head e9fbb74) while the site serves a newer commit (it serves dac9e51 today). A re-run keeps the workflow_run event and the old head SHA."
    expected: "The run ends green in about a minute with the line `::notice::smoke: e9fbb74... superseded by dac9e51...; not smoked`, and no `Running N tests` line. Before this phase the same re-run would poll for 10 minutes and exit 3."
    why_human: "Needs a workflow re-run on GitHub (the verifier may not dispatch or re-run anything), a real runner and the Actions token. The proof record stays attempt 1 of that run; the re-run becomes attempt 2."
  - test: "Decide whether success criterion 1 is met as worded: the 1,535 request figure is a sum of local emulator measurements, not a count taken on the live origin."
    expected: "Either an override entry accepting the emulator-based figure (suggested text in the report body), or a follow-up that counts requests in a live run."
    why_human: "The facts are settled; whether 'measured' is satisfied by an emulator count is the owner's reading of the roadmap contract."
---

# Phase 18: Live Smoke Stability Verification Report

**Phase Goal:** The live smoke that follows each deploy is a trustworthy signal: green when the site is healthy, not red from CDN rate limiting or a superseded push
**Verified:** 2026-11-25T07:17:03Z
**Status:** passed (updated 2026-11-28 after the owner decisions below)
**Re-verification:** No. The earlier file was the plan 18-05 proof-run record, with no `gaps:` section; its content is kept below under "Proof-run record (plan 18-05)".

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
| - | ----- | ------ | -------- |
| 1 | The suite's request volume against the live origin is measured and recorded, and the paced suite stays under the observed CDN limit | PASSED (override, owner accepted the emulator-based figure 2026-11-28) | Recorded: `docs/RUNBOOK.md` "Live smoke request volume" table, pinned by `scripts/runbook.test.ts` against `LIVE_REQUEST_CEILING` (1600) in `scripts/smoke.mjs`. Stays under the limit: three consecutive live runs with no test-failing 429, projection 1,535 against a first 429 at about 3.7k to 4k. Not met in the strict reading: nothing was counted on the live origin. 1,535 is arithmetic over emulator counts (third-party 576 is nine routes measured one at a time and summed); the nine-route live branch has never been counted as one run anywhere. |
| 2 | Three consecutive pushes each produce a green chained live-smoke run with zero retries configured and no 429 ignored | VERIFIED | Checked with read-only `gh`, see "Proof runs, independent check". Caveat W1 below on what a green log can show. |
| 3 | Two pushes in quick succession do not produce a red live smoke for the superseded SHA | VERIFIED (runner drill 2026-11-28, see "Owner decisions") | Implemented and fail-closed in `scripts/smoke.mjs` (`classifyServed`, `githubCompare`, `supersededLookup`, `waitForVersion`, `checkSuperseded`, wired in `remote()`); 69 unit tests; every behavioural mutant killed. The real compare API answers as the code expects (checked through the repo's own `githubCompare`: `e9fbb74...5a68c3f` is `ahead` and classifies superseded, the reverse is `behind` and classifies pending). Never executed on a runner: all three proof runs logged "live at ... after 0 s", so the lookup was not asked. |
| 4 | A test on the workflow or smoke entry script fails when the superseded-SHA handling is removed | VERIFIED | In-memory mutation of `scripts/smoke.mjs` under the repo's own `scripts/smoke.test.ts` (repo files untouched): 10 of 10 behavioural mutants fail tests; the source pin on `remote()` reports each of 5 removals. Residual: 4 unwiring mutants of `remote()` stay silent (W3). |

**Score:** 4/4 (2 verified by the verifier, criterion 3 verified by the drill, criterion 1 by override), 0 failed.

### Owner decisions (2026-11-28)

- **Superseded drill, approved and run once.** Chained run 45464746530 (head `e9fbb74`) was re-run while the site served `dac9e51`. Attempt 2 concluded success in about a minute with `::notice::smoke: e9fbb7437d9a667869a5e9b7b0b2e354df572c48 superseded by dac9e51cbda63467c5c808166f8ed2b1bc2c1267; not smoked` and no `Running N tests` line. Attempt 1 of that run remains proof run 1. This closes criterion 3 and SMOKE-08.
- **Criterion 1 reading, accepted.** The owner accepts the emulator-based 1,535 figure; the override is in the frontmatter. The stale RUNBOOK sentence (W4) is corrected.
- Warnings W1, W2, W3 and W5 stay open as noted; none blocks the phase.

### Answers to the two known limits

- **Criterion 1 as worded.** The second half (stays under the observed limit) is met on live evidence. The first half is met only if "request volume against the live origin" names the quantity (what the live configuration sends) and not the place of measurement. The count is a client-side property of the suite and the build, the emulator serves the same build, and each of the nine live routes was measured, so the figure is credible; it is still a composite, not an observation. The RUNBOOK says 1,535 stands "until the first live run confirms it", and no live run can confirm it because nothing counts requests there. That sentence is now stale (W4).
- **Criterion 3 as worded.** Not demonstrated. What exists is a correct, fail-closed implementation with strong unit coverage. If it is wrong on a runner, the result is the old false red, not a false green, because only an explicit `ahead` answer exits 0.
- **SMOKE-08.** Its second clause ("pinned by a test on the workflow or the smoke entry script") is met. Its first clause is the same claim as criterion 3. Recommendation: do not tick SMOKE-08 on this report alone. Tick it after the re-run drill above shows the notice, or record an explicit acceptance of unit-level evidence. `18-05-SUMMARY.md` itself lists only SMOKE-07 as completed, which is the honest state.
- **SMOKE-07.** Satisfied by the three runs, subject to the same reading of "measured" as criterion 1.

**Suggested override, only if the owner accepts the emulator-based figure for criterion 1:**

```yaml
overrides:
  - must_have: "The suite's request volume against the live origin is measured and recorded, and the paced suite stays under the observed CDN limit"
    reason: "Volume is counted on the local Pages emulator serving the same build (per spec, and per route for the nine-route live sample) and projected to 1,535; not counted on the live origin. Three consecutive live runs show no 429."
    accepted_by: "<owner>"
    accepted_at: "<ISO timestamp>"
```

### Proof runs, independent check

Read with `gh run view <id> --repo wolfwdavid/tran_real_estate --json ...` and `--log`.

| Run | Event | Attempt | Conclusion | Head SHA | Log |
| --- | ----- | ------- | ---------- | -------- | --- |
| 45464746530 | workflow_run | 1 | success | `e9fbb7437d9a667869a5e9b7b0b2e354df572c48` | `Running 84 tests using 2 workers`, `84 passed (22.9s)`, no failed, no flaky |
| 45474914496 | workflow_run | 1 | success | `5a68c3ff2ad6da214ceb14afc292031615ce3e3f` | `84 passed (18.3s)`, no failed, no flaky |
| 45541492177 | workflow_run | 1 | success | `dac9e51cbda63467c5c808166f8ed2b1bc2c1267` | `84 passed (18.2s)`, no failed, no flaky |

- **Consecutive:** `gh run list --workflow live-smoke.yml` shows these three as the newest runs, directly after the two failures on `f91b91b` (44959696791 dispatched, 44932727516 chained). No other live-smoke run lies between them.
- **Sequential:** run 1 ended 18:56:54Z and the ci run of push 2 started 19:32:24Z; run 2 ended 19:54:18Z and the ci run of push 3 started 03:15:51Z the next day.
- **429:** with timestamps stripped, the only `429` in any log is an apt-get line (`[429 kB]`) in run 45541492177. No `rate-limited` message, no superseded notice.
- **Checked-out and expected SHA:** each log shows the checkout ref and `SMOKE_EXPECT_VERSION` equal to the head SHA, and "live at ... after 0 s".
- **Retries:** `git show <sha>:apps/web/playwright.smoke.config.ts` has `retries: 0` at line 18 for all three SHAs; the orchestrator also passes `--fail-on-flaky-tests`.
- **Token scope on the runner:** each log's "GITHUB_TOKEN Permissions" block reads `Contents: read`, `Metadata: read`.

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `scripts/smoke.mjs` | superseded outcome, 429 relabel, exported ceiling | VERIFIED | Substantive and wired in `remote()`; the token is deleted from the env copy before `runPlaywright` |
| `scripts/smoke.test.ts` | behaviour tests and source pins | VERIFIED | 104 tests; kills every behavioural mutant |
| `apps/web/tests/smoke/fixtures.ts` | 429 evidence from every source | VERIFIED | Context response listener (navigations, sub-resources, worker install) plus a `request` fixture proxy over `get`, `head`, `fetch`; `installedPrecache` fails fast on a 429 |
| `apps/web/tests/e2e/routes.ts` | `LIVE_THIRD_PARTY_SAMPLE` | VERIFIED | Nine routes, one per group; `ROUTES` is 44 |
| `apps/web/tests/smoke/third-party.smoke.ts` | sample live, all routes locally | VERIFIED | Chooses by `SMOKE_ALLOW_HTTP` being `1` |
| `apps/web/tests/smoke/pwa.smoke.ts` | one install covering the former assets spec | VERIFIED | One `installedPrecache` call, three steps |
| `apps/web/tests/smoke/seo.smoke.ts` | share tags from HTML, no page loads | VERIFIED | `request.get` only |
| `scripts/lib/request-counter.mjs`, `scripts/serve-pages.mjs` | opt-in counter | VERIFIED | Counter is null unless `SERVE_PAGES_COUNT_FILE` is set |
| `.github/workflows/live-smoke.yml` | token env only | VERIFIED | Three added lines; posture unchanged |
| `scripts/live-smoke-gate.test.ts`, `scripts/runbook.test.ts` | workflow and volume pins | VERIFIED | Both carry non-vacuity cases |
| `docs/RUNBOOK.md` | volume table, superseded prose, proof runs | VERIFIED | One stale sentence (W4) |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `serve-pages.mjs` | `request-counter.mjs` | import and `record()` in the request handler | WIRED | |
| `third-party.smoke.ts` | `routes.ts` | imports `LIVE_THIRD_PARTY_SAMPLE` and `ROUTES` | WIRED | |
| `smoke.mjs remote()` | GitHub compare API | `supersededLookup` then `githubCompare`, 40-hex check on both SHAs | WIRED | Real API call through the repo function returned `ahead` / `behind` as expected |
| `live-smoke.yml` | `smoke.mjs` | token in the smoke step env | WIRED | Present in all three run logs (masked) |
| `fixtures.ts` | `smoke.mjs` | `SMOKE_429_LOG` file, `countRateLimited`, `classifySuiteExit` | WIRED | |
| `runbook.test.ts` | `smoke.mjs` | imports `LIVE_REQUEST_CEILING` | WIRED | Documentation oracle only; nothing enforces the ceiling at run time |

### The six requested checks

1. **Proof runs:** confirmed, table above.
2. **No retry, `toPass`, sleep or raised timeout in `f91b91b..HEAD`:** confirmed. Under `apps/web/tests/smoke` and the smoke config, the added lines that match `retr|toPass|waitForTimeout|sleep|setTimeout|timeout|workers` are one comment and the existing `PRECACHE_INSTALL_TIMEOUT_MS` use, re-indented inside `Promise.race`. The constant is unchanged at 20 s. The config diff is one comment line. `waitForVersion` keeps 600 s and 15 s. `scripts/assert-budget.mjs` has no diff in the range.
3. **Coverage kept:** the sample holds a route of every group in `routes.ts` (tool, marketing, legal, renter, app, investor, agent, studio, public, print), pinned by `smoke.test.ts`. `ROUTES` is 44 and the local run loads all of them (119 tests locally, 84 live: 35 fewer third-party tests and two tests merged away). The removed `assets.smoke.ts` asserted more than 50 hashed entries and status 200 for each; both assertions are in the third step of the pwa test, reading the status from the cache the install filled instead of a second GET. A missing chunk fails either version at the install, because `cache.addAll` is atomic. All assertions of the two former pwa tests are present as steps. The seo assertions are unchanged in substance (status 200, one `og:image`, canonical, `og:url`, absolute share URLs on the site origin).
4. **429 and superseded:** `classifySuiteExit` sends any failed suite with 429 evidence to exit 2. Sources recorded: navigation, sub-resource, worker install, API-context request. One source is outside this: W2. Superseded is fail-closed: `supersededLookup` returns null unless the event is `workflow_run` with a repository and a token, and `classifyServed` returns superseded only for a different 40-hex SHA with status `ahead`. Mutation results:

   | Mutant of `scripts/smoke.mjs` | Tests failed |
   | ----------------------------- | ------------ |
   | control (comment appended) | 0 of 104 |
   | `classifyServed` never returns superseded | 5 |
   | superseded for any new SHA, whatever the compare status | 17 |
   | event check removed from `supersededLookup` | 4 |
   | repository and token check removed | 3 |
   | poll ignores a newer SHA | 3 |
   | `checkSuperseded` always null | 1 |
   | SHA validation removed from `githubCompare` | 5 |
   | non-200 compare answers accepted | 1 |
   | a throwing lookup counted as `ahead` | 3 |
   | 429 relabel removed from `classifySuiteExit` | 3 |

   Source pin on `remote()` (the checker lifted from `smoke.test.ts` and run on mutated source): reports removal of the poll branch, the lookup, the notice, the token drop and the post-failure recheck.
5. **Token and workflow posture:** `remote()` builds an env copy, deletes the token, and gives that copy to Playwright; the pin fails if the delete is removed or if `process.env` is passed instead. `live-smoke.yml` keeps `permissions: contents: read`, four SHA-pinned actions and `cancel-in-progress: false`; the phase diff is the token env line and two comment lines.
6. **`pnpm vitest run --project scripts`:** 40 test files passed, 1,351 tests passed, 0 failed (run twice, before and after the mutation work).

### Data-Flow Trace (Level 4)

Not applicable: no component renders dynamic data in this phase.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| scripts project is green | `pnpm vitest run --project scripts` | 40 files, 1,351 tests passed | PASS |
| Real compare API matches the code's contract | `githubCompare` from `scripts/smoke.mjs`, no token, proof SHAs | `ahead` then `behind` | PASS |
| Same SHA compares as not superseded | `gh api .../compare/dac9e51...dac9e51` | `identical` | PASS |
| `pnpm smoke:local` on three targets | not run | builds are stamped `c84cc6e`, HEAD is `823508f` (docs-only commits since); a rebuild of three targets was not done | SKIP |

### Probe Execution

No `scripts/*/tests/probe-*.sh` probes are declared for this phase. The 18-01 and 18-03 probes (listener visibility, cached status, 429 proxy) were scratch scripts outside the repo and cannot be re-run from it (W5).

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
| ----------- | ------------ | ----------- | ------ | -------- |
| SMOKE-07 | 18-01 to 18-05 | Live smoke green without CDN rate limiting; volume measured and kept under the limit; zero retries; three consecutive green chained runs | SATISFIED, subject to the criterion 1 decision | Three runs verified; retries 0; volume recorded from emulator counts |
| SMOKE-08 | 18-03, 18-04, 18-05 | Two quick pushes give no false-red live smoke, pinned by a test | NEEDS HUMAN | Test pin verified; behaviour unobserved on a runner |

No orphaned requirement: REQUIREMENTS.md maps only SMOKE-07 and SMOKE-08 to Phase 18. Both are still unchecked and "Pending" there.

### Anti-Patterns and Warnings

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` in any file the phase changed.

| # | File | Finding | Severity | Impact |
| - | ---- | ------- | -------- | ------ |
| W1 | `scripts/smoke.mjs` `remote()` | A green suite never prints the 429 count; the log file is read and deleted silently, and `classifySuiteExit(0, n)` is 0 by design | Warning | "0 lines with 429" in a green log proves no test-failing 429, not zero 429 responses. A rate-limited script or style on a page whose test still passed would leave no trace. The proof runs are still credible: the 381-entry worker install near the end of each run stored every entry. Printing the count on every run would make the next proof direct. |
| W2 | `scripts/smoke.mjs` `servedVersion` | A 429 on the orchestrator's own `version.json` poll is treated as "not yet", so a rate-limited runner polls 10 minutes and exits 3 ("deploy not propagated") | Warning | Still red, but mislabelled; the RUNBOOK scopes exit 2 to "every request the suite makes" |
| W3 | `scripts/smoke.test.ts` source pins | `remote()` is never executed by a test; wiring is pinned by substrings. Silent mutants: lookup not passed to the poll, lookup not passed to the recheck, the superseded handler returning 1, the recheck running after a green suite | Warning | Removal is caught (criterion 4 holds); a later unwiring edit would not be |
| W4 | `docs/RUNBOOK.md` | "1,535 is arithmetic over local emulator measurements until the first live run confirms it" | Warning | Three live runs have happened and none counted requests; the sentence should say the figure was not measured live |
| W5 | 18-01 and 18-03 summaries | The claims that the context listener sees the worker's install fetches and that the fixtures log a 429 from each source rest on uncommitted scratch probes; the repo holds text pins only | Warning | Not reproducible from the repo; consistent with the code |
| W6 | `.planning/ROADMAP.md`, `.planning/STATE.md` (uncommitted) | Phase 18 is marked complete while criterion 3 is unobserved | Warning | Owner call; see the two items below |
| I1 | `seo.smoke.ts` | Share tags are parsed with a double-quote-only attribute regex from prerendered HTML, not the hydrated DOM | Info | Fails closed if the markup changes quote style |
| I2 | `smoke.test.ts` | The route-group list in the sample pin is maintained by hand (the test comment says so) | Info | A new group is not enforced until added |
| I3 | `18-VALIDATION.md` | Still `status: draft`, `nyquist_compliant: false`, sign-off boxes unticked | Info | |

### Human Verification Required

### 1. Superseded outcome on a real runner

**Test:** Re-run chained live-smoke run 45464746530 (head `e9fbb74`) while the site serves a newer commit. A hand dispatch does not exercise it (a dispatch never gets a lookup, by design).
**Expected:** Green in about a minute, with `::notice::smoke: e9fbb74... superseded by <newer sha>; not smoked ...` and no `Running N tests` line.
**Why human:** Needs a workflow re-run, a real runner and the Actions token. Keep attempt 1 as the proof record; the re-run is attempt 2. If the owner prefers not to touch a proof run, accept unit-level evidence explicitly instead.

### 2. Reading of success criterion 1

**Test:** Decide whether an emulator-based count satisfies "measured".
**Expected:** The override above, or a follow-up that counts requests in a live run. Either way, correct the stale RUNBOOK sentence (W4).
**Why human:** A reading of the roadmap contract, not a fact to look up.

### Gaps Summary

No blocker: no criterion failed, no artifact is missing or a stub, no key link is unwired. The phase delivered what it can prove from code and three live runs: the rate-limit failure is gone on three consecutive pushes with zero retries, no wait or raised timeout was added, coverage was kept, every behavioural break of the superseded handling turns a test red, and the workflow stayed read-only.

Two things are not proven and are left to the owner rather than passed: the superseded path has never run on a runner (criterion 3, SMOKE-08), and the live request figure is a projection (criterion 1). Later phases (19 to 21) do not cover either, so nothing is deferred.

Verifier note: the mutation runs wrote 126 transform entries to the ignored `node_modules/.vitest-cache`; they were removed and the scripts project was re-run green afterwards. No tracked file was edited and nothing was staged.

## Proof-run record (plan 18-05)

Kept from the record written during plan 18-05.

### Acceptance rule for a proof run

A run counts only if: event is `workflow_run`, head SHA equals the pushed SHA, conclusion is success, the log shows N passed and zero failed, there is no 429 line, retries is 0 in `apps/web/playwright.smoke.config.ts` at that SHA, and the run is not a superseded notice. A re-run or a manual dispatch never counts. Any 429 restarts the set of three.

### Pre-flight (2026-11-22)

Pre-flight done 2026-11-22 at HEAD `e9fbb74`, before anything was pushed.

- `git status --short`: only `.planning/config.json` modified, nothing staged
- `retries: 0` at `apps/web/playwright.smoke.config.ts:18`
- No live-smoke or ci run queued or in progress; the last two live-smoke runs (44932727516 chained, 44959696791 dispatched) are the 429 failures on `f91b91b`
- Local gate at `c84cc6e` (plan 18-04): scripts and scripts-serial 1,585 tests passed, `pnpm check`, `pnpm lint:workflows`, three builds, `pnpm smoke:local` 119 passed on each target

Unpushed commits carried by push 1 (19, oldest first):

- Planning only: `439c59e`, `130ed1b`, `07af9c6`, `b7b675f`, `6b69e91`
- Plan 18-01: `6d4e39d`, `8f4541c`, `26bb461`, `bb3ae81`, `445df86`
- Plan 18-02: `cc23f9d`, `2aeff6b`, `81ed0db`
- Plan 18-03: `a40bb58`, `4a5901e`, `77081a8`, `a3e8367`
- Plan 18-04: `c84cc6e`, `e9fbb74`

### Proof runs

| Push | Pushed SHA | ci run | live-smoke run | Conclusion | Passed | 429 lines |
| ---- | ---------- | ------ | -------------- | ---------- | ------ | --------- |
| 1    | `e9fbb74`  | 45461083565 | 45464746530 (workflow_run, attempt 1) | success | 84 | 0 |
| 2    | `5a68c3f`  | 45471276622 | 45474914496 (workflow_run, attempt 1) | success | 84 | 0 |
| 3    | `dac9e51`  | 45538752507 | 45541492177 (workflow_run, attempt 1) | success | 84 | 0 |

All three pushes were approved by the owner one at a time, each after the previous chained run had finished. No run was re-dispatched and none ended as a superseded notice. The served commit matched the expected one at the first poll in every run, so the superseded lookup was never exercised on a runner; it is covered by unit tests only.

---

_Verified: 2026-11-25T07:17:03Z_
_Verifier: gsd-verifier_

## Disposition (Phase 27)

Recorded 2026-12-19 under DEBT-13. Records only: no code changed. Nothing below is marked fixed.

| Item | Disposition | Reason |
| ---- | ----------- | ------ |
| W1: a green suite never prints the 429 count | Carried, not worth fixing | The three proof runs are still credible (the 381-entry worker install stored every entry); a failing 429 always maps to exit 2. Printing the count would make the next proof direct but changes `smoke.mjs`, which a records-only plan cannot do. Revisit only if a future proof run needs it. |
| W2: a 429 on the orchestrator's own `version.json` poll reads as "not yet" | Carried, not worth fixing | The result is still red (exit 3 after the 10 minute poll), only mislabelled, and nothing has hit it in three proof runs plus the drill. |
| W3: `remote()` wiring is pinned by substrings; four unwiring mutants stay silent | Carried, not worth fixing | Removal of the handling is caught (criterion 4 holds). Executing `remote()` in a test needs a refactor of the entry script; deferred to future work with no named phase. |
| W5: 18-01 and 18-03 probe claims rest on uncommitted scratch probes | Carried, not worth fixing | The claims are consistent with the code and with three green live runs; the probes cannot be reconstructed from the repo. |
| 1,535 live request projection | Carried, accepted | The owner accepted the emulator-based figure on 2026-11-28 (override in the frontmatter). Nothing counts requests on the live origin and the 1,600 ceiling is a documentation oracle (`runbook.test.ts`), not a run-time limit. Deferred to future work: counting requests in a live run, with no named phase. |
| W4 (stale RUNBOOK sentence) | Already closed 2026-11-28 | Corrected under the owner decisions section above. |
| W6: Phase 18 marked complete while criterion 3 was unobserved | Closed | Criterion 3 was observed by the runner drill of 2026-11-28 (owner decisions section above). |
| I1 (double-quote-only share-tag regex), I2 (hand-kept route-group list), I3 (`18-VALIDATION.md` draft) | Open-info | I1 fails closed if the markup changes; I2 is a known manual list; I3 is explained in `18-VALIDATION.md`'s own Disposition section. |
| SMOKE-08 missing from `requirements-completed` | Fixed in the record | `18-05-SUMMARY.md` now lists SMOKE-08, citing the superseded drill (re-run of run 45464746530). |

There is no `18-REVIEW.md` for Phase 18. That stays acceptable: this verification report's W1 to W6 and I1 to I3 serve as the review findings, and each is dispositioned above.

