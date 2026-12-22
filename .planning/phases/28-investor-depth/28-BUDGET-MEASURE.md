# Phase 28 initial-JS measurement

Tool: `node .planning/phases/28-investor-depth/measure-initial-js.mjs` (copies `initialJs()` from
`scripts/assert-budget.mjs`, prints the counted file list and gz sum, and checks the sum equals
`initialJs()` for the same page). Pass `--grep <substring>...` to fail if any counted file contains it.
Builds: `pnpm build:root` (`apps/web/build`) and `pnpm build:configured` (`apps/web/build-configured`).

## Before (no Phase 28 source changes, 2026-12-21)

| Route | Build | gz bytes | Date |
|-------|-------|----------|------|
| /investor/analyze/ | root | 252903 | 2026-12-21 |
| /investor/analyze/ | configured | 253250 | 2026-12-21 |
| /investor/portfolio/ | root | 240900 | 2026-12-21 |
| /investor/portfolio/ | configured | 241216 | 2026-12-21 |

## After

| Route | Build | gz bytes | Delta vs Before | Plan / date |
|-------|-------|----------|-----------------|-------------|
| /investor/analyze/ | root | 254045 | +1142 | FINAL, plan 06, 2026-12-21 (interim plan 03: 254018, +1115) |
| /investor/analyze/ | configured | 254406 | +1156 | FINAL, plan 06, 2026-12-21 (interim plan 03: 254378, +1128) |
| /investor/portfolio/ | root | 242509 | +1609 | FINAL, plan 06, 2026-12-21 (after plan 05) |
| /investor/portfolio/ | configured | 242823 | +1607 | FINAL, plan 06, 2026-12-21 (after plan 05) |

All four deltas are under the 2,048 B default ceiling (default, owner may change): largest +1,609 B
(portfolio, root), about 79% of the ceiling. `scripts/assert-budget.mjs` unedited; neither route in `HARD`.

### Final structural check (plan 06)

`measure-initial-js.mjs --grep` with the same ten markers over both builds: exit 0, no counted file
contains any. Positive control: all markers still found in `_app/immutable/chunks/8Fjl_BzH.js` (root) and
`_app/immutable/chunks/NJExsXnr.js` (configured); neither file is in the analyze counted list.

grid code in eager closure: none

## Rules

1. Structural gate: the files `initialJs()` counts for `investor/analyze/index.html` must contain no code
   from `SensitivityGrid.svelte` or `packages/core/src/finance/sensitivity-grid.ts`. The grid lives only
   in a lazily requested chunk.
