---
phase: 27-gates-and-records-foundation
plan: 05
subsystem: docs-gate
tags: [readme, routes, pin-test]
requirements: [DEBT-12]
key-files:
  modified:
    - scripts/readme.test.ts
    - README.md
metrics:
  completed: 2026-12-19
---

# Phase 27 Plan 05: README Routes table pinned to the route registry

The README Routes table now lists all 48 routes of `apps/web/tests/e2e/routes.ts` (13 added), and `scripts/readme.test.ts` fails when the table and the registry disagree in either direction or repeat a row. DEBT-12 complete.

## What changed

- `scripts/readme.test.ts`: imports `ROUTES`; `routeRowProblems(text)` slices the `## Routes` section, collects `` | `/path/` | `` rows and returns `missing:`, `extra:` and `duplicate:` problems (registry `''` is `/`). One test against the real README, plus four against a table synthesised from `ROUTES` (clean, removed row, bogus row, repeated row) so the plants do not depend on the README's state.
- `README.md`: 13 rows added next to their sibling groups (`/tools/` plus 4 calculators, `/feedback/`, `/setup/rentcast/`, 5 `/agent/studio/*`, `/print/snapshot/`). Paragraph rewritten: table is exact and pinned by `scripts/readme.test.ts`; "three lists" (routes.ts, `EXPECTED_PAGES`, this table); names `CROSS_CHECK_ROUTES` in `scripts/assert-budget.mjs`. The `pnpm check` Commands row now describes what the per-package `check` scripts run (web: `svelte-kit sync`, `svelte-check`, service-worker `tsc`; core and brand: `tsc --noEmit`; extension: `wxt prepare`, `svelte-check`).

## Red-first evidence (before the README edit)

`routeRowProblems(readme)` returned exactly the 13: /tools/, /tools/affordability/, /tools/cap-rate/, /tools/cash-on-cash/, /tools/dscr/, /feedback/, /setup/rentcast/, /agent/studio/, /agent/studio/listing/, /agent/studio/social/, /agent/studio/reel/, /agent/studio/snapshot/, /print/snapshot/. The four plant tests passed on their own (10 passed, 1 failed).

## Planted failures against the real README (by hand, reverted by hand)

- Row `/tools/dscr/` deleted: `AssertionError: expected [ 'missing: /tools/dscr/' ] to deeply equal []`, 1 failed.
- Bogus row `/bogus/` inserted: `AssertionError: expected [ 'extra: /bogus/' ] to deeply equal []`, 1 failed.
- README restored from a copy; `grep -c bogus README.md` = 0, dscr row present, 11 tests green, prettier clean.

## Commits

- f91a7eed test(27-05): pin the README Routes table to the route registry
- 01d7be64 docs(27-05): list all 48 routes in the README table and pin it to the registry

## Commands run

- `pnpm exec vitest run --project scripts scripts/readme.test.ts`: red (13 missing) after Task 1, 11/11 green after Task 2
- `pnpm exec prettier --check README.md scripts/readme.test.ts`: pass
- `grep -c '^| `/' README.md` = 48; `grep -c CROSS_CHECK_ROUTES README.md` = 1
- `pnpm banned`: passed (497 files)
- `pnpm lint`: exit 0 (one pre-existing warning, an unused eslint-disable at line 83, not in these files)

## Deviations from Plan

- Plant tests (b)-(d) use a table synthesised from `ROUTES` instead of the real README, so they stay valid while the README is red (plan acceptance requires they pass on their own); equivalent real-README plants were also run by hand.
- `routeRowProblems` row regex allows column padding (`\s*\|`), since Prettier pads rows.
- A scripted edit briefly corrupted two regexes in the test file; fixed before the first commit.

## Self-Check: PASSED

Both commits exist; files present; `.planning/config.json` left unstaged.
