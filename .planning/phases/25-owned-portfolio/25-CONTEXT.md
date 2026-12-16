# Phase 25: Owned Portfolio - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning

<domain>
## Phase Boundary

An investor keeps a list of properties they own at `/investor/portfolio/`: add, edit and remove by manual entry or "Mark as owned" from a saved deal; per-property results from the same analyzer math; portfolio totals (rent, expenses, cash flow, occupancy, debt, equity); upcoming lease ends; and the list included in the JSON backup export and import, with older backups still importing. Covers INV-10, INV-11, INV-12, INV-13 and INV-14. This is the milestone's only Dexie schema bump. No new dependency, one new route.

Out of scope: tax, depreciation, IRR, appraisal or sell/hold signals; rent ledgers, receipts, bank sync; tenant records; automatic or batch RentCast refresh; a portfolio print view; a "then vs now" comparison view; cloud sync.

</domain>

<decisions>
## Implementation Decisions

### Units and occupancy
- **D-01:** A property holds a list of one or more units. Each unit has a label, monthly rent, an occupied or vacant flag and an optional lease end date. A single-family home is one unit.
- **D-02:** A vacant unit earns $0. Rent and cash flow totals use occupied units only, so the page shows what the portfolio earns now. The analyzer's vacancy allowance line is left out of owned-property math, because actual vacancy replaces it.
- **D-03:** No personal data about tenants: no name, contact or income fields. One free-text notes box per property, owned by the investor.
- **D-04:** Occupancy is shown as a count and a percent (shape: "7 of 8 units occupied (88%)").

### Page layout and lease ends
- **D-05:** Page order: a totals strip (rent, expenses, cash flow, occupancy, debt, equity), then the upcoming lease ends list, then one card per property. Cards, not a table, following the saved-deals card pattern.
- **D-06:** "Upcoming lease ends" covers the next 90 days, soonest first, with days remaining. A lease already past its end date on an occupied unit is listed first, marked as ended.
- **D-07:** Add and edit use one form on the same page (dialog on desktop, full width on a phone). Remove asks once and offers Undo, as saved deals do. No second route.
- **D-08:** With sample data on, three invented properties in the invented metros are shown, marked as samples and never written to storage. With sample data off and nothing added, an empty state offers "Add property" and points to "Mark as owned" on saved deals.

### Debt, equity and payments
- **D-09:** The monthly loan payment (principal and interest) is typed in. No loan amount, rate or term fields. Blank means no loan. "Mark as owned" pre-fills it from the deal's calculated payment.
- **D-10:** Total debt counts every loan balance entered. Equity counts only properties that have a value estimate, with a line saying how many are covered (shape: "Equity covers 3 of 4 properties; 1 has no value entered"). Nothing is guessed and purchase price never stands in for value.
- **D-11:** Field labels read "Your value estimate" and "Loan balance (from your statement)", each showing the date it was last changed (shape: "entered 12 Dec 2026"). Equity is labelled "Value estimate minus loan balance".
- **D-12:** Each card shows monthly rent, expenses, cash flow, cap rate on the value estimate, DSCR when a payment exists, loan balance and equity. Cash-on-cash is not shown.

### Mark as owned
- **D-13:** "Mark as owned" on a saved deal opens the add-property form pre-filled with the deal's name, address, price, rent, expense lines and calculated payment. Nothing is created until the investor saves.
- **D-14:** The deal stays in saved deals and its card shows an "Owned" tag. The button becomes "Marked as owned" with a link to the portfolio. Marking the same deal again warns that it is already in the portfolio before adding a second copy.
- **D-15:** The deal's original inputs are stored inside the property record and never changed by later edits. This phase shows current figures only; no "at purchase" line.
- **D-16:** Deleting the saved deal changes nothing on the owned property. Removing a property never touches the deal, apart from clearing its "Owned" tag.

### Carried forward (decided before this discussion)
- **D-17:** A portfolio row is a copy of the deal's inputs, not a pointer. Any stored deal id is a soft hint and is never joined on.
- **D-18:** No automatic RentCast refresh. Opening the portfolio any number of times spends 0 calls.
- **D-19:** New Dexie `version(8)` block, append-only; the table goes into the built-in backup list (`DEFAULT_TABLES`), not `registerBackupTable()` at module load. The pinned tests change in the same plan (`db.test.ts` version pins, `backup-registry.test.ts`, `data/schema-registry.test.ts`, the backup round-trip seed count). A backup made before this phase imports cleanly, with a test.
- **D-20:** Integer cents throughout. Per-property results come from the unchanged `analyze()`; a new pure `finance/portfolio` module only sums.
- **D-21:** Copy stays within project rules: numbers only, no advice or verdict wording, no "appraisal" or "market value" for the investor's estimate, Fair Housing banned-terms gate and the memo's advice-language check cover the page, light theme only.
- **D-22:** Sample data is synthetic and passes `guard-real-data`.

