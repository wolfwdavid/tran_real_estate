# Phase 29: FMR Data v2 - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

The data layer for the deeper Fair Market Rent features, and nothing a user can see. This phase delivers: a generator that writes three static same-origin files (`fmr.json` repacked smaller, new `safmr.json`, new `history.json`); a build check that fails on an oversize or stale data file; a one-command yearly refresh with its document; and the pure lookup functions in `packages/core` that Phase 30 will call. Requirements DATA-13, DATA-14, DATA-15.

Out of scope: every screen and every line of user-facing copy that shows a Small Area figure, the history table or the Market Snapshot FMR block (Phase 30, DATA-10, DATA-11, DATA-12, AGT-12); live HUD API calls; any new CSP host or provider key; ZIP or state shards; trend, forecast or ranking of any kind.

</domain>

<decisions>
## Implementation Decisions

### Getting the HUD workbooks
- **D-01:** The five extra HUD files are downloaded during research through the owner's Chrome (owner approved browser use on 2026-12-24): the FY2027 Small Area FMR workbook and the FY2023, FY2024, FY2025 and FY2026 county-level FMR workbooks. They go to `../hud-source/`, outside the repository, beside the FY27 county workbook and the two Census files already there. Never committed.
- **D-02:** (All five workbooks were downloaded on 2026-12-24, so the real files are generated in this phase; the invented workbooks remain the test fixtures, built at test time and not committed as binaries.) If any workbook is missing when building starts (download blocked, file renamed), the generator, the checks and the tests are built and proven on small invented workbooks kept in the repo as fixtures. The real `safmr.json` and `history.json` are generated when the real files arrive. The phase is not complete until the real files are generated and committed.
- **D-03:** Record each workbook's file name, size and sha256 in the refresh document, the way the Census files are recorded today.

### The yearly refresh
- **D-04:** One command reads the new county workbook, the new Small Area workbook and the history already on file, and rewrites `fmr.json`, `safmr.json` and `history.json` together. If anything it needs is missing or fails a rule, it writes nothing. No partial refresh: the three files never disagree on the fiscal year.
- **D-05:** Each refresh adds the new fiscal year to the history and drops the oldest, so the history always holds at most five years.

### Small Area FMR coverage and size
- **D-06:** The size limit for `safmr.json` is 400 KB compressed (gzip). This replaces the "about 250 KB" figure in the milestone research.
- **D-07:** Measure the real compressed size with every ZIP HUD publishes, first. If it fits under 400 KB, ship every ZIP. If it does not, ship HUD-designated Small Area FMR metros only; other ZIPs fall back to the area figure, which Phase 30 already handles. The measured figure and the choice made are recorded.

### Size and stale-data checks
- **D-08:** The build check enforces a compressed size limit per data file and a total limit for everything under `apps/web/static/data/`. A data file that is not on the list fails the check as unlisted.
- **D-09:** All three files follow the existing `fmr.json` staleness rule: a file one fiscal year behind fails 60 days after 1 October, two or more years behind fails at once, and a warning shows from 1 October. The three files must also carry the same fiscal year, or the check fails.
- **D-10:** The check is proven by a planted oversize file and a planted stale file (roadmap success criterion 2), each shown failing and then removed.

### History
- **D-11:** `history.json` holds fiscal years 2023 to 2027.
- **D-12:** A past year counts for an area only when that year's HUD area code and area name are both identical to today's. Any other year is a gap for that area. A figure from a differently named or differently drawn area is never shown as this area's history. This replaces the "drop the whole area" default in the milestone research.
- **D-13:** If an older workbook cannot be read (different layout, missing columns), that year is left out for every area, the generator prints which year and why, and the file records which years it holds. The other years still ship.

### The existing fmr.json
- **D-14:** `fmr.json` is repacked more tightly with every figure, area and ZIP kept. The compressed download must be under the 157 KB v1.3 baseline, and the measured before and after figures are recorded (DATA-15). No numeric target beyond "smaller than the baseline".

### Carried forward (decided before this discussion)
- **D-15:** Whole files only, fetched lazily and only when a feature needs them. No ZIP, area code or state in any request URL. The service worker does not precache them (26 D-14, D-19; milestone decision D3).
- **D-16:** `safmr.json` stores Small Area figures as differences from the metro figure; the 90% and 110% payment-standard columns are not stored. Areas in `fmr.json` carry a flag so a user whose area has no Small Area figures never fetches `safmr.json` (milestone research, FMR delivery).
- **D-17:** The Small Area lookup uses HUD's own ZIP-keyed table, never a majority or population-weighted rule. The lookup returns one of four states: `safmr`, `metro-fmr-only`, `spans`, `not-on-file` (milestone research, pitfalls; 26 D-18).
- **D-18:** Static same-origin data only; the live HUD API stays rejected. No new CSP host, no new npm dependency, no Dexie row, no call-meter change. Lookup and mapping logic are pure functions in `packages/core` (`markets/fmr`) (26 D-10, D-11, D-13, D-17).
- **D-19:** The generator keeps its existing refusals: it fails below a 65% ZIP match rate or with zero matches in any state, and the committed files hold no run of ten or more digits (26 D-22).
- **D-20:** Prefer extending the existing `fixtures:check` / `verify` steps over adding root scripts; the README commands table and its test are pinned (26 D-15).

