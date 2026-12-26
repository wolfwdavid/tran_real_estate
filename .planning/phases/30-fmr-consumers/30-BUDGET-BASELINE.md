# Phase 30 bundle baseline

Measured at HEAD `1f997561` on a fresh `pnpm build:root`, before any Phase 30 source change, with
`initialJs('apps/web/build', '<route>/index.html')` from `scripts/assert-budget.mjs` (gzip -9, bytes).

| Route | initialJs gz bytes |
|-------|--------------------|
| investor/analyze | 254734 |
| renter/listing | 308571 |
| agent/studio/snapshot | 214903 |
| print/snapshot | 241117 |
| trust | 54616 |

Rule: growth is at most 2,048 B gz per touched ungated route; `trust/` stays PASS in `pnpm budget:assert`.

`renter/listing` is the renter host of FairRentCheck (via ListingDetail.svelte); this settles RESEARCH Open Question 1.

## After (plan 30-07)

Measured at HEAD `a7b999d1` on fresh builds, same `initialJs()` function and pages (gzip -9, bytes).

| Route | Baseline | After (root) | Delta | After (configured) | Within +2,048 |
|-------|----------|--------------|-------|--------------------|---------------|
| investor/analyze | 254734 | 257594 | +2860 | 257953 | NO (over by 812) |
| renter/listing | 308571 | 311409 | +2838 | 311840 | NO (over by 790) |
| agent/studio/snapshot | 214903 | 215941 | +1038 | 216244 | yes |
| print/snapshot | 241117 | 242621 | +1504 | 242868 | yes |
| trust | 54616 | 54711 | +95 | 54886 | yes (gated: PASS) |

`pnpm budget:assert`: PASS (12 gated routes within 60 KB on both builds, `trust/` 53.6 KB on configured).

### Leak found and fixed

First measurement (HEAD `a80be6ec`): investor/analyze +3321, renter/listing +3307. The data port
(`#lib/data/index.ts`) re-exported `loadHudSafmr` and `loadHudHistory` statically, so both loaders
and their validators sat in the eager data chunk. Fix `aad4edfe`: the port exports lazy wrappers
(dynamic import on first use; a failed chunk load reads as null). Saved about 460 B per route.

### String checks (measure-initial-js.mjs with PAGES, root and configured builds)

- investor/analyze, renter/listing: `Not comparable`, `Loading past years`, `history.json`,
  `safmr.json` are in 0 counted files. History table, history copy and both loaders are lazy.
- agent/studio/snapshot, print/snapshot: `history.json`, `safmr.json`, `metro-fallback` (the
  fmr-block / smallArea marker) are in 0 counted files.

### Open: two routes over the ceiling

What remains over 2,048 B on investor/analyze and renter/listing is the always-visible Small Area
line (FmrView states, copy, `smallAreaView`, core lookup), not lazy-only code. Going lower means
deferring part of the main line until `safmr.json` arrives, which changes decided behaviour. Per
the plan this is reported with numbers and left to the owner (accept, or ask for the deferral).
The 2,048 B figure is a planning default carried from Phase 28, not a gated budget; both routes are
ungated (about 255 KB and 309 KB).

## After the code-review fixes (final)

Measured at HEAD `9ab78bb6` on fresh builds (WR-01..WR-05 and IN-01 applied). These supersede the
table above.

| Route | Baseline | After (root) | Delta | After (configured) | Within +2,048 |
|-------|----------|--------------|-------|--------------------|---------------|
| investor/analyze | 254734 | 257985 | +3251 | 258344 | NO (over by 1203), accepted by the owner 2026-12-26 (AR-30-02) |
| renter/listing | 308571 | 311786 | +3215 | 312200 | NO (over by 1167), accepted (AR-30-02) |
| agent/studio/snapshot | 214903 | 216308 | +1405 | 216603 | yes |
| print/snapshot | 241117 | 244294 | +3177 | 244538 | NO (over by 1129), accepted (AR-30-02) |
| trust | 54616 | 54765 | +149 | 54940 | yes (gated: PASS, 53.7 KB configured) |

`pnpm budget:assert`: PASS on both builds. String checks repeated: 0 counted files contain the
history strings or loader file names on investor/analyze and renter/listing; 0 contain
`history.json`, `safmr.json` or `metro-fallback` on the two snapshot routes.

The review fixes added about 390 B to the two FMR routes (history-panel wrapper and failed-import
handling, WR-04) and 1,673 B to print/snapshot. Of the print growth, 623 B is the shared record
guard `fmrViolations` (WR-03: the print page now applies the same strict shape check as storage);
the remaining roughly 1 KB was not attributed to a specific module.

Three ungated routes are now over the 2,048 B planning ceiling. Owner decision, unchanged in kind:
accept the growth (about 1% of each route) or ask for specific code to be deferred.
