---
phase: 21-site-docs-rollback-drill
reviewed: 2026-12-08T00:00:00Z
depth: standard
files_reviewed: 31
files_reviewed_list:
  - .github/workflows/ci.yml
  - README.md
  - docs/RUNBOOK.md
  - docs/EXTENSION-INSTALL.md
  - apps/web/src/lib/components/layout/SiteFooter.svelte
  - apps/web/src/routes/(marketing)/legal/privacy/+page.svelte
  - apps/web/tests/e2e/layout.spec.ts
  - apps/web/tests/e2e/marketing.spec.ts
  - apps/web/tests/e2e/routes.ts
  - scripts/privacy-contact.test.ts
  - scripts/stale-records.test.ts
  - scripts/readme.test.ts
  - scripts/runbook.test.ts
  - scripts/workflow-gate.test.ts
  - scripts/extension-docs.test.ts
  - scripts/lib/audit-exceptions.mjs
  - scripts/lib/test-lane-rules.mjs
  - tooling/vitest/lanes.ts
  - pnpm-workspace.yaml
  - vitest.config.ts
  - apps/web/vite.config.ts
  - apps/web/vitest.config files (browser, serial, browser-serial)
  - apps/extension/vitest.config.ts
  - apps/extension/vitest.browser.config.ts
  - packages/brand/vitest.config.ts
  - packages/core/vitest.config.ts
  - packages/core/vitest.serial.config.ts
  - scripts/vitest.config.ts
  - scripts/vitest.serial.config.ts
findings:
  critical: 0
  warning: 6
  info: 7
  total: 13
status: issues_found
---

# Phase 21: Code Review Report

**Reviewed:** 2026-12-08
**Depth:** standard
**Files Reviewed:** 31 (diff `2a201ac..HEAD`, `.planning` excluded)
**Status:** issues_found

## Summary

I read the diff in full. I cross-checked the RUNBOOK commands against `.github/workflows/ci.yml`,
`live-smoke.yml` and `scripts/smoke.mjs`, and five README script rows against `package.json` and the
scripts. I checked the lockfile and installed versions behind the stale-record claims.

Things that hold up:
- `retention-days: 7` sits on the `Upload Pages artifact` step (ci.yml:188-191) and nothing else in
  ci.yml changed.
- The minimatch audit exception removal is correct. `pnpm-lock.yaml` resolves only `minimatch@11.0.10`
  (lines 1870 and 3895), and the removal is consistent across `audit-exceptions.mjs`,
  `pnpm-workspace.yaml` and the new test.
- The Vitest 5.1.2 and Playwright 1.65.1 citations match the installed `node_modules`.
- The Svelte link markup is sound: `rel="external"`, no `target`, and `min-h-11` gives a 44px target.
- The new Svelte code adds no client JS.
- Brand and compliance copy are intact. The pinned "Not affiliated with or endorsed by Zillow Group."
  line is untouched, and the new copy never implies brokerage, appraisal or investment advice.
- README rows spot-checked: `smoke`, `smoke:local`, `lint:workflows`, `guard` and `test:e2e` are
  accurate. `check` is slightly imprecise (IN-05).

No Critical issues. The weaknesses are in the operator procedure (a rollback under pressure) and in
oracle tests that are looser or tighter than they look.

## Warnings

### WR-01: Rollback procedure never says which previous run is eligible; runs built before this phase have a 1-day artifact

**Status: fixed in 5276d62.**

