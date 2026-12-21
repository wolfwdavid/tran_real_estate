# Phase 27 Dependabot log

Started 2026-12-19 by plan 27-10 (push batch 1: plans 27-01..27-09).

## Pre-push gate results

Run fresh from HEAD `7009649e` (35 commits ahead of origin/main), Node 24.18.0, pnpm 12.18.0, Windows.
Every command exited 0. No flaky re-runs were needed.

| Command | Exit | Result | Duration |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | lockfile up to date | 3s |
| `pnpm check` | 0 | | 22s |
| `pnpm lint` | 0 | prettier + eslint | 131s |
| `pnpm banned` | 0 | | 1s |
| `pnpm ui:guard` | 0 | | 1s |
| `pnpm fixtures:check` | 0 | | 2s |
| `pnpm hygiene:commits` | 0 | | 1s |
| `pnpm guard` | 0 | | 2s |
| `pnpm secrets:canary` | 0 | | 1s |
| `pnpm secrets:scan` | 0 | | 3s |
| `pnpm lint:workflows` | 0 | | 2s |
| `pnpm test:unit` | 0 | 431 files, 8768 tests passed, 0 failed | 135s |
| `pnpm build:root` | 0 | | 19s |
| `pnpm build:sub` | 0 | | 17s |
| `pnpm build:configured` | 0 | | 17s |
| `pnpm csp:assert` | 0 | all three builds | 1s |
| `pnpm seo:assert` | 0 | all three builds | 1s |
| `pnpm budget:assert` | 0 | root and configured builds both pass (12 gated routes within 60 KB) | 3s |
| `pnpm audit:deps` | 0 | No known vulnerabilities found | 1s |
| playwright `--project=root --workers=2 --fail-on-flaky-tests` | 0 | 1343 passed, 0 failed, 0 flaky | 819s |
| playwright `--project=sub --workers=2 --fail-on-flaky-tests` | 0 | 1322 passed, 17 skipped, 0 failed, 0 flaky | 891s |
| playwright `--project=configured --workers=2 --fail-on-flaky-tests` | 0 | 57 passed, 0 failed, 0 flaky | 27s |
| `pnpm ext:build` | 0 | | 4s |
| `pnpm ext:assert` | 0 | | 1s |
| `pnpm ext:test:browser` | 0 | 13 passed | 4s |
| `pnpm ext:e2e` | 0 | 7 passed | 6s |
| `node scripts/smoke.mjs --local --target root` | 0 | | 15s |
| `node scripts/smoke.mjs --local --target sub` | 0 | | 15s |
| `node scripts/smoke.mjs --local --target configured` | 0 | | 15s |

History grep over unpushed commit messages (claude, gemini, chatgpt, copilot, anthropic, co-authored-by, generated with): 0 matches.

## Unpushed commits (origin/main..HEAD, 35)

- 27 (planning): 83da6e8e research and validation strategy, a4fb5ee1 phase plan, 47c4568f owner budget rule decision
- 27-01 (budget oracle fails closed): d5e38870, 432eb1db, a9d5fbb1, 335606f3, 36964612
- 27-02 (tolerance 0, tracker-inclusive headroom): 4819a886, 71d73d25, ea11d0ee, 3cb4db93, 4ef6e147
- 27-03 (loadOnce helper): e834e700, adb4ec85, 80b5b601, 9eed4fb2
- 27-04 (budget headroom rule): bedcd8e2, 3d0e88a7, 7632de42, ca697d8c
- 27-05 (README routes pin): f91a7eed, 01d7be64, 7a78fd62
- 27-06 (ledger evidence rule): 409cf002, 368e731f
- 27-07 (FMR review code items): 0161a5ac, afbfd1f3, bef13d13
- 27-08 (FMR copy review items): 72b64da3, 39e5dc58, 902473c0
- 27-09 (record dispositions): 71e8fc72, 74330320, 7009649e

## Push and watch

Owner approved the push on 2026-12-20. `pnpm audit:deps` was clean immediately before each push.

