# Phase 20: CI & Release Gates - Pattern Map

**Mapped:** 2026-12-08
**Files analyzed:** 14 (11 modified, 3 new)
**Analogs found:** 14 / 14 (the stub-binary spawn test has only a partial analog)

All paths are relative to the repo root. Line numbers were read this session.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `.github/workflows/ci.yml` (smoke step in `quality`) | config (workflow) | batch | the `E2E + axe` step, same file 132-140 | exact |
| `.github/workflows/ci.yml` (actionlint install + lint in `hygiene`) | config (workflow) | file-I/O (download + verify) | gitleaks install step, same file 34-40 | exact |
| `.github/workflows/extension-release.yml` (ci-status step, `actions: read`) | config (workflow) | request-response | `Tag commit is on main` step, same file 38-40 | exact |
| `package.json` (`hygiene:commits` script, `verify` chain) | config | batch | `secrets:canary` / `lint:workflows` scripts, lines 31-33 | exact |
| `scripts/actionlint.mjs` (CI mismatch is fatal) | utility (CLI) | transform | itself, lines 55-58 | exact |
| `scripts/actionlint.test.ts` (new) | test | request-response (spawn + exit code) | `scripts/extension-release-checks.test.ts` `CLI version` (282-313) | role-match |
| `scripts/extension-release-checks.mjs` (`checkCiGreen` + `ci-status`) | utility (pure check + CLI) | request-response (REST GET) | `probePrivacyUrl` 71-85 + CLI branch 170-174 | exact |
| `scripts/extension-release-checks.test.ts` (extend) | test | request-response (injected fetch) | `describe('probePrivacyUrl')` 172-208 | exact |
| `scripts/workflow-gate.test.ts` (extend + fix counts) | test | file-I/O (text pin) | itself | exact |
| `scripts/extension-release-gate.test.ts` (extend + fix counts) | test | file-I/O (text pin) | itself | exact |
| verify/CI parity test (new `scripts/verify-parity.test.ts` or a describe in `workflow-gate.test.ts`) | test | file-I/O + transform | `workflow-gate.test.ts` `jobs()` helper (26-41) + the planted-mutant test in `extension-release-gate.test.ts` (240-249) | role-match |
| `scripts/live-smoke-gate.test.ts` (run only, no edit expected) | test | file-I/O | n/a | n/a |
| `docs/RUNBOOK.md` (rows ~216, ~310-331) | docs | n/a | existing rows | exact |
| `docs/DEPLOY-CHECKLIST.md` (~100-107, ~269-287) | docs | n/a | existing prose | exact |

## Pattern Assignments

### `.github/workflows/ci.yml` smoke step (config, batch)

**Analog:** `E2E + axe`, `ci.yml` 131-140. Insert directly after line 140 and before the `# A red or flaky E2E...` comment at 141, so the single trace upload (143-150, `if: failure()`, path `apps/web/test-results/`) covers both.

```yaml
      # --fail-on-flaky-tests: a test that passes only on its CI retry fails the job (TEST-03).
      - name: E2E + axe
        run: pnpm --filter web exec playwright test --project=${{ matrix.target }} --fail-on-flaky-tests
        env:
          PUBLIC_SITE_URL: ${{ vars.PUBLIC_SITE_URL }}
          BASE_PATH: ${{ matrix.target == 'root' && vars.BASE_PATH || '' }}
          PUBLIC_ANALYTICS_HOST: ${{ matrix.target == 'root' && vars.PUBLIC_ANALYTICS_HOST || '' }}
          PUBLIC_ANALYTICS_WEBSITE_ID: ${{ matrix.target == 'root' && vars.PUBLIC_ANALYTICS_WEBSITE_ID || '' }}
          PUBLIC_WEB3FORMS_KEY: ${{ matrix.target == 'root' && vars.PUBLIC_WEB3FORMS_KEY || '' }}
          PUBLIC_CONTACT_EMAIL: ${{ matrix.target == 'root' && vars.PUBLIC_CONTACT_EMAIL || '' }}
```
Copy the six env lines verbatim. New step: `run: node scripts/smoke.mjs --local --target ${{ matrix.target }}`, no `if:`, no `continue-on-error`, no `|| true`, and do NOT put `--fail-on-flaky-tests` in the run line (`test-lanes.test.ts:378-383` requires exactly one run line with it).

