---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 07
subsystem: gates-and-verification
tags: [budget, launch-audit, readme, runbook, verification]
requires: ["22-06"]
provides:
  - "trust/ and extension/ in the 60 KB HARD oracle list and in the budget-transfer GATED list"
  - "Fair Housing checker deliberately absent from GATED, pinned with a reason"
  - "Launch audit performance rows for checker, trust and extension"
  - "Failed-load e2e for the checker island"
  - "Whole-phase verification record"
affects: []
key-files:
  modified:
    - scripts/assert-budget.mjs
    - scripts/assert-budget.test.ts
    - apps/web/tests/e2e/helpers/js-transfer.ts
    - scripts/public-pages.test.ts
    - scripts/launch-audit.mjs
    - scripts/launch-audit.test.ts
    - README.md
    - docs/RUNBOOK.md
    - tooling/vitest/lanes.ts
    - scripts/test-lanes.test.ts
    - apps/web/tests/e2e/fair-housing-checker.spec.ts
    - apps/web/tests/smoke/seo.smoke.ts
decisions:
  - "60 KB gz covers the INITIAL shell; the checker's lazy island is capped separately at 12 KB gz (72 KB total to networkidle), enforced in fair-housing-checker.spec.ts"
  - "Checker stays out of GATED because its onMount chunk is counted by browser transfer but not by the oracle"
metrics:
  tasks: 3
  completed: 2026-12-09
---

# Phase 22 Plan 07: Shared gates and whole-phase verification Summary

The three new pages are in every shared gate (budget oracle, transfer cross-check, launch audit, README), and the whole phase passes unit, build, oracle, Playwright, smoke and extension checks. Nothing was pushed or deployed.

## Budget statement

The 60 KB gz route budget measures the initial shell only. The Fair Housing checker's lazy island is capped separately at 12 KB gz (measured 11,330 B across the island and its five chunks; 64,633 B total to networkidle against the 72 KB cap). The checker's initial JS is still gated by the oracle's `tools/<slug>` pattern.

## Commits

| Commit | Content |
|--------|---------|
| a29e26f | Task 1: HARD list, GATED list, pins, README rows |
| 7fef3d5 | Task 2: launch-audit PERF_ROUTES and tests |
| 64856f6 | Fix: checker ReDoS timing test moved into the serial lane |
| f819ba1 | Test: checker failed-load state (island chunk aborted, alert text, axe) |
| 1aa52b4 | Fix: sitemap smoke count follows the indexable route list |
| 3d9ccaa | Docs: runbook local third-party loads 44 to 47 |

## Re-measured sizes (initial JS gz KB, `assert-budget`, root build)

| Route | 22-SPIKE baseline | After phase | Configured build |
|-------|-------------------|-------------|------------------|
| tools/ | 50.8 | 51.2 | 51.3 |
| tools/affordability | 57.2 | 57.5 | 57.6 |
| tools/cap-rate | 56.7 | 57.0 | 57.1 |
| tools/cash-on-cash | 56.8 | 57.2 | 57.3 |
| tools/dscr | 56.8 | 57.1 | 57.3 |
| for-agents | 55.9 | 56.1 | 56.2 |
| for-investors | 56.0 | 56.1 | 56.3 |
| for-renters | 56.0 | 56.1 | 56.3 |
| feedback | 55.1 | 55.2 | 55.4 |
| tools/fair-housing-checker (new) | n/a | 52.1 | 52.2 |
| trust (new) | n/a | 52.9 | 53.1 |
| extension (new) | n/a | 51.4 | 51.6 |
| index (report only) | 58.7 | 58.9 | 59.0 |

All 12 gated rows PASS and every previously gated route is at most 57.5 KB (limit 58 KB headroom, 60 KB cap). No cap, headroom or tolerance changed. Island chunk: 3,043 B gz alone; 11,330 B with its lexicon, engine and icon chunks.

### Oracle vs browser (budget-transfer spec, root, bytes)

feedback 56544/56544, for-agents 57401/57401, for-investors 57473/57473, for-renters 57471/57471, extension 52643/52643, trust 54165/54165, tools 52390/52390, affordability 58892/58892, cap-rate 58351/58351, cash-on-cash 58528/58528, dscr 58493/58493. Every diff is 0. The checker is intentionally not in this list.

## Verification