### Settled after research (2026-12-16, owner-approved)
- **D-23:** Sample properties show only when sample mode is on and there are zero real properties. Invented figures never mix into real totals. This narrows D-08.
- **D-24:** A blank loan balance counts as $0 in equity, so equity equals the value estimate. When a monthly payment is entered but no balance, the card shows a note (shape: "No loan balance entered"). D-10 still holds for a blank value estimate: that property is left out of equity and the coverage line says so.
- **D-25:** On "Mark as owned" the deal's price appears as a read-only line (shape: "Price on the saved deal: $X") and is kept only in the stored original inputs. There is no editable purchase price or purchase date field, and "Your value estimate" starts blank. This narrows D-13.
- **D-26:** A saved deal's other income is not carried over. The form shows one line saying so (shape: "Other income of $X on the saved deal is not carried over."). No other-income field.
- **D-27:** [informational] A replace-mode import of a backup made before this phase clears the local portfolio, as it does for every other table. The existing import preview text is the warning; a test covers it.
- **D-28:** [informational] Saved deals have no Undo today (`DealCard` uses `ConfirmDialog` with "can't be undone" copy). The portfolio's remove flow in D-07 is: confirm dialog, tombstone, then an inline Undo line that restores the row, using the investor-portal `SensitivityUndo.svelte` (the agent component cannot be imported across the portal boundary). Saved deals are not changed.

### Claude's Discretion
- How D-09 (typed payment) and D-02 (no vacancy allowance) are fed to `analyze()` without new math: for example an all-cash analysis for NOI, then subtracting the typed payment. The researcher must confirm cap rate and DSCR stay consistent with analyzer definitions and say so if any figure needs its own formula.
- Which property-level fields the form carries beyond the decided ones (purchase price and date, unit label defaults, expense line set), and which are required.
- How the "Owned" tag is derived (from portfolio rows carrying the soft deal id) so the deals table needs no schema change.
- Exact wording of labels, notes, empty state, warnings and Undo lines; the count line on the investor overview; the nav label.
- Whether the first portfolio record changes the backup reminder trigger, and the privacy-page sentence about locally stored portfolio data (research Pitfall 28).
- Record shape and field names, validation limits, and how per-field "entered" dates are stored.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/ROADMAP.md` § Phase 25 — goal, five success criteria, the schema-bump note
- `.planning/REQUIREMENTS.md` — INV-10 to INV-14, and the Out of Scope table (portfolio tax and advice, automatic refresh)

### Milestone research
- `.planning/research/SUMMARY.md` — portfolio summary and the backup-registration risk
- `.planning/research/ARCHITECTURE.md` § 3 "Investor owned-portfolio tracking" and row H4 — table, registry and pinned-test changes. Note: its record sketch and its "loan balance and equity are out of scope" line predate INV-12 and D-01, D-09; the requirement and this file win
- `.planning/research/FEATURES.md` § 3 — table stakes, anti-features (tenant records, advice signals)
- `.planning/research/PITFALLS.md` Pitfalls 6, 7, 8 and 28 — advice creep, per-property calls, migration and backup gaps, backup reminder

### Project rules and conventions
- `CLAUDE.md` § Research Reconciliation Overrides — routing (`?id=`, no dynamic params), brand and copy rules, commit rules
- `.planning/phases/24-investor-sensitivity-sliders/24-CONTEXT.md` — most recent investor decisions (inline Undo pattern, integer units)
- `.planning/phases/24-investor-sensitivity-sliders/24-UI-SPEC.md` — most recent investor UI contract, for conventions

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/core/src/finance/analyze.ts`, `types.ts`: pure analyzer and the `DealInputs` and expense-line shapes.
- `apps/web/src/lib/features/investor/deals/`: `tables.ts`, `schema.ts`, `dealsRepo.ts`, `DealCard.svelte`, `DealsList.svelte` — the table, repo, tombstone and card pattern to copy; `DealCard.svelte` gets the "Mark as owned" button and tag.
- `apps/web/src/lib/features/investor/analyzer/`: `MoneyInput`, `PercentInput`, `NumberInput`, `NumericField` for the form.
- `apps/web/src/lib/features/agent/ui/UndoStatus.svelte`: inline Undo line.
- `apps/web/src/lib/features/investor/overview/overview-counts.ts`, `InvestorOverview.svelte`: count line.

### Established Patterns
- Decision logic is pure in `packages/core`; Svelte components only render.
- Dexie versions in `apps/web/src/lib/storage/db.ts` are append-only (currently 1 to 7).
- Backup tables are listed in `apps/web/src/lib/storage/backup-registry.ts` with a zod schema per table.
- New test files must be placed in the right vitest lane (`tooling/vitest/lanes.ts`, checked by `scripts/test-lanes.test.ts`).

### Integration Points
- `storage/db.ts` (version 8), `storage/backup-registry.ts`, and their pinned tests.
- `features/investor/nav.ts` (`INVESTOR_NAV`), a new `features/investor/portfolio/` folder, a new route `/investor/portfolio/`.
- Route registries: `tests/e2e/routes.ts`, `scripts/assert-csp.mjs` `EXPECTED_PAGES`, README Routes table.
- New `packages/core/src/finance/portfolio.ts` with tests.

</code_context>

<specifics>
## Specific Ideas

- Occupancy shape: "7 of 8 units occupied (88%)".
- Equity coverage shape: "Equity covers 3 of 4 properties; 1 has no value entered".
- Entered-date shape: "entered 12 Dec 2026".

</specifics>

<deferred>
## Deferred Ideas

- "Then vs now" view comparing at-purchase figures with current ones (the data is stored by D-15).
- Cash-on-cash on owned properties (needs cash invested for manually entered properties).
- Per-property "refresh rent estimate (1 call)" through the gateway with a cost label.
- Portfolio print view (already INV-V2-04).
- Optional tenant name per unit: declined, personal data about third parties.

</deferred>

---

*Phase: 25-owned-portfolio*
*Context gathered: 2026-12-16*