**Tests this breaks (update in the same commit), `scripts/workflow-gate.test.ts`:**
- 140: `count(quality, GATED_BASE_PATH)` 4 -> 5.
- 161-165: `blocks` 5 -> 6, `ownerBlocks` 4 -> 5, fix the "fifth block" comment (line 163-164).
- 168/170: per-owner-key counts follow `ownerBlocks`.
- 172-173: `PUBLIC_SITE_URL` counts follow `blocks`.
- 175-176: `GATED_BASE_PATH` 4 -> 5; `count(text, 'vars.BASE_PATH')` 5 -> 6.
- 252-254: `count(text,'uses: ')` stays 8 (add no `uses:`, not even in a comment).

**New smoke-gate tests (D-04), copy the slicing style of the trace-upload test** (`workflow-gate.test.ts` 256-266):
```ts
const quality = job('quality');
const e2e = quality.indexOf('name: E2E + axe');
const upload = quality.indexOf('name: Upload E2E traces on failure');
expect(e2e).toBeGreaterThan(-1);
expect(upload).toBeGreaterThan(e2e);
const step = quality.slice(upload, quality.indexOf('- name:', upload + 1));
expect(step).toContain('if: failure()');
```
For smoke: index > `name: E2E + axe`, index < `uses: actions/upload-pages-artifact@`, step slice contains no `if:`, `continue-on-error`, `|| true`; its env lines equal the Build step env block (extract by slicing the step the same way); `quality` has no `continue-on-error` anywhere.

---

### `.github/workflows/ci.yml` actionlint install (config, file-I/O)

**Analog:** gitleaks install, `ci.yml` 16-18 (env) and 34-40:
```yaml
env:
  GITLEAKS_VERSION: 8.30.1
  GITLEAKS_SHA256: 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
...
      - name: Install gitleaks (pinned, checksum-verified)
        run: |
          curl -sSfL -o "$RUNNER_TEMP/gitleaks.tgz" \
            "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
          echo "${GITLEAKS_SHA256}  $RUNNER_TEMP/gitleaks.tgz" | sha256sum -c -
          tar -xzf "$RUNNER_TEMP/gitleaks.tgz" -C "$RUNNER_TEMP" gitleaks
          echo "$RUNNER_TEMP" >> "$GITHUB_PATH"
```
Add `ACTIONLINT_VERSION: 1.7.12` and `ACTIONLINT_SHA256: 8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8` at workflow env (after line 18). Add install step (asset `actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz`, member `actionlint`) then `- name: Lint workflows` / `run: node scripts/actionlint.mjs` after it in `hygiene` (after `ui-class-guard`, line 50). Install must precede lint (`GITHUB_PATH` takes effect next step). RESEARCH A3: confirm the tar member name with `tar -tzf` in a scratch dir.

**Tests to update** (`workflow-gate.test.ts`):
- 414-423 (`no remote side effects`) currently asserts every `https://github.com/` URL contains `/gitleaks/gitleaks/releases/download/`; widen to an allowlist of `/gitleaks/gitleaks/releases/download/` and `/rhysd/actionlint/releases/download/`.
- 104-109 gitleaks asserts are `>=`, remain green.
- Existing constants to mirror for new ones (lines 18-20): `const GITLEAKS_SHA256 = '551f...'`, `const GITLEAKS_DOWNLOAD = 'gitleaks_${GITLEAKS_VERSION}_linux_x64'`.
- New: workflow `ACTIONLINT_VERSION` equals `PINNED_VERSION` parsed from `scripts/actionlint.mjs` (`/PINNED_VERSION = '([^']+)'/`); SHA is 64 hex; install step inside `hygiene` and has `sha256sum -c -`; install index < `node scripts/actionlint.mjs` index; no `uses:` mentioning actionlint.

---

### `scripts/actionlint.mjs` (utility, transform)

**Analog:** itself, lines 55-58 (the only edit; keep the strings pinned by `live-smoke-gate.test.ts:286-296` and `extension-release-gate.test.ts:252-264`: `readdirSync`, `.github/workflows`, the `\.ya?ml$` regex, the fail-closed message at line 68):
```js
const { bin, version } = resolveBinary();
if (version !== PINNED_VERSION) {
	console.warn(`actionlint ${version} found; pinned version is ${PINNED_VERSION}`);
}
```
Change to: when `process.env.CI` is set, `console.error` the same message and `process.exit(1)`; otherwise keep the warn. Match the file's existing tabs and `process.exit(1)` style (see 35-37). Note the version string compared is the first stdout line of `actionlint -version` (line 27).