**File:** `docs/RUNBOOK.md:89-100`
**Issue:** "Take the previous green `ci` run on `main`" and "possible for 7 days after the run" are
only true for runs created after the `retention-days: 7` commit. Every earlier run uploaded its
`github-pages` artifact with the action default of 1 day. The text also does not say the run must be
a push run on `main` whose `deploy` job actually succeeded. A green run with `PAGES_ENABLED` off, or a
docs-only run whose artifact was never uploaded, is also "green". `gh run list` as given (line 94)
has no `--status success --event push` filter.
**Failing scenario:** Two days after this lands, the operator picks the last green run before the
bad commit. It predates the retention change, so its artifact expired a day after it was built.
`gh run rerun --job` succeeds in queueing, then the `deploy` job fails at `deploy-pages` with no
artifact. That is a wasted attempt during an incident, on a path the runbook calls "at once".
**Fix:** Say the 7 days apply only to runs from commit `<sha of the retention commit>` onward. Add
`--status success --event push` to the `gh run list` line. Add a pre-check: the run's `deploy` job
shows `success`, and the run page lists a `github-pages` artifact (`gh api repos/.../actions/runs/<id>/artifacts`).
Otherwise fall back to the revert path.

### WR-02: The "superseded" and manual-dispatch fallback is incomplete and can test the wrong thing

**Status: fixed in 5276d62.**

**File:** `docs/RUNBOOK.md:114-121`, `.github/workflows/live-smoke.yml:49-55`
**Issue:** There are three problems.
1. The runbook says to dispatch `live-smoke` "with `base_url` and `expect_version` set" but gives no
   command. The only dispatch command in the file (line 217) sets `base_url` only. In that case
   `SMOKE_EXPECT_VERSION` falls to `github.sha`, the default-branch tip, which is the bad build.
   That is exit 3 after a 10-minute poll (`live-smoke.yml` lines 49-55).
2. A dispatch checks out `github.sha`, so it runs the tip's smoke suite against the rolled-back site.
   A suite that encodes newer routes or copy can fail on the old build for reasons that are not a
   regression.
3. A superseded result during a rollback means the origin is serving a commit ahead of the
   rolled-back one (`classifyServed` returns `superseded` only for `ahead`). The runbook treats this as
   a verification gap. It actually means the rollback has been overwritten. Step 1, `version.json`
   reporting the rolled-back SHA, is the contradicting evidence, and the text does not say what to do
   when the two disagree.
**Failing scenario:** Under pressure the operator copies the line-217 command, gets a red exit 3 ten
minutes later, and concludes the rollback failed when it was fine.
**Fix:** Give the exact command: `gh workflow run live-smoke.yml --repo wolfwdavid/tran_real_estate -f base_url=https://wolfwdavid.github.io/tran_real_estate/ -f expect_version=<rolled-back-sha>`.
State that a dispatch runs the tip's suite (a failure on a rolled-back build needs reading, not
panic). State that superseded during a rollback means "a newer deploy overwrote the rollback: re-check
step 1 and the Actions page for a push".

### WR-03: Step 1 tells the operator to cache-bust, and the same file says the CDN ignores the query

**Status: fixed in 5276d62.**

