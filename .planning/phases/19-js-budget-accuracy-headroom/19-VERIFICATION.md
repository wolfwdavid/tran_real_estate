---
phase: 19-js-budget-accuracy-headroom
verified: 2026-12-02T03:30:00Z
status: passed
score: 4/4 must-haves verified
overrides_applied: 0
re_verification: false
noted_risks:
  - "WR-03: headroom is asserted on the oracle figure, which excludes the 875 B analytics tracker chunk; configured tools/affordability transfers 59,521 B in a browser, 129 B over the 59,392 B (58 KB) line, 1,919 B under the 60 KB limit. Meets D-03 as written."
  - "WR-01: oracle fails open if Kit's boot script changes shape before entry/app is found; browser cross-check is the only backstop."
  - "WR-02: 1,024 B tolerance is slack (observed diff 0 B)."
  - "WR-04: cross-check and headroom rule use a hard-coded list of nine routes."
---

# Phase 19: JS Budget Accuracy & Headroom Verification Report

**Phase Goal:** The JS size gate measures what a route really loads under SvelteKit 3, every route passes it with margin, and routine dependency updates can merge.
**Verified:** 2026-12-02 against HEAD 7f77897 (post-merge dependencies: vite 8.4.0, @sveltejs/kit 3.4.1)
**Status:** passed (with noted risks below)
**Re-verification:** No, initial verification. The pre-existing delivery record is kept below; none of its "met" claims were relied on.

## Observable truths (ROADMAP success criteria)

| # | Truth | Status | Evidence gathered in this verification |
|---|-------|--------|----------------------------------------|
| 1 | On every gated route the oracle agrees with a measured browser transfer within a stated tolerance | VERIFIED | `pnpm build:root && pnpm build:configured` both exit 0. `playwright test budget-transfer` on root and configured: 10 passed each (no network aborts, no retries). Every one of the nine gated routes shows `diff=0` on both builds (e.g. configured tools/affordability oracle=58646 browser=58646). Tolerance stated as `TRANSFER_TOLERANCE_BYTES = 1024` in `scripts/lib/transfer-compare.mjs`. A first attempt failed only because the Playwright chromium-headless-shell revision 1255 was missing on disk after the dependency bump; I ran `playwright install chromium-headless-shell` (machine-level, no repo change) and reran. |
| 2 | A planted undercount in the oracle turns a test red | VERIFIED | `pnpm exec vitest run --project scripts`: 42 files, 1367 tests passed. Mutation on a scratch copy outside the repo (`.../scratchpad/mut/assert-budget.mjs`, boot-closure lookup replaced with `const app = undefined`): unmutated copy 20/20 pass; mutated copy 8 failures, including "planted undercount: an error-node chunk outside modulepreload still fails the budget" (a 200 KB chunk reachable only through node 1). The repo oracle was not touched. |
| 3 | Every gated route under 60 KB by the corrected count with at least 2 KB headroom; limit unchanged | VERIFIED (see WR-03) | `pnpm budget:assert` passes: 9 gated routes on each build. Tightest oracle figures: root tools/affordability 57.1 KB, configured 57.3 KB (58,646 B vs the 59,392 B line, 746 B inside it, 2.7 KB under 60 KB). `budget-transfer` asserts `oracle <= 61440 - 2048` per route and passed on both builds. Landing (report-only, D-02) 58.7 KB root, 58.8 KB configured. `export const BUDGET_BYTES = 60 * 1024` is on `scripts/assert-budget.mjs:17`; `git diff dac9e51 HEAD -- scripts/assert-budget.mjs` touches no line carrying the limit, and `assert-budget.test.ts` asserts "BUDGET_BYTES is 60 KB" (passing). |
| 4 | Dependabot PR #18 or successor green on both budget steps and merged | VERIFIED | `gh pr view 20`: state MERGED, mergedAt 2026-12-02T01:46:51Z, head `dependabot/npm_and_yarn/npm-minor-patch-f7ac09588d`. `gh run view 46762497860` (PR, success) and `46789939373` (push to main, success): "JS budget (deploy build)" and "JS budget (analytics-on build)" each have a step with conclusion success (the other same-named steps are the skipped legs of the matrix jobs, as expected). svelte is `5.58.0` in `package.json`, `apps/web/package.json`, `apps/extension/package.json` (none at or above 5.58.1). `.github/dependabot.yml` ignores `svelte` `versions: ['>=5.58.1']`, with a pinning test `scripts/dependabot-config.test.ts` (passes in the scripts project). |