2. Recorded delta ceiling per route (analyze and portfolio, root and configured builds): 2,048 B gz growth
   over Before (default, owner may change). This reuses `HEADROOM_BYTES = 2048` at
   `scripts/assert-budget.mjs` line 20 (the script's number is 2048, matching).
3. `/investor/analyze/` is not added to `HARD`; `scripts/assert-budget.mjs` is not edited; the 60 KB limit
   and the 2,048 B headroom are not raised.

## Interim (plan 03)

Taken after plan 03 (grid mounted on the analyzer, plan 05 not yet applied to portfolio). Analyze deltas:
root 254018 - 252903 = +1115 B gz; configured 254378 - 253250 = +1128 B gz. Both are under the 2,048 B default
ceiling (default, owner may change). `/investor/analyze/` is not in `HARD`; `scripts/assert-budget.mjs` is
unedited. `pnpm budget:assert` exits 0. Portfolio read for information only (root 240900, configured 241216,
equal to Before; the final figure is taken in plan 06).

### Structural check

Markers (string literals and property names, which the minifier does not rename): `data-grid-saved-cell`,
`data-grid-metric-unavailable`, `Interest rates run down the side`, `Cells marked`, `Arithmetic on the inputs you saved`,
`Swipe or scroll sideways` (grid component and grid-copy), and `cashFlowBelowZero`, `dscrBelowOne`, `rateLow`,
`rentHigh` (code of `sensitivity-grid.ts` and the dropped-rows note).
`measure-initial-js.mjs --grep <markers>` over every counted file of both builds: exit 0, no counted file contains any.

Positive control (each marker found in a lazy chunk that is NOT in the counted list):

| Build | Marker found in | In counted list for analyze |
|-------|-----------------|-----------------------------|
| root | `_app/immutable/chunks/8Fjl_BzH.js` (all of `data-grid-saved-cell`, `Interest rates run down the side`, `Cells marked`, `cashFlowBelowZero:`) | no |
| configured | `_app/immutable/chunks/NJExsXnr.js` (same four) | no |

grid code in eager closure: none

How the first attempt failed and what was changed (kept for the record): with `grid-copy.ts` imported by the page
for four gate strings, the grid's own copy landed in an eager shared chunk (+2054 B root); and the finance barrel
`export * from './sensitivity-grid.js'` hoisted `sensitivityGrid()` into the eager finance chunk (it also raised
portfolio by 289 B). Fixes: `grid-gate-copy.ts` holds only the strings the page needs (grid-copy re-exports them),
the barrel re-exports the grid module type-only, and `SensitivityGrid.svelte` imports `sensitivityGrid` from
`@tran/core/finance/sensitivity-grid`.

### Counted files, `investor/analyze/index.html`

root build (`apps/web/build`, 90 files):

- _app/immutable/entry/start.BzBTVrpF.js
- _app/immutable/entry/payload.DSmR2FwN.js
- _app/immutable/chunks/R788qrqa.js
- _app/immutable/chunks/667j-tLv.js
- _app/immutable/chunks/BFcRrlE3.js
- _app/immutable/entry/app.BaFEdxEu.js
- _app/immutable/nodes/0.BpJgFiPN.js
- _app/immutable/chunks/BLXQ4ufn.js
- _app/immutable/chunks/Dh39HCUf.js
- _app/immutable/chunks/CtXFUPQL.js
- _app/immutable/nodes/2.DDGtDvAn.js
- _app/immutable/chunks/DVjJF1XX.js
- _app/immutable/chunks/zThsDAXn.js
- _app/immutable/chunks/D9EIV_Pv.js
- _app/immutable/chunks/BMObuAbD.js
- _app/immutable/chunks/CmNBaGTz.js
- _app/immutable/chunks/Kdw1q7L6.js
- _app/immutable/chunks/Ci1yXQnV.js
- _app/immutable/chunks/CNC1AZ77.js
- _app/immutable/chunks/BvkhkYGe.js
- _app/immutable/chunks/BwPVcMiD.js
- _app/immutable/chunks/N8B98qcG.js
- _app/immutable/chunks/BgaSYiiW.js
- _app/immutable/chunks/oyysu04b.js
- _app/immutable/chunks/CrHv9U5r.js
- _app/immutable/chunks/BNlHi72F.js
- _app/immutable/chunks/Cf43ifkZ.js
- _app/immutable/chunks/BYmeWP-k.js
- _app/immutable/chunks/I-jqRlb5.js
- _app/immutable/chunks/D2Z4vRw1.js
- _app/immutable/chunks/Ck_-KXeZ.js
- _app/immutable/chunks/zSyXBmBj.js
- _app/immutable/chunks/DRfFOmxo.js
- _app/immutable/chunks/DJrX_Dly.js
- _app/immutable/chunks/hMwZWg9b.js
- _app/immutable/chunks/OlLJpsDC.js
- _app/immutable/chunks/BGqjEvox.js
- _app/immutable/chunks/CAhfnxO2.js
- _app/immutable/chunks/C2toh5-x.js
- _app/immutable/chunks/wJ4bII62.js
- _app/immutable/chunks/DIZ9DJCZ.js
- _app/immutable/chunks/e95b9F4u.js
- _app/immutable/chunks/DXFoScY0.js
- _app/immutable/chunks/NwUOSlkx.js
- _app/immutable/chunks/CbljkMSL.js
- _app/immutable/chunks/Dltr50FS.js
- _app/immutable/chunks/BTgprmhh.js
- _app/immutable/chunks/CgZdnUHU.js
- _app/immutable/chunks/Dq7vVc--.js
- _app/immutable/chunks/Syds6FlU.js
- _app/immutable/chunks/wNpCdBaH.js
- _app/immutable/chunks/BIdmBpLY.js
- _app/immutable/nodes/21.OhW4t5T0.js
- _app/immutable/chunks/ClJqh1Ov.js
- _app/immutable/chunks/Czqksasu.js
- _app/immutable/chunks/D8mqknLv.js
- _app/immutable/chunks/MtsapZPU.js
- _app/immutable/chunks/8IX2RFH7.js
- _app/immutable/chunks/DToR08dY.js
- _app/immutable/chunks/CFvRemBr.js
- _app/immutable/chunks/DeugANca.js
- _app/immutable/chunks/C8fTv-sp.js
- _app/immutable/chunks/DVZlLWdT.js
- _app/immutable/chunks/BGvbvUbN.js
- _app/immutable/chunks/B1HQsaEj.js
- _app/immutable/chunks/COnlSvol.js
- _app/immutable/chunks/YeAQ0zCe.js
- _app/immutable/chunks/Tf4kmbOa.js
- _app/immutable/chunks/B1HBtw_u.js
- _app/immutable/chunks/B0CuEybo.js
- _app/immutable/chunks/BCSBCaho.js
- _app/immutable/chunks/D4zygaQB.js
- _app/immutable/chunks/BW_wS-PE.js
- _app/immutable/chunks/BUU0YetB.js
- _app/immutable/chunks/C7drM7WZ.js
- _app/immutable/chunks/DY5DvGoF.js
- _app/immutable/chunks/CMw7plMT.js
- _app/immutable/chunks/Dh7u2mJi.js
- _app/immutable/chunks/KO2baC-7.js
- _app/immutable/chunks/DFkLPRPz.js
- _app/immutable/chunks/Du5xyM1P.js
- _app/immutable/chunks/DGT0GaTf.js
- _app/immutable/chunks/CkS8mRw-.js
- _app/immutable/chunks/Ct-H1AUd.js
- _app/immutable/chunks/Db3CFBlk.js
- _app/immutable/chunks/Ds1yjsA4.js
- _app/immutable/chunks/QHhpotMU.js
- frame-guard.js
- pwa-capture.js
- _app/immutable/nodes/1.DZ01n2Fn.js

configured build (`apps/web/build-configured`, 90 files):

- _app/immutable/entry/start.BT7k_o9w.js
- _app/immutable/entry/payload.DSmR2FwN.js
- _app/immutable/chunks/R788qrqa.js
- _app/immutable/chunks/DyH1g5hG.js
- _app/immutable/chunks/D5Wva5kh.js
- _app/immutable/entry/app.CvhmByEA.js
- _app/immutable/nodes/0.CQIW2ZoL.js
- _app/immutable/chunks/BLXQ4ufn.js
- _app/immutable/chunks/B2F1Y83N.js
- _app/immutable/chunks/uw37mNZU.js
- _app/immutable/nodes/2.BaWwPjAd.js
- _app/immutable/chunks/DVjJF1XX.js
- _app/immutable/chunks/BEkwVS9j.js
- _app/immutable/chunks/BiU9Khij.js
- _app/immutable/chunks/Ln_GiqRm.js
- _app/immutable/chunks/Cc04ih7R.js
- _app/immutable/chunks/D-n1syuD.js
- _app/immutable/chunks/HlmMzGrl.js
- _app/immutable/chunks/Dd7Xxrnq.js
- _app/immutable/chunks/BXRjoMTy.js
- _app/immutable/chunks/BwPVcMiD.js
- _app/immutable/chunks/DP7kItdW.js
- _app/immutable/chunks/BgaSYiiW.js
- _app/immutable/chunks/oyysu04b.js
- _app/immutable/chunks/CrHv9U5r.js
- _app/immutable/chunks/BNlHi72F.js
- _app/immutable/chunks/Cf43ifkZ.js
- _app/immutable/chunks/BYmeWP-k.js
- _app/immutable/chunks/I-jqRlb5.js
- _app/immutable/chunks/D2Z4vRw1.js
- _app/immutable/chunks/Ck_-KXeZ.js
- _app/immutable/chunks/zSyXBmBj.js
- _app/immutable/chunks/DRfFOmxo.js
- _app/immutable/chunks/DJrX_Dly.js
- _app/immutable/chunks/DFJ2Wwu-.js
- _app/immutable/chunks/BMvhZQ4N.js
- _app/immutable/chunks/BGqjEvox.js
- _app/immutable/chunks/CAhfnxO2.js
- _app/immutable/chunks/C2toh5-x.js
- _app/immutable/chunks/wJ4bII62.js
- _app/immutable/chunks/ppKS2S_n.js
- _app/immutable/chunks/0a76RBkV.js
- _app/immutable/chunks/OLJbyW5-.js
- _app/immutable/chunks/eK7u-VeI.js
- _app/immutable/chunks/C8FHn1Ud.js
- _app/immutable/chunks/ChSNSASS.js
- _app/immutable/chunks/CBQMDMkN.js
- _app/immutable/chunks/_tsmJtIG.js
- _app/immutable/chunks/DFP0UUQa.js
- _app/immutable/chunks/C7KlefeK.js
- _app/immutable/chunks/DsATC_KY.js
- _app/immutable/chunks/BIdmBpLY.js
- _app/immutable/nodes/21.DHBBjfRi.js
- _app/immutable/chunks/liZOAoiC.js
- _app/immutable/chunks/CfH4mXdd.js
- _app/immutable/chunks/4ghPN7we.js
- _app/immutable/chunks/cTdNzYU3.js
- _app/immutable/chunks/BROVmd55.js
- _app/immutable/chunks/dPGSVJKd.js
- _app/immutable/chunks/C3dQ3n8C.js
- _app/immutable/chunks/DeugANca.js
- _app/immutable/chunks/BqB997hV.js
- _app/immutable/chunks/DVZlLWdT.js
- _app/immutable/chunks/DLSYJgdJ.js
- _app/immutable/chunks/D1oQ9lPl.js
- _app/immutable/chunks/DNxXuwnE.js
- _app/immutable/chunks/DgtbngXl.js
- _app/immutable/chunks/CRO6z4ev.js
- _app/immutable/chunks/B1HBtw_u.js
- _app/immutable/chunks/ByvLvbru.js
- _app/immutable/chunks/BCSBCaho.js
- _app/immutable/chunks/D4zygaQB.js
- _app/immutable/chunks/B0IO4_t5.js
- _app/immutable/chunks/VO-Sig2w.js
- _app/immutable/chunks/CAeSAF9m.js
- _app/immutable/chunks/DFhoKWzi.js
- _app/immutable/chunks/BIfnn8Ax.js
- _app/immutable/chunks/CmULdGzK.js
- _app/immutable/chunks/KO2baC-7.js
- _app/immutable/chunks/CERGyqDj.js
- _app/immutable/chunks/iR_LdT4y.js
- _app/immutable/chunks/B2hPBvmE.js
- _app/immutable/chunks/DFQTvKn3.js
- _app/immutable/chunks/BQxaFoT1.js
- _app/immutable/chunks/DNpuV2GY.js
- _app/immutable/chunks/Dr0ZL7ys.js
- _app/immutable/chunks/B4djLLYJ.js
- frame-guard.js
- pwa-capture.js
- _app/immutable/nodes/1.DaLYYkDC.js

## After the code review fix pass (2026-12-21)

Re-measured with `measure-initial-js.mjs` on fresh root and configured builds at commit 605ff793 (fix pass touched `summary-model.ts`, `summary-copy.ts`, `SensitivityGrid.svelte` and tests).

| Route | Build | Before | After fixes | Delta |
|---|---|---|---|---|
| /investor/analyze/ | root | 252903 | 254044 | +1141 |
| /investor/analyze/ | configured | 253250 | 254405 | +1155 |
| /investor/portfolio/ | root | 240900 | 242509 | +1609 |
| /investor/portfolio/ | configured | 241216 | 242822 | +1606 |

All four are under the 2,048 B default ceiling. `pnpm budget:assert`, `csp:assert` and `seo:assert` pass on the configured build. The structural marker check was repeated after the fix pass: `measure-initial-js.mjs --grep` with the same ten markers exits 0 on both builds, and `data-grid-saved-cell` is found in exactly one lazy chunk per build (`B9Cxhpjn.js` root, `Uq6zqBnI.js` configured).
