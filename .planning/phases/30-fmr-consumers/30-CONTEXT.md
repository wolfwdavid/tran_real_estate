# Phase 30: FMR Consumers - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Show the Phase 29 HUD data to users: a Small Area Fair Market Rent line by ZIP in the existing FMR block, a five-fiscal-year history table, and an attributed HUD FMR block in the agent Market Snapshot report. Requirements DATA-10, DATA-11, DATA-12, AGT-12. No new data files, no generator change, no new capability beyond these three surfaces.

</domain>

<decisions>
## Implementation Decisions

### Small Area line layout
- **D-01:** When HUD publishes a Small Area figure for the ZIP, the block shows both figures: the Small Area (ZIP) figure as the main line and the metro (area) figure on a second, smaller line for comparison.
- **D-02:** When the ZIP has no Small Area figure, the block shows the metro figure as today plus one short note saying HUD publishes no Small Area figure for this ZIP and the area figure is shown.
- **D-03:** `safmr.json` is fetched automatically as soon as a ZIP that needs it is shown: the metro line appears first and the Small Area line fills in. No extra click. A ZIP whose area has no Small Area figures (`needsSafmr` false) never fetches the file.
- **D-04:** The Small Area line appears in both places the shared FMR block is used today: the investor Deal Analyzer and the renter Fair Rent Check.

### Spans, not on file and load failure
- **D-05:** For a ZIP HUD lists under more than one area: one plain line saying so and that no single figure applies. No figure, and the areas are not named (the data files do not carry those names for spanning ZIPs; no data change in this phase).
- **D-06:** For a ZIP not in HUD's files: keep the existing "not on file" line. No new copy and no outbound link.
- **D-07:** If `safmr.json` fails to load for a ZIP that needs it: show no figure, a line saying the ZIP-level figure could not be loaded, and a "Try again" control. A failed download is never worded as "not on file", and the metro figure is never shown in its place.

### History table
- **D-08:** The history opens from a "Show past years" style control under the FMR block and expands in place (no dialog). `history.json` is fetched only when the user first opens it.
- **D-09:** One row per fiscal year (up to five), with columns for all five bedroom sizes (studio to four-bedroom); the size the user selected is marked.
- **D-10:** History is area-level. The table's caption names the HUD area and says these are area-wide figures, not this ZIP's Small Area figure. The history is offered whether the main line is a Small Area figure or a metro figure.
- **D-11:** A gap year keeps its row; its figure cells read "Not comparable", with a short note that HUD defined the area differently that year.