**Score:** 4/4

## Requirements coverage

| ID | Description | Status | Evidence |
|----|-------------|--------|----------|
| BUDGET-01 | Oracle counts what a route loads under Kit 3; agrees with browser within tolerance; planted undercount turns a test red; limit not raised | SATISFIED | Truths 1, 2 and the unchanged limit; `initialJs` now follows the Kit 3 boot closure (nodes 0, 1, node_ids, static-import closure). |
| BUDGET-02 | Every gated route under 60 KB by corrected count with at least 2 KB headroom | SATISFIED as written (D-03 "by the corrected count"); see WR-03 | Truth 3. |
| BUDGET-03 | Weekly Dependabot update passes CI: PR #18 or successor green on two budget steps and merged | SATISFIED | Truth 4. |

All three IDs appear in REQUIREMENTS.md (lines 19 to 21, traceability rows 77 to 79) and are claimed by the phase plans; no orphaned requirement.

## Judgement on the review findings

- **WR-03 (headroom excludes the tracker):** Verified on my own builds: tracker chunk `CJG5g8Gp.js` is 875 B gz (review said 859 B; the figure moved slightly), so configured tools/affordability really transfers 59,521 B, 129 B over the 58 KB line and 1,919 B under the 60 KB limit. D-03 says "Headroom of at least 2 KB ... by the corrected count", and the corrected count is the oracle's, with the tracker an explicit, tested, named allowance (at most 1,024 B, asserted and subtracted in `js-transfer.ts`). So criterion 3 is met as the owner defined it, and I do not record a gap. It is a real, small shortfall against the spirit on one route of the shipping build, so it is a noted risk: the owner may want the tracker folded into the oracle or the line moved to 57.9 KB. Any future growth of the tracker eats the margin first.
- **WR-01 (oracle fails open on an unrecognised boot shape):** Confirmed in code (`assert-budget.mjs:79` accepts only `"` and `'` quotes; the "layout not recognised" throw at line 93 is inside `if (app)`). It does not weaken a criterion today, because the browser cross-check (criterion 1) would flag any such undercount larger than 1,024 B on the nine routes, and Kit 3.4.1 output passes. Noted risk, not a gap.
- **WR-02 (tolerance exceeds nodes 0+1):** Observed diff is 0 B, so the tolerance is pure slack. On the current post-merge configured build nodes 0 and 1 gzip to 690 B and 918 B (1,608 B total), now above the 1,024 B tolerance, so the cross-check alone would catch dropping both today; the earlier 902 B figure no longer applies. Dropping a single small eager chunk under 1 KB would still pass. The unit fixture (criterion 2) catches the node-dropping case, which is what the criterion asks. Noted risk, not a gap.
- **WR-04 (hard-coded nine routes):** Confirmed (`GATED` literal in `js-transfer.ts`); today it equals the nine HARD routes in both builds. A new tool page would be gated at 60 KB by the script but not cross-checked or held to the 2 KB headroom. Criterion text says "every gated route" and holds for the current set; noted risk for future routes, not a gap.

## Behavioral spot-checks and probes

| Check | Result |
|-------|--------|
| `pnpm exec vitest run --project scripts` | 1367/1367 pass |
| `pnpm build:root`, `pnpm build:configured`, `pnpm budget:assert` | exit 0, 9 gated routes pass on each |
| `playwright test budget-transfer --project=root` / `--project=configured` | 10 passed / 10 passed |
| Mutated oracle copy vs the unit tests | 8 red |
| Probes | none declared by the phase |