---

### `scripts/actionlint.test.ts` (new, test, spawn + exit code)

**Analog (spawn pattern):** `scripts/extension-release-checks.test.ts` 282-313 spawns the real CLI with a tmp dir and an explicit env, then asserts `status` and `stderr`:
```ts
return spawnSync(process.execPath, [CLI, 'version', ...], {
	encoding: 'utf8',
	env: { ...process.env, RELEASE_TAG: '' }
});
...
expect(r.status).toBe(1);
expect(r.stderr).toContain('Release check failed');
```
Plus the `withTmp` helper (`extension-release-checks.test.ts` 22-29: `mkdtempSync(join(tmpdir(), ...))` in try/finally `rmSync`). Chmod pattern for an executable stub: `precommit.test.ts` line 78 (`chmodSync(hook, 0o755)`).

**Gap:** no existing test builds a stub binary reachable via an env var. A stub must answer `-version` with one line. On win32 `spawnSync(bin)` cannot run a `#!/bin/sh` stub or reliably a `.cmd`. Planner choices: (a) POSIX stub (`#!/bin/sh\necho 1.7.11`) with `test.skipIf(process.platform === 'win32')` plus a text-level pin of the CI branch, or (b) extract the verdict into a tiny pure helper and test it directly on both platforms. The gate must be proven: one test with `CI=1` expects exit 1 and the message; one without `CI` (delete it from the child env: `const { CI, ...env } = process.env`) expects exit 0 plus the warning. Pass explicit workflow file args so no real actionlint run is needed (`spawnSync(bin, files)` at line 75 would be the stub too).

---

### `scripts/extension-release-checks.mjs` (`checkCiGreen`, `ci-status`) (utility, request-response)

**Analog:** `probePrivacyUrl` lines 66-85 and the CLI branch lines 170-174, plus `fail()` 132-135 and the usage strings at line 5 and 196-198.

Core pattern to copy (lines 71-85):
```js
export async function probePrivacyUrl({ siteUrl, fetchImpl = fetch }) {
	const url = `${siteUrl}/legal/privacy/`;
	try {
		// shortcut: single attempt, no retry; a Pages blip fails the release job and the owner re-runs (releases are rare)
		const res = await fetchImpl(url, { signal: AbortSignal.timeout(15_000) });
		if (res.status !== 200) return [`${url} answered ${res.status}, expected 200`];
		...
		return [];
	} catch (e) {
		return [`${url} could not be fetched: ${e instanceof Error ? e.message : String(e)}`];
	}
}
```
CLI branch to copy (170-174):
```js
} else if (cmd === 'probe') {
	const siteUrl = resolveSiteUrl(process.env);
	const problems = await probePrivacyUrl({ siteUrl });
	if (problems.length) fail(problems);
	console.log(`probed ${siteUrl}/legal/privacy/`);
}
```
Design (from 20-RESEARCH 312-336, which is the shape to follow): `checkCiGreen({ repo, sha, token, fetchImpl = fetch })` returning `string[]`; validate `repo` (`/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/`) and 40-hex `sha` before building the URL; GET `https://api.github.com/repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&branch=main&event=push&per_page=100`; re-filter in code on `head_sha`, `head_branch === 'main'`, `event === 'push'`; pass iff some run has `status === 'completed' && conclusion === 'success'`; fail closed on non-200, throw, `total_count > workflow_runs.length`. CLI branch `ci-status`: `repo = process.env.GITHUB_REPOSITORY`, `token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN`, `sha` from `git rev-parse HEAD` (same call as `checkAncestor` line 60: `git('rev-parse', 'HEAD').stdout.trim()`), then `fail(problems)` / `console.log(...)`. Error text must tell the owner to re-run once `ci` is green and name the tip-of-push and cancelled-run causes (RESEARCH Pitfall 3). Add `ci-status` to the header usage line (5) and the else-branch usage string (196-198).

---

### `scripts/extension-release-checks.test.ts` (extend, test, injected fetch)

