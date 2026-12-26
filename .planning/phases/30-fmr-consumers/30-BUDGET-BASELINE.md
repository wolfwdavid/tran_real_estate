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
