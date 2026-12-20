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
