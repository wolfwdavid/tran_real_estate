# Phase 20: CI & Release Gates - Research

**Researched:** 2026-12-08
**Domain:** GitHub Actions workflow edits, gate tests, small Node scripts (codebase research, no ecosystem research)
**Confidence:** HIGH (code facts read at file:line), MEDIUM on two items flagged `[ASSUMED]` (shellcheck on the runner, first Linux run of `smoke --local`)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: The smoke suite runs as a step in the existing `quality` matrix job, once per leg, with `node scripts/smoke.mjs --local --target ${{ matrix.target }}`, after `E2E + axe` and before `Upload Pages artifact`. No new job: `deploy` already `needs: [hygiene, quality]`, so a red smoke step blocks both the artifact upload and the deploy.
- D-02: The step gets the same six-variable env block as Build / CSP / SEO / E2E (the stamp and site URL must match the build it reads).
- D-03: Zero retries and no 429 tolerated, as in Phase 18. Exit 2 (stale build or precondition) is a failure in CI, not a skip.
- D-04: A gate test fails if the smoke step is removed, moved after the artifact upload, or made non-blocking (`continue-on-error`, `|| true`, an `if:` that skips it on push to main).
- D-05: actionlint runs in the `hygiene` job through the existing `node scripts/actionlint.mjs` (lints every workflow file, fails closed on an empty list).
- D-06: The binary is installed the way gitleaks is: pinned version (1.7.12, the version `scripts/actionlint.mjs` pins) plus a SHA-256 checked download from the official release, put on PATH. No third-party action. A test pins that the workflow version equals the script's `PINNED_VERSION`.
- D-07: A version mismatch is a failure in CI (today the script only warns).
- D-08: `pnpm verify` gains the commit-hygiene history check (`node scripts/commit-hygiene.mjs --history`) through a named package script, placed with the other hygiene steps.
- D-09: A parity test reads `ci.yml` and `package.json` and fails when a `run:` step of the `hygiene` job has no counterpart in the `verify` chain (install steps excepted by an explicit allowlist), so the next hygiene step added to CI cannot be forgotten locally.
- D-10: Before `Create draft release`, on tag push only, a new `extension-release-checks.mjs` subcommand asks the GitHub API for `ci` workflow runs on the tagged commit SHA and passes only when a run on `main` concluded `success`.
- D-11: Fail closed, no polling: a missing, in-progress, failed or cancelled `ci` run, or a failed API call, stops the workflow with a message telling the owner to re-run it once `ci` is green.
- D-12: The job gets `actions: read` in addition to `contents: write`; the token reaches only that step and the release step.
- D-13: `extension-release-gate.test.ts` is updated in the same commit as the workflow change (requirement text), covering: step exists, runs before the release step, is not skippable on push.
- D-14: A manual `workflow_dispatch` run still never creates a release, so the gate is not required there.
- D-15: Every new gate is mutation-proved (remove or weaken it, watch the test go red) as in earlier phases.
- D-16: Run the full `pnpm test:unit` before any push that touches a workflow file (lessons.md rule: `ci.yml` facts are asserted in more than one test file).
- D-17: One push at the end of the phase, with owner approval; the push is judged by a green `ci` and a green chained live-smoke.

### Claude's Discretion
Step names, script names, test file layout, and the exact GitHub API call (REST through `gh api` or `fetch`) are open, as long as the decisions above hold and house patterns are followed.