| Push | HEAD | ci run | Result | live-smoke run | Deployed `version.json` |
| ---- | ---- | ------ | ------ | -------------- | ----------------------- |
| 1 | `25706822` | 50618153044 | failed at `pnpm test:unit` on root, sub and configured; deploy skipped | 50618805399 (skipped) | `33dd67fe` (unchanged) |
| 2 | `d7992400` | 50660604349 | passed on root, sub and configured; deploy succeeded | 50664035563 (passed) | `d7992400` |

Push 1 failed on one test, `evidence pointer rule > a real commit passes and a well-shaped missing one fails in a full clone` in `scripts/human-uat-ledger.test.ts`. The test stubbed `isShallow` to false but still called real `git cat-file`, and the ci build job checks out at depth 1, where commits `74c799e0` and `f1dd1607` do not exist. The local gate run could not see this because the local clone is full. The rule itself was already shallow-safe; only this test was not.

Fix: commit `d7992400` stubs the commit lookup in that test. It was checked against a real depth-1 clone (`GIT_DIR` pointed at a `git clone --depth 1` copy: 29 of 29 passed) and the full clone (29 of 29), and the scripts project passed 1,735 of 1,735. The owner approved the second push separately.

The hardened gate is on `main` and deployed, so the Dependabot plans (27-11 to 27-14) run on it.

## Plan 27-11: open PRs, ignore, closes

Re-listed read-only on 2026-12-20. The open Dependabot set is exactly #29, #25, #21, #13, #11: nothing new, nothing missing.

| PR  | Title                                                | Mergeable   | State    | Failing check                                    |
| --- | ---------------------------------------------------- | ----------- | -------- | ------------------------------------------------ |
| 29  | npm-minor-patch group, 22 updates                    | MERGEABLE   | CLEAN    | none (all green)                                 |
| 25  | actions/setup-node 7.1.0 to 7.2.0                    | MERGEABLE   | UNSTABLE | root job failed (run 48555860143)                |
| 21  | tailwind-variants 3.3.1 to 4.1.0                     | MERGEABLE   | UNSTABLE | root, sub, configured failed (run 46790248889)   |
| 13  | @sveltejs/adapter-static 3.0.10 to 3.0.11 (apps/web) | CONFLICTING | DIRTY    | root, sub, configured failed (run 43539794057)   |
| 11  | pnpm/action-setup 6.1.0 to 6.1.1                     | MERGEABLE   | CLEAN    | none (all green)                                 |

### #21 tailwind-variants 3.3.1 to 4.1.0: verified facts

- Failing step: `svelte-check` in apps/web. Log line: `apps/web check: Error: Object literal may only specify known properties, and 'twMergeConfig' does not exist in type 'TVConfig'. (ts)`, 3 errors in 3 files.
- main pins `tailwind-variants` 3.3.1 in apps/web/package.json. `twMergeConfig` is used in form-classes.ts, guide-buttons.ts and utils.ts under apps/web/src/lib. Taking v4 needs a code migration, not a lockfile bump.
- Action: major held in `.github/dependabot.yml` (commit 031eb305).

Drafted closing comment for #21:

> Closing: tailwind-variants 4 removes the `twMergeConfig` option, so `svelte-check` fails in apps/web (`'twMergeConfig' does not exist in type 'TVConfig'`, three call sites). The repo stays on 3.3.1. Semver-major updates of this package are now ignored in dependabot.yml; the upgrade will be done as a planned migration.

### #13 adapter-static 3.0.10 to 3.0.11: verified facts

- Failing step: install. Log: `ERR_PNPM_OUTDATED_LOCKFILE ... @sveltejs/adapter-static (lockfile: 3.0.10, manifest: 3.0.11)`. The PR changed only apps/web/package.json, not the lockfile.
- It is also CONFLICTING/DIRTY. main already has `@sveltejs/adapter-static` 4.0.1 (Phase 16), so the PR targets a superseded 3.x line.
- No ignore added: the repo is already on 4.x and Dependabot will not propose a downgrade.

Drafted closing comment for #13:

> Closing as obsolete: this repository is already on @sveltejs/adapter-static 4.0.1 (SvelteKit 3), so a 3.0.11 patch no longer applies. The PR also conflicts with main and its install step failed on an outdated lockfile.

### Commits