## Anti-patterns

No TBD/FIXME/XXX introduced in `scripts/assert-budget.mjs`, `scripts/lib/transfer-compare.mjs` or `js-transfer.ts` that I saw while reading them in full. Review warnings WR-05 and WR-06 (shell chunk group depends on rolldown ordering; other items) were not part of the criteria; the 404 page test guards the former and passed in CI.

## Human verification

None required. Optional owner decision: whether to tighten the headroom rule to count the analytics tracker (WR-03).

## Gaps

None.

---

_Verified: 2026-12-02_
_Verifier: Claude (gsd-verifier)_

---

## Delivery record (plan 19-06)


Delivery record for plan 19-06: pre-flight at 6adce7c, then checkpoints 1 to 3 (push, Dependabot PR, merge) and the criteria evidence, completed 2026-12-02 at main 624f9e3.

## Pre-flight (2026-11-30, fresh root, sub and configured builds)

| Command | Exit | Result |
|---------|------|--------|
| `pnpm check` | 0 | web and extension, 0 errors, 0 warnings |
| `pnpm lint` | 1 | prettier clean; eslint fails only on untracked, gitignored `.tools/p19/` scratch files (159 errors); on tracked files it reports 0 errors and 1 warning (unused disable directive, `apps/web/src/lib/ai/ui/GenerationPanel.svelte:83`) |
| `pnpm exec eslint . --ignore-pattern ".tools/**"` | 0 | 0 errors, 1 warning |
| `pnpm test:unit` | 0 | 376 files, 7566 tests passed |
| `pnpm build:root` | 0 | |
| `pnpm build:sub` | 0 | needed so csp and seo assert the real sub build |
| `pnpm build:configured` | 0 | |
| `pnpm csp:assert` | 0 | root, sub, configured |
| `pnpm seo:assert` | 0 | root, sub, configured |
| `pnpm budget:assert` | 0 | 9 gated routes within 60 KB on each build |
| `pnpm test:e2e budget-transfer --project=root` | 0 | 10 passed, oracle diff 0 B on the sampled routes |
| `pnpm test:e2e budget-transfer --project=configured` | 0 | 10 passed |
| `pnpm banned` | 0 | |
| `pnpm guard` | 0 | 2185 files |
| `pnpm secrets:scan` | 0 | 1596 commits, no leaks |

Limit check: `git diff origin/main -- scripts/assert-budget.mjs | grep -c "60 \* 1024"` is 0 (limit line not in the diff).
Not run in this pre-flight: the full E2E suite and the rest of the configured E2E project (only budget-transfer).

## Per-route JS gz KB (corrected oracle, headroom = 58.0 minus figure)

| Route | Root | Root headroom | Configured | Conf. headroom |
|-------|------|------|------|------|
| index.html (report only) | 59.0 | n/a | 59.2 | n/a |
| feedback/ | 55.5 | 2.5 | 55.7 | 2.3 |
| for-agents/ | 56.3 | 1.7 | 56.5 | 1.5 |
| for-investors/ | 56.4 | 1.6 | 56.6 | 1.4 |
| for-renters/ | 56.4 | 1.6 | 56.6 | 1.4 |
| tools/ | 51.0 | 7.0 | 51.2 | 6.8 |
| tools/affordability/ | 57.6 | 0.4 | 57.7 | 0.3 |
| tools/cap-rate/ | 57.1 | 0.9 | 57.2 | 0.8 |
| tools/cash-on-cash/ | 57.3 | 0.7 | 57.4 | 0.6 |
| tools/dscr/ | 57.2 | 0.8 | 57.4 | 0.6 |

## Local commits to push (`git log origin/main..HEAD --oneline`)

