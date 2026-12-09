---
phase: 21-site-docs-rollback-drill
verified: 2026-12-08T21:15:00Z
status: human_needed
score: 5/5 must-haves verified (1 owner item: push 3; 1 documented README warning)
overrides_applied: 0
re_verification: false
noted_risks:
  - "SMOKE-09 / criterion 5: the drill record in docs/RUNBOOK.md (cbeb723) and planning records (4e90c1f) are local only; origin/main and the live site are at dfd7615. Owner item (push 3), not a code gap."
  - "DOCS-02: the README Routes table still omits about 13 pages. The stale count sentence was removed and the text now points to apps/web/tests/e2e/routes.ts as the complete list. Not named by the requirement, but a reader of the table sees an incomplete list."
  - "Rollback proof rests on _app/version.json and the smoke version test, because the old and new builds had identical site content (push 2 was docs-only)."
  - "First rollback attempt hit HTTP 502 from the GitHub API, changed nothing, and was retried once (recorded as a deviation)."
---

# Phase 21: Site, Docs & Rollback Drill Verification Report

**Phase Goal:** What the live site, the README, and the records say matches the repository, and the rollback path is proven on the live site.
**Verified:** 2026-12-08 against local HEAD 4e90c1f (origin/main and live site: dfd7615). Live site, GitHub run data and files were read directly; SUMMARY claims were not relied on.
**Status:** human_needed (all five criteria verified; the only open item is the owner's push 3 which publishes the RUNBOOK drill record)
**Re-verification:** No, initial verification.

## Observable truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Live privacy page shows the owner's contact route; no "before public launch" wording | VERIFIED | Live `curl https://wolfwdavid.github.io/tran_real_estate/legal/privacy/`: one link to `https://github.com/wolfwdavid/tran_real_estate/issues` (source `apps/web/src/routes/(marketing)/legal/privacy/+page.svelte:118`), zero matches for "before public launch" (source has no "launch" match). `scripts/privacy-contact.test.ts` passes. Live `_app/version.json` = `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3`, so this is the deployed build. |
| 2 | One-click Releases link from the site; EXTENSION-INSTALL gives the Releases URL; banned-word and non-affiliation tests pass | VERIFIED | Live privacy page has two `https://github.com/wolfwdavid/tran_real_estate/releases` hrefs (source `+page.svelte:141`, `SiteFooter.svelte:103`); live home page footer has `href="https://github.com/wolfwdavid/tran_real_estate/releases"`. `docs/EXTENSION-INSTALL.md:8` gives the Releases URL. `pnpm banned` passed (455 files); `scripts/extension-docs.test.ts` passed. |
| 3 | README matches the repo: verify chain, test:unit list, build count, script table | VERIFIED with a WARNING (Routes table) | Verify chain `README.md:116-120` lists every step of `package.json:45` in order; "three builds (root, sub, configured)" at `README.md:121`; `test:unit` row (`README.md:87`) lists web, core, brand, scripts, web-browser, extension plus the four serial lanes, extension-browser noted under `ext:test:browser`; script check: every `package.json` script except `prepare` has a README row (`prepare` is referenced via `hooks:install`). `scripts/readme.test.ts` passes. WARNING: the Routes table (`README.md:171-206`) is missing about 13 pages; the text at 171-176 says it lists app, marketing and legal pages and points to `apps/web/tests/e2e/routes.ts` for the complete list. I did not recount the omitted pages. |
| 4 | Audit ignored count equals recorded exceptions; Vitest configs import the lane manifest without the native-loader warning; guard comments cite Vitest 5 | VERIFIED | `pnpm-workspace.yaml` `audit.ignore` has one entry (GHSA-gcqx-w48m-w2h4); `scripts/lib/audit-exceptions.mjs` has the same single GHSA; `supply-chain.test.ts` (equality) passes; `pnpm audit:deps` exit 0 "No known vulnerabilities found". The lane manifest is `tooling/vitest/lanes.ts`, imported as `.ts` by `vitest.config.ts:2` and `apps/web/vitest.serial.config.ts:2`; the vitest run printed no native-loader warning (only the unrelated vite-plugin-svelte "no Svelte config" notice). Guard comments cite Vitest 5.1.2 (`vitest.config.ts:5`, `tooling/vitest/lanes.ts:119`, `packages/core/vitest.config.ts:7`); `stale-records.test.ts` passes and bans "Vitest 4.1.12". |
| 5 | Rollback performed once on the live site and recorded in docs/RUNBOOK.md | VERIFIED on GitHub and the live site; record is in the repo but not yet pushed | See "Rollback drill record vs GitHub" below. Record: `docs/RUNBOOK.md:142-161`. `scripts/runbook.test.ts` passes. |

**Score:** 5/5

### Classification of the unpushed state (criterion 5)

Criterion 5 reads "performed once on the live site and the result is recorded in docs/RUNBOOK.md". Both halves are true: the drill happened on the live site (GitHub facts below) and the record exists in docs/RUNBOOK.md in the repository (commit cbeb723, tested by runbook.test.ts). The record is not on GitHub yet because push 3 needs the owner's approval. This is an **owner/human item, not a gap**: no code or content is missing, and publishing is a single approved push. It does mean origin/main (and the repo as seen on GitHub) will not show the record until then. It also means no push-triggered ci or live-smoke has run on cbeb723/4e90c1f yet.

## Rollback drill record vs GitHub (field by field)

| Field in RUNBOOK | GitHub fact | Match |
|------------------|-------------|-------|
| Rolled back to `4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a` | run 48185498606 `headSha` = 4ee9176a1538...; `git rev-parse 4ee9176` same | yes |
| Rolled forward to `dfd76154c6802f1bcfb10c34deba4f87b16ef7c3` | run 48192295287 `headSha` = dfd76154...; live version.json = dfd76154... | yes |
| Rollback ci run 48185498606, attempt 2 at 01:48:24 | attempt 2, conclusion success; deploy job started 2026-12-09T01:48:24Z | yes |
| Pages artifact created 2026-12-08T23:46:15Z | artifacts API: `github-pages` created 2026-12-08T23:46:15Z, expires 2026-12-15T23:46:13Z (7 days, not expired) | yes |
| Rollback original deploy job 147914490814 | attempts/1 jobs: deploy id 147914490814, success | yes |
| Re-run attempt job 147976335069, 01:48:24 to 01:48:33, 9 s | started 01:48:24Z, completed 01:48:33Z, success | yes |
| Rollback live-smoke run 48207933492, event workflow_run, success ~01:50:21, SMOKE_EXPECT_VERSION 4ee9176..., 84 passed | event workflow_run, success, created 01:48:37Z, updated 01:50:25Z; log `SMOKE_EXPECT_VERSION: 4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a`; `84 tests/smoke/version.smoke.ts` (the "84" in the log line is the Playwright test index, so "84 passed" was not independently confirmed as a total; the run concluded success) | yes (84 count not re-verified) |
| Roll-forward ci run 48192295287, attempt 2 at 01:54:02 | attempt 2, success; deploy started 01:54:02Z | yes |
| Roll-forward original deploy job 147935344885 | attempts/1: deploy id 147935344885, success | yes |
| Re-run job 147978925658, 01:54:02 to 01:54:19 | started 01:54:02Z, completed 01:54:19Z, success | yes |
| Roll-forward live-smoke 48208706381, created 01:54:22, success ~01:55:49, SMOKE_EXPECT_VERSION dfd7615... | created 01:54:22Z, event workflow_run, success, updated 01:55:51Z; log `SMOKE_EXPECT_VERSION: dfd76154c6802f1bcfb10c34deba4f87b16ef7c3` | yes |
| Old build live 5 min 46 s (01:48:33 to 01:54:19) | 01:54:19 minus 01:48:33 = 5:46 | yes |
| "gh run list shows the live-smoke head as the default-branch tip" | both smoke runs report `head_sha` = dfd76154 (including the rollback smoke), as the RUNBOOK caveat says | yes |

No mismatches. Not independently verifiable from here: the 01:47:07 HTTP 502 and 01:49:08 version.json check (client-side events, not in GitHub's records); the "no 429" claim for the smoke runs was not grepped.

## Requirements coverage

| ID | Status | Evidence |
|----|--------|----------|
| SMOKE-09 | SATISFIED in the repo; publication of the record awaits owner push 3 | Criterion 5. |
| EXT-11 | SATISFIED | Criterion 2. |
| DOCS-01 | SATISFIED | Criterion 1. |
| DOCS-02 | SATISFIED for the four named items; Routes table incomplete (WARNING) | Criterion 3. |
| DOCS-03 | SATISFIED | Criterion 4. |

All five IDs are in REQUIREMENTS.md (lines 15, 32, 36-38) and claimed by plans 21-01..07. No orphaned requirement. REQUIREMENTS.md checkboxes (lines 15, 32, 36-38) and traceability rows (76, 84-87) still read Pending: a bookkeeping update for the orchestrator.

## Behavioral spot-checks

| Check | Result |
|-------|--------|
| `pnpm vitest run` privacy-contact, extension-docs, readme, stale-records, supply-chain, runbook, workflow-gate | 7 files, 156 tests passed (Vitest v5.1.2) |
| `pnpm banned` | passed, 455 files |
| `pnpm audit:deps` | exit 0, no known vulnerabilities |
| Live privacy page / home footer / version.json | as in the truths table |
| `git log origin/main..main` | cbeb723, 4e90c1f only |

Not run (per instructions): `pnpm verify`, E2E, builds.

## Anti-patterns

No new TBD/FIXME/XXX was sought beyond the phase's own tests (stale-records and runbook tests pass). No stubs found in the privacy page, footer or lane imports.

## Human verification required

### 1. Push 3 (publish the drill record)

**Test:** With owner approval, push cbeb723 and 4e90c1f to origin/main; confirm the resulting `ci` run is green and its chained `live-smoke` is green and not superseded, and that `docs/RUNBOOK.md` on GitHub shows the "Rollback drill" section.
**Expected:** Live site version.json = the new tip SHA; the record visible on GitHub.
**Why human:** Pushing needs the owner's approval; this verifier does not push.

### 2. Optional: complete the README Routes table

**Test:** Compare `README.md:177-206` with `apps/web/tests/e2e/routes.ts`; add the missing pages, or accept the pointer to routes.ts as the intended contract.
**Why human:** The requirement names verify chain, test:unit list, build count and script table, not routes, so this is the owner's call, not a blocker.

## Gaps Summary

No gaps. All five roadmap criteria are verified against the code, the live site and GitHub's run records, and the RUNBOOK drill record matches GitHub field by field. Remaining: owner push 3 (human item) and the README Routes-table incompleteness (warning).

---

_Verified: 2026-12-08_
_Verifier: Claude (gsd-verifier)_