- 031eb305: tailwind-variants major ignore (dependabot.yml, supply-chain.test.ts pin and comment, RUNBOOK Dependabot policy, which runbook.test.ts requires to name every ignored package).
- b8f109f6: Phase 19 IN-03, one-line regex assertion, mutation-checked. The 19-REVIEW.md disposition is updated.

### Checks

Scripts project 1,735 of 1,735 passed. `pnpm lint` exit 0 (1 pre-existing eslint warning, none in files touched here). `pnpm lint:workflows` exit 0 with no output: it really lints. `.tools/actionlint.exe` (1.7.12, the pinned version) exists, and `scripts/actionlint.mjs` exits 1 with an install hint if no binary resolves, so silence means zero findings, not a skip. `dependabot.yml` is not a workflow file and is not covered by it.

## Closes (plan 27-11)

The owner approved each close separately on 2026-12-20. Both were closed with the comments drafted above.

| PR | Action | When (UTC) | Reason |
| -- | ------ | ---------- | ------ |
| #21 | closed | 2026-12-20T19:23:09Z | tailwind-variants 4 removes `twMergeConfig`; `svelte-check` fails at three call sites; majors now ignored (`031eb305`) |
| #13 | closed | 2026-12-20T19:23:12Z | obsolete: the repo is on adapter-static 4.0.1; the PR conflicts with main |

Open after this plan: #29, #25, #11.

## Push 3 (plans 27-10 and 27-11 records, tailwind-variants hold)

Owner asked for the push on 2026-12-20. `pnpm audit:deps` clean and the scripts project 1,735 of 1,735 before it.

| HEAD | ci run | Result | live-smoke run | Deployed `version.json` |
| ---- | ------ | ------ | -------------- | ----------------------- |
| `a85ee332` | 50670445138 | passed on root, sub and configured; deploy succeeded | 50673315683: attempt 1 failed 1 of 91, attempt 2 passed 91 of 91 | `a85ee332` |

The first live-smoke attempt failed one test, `tests/smoke/pwa.smoke.ts:13` ("the service worker precache did not install", 20 s timeout), right after the deploy. A direct check of the live site then returned 200 for `service-worker.js` and all 341 precached assets, the push changed no app code, and a re-run of the failed job against the same deployed build passed 91 of 91. Read as post-deploy timing, not a regression. It is the second time a chained smoke has needed a re-run right after a deploy (see the CDN-429 note in PROJECT.md); the precache wait is a candidate for hardening.

## PR #11: pnpm/action-setup 6.1.0 to 6.1.1 (plan 27-12)

| Step | Fact |
| ---- | ---- |
| Diff | one `uses:` line in each of `ci.yml`, `extension-release.yml`, `live-smoke.yml` |
| Pinned SHA | `73e46992e05b19abd31f2f3c20e0e7370d762115`; upstream annotated tag `v6.1.1` dereferences to the same commit |
| Stale checks | the green run before the rebase was on base `6df24934` (2026-11-17) and was not counted |
| Rebase | owner approved; `@dependabot rebase` posted; new head `9267a760` on base `d7992400` |
| Fresh ci | run 50669421336 passed on root, sub and configured |
| Gap accepted | main moved to `a85ee332` before the merge (dependabot.yml, a RUNBOOK paragraph, two script tests); owner chose to merge without a second rebase |
| Merge | owner approved; squash-merged at head `9267a760` as `1c418eea`, 2026-12-20T20:09:01Z |
| Post-merge ci | run 50673910613 passed; deploy succeeded |
| Post-merge live-smoke | run 50677208658 passed |
| Deployed | `version.json` = `1c418eea` |

## PR #25: actions/setup-node 7.1.0 to 7.2.0 (plan 27-13)