```
6adce7c docs(19-05): complete browser cross-check plan
b64a7cf test(19-05): cross-check the JS size oracle against Chromium transfer on the configured build
d0524bb test(19-05): cross-check the JS size oracle against Chromium transfer on the root build
b58007b docs(19-04): record the grouping fix, the payload-chunk root cause and BUDGET-02
08c27b5 perf(19-04): group the shared shell modules into one chunk, keeping Kit's payload module separate
68a9ffc docs(19-04): record the grouping blocker in state
87bf7b5 docs(19-04): record the chunk grouping trial, its 404 fallback failure and the revert
0708f3c docs(19-04): update state and roadmap
ab3a311 docs(19-04): record measured attribution and the stop report for the calculator budget
09f57d7 perf(19-04): split money parsers and date/range formatters out of the calculator boot chunk
bd13589 docs(19-03): update state and roadmap
abb6ea1 docs(19-03): summarise the error-node and slider cuts with measured figures
3380681 perf(19-03): drop ButtonLink from the error page and load the slider only once a result exists
13da10b docs(19-02): update state, roadmap and requirements
ba82c90 docs(19-02): summarise the svelte Dependabot hold
477efa5 chore(19-02): hold svelte at 5.58.0 or lower in Dependabot and pin it with a test
7436b96 docs(19-01): update state, roadmap and requirements
9b17cb2 docs(19-01): summarise the JS oracle correction
49b574a feat(19-01): add the transfer comparator with a 1 KB tolerance
c224a55 fix(19-01): count the Kit 3 boot closure in the JS budget oracle
e5b8cf4 docs(19): create phase plan
553b7e4 docs(19): add research, owner decisions and validation strategy
06614b0 docs(18): complete the live smoke stability phase
57db18e docs(smoke): record the superseded drill and correct the volume note
1b6e60d docs(18-05): record the three proof runs and the phase verification
823508f docs(smoke): record proof run 3
```

## Checkpoint 1: push of main (2026-11-30, owner approved each push)

- First push, 341ceb3 (27 commits): ci run 46530349623 concluded failure. Root and configured legs green, both JS budget steps ran and passed; the sub leg failed at "E2E + axe" because `budget-transfer.spec.ts` read the root build at collection time and the sub leg only has build-sub. Deploy skipped, so the live site did not change; the chained smoke 46533383547 was skipped.
- Fix acf4b31 (`apps/web/tests/e2e/helpers/js-transfer.ts` only), reproduced locally by moving the root build away (sub: 1 skipped; root: fails as intended; builds present: 10 passed).
- Second push, acf4b31: ci run 46537036070 concluded success on all three legs. `JS budget (deploy build)` success on the root leg, `JS budget (analytics-on build)` success on the configured leg, "E2E + axe" success on root, sub and configured (full suite, including the 404 page test on the grouped build). Deploy success.
- Chained live-smoke run 46541074178: head SHA acf4b31, concluded success, no HTTP 429 in the log.

## Checkpoint 2: Dependabot group PR (state read 2026-11-30, nothing written to the PR)

- PR #19 was closed by Dependabot after the first push; its successor is PR #20, "bump the npm-minor-patch group with 27 updates", head e39a14d.
- Svelte is in the PR as 5.57.3 to 5.58.0, which is inside the hold (the ignore starts at 5.58.1).
- It also carries vite 8.3.5 to 8.4.0 and @sveltejs/kit 3.1.1 to 3.4.1, so the chunk grouping from 19-04 (experimental rolldown API, undocumented chunk-name ordering) is exercised by this PR: the 404 page test on root and sub and both JS budget steps are the checks that matter.
- ci run 46530993173 on the PR fails at `pnpm lint` on all three legs: Prettier 3.10.1 with prettier-plugin-svelte 4.2.0 reports 119 files. The JS budget steps did not run.

### Checkpoint 2 outcome (2026-12-01 to 2026-12-02, owner approved each push to the PR branch)