**Analog:** `describe('probePrivacyUrl')`, lines 172-208. Add `checkCiGreen` to the import block (11-17). Reuse this stub shape:
```ts
const stub = (status: number, body: string) => {
	const urls: string[] = [];
	const fetchImpl = (async (url: string) => {
		urls.push(url);
		return new Response(body, { status });
	}) as unknown as typeof fetch;
	return { urls, fetchImpl };
};
```
Body is `JSON.stringify({ total_count, workflow_runs: [...] })`. Matrix: success on main/push/sha passes and URL contains `head_sha=<sha>&branch=main&event=push`; in-progress (`conclusion: null`); cancelled; failure; only `pull_request` event with `head_branch: 'main'`; only `workflow_dispatch`; wrong `head_sha`; empty list; non-200; `total_count` > length; bad repo; bad sha. Rejected fetch case copies lines 202-207 (`throw new Error('boom')` -> `expect(p.join('\n')).toContain('boom')`). CLI exit-2 test at 312 already covers unknown command; optionally add `ci-status` with no env exits 1.

---

### `.github/workflows/extension-release.yml` ci-status step (config, request-response)

**Analog:** `Tag commit is on main`, lines 38-40, plus the release step's token block, lines 71-75:
```yaml
      - name: Tag commit is on main
        if: github.event_name == 'push'
        run: node scripts/extension-release-checks.mjs ancestor
...
      - name: Create draft release
        if: github.event_name == 'push'
        env:
          GH_TOKEN: ${{ github.token }}
```
Insert directly after line 40:
```yaml
      - name: Tag commit has a green ci run
        if: github.event_name == 'push'
        env:
          GH_TOKEN: ${{ github.token }}
        run: node scripts/extension-release-checks.mjs ci-status
```
Job permissions (lines 25-26): keep `contents: write` first, then add `actions: read`, so the literal `'    permissions:\n      contents: write\n'` assertion (gate test line 100) still matches. No `${{` in any `run:` line.

**Tests to update, `scripts/extension-release-gate.test.ts`:**
- 100-101: keep the `contents: write` assertion; add `actions: read` appears once and no `actions: write`.
- 106-111: `count(text, 'GH_TOKEN: ${{ github.token }}')` 1 -> 2 and `count(text, 'github.token')` 1 -> 2; add that `stepOf` the ci-status step and the release step are the only two holding `GH_TOKEN`.
- 28-33 constants: add `const CI_STATUS = 'node scripts/extension-release-checks.mjs ci-status';` and insert it in `ORDER` (144-157) between `ANCESTOR` and `VITEST`; "each gate step exactly once" (166-168) then covers it.
- 205-209 (`only the ancestor step and the draft publish step are push-only`): count 2 -> 3, add `expect(stepOf(text, CI_STATUS)).toContain(PUSH_ONLY)`, rename the title; assert the step's `if:` line is exactly `if: github.event_name == 'push'` and `text` has no `continue-on-error`.
- 240-249 planted-mutant test: add a `ciStatusProblems(src)` predicate in the style of `publishProblems` (48-55) and mutants for removed step, weakened `if:` (`|| true`), moved after `gh release create`, and dropped `actions: read`, each asserted via `toContain(...)`. Existing helpers to reuse: `stepOf` (42-47), `count` (38-40), `releaseJob` (68-73).
- Unchanged and still green: `uses:` counts 116-123 (3), `workflow_dispatch` count, no `inputs.`.

---

### `package.json` `hygiene:commits` + `verify` (config)

**Analog:** adjacent hygiene scripts, lines 31-33:
```json
"secrets:canary": "node scripts/gitleaks-canary.mjs",
"secrets:scan": "node scripts/gitleaks.mjs history",
"lint:workflows": "node scripts/actionlint.mjs",
```
Add `"hygiene:commits": "node scripts/commit-hygiene.mjs --history"` there. In `verify` (line 44) insert `pnpm hygiene:commits` between `pnpm fixtures:check` and `pnpm secrets:canary`. This keeps the pinned neighbours intact: `' && pnpm test:e2e && pnpm smoke:local && pnpm audit:deps && '` (`workflow-gate.test.ts:380`) and the `ext:*` tail regex (371). Add test assertions in the same style as 376-382: `pkg.scripts['hygiene:commits']` equals the exact body, `verify.split('pnpm hygiene:commits').length - 1` is 1, index lies before `pnpm secrets:canary`.

---

### Verify/CI parity test (test, file-I/O + transform)

**Analog:** helper block `workflow-gate.test.ts` 26-41 (`jobs()` regex split of the `jobs:` section) and the planted-mutant proof, `extension-release-gate.test.ts` 240-249. Put it in `workflow-gate.test.ts` (reuse `job('hygiene')` and `count`) or a new file that copies those helpers.