### Market Snapshot report block
- **D-12:** The builder gains a seventh section row, "HUD Fair Market Rent", ticked by default for new snapshots. The agent can untick it like any other section.
- **D-13:** The block follows the same rule as the app: Small Area figure with the metro figure beside it where HUD publishes one, metro figure alone otherwise, and for a spanning or missing ZIP the block says so and shows no figure.
- **D-14:** The block lists all five bedroom sizes as a small table (a snapshot describes a ZIP's market, not one listing).
- **D-15:** The block shows the current fiscal year only. The five-year history is not printed in the report and not stored in the snapshot record.

### Carried forward (decided before this discussion)
- **D-16:** The figures are caveated benchmarks on their own line, never merged with the RentCast estimate. No scoring of listings, no voucher-eligibility wording, no AI text on these surfaces. No trend or forecast wording anywhere near the history (milestone research, FEATURES 4a to 4c).
- **D-17:** The snapshot block repeats the HUD attribution and is marked "not a CMA or appraisal" (AGT-12).
- **D-18:** The snapshot record gets one optional frozen `fmr` key (`SNAPSHOT_RECORD_KEYS`, `snapshotViolations`), kept out of the AI prompt facts. Snapshots saved before v1.4 read it as absent and still open, with no block. No Dexie version bump (milestone research, architecture).
- **D-19:** Whole files only, same origin, fetched lazily; no ZIP, area code or state in any request URL; the service worker does not precache `safmr.json` or `history.json` (29 D-15).
- **D-20:** Lookups come from `packages/core` `markets/fmr`: `lookupSmallArea` (states `safmr`, `metro-fmr-only`, `spans`, `not-on-file`), `needsSafmr`, `historyRows`. No guessing: a majority or nearest-area rule is never used (29 D-17).
- **D-21:** Contract changes made after Phase 29 execution bind this phase: `historyRows(history, areaCode, fiscalYear)` needs the `fmr.json` fiscal year and returns no rows on a mismatch; `lookupSmallArea` returns `not-on-file` when `safmr.json` is missing or from another fiscal year for a ZIP that needs it.
- **D-22:** The e2e for this phase asserts the exact request URL of each data file with an empty query string, and covers `safmr.json` and `history.json` (closes review finding IN-04 and the T-29-14 caveat in `29-SECURITY.md`). It also gives roadmap criterion "fetched only when needed" its first real user-flow proof.

### Claude's Discretion
- Exact wording of every new line, note, caption and control label, within the banned-terms gates and D-16.
- Sample (keyless demo) mode: the block must keep showing a sample figure as it does today. `sampleFmrData` has no `noSmall` list, so `lookupSmallArea(sampleFmr, null, ...)` returns `not-on-file` for every sample ZIP; the planner chooses how sample mode avoids that (for example staying on the metro-only lookup, or giving the sample data a `noSmall` list). Sample figures stay labelled as sample data.
- What building a snapshot does when the FMR files fail to load: the snapshot must still save; the block is left out or says the figure was unavailable. Never a guessed figure.
- Loading states for the Small Area line and the history table, and how the retry control re-runs a failed load.
- Whether the Small Area and history behaviour extends `FmrBenchmark.svelte` / `FmrView.svelte` or adds sibling components, and the shape of the frozen `fmr` snapshot key.
- Table markup details (a real `<table>` with caption and scoped headers, as the investor grid does) and the narrow-screen layout of the five-column history table.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/ROADMAP.md` (Phase 30: FMR Consumers) — goal and the four success criteria
- `.planning/REQUIREMENTS.md` — DATA-10, DATA-11, DATA-12, AGT-12

### Phase 29 (the data this phase consumes)
- `.planning/phases/29-fmr-data-v2/29-CONTEXT.md` — data decisions D-11 to D-27 (history gaps, lookup states, file shapes)
- `.planning/phases/29-fmr-data-v2/29-REVIEW.md` and `29-REVIEW-FIX.md` — WR-02, WR-03 (contract changes) and IN-04 (exact-URL e2e assertion)
- `.planning/phases/29-fmr-data-v2/29-SECURITY.md` — T-29-11 and the T-29-14 note on what the e2e does not yet prove
- `docs/HUD-FMR-REFRESH.md` — what the three data files hold and their caveats

### Earlier FMR and snapshot decisions
- `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/` (26-CONTEXT.md, 26-UI-SPEC.md) — the existing FMR block's design contract and wording rules
- `.planning/research/SUMMARY.md` — milestone decisions for FMR consumers and the snapshot `fmr` key
- `.planning/research/FEATURES.md` §4a, §4b, §4c — Small Area line, history table and snapshot block expectations and "do not build" list
- `.planning/research/PITFALLS.md` — SAFMR geography pitfalls (ZIP is not a ZCTA, spanning ZIPs)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte` and `FmrView.svelte` — the shared block; loads `fmr.json` once, maps a core lookup to view states (`figure`, `over`, `spans`, `unknown`, `loading`, `none`)
- `apps/web/src/lib/features/shared/fmr/copy.ts` — existing lines (`FMR_SPANS`, `FMR_UNKNOWN`, `FMR_CAVEAT`, HUD tag), pinned by `copy.test.ts`
- `apps/web/src/lib/data/hud/loadSafmr.ts`, `loadHistory.ts` (exported from `apps/web/src/lib/data/index.ts`) — memoised lazy loaders that resolve `null` on failure; no caller yet
- `packages/core/src/markets/fmr.ts` — `lookupSmallArea`, `needsSafmr`, `historyRows`, `lookupFmr`, `fmrPlan`
- `apps/web/src/lib/features/studio/snapshot/` — `SnapshotSectionToggles.svelte` (`SECTION_ROWS`, `DEFAULT_INCLUDE`), `SnapshotReport.svelte`, `build-record.ts`, `report-copy.ts`
- `apps/web/src/lib/storage/studio/types.ts` — `SNAPSHOT_SECTION_KEYS` (six keys today) and the snapshot record types

### Established Patterns
- The FMR block spends no RentCast call, writes no form field and stays off the metered data path.
- Late data responses are safe to keep because the view derives from the current plan plus held data.
- Copy lives in `copy.ts` files pinned by tests; banned-terms gates run in `pnpm verify`.
- Every route is prerendered; e2e mocks all outbound calls and runs axe at 375 and 1280 px.

### Integration Points
- Callers of the shared block: `apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte` and `apps/web/src/lib/features/renter/fair-rent/FairRentCheck.svelte`
- Snapshot: a seventh section key, the frozen `fmr` record key, the report section and its print layout
- `apps/web/tests/e2e/hud-fmr.spec.ts` — extend for the two new files and exact-URL assertions
- `apps/web/src/lib/content/trust/claims.ts` — the trust page names `data/hud-fmr/fmr.json`; the two new files may need the same treatment

</code_context>

<specifics>
## Specific Ideas

- The fallback note should read along the lines of "this ZIP has no Small Area figure; showing area FMR" (from the feature research).
- "Not comparable" is the chosen wording for a gap cell.

</specifics>

<deferred>
## Deferred Ideas

- Naming the candidate areas for a spanning ZIP — needs the generator and data files to carry those names; a data-phase change, not this phase.
- A link to HUD's own FMR lookup page on the "not on file" line — considered and not chosen.
- The five-year history inside the Market Snapshot report — considered and not chosen.

</deferred>

---

*Phase: 30-fmr-consumers*
*Context gathered: 2026-12-25*