- No `@dependabot recreate` comment was posted; Dependabot opened PR #20 on its own.
- Formatting-only commit 0c59d38 (119 `.svelte` files, `prettier --write .` in a scratch worktree outside the repo) pushed to the PR branch. ci run 46760580939 then failed on the root leg at `pnpm audit:deps`: advisories published after the previous green run on main, cross-spawn below 7.1.0 (GHSA-ghv9-86vm-4v8m, critical, via eslint) and ws below 8.23.0 (GHSA-37g9-w4hg-h9qr, high, via vitest and happy-dom). The same audit failed on main, so this was not caused by the PR or by this phase.
- Owner asked for pnpm overrides. Commit 9947f11 adds them to `pnpm-workspace.yaml` (above the `audit:` block, which `scripts/supply-chain.test.ts` requires to be last) and updates the lockfile; `pnpm audit:deps` then reports no known vulnerabilities (cross-spawn 7.1.2, ws 8.23.1).
- ci run 46762497860 on 9947f11 concluded success on all three legs: `pnpm audit:deps` success, `JS budget (deploy build)` success on the root leg, `JS budget (analytics-on build)` success on the configured leg, "E2E + axe" success on root, sub and configured under vite 8.4.0 and @sveltejs/kit 3.4.1.

## Checkpoint 3: merge (2026-12-02, owner approved, rebase strategy)

- PR #20 merged by rebase at 2026-12-02T01:46:51Z. On main: 238305d (27 updates), be3bef4 (formatting only), 624f9e3 (overrides). Merge head 624f9e3.
- Svelte moved 5.57.3 to 5.58.0, inside the hold; no svelte version at or above 5.58.1 is in any package.json.
- ci run 46789939373 on 624f9e3 concluded success: all three legs, both JS budget steps, deploy.
- Chained live-smoke run 46793076034: head SHA 624f9e3, concluded success, no HTTP 429 in the log.

## ROADMAP success criteria

| # | Criterion | Evidence | Result |
|---|-----------|----------|--------|
| 1 | Oracle agrees with a measured browser transfer within a stated tolerance on every gated route | `budget-transfer.spec.ts` and `budget-transfer.configured.spec.ts`, 1,024 B tolerance, observed difference 0 B on all nine routes on both builds (19-05); green in ci runs 46537036070, 46762497860 and 46789939373 | met |
| 2 | A planted undercount in the oracle turns a test red | `scripts/assert-budget.test.ts` fixture: a node statically importing a 200 KB chunk that no modulepreload names; the pre-fix oracle passes it, the corrected oracle fails it (19-01) | met |
| 3 | Every gated route under 60 KB with at least 2 KB headroom, limit unchanged | 2026-12-02 on main after the merge: tightest route `tools/affordability/` 57.1 KB root, 57.3 KB configured; the 2,048 B headroom rule is enforced by the budget-transfer specs; `scripts/assert-budget.mjs` limit line unchanged | met |
| 4 | Dependabot PR #18 or its successor green on both budget steps and merged | PR #20 (successor of #18 and #19), ci run 46762497860, merged at 624f9e3 | met |

Landing page (report-only, D-02): 58.7 KB on the root build on 2026-12-02, under 60 KB.

## Svelte hold record (D-01)

Dependabot ignores svelte from 5.58.1 because that release adds about 3.9 KB gzip to every route (measured in 19-RESEARCH.md). Revisit when a Svelte release shrinks the runtime or further cuts create headroom; lift it per the "JS budget" section of docs/RUNBOOK.md.

## Known weaknesses carried forward

- The `shell` chunk group depends on an experimental rolldown API and on undocumented chunk-name ordering (19-04). Guard: the 404 page test in `a11y.spec.ts` on root and sub.
- After the grouping, nodes 0 and 1 total 902 B, inside the 1,024 B cross-check tolerance, so the cross-check alone would not catch an oracle that drops them (19-05). The unit fixture for criterion 2 still does.
- Headroom under the 58 KB line is 0.7 to 0.9 KB on the tightest route.
- The full configured E2E project was exercised in CI only, not locally.