| Step | Fact |
| ---- | ---- |
| Diff | four `uses:` lines across `ci.yml`, `extension-release.yml`, `live-smoke.yml` |
| Pinned SHA | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`; upstream tag `v7.2.0` points to the same commit |
| Earlier red check | run 48555860143 (2026-12-10) failed only at `pnpm audit:deps` on the root job; the audit has been clean on main since, so it was not caused by this change |
| Rebase | owner approved a rebase after #11; Dependabot had already rebased the branch itself to head `4c3366ba` on base `1c418eea` and answered that the PR was up to date, so the comment was redundant |
| Fresh ci | run 50674138332 passed on root, sub and configured, on a base equal to main |
| Merge | owner approved; squash-merged at head `4c3366ba` as `2684f4cb`, 2026-12-20T22:07:20Z |
| Post-merge ci | run 50686390068 passed; deploy succeeded |
| Post-merge live-smoke | run 50688851793 passed |
| Deployed | `version.json` = `2684f4cb` |

## PR #29: npm-minor-patch group, 22 updates (plan 27-14)

Handled whole (D-02). Svelte stays at 5.58.0 (D-05).

| Step | Fact |
| ---- | ---- |
| Diff | `package.json`, `apps/web/package.json`, `apps/extension/package.json`, `pnpm-lock.yaml`; 22 minor and patch bumps including `@sveltejs/kit` 3.4.1 to 3.5.3, `vite` 8.4.0 to 8.4.4, `@playwright/test` 1.65.1 to 1.66.0, `bits-ui` 2.22.0 to 2.24.1, `layerchart` 2.13.0 to 2.17.0, `@lucide/svelte` 1.82.0 to 1.94.0 |
| Svelte hold | installed `svelte@5.58.0`; no lockfile line past it; no peer-dependency warnings |
| Local measurement | PR head `124151e8` merged with main `2684f4cb` in a throwaway worktree (clean merge, workflow files only): three builds, `budget:assert`, `csp:assert`, `seo:assert`, `check`, `lint`, `banned`, `ui:guard`, `audit:deps` all exit 0 |
| Unit tests in the worktree | 8,386 passed, 2 failed (`commit-hygiene.test.ts`, `precommit.test.ts`): both look for `.git/hooks`, which a worktree does not have. ci's unit step passed on all three builds |
| Bundle size | every gated route 95 to 134 B smaller than main. Configured `tools/affordability/`: page code 59,060 B (was 59,160), tracker 842 B, margin to the headroom line 332 B (was 232), margin to 60 KB with the tracker 1,538 B |
| Browser cross-check | budget-transfer specs on `root` and `configured`: 13 passed each, 0 B diff on all 11 routes, on Playwright 1.66.0 |
| Rebase | owner approved; `@dependabot rebase` posted 2026-12-20T22:47:53Z; Dependabot did not act in 40 minutes. Owner then chose "update the branch": `gh pr update-branch 29` produced head `e70b7abe` (parents `124151e8`, `2684f4cb`) |
| Fresh ci | run 50709884058 passed on root, sub and configured, on exactly the tree that landed |
| Merge | owner approved; squash-merged at head `e70b7abe` as `ae17e500`, 2026-12-21T02:46:16Z |
| Post-merge ci | run 50716552991 passed; deploy succeeded |
| Post-merge live-smoke | run 50719257819 passed |
| Deployed | `version.json` = `ae17e500` |

## Final disposition (DEBT-15)

Every Dependabot PR open at phase start (D-01) is decided, each on fresh gate runs and with its own owner approval (D-04).

| PR | Change | Disposition | Commit or reason |
| -- | ------ | ----------- | ---------------- |
| #23 | npm-minor-patch group, 2 updates | closed before the phase, 2026-12-10 | superseded by #29 |
| #21 | tailwind-variants 3.3.1 to 4.1.0 | closed 2026-12-20 | v4 removes `twMergeConfig`; majors now ignored (`031eb305`) |
| #13 | adapter-static 3.0.10 to 3.0.11 | closed 2026-12-20 | obsolete: the repo is on 4.0.1 |
| #11 | pnpm/action-setup 6.1.0 to 6.1.1 | merged 2026-12-20 | `1c418eea` |
| #25 | actions/setup-node 7.1.0 to 7.2.0 | merged 2026-12-20 | `2684f4cb` |
| #29 | npm-minor-patch group, 22 updates | merged 2026-12-21 | `ae17e500` |

Opened during the phase and not part of it (D-01): #30, `actions/upload-pages-artifact` 5.0.0 to 5.0.1.

Not gated and worth a decision later: `index.html` is reported-only. On the configured build it is 60,433 B of page code, over the 59,392 B headroom line, and 61,275 B with the tracker, 165 B under 60 KB. The same was true on main before #29 (about 98 B larger).