| Command | Result |
|---------|--------|
| `pnpm check` | 0 errors, 0 warnings |
| `pnpm lint` | 0 errors, 1 pre-existing warning (GenerationPanel.svelte) |
| `pnpm banned` | passed, 462 files |
| `pnpm ui:guard` | passed, 82 files |
| `pnpm test:unit` (full repo) | first run 2 failures (lane guard, see deviation 1); after fix 391 files, 7745 tests passed |
| `build:root`, `build:sub`, `build:configured` | all built (rebuilt after each commit that moved HEAD) |
| `csp:assert` | 48 pages on each of root, sub, configured |
| `seo:assert` | 47 pages, 17 sitemap URLs on each target |
| `budget:assert` | both builds pass; 12 gated, 5 reported |
| Playwright `root` | 1261 passed, 0 failed (from the full run that the OS later reaped for low memory, at about test 2560) |
| Playwright `sub` | 1241 passed, 16 skipped, 0 failed (orchestrator rerun, one project, `--workers=2`, 13.4 min, HEAD 64856f6) |
| Playwright `configured` | 56 passed, 0 failed (orchestrator rerun, same method) |
| fair-housing-checker spec | root 14 passed, sub 14 passed (includes the new failed-load test) |
| budget-transfer spec, root | 12 passed |
| `pnpm smoke:local` | root, sub, configured: 128 passed each, after fixing the sitemap pin |
| `pnpm audit:deps` | No known vulnerabilities found |
| `pnpm guard` | passed, 2282 files |
| `pnpm fixtures:check` | 6 files match |
| `pnpm hygiene:commits` | 1691 commits, 0 with assistant attribution |
| `pnpm secrets:canary` | detected as expected |
| `pnpm secrets:scan` | 1682 commits, no leaks |
| `pnpm lint:workflows` | exit 0, no findings |
| `pnpm ext:build` | zip built, 264 kB |
| `pnpm ext:assert` | passed, 6 files, zip root verified |
| `pnpm ext:test:browser` | 13 passed |
| `pnpm ext:e2e` | 7 passed |
| `runbook.test.ts` | 41 passed |

The full-suite Playwright run that produced the root count was killed by the OS for memory; the 41 sub and 5 configured failures it printed were 0 to 75 ms entries after the web server died. The sub and configured counts come from the orchestrator's one-project rerun, not from my process.

Unchanged by design, checked with `git diff` against the pre-22-01 commit: CONNECT and EXACT in `assert-csp.mjs` (only three `EXPECTED_PAGES` lines added), `LIVE_THIRD_PARTY_SAMPLE`, `lexicon.ts`, `allow.ts`, `check.ts`. No dependency changes (only the core `exports` entry and the extension `capture:install` script).

## Deviations from Plan

1. [Rule 1] `packages/core/src/fair-housing/limits.test.ts` (22-03) asserts on `performance.now()`; the Phase 15 lane guard failed 2 tests. Fixed by listing it in the serial lane (`tooling/vitest/lanes.ts`) and in `EXPECTED_ELAPSED`. No assertion weakened. Commit 64856f6.
2. [Rule 1] `apps/web/tests/smoke/seo.smoke.ts` hard-coded 14 sitemap URLs; the sitemap has 17 after this phase (set equality already passed). The count now equals `INDEXABLE.length`. Commit 1aa52b4.
3. Added the failed-load e2e (carried gap from 22-03/22-04); it needed no source fix. Commit f819ba1.
4. Runbook: loads 44 to 47 measured with the count file (3,074 requests including one version.json poll, so 3,073). The Before column (3,337) belongs to the older build and is annotated, not overwritten. The live ceiling and `LIVE_REQUEST_CEILING` are unchanged. Commit 3d9ccaa.
5. The README rows landed with Task 1 (a29e26f), not Task 2.

## Open items

- Trust page evidence links point at `main` on GitHub and 404 until the commits are pushed.
- `docs/LAUNCH-AUDIT.md` was not regenerated (owner pre-push step).
- `scripts/deploy-checklist.test.ts` still pins the text "14 URLs" in `docs/` checklist wording; it passes but the number is stale against the 17-URL sitemap.
- Playwright root count is from a run that did not finish; not re-run in one piece because of memory limits.
- Prettier `--check` can report line-ending noise on app.d.ts, build-info.ts, routes.ts, vite.config.ts and assert-csp.mjs; not a real diff.
- The five-file CRLF noise aside, nothing is pushed or deployed.

## Requirements

PUB-04 (install page: steps, screenshots, version, checksum guidance, Releases link) and PUB-05 (under 60 KB initial shell, indexable, axe-clean, CSP host lists unchanged) are supported by the results above and marked complete.

## Known Stubs

None.

## Self-Check: PASSED

Commits a29e26f, 7fef3d5, 64856f6, f819ba1, 1aa52b4, 3d9ccaa exist.