```ts
function jobs(): Map<string, string> {
	const start = text.indexOf('\njobs:\n');
	...
	for (const m of section.matchAll(/^ {2}([a-z_]+):\n([\s\S]*?)(?=^ {2}[a-z_]+:\n|(?![\s\S]))/gm)) {
		out.set(m[1], m[2]);
	}
```
Algorithm (RESEARCH 196): extract single-line `run:` commands of the `hygiene` job; skip steps whose `name:` starts with `Install ` (multi-line `run: |`); expand `verify` into its `pnpm <script>` tokens and map each to `pkg.scripts[name]`; each CI command must equal one such body, with one explicit pairing `'gitleaks git --no-banner --redact --config .gitleaks.toml .'` -> `secrets:scan` (CI runs the binary, the script wraps it). Expected pairs today: commit-hygiene -> `hygiene:commits`, canary -> `secrets:canary`, guard-real-data -> `guard`, banned-terms -> `banned`, ui-class-guard -> `ui:guard`, actionlint -> `lint:workflows`. Make the predicate a function returning `string[]` so mutants can be run against it: extra `run: node scripts/new-gate.mjs` step is reported; `verify` without `pnpm hygiene:commits` reports commit-hygiene; assert extractor returns >= 5 commands (non-vacuity).

---

### `docs/RUNBOOK.md` and `docs/DEPLOY-CHECKLIST.md` (docs)

No test pins these rows beyond command names (`runbook.test.ts:289` names `pnpm verify`; `deploy-checklist.test.ts` and `extension-docs.test.ts` unaffected per RESEARCH 260-267). Edit in place:
- `docs/RUNBOOK.md:216` (Everything row): mention commit-hygiene and smoke in the verify description.
- `docs/RUNBOOK.md:310-331` (extension release steps 1-5) and `docs/DEPLOY-CHECKLIST.md:269-287` (item 4, steps 1-3): the existing wording is "wait for ci to go green BEFORE any tag exists: the workflow fails a tag whose commit is not an ancestor of `main`". Extend with: the tag must point at the tip of a push to `main` with a green push-triggered `ci` run; the release job refuses otherwise (cancelled, superseded or missing run) and the fix is to re-run `ci` or push again, then re-run the release workflow.
- `docs/DEPLOY-CHECKLIST.md:100-107`: add smoke and workflow lint to the list of failures that block deploy ("A failing typecheck, lint, unit, build, CSP, end-to-end, accessibility, secret-scan, or real-data check...").
- README verify-chain text is Phase 21 (DOCS-02); do not touch.

## Shared Patterns

### Pinned third-party binary
**Source:** `.github/workflows/ci.yml` 16-18 and 34-40 (excerpted above).
**Apply to:** the actionlint install. Version and SHA in workflow `env`, `curl -sSfL`, `sha256sum -c -`, `tar -xzf ... <member>`, `$GITHUB_PATH`. No `uses:` line.

### Pure `string[]` problem checkers with injectable I/O
**Source:** `scripts/extension-release-checks.mjs` (`checkVersions`, `checkAncestor`, `probePrivacyUrl`); CLI wrapper calls `fail(problems)` (132-135) which prints `Release check failed (N):` and exits 1.
**Apply to:** `checkCiGreen`, and the parity predicate in tests.

### Text-pin gate tests with planted mutants
**Source:** `scripts/extension-release-gate.test.ts` 48-55, 240-249; `scripts/workflow-gate.test.ts` 256-266.
**Apply to:** smoke-step, actionlint-install, ci-status-step and parity tests. Every new gate needs a mutant that goes red (D-15), run once and reverted.

### Count-pinned assertions
**Source:** both gate tests. Every workflow edit changes counts in more than one test file (lessons.md rule, D-16): run `pnpm test:unit` in full, not just the quick files, before the push.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| Stub-binary reachable through an env var (for `actionlint.test.ts`) | test fixture | spawn | No test builds a fake executable behind `*_BIN`; `precommit.test.ts:92` only probes a real gitleaks. Use the `withTmp` + `chmodSync` pieces and decide POSIX-only vs extracted pure helper (see that section). |
| `smoke --local` on Linux | n/a | n/a | RESEARCH A4: first Linux run happens in CI; accepted residual risk under D-17. |

## Metadata

**Analog search scope:** `.github/workflows/`, `scripts/*.mjs`, `scripts/*.test.ts`, root `package.json`, `docs/RUNBOOK.md`, `docs/DEPLOY-CHECKLIST.md`
**Files scanned:** about 20 read, 55 test files listed
**Pattern extraction date:** 2026-12-08
