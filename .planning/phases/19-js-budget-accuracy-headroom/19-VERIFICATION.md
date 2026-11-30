# Phase 19 Verification (in progress)

Status: pre-flight recorded at HEAD 6adce7c. Checkpoints 1 to 3 (push, Dependabot PR, merge) and the final criteria evidence are still to be added after owner approval.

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