**File:** `docs/RUNBOOK.md:112-113` versus `docs/RUNBOOK.md:222-223`
**Issue:** Step 1 says "Add a query string to bust the cache (`?_=<n>`); Pages sends `max-age=600`".
The "CDN note" 110 lines later says "the Pages CDN ignores the `?_=` cache-busting query". A query
string helps only the browser cache, not the CDN, and no command is given. The drill's own
verification at 01:49:08 passed only because Pages purges on deploy.
**Failing scenario:** The CDN serves the old `version.json` after the deploy. The operator sees the
newer SHA with `?_=1`, then `?_=2`, concludes the rollback did not happen, and re-runs the deploy job
or pushes. That makes things worse.
**Fix:** Give a command, `curl -s -H 'Cache-Control: no-cache' "https://wolfwdavid.github.io/tran_real_estate/_app/version.json?_=$(date +%s)"`.
Reconcile with the CDN note: the query defeats browser caching only, so a stale answer means wait for
the purge, up to 10 minutes (the smoke's own poll window), not retry.

### WR-04: `workflow-gate.test.ts` retention pin is not scoped to the upload step

**Status: fixed in 4a606b4.**

**File:** `scripts/workflow-gate.test.ts:88-93`
**Issue:** `quality.slice(upload)` runs from the upload step to the end of the job. The assertion
`/^\s+retention-days: 7$/m` is satisfied by any later step in `quality` that has `retention-days: 7`.
It is also satisfied by a different step if the upload line is deleted and another is added. Today
the upload is the last step in the job, so the test is correct only by position.
**Failing scenario:** Someone moves the upload step above the "Upload E2E traces on failure" step
(which has `retention-days: 14`), or adds a later artifact step with `retention-days: 7`, and removes
the Pages one. The test stays green and the deploy-only rollback window silently becomes 1 day,
exactly the failure WR-01 describes.
**Fix:** Slice only the step: from `upload` to the next `\n      - ` (or `- name:`) and match inside that
slice.

### WR-05: README test pins can be satisfied anywhere in the file

**Status: fixed in bfa3763.**

**File:** `scripts/readme.test.ts:62-67`, `scripts/readme.test.ts:76-81`
**Issue:**
- The build test uses `expect(readme).toContain('build:' + t)` and
  `readme.toContain('three builds')` over the whole file. `build:sub` can disappear from the Commands
  table and the test still passes if the name appears in prose, as in the Setup text.
- The Commands-table test (lines 52-56) does enforce rows, but the deletion guard for the verify
  chain (`paragraph(...)` with `'\n\n'` end) depends on the paragraph staying unbroken. Adding a blank
  line inside the list silently truncates the listed steps and the test then fails with a confusing
  diff, not a clear message.
**Failing scenario:** A Commands row is deleted; the row test catches it. A build-target sentence is
reworded; the build test passes against any stray `build:root` mention. The oracle proves less than
its title says.
**Fix:** Match the build names against the Commands-table `rows` (already computed), not the whole
file. Compare `rows` to `TARGETS.map(t => 'build:' + t)`.

### WR-06: `stale-records.test.ts` is a one-GHSA test with a general header, and the version regex misses suffixed keys

**Status: fixed in 053217c.**

**File:** `scripts/stale-records.test.ts:1-3`, `scripts/stale-records.test.ts:14-17`
**Issue:**
- The header says "an audit exception whose vulnerable version is gone from the lockfile is deleted,
  not kept". The test checks only `GHSA-g3hv-75wg-m249`. The remaining exception
  (`GHSA-gcqx-w48m-w2h4`, deepmerge) gets no staleness guard.
- The version scan `^ {2}minimatch@(\d+)\.(\d+)\.(\d+):` requires `:` right after the patch number.
  A pnpm key with a peer suffix (`minimatch@10.2.6(foo):`) or a prerelease (`minimatch@11.0.0-rc.1:`)
  is skipped, so the "vulnerable" branch is never taken for it. That makes the `return` early-exit the
  wrong way, and the test stays green while a vulnerable resolution exists. This is speculative for
  minimatch today (the lockfile shows only 11.0.10), but the matcher is the guard.
- When `vulnerable` is true the test returns having made no assertion.
**Failing scenario:** A lockfile bump pulls `minimatch@10.2.7(peer)`. The scan sees no vulnerable
version and the test demands that no exception exist, which is the wrong direction for an
audit that would then flag it.
**Fix:** Allow a suffix, `/^ {2}'?minimatch@(\d+)\.(\d+)\.(\d+)[^:]*:/gm`. Treat prerelease as below its
release (conservative). Generalize to `for (const e of AUDIT_EXCEPTIONS)` or narrow the header
comment to what is checked.

## Info

### IN-01: The repository URL appears as a literal in three source files plus tests, with no constant

**File:** `apps/web/src/lib/components/layout/SiteFooter.svelte:103`, `apps/web/src/routes/(marketing)/legal/privacy/+page.svelte:118,141`, `apps/web/tests/e2e/layout.spec.ts:108`, `scripts/privacy-contact.test.ts:15-16`
**Issue:** `https://github.com/wolfwdavid/tran_real_estate/releases` and `/issues` are hand-typed in
the footer, privacy page, e2e spec, unit test and docs. A repo rename breaks them in different ways at
different times. `#lib/site.ts` already holds `SITE_ORIGIN` and `SITE_BASE`, so a `REPO_URL` belongs
there.
**Fix:** Export `REPO_URL`, `RELEASES_URL = ${REPO_URL}/releases` and `ISSUES_URL` from `#lib/site.ts`.
Use them in both Svelte files. The footer literal exists today so the test regex can find it, which
`scripts/privacy-contact.test.ts` then pins (a tool-driven choice, not a requirement). Keep the
tests' literal as the independent oracle.

### IN-02: Footer external link gives no external-site cue and sits under "Learn"

**File:** `apps/web/src/lib/components/layout/SiteFooter.svelte:101-109`
**Issue:** Privacy uses `ExternalLink`, which adds an icon and the sr-only "(opens external site)".
The footer anchor is a bare same-tab `rel="external"` link and every other footer link is internal.
A screen-reader or keyboard user leaves the app with no warning, and the link is filed under the
"Learn" heading although it is a download. The label also differs from the privacy page's name
("Sponsored Listing Filter extension" versus "Sponsored Listing Filter — for Zillow").
**Fix:** Add a visually hidden " (opens GitHub)" suffix, or use a visible icon. Consider a "More"
group, and use one product name in both places. Neither is a compliance problem: the footer label does
not name Zillow.

### IN-03: `layout.spec.ts` footer test checks only the `href`

**File:** `apps/web/tests/e2e/layout.spec.ts:98-111`
**Issue:** The e2e asserts the link exists and its `href`. It does not assert `rel="external"`. It
also does not assert the absence of `target`, though the unit text oracle does. Both are visible in
the compiled page, and only the text oracle (which reads source) protects them.
**Fix:** Add `await expect(link).toHaveAttribute('rel', 'external')` and
`await expect(link).not.toHaveAttribute('target')`.

### IN-04: Over-claiming and brittleness in `runbook.test.ts`

**Status: open. The procedure pins touched by the WR-01..03 rewording now assert facts (commit 5276d62); the rest of this note is unchanged.**

**File:** `scripts/runbook.test.ts:158-168`, `scripts/runbook.test.ts:244-248`
**Issue:** The procedure text is pinned by exact sentences:
- `/no other `ci` run is queued or running on `main`/`
- `/Never leave the old build live unintentionally/`
- `/the deploy job id of the attempt being re-run/`
- `/failed `gh run rerun` with a 5xx changes nothing/`
- `/retry once/`

A legitimate rewording of the procedure (for example fixing WR-01 to WR-03) fails these tests even
though the meaning is unchanged. They are inside `describe('Rollback drill record')` but pin
procedure, not record. `expect(drill).not.toMatch(/TBD|TODO|placeholder|<[^>]+>/)` blocks the word
"placeholder" and any `<...>` in the record, and the global
`expect(DOC).not.toMatch(/verif\w* on the first drill/)` bans a phrase everywhere. The SHA and
run-id equality pins at lines 217-221 are fine, because they are the record.
**Fix:** Keep exact pins for the record (SHAs, ids, durations). For procedure, assert structure
(a command with `--job <deploy-job-id>` exists, the 7-day figure matches `ci.yml`) and not sentences.
Cross-check the doc's `retention-days: 7` against `ci.yml` rather than against a second hardcoded 7.

### IN-05: README `pnpm check` row is imprecise

**File:** `README.md:82`
**Issue:** It says "`svelte-kit sync` plus `svelte-check` and `tsc --noEmit` across the workspace".
`pnpm -r --if-present check` runs these per package: `apps/web` runs `svelte-kit sync`, `svelte-check`
and `tsc -p src/service-worker/tsconfig.json`. `apps/extension` runs `wxt prepare` and `svelte-check`.
`packages/*` run `tsc --noEmit`. Not wrong enough to mislead, but nothing tests it.
**Fix:** "`svelte-kit sync` / `wxt prepare`, `svelte-check` and `tsc` per package".

### IN-06: Prettier-hostile long comment lines in lane files, and the Vitest-citation sweep covers three files

**File:** `scripts/lib/test-lane-rules.mjs:16`, `tooling/vitest/lanes.ts:119`, `vitest.config.ts:6`, `scripts/stale-records.test.ts:64-70`
**Issue:** The new comments are single lines of 200+ characters. Prettier does not wrap comments, so
`pnpm lint` passes but the lines are unreadable. The sweep for `Vitest 4.1.12` covers exactly the
three files edited. Other tracked files that cite the old version (`docs/test-evidence/2026-11-10.md`)
are correctly historical, but a new stale citation elsewhere is not guarded. The `Playwright 1.63.0`
citation removed from `test-lane-rules.mjs` has no guard at all.
**Fix:** Wrap the comments at about 100 columns. Make the sweep `git grep` over source files,
excluding dated evidence docs.

### IN-07: Fragile pieces of the lane-import sweep

**File:** `scripts/stale-records.test.ts:33-52`
**Issue:**
- `git ls-files` lists a tracked file that was deleted in the working tree, and `read(f)` then throws
  `ENOENT`. The test reports a crash, not "stale".
- The "relative import carries an extension" rule flags any relative `.svelte`, `.json` or `.css` import
  in a config file as bare, a false positive for a future legitimate import.
- `toBeGreaterThanOrEqual(12)` is an exact-count pin in disguise (13 today), which fails when a config
  is legitimately merged.
- `git` must be on `PATH` and a `.git` must exist. A source export or tarball run fails.

**Fix:** Filter with `existsSync`. Restrict the extension rule to `.ts` and `.mjs` specifiers. Express
the floor as the number of `vitest*.config.ts` files found, and keep the `.git` requirement documented.

---

_Reviewed: 2026-12-08_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Disposition (Phase 27)

Recorded 2026-12-19 under DEBT-13. Records only. WR-01 to WR-06 were already fixed (`5276d62`, `4a606b4`, `bfa3763`, `053217c`).

| Item | Disposition | Reason |
| ---- | ----------- | ------ |
| IN-01 repository URL is a literal in several files | Carried, not worth fixing now | The releases URL has a constant in `apps/web/src/lib/content/extension/install.ts`; the privacy page and tests still hold literals. A rename of the repository would need one sweep; the tests keep an independent literal on purpose. |
| IN-02 footer link has no external cue and sits under "Learn" | Carried | A copy and UI choice for the owner, not a compliance issue (the reviewer found none). Needs a code change, so not made here. |
| IN-03 e2e footer test asserts only the `href` | Carried | The unit text oracle covers `rel` and the absence of `target`; the e2e addition is a code change outside this plan. |
| IN-04 `runbook.test.ts` pins procedure wording tightly | Carried (partly improved) | The pins touched by the WR-01 to WR-03 rewording were rewritten to assert facts in `5276d62`. The remaining sentence pins are test-only brittleness with no wrong behaviour. |
| IN-05 README `pnpm check` row imprecise | Fixed in plan 27-05 | The row now reads per package (web `svelte-kit sync`, `svelte-check`, `tsc` on the service worker; core and brand `tsc --noEmit`; extension `wxt prepare` and `svelte-check`; `README.md` line 82), in the same plan that pinned the README Routes table: `f91a7eed` and `01d7be64`. Checked against the current README. |
| IN-06 long comment lines; stale-citation sweep covers three files | Carried, not worth fixing | Cosmetic; `pnpm lint` passes. The sweep gap is theoretical until a new stale citation appears. |
| IN-07 fragile pieces of the lane-import sweep | Carried | Test-only edge cases (deleted tracked file, non-`.ts` imports, no `.git`); none is a defect today. |