### Deferred Ideas (OUT OF SCOPE)
- README verify-chain text and script table: Phase 21 (DOCS-02).
- Open Dependabot PRs (#11, #13, #21, #23, #24): outside this milestone's requirements.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CI-01 | ci.yml runs the smoke suite against the local build before deploy; failing smoke blocks deploy | Smoke step placement and env (sections "CI-01"), test edits in workflow-gate.test.ts |
| CI-02 | actionlint runs in CI over every workflow file; workflow error fails the run | Pinned asset + SHA-256 (verified), install step shape, version-mismatch change in actionlint.mjs |
| CI-03 | `pnpm verify` runs the same commit-hygiene history check as CI; a test pins parity | New package script, parity test design incl. the gitleaks command mismatch |
| EXT-10 | extension-release creates no release unless ci succeeded for the tagged commit; gate test in same commit | `ci-status` subcommand, REST endpoint, permissions, re-run and multi-commit-push behaviour |
</phase_requirements>

## Summary

All four requirements are edits to existing files; no new dependencies, no new `uses:` lines. The riskiest parts are not the YAML but the tests that pin counts. Adding the smoke step with its six-variable env block breaks five numeric assertions in `scripts/workflow-gate.test.ts` (env-block count, gated-variable counts, `vars.BASE_PATH` count) and the "only github.com URL is gitleaks" assertion (the actionlint download URL). Adding the ci-status step breaks three assertions in `scripts/extension-release-gate.test.ts` (push-only count 2, token count 1, the `permissions:` literal). These are listed with line numbers below; every one must be updated in the same commit as the workflow change (D-13, D-16).

`smoke.mjs --local --target X` is safe to run on a CI runner: the build stamp is `git rev-parse HEAD` at build time (`scripts/build-web.mjs:16-19`) and smoke compares against `git rev-parse HEAD` in the same checkout (`scripts/smoke.mjs:421-424`), so a `pull_request` merge commit is consistent with itself. The one real way for the per-leg step to go red for a non-regression reason is an env block that differs from the Build step (analytics host, `BASE_PATH`, site URL are all read from `process.env` by `localTargets`, `scripts/smoke.mjs:49-71`), which D-02 already prevents.

The EXT-10 gate has a real operational consequence the owner must know: `ci` only runs for the tip commit of each push to `main` (and `cancel-in-progress: true` cancels superseded runs, `ci.yml:12-14`). A tag on a commit that was not the tip of a push, or whose run was cancelled, has no successful `ci` run and the release will (correctly) refuse. The error message and the RUNBOOK/DEPLOY-CHECKLIST release steps need to say this.

**Primary recommendation:** Smoke step directly after `E2E + axe` and before the existing `Upload E2E traces on failure` step (so the one trace upload covers both); `actionlint` installed with `curl` + `sha256sum -c` in `hygiene`; `ci-status` as a pure function with injectable `fetchImpl` in `extension-release-checks.mjs`; filter the API call on `event=push`, `branch=main`, `head_sha`, and pass on any run with `conclusion === 'success'`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Smoke before deploy | CI (`quality` job) | `scripts/smoke.mjs` + Pages emulator | Gate must sit in the job that `deploy` needs |
| Workflow lint | CI (`hygiene` job) | local `pnpm lint:workflows` | Same script both places |
| Hygiene parity | package.json `verify` chain | gate test reading `ci.yml` | Test is the only thing that prevents drift |
| Release gating on ci | CI (`extension-release` job) | GitHub REST API | Decision needs data only GitHub holds |

## Standard Stack

No new libraries. Everything is existing tooling.

| Tool | Version | Purpose | Source |
|------|---------|---------|--------|
| actionlint | 1.7.12 (equals `PINNED_VERSION`, `scripts/actionlint.mjs:15`) | workflow lint | existing pin |
| Node built-ins (`fetch`, `node:test` not needed) | Node 24 (`.nvmrc`) | ci-status call | house style (`probePrivacyUrl` uses injectable `fetchImpl`, `extension-release-checks.mjs:71`) |
| Vitest 5.1.2 | existing | gate tests | root `package.json` |

### actionlint release asset (verified this session)

`gh release view v1.7.12 -R rhysd/actionlint` lists the asset `actionlint_1.7.12_linux_amd64.tar.gz`; the release's own `actionlint_1.7.12_checksums.txt` (downloaded with `gh release download ... -p '*checksums*'`) lists:

```
8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8  actionlint_1.7.12_linux_amd64.tar.gz
```
[VERIFIED: gh release download v1.7.12 -R rhysd/actionlint, 2026-12-08]. Windows asset hash (for reference, matches the file already in `.tools/`): `6e7241b5...f6e9`. Download URL shape: `https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz`. The archive holds the `actionlint` binary (plus docs); extract just `actionlint` as the gitleaks step does. [ASSUMED: archive member name is `actionlint` with no leading directory; confirm with `tar -tzf` on first run or in the plan's verify step, which can download to a scratch dir.]

### Package Legitimacy Audit

No npm/PyPI/crates packages are installed by this phase. The only new external artifact is the rhysd/actionlint release binary, checked by SHA-256 taken from the same release's checksums file (the project's existing gitleaks pattern). slopcheck not applicable.

## Architecture Patterns

### Current workflow facts (cite file:line)

`.github/workflows/ci.yml`
- Triggers push `main`, `pull_request`, `workflow_dispatch` (3-7); workflow permissions `contents: read` (9-10); `concurrency: ci-${{ github.ref }}`, `cancel-in-progress: true` (12-14); workflow env `GITLEAKS_VERSION`, `GITLEAKS_SHA256` (16-18).
- `hygiene` (21-50): checkout `fetch-depth: 0` + `persist-credentials: false` (25-28), setup-node `.nvmrc` (29-31, no pnpm, no install), then run steps in order: commit-hygiene `--history` (32-33), gitleaks install (34-40), canary (41-42), `gitleaks git ...` (43-44), `guard-real-data --all` (45-46), `banned-terms` (47-48), `ui-class-guard` (49-50).
- `quality` (52-168): matrix root/sub/configured with `build_dir` (55-64); pnpm install, Chromium install (87), check, lint, fixtures check, unit (88-91); Build + CSP + SEO + E2E each carry the same six-variable env block (96-140): `PUBLIC_SITE_URL`, then `BASE_PATH`, `PUBLIC_ANALYTICS_HOST`, `PUBLIC_ANALYTICS_WEBSITE_ID`, `PUBLIC_WEB3FORMS_KEY`, `PUBLIC_CONTACT_EMAIL` with the `matrix.target == 'root' && vars.X || ''` gating (except `PUBLIC_SITE_URL`). `E2E + axe` at 132-140; `Upload E2E traces on failure` (`if: failure()`, upload-artifact, path `apps/web/test-results/`) at 143-150; extension build/browser steps (root only) 154-162; `Upload Pages artifact` (163-168).
- `deploy` (170-185): `needs: [hygiene, quality]`, same main-push + `PAGES_ENABLED` gate.
- `uses:` count is 8 (checkout x2, setup-node x2, pnpm/action-setup, upload-artifact, upload-pages-artifact, deploy-pages). This phase adds none.

`.github/workflows/extension-release.yml`
- Triggers: tag `ext-v*` and input-less `workflow_dispatch` (8-11); workflow permissions `contents: read` (13-14); single job `release` gated by `vars.EXTENSION_RELEASES_ENABLED == 'true'` (21-23); job permissions `contents: write` (25-26); checkout `fetch-depth: 0` (28-31); steps: install (37), `ancestor` push-only (38-40), vitest (41), zip, oracle, version, probe, checksums, notes, summary (45-70), `Create draft release` push-only with `GH_TOKEN: ${{ github.token }}` (71-75). Only `gh release create` uses the token today.

`.github/workflows/live-smoke.yml` (62 lines read) is chained via `workflow_run: workflows: [ci]`, `branches: [main]` (6-11); it does not change in this phase and is NOT touched by any new test, but `live-smoke-gate.test.ts:254` pins `ci.yml` at exactly 8 `uses:` (unchanged).

### Smoke on a CI runner (`scripts/smoke.mjs`)

| Question | Answer |
|----------|--------|
| Build dir per target | `localTargets()` (49-71): root `apps/web/build`, sub `apps/web/build-sub`, configured `apps/web/build-configured`; same table as `scripts/lib/build-targets.mjs` and as the Build step's `matrix.build_dir` |
| Build stamp vs checked-out SHA | Stamp = `resolveBuildStamp(process.env, git rev-parse HEAD)` at build (`build-web.mjs:16-19`, passed as `BUILD_SHA`, 37). Smoke compares `<dir>/_app/version.json` to `git rev-parse HEAD` (`smoke.mjs:421-424`, `staleBuilds` 104-121). Build and smoke run in the same job and checkout, so on a `pull_request` merge commit (HEAD = merge ref) and on `push` (HEAD = pushed SHA) they agree. No mismatch. Do not set `BUILD_SHA` in the workflow. |
| Selected targets | `--target` is repeatable; with one name only that dir is stale-checked (`420-428`), so the sub leg does not need `build/` and vice versa |
| Emulator | `scripts/serve-pages.mjs` spawned by smoke (436-440); listeners start only for existing build dirs (serve-pages header 27-29). Readiness probe is the attacker port 4275 (448-462) |
| Ports | defaults 4273 root / 4274 sub / 4275 attacker / 4276 configured (430-435); same as the E2E webServer; E2E has already exited by the time the step runs (steps are sequential), so no clash. `smoke.mjs:459` tells people never to run smoke:local alongside test:e2e |
| Browser | `pnpm --filter web exec playwright test -c playwright.smoke.config.ts --fail-on-flaky-tests` (313-329) using the Chromium installed at `ci.yml:87`. No new install |
| Runtime per target | Config sets `workers: process.env.CI ? 2 : 4`, `globalTimeout: 300_000`, `retries: 0` (`playwright.smoke.config.ts`); live runs measured 18 s for 84 tests (RUNBOOK 212-ish run table). Budget exit 4 only applies when all three targets run in one invocation (499-502), so per-leg runs are exempt |
| Exit codes | 0 ok, 1 suite failed, 2 precondition/stale/serve-pages/429, 3 version never reported, 4 over 5 min (header 12-14). Any non-zero fails the step (D-03); never wrap in `|| true` |
| 429 path | The 429 log (`SMOKE_429_LOG`) is created only in remote mode (`388-393`); local mode never sets it, so nothing OS-specific is involved. Exit 2 in local mode can only mean stale/missing build or emulator failure |
| Env it reads | `process.env` for `E2E_PORT_*`, `PUBLIC_SITE_URL`, `BASE_PATH`, `PUBLIC_ANALYTICS_HOST` (via `localTargets` -> `targetEnv` -> `resolveBasePath/resolveSiteOrigin/resolveAnalytics`), and sets `SMOKE_BASE_URL/SITE_URL/EXPECT_VERSION/ANALYTICS_HOST/ALLOW_HTTP` itself (477-484). `GITHUB_TOKEN` is not needed (supersede lookup is remote-only: `supersededLookup` requires `GITHUB_EVENT_NAME == workflow_run`, 202-206) |

**Non-regression ways the step can go red (planner should guard against):**
1. Env block that differs from the Build step on the root leg: root `siteUrl`/analytics host/BASE_PATH are recomputed from `process.env` (58-69). Copy the exact six-variable block (D-02). A missing `BASE_PATH` on a project-site deploy would mount the emulator at `/` while the build assumes the base path.
2. Placing the step after something that rebuilds or checks out (nothing does) - keep it directly after `E2E + axe`.
3. First-ever Linux execution of `smoke:local` is in CI [ASSUMED: Phase 18 evidence is Windows; no Linux run recorded in STATE.md, grep for "smoke:local" shows only Windows runs]. The code uses `node:` built-ins, `spawn(process.execPath, ...)` and `pnpmCommand()`; nothing Windows-specific found, but the first push is also its first Linux proof. Mitigation: planner may note this as the single residual risk the owner accepts under D-17, or add an optional manual `workflow_dispatch` run of the branch first (needs owner approval to push; out of scope here).
4. Wall time: ci already takes ~19-29 min (RUNBOOK 375). Smoke adds the three emulator startups plus about 20-40 s of Playwright per leg. [ASSUMED estimate from the 18 s remote measurement.]

**Trace upload:** put the smoke step BEFORE `Upload E2E traces on failure` (`ci.yml:143`). That step is `if: failure()` with path `apps/web/test-results/`, which is also where the smoke Playwright config writes (default outputDir). One upload then captures an E2E or a smoke failure, and `workflow-gate.test.ts:256-266` (upload index > E2E index, `failure()`, path) stays green. Do not rename the artifact.

### Recommended smoke step

```yaml
      # Smoke the build just produced, through the Pages emulator, before anything can be uploaded.
      # Same env block as Build/CSP/SEO/E2E: the stamp and site URL must match the build it reads.
      - name: Smoke (local Pages emulator)
        run: node scripts/smoke.mjs --local --target ${{ matrix.target }}
        env:
          PUBLIC_SITE_URL: ${{ vars.PUBLIC_SITE_URL }}
          BASE_PATH: ${{ matrix.target == 'root' && vars.BASE_PATH || '' }}
          PUBLIC_ANALYTICS_HOST: ${{ matrix.target == 'root' && vars.PUBLIC_ANALYTICS_HOST || '' }}
          PUBLIC_ANALYTICS_WEBSITE_ID: ${{ matrix.target == 'root' && vars.PUBLIC_ANALYTICS_WEBSITE_ID || '' }}
          PUBLIC_WEB3FORMS_KEY: ${{ matrix.target == 'root' && vars.PUBLIC_WEB3FORMS_KEY || '' }}
          PUBLIC_CONTACT_EMAIL: ${{ matrix.target == 'root' && vars.PUBLIC_CONTACT_EMAIL || '' }}
```
Note: `run:` contains `${{ matrix.target }}`, as `ci.yml:97/106/115/133` already do (the "no `${{` in run" rule applies only to extension-release.yml, `extension-release-gate.test.ts:232-238`).

### actionlint in `hygiene` (scripts/actionlint.mjs)

Resolution order (`actionlint.mjs:4-9, 30-53`): `ACTIONLINT_BIN` (sole candidate if set, exit 1 if it does not run) -> `.tools/actionlint[.exe]` -> bare `actionlint` on PATH. On the runner only PATH exists (`.tools/` is gitignored, `.gitignore:15`), so installing to `$RUNNER_TEMP` and appending to `$GITHUB_PATH` works with no script change for resolution. Version check (`55-58`) only `console.warn`s on mismatch. D-07 change:

```js
if (version !== PINNED_VERSION) {
	const msg = `actionlint ${version} found; pinned version is ${PINNED_VERSION}`;
	if (process.env.CI) { console.error(msg); process.exit(1); }
	console.warn(msg);
}
```
(`CI=true` is set on all GitHub runners.) Add a small `scripts/actionlint.test.ts` (none exists today; only text assertions in `live-smoke-gate.test.ts:286-296` and `extension-release-gate.test.ts:252-264`) that spawns the script with `ACTIONLINT_BIN` pointing at a stub reporting a different version with `CI=1` (expect exit 1) and without `CI` (expect exit 0 and a warning). Keep the two existing text assertions' strings (`readdirSync`, `.github/workflows`, `\.ya?ml$` regex, `: ['.github/workflows/ci.yml']` absent, the fail-closed message) intact.

Install step, mirroring `ci.yml:34-40`:

```yaml
env:   # workflow level, next to GITLEAKS_*
  ACTIONLINT_VERSION: 1.7.12
  ACTIONLINT_SHA256: 8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
# hygiene job:
      - name: Install actionlint (pinned, checksum-verified)
        run: |
          curl -sSfL -o "$RUNNER_TEMP/actionlint.tgz" \
            "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz"
          echo "${ACTIONLINT_SHA256}  $RUNNER_TEMP/actionlint.tgz" | sha256sum -c -
          tar -xzf "$RUNNER_TEMP/actionlint.tgz" -C "$RUNNER_TEMP" actionlint
          echo "$RUNNER_TEMP" >> "$GITHUB_PATH"
      - name: Lint workflows
        run: node scripts/actionlint.mjs
```
`GITHUB_PATH` additions take effect from the next step, so the install step must precede the lint step. The hygiene job has setup-node but no pnpm and no install; `actionlint.mjs` imports only node built-ins, so `node scripts/actionlint.mjs` runs without `pnpm install`.

**shellcheck/pyflakes: actionlint auto-enables shellcheck for `run:` blocks when a `shellcheck` binary is on PATH, pyflakes for `shell: python`.** The local Windows run has neither (confirmed: `command -v shellcheck pyflakes` returned nothing; `node scripts/actionlint.mjs` exits 0 here). The ubuntu-24.04 runner image preinstalls ShellCheck [ASSUMED: from the runner-images software list; not re-verified this session], so CI will shell-check every `run:` block that the local run skipped. There is no `pyflakes` use (no `shell: python`). I tried to reproduce locally with a downloaded shellcheck but the sandbox policy blocked executing the downloaded binary, so this is UNVERIFIED. Visual review of the current `run:` blocks found nothing obvious (all variable expansions quoted; extension-release's `apps/extension/.output/...*.zip` unquoted glob is intentional and not an SC2086 case) but the first Linux run is the real test. Options for the planner (pick one, state it in the plan): (a) accept and fix on first red under D-17 (one push, so a red costs a follow-up push), or (b) add a plan task to install shellcheck locally (`scoop install shellcheck` or the release zip, owner action) and run `node scripts/actionlint.mjs` with it on PATH before the push. Recommend (b) as an owner-checkpoint-free, cheap pre-push probe if the owner can install it; otherwise (a).

### CI-03 parity

`hygiene` `run:` lines versus the `verify` chain (`package.json:44`):

| hygiene run (ci.yml) | verify counterpart | Match |
|----------------------|--------------------|-------|
| `node scripts/commit-hygiene.mjs --history` (33) | none today | NEW script, e.g. `"hygiene:commits": "node scripts/commit-hygiene.mjs --history"` |
| gitleaks install (34-40) | none (local binary) | allowlist |
| `node scripts/gitleaks-canary.mjs` | `secrets:canary` (31) same command | yes |
| `gitleaks git --no-banner --redact --config .gitleaks.toml .` (44) | `secrets:scan` = `node scripts/gitleaks.mjs history` (32) | DIFFERENT command text; parity test needs an explicit pairing or allowlist entry |
| `node scripts/guard-real-data.mjs --all` | `guard` (28) | yes |
| `node scripts/banned-terms.mjs` | `banned` (15) | yes |
| `node scripts/ui-class-guard.mjs` | `ui:guard` (16) | yes |
| NEW actionlint install | none | allowlist (install) |
| NEW `node scripts/actionlint.mjs` | `lint:workflows` (33) | yes |

Parity-test algorithm (D-09): read `ci.yml`, take the `hygiene` job body (`workflow-gate.test.ts:26-41` `jobs()` helper pattern), collect every `run:` command (single-line `run: x` and the first command of `run: |` blocks is not needed: install steps are multi-line and allowlisted by step `name:` prefix `Install `). For each remaining command, expand `pnpm verify` into its `pnpm <script>` tokens, map each to `package.json` `scripts[<name>]`, and require the CI command to equal one of those script bodies, with one explicit pairing `{ 'gitleaks git --no-banner --redact --config .gitleaks.toml .': 'secrets:scan' }` (document why: CI calls the binary directly, the script wraps it). Non-vacuity: assert the extractor returns >= 5 commands and run the predicate against a mutant ci.yml string with an extra `run: node scripts/new-gate.mjs` step (must report it) and a verify string with `pnpm hygiene:commits` removed (must report commit-hygiene).

verify placement (D-08): put `pnpm hygiene:commits` with the other hygiene steps, e.g. right before `pnpm secrets:canary` (`... && pnpm fixtures:check && pnpm hygiene:commits && pnpm secrets:canary && ...`). Existing assertions that depend on neighbours: `workflow-gate.test.ts:380` pins `' && pnpm test:e2e && pnpm smoke:local && pnpm audit:deps && '` and `371` pins the `ext:*` tail; neither is touched by inserting after `fixtures:check`. `commit-hygiene.mjs --history` needs only `git` and Node (`commit-hygiene.mjs:66-86`, `git log --all`), exit 2 if git fails, 1 if an offender, 0 clean; locally it scans all refs including other branches. The unit suite already runs the same check in `commit-hygiene.test.ts:268-279` (requires >1000 commits on a full clone).

### EXT-10 gate

API: `GET /repos/{owner}/{repo}/actions/workflows/ci.yml/runs?head_sha=<sha>&branch=main&event=push&per_page=100` [CITED: docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow]. Supported query parameters confirmed: `branch`, `event`, `status` (accepts a conclusion such as `success`), `head_sha`, `exclude_pull_requests`, `per_page` (max 100); response items carry `conclusion` (null while running), `head_branch`, `event`. Permission: the docs page names no fine-grained permission; standard is `actions: read` on `GITHUB_TOKEN` (D-12) [ASSUMED for the exact name; it is the documented workflow permission scope and the repo is public so read works regardless]. Authorization header `Bearer ${GITHUB_TOKEN}`, `accept: application/vnd.github+json`, `x-github-api-version: 2022-11-28`, a `user-agent`.

Behaviour that matters:
- **Re-runs:** a re-run keeps the same run id and bumps `run_attempt`; the API returns the latest attempt's `conclusion`. A failed run that was re-run green shows `success`. Rule: pass iff ANY returned run has `conclusion === 'success'` (and `status === 'completed'`); otherwise report the conclusions found.
- **Spoofing:** `head_branch` is the PR source branch name for `pull_request` runs, so a fork PR from a branch named `main` could produce a green run with `head_branch: main`. Filter `event=push` (query AND re-check in code: `run.event === 'push' && run.head_branch === 'main' && run.head_sha === sha`). Because `ci.yml` is also triggered by `workflow_dispatch`, a dispatch run on main is deliberately NOT accepted (it never deploys); say so in the code comment. D-10 text says "a run on `main`"; `event=push` is the tightening that makes that true. Surface this in the plan so the owner can veto.
- **Superseded/cancelled:** `concurrency: cancel-in-progress: true` (`ci.yml:12-14`) cancels the run of a SHA when a newer push to `main` arrives, giving `conclusion: cancelled`; and `ci` only runs for the TIP of a push (a 30-commit push produces one run, for the last SHA). Tagging any other commit finds zero runs. Fail closed (D-11) with a message that names this: "tag a commit whose push-triggered ci run is green (the tip of a push to main); re-run ci or push again".
- **Pagination:** `head_sha` + workflow + branch + event narrows to a handful of runs; `per_page=100` is enough, no pagination loop. Treat `total_count > workflow_runs.length` as fail closed.
- **Resolving the SHA:** use `process.env.GITHUB_SHA` (on a tag push this is the commit the tag points to; for an annotated tag it is the dereferenced commit) [CITED: GitHub Actions context docs, `github.sha`: last commit in the pushed ref; for tag events the tag's commit]. Alternatively `git rev-parse HEAD` as `checkAncestor` does (`extension-release-checks.mjs:60`); prefer `git rev-parse HEAD` for consistency with the ancestor step, and verify both agree is unnecessary.
- **Repo:** `GITHUB_REPOSITORY` env, validated with the same regex as `smoke.mjs:178` before building the URL.

Script design (house pattern, `extension-release-checks.mjs`): add a pure `export async function checkCiGreen({ repo, sha, token, fetchImpl = fetch })` returning `string[]` problems (`[]` = pass), same style as `probePrivacyUrl` (71-85, single attempt, `AbortSignal.timeout(15_000)`, any thrown error becomes a problem), plus a CLI branch `ci-status` that reads `GITHUB_REPOSITORY`, `GITHUB_TOKEN`/`GH_TOKEN`, `git rev-parse HEAD`, and `fail(problems)` on non-empty (`fail` at 132-135 exits 1). Add `ci-status` to the usage strings (header line 5 and the else branch at ~224). Tests go in `scripts/extension-release-checks.test.ts` next to `describe('probePrivacyUrl')` (172): success run, in-progress (`conclusion: null`), cancelled, failure, only a `pull_request`-event run, only a `workflow_dispatch` run, empty list, non-200, network throw, bad repo string, wrong `head_sha`. Unit tests cannot call the network (`no-network.test.ts`), hence injectable `fetchImpl`.

Workflow edit (job permissions and a new step; the token only reaches this step and the release step per D-12):

```yaml
    permissions:
      contents: write
      actions: read
...
      - name: Tag commit has a green ci run
        if: github.event_name == 'push'
        env:
          GH_TOKEN: ${{ github.token }}
        run: node scripts/extension-release-checks.mjs ci-status
```
Place it directly after the `Tag commit is on main` step (`extension-release.yml:38-40`) so a red `ci` fails before install/build work, and well before `Create draft release` (the requirement and D-13 only require "before the release step"). Keep each `run:` free of `${{ }}`.

### Tests that will break or need new assertions

`scripts/workflow-gate.test.ts` (ci.yml facts):
- 140: `count(quality, GATED_BASE_PATH)` 4 -> 5.
- 161-165: `blocks = count(quality, '\n        env:\n')` expected 5 -> 6; the comment ("fifth block, the extension build") and `ownerBlocks = 4` -> 5.
- 168, 170: per-owner-key gated count and `count(text, 'vars.<KEY>')` = ownerBlocks (now 5).
- 172-173: `PUBLIC_SITE_URL` literal counts equal `blocks` (6).
- 175-176: `GATED_BASE_PATH` 4 -> 5; `count(text, 'vars.BASE_PATH')` 5 -> 6.
- 252-254: `count(text, 'uses: ')` stays 8 (no new action). Safe; do not add `uses:` anywhere, including comments containing the string `uses: `.
- 414-423 ("no remote side effects"): every `https://github.com/...` URL must contain `/gitleaks/gitleaks/releases/download/`; the actionlint URL fails this. Change to an allowlist of two release-download prefixes (`/gitleaks/gitleaks/` and `/rhysd/actionlint/`).
- 104-109: `GITLEAKS_DOWNLOAD` count >= 2 and `sha256sum -c -` count >= 2 are `>=`, still green.
- 401-411: hygiene commit-hygiene step first/before gitleaks scan: unaffected.
- NEW: smoke step tests (D-04): exists once with `run: node scripts/smoke.mjs --local --target ${{ matrix.target }}`; index > `name: E2E + axe`; index < `uses: actions/upload-pages-artifact@`; its step block has no `continue-on-error`, no `|| true`, no `if:` line at all (so it runs on pull_request and push, every leg); carries the six env lines identical to the Build step (compare by extracting the Build step's `env:` block text); `quality` has no `continue-on-error` anywhere (`deploy` blocking relies on it). Existing slicing helpers (`job()`, step slicing by `- name:`) are reusable.
- NEW: actionlint tests: `ACTIONLINT_VERSION` in `ci.yml` equals the `PINNED_VERSION` string parsed from `scripts/actionlint.mjs`; `ACTIONLINT_SHA256` is 64 hex; install step has `sha256sum -c -`, appears in `hygiene`, precedes `node scripts/actionlint.mjs`; no `rhysd`/`actionlint` action `uses:`.
- NEW: verify-parity test (above) and a test that `package.json` `verify` contains `pnpm hygiene:commits` (name per plan) once, and `scripts['hygiene:commits']` equals `node scripts/commit-hygiene.mjs --history`.

`scripts/live-smoke-gate.test.ts`: `ci.yml` accessed at 10, 227-235 (action pins equal), 254 (8 `uses:`). No count of steps or env blocks. No change required if no `uses:` is added; run it anyway (D-16). Lines 286-296 read `actionlint.mjs` text; keep those strings.

`scripts/extension-release-gate.test.ts` (release workflow facts) - assertions that break:
- 100: `toContain('    permissions:\n      contents: write\n')` breaks if `actions: read` is written before `contents: write` (alphabetical). Either order `contents: write` then `actions: read` and keep the existing assertion, or rewrite it to assert both lines in the job's permissions block. Keep `count(text, 'contents: write')` 1 (101). Add `actions: read` appears exactly once, and there is no `actions: write`.
- 106-111: `count(text, 'GH_TOKEN: ${{ github.token }}')` 1 -> 2 and `count(text, 'github.token')` 1 -> 2 (token in exactly two steps: ci-status and release). Add an assertion that those two steps are the only steps with `GH_TOKEN`.
- 144-157 `ORDER`: add the ci-status command (`node scripts/extension-release-checks.mjs ci-status`) after `ANCESTOR` and before `DRAFT_PUBLISH`; 166-168 "each gate step exactly once" then covers it.
- 205-209: `count(text, PUSH_ONLY)` 2 -> 3 and the ci-status step must contain `PUSH_ONLY` (the test title "only the ancestor step and the draft publish step are push-only" must be renamed). D-13 "not skippable on push": assert the step's `if:` is exactly `if: github.event_name == 'push'` (not `&&`/`||`-weakened) and there is no `continue-on-error` anywhere in the file.
- 48-55 `publishProblems` / `stepOf(src, 'gh release create')` slicing is by `\n      - ` prefix: the new step must begin with `      - name:` at the same indent, which it does.
- 232-238 "no `${{` in run lines": the new `run:` line has none; `GH_TOKEN` is in `env:`.
- 240-249 planted-mutant test: add a mutant for the new gate (remove the step, drop its `if:`, move it after the release step) and assert the predicate reports each.
- 116-123 pins (3 `uses:`) unchanged; `workflow_dispatch` count 1 unchanged; no `inputs.`.

`scripts/flaky-gate.test.ts`: reads the E2E line only (`test-lanes.test.ts:367-385` pins one `run: pnpm test:unit` and one run line with `--fail-on-flaky-tests` in ci.yml). The smoke command does not contain `--fail-on-flaky-tests` as a run-line token (smoke.mjs adds it internally), so the "exactly one" assertion at `test-lanes.test.ts:378-383` stays green. Do not put that flag in the new step.
`scripts/test-lane-rules.test.ts`: scans workflow/package.json kinds for retry flags (`retryFindings`, 1245-1249); smoke step has no retry flag. Green.
`scripts/test-lanes.test.ts:203-211`: sweep covers every `.github/workflows/*.yml`; no new workflow file is added so nothing to register.
`scripts/runbook.test.ts`: reads `live-smoke.yml` and RUNBOOK text; names `pnpm verify` (289) but no verify-chain contents. No assertion pins the verify chain or CI step list, so docs below can change freely.
`scripts/commit-hygiene.test.ts`, `supply-chain.test.ts:113` (`audit:deps` body), `deploy-checklist.test.ts`: not affected.
New package script name is not pinned by any existing test (grep of `pkg.scripts` usages: `test-lanes:375`, `workflow-gate:249/364-371/378`, `supply-chain:113`).

### Docs that go stale (do not break tests)

- `docs/RUNBOOK.md:216` (Everything / `pnpm verify` row) and `README.md:98-99` ("`verify` is check, lint, ... lint:workflows"; README already omits `smoke:local`, `audit:deps`, `ext:*`, `budget:assert`): README correction is Phase 21 (DOCS-02), leave it. RUNBOOK 216 should mention smoke and commit-hygiene; safe (no test pins that row text beyond `runbook.test.ts:289` command names).
- `docs/RUNBOOK.md:312-321` and `docs/DEPLOY-CHECKLIST.md:269-287` (extension release steps): add that the tag must be on a commit with a green push-triggered `ci` run and that the release workflow refuses otherwise, with the re-run instruction. `extension-docs.test.ts` pins only EXTENSION-INSTALL.md.
- `docs/DEPLOY-CHECKLIST.md:100-107`: the deploy-gate prose lists what blocks deploy; add smoke and workflow lint (optional here, no test pins it).
- `docs/RUNBOOK.md:47` (`gh run list ... --workflow ci.yml`) unaffected.

### Anti-Patterns to Avoid
- Putting smoke in a new job (loses the per-leg build dir; `deploy` already depends on `quality`).
- A smoke `if:` of any kind, `continue-on-error`, `|| true`.
- Third-party actionlint action (D-06); a `uses:` line anywhere in this phase changes the pinned 8 count in two test files.
- Accepting `pull_request` or `workflow_dispatch` ci runs for EXT-10.
- Polling for a green ci in the release job (D-11).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Workflow YAML parsing in gate tests | a YAML parser dependency | the existing text-slicing helpers (`jobs()`, `stepOf()`) | repo convention; `.github/` is Prettier-ignored so lines stay single-line |
| ci run lookup | polling loop / third-party action | one REST GET + pure checker | D-11 |
| actionlint install | marketplace action | curl + sha256sum -c | D-06, matches gitleaks |

## Common Pitfalls

### Pitfall 1: Count-pinning tests
**What goes wrong:** Adding the smoke env block turns `workflow-gate.test.ts` red in five numeric assertions; adding the token step turns `extension-release-gate.test.ts` red in three.
**How to avoid:** Update the listed assertions in the same commit as the workflow edit; run full `pnpm test:unit` (D-16, lessons.md 2026-11-14).

### Pitfall 2: Smoke env drift on the root leg
**What goes wrong:** A smoke step without the owner variables computes a different site URL/analytics host/base path than the build used, producing seo/csp/analytics smoke failures that are not regressions.
**How to avoid:** Identical env block, enforced by the new test comparing it with the Build step.

### Pitfall 3: Tagging a non-tip commit
**What goes wrong:** EXT-10 refuses a legitimate release because no push-triggered ci run exists for that SHA (multi-commit pushes run ci for the tip only; superseded runs are cancelled).
**How to avoid:** Error message and docs say it; owner re-pushes/re-runs or tags the tip.

### Pitfall 4: shellcheck appears only in CI
**What goes wrong:** actionlint is green locally (no shellcheck) and red on the runner (shellcheck preinstalled) on first push.
**How to avoid:** see "shellcheck/pyflakes" above; one push under D-17 makes this the main schedule risk of CI-02.

### Pitfall 5: `GITHUB_PATH` ordering
The install step must come before the lint step; the lint step's `node scripts/actionlint.mjs` only finds the binary via PATH on the runner.

### Pitfall 6: Windows-local actionlint version warning path
Local runs keep the warning (no `CI` env); only CI hard-fails. Confirm `.tools/actionlint.exe` reports `1.7.12` (it does) so local verify stays green.

## Code Examples

### ci-status checker (shape, mirrors `probePrivacyUrl`)

```js
// Source: pattern of scripts/extension-release-checks.mjs:71-85; endpoint per GitHub REST docs
export async function checkCiGreen({ repo, sha, token, fetchImpl = fetch }) {
	if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo ?? '')) return [`bad GITHUB_REPOSITORY ${JSON.stringify(repo)}`];
	if (!/^[0-9a-f]{40}$/.test(sha ?? '')) return [`bad commit SHA ${JSON.stringify(sha)}`];
	const url = `https://api.github.com/repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&branch=main&event=push&per_page=100`;
	try {
		const res = await fetchImpl(url, {
			headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'extension-release' },
			signal: AbortSignal.timeout(15_000)
		});
		if (res.status !== 200) return [`${url} answered ${res.status}, expected 200`];
		const { total_count, workflow_runs } = await res.json();
		const mine = (workflow_runs ?? []).filter((r) => r.head_sha === sha && r.head_branch === 'main' && r.event === 'push');
		if (mine.some((r) => r.status === 'completed' && r.conclusion === 'success')) return [];
		const seen = mine.map((r) => `${r.status}/${r.conclusion ?? 'none'}`).join(', ') || 'no run';
		return [`no successful push-triggered ci run on main for ${sha} (${seen}); re-run ci once it is green, then re-run this workflow`];
	} catch (e) {
		return [`ci status lookup failed: ${e instanceof Error ? e.message : String(e)}`];
	}
}
```
(Also fail when `total_count > workflow_runs.length`.)

## State of the Art

Nothing version-sensitive beyond the pinned actionlint 1.7.12 (latest-at-pin; not re-checked for a newer release, not needed: D-06 locks 1.7.12).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | ubuntu-24.04 runner preinstalls shellcheck, so actionlint shell-checks `run:` blocks in CI only | actionlint section | If absent, no surprise; if present and findings exist, first push is red |
| A2 | `actions: read` is the right `GITHUB_TOKEN` scope for listing workflow runs (docs page names none; repo is public) | EXT-10 | Wrong name makes `actionlint` (unknown permission scope) fail or the call 403; actionlint validates scope names, so it is caught locally |
| A3 | `actionlint_1.7.12_linux_amd64.tar.gz` contains a top-level `actionlint` file | install step | `tar -xzf ... actionlint` fails on first CI run; check with `tar -tzf` in a scratch dir during execution |
| A4 | `smoke --local` has never run on Linux in this repo; no Windows-only code found by reading | CI-01 | First push is also first Linux proof |
| A5 | Smoke adds roughly 20-40 s per leg | CI-01 | Negligible against 19-29 min wall time |
| A6 | `GITHUB_SHA` / `git rev-parse HEAD` is the tagged commit for a tag push | EXT-10 | Wrong SHA would make the gate fail closed, not open |

## Open Questions

1. **Accept `workflow_dispatch` ci runs on main for EXT-10?** Recommendation: no (`event=push` only, since only push runs deploy and spoof-proof). Veto-able by the owner.
2. **Pre-push shellcheck probe (option b)?** Recommend the owner install shellcheck so the plan can run `node scripts/actionlint.mjs` with it before the single push.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | scripts, tests | yes | 24 per `.nvmrc` | none needed |
| pnpm | `pnpm test:unit`, `pnpm lint:workflows` | yes (plain `pnpm`, lessons.md) | 12.18.0 pin | none |
| actionlint (local) | `pnpm lint:workflows` | yes, `.tools/actionlint.exe` | 1.7.12 | `ACTIONLINT_BIN` |
| shellcheck (local) | reproduce CI actionlint results | no | n/a | accept first-push risk, or owner installs it |
| gh CLI | none at runtime (script uses `fetch`) | yes | n/a | n/a |
| Linux runner | CI-01/02 proof | only via push | n/a | n/a |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2, `scripts` project (root `vitest.config.ts`, `scripts/vitest.config.ts`) |
| Config file | `scripts/vitest.config.ts` (parallel), `scripts/vitest.serial.config.ts` |
| Quick run command | `pnpm vitest run --project scripts scripts/workflow-gate.test.ts scripts/extension-release-gate.test.ts scripts/extension-release-checks.test.ts scripts/live-smoke-gate.test.ts` [ASSUMED project name `scripts`; confirm with `tooling/vitest` config before writing plan commands] |
| Full suite command | `pnpm test:unit` (required before any push, D-16) |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CI-01 | smoke step exists once, after E2E, before artifact upload, blocking, same env block | unit (text) | `pnpm vitest run scripts/workflow-gate.test.ts` | exists, extend |
| CI-01 | smoke exit-code behaviour unchanged | unit | `pnpm vitest run scripts/smoke.test.ts` | exists |
| CI-02 | workflow actionlint version == `PINNED_VERSION`, sha256 pinned, install before lint, in `hygiene` | unit (text) | `pnpm vitest run scripts/workflow-gate.test.ts` | exists, extend |
| CI-02 | version mismatch exits 1 when `CI` set, warns otherwise | unit (spawn with stub) | `pnpm vitest run scripts/actionlint.test.ts` | NO, Wave 0 |
| CI-02 | all workflows lint clean | script | `node scripts/actionlint.mjs` | exists |
| CI-03 | verify contains the hygiene script; script body exact | unit | `pnpm vitest run scripts/workflow-gate.test.ts` | extend |
| CI-03 | every non-install hygiene run has a verify counterpart; mutants caught | unit | same file or new `scripts/verify-parity.test.ts` | NO, Wave 0 (layout is discretionary) |
| EXT-10 | `checkCiGreen` matrix (success, in-progress, cancelled, failure, wrong event, wrong sha, non-200, throw) | unit | `pnpm vitest run scripts/extension-release-checks.test.ts` | exists, extend |
| EXT-10 | ci-status step exists, push-only, before draft release, not skippable, permissions, token count | unit (text) | `pnpm vitest run scripts/extension-release-gate.test.ts` | exists, extend |

### Mutation proofs (D-15), each run once and reverted
1. Delete the smoke step from `ci.yml` -> workflow-gate red. Move it after `Upload Pages artifact` -> red. Add `continue-on-error: true` / `|| true` / an `if:` -> red.
2. Change `ACTIONLINT_VERSION` to 1.7.11 -> red; change `PINNED_VERSION` in `actionlint.mjs` -> red; delete the `sha256sum -c -` after the actionlint download -> red.
3. Remove `pnpm hygiene:commits` from `verify` -> red; add a dummy `run: node scripts/x.mjs` step to `hygiene` -> red.
4. Delete the ci-status step; add `github.event_name == 'push' ||` weakening; move it after the release step; drop `actions: read` -> each red in `extension-release-gate.test.ts`. In `checkCiGreen`, flip `=== 'success'` or drop the `event` filter -> unit matrix red.

### Sampling Rate
- Per task commit: the four quick-run files above plus `node scripts/actionlint.mjs`.
- Per wave merge: `pnpm test:unit` (also pnpm `lint` for Prettier on edited `.mjs`/`.ts`).
- Phase gate: full `pnpm test:unit` green, `node scripts/actionlint.mjs` exit 0, then the owner-approved single push judged by green `ci` and green chained `live-smoke` (D-17). Do not run `pnpm verify` or E2E for planning-time checks.

### Wave 0 Gaps
- [ ] `scripts/actionlint.test.ts` (stub-binary version-mismatch test)
- [ ] Parity test location (new file or `workflow-gate.test.ts` describe)
- [ ] `ci-status` unit tests in the existing `extension-release-checks.test.ts` (no new framework)

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V1 Architecture / supply chain | yes | pinned actionlint + SHA-256 verified download; no third-party action |
| V4 Access Control | yes | `actions: read` added only at job level of the release job; token env only on two steps; workflow-level stays `contents: read` |
| V5 Input Validation | yes | repo and SHA validated by regex before building the API URL (as `smoke.mjs:178-179`) |
| V2/V3/V6 | no | none introduced |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Fork PR branch named `main` yields a green ci run for a spoofable `head_branch` | Spoofing | require `event == 'push'` and `head_sha == tag sha` |
| Tampered actionlint download | Tampering | SHA-256 from the release checksums file, `sha256sum -c -` before extract |
| Token leakage to build steps | Information disclosure | token only in ci-status and release steps; `persist-credentials: false` stays |
| Release from a commit whose ci was cancelled/never ran | Tampering | fail closed (D-11) |

## Sources

### Primary (HIGH)
- Repository files read at the cited lines: `.github/workflows/{ci,extension-release,live-smoke}.yml`, `scripts/{smoke,actionlint,commit-hygiene,extension-release-checks,serve-pages,build-web}.mjs`, `scripts/lib/build-targets.mjs`, `apps/web/tests/smoke/env.js`, `apps/web/playwright.smoke.config.ts`, `package.json`, `scripts/{workflow-gate,extension-release-gate,live-smoke-gate,test-lanes,runbook}.test.ts`
- `gh release view/download v1.7.12 -R rhysd/actionlint` (asset list and `actionlint_1.7.12_checksums.txt`), 2026-12-08
- https://docs.github.com/en/rest/actions/workflow-runs (list workflow runs for a workflow: parameters and response fields)

### Secondary / assumed
- ubuntu-24.04 runner image contents (shellcheck), `actions: read` scope name: training knowledge, flagged A1/A2

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new tools, checksum read from the official release
- Architecture and test-impact list: HIGH, derived from reading the asserting tests
- shellcheck/Linux-first-run behaviour: MEDIUM-LOW, could not be reproduced here

**Research date:** 2026-12-08
**Valid until:** 2026-12-22 or until any workflow/test file listed above changes (Dependabot PRs touching workflows would change `uses:` pins but not the counts)
