# Phase 19 Verification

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
