# Runbook: Tran Real Estate Tools on GitHub Pages

The site is `https://wolfwdavid.github.io/tran_real_estate/`, a project site served from the
`wolfwdavid/tran_real_estate` repository. Every push to `main` runs the `ci` workflow; its `deploy`
job publishes the root build to Pages, and the `live-smoke` workflow then checks the deployed commit
read-only. This document is how the owner operates that loop: redeploy, roll back, read a smoke
result, run the suites, and keep the repository variables and dependency policy straight.

Each section is self-contained. Commands are for Git Bash on the development machine with the
`gh` CLI signed in as the repository owner.

## Variables

Repository variables (Settings > Secrets and variables > Actions > Variables). None is a secret;
all are public once deployed. Set them from Git Bash with
`MSYS_NO_PATHCONV=1 gh variable set <NAME> --repo wolfwdavid/tran_real_estate --body "<value>"`;
the `MSYS_NO_PATHCONV=1` prefix stops Git Bash from rewriting a value that starts with `/`
(`BASE_PATH`) into a Windows path.

| Variable                      | Example value                  | Read by                                                                                                                       |
| ----------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `PAGES_ENABLED`               | `true`                         | `ci` deploy gate (Upload Pages artifact step and the `deploy` job); `live-smoke` job gate. Unset or anything but `true` = off |
| `PUBLIC_SITE_URL`             | `https://wolfwdavid.github.io` | Origin only, no path. Every `ci` leg's env (root, sub, configured); `live-smoke`; `extension-release`                         |
| `BASE_PATH`                   | `/tran_real_estate`            | `ci` root leg only (the deploy build); `live-smoke`; `extension-release`                                                      |
| `PUBLIC_ANALYTICS_HOST`       | `https://gateway.umami.is`     | `ci` root leg; `live-smoke` (the smoke's beacon budget). Empty = analytics off                                                |
| `PUBLIC_ANALYTICS_WEBSITE_ID` | `<Umami website id>`           | `ci` root leg only                                                                                                            |
| `PUBLIC_WEB3FORMS_KEY`        | `<Web3Forms access key>`       | `ci` root leg only                                                                                                            |
| `PUBLIC_CONTACT_EMAIL`        | `<contact address>`            | `ci` root leg only                                                                                                            |
| `EXTENSION_RELEASES_ENABLED`  | `true`                         | `extension-release` only                                                                                                      |

The sub-path and configured legs of `ci` ignore the owner values on purpose: they test the build
shape, not the owner's accounts. Changing a variable deploys nothing by itself; redeploy afterwards.

## Redeploy

A redeploy is an empty commit pushed to `main`:

```bash
git switch main && git pull --ff-only
git commit --allow-empty -m "chore: redeploy"
git push
```

Then watch the three runs for that commit (`ci`, its `deploy` job, then `live-smoke`):

```bash
gh run list --repo wolfwdavid/tran_real_estate --workflow ci.yml --limit 5
gh run list --repo wolfwdavid/tran_real_estate --workflow live-smoke.yml --limit 5
```

A `workflow_dispatch` of `ci` (the "Run workflow" button) deploys nothing: the deploy gate requires
a push event on `main` with `PAGES_ENABLED=true`. Use the empty commit.

## Roll back

Preferred: revert the bad commit and push. The revert goes through the full `ci` run, so the
rollback is tested like any other deploy.

```bash
git revert <bad-sha>
git push
```

Then watch `ci`, its `deploy` job and `live-smoke` on the revert commit, exactly as for a
redeploy.

A multi-commit migration (the SvelteKit 3 push spans plans 16-05 to 16-10, about 30 commits) is
NOT undone by a single `git revert <bad-sha>`; that would leave the site half migrated. Record the
first and last commit of the migration (for Kit: KIT_FIRST_SHA from `16-05-SUMMARY.md` and the HEAD
that was pushed, recorded in `16-10-SUMMARY.md`) and revert the whole range:

```bash
git revert --no-commit <first-sha>^..<last-sha>
git restore --source=HEAD --staged --worktree -- .planning   # only if the range holds phase-summary commits
pnpm install --frozen-lockfile
pnpm verify
git commit -m "revert: roll back <migration name>"
```

Push only with the owner's approval, then watch `ci` and `live-smoke` as above.

The revert is the path when the fix must stay, or when the artifact of the last good run has
expired. It deploys a new SHA. When the site must go back to the old commit at once, and keep that
commit's SHA, use the deploy-only re-run below. A rollback or a roll forward needs the owner's
approval.

### Fast rollback: re-run only the deploy job

Take a previous `ci` run on `main` and re-run only its `deploy` job. That republishes the
`github-pages` artifact the run already built and tested, with no rebuild and no new commit.

A run qualifies only if all of these hold:

- it is a `ci` run triggered by a push to `main` (not a pull request, not a `workflow_dispatch`);
- it concluded `success` and its `deploy` job succeeded (a green run with `PAGES_ENABLED` off or a
  run that skipped the Pages upload has nothing to republish);
- its `github-pages` artifact has not expired: 7 days for runs built after the retention change of
  2026-12-08 (`retention-days: 7` on the upload), 1 day for older runs (the action default).

```bash
gh run list --repo wolfwdavid/tran_real_estate --workflow ci.yml --branch main --event push --status success --limit 10
gh api repos/wolfwdavid/tran_real_estate/actions/runs/<run-id>/artifacts --jq '.artifacts[] | "\(.name) expired=\(.expired) expires \(.expires_at)"'
gh run view <run-id> --repo wolfwdavid/tran_real_estate --json jobs --jq '.jobs[] | [.name, .databaseId, .conclusion] | @tsv'
gh run rerun <run-id> --repo wolfwdavid/tran_real_estate --job <deploy-job-id>
```

The `github-pages` artifact must show `expired=false`, and the `deploy` job must show `success`. The
same works from the Actions page: open that run, then the `deploy` job, then Re-run job. If no run
qualifies, use the revert path above. Re-runs use the original actor's privileges.

Each re-run creates a new attempt with a new deploy job id. The id to pass to `--job` is
the deploy job id of the attempt being re-run; the id of the original attempt keeps working.

A failed `gh run rerun` with a 5xx changes nothing (the drill got `failed to get job: HTTP 502`):
the run stays at its attempt number and the live site does not change. Check the run's attempt
number, then retry once. A second failure is a stop, not a loop.

Then check the result, in this order:

1. `_app/version.json` on the live site reports the rolled-back SHA:

   ```bash
   curl -s -H 'Cache-Control: no-cache' "https://wolfwdavid.github.io/tran_real_estate/_app/version.json?_=$(date +%s)"
   ```

   This is the request `scripts/smoke.mjs` polls with. The `?_=` query only defeats a browser or
   proxy cache; the Pages CDN ignores it (see the CDN note under Read a live-smoke result) and
   serves `max-age=600`, so a stale SHA can persist for up to 10 minutes after the deploy. Repeat
   the check until it reports the rolled-back SHA or 10 minutes have passed since the deploy job
   finished; only then treat it as failed.

2. The chained `live-smoke` for that run is green and not superseded. Read its log: a superseded
   result is exit 0 with a `::notice::` and no tests run, and a superseded result is not proof.
   A re-run of `ci` does chain `live-smoke`, with the old SHA as the expected version
   (`SMOKE_EXPECT_VERSION` in its log). `gh run list` shows that live-smoke run's head SHA as the
   default-branch tip, not the SHA under test; the expected version in the log is what proves which
   commit was tested.
3. A superseded result during a rollback means the origin now serves a commit ahead of the
   rolled-back one: a newer deploy replaced the rollback. Do nothing else first. Re-check step 1 and
   the Actions page for the push or re-run that deployed, and decide from that.
4. Fallback only, when the chained run is missing: dispatch `live-smoke` by hand with BOTH inputs.
   Without `expect_version` it waits for the default-branch tip, which is the bad build, and ends in
   exit 3 after 10 minutes.

   ```bash
   gh workflow run live-smoke.yml --repo wolfwdavid/tran_real_estate -f base_url=https://wolfwdavid.github.io/tran_real_estate/ -f expect_version=<rolled-back-sha>
   ```

   A dispatch checks out the default-branch tip, so it runs the tip's smoke suite against the old
   build. A spec added after the old build can fail for that reason alone; read the failure before
   treating it as a regression. A dispatch is never superseded.

### Safety rules

- Do the rollback only when no other `ci` run is queued or running on `main`. The re-run joins the
  `ci` concurrency group, a newer push cancels or collides with it, and a newer `live-smoke` goes
  red with exit 3 while an older SHA is served.
- Never leave the old build live unintentionally. Decide at the start whether the rollback is
  temporary (roll forward) or permanent (revert and push).
- Roll forward only after the rollback's smoke has concluded: re-run the `deploy` job of the newest
  green `ci` run inside its 7 days (or push), then repeat the two checks above for that SHA.

### What is not a rollback

**Re-run all jobs** (Actions > the run) is a last resort for a run older than 7 days, possible up
to 30 days after the run; it rebuilds from scratch (about 20 to 27 minutes), does
not redeploy the tested artifact, and re-runs `pnpm audit:deps` against today's advisory database,
so it can fail on an advisory published after the original run, for reasons unrelated to the build.

A `workflow_dispatch` of `ci` never deploys: the deploy job requires a push event on `main`.

The procedure was drilled once; the record follows.

### Rollback drill

Run on 2026-12-09 (UTC, just after midnight; the local working day was 2026-12-08), against the live
origin, with the owner's approval for each live step. Pre-flight before each step: no run queued or
in progress on `main`, and the live `_app/version.json` was the newer SHA. Push 2 was docs-only, so
both builds serve identical site content.

- **Date:** 2026-12-09 (UTC)
- **Rolled back to (SHA):** `4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a`
- **Rolled forward to (SHA):** `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3`
- **Rollback ci run:** `48185498606` (attempt 2 at 01:48:24; Pages artifact created 2026-12-08T23:46:15Z)
- **Rollback deploy job:** `147914490814` (original attempt; the re-run attempt's job is `147976335069`, 01:48:24 to 01:48:33, 9 s)
- **Rollback live-smoke run:** `48207933492` (chained by the re-run, event `workflow_run`, success at about 01:50:21; log shows `SMOKE_EXPECT_VERSION` = `4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a`, 84 passed, not superseded, no 429)
- **Roll-forward ci run:** `48192295287` (attempt 2 at 01:54:02)
- **Roll-forward deploy job:** `147935344885` (original attempt; the re-run attempt's job is `147978925658`, 01:54:02 to 01:54:19)
- **Roll-forward live-smoke run:** `48208706381` (chained, created 01:54:22, success at about 01:55:49; `SMOKE_EXPECT_VERSION` = `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3`, 84 passed)
- **Time the old build was live:** 5 minutes 46 seconds (01:48:33 to 01:54:19). The site ended on the newer SHA with a green live smoke.
- **Deviations:** the first rollback attempt at 01:47:07 failed with `failed to get job: HTTP 502: Server Error` from the GitHub API; the run stayed at attempt 1 and the live site did not change; the same command succeeded at 01:48:17. The re-run chained `live-smoke` on its own (the 21-06 text left that open), so no manual dispatch was needed. The rollback was confirmed by the live `_app/version.json` (cache-busted) reporting the old SHA at 01:49:08, its first check after the deploy. The steps above were corrected for these points: the transient-failure rule, the chaining answer, the `gh run list` head-SHA caveat, and the per-attempt deploy job id.

## Read a live-smoke result

`live-smoke` runs after every completed `ci` run on `main`. Find the run for a commit:

```bash
gh run list --repo wolfwdavid/tran_real_estate --workflow live-smoke.yml --limit 5
gh run view <run-id> --repo wolfwdavid/tran_real_estate --log-failed
```

The run page summary carries the Playwright `github` reporter annotations (one per failed test).
On failure the run uploads the artifact `live-smoke-traces` (kept 14 days):

```bash
gh run download <run-id> --repo wolfwdavid/tran_real_estate --name live-smoke-traces
pnpm --filter web exec playwright show-trace <trace.zip>
```

Exit codes of `scripts/smoke.mjs` (the step's exit code is the job's):

| Code | Meaning                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | ok                                                                                                                                                                                                                                |
| 1    | suite failed: a read-only contract broke on the deployed site; open the traces                                                                                                                                                    |
| 2    | precondition: the env gate rejected the run (URL, SHA or analytics host malformed, or a variable unset); fix the variables, redeploy. Also a 429 on any smoke request (Pages CDN rate-limited): re-dispatch once, never in a loop |
| 3    | version not propagated: `_app/version.json` never reported the deployed SHA within 10 minutes; the deploy failed or the CDN did not pick it up                                                                                    |
| 4    | over the 5-minute budget (local three-target mode only; the remote run has no budget)                                                                                                                                             |

Exit 2 for a 429 covers every request the suite makes: a page navigation, a sub-resource of a page,
the service worker install and an API-context request (the seo, csp, version and routing specs and
the manifest read). A failed suite with any logged 429 exits 2, not 1. A passing suite is never
relabelled.

Superseded: a run can also exit 0 without running the suite. When two pushes land close together,
the origin may already serve the second commit when the first commit's chained run starts. If the
served commit is ahead of the expected one (GitHub's compare API answers `ahead`), the run ends
green with a `::notice::smoke: <sha> superseded by <sha>` line and no test counts, because the
newer commit's own chained run judges the site.

- It is only possible for chained runs (the run event is `workflow_run`, with the repository and
  the read-only token present). A `workflow_dispatch` run or a local run is never superseded and
  keeps the red path.
- Every other state fails closed: a served commit that is behind, diverged or identical, a compare
  lookup that fails (non-200, not JSON, network error, 401 or 403), or a version that is not a
  40-character SHA stays red (exit 3 from the poll, exit 1 or 2 after a failed suite). A compare
  failure never produces this outcome.
- A superseded run is not evidence that the suite passed. Read the newer commit's run, and never
  count a superseded run toward the three-run proof.
- Drilled once on 2026-11-28: re-running chained run 45464746530 (head `e9fbb74`) while the site
  served `dac9e51` ended green as attempt 2 with the notice and no tests run.

A skipped run means Pages is off (`PAGES_ENABLED` is not `true`) or the `ci` run it followed was
not a green push to `main`; nothing was deployed, so there was nothing to smoke.

Dispatch a smoke by hand (it targets the live origin and still requires `PAGES_ENABLED=true`). This form
expects the default-branch tip and is for a current deploy only; after a rollback it ends in exit 3, so
use the two-input form under Fast rollback:

```bash
gh workflow run live-smoke.yml --repo wolfwdavid/tran_real_estate -f base_url=https://wolfwdavid.github.io/tran_real_estate/
```

CDN note: the Pages CDN ignores the `?_=` cache-busting query, so the smoke's 10-minute poll relies
on GitHub purging the CDN on deploy. Never raise the poll or add retries; measure instead. Each
green run logs `smoke: <sha> live at <url> after <n> s`, and those seconds are the fact to record.

### Live smoke request volume

GitHub Pages rate-limits by request volume and publishes no rate-limit figure. The first 429 was
observed after roughly 3.7k to 4k requests, and the threshold varied between runs, so the suite is
kept well below that. The live suite stays under 1600 requests per run.

Requests per run on the root build, measured at build `2aeff6b72877f89c35444e4e31a6335ab8e924a5`
(the before column at `8f4541ced2fd2e473d19b0f88e38a43352a20b08`, the suite as it was before the
cut):

| Spec           | Before    | After     | Live sample note                                                                                                               |
| -------------- | --------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| third-party    | 3,337     | 576       | 9 page loads live (one per route group); 47 loads locally (3,073 requests at 1aa52b4; 3,337 was 44 loads at the table's build) |
| pwa            | 841       | 421       | one shared service worker install; hashed-asset statuses read from the cache                                                   |
| assets         | 742       | 0         | spec removed; its check moved into pwa                                                                                         |
| seo            | 504       | 19        | share tags read from prerendered HTML, no page loads                                                                           |
| routing        | 225       | 225       | unchanged; varies by a few requests between runs                                                                               |
| a11y           | 177       | 177       | unchanged                                                                                                                      |
| csp            | 45        | 45        | unchanged                                                                                                                      |
| analytics      | 38        | 38        | unchanged                                                                                                                      |
| extension-link | 33        | 33        | unchanged                                                                                                                      |
| version        | 1         | 1         | unchanged                                                                                                                      |
| **Total**      | **5,939** | **1,535** | before is the full-suite run (the rows sum to 5,943); after is the live projection                                             |

- **The live figure is a projection.** 1,535 is arithmetic over local emulator measurements; no
  live run counts requests, so the live evidence is the proof runs below finishing with no 429
  (owner accepted this 2026-11-28). A live run lists 84 tests; the local run keeps every route, with
  119 tests in 9 spec files and 4,294 requests on the root target.
- **How it was measured.** The Pages emulator (`scripts/serve-pages.mjs`) counts GET and HEAD
  requests when the environment variable `SERVE_PAGES_COUNT_FILE` names a file. Run
  `pnpm smoke:local --target root -- tests/smoke/<spec>.smoke.ts` once per spec and subtract the
  orchestrator's one `version.json` poll. Give the file as a Windows-style absolute path
  (`$(pwd -W)/...` in Git Bash). An empty or missing count file is a failed measurement to redo,
  never zero.
- **The three levers.** A 9-route third-party sample live (one per route group) and 47 locally;
  one shared service worker install; share tags read from HTML.
- **A fourth lever** is `workers: 1` in the smoke config, only if a 429 still appears.
- **Changing the ceiling** means re-measuring, then updating this table and `LIVE_REQUEST_CEILING`
  in `scripts/smoke.mjs` together; `scripts/runbook.test.ts` compares the two.

#### Proof runs (SMOKE-07)

A run counts as proof only if its event is `workflow_run`, its head SHA equals the pushed SHA, it
concluded success with zero failed tests and no 429, and retries is 0.

- Run 1: push `e9fbb74`, ci 45461083565, live-smoke run 45464746530 (2026-11-24): 84 passed, 0
  failed, no 429, 22.9 s
- Run 2: push `5a68c3f`, ci 45471276622, live-smoke run 45474914496 (2026-11-24): 84 passed, 0
  failed, no 429, 18.3 s
- Run 3: push `dac9e51`, ci 45538752507, live-smoke run 45541492177 (2026-11-25): 84 passed, 0
  failed, no 429, 18.2 s

## Run the suites locally

Known-good worker counts. The development machine has 16 logical CPUs; CI runs on `ubuntu-24.04`
with 4 vCPUs.

| Suite         | Command                                                             | Workers and retries                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitest        | `pnpm test:unit`                                                    | Root `vitest.config.ts`. Parallel lane: web, core, brand, scripts, web-browser, extension. Then the serial lane: core-serial, web-serial, web-browser-serial, scripts-serial, one file at a time (`tooling/vitest/lanes.ts` lists each file and why). `maxWorkers`: `MAX_WORKERS = process.env.CI ? 3 : 8` (CI 93.7-108.2 s; dev 124.3 s, 2026-11-09). Setting VITEST_MAX_WORKERS fails the run on purpose (it would disable the serial lane). `--project scripts` does not select `scripts-serial`; name both |
| Web E2E       | `pnpm --filter web exec playwright test --project=root --workers=4` | `apps/web/playwright.config.ts`: `workers: process.env.CI ? 2 : 4` (CI log: "using 2 workers"; dev 4, since 8 gave six 30 s timeouts on 10-23). Retries: CI 1, local 0, with `failOnFlakyTests` in CI and `--fail-on-flaky-tests` in `ci.yml`: a test that passes only on retry fails the job                                                                                                                                                                                                                  |
| Smoke         | `pnpm smoke:local`                                                  | `apps/web/playwright.smoke.config.ts`: `workers: process.env.CI ? 2 : 4`, retries 0, `failOnFlakyTests`, `globalTimeout` 300 s                                                                                                                                                                                                                                                                                                                                                                                 |
| Extension E2E | `pnpm ext:e2e`                                                      | `apps/extension/playwright.config.ts`: `workers: 1`, timeout 60 s, CI retries 1, `failOnFlakyTests` in CI                                                                                                                                                                                                                                                                                                                                                                                                      |
| Everything    | `pnpm verify`                                                       | The full local gate (check, lint, unit, the three builds, oracles, E2E, smoke, audits, the commit-hygiene history check `hygiene:commits`, workflow lint `lint:workflows`, extension). CI runs the same smoke (`smoke:local`, per matrix leg in the quality job) and workflow lint (actionlint, hygiene job) before deploy                                                                                                                                                                                     |

To build and test the deploy shape (root build under the base path) set the knob first, in Git
Bash with path conversion off:

```bash
MSYS_NO_PATHCONV=1 BASE_PATH=/tran_real_estate pnpm build:root
MSYS_NO_PATHCONV=1 BASE_PATH=/tran_real_estate pnpm --filter web exec playwright test --project=root --workers=4
MSYS_NO_PATHCONV=1 BASE_PATH=/tran_real_estate pnpm smoke:local --target root
```

## Fresh-profile rule

Check the live site in a new InPrivate (Edge) or Incognito (Chrome) window after every redeploy,
never in a profile that has visited the site before. Two caches stand in the way of an ordinary
window: Pages sends `Cache-Control: max-age=600` on HTML, and the service worker is cache-first and
never skips waiting, so a used profile keeps serving the previous build's HTML and CSP for a while.

## Dependabot policy

`.github/dependabot.yml` ignores semver-major updates of exactly these packages until Phase 16 finishes:
`pnpm` and `@types/node`. The `@sveltejs/kit`, `@sveltejs/adapter-static`, `vitest`, `@vitest/*` and
`vitest-browser-svelte` majors were released after Kit 3 and Vitest 5 landed. The `@types/node` entry is owner
decision B (Phase 13), re-evaluated in Phase 14/16. If a major PR for one of these is open from
before the ignore list landed, close it by hand with a comment naming Phase 16.

`tailwind-variants` majors are also ignored (plan 27-11): v4 removes the `twMergeConfig` option that three call sites in
`apps/web/src/lib` use, so the major needs a code migration first.

`svelte` is also held at 5.58.0 or lower (`versions: ['>=5.58.1']`, Phase 19 D-01): 5.58.1 and later add about
3.9 KB gzip to every route (measured in `19-RESEARCH.md`) and the JS budget has no room for it. See
[JS budget](#js-budget) for how to lift the hold.

Weekly minor/patch updates arrive as one grouped PR. Review it through the `pnpm audit` gate and a
green `ci` run; it is never merged blind. `pnpm-lock.yaml` has two YAML documents since pnpm 12
(a boot document, then the project document); Dependabot's handling of that shape was fixed
upstream on 2026-11-03, and the dependency graph under Insights is checked after each lockfile
change. A `github-actions` PR (an action pin bump) is merged only
when its own CI is green: the workflow gate tests compare the pins across all workflows, so a bump
that lands in one workflow and not another turns red by design and the PR needs a hand edit.

### JS budget

`pnpm budget:assert` (`scripts/assert-budget.mjs`) gates twelve routes at 60 KB gzip of initial JS:
the tools hub, the four calculators, the Fair Housing checker, the three audience pages, feedback,
trust and extension. The hard limit is unchanged. It counts the Kit 3 boot closure: the root
layout (node 0), the root error node (node 1), the boot script's `node_ids`, and the static-import
closure of every counted file. Dynamic imports are not counted. Anything the root `+error.svelte`
imports therefore ships on every page.

- **Browser cross-check.** `apps/web/tests/e2e/budget-transfer.spec.ts` and
  `budget-transfer.configured.spec.ts` (helper `helpers/js-transfer.ts`) compare the oracle with the
  JS Chromium actually transfers, exactly (tolerance 0), on every route in `CROSS_CHECK_ROUTES` (all
  gated routes except `CROSS_CHECK_EXEMPT`, currently the Fair Housing checker). Two rules apply to every gated route (owner decision D-06, 2026-12-19): (a) page code, the oracle figure with the tracker excluded, must be at or under the 58 KB headroom line (limit minus 2,048 B); (b) page code plus the analytics tracker chunk must be at or under the 60 KB limit. `pnpm budget:assert` enforces both in Node and the specs repeat them in the browser through the same `routeLimitErrors` function. The tracker chunk is the one named allowance the oracle itself does not count, and it is capped on its own at 1,024 B gz. The analytics-on build (`apps/web/build-configured`) must ship exactly one tracker chunk: `--expect-tracker` makes a missing one an error, and more than one matching chunk is an error for every build.
- **The Fair Housing checker's lazy island.** The 60 KB budget covers the initial shell only. The
  checker loads its island (the island chunk plus the phrase list, check engine and icon chunks it
  imports) from `onMount`, a dynamic import the oracle does not count. That is why
  `tools/fair-housing-checker/` is the one gated route left out of the browser cross-check: the
  browser transfers the island, the oracle does not count it, and the exact comparison would fail.
  `apps/web/tests/e2e/fair-housing-checker.spec.ts` gates the route in the browser instead: initial
  shell at most 58 KB gz, island plus its chunks at most 12 KB gz, 72 KB gz in total (owner
  decision, 2026-12-09). The tracker chunk is counted in neither figure.
- **Headroom is thin.** Point-in-time figures, 2026-12-02 (oracle only, before the tracker chunk was measured), after the Vite 8.4.0 and SvelteKit 3.4.1 bump: the tightest gated route is `tools/affordability/` on both builds, 57.1 KB on the root build
  and 57.3 KB on the configured build. Rerun `pnpm build:root && pnpm build:configured && pnpm
budget:assert` for current numbers.
- **The `shell` chunk group.** `apps/web/vite.config.ts` has a rolldown `codeSplitting` group
  (`shell`) that exists for this headroom, with Kit's payload module cut into its own `kit-payload`
  chunk. The API is experimental and the fix depends on chunk-name ordering: if the payload module is
  merged into `shell`, every error page reloads in a loop. On any Vite, rolldown or SvelteKit bump,
  run `pnpm budget:assert`, the two budget-transfer specs, and the "axe on the 404 page" test in
  `a11y.spec.ts` on the root and sub projects, and check that `entry/start.*.js` imports the payload
  chunk separately. Root cause: `.planning/debug/resolved/shell-group-404-reload-loop.md`.
- **Lifting the Svelte hold.** Remeasure with the two budget-transfer specs, then update the
  Dependabot ignore in `.github/dependabot.yml` and its test, `scripts/dependabot-config.test.ts`,
  in the same commit.
- **Audit overrides.** `pnpm-workspace.yaml` has an `overrides` block for `cross-spawn` and `ws`
  (dev-toolchain transitives flagged by `pnpm audit`, merged 2026-12-02). It must stay above the
  `audit:` block, because `scripts/supply-chain.test.ts` appends to the end of the file and expects
  the audit ignore list to be last. Drop each override once its parent ships the patched range.

## Analytics: synthetic pageviews

Every smoke spec runs with Global Privacy Control on, except one: the GPC-off analytics spec sends
at most one synthetic `/` pageview per smoke run, from the smoke's Chromium (Umami may drop it as a
bot). Read dashboard counts as a lower bound, and expect up to one extra `/` view per deploy.

## Launch proof screenshots

The launch-proof bundle is generated, not hand-captured. From the deployed site:

```bash
pnpm --filter web exec node tests/smoke/proof-shots.mjs --base-url https://wolfwdavid.github.io/tran_real_estate/ --out ../../docs/launch-proof/<YYYY-MM-DD>
```

It writes five viewport screenshots (landing, renter, deep-route refresh, 404, `version.json`) and
`checks.json` with the HTTP facts (status codes, redirect `Location` headers, the deployed SHA).
The script sends `Sec-GPC: 1` and sets the navigator flag, so proof shots never count as pageviews.
It exits non-zero if a fact misses its expected value or the bundle exceeds 5 MB.

Dashboard screenshots (Actions, Pages settings, Umami) are the one hand-captured part: redact e-mail
addresses and account details from them before committing, and keep the whole bundle under 5 MB.

## Release the extension

The `extension-release` workflow needs the extension variable set to true and the release commit on
`main`. It never publishes: a tag push creates a draft and a manual run creates nothing.

1. Dry run: `gh workflow run extension-release.yml --ref main`, then `gh run watch`. It builds,
   asserts, probes and checksums; `gh release list` must show no new release.
2. Read the job summary: zip name, size, entry count and the `SHA256SUMS.txt` lines.
3. Tag `ext-v<version>` (equal to `apps/extension/package.json`) and push the tag. The workflow
   creates a draft release with the zip, `SHA256SUMS.txt` and the CHANGELOG notes.
4. Verify the draft: `gh release download ext-v0.1.0 --repo wolfwdavid/tran_real_estate --dir <empty folder>`,
   then `sha256sum -c SHA256SUMS.txt` in that folder (PowerShell:
   `Get-FileHash -Algorithm SHA256 <zip>` and compare with the file).
5. Publish, owner only: `gh release edit ext-v0.1.0 --draft=false`.

The site's `/extension/` page prints the version from `apps/extension/package.json` on `main` (file
names in its checksum commands included) and sends visitors to the newest release on the Releases
list. Nothing checks that a release for that version is published: the site test only checks that
`CHANGELOG.md` has a heading for it. Publish the draft (step 5) before, or together with, the
deploy that carries a version bump; until then the page names a zip that is not on the list.

Failures are fail-closed and each stops the job before anything is uploaded:

- "not an ancestor of origin/main": push `main` first, then tag.
- "versions disagree": the tag, package version, built manifest and zip name differ; fix the tag or
  rebuild.
- "zip entry not on allowlist": a stray file is in the extension output.
- "privacy probe failed": the live site is down or the `BASE_PATH` variable is unset; re-run once.

Release gate: the tag must sit on a commit with a green push-triggered `ci` run on `main`. `ci` runs
only for the tip commit of each push, and a newer push cancels the older run, so tag the commit `ci`
ran on (check with `gh run list --branch main --workflow ci.yml`). With no successful run the
workflow refuses with a message; get `ci` green on that commit (re-run it or push again) and re-run
the release workflow. Manual `workflow_dispatch` runs never create a release and are not gated.
Optional owner check: a throwaway tag on a commit with no `ci` run must produce no draft release;
delete that tag afterwards.

A bad draft is deleted by the owner with `gh release delete ext-v0.1.0`. A tag that is already
pushed is removed only with the owner's explicit approval.

## First deploy facts

Measured at the Phase 13 go-live and the two deploys that followed (plans 13-13, 13-15, 13-17;
recorded 2026-10-31 by plan 13-19). Proof bundle and run links: `docs/launch-proof/2026-10-30/README.md`.

- **Go-live.** `PAGES_ENABLED=true` set 2026-10-30T18:55:45Z; empty commit `ad5fd08` (`chore: go
live`) pushed 18:55:47Z; `ci` run 41111039721 `deploy` job success at 19:24:26Z with
  `Evaluated environment url: https://wolfwdavid.github.io/tran_real_estate/`. The first deploy on
  which `ci`, `deploy` and `live-smoke` were all green is `f070c74` (ci 41147247922, live-smoke
  41149881068, 2026-10-31T00:24Z). Deployed commit when this was written: `f169749` (ci
  41200919587, live-smoke 41202355014).
- **Propagation.** Every `live-smoke` found the new build on its first poll:
  `smoke: ad5fd08188c7cdd37cc5fcb2bc45c58c7f631684 live at https://wolfwdavid.github.io/tran_real_estate/ after 0 s`
  (run 41115004823), `after 0 s` again for `f070c74` (41149881068) and `f169749` (41202355014).
  The 10-minute poll was never needed; keep it as the ceiling, not the expectation.
- **Cache headers** (`curl -sI` on `/tran_real_estate/`): `Cache-Control: max-age=600`,
  `Server: GitHub.com`; right after a deploy `X-Cache: MISS`, `X-Cache-Hits: 0`, `Age: 0` (also
  seen 5 hours later on the landing page); the same path a minute later `X-Cache: HIT`,
  `X-Cache-Hits: 1`; `/for-renters/` on `f169749` `X-Cache: HIT`, `Age: 2`. Expect a cold-ish
  first visit after each deploy; that is what the precache measurement records.
- **Unknown path.** `curl -s -o /dev/null -w "%{http_code}" .../proof-not-found-13/` -> `404`.
  The body is the adapter-static SPA fallback shell (3,082 B, `text/html`, `<html lang="en" hidden>`,
  no `<title>`); the branded page (title `Page not found: Tran Real Estate Tools`, h1
  `404: Page not found`) renders client-side about 300 ms after load. The branded proof is
  therefore browser-side (`routing.smoke.ts`, `04-not-found.png`, the owner's fresh-profile
  check), never a grep of the body.
- **Redirects.** `http://wolfwdavid.github.io/tran_real_estate/` -> `301`
  `Location: https://wolfwdavid.github.io/tran_real_estate/`; `/tran_real_estate/renter` -> `301`
  `Location: https://wolfwdavid.github.io/tran_real_estate/renter/`. `/.nojekyll` -> `200`.
  `/_app/version.json` equalled the deploy SHA each time (`ad5fd08...`, `f070c74...`,
  `f169749...`).
- **`workflow_run` head_sha.** Equal to the deploy SHA on every `live-smoke` run
  (`gh api repos/wolfwdavid/tran_real_estate/actions/runs/<id> --jq .head_sha`), so
  `SMOKE_EXPECT_VERSION` matched the live `version.json` each time.
- **Service-worker precache.** 380 entries in one atomic `cache.addAll`: 5.27 s on the cold CDN at
  go-live, which failed Playwright's 5 s `expect.poll` default in the first live-smoke (exit 1,
  120 of 121 passed). Measured by the smoke's install log since `79f82bc`: 9,731 / 4,816 /
  2,368 ms on `f070c74`, 4,718 / 2,962 / 2,783 ms on `f169749`. The smoke waits 20 s
  (`installedPrecache` in `tests/smoke/fixtures.ts`); the version poll was not raised.
- **Durations.** `deploy` job 18 s (`ad5fd08`), 9 s (`f070c74`), 11 s (`f169749`); `live-smoke`
  job 1m25s (the red run), 1m12s (121 passed, Playwright 39.3 s), 1m29s (121 passed, 45.6 s);
  `ci` wall 28m39s, 28m08s, 19m20s. Go-live `ci` legs: hygiene 9 s, configured 6m07s, root 26m34s
  (Playwright 21.0m), sub 28m11s.
- **Rule confirmed.** A red live-smoke after a real deploy is fixed at the root, committed, and
  proven by a new push and a new observed `ci` + `deploy` + `live-smoke` trio; it is never re-run
  in place.
