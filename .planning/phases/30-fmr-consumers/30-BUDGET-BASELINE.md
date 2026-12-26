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
