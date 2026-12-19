---
phase: 21-site-docs-rollback-drill
plan: 03
subsystem: docs
tags: [readme, drift-test, vitest]
requires:
  - phase: 21-02
    provides: stale records corrected
provides:
  - README.md corrected against package.json, the root Vitest config and build-targets.mjs
  - scripts/readme.test.ts pinning README to those sources
affects: [21-07]
tech-stack:
  added: []
  patterns: [README drift pinned by a test reading package.json]
key-files:
  created: [scripts/readme.test.ts]
  modified: [README.md]
key-decisions:
  - "Commands table uses plain pnpm; the corepack note stays in Prerequisites only"
  - "Route count dropped from the Routes sentence; the tested list is apps/web/tests/e2e/routes.ts"
requirements-completed: []
duration: 25min
completed: 2026-12-08
---

# Phase 21 Plan 03: README matches the repository Summary

README facts (verify chain, test:unit projects, three builds, script table, live status) now equal package.json, the root Vitest config and `TARGETS`, and `scripts/readme.test.ts` fails when they drift.

## Commit

- Tasks 1 and 2 (one commit, as the plan specifies): `124ae62` docs(21-03)

## README changes

- Prerequisites: corepack sentence reworded (commands below use plain `pnpm`).
- Commands: table now has one row per script in package.json except `prepare` (35 rows, was 17); `corepack` prefix dropped across the file after Setup; `test:unit` row lists the six parallel projects and four `-serial` lanes and says `extension-browser` runs under `ext:test:browser`; `test:e2e` row names the root, sub and configured Playwright projects; csp row says three builds.
- The verify paragraph now lists the full 24-step chain in order; the "about ten minutes" and "about 1,060 tests, seven and a half minutes" figures and "two builds / two-leg" wording are gone (no replacement numbers: none were measured).
- Routes: the "Thirty-one pages / 32 HTML files" sentence replaced by a pointer to `apps/web/tests/e2e/routes.ts` (the table itself is untouched, it lacks the tools, studio, feedback, setup and snapshot pages; out of scope).
- Investor section: "after both builds" became "after the builds".
- "Not wired yet" replaced by "Live site and operations": live origin, ci deploy on push to main, pointers to docs/RUNBOOK.md and docs/DEPLOY-CHECKLIST.md.

## What scripts/readme.test.ts pins (6 tests)

1. The ordered `pnpm <name>` list in the "The `verify` chain, in order:" paragraph equals `scripts.verify`.
2. Command table rows equal the script keys minus `prepare` (both directions).
3. No duplicate table rows.
4. README says "<word for TARGETS.length> builds", names each `build:<target>`, and has no "two builds / both builds / two-leg / two Playwright projects".
5. Every project named by the root vitest.config.ts (read from each project config, `serialTest('lane')` giving `<lane>-serial`) appears in the `test:unit` row, and `extension-browser` is tied to `ext:test:browser`.
6. No "Not wired yet / No remote / No Pages deploy"; live origin and docs/RUNBOOK.md present.

## Verification

- Red first: 5 failed, 1 passed before the README edit; 6/6 after.
- `pnpm vitest run scripts/readme.test.ts`: 6 passed.
- `pnpm test:unit`: 381 files, 7641 tests passed (HEAD before: 380 / 7635).
- `pnpm lint`: exit 0, one pre-existing warning in GenerationPanel.svelte. `pnpm banned` passed (455 files).
- Mutation proofs (each red on the intended test, restore `cmp`-identical):
  1. dummy script added to package.json -> table-row test red
  2. `smoke:local` row deleted -> table-row test red
  3. `banned` and `ui:guard` swapped in the chain -> verify-chain test red
  4. "three builds" -> "two builds" -> build-count test red
  5. row renamed to a nonexistent script -> table-row test red

## Deviations from Plan

- [Rule 1] An unused `dirname` import in the first draft of the test failed ESLint; removed before commit.
- Tasks 1 and 2 share one commit by plan design.

## Not verified

- Per-script one-line descriptions were read from package.json and script headers, not by running the scripts.
- The Routes table remains incomplete (13 pages missing); only the count claim was removed.

## Self-Check: PASSED

README.md, scripts/readme.test.ts and commit 124ae62 exist; the working tree was clean after the commit.