### Settled by research (2026-12-24, measured on the real workbooks)
- **D-21:** D-07 is resolved: every ZIP ships. The measured `safmr.json` is about 173 KB gzip against the 400 KB limit. The designated-metros fallback is not built.
- **D-22:** D-16 is amended. Figures are stored as differences between successive bedroom sizes, not as differences from the metro figure: measured 165 KB against 218 KB, and 13,652 ZIPs have no metro figure to differ from. The 90% and 110% columns are still not stored (they equal the rounded figure for all 259,355 values). The encoding was already left to Claude.
- **D-23:** D-12 is read strictly, following its second sentence ("differently drawn"): a past year also counts as a gap when the area has the same code and name but a different county or town set (8 to 12 areas per year). The first build compares county and town sets across the workbooks; the yearly roll compares each area against the `fmr.json` it is replacing. Nothing extra is stored in `history.json`. The generator prints the count per year.
- **D-24:** D-17 stands: the `spans` state carries no figure. `safmr.json` keeps the list of ZIPs HUD places under more than one area (about 5 KB), so Phase 30 can decide what to show without a data change.
- **D-25:** Prior-year workbooks are read by column name, not position (FY23 reorders and renames columns). The workbook reader's cell cap is raised for the Small Area sheet (933,696 cells against a 1,000,000 cap).
- **D-26:** Limits (D-08): `fmr.json` 100,000 B, `safmr.json` 400,000 B, `history.json` 120,000 B, total 450,000 B gzip. Measured: 88,444, 172,785 and 102,918 B.
- **D-27:** ZIP lists in the files are comma-separated JSON lists only; joined digit strings would trip the real-data guard's phone rule.

### Claude's Discretion
- The packing format of all three files (arrays against objects, key order, how differences are encoded), schema names and version numbers.
- The per-file limits for `fmr.json` and `history.json`, and the total limit, set from measured sizes with a small stated margin.
- Whether the size check lives in the generator's `--check`, in `scripts/assert-budget.mjs`, or in a new script wired into an existing step.
- The shape and size of the invented workbook fixtures.
- How the loader memoizes a fetched file and what it returns while loading or on a failed fetch (any failure resolves to "not on file", never a guess).
- Whether `history.json` is keyed by area code alone or carries the area name for the equality test in D-12.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/ROADMAP.md` § Phase 29 — goal, four success criteria, the research note; § Phase 30 for what the consumers will need from these files
- `.planning/REQUIREMENTS.md` — DATA-13, DATA-14, DATA-15 (this phase); DATA-10, DATA-11, DATA-12, AGT-12 (the consumers)
- `.planning/research/SUMMARY.md` — "FMR delivery" (item 1), "Budget oracle" (item 4), decision D3, the pitfalls paragraph on SAFMR geography, the Gaps list
- `.planning/research/ARCHITECTURE.md`, `.planning/research/PITFALLS.md`, `.planning/research/FEATURES.md` — FMR sections; the shard layout in ARCHITECTURE.md is discarded

### Prior phase decisions
- `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-CONTEXT.md` — D-08 to D-23: missing-case rules, static-only data, the matching rule, the FY27 workbook layout
- `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-RESEARCH.md` — HUD workbook and Census file findings
- `.planning/phases/27-gates-and-records-foundation/27-08-SUMMARY.md` — how Phase 26 review items IN-03 and IN-04 were closed

### Existing behaviour to keep
- `docs/HUD-FMR-REFRESH.md` — the current refresh checklist, staleness rule and generator refusals; to be rewritten for three files
- `scripts/hud-fmr-docs.test.ts` — pins that document to the generator

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/gen-hud-fmr.mjs` and `scripts/lib/hud-fmr-rules.mjs` (with tests): the generator, its `--check` mode, the fiscal-year staleness rule and the refusal rules. Extend these.
- `packages/core/src/markets/fmr.ts` (with tests): the pure lookup, bedroom mapping and fiscal-year labelling. The new lookup states belong here.
- `apps/web/static/data/hud-fmr/fmr.json`: the one committed file today, 803,814 bytes raw, 154 KB compressed, pretty-printed objects.
- `apps/web/src/lib/features/shared/fmr/` (`FmrView.svelte`, `FmrBenchmark.svelte`, `copy.ts`): the current reader of `fmr.json`; it must keep working after the repack.
- `apps/web/src/lib/data/fixtures/fmr.json`: sample-mode figures for the invented metros.
- `scripts/assert-budget.mjs`: the hardened budget oracle from Phase 27; it counts JS only, so static JSON needs its own gate.
- `apps/web/tests/e2e/hud-fmr.spec.ts`: e2e for the current block, including that no URL carries a ZIP.

### Established Patterns
- Data is fetched, not imported, so it stays out of the 60 KB route budget.
- `pnpm fixtures:check` already runs `node scripts/gen-hud-fmr.mjs --check`; CI's quality job runs it.
- No Vitest test reads the real clock; the date rule lives only in `--check`.
- Guards are mutation-proven: plant the failure, see red, remove it, see green.
- Source workbooks live in `../hud-source/`, outside the repo; only generated JSON is committed.

### Integration Points
- The `fmr.json` format change touches the generator, `--check`, the core lookup, the web loader, the sample fixture and their tests together.
- The size gate joins an existing verify step and the CI quality job.
- `docs/HUD-FMR-REFRESH.md` and its pinning test change with the refresh command.

</code_context>

<specifics>
## Specific Ideas

- The owner chose a 400 KB limit for `safmr.json` on purpose, to give every ZIP a chance of fitting on the high estimate (330 KB), with designated metros only as the fallback.
- The owner prefers work to keep moving: build on invented workbooks if a download is blocked, and land real data as soon as it is available.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 29-fmr-data-v2*
*Context gathered: 2026-12-24*
