# Phase 25: Owned Portfolio - Research

**Researched:** 2026-12-16
**Domain:** Local-first investor portfolio (Dexie schema bump, pure finance rollups, backup registry, one new SvelteKit route)
**Confidence:** HIGH (every claim below was read from the repo this session unless tagged otherwise)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** A property holds a list of one or more units. Each unit has a label, monthly rent, an occupied or vacant flag and an optional lease end date. A single-family home is one unit.
- **D-02:** A vacant unit earns $0. Rent and cash flow totals use occupied units only, so the page shows what the portfolio earns now. The analyzer's vacancy allowance line is left out of owned-property math, because actual vacancy replaces it.
- **D-03:** No personal data about tenants: no name, contact or income fields. One free-text notes box per property, owned by the investor.
- **D-04:** Occupancy is shown as a count and a percent (shape: "7 of 8 units occupied (88%)").
- **D-05:** Page order: a totals strip (rent, expenses, cash flow, occupancy, debt, equity), then the upcoming lease ends list, then one card per property. Cards, not a table, following the saved-deals card pattern.
- **D-06:** "Upcoming lease ends" covers the next 90 days, soonest first, with days remaining. A lease already past its end date on an occupied unit is listed first, marked as ended.
- **D-07:** Add and edit use one form on the same page (dialog on desktop, full width on a phone). Remove asks once and offers Undo, as saved deals do. No second route.
- **D-08:** With sample data on, three invented properties in the invented metros are shown, marked as samples and never written to storage. With sample data off and nothing added, an empty state offers "Add property" and points to "Mark as owned" on saved deals.
- **D-09:** The monthly loan payment (principal and interest) is typed in. No loan amount, rate or term fields. Blank means no loan. "Mark as owned" pre-fills it from the deal's calculated payment.
- **D-10:** Total debt counts every loan balance entered. Equity counts only properties that have a value estimate, with a line saying how many are covered (shape: "Equity covers 3 of 4 properties; 1 has no value entered"). Nothing is guessed and purchase price never stands in for value.
- **D-11:** Field labels read "Your value estimate" and "Loan balance (from your statement)", each showing the date it was last changed (shape: "entered 12 Dec 2026"). Equity is labelled "Value estimate minus loan balance".
- **D-12:** Each card shows monthly rent, expenses, cash flow, cap rate on the value estimate, DSCR when a payment exists, loan balance and equity. Cash-on-cash is not shown.
- **D-13:** "Mark as owned" on a saved deal opens the add-property form pre-filled with the deal's name, address, price, rent, expense lines and calculated payment. Nothing is created until the investor saves.
- **D-14:** The deal stays in saved deals and its card shows an "Owned" tag. The button becomes "Marked as owned" with a link to the portfolio. Marking the same deal again warns that it is already in the portfolio before adding a second copy.
- **D-15:** The deal's original inputs are stored inside the property record and never changed by later edits. This phase shows current figures only; no "at purchase" line.
- **D-16:** Deleting the saved deal changes nothing on the owned property. Removing a property never touches the deal, apart from clearing its "Owned" tag.
- **D-17:** A portfolio row is a copy of the deal's inputs, not a pointer. Any stored deal id is a soft hint and is never joined on.
- **D-18:** No automatic RentCast refresh. Opening the portfolio any number of times spends 0 calls.
- **D-19:** New Dexie `version(8)` block, append-only; the table goes into the built-in backup list (`DEFAULT_TABLES`), not `registerBackupTable()` at module load. The pinned tests change in the same plan (`db.test.ts` version pins, `backup-registry.test.ts`, `data/schema-registry.test.ts`, the backup round-trip seed count). A backup made before this phase imports cleanly, with a test.
- **D-20:** Integer cents throughout. Per-property results come from the unchanged `analyze()`; a new pure `finance/portfolio` module only sums.
- **D-21:** Copy stays within project rules: numbers only, no advice or verdict wording, no "appraisal" or "market value" for the investor's estimate, Fair Housing banned-terms gate and the memo's advice-language check cover the page, light theme only.
- **D-22:** Sample data is synthetic and passes `guard-real-data`.

### Claude's Discretion
- How D-09 (typed payment) and D-02 (no vacancy allowance) are fed to `analyze()` without new math: for example an all-cash analysis for NOI, then subtracting the typed payment. The researcher must confirm cap rate and DSCR stay consistent with analyzer definitions and say so if any figure needs its own formula.
- Which property-level fields the form carries beyond the decided ones (purchase price and date, unit label defaults, expense line set), and which are required.
- How the "Owned" tag is derived (from portfolio rows carrying the soft deal id) so the deals table needs no schema change.
- Exact wording of labels, notes, empty state, warnings and Undo lines; the count line on the investor overview; the nav label.
- Whether the first portfolio record changes the backup reminder trigger, and the privacy-page sentence about locally stored portfolio data (research Pitfall 28).
- Record shape and field names, validation limits, and how per-field "entered" dates are stored.

### Deferred Ideas (OUT OF SCOPE)
- "Then vs now" view comparing at-purchase figures with current ones (the data is stored by D-15).
- Cash-on-cash on owned properties (needs cash invested for manually entered properties).
- Per-property "refresh rent estimate (1 call)" through the gateway with a cost label.
- Portfolio print view (already INV-V2-04).
- Optional tenant name per unit: declined, personal data about third parties.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INV-10 | Add, edit, remove owned properties (manual or "Mark as owned"), per-property results from the same analyzer math | Q1 `DealInputs` mapping; Q2 record; Q4 "Owned" derivation; Q9 form and Undo |
| INV-11 | Portfolio rollups (rent, expenses, cash flow, occupancy) labelled as from own entries | Q1 `finance/portfolio.ts` sums; copy rules D-21 |
| INV-12 | Loan balance and value estimate per property; total debt and equity | Q1 derived figures; Q2 `EnteredAmount`; D-10 coverage rule |
| INV-13 | Upcoming lease end dates across owned properties | Q8 date conventions; `leaseEnds()` in `portfolio.ts` |
| INV-14 | Portfolio in JSON backup export/import; older backup still imports | Q3 exact edits; pre-phase import proof; Pitfall A (replace mode) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Routing: prerender every route, no dynamic `[param]` routes; record ids travel as `?id=` (here `?from=<dealId>`) and are read in `onMount`; `trailingSlash: 'always'`. Use `resolve()` from `$app/paths` for every internal link.
- Brand and copy: public name "Tran Real Estate Tools"; copy must never imply brokerage, appraisal, or investment advice.
- Data hygiene: synthetic fixtures only; never commit real data.
- Keys never in backups, logs or URLs. Free-text `notes` must therefore never be treated as a place for keys (the export key scan will refuse a file that holds key-shaped text; see Pitfall G).
- Commits: focused on the change, never mention AI assistants. (The harness attribution reminder for this session adds a trailer; the user's own global CLAUDE.md says strip AI mentions from commit messages, which takes precedence. Memory also records "no Co-Authored-By trailer" for this repo and "each push needs owner approval".)
- GSD workflow: all edits go through a GSD command. Run GSD from inside the repo. Plain `pnpm`.
- Stack: Dexie, zod/mini in client code, Tailwind 4 + shadcn-svelte copy-in components, Svelte 5 runes, no new npm dependency.

## Summary

Everything this phase needs already exists. The only new code is: a pure `packages/core/src/finance/portfolio.ts` (sums, lease ends, entered-date stamping), a `features/investor/portfolio/` folder (tables, schema, repo, page UI, sample fixture), one Dexie `version(8)` block, one backup-registry entry, one route, and small edits to `DealCard`/`DealsList`/deals page, overview counts, nav and the route registries.

The math question has a clean answer with no new analyzer math beyond two one-line figures. Feed `analyze()` an all-cash `DealInputs` whose `priceCents` is the investor's value estimate (so `capRatePct` is exactly "annual NOI over the value estimate", same function, same rounding), whose `rentCents` is the sum of occupied-unit rents, and whose expense lines contain no `vacancy` line. NOI, operating expenses and cap rate are then taken straight from `analyze()`. Only cash flow (NOI minus the typed payment) and DSCR (annual NOI over twelve typed payments) are computed in `portfolio.ts`, each a single integer subtraction or a single float division of finished integers, identical in form to `analyze.ts` lines 78 and 94.

The riskiest items are not the math: they are (1) the `firstRecordAt` meta write, without which a user whose first record is a portfolio property never gets a backup reminder (Pitfall 28 confirmed in code, `core/reminder.ts:19-22`), (2) the number of pinned tests that change in the same plan (more than the context lists: `studio-storage.test.ts:117`, `routes.spec.ts` nav list, `overview-counts.test.ts`, `seed-all.ts` / `backup-roundtrip.spec.ts`), and (3) "replace" import mode, which clears the table when the file has no portfolio rows.

**Primary recommendation:** All-cash `analyze()` with `priceCents = value estimate`, `rentCents = occupied rent`, no vacancy line; `portfolio.ts` derives only `cashFlow`, `dscr`, equity and rollups; register the table in `DEFAULT_TABLES` through a `features/investor/portfolio/tables.ts` that mirrors `deals/tables.ts`; and have `createProperty` set `META.firstRecordAt` inside its transaction.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Per-property NOI, expenses, cap rate | `packages/core` (`analyze()`) | none | Decision logic is pure and lives in core (CONTEXT established pattern) |
| Cash flow, DSCR, equity, rollups, occupancy, lease ends | `packages/core` (`finance/portfolio.ts`) | none | Pure, integer cents, `today` injected |
| Record schema, validation | `apps/web` (`features/investor/portfolio/schema.ts`) | zod/mini | Same split as `deals/schema.ts` |
| Persistence, tombstone, Undo restore | `apps/web` Dexie repo | none | Browser-only, no backend |
| Backup export/import | `apps/web/storage` registry + core envelope | none | Registry drives export, preview and validation |
| Sample properties | `apps/web` fixture module (in memory) | none | D-08: never written to storage |
| "Owned" tag | Browser UI, derived from live portfolio rows | none | No deals-table change (D-17) |
| Form, cards, totals strip, lease list | Browser UI (Svelte) | none | Components only render |

## Standard Stack

No new dependency. Everything is already installed. [VERIFIED: apps/web/package.json, packages/core/package.json read this session]

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Dexie | 4.4.7 | `version(8)` table | Existing append-only version chain in `storage/db.ts` |
| zod (`zod/mini`) | 4.6.7 | Record schema + backup row validator | Same as `deals/schema.ts`; `z.iso.date()` verified to exist and reject `2026-02-30` and timestamps [VERIFIED: node run in apps/web this session] |
| `@tran/core/finance` | workspace | `analyze`, `DealInputs`, `ExpenseLine`, `MAX_CENTS`, `mulBps`, `divRoundHalfAway` | The unchanged analyzer (D-20) |
| `@tran/core/crm` | workspace | `isIsoDate`, `addDays` (YYYY-MM-DD calendar math) | Already pure and tested; investor code may import core freely |
| `@tran/core/format` | workspace | `usd`, `pct`, `ratio`, `NOT_AVAILABLE` | Same formatters as `DealCard` |
| bits-ui Dialog via `#lib/components/ui/dialog` | 2.22.0 | Same-page add/edit dialog | Used by `agent/crm/QuickAddDialog.svelte` |
| `ConfirmDialog` via `platform-ui.ts` | in repo | "Remove asks once" | Used by `DealCard` |

### Supporting
| Library | Purpose | When to Use |
|---------|---------|-------------|
| `MoneyInput`, `PercentInput`, `NumberInput`, `NumericField` (`features/investor/analyzer/`) | Form inputs with blur formatting | All money and percent fields |
| `ExpenseLines.svelte` (analyzer) | Expense rows | Reusable as is: it iterates the `form` array it is given (`ExpenseLines.svelte:107`), so pass the lines with the vacancy line filtered out. Its footer reads `analysis.expensesInclVacancyMonthly`, which equals `opexMonthly` when there is no vacancy line. Planner: spike this in the form plan; fall back to a plain loop of `MoneyInput`/`PercentInput`/`UnitToggle` if the copy ("starting assumptions") reads wrongly for owned data |
| `ProvenanceChip` with `{source:'sample'}` | Mark sample cards | Same constant as `DealCard.svelte` `SAMPLE` |
| `SensitivityUndo.svelte` (investor/analyzer) | Inline Undo line | Same-portal copy of `agent/ui/UndoStatus.svelte`; the ESLint portal boundary forbids importing from `features/agent` (eslint.config.js:268) |
| `Textarea` (`components/ui/textarea`) | Notes box | Used in `QuickAddDialog` |
| native `<input type="date">` | Lease end | Same as `agent/ui/DateField.svelte:29`, `renter/outreach/OutreachForm.svelte:95` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `priceCents = value estimate` in `analyze()` | A separate cap-rate formula in `portfolio.ts` | Rejected: a second formula can drift from the analyzer; reusing `analyze()` keeps D-20 literally true |
| Entered date as an ISO timestamp | Local `YYYY-MM-DD` string | Use the date string: D-11 shows "entered 12 Dec 2026", a calendar day; no timezone shift when rendered |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed or recommended by this phase. Packages named above were already in the lockfile before this phase. slopcheck was not run because nothing new is added.

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Q1. The math, exactly

### 1a. `DealInputs` to build per owned property

Source: `packages/core/src/finance/analyze.ts` (read in full) and `types.ts`.

```ts
// features/investor/portfolio/ or finance/portfolio.ts (pure; takes plain data)
function ownedInputs(p: OwnedProperty): DealInputs {
  const rentCents = p.units.reduce((s, u) => s + (u.occupied ? u.rentCents : 0), 0);
  return {
    priceCents: p.valueEstimate?.cents ?? 0,   // cap rate denominator = the investor's own estimate
    closing: { unit: 'usd', cents: 0 },
    repairsCents: 0,
    financing: { kind: 'cash' },                // no loan terms exist (D-09); payment is typed, not amortized
    rentCents,                                  // occupied units only (D-02)
    otherIncomeCents: 0,                        // no field in D-01
    expenses: p.expenses                        // stored WITHOUT a 'vacancy' line (schema enforces it)
  };
}
```

`analyze()` does not require a vacancy line: it only loops `inputs.expenses` for `kind === 'vacancy'` (`analyze.ts:34-36`), so with none, `vacancyMonthly = 0` and `egiMonthly = gsiMonthly`. `validateDealInputs` (`expenses.ts:62-70`) does require every default kind, including vacancy, so do NOT call it on owned inputs; the portfolio zod schema is the validator.

### 1b. Which `analyze()` outputs stay valid

| Output | Valid for owned? | Notes |
|--------|------------------|-------|
| `gsiMonthly` / `egiMonthly` | Yes | Equal occupied rent |
| `opexMonthly`, `expensesInclVacancyMonthly`, `lines` | Yes | Equal, because there is no vacancy line. Management is a percent of EGI (= occupied rent); maintenance and capital reserves and custom percent lines are a percent of `rentCents` (= occupied rent, `expenses.ts:19-23`). So percent lines shrink when a unit is vacant, dollar lines (tax, insurance, HOA, utilities) do not. Document this in the card helper text |
| `noiMonthly`, `noiAnnual` | Yes | `noiAnnual = noiMonthly * 12` |
| `capRatePct` | Yes, on the value estimate | `ratio(noiAnnual * 100, priceCents)` (`analyze.ts:83`); with `priceCents = value`, it is "12 x NOI over the investor's value estimate", same float division as every other cap rate. With no value entered `priceCents = 0`, so `capRatePct = null` and `reasons.capRate = 'no-price'`: render "Needs a value estimate" |
| `missing` (`'property-tax'`, `'insurance'`) | Yes | Still means "all tax lines are blank"; can drive a "No property tax entered" note |
| `paymentMonthly` (= 0), `loanCents` (= 0), `downPaymentCents`, `closingCents`, `cashInvestedCents` | Ignore | Artifacts of the all-cash shell |
| `cashFlowMonthly/Annual` | NO | Equals NOI because `paymentMonthly = 0`; the typed payment is not in it |
| `dscr` | NO | `null` with `reasons.dscr = 'no-loan'` because the shell has no loan |
| `cocPct`, `grm`, `rentToPricePct`, `meetsOnePct` | NO | Price-based; value-based GRM would be misleading; cash-on-cash is out of scope (D-12) |

### 1c. Figures that need their own small formula (in `portfolio.ts`)

Two, both matching `analyze.ts` exactly in form and units:

```ts
// cash flow: integer cents, same definition as analyze.ts:78-79 (NOI - P&I), annual = 12 x monthly
cashFlowMonthly = noiMonthly - (paymentCents ?? 0);      // paymentCents is a typed integer; null = no loan
cashFlowAnnual  = cashFlowMonthly * 12;

// DSCR: same as analyze.ts:94  ratio(noiAnnual, paymentMonthly * 12); payment blank/0 -> null ('no-loan')
dscr = paymentCents && paymentCents > 0 ? noiAnnual / (paymentCents * 12) : null;
```

Confirmed consistent with the analyzer's definitions: monthly figures are integer cents with no rounding step (every input is an integer, so the subtraction is exact), annual is exactly 12x monthly (`definitions.ts` CONVENTIONS.rounding), DSCR is a float division of two finished integers computed last, an undefined ratio is `null` never NaN or Infinity (`analyze.ts:23`). Display uses `usd`, `pct(v, 1)` and `ratio(v, 2)` from `@tran/core/format`, as `DealCard.svelte:57-60` does. DSCR copy: the existing definition (`METRIC_DEFINITIONS.dscr`) is reusable verbatim. The cap-rate definition says "purchase price", so add a portfolio-specific definition string ("A year of NOI divided by your value estimate. It leaves out financing.") rather than reusing it. Do not edit `definitions.ts`.

### 1d. Rollups (`portfolio.ts` only sums)

- `rentMonthly = Σ gsiMonthly`, `expensesMonthly = Σ opexMonthly`, `noiMonthly = Σ noiMonthly`, `paymentsMonthly = Σ paymentCents`, `cashFlowMonthly = Σ cashFlowMonthly`.
- `unitsTotal`, `unitsOccupied`, `occupancyPct = divRoundHalfAway(unitsOccupied * 100, unitsTotal)` (7 of 8 = 700/8 = 87.5 rounds to 88, matching D-04). `unitsTotal = 0` gives `null`.
- `debtCents = Σ loanBalance.cents` over properties that have one (D-10).
- `equity`: over properties with a value estimate only, `Σ (value - (loanBalance ?? 0))`; `equityCovered` and `propertyCount` for the "Equity covers 3 of 4 properties; 1 has no value entered" line. When `equityCovered = 0` render the count line without a dollar figure (no "$0 equity").
- Integer-safety: `MAX_CENTS = 10_000_000_000` (`cents.ts:13`) is the exactness bound for `cents * bps`. Cap `units.length <= 50` and each unit's rent `<= 100_000_000` cents ($1M/month), so occupied rent `<= 5e9 <= MAX_CENTS` and `mulBps` stays exact. Bound every other cents field (`paymentCents`, balances, estimates, dollar expense lines) at `MAX_CENTS`. The existing deals schema does not bound `cents` above (`deals/schema.ts:53`), so the portfolio schema must add `lte(MAX_CENTS)` itself.

### 1e. Worked example (use as a test oracle; recompute with `analyze()` in the test, do not trust this hand figure blindly)

Property: units $1,300 occupied, $1,300 occupied, $1,300 vacant. Occupied rent = $2,600. Lines: management 8%, maintenance 5%, capital reserves 5% (all percent), tax $300, insurance $100, no vacancy line. Opex = $208 + $130 + $130 + $300 + $100 = $868. NOI = $1,732 a month, $20,784 a year. Typed payment $900: cash flow $832; DSCR = 20,784 / 10,800 = 1.924. Value estimate $300,000: cap rate = 20,784 x 100 / 30,000,000 = 6.928%. [ASSUMED arithmetic, hand-computed; the plan must assert against a live `analyze()` call]

## Q2. Record shape, schema, limits

Conventions copied from `deals/schema.ts` and `deals/tables.ts` (read in full): a Syncable (uuid id, `ownerId: 'local'`, ISO `createdAt`/`updatedAt`, `deletedAt` OMITTED on live rows, `schemaVersion`), `analyzerVersion`, zod/mini, `pickData` allowlist in the repo, tombstone delete.

```ts
// features/investor/portfolio/schema.ts
export interface OwnedUnit {
  id: string;                    // stable per-unit id (crypto.randomUUID), for keyed {#each}
  label: string;                 // <= 60 chars, default "Unit 1"
  rentCents: number;             // 0..100_000_000, integer
  occupied: boolean;
  leaseEnd: string | null;       // local calendar date YYYY-MM-DD; only meaningful when occupied
}
/** A figure the investor typed plus the calendar day it last changed (D-11). */
export interface EnteredAmount { cents: number; enteredOn: string }   // enteredOn = local YYYY-MM-DD

export interface PortfolioData {
  name: string;                  // <= 200; required non-blank (falls back to address, then "Untitled property")
  address: string;               // <= 300
  propertyType: PropertyType | null;   // reuse PROPERTY_TYPES from deals/schema
  units: OwnedUnit[];            // 1..50
  expenses: OwnedExpenseLine[];  // <= 50, monthly; NO kind 'vacancy' (D-02 enforced structurally)
  paymentCents: number | null;   // typed monthly P&I; null = no loan (D-09)
  loanBalance: EnteredAmount | null;
  valueEstimate: EnteredAmount | null;
  notes: string;                 // <= MAX_CONTACT_NOTES-style 2000
  sourceDealId?: string;         // soft hint, uuid, never joined on (D-17)
  atPurchase?: DealInputs;       // frozen copy of the deal's inputs (D-15); only when marked from a deal
}
export interface PortfolioRecord extends Syncable, PortfolioData { analyzerVersion: number }
```

Schema notes:
- `ownedExpenseLine`: same union as `deals/schema.ts:70-85` but `kind` excludes `'vacancy'`, `bps` is `0..10000`, `cents` is `0..MAX_CENTS`.
- `atPurchase`: reuse the exported `dealInputsSchema` (`deals/schema.ts:87`) unchanged. Same portal, so the import is allowed.
- Dates: `z.iso.date()` (verified: accepts `2026-12-16`, rejects `2026-02-30` and a full timestamp).
- Cross-field rule: if `valueEstimate`/`loanBalance` is `null`, no date exists; if present, `enteredOn` is a valid date. `leaseEnd` on a vacant unit is allowed in storage but ignored (vacant clears it in the form).
- `purchasePrice` and `purchasedOn`: recommend NOT adding editable fields. Nothing in D-04 to D-12 displays them, D-15 stores the deal's price inside `atPurchase`, and D-10 forbids price standing in for value. Adding them creates stored data with no reader. For D-13's "pre-filled with price": show the deal price as a read-only line in the form ("Price on the saved deal: $X, kept with this property") and store it only in `atPurchase`. Flag in Open Questions.
- "Mark as owned" prefill mapping: name, address, propertyType, bedrooms/bathrooms/squareFeet are not stored (not in D-01); one unit "Unit 1" with `rentCents = deal.inputs.rentCents`, occupied, no lease end; `expenses = deal.inputs.expenses` minus vacancy lines; `paymentCents = analyze(deal.inputs).paymentMonthly` when `> 0`, else blank (null means rate missing or cash purchase); `valueEstimate` and `loanBalance` blank on purpose. `otherIncomeCents > 0` has nowhere to go: show a one-line notice in the form ("Other income of $X on the deal is not carried over"); do not silently fold it into rent.

Repo (`portfolioRepo.ts`) mirrors `dealsRepo.ts`: `createProperty`, `updateProperty`, `getProperty`, `listProperties` (live, newest first), `removeProperty(id)` (tombstone, returns the prior row), `restoreProperty(prior, now)` (put `{...prior, updatedAt: now}` with `deletedAt` omitted so merge-by-`updatedAt` prefers it over the tombstone), plus `portfolioLive()` via `live()` from `storage/live.svelte.ts`. Validate every write with `portfolioRecordSchema.parse`. `updateProperty` must keep `atPurchase`, `sourceDealId`, `createdAt` from the existing row (D-15) and re-stamp `enteredOn` only for a figure whose `cents` actually changed (`stampEntered(prev, nextCents, today)` as a pure function in `portfolio.ts`, tested). Callers pass `$state.snapshot(form)` (same rule as `dealsRepo.ts:8-9`).

## Q3. Storage: exact edits

1. **`apps/web/src/lib/features/investor/portfolio/tables.ts`** (new, dependency-free apart from zod, like `deals/tables.ts`): `PORTFOLIO_TABLE = 'portfolio'`, `PORTFOLIO_STORES = Object.freeze({ portfolio: 'id, updatedAt, deletedAt' })`, `PORTFOLIO_RECORD_SCHEMA_VERSION = 1`, `PORTFOLIO_BACKUP_TABLES = [{ name: 'portfolio', label: 'Owned properties', schema: portfolioRecordSchema }]`, `portfolioTable(db)`. No index on `sourceDealId` (the owned-set scan reads a handful of rows).
2. **`storage/db.ts`**: add imports (`PORTFOLIO_STORES`, `type PortfolioRecord`), a `portfolio!: Table<PortfolioRecord, string>;` field after `snapshots` (db.ts:64), and after `this.version(7)` (db.ts:86): `// Phase 25: owned properties (one new block, additive only).` `this.version(8).stores(PORTFOLIO_STORES);`. Do not edit versions 1 to 7.
3. **`storage/backup-registry.ts`**: import `PORTFOLIO_BACKUP_TABLES` and append `...PORTFOLIO_BACKUP_TABLES` to `DEFAULT_TABLES` after `...STUDIO_BACKUP_TABLES` (backup-registry.ts:56), with a comment. Not `registerBackupTable()`.
4. **Pinned tests that change in the same plan** (all verified by reading):
   - `storage/db.test.ts`: the title string and `expect(db.verno).toBe(7)` at lines 36, 41 (names list adds `...Object.keys(PORTFOLIO_STORES)`), 80 (v2 upgrade test), 111 (v5 upgrade test), 157 (v6 upgrade test): change to 8. Add a "version 7 database upgrades in place to 8: studio rows kept, `portfolio` added empty" test following the v6 test at db.test.ts:132-160. The `declares append-only` test (db.test.ts:117) needs no change.
   - `storage/studio/studio-storage.test.ts:117`: `expect(db.verno).toBe(7)` becomes 8 (NOT in the CONTEXT list; it fails otherwise). Reword the describe to "at version 7" keeping its stores assertions.
   - `storage/backup-registry.test.ts`: import `PORTFOLIO_BACKUP_TABLES`; append to `DEFAULTS` (line 15-22) and to the explicit list in the "replaces the label" test (line 49-57).
   - `data/schema-registry.test.ts`: no literal change is needed (it derives `declared` from `db.ts` source and checks `verno === max(declared)`; its XOR test iterates `db.tables`). It is a verification gate for the new table, not an edit. If `data/testing/harness.makeDb` builds `TranDb` it will pick up v8 automatically [ASSUMED: harness not read; planner confirm].
   - `tests/e2e/support/seed-all.ts`: add `'portfolio'` to `BACKUP_STORES` (line 22-41, update the "18" comment to 19), add one synthetic row to `buildRows` and `SEEDED` (a `portfolioId`), fixed uuid with the `5eed0000-...` pattern, valid against the new schema. `SEEDED_COUNTS` is derived. This is "the backup round-trip seed count".
   - `tests/e2e/backup-roundtrip.spec.ts`: add `portfolio: 'Owned properties'` to `LABELS` (line 38-57) and a "portfolio shows its row" navigation in step 5 (`investor/portfolio/`). The label must equal the registry label because the preview row is matched by `^label\s`.
   - `features/investor/deals/dealsRepo.test.ts:113`: pins `versions.slice(0, 5)` and `version(5)` source regex only; no change.
   - `backup.test.ts` `TestDb` calls `this.version(5).stores({notes})` (line 34); Dexie returns the existing version object for a repeated number, so it keeps working at v8. No change.
5. **Older backup imports as a no-op (confirmed from code):** `parseBackup` (`core/backup/envelope.ts:88-91`) rejects only table names that are NOT registered, never missing ones; `planMerge`/`planReplace` read `incoming[name] ?? []` (`core/backup/diff.ts:66,107`); core test `diff.test.ts:127,198` already covers "a registered table missing from incoming behaves as []". Existing web tests (`backup.test.ts`, `backupText({ prefs: [...] })`) import a prefs-only file. Add an explicit INV-14 test in `backup.test.ts`: seed one portfolio row locally, `previewImport` a file built with `buildEnvelope` that has no `portfolio` key, assert `preview.merge` totals show `portfolio` 0 add/0 update, `applyImport(..., 'merge')` leaves the local row intact. Add the forward test: a file containing a valid portfolio row previews as 1 add and round-trips. Add a negative: a portfolio row failing the schema (e.g. negative cents, vacancy-kind expense line) makes `previewImport` throw `BackupError('invalid')` (`backup.ts:~137`).
6. **Replace mode caveat (Pitfall A):** `applyImport` replace clears every registered table then writes the file (`backup.ts:~230`), so replacing with a pre-phase backup clears the local portfolio. This is the existing, consistent behavior (the preview already says "This deletes the N items stored here" in `ImportPreview.svelte:46`). No code change; state it in a test so it is a decision, not an accident.

## Q4. "Owned" tag (D-14, D-16)

No deals-table change. Add `ownedDealIds(records: readonly PortfolioRecord[]): ReadonlySet<string>` (pure, in `portfolio/owned.ts`): ids of `sourceDealId` over LIVE rows (`deletedAt === undefined`). Removing a property tombstones it, so the tag disappears (D-16); Undo restores it, so the tag returns. Deleting the deal changes nothing because the row carries no join (D-17); the set may hold ids of deals that no longer exist and that is harmless.

Data path: `apps/web/src/routes/(app)/investor/deals/+page.svelte` currently has `const deals = dealsLive();`. Add `const owned = portfolioLive();` and pass `ownedIds={ownedDealIds(owned.current ?? [])}` to `DealsList` (`DealsList.svelte` Props gets `ownedIds?: ReadonlySet<string>`), which passes `owned={ownedIds.has(row.record.id)}` to each `DealCard` (`DealCard.svelte`). In the card: when not owned, a `buttonVariants({variant:'outline'})` link `href={\`${resolve('investor/portfolio/')}?from=${encodeURIComponent(record.id)}\`}` labelled "Mark as owned" (with the `eslint-disable svelte/no-navigation-without-resolve` comment pattern already used at `DealCard.svelte:130-139`); when owned, a visible "Owned" `Badge` plus a "Marked as owned" link to `resolve('investor/portfolio/')`. The Owned tag must be text (not color-only). `DealCard` has no unit test today (only `deals-view.test.ts`); add an SSR render test (`render` from `svelte/server`, pattern in `nav.test.ts`) for both states.

D-14 "marking the same deal again warns": once marked, the card shows "Marked as owned" (link), so a second mark is reachable only through the `?from=` URL (history, another tab, or after removing and undoing). Implement the warning in the portfolio page: when `?from=<id>` has a live row with that `sourceDealId`, show a notice above the form ("This deal is already in your portfolio as {name}. Saving adds a second copy.") with a link to the existing card; saving remains allowed.

## Q5. Sample mode (D-08) and `guard-real-data`

- Mode source: `getDataRuntime()` (`#lib/data/index.ts`, read at component init as `routes/(app)/investor/+page.svelte:19` does). `runtime.mode?.source === 'sample'` means sample data is on (`DataShell.svelte:167`, `investor-port.ts:248`). `mode` is `null` until the first resolve (`runtime.svelte.ts:76,123`); the page must treat `null` as loading and must not flash the empty state. Sample mode is the DEFAULT for any keyless visitor (`data/mode.ts:resolveMode`), so "sample on" is common.
- Other features: the agent CRM writes sample rows to storage (`features/agent/samples/samples.ts`); investor deals only ever show a sample deal inside the analyzer form (`?sample=1`). Neither is a read-only overlay, so the portfolio needs its own: a pure `SAMPLE_PROPERTIES` array in `features/investor/portfolio/fixtures/sample-portfolio.ts` rendered through the same card component with a `sample` flag and a `ProvenanceChip` (`{source:'sample', fetchedAt:0, stale:false}`), never passed to the repo, no Edit/Remove buttons.
- Recommended rule (needs owner confirmation, see Open Questions): show the samples only when sample mode is on AND there are zero live real rows. A keyless user who adds a real property would otherwise see invented properties mixed into real totals. When samples show, the totals strip and lease list are computed over the samples and labelled "Sample figures"; the first real save replaces them.
- Fixture content: three properties, one per invented metro (Harlow Springs OK 74201, Bayou Verde LA 70201, Juniper Mesa AZ 85801 from `data/fixtures/sample-metros.ts`), street names fictional, mixed occupancy, at least one lease inside 90 days and one already ended (so every state of the lease list is exercised), with lease dates relative to an injected `today` like `agent/fixtures/sample-contacts.ts` does, so the demo never goes stale. Provide `buildSampleProperties(today: string)`.
- `guard-real-data` (`scripts/guard-real-data.mjs`, `scripts/lib/real-data-rules.mjs`): `findProblems` flags any path matching `/costar/i`; it scans file CONTENT for emails and US phone numbers only for text files under a directory named `fixtures|fixture|data|mocks|mock|samples|sample|seed` (`DATA_PATH`), allowing only `@example.com/.org/.test` and `555-01xx`. The strict ZIP/URL/MLS/id rules (`findFixtureProblems`) apply only to `apps/web/src/lib/data/fixtures/*.json`. So: put the sample module under a `fixtures/` folder (it is then scanned), use no emails or phone numbers at all (none are needed), and use only sample ZIP3 prefixes 742/702/858 by convention. Add a unit assertion in the portfolio sample test that every ZIP in the fixture starts with one of `SAMPLE_ZIP3` and that no string matches the `EMAIL`/`PHONE` regexes exported from `real-data-rules.mjs` (import path as `scripts/*.test.ts` do).

## Q6. Registries a new route touches

Route: `apps/web/src/routes/(app)/investor/portfolio/+page.svelte` (no dynamic param; `?from=` read in `onMount`).

| Registry | File and line | Edit |
|----------|---------------|------|
| Investor sub-nav | `features/investor/nav.ts:6-12` | Add `{ href: '/investor/portfolio/', label: 'Portfolio', match: [] }`. Recommended position: after Deals (Overview, Analyze, Deals, Portfolio, Buy boxes, Markets). Verify the six-item nav fits at 375 px (axe and `expectNoHorizontalScroll` in `investor/sweep.spec.ts`) |
| Nav pinned tests | `tests/e2e/investor/routes.spec.ts:95-101` pins the exact link text list; add `'Portfolio'` in the same position and a `CONTRACT` entry (line 31-73): `'investor/portfolio/': { h1: 'Portfolio', title: 'Portfolio: Tran Real Estate Tools', current: 'Portfolio' }` | The "contract covers exactly the registered investor routes" test (line 75) forces both edits |
| `features/shared/nav/nav.test.ts` | Has its OWN `ITEMS` copy (line 11-17), not `INVESTOR_NAV` | No change required; optionally add Portfolio there for coverage |
| E2E route lists | `tests/e2e/routes.ts:49-57` `INVESTOR_ROUTES` | Add `'investor/portfolio/'`. `routes-drift.spec.ts` compares the built `index.html` set to `ROUTES`, so forgetting this fails E2E. `PORTAL_ROUTES`, `ROUTES`, `CHROME_ROUTES` derive automatically, which also pulls the page into the axe, CSP and layout sweeps |
| CSP | `scripts/assert-csp.mjs:53-60` `EXPECTED_PAGES`; pinned list in `scripts/assert-csp.test.ts:435-445` | Add `'investor/portfolio/index.html'` to both. `csp-policy.js` (host list) is unchanged: the page makes no network call |
| Prerender entries | `apps/web/kit.options.js` | No change: the page is linked statically by the `PortalSubNav`, so the crawler reaches it (like `buy-boxes`, not listed). `handleUnseenRoutes: 'fail'` guards this |
| Sitemap / robots / indexability | `lib/seo/sitemap.ts`, `routes/robots.txt/+server.ts`, `routes/(app)/+layout.svelte:91` | No change. Only `(marketing)` pages are in the sitemap; every `(app)` page already gets `<meta name="robots" content="noindex">` |
| Analytics | `lib/analytics/payload.ts:47` | No change: the portal is derived from the first path segment |
| README | `README.md` Routes table (line 194-201), the Backups paragraph (line 160-166, already stale at "schema version 5") and the Investor features list (line 256-274) | Add a `/investor/portfolio/` row, state version 8, add `portfolio` to the backed-up tables, add a Portfolio bullet. `scripts/readme.test.ts` checks other README facts (scripts, projects); no Routes-table pin was found [VERIFIED: read first 40 lines + grep, did not read it end to end] |
| Overview | `overview/overview-counts.ts`, `InvestorOverview.svelte`, `routes/(app)/investor/+page.svelte` | Add `owned: number` to `OverviewCounts`, `listPortfolio()` to `OverviewSources`, `portfolio` line to `overviewLines` ("None yet" / "N owned"), a fourth card (`key: 'portfolio'`, `Building2` or `Landmark` lucide icon, `linkLabel: 'Open portfolio'`), and change the grid from `md:grid-cols-3` to `md:grid-cols-2 lg:grid-cols-4` (`InvestorOverview.svelte:~72`). The page's dynamic import list (`+page.svelte:27-31`) adds `portfolioRepo.ts`. **Pinned:** `overview-counts.test.ts` builds `counts()` and `toEqual`s the whole object (lines 117-210) and `e2e/investor/overview.spec.ts` checks the cards; both change |
| Banned terms | `scripts/lib/banned-terms-rules.mjs` | No scope change: `SCOPE` already includes `apps/web/src/routes` and `features/investor`; `INVESTOR_SCOPES` covers `routes/(app)/investor/` and `features/investor/`. The global list bans "appraisal", "guarantee"; the investor list bans "good deal", "we recommend", "great deal", "bad deal", "cash cow", "no-brainer", "you should buy". `market value` and `appraised` are RENTER-only bans, so D-21's ban on "market value" for the estimate is NOT machine-enforced: add a portfolio copy test that asserts the copy constants contain neither string |
| Advice-language check | `packages/core/src/finance/memo-language.ts` `checkAdviceLanguage` | Not run on pages today (it is used by `memo/memo-checks.ts`). In the portfolio copy test, run `checkAdviceLanguage` over every copy constant and assert `[]`. It also warns on "you should" (broader than the banned list), so avoid that phrase in helper text |
| Vitest lanes | `tooling/vitest/lanes.ts`, `scripts/test-lanes.test.ts` | No manifest edit if the new tests use no wall-clock timing assertions and no raised timeouts (the rules at test-lanes.test.ts:219-250 find exactly the files that do). Keep `portfolio.test.ts` and the repo test free of `performance.now`, `Date.now()` duration math and raised timeouts; fake-indexeddb with an injected clock, as `dealsRepo.test.ts` does. New `*.browser.test.ts` files default to the parallel `web-browser` lane |
| Budget | `scripts/assert-budget.mjs` | No change: only tool, audience, feedback, trust and extension pages are gated at 60 KB; portal routes are skipped |
| UI class guard | `scripts/ui-class-guard.mjs` (`pnpm ui:guard`) | Run it; new components must use existing token classes (light theme only, no `dark:`) |
| Privacy and copy mentions | See Q7 | |
| Investor sweep | `tests/e2e/investor/sweep.spec.ts:247-330` | Add a `investor/portfolio/` entry to its explicit list (axe at 1280 and 375, CSP, calls in both modes) |

## Q7. Backup reminder and privacy page (Pitfall 28)

**Reminder trigger.** `readReminderInput` (`storage/meta.ts:25-48`) computes `hasRecords` by scanning every table in `listBackupTables()`, so once `portfolio` is in `DEFAULT_TABLES` a live portfolio row sets `hasRecords` automatically. But `backupReminderDue` returns `{due:false}` unless `lastBackupAt ?? firstRecordAt` exists (`core/reminder.ts:19-22`), and `firstRecordAt` is written only by each repo's create path (`dealsRepo.ts:79-81`, `shortlist-repo.ts:78`, `contacts-repo.ts:147`, etc.; also by import in `backup.ts:253-263`). If `createProperty` does not write it, a user whose first saved record is an owned property never gets a reminder (they hold loan balances and rents, so this matters more than most). Required: `createProperty` runs in `db.transaction('rw', [table(), db.meta], ...)` and does `if (!(await db.meta.get(META.firstRecordAt))) await db.meta.put({ key: META.firstRecordAt, value: at.toISOString() })`, exactly the `dealsRepo.createDeal` pattern. Tests: (a) repo test asserts `meta.firstRecordAt` is set after the first create and not overwritten by the second; (b) a `storage/repo.test.ts`-style test (line 119-148 pattern) asserting `readReminderInput(db, now).hasRecords === true` with only a portfolio row, and that `backupReminderDue` is due after 7 days; (c) a tombstoned-only portfolio gives `hasRecords: false`.

**Privacy page.** `apps/web/src/routes/(marketing)/legal/privacy/+page.svelte`:
- line 39-40: "Your saved searches, deals, contacts, and drafts are kept in your browser's storage on this device." Change to "Your saved searches, deals, owned properties, contacts, and drafts are kept in your browser's storage on this device. Owned properties include the rents, loan balances, value estimates and lease dates you type in; they are not sent to Tran."
- line 78 (analytics "never sends ..." list): add "owned properties" next to "deals".
- line 103: "Saved searches, deals, contacts and drafts can be deleted where you saved them" becomes "...deals, owned properties, contacts and drafts...". **Pinned:** `tests/e2e/privacy-shared-origin.spec.ts:26` asserts the exact old sentence; update it in the same plan. Also bump the page's `updated="8 December 2026"` attribute.
- Also update the other user-facing storage lists found by grep: `shared/settings/BackupExport.svelte:64`, `StorageSection.svelte:45`, `ForgetAllDialog.svelte:42`, `ImportPreview.svelte:46`. Check whether any e2e or unit test pins those strings before editing (`grep` each sentence) [not checked beyond privacy spec].
- No claim in `lib/content/trust/claims.ts` about stored data categories was found by grep (`deals` not matched); `scripts/trust-claims.test.ts` binds claims to tests, so re-run it after copy edits [VERIFIED: grep only].

## Q8. Lease ends: date handling

Repo conventions (all verified):
- Calendar days are local `YYYY-MM-DD` strings, never parsed with `new Date('YYYY-MM-DD')` (UTC shift): `features/agent/dates.ts:1-6`, `core/crm/dates.ts:1-5`.
- Core has `isIsoDate(s)` and `addDays(date, n)` (UTC-based, no DST) in `@tran/core/crm` (`crm/dates.ts:25,30`); it has no `daysBetween`.
- `features/agent/dates.ts` (`todayLocal`, `localDateOf`) is agent-only: the ESLint boundary forbids importing it from investor. Do not import it.
- date-fns 4.4.0 is a dependency (`core/reminder.ts` uses `differenceInCalendarDays`) but `crm` and the agent date helpers use plain `Date.UTC`. Use the `Date.UTC` approach, no date-fns, to stay consistent with the calendar-date helpers.
- "Today" injection: the CRM pure functions take a `today` string argument (`core/crm/tasks.ts` style); sample contacts take `today` and `now`. For tests inject `today`; for Playwright use `page.clock` if needed [ASSUMED: pattern not checked in e2e].

Plan for `portfolio.ts`:

```ts
const dayNumber = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; };
export const LEASE_WINDOW_DAYS = 90;
export interface LeaseEnd { propertyId: string; unitId: string; label: string; leaseEnd: string; daysFromToday: number; ended: boolean }
export function leaseEnds(props: readonly {id; name; units}[], today: string, windowDays = 90): LeaseEnd[]
//  keep: occupied && leaseEnd !== null && daysFromToday <= windowDays   (ended items have negative days)
//  sort: ended first (most overdue first), then soonest; ties by property name, unit label
```

`daysFromToday = dayNumber(leaseEnd) - dayNumber(today)` is exact (UTC midnights are exactly 86,400,000 ms apart). `ended = daysFromToday < 0`; `0` renders "ends today". The window is inclusive of day 90. Vacant units never appear (a vacant unit has no lease). Add a local-date helper `localToday(now = new Date())` in `features/investor/portfolio/dates.ts` (local getters, same as `agent/dates.ts:15-17`); the page calls it once in `onMount` and re-derives on visibility change is unnecessary. Format "entered 12 Dec 2026": write a month-name array formatter rather than `Intl en-GB` (ICU versions print "Sept" for September in en-GB; the output would vary by engine). `longDate` in `format/more.ts:42` prints "Dec 12, 2026" (US order), which is not the D-11 shape, so do not reuse it. Display lease ends the same way (day month year) for consistency.

## Q9. Form, dialog, Undo

- Dialog: `#lib/components/ui/dialog/index.js` (`Dialog.Root bind:open`, content, header, footer) as `QuickAddDialog.svelte` uses it; reset all fields in an `$effect` when `open` turns true (QuickAddDialog lines 66-82). Requirement D-07 "dialog on desktop, full width on a phone": make the content `max-sm:` full-width/full-height via classes on `Dialog.Content`; verify in the browser test at 375 px that it is scrollable (long unit list) and the Save button stays reachable. Focus: first field on open, first invalid on submit failure (QuickAddDialog pattern: `validate` returns `firstInvalid`), return focus to the trigger or to the new card heading on close.
- Inputs: `MoneyInput` for rent, payment, balance, value, dollar expense lines; `PercentInput` for percent lines; native `<input type="date">` for lease end; checkbox (`components/ui/checkbox`) or the `Label`+native checkbox used in `DealCard.svelte:109-122` for occupied; `Textarea` for notes; unit rows with "Add unit" / "Remove unit" (min 1, max 50). Field validation on blur only, like `NumericField` (no validation while typing). Form model: a pure `portfolio-form.ts` (strings in, `PortfolioData | errors` out) using `parseMoneyInput`/`parsePercentInput` from `@tran/core/finance`, testable in the Node project like `form-model.test.ts`.
- Live preview in the form: call `analyze(ownedInputs(...))` from the parsed form and pass it to `ExpenseLines` (see Standard Stack) so the footer shows the monthly opex.
- Undo: `agent/ui/UndoStatus.svelte` is the model, but the same-portal copy is `investor/analyzer/SensitivityUndo.svelte` (its header says the portal boundary forces the copy); import that one, or add a third copy in `portfolio/` if the planner prefers not to couple folders. One persistent status line (`data-undo-status`, `tabindex="-1"`, never auto-dismisses, replaced by the next change); after Remove, focus moves to the status line.
- Correction to D-07's premise: saved deals do NOT offer Undo today. `DealCard.svelte:37-39,55-65` uses `ConfirmDialog` with the copy "It can't be undone". So "as saved deals do" means the ConfirmDialog confirmation pattern (copy it: initial focus Cancel, `onDeleting` pending-focus handshake with the list), and Undo comes from the UndoStatus pattern. For the portfolio: ConfirmDialog ("Remove {name} from your portfolio? The saved deal, if any, is not affected.") then tombstone + UndoStatus "Removed {name}." with Undo calling `restoreProperty`. Because Undo exists, the confirm body must not say it can't be undone.
- Focus after remove (`DealsList.svelte:84-114`): port the pending-focus pattern (next card heading, else previous, else the empty-state heading).
- Announce changes with `announce()` from `platform-ui.ts` ("Added {name}.", "Removed {name}.", "Restored {name}.").

## Architecture Patterns

### System Architecture Diagram

```
Saved deal card ("Mark as owned" link, ?from=<dealId>)        Sub-nav / overview card
            \                                                     /
             v                                                   v
          /investor/portfolio/  (prerendered shell; reads ?from in onMount; 0 RentCast calls)
             |
   getDataRuntime().mode --- null: loading | 'sample' & no real rows: SAMPLE_PROPERTIES (memory only)
             |                                       |
   portfolioLive() (Dexie liveQuery, live rows)      v
             |                              same render path, sample flag
             v
   per property:  ownedInputs(p) --> analyze() [UNCHANGED] --> noi, opex, capRate(value)
                  + portfolio.ts: cashFlow = noi - payment, dscr = 12noi/12payment, equity = value - balance
             |
   portfolio.ts rollups: rent, expenses, cash flow, occupancy, debt, equity(+coverage), leaseEnds(today)
             |
             v
   totals strip -> lease-ends list -> property cards -> [Add/Edit dialog] -> portfolioRepo (zod parse, tombstone, firstRecordAt)
                                                                 |
                              Dexie `portfolio` (version 8) <----+----> backup registry (DEFAULT_TABLES) <-> Settings export/import
   Deals page: portfolioLive() -> ownedDealIds() -> DealsList -> DealCard "Owned" tag
```

### Recommended Project Structure
```
packages/core/src/finance/
├── portfolio.ts            # pure: ownedInputs, ownedFigures, rollup, leaseEnds, stampEntered, occupancy
└── portfolio.test.ts       # + export from finance/index.ts
apps/web/src/lib/features/investor/portfolio/
├── schema.ts               # types + zod/mini record schema
├── tables.ts               # PORTFOLIO_TABLE, PORTFOLIO_STORES, PORTFOLIO_BACKUP_TABLES
├── portfolioRepo.ts        # create/update/get/list/remove/restore, portfolioLive()
├── owned.ts                # ownedDealIds()
├── portfolio-form.ts       # raw strings <-> PortfolioData, prefill from a DealRecord
├── dates.ts                # localToday(), formatDayMonthYear()
├── copy.ts                 # all user-visible strings (one place for the copy tests)
├── fixtures/sample-portfolio.ts
├── PortfolioPage.svelte, TotalsStrip.svelte, LeaseEnds.svelte, PropertyCard.svelte, PropertyDialog.svelte, UnitRows.svelte
└── *.test.ts / *.browser.test.ts
apps/web/src/routes/(app)/investor/portfolio/+page.svelte
```

### Anti-Patterns to Avoid
- **Storing outputs.** Like deals, store inputs only; recompute with `analyze()` every render (`deals/schema.ts:1-4`).
- **A second cap-rate or NOI formula.** Everything but cash flow and DSCR comes from `analyze()`.
- **Letting price stand in for value** (D-10): the form must not default `valueEstimate` from `atPurchase.priceCents`.
- **Writing sample rows to Dexie** (D-08) or letting sample rows reach the backup.
- **Joining on `sourceDealId`** (D-17): only an existence hint for the tag and the duplicate warning.
- **Calling `validateDealInputs` on owned inputs**: it demands a vacancy line.
- **Parsing `YYYY-MM-DD` with `new Date(str)`.**

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| NOI / opex / cap rate | New formulas | `analyze()` via the all-cash shell | D-20, one definition |
| Cents parsing and formatting | `parseFloat` | `parseMoneyInput`, `parsePercentInput`, `usd`, `pct`, `ratio` | Integer-exact, tested |
| Percent of money | `Math.round(c * bps / 10000)` | `mulBps` (banned form is documented in `cents.ts:43`) | Half-away rounding |
| Occupancy percent | `Math.round` | `divRoundHalfAway(occ * 100, total)` | Same rounding family |
| Calendar math | date-fns / `new Date(str)` | `isIsoDate`, `addDays`, `Date.UTC` day numbers | DST and UTC-shift safe |
| Tombstone and Syncable stamps | Hand-built fields | `newSyncable`, `tombstone`, `touch` from `@tran/core` | Backup merge relies on them |
| Backup validation | Custom checks | registry `schema` field | Import preview rejects a bad row (`backup.ts` preview loop) |
| Confirm dialog | `window.confirm` | `ConfirmDialog` | Banned in repo (ConfirmDialog.svelte header) |

## Runtime State Inventory

Not a rename or migration phase, but a schema bump:

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | Existing browsers hold Dexie `tran` at version 7; no row changes | None: `version(8)` adds an empty table, no `.upgrade()` (tested by the new v7-to-v8 upgrade test) |
| Live service config | None | None |
| OS-registered state | None | None |
| Secrets/env vars | None; portfolio rows hold no keys | None |
| Build artifacts | `apps/web/build*/` folders are stale after adding a route | Rebuild (planner's verification gate) |

## Common Pitfalls

### Pitfall A: Replace-mode import clears the portfolio
**What goes wrong:** Importing a pre-phase backup in "replace" mode deletes local portfolio rows (the file has none).
**Why:** `applyImport` clears every registered table, then writes the file's rows.
**How to avoid:** Accept it as existing behavior; the preview already warns; cover with a test that names the behavior. Merge mode is a no-op for the table.

### Pitfall B: No `firstRecordAt`, no reminder
See Q7. Test it.

### Pitfall C: Pinned tests beyond the four named in D-19
`studio-storage.test.ts:117`, `routes.spec.ts` nav list and contract, `assert-csp.test.ts`, `overview-counts.test.ts`, `privacy-shared-origin.spec.ts`, `seed-all.ts`, `backup-roundtrip.spec.ts` LABELS. List them all in the plan's `files_modified`.

### Pitfall D: Percent expense lines shrink with vacancy
Management, maintenance and capital reserves are percentages of occupied rent. A fully vacant property shows $0 percent-line expenses but full dollar-line expenses, so cash flow goes negative by the dollar lines plus payment: correct, but say so in the helper text so it does not read as an error.

### Pitfall E: Mixing sample and real rows
Samples counted in real totals. See Q5 rule.

### Pitfall F: Equity with a blank balance
A property with a value estimate and no loan balance entered counts equity = value (balance treated as $0). If it also has a typed payment, equity is probably overstated. Show a per-card note "No loan balance entered" when `paymentCents > 0` and `loanBalance === null`. Decision flagged in Open Questions.

### Pitfall G: Export key scan on free text
`buildBackupText` throws `BackupError('key-material')` if any row text looks like an API key (`backup.ts:~90`). `notes` and `name` are free text, so a pasted key blocks the whole export with the existing generic error. This already applies to deals and contacts; add the portfolio rows to nothing special, but do not add a scan-exempt path.

### Pitfall H: Page flashes the empty state
`runtime.mode` is `null` first and `portfolioLive().current` is `undefined` before the first query. Render "Loading your investor data…" (`OVERVIEW_LOADING`) until both settle (`DealsList.svelte` does the same for `deals`).

### Pitfall I: Entered date drift
Re-stamping `enteredOn` on every save would make every field read "entered today". Stamp only when `cents` changes; unit-test unchanged-value edit, changed-value edit, cleared value (becomes `null`), and first entry.

## Code Examples

### Repo transaction with `firstRecordAt` (pattern from `dealsRepo.ts:70-84`)
```ts
createProperty(data) {
  return db.transaction('rw', [table(), db.meta], async () => {
    const at = now();
    const rec: PortfolioRecord = {
      ...newSyncable({ id: uuid(), now: at, schemaVersion: PORTFOLIO_RECORD_SCHEMA_VERSION }),
      ...pickData(data),
      analyzerVersion: ANALYZER_VERSION
    };
    portfolioRecordSchema.parse(rec);
    await table().put(rec);
    if (!(await db.meta.get(META.firstRecordAt))) {
      await db.meta.put({ key: META.firstRecordAt, value: at.toISOString() });
    }
    return rec;
  });
}
```

### Per-property figures (sketch)
```ts
export function ownedFigures(p: OwnedMath): OwnedFigures {
  const a = analyze(ownedInputs(p));
  const pay = p.paymentCents ?? 0;
  const cashFlowMonthly = a.noiMonthly - pay;
  return {
    rentMonthly: a.gsiMonthly, expensesMonthly: a.opexMonthly,
    noiMonthly: a.noiMonthly, noiAnnual: a.noiAnnual,
    cashFlowMonthly, cashFlowAnnual: cashFlowMonthly * 12,
    capRatePct: a.capRatePct,                       // on the value estimate; null when none entered
    dscr: pay > 0 ? a.noiAnnual / (pay * 12) : null,
    loanBalanceCents: p.loanBalance?.cents ?? null,
    equityCents: p.valueEstimate ? p.valueEstimate.cents - (p.loanBalance?.cents ?? 0) : null,
    missing: a.missing
  };
}
```

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| ARCHITECTURE.md § 3 sketch (no loan balance or equity) | INV-12 and D-01, D-09 win (stated in CONTEXT) | Do not follow the sketch's record shape |
| `registerBackupTable()` at module load | `DEFAULT_TABLES` (D-19; so a Settings backup made before any investor module loads still includes the table, per `backup-registry.ts:39-40`) | Registry entry lives in the built-in list |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Worked example arithmetic in Q1e is hand-computed | Q1 | Low; the test must use live `analyze()` |
| A2 | `data/testing/harness.makeDb` constructs `TranDb` so v8 flows through `schema-registry.test.ts` | Q3 | Low; if it builds its own db the test just needs the harness updated |
| A3 | `privacy-shared-origin.spec.ts` is the only test pinning the privacy deletion sentence; other settings strings (BackupExport, StorageSection, ForgetAll, ImportPreview) not checked for pins | Q7 | Medium; grep each sentence before editing |
| A4 | Playwright date control (`page.clock`) is usable for lease-date E2E | Q8 | Low; unit tests inject `today` anyway |
| A5 | Samples only shown with zero real rows (rule) | Q5 | Medium; owner/discuss confirmation requested |
| A6 | Blank loan balance counts as $0 in equity | Q1d, Pitfall F | Medium; affects a displayed total |
| A7 | No editable purchase price/date field | Q2 | Low-medium; adds a field later without a schema change problem (record can gain optional fields) |
| A8 | Nav position after Deals; fourth overview card layout | Q6 | Low; copy/layout discretion |

## Open Questions

1. **Sample vs real rows (D-08).**
   - Known: sample mode is the default for keyless visitors; D-08 only describes samples with "nothing added".
   - Unclear: whether samples should also show beside real rows.
   - Recommendation: show samples only when sample mode is on and there are zero live real rows.
2. **Blank loan balance in equity (D-10/D-11).**
   - Recommendation: treat as $0 and show a per-card "No loan balance entered" note when a payment exists. Alternative: exclude such properties from equity coverage. Owner choice.
3. **D-13 "price" prefill target.**
   - Recommendation: read-only line in the form, stored only in `atPurchase`; no editable purchase price field.
4. **Other income on a marked deal** has no field under D-01; recommendation is a one-line "not carried over" notice.
5. **Replace-mode import clearing the portfolio** is consistent with other tables; confirm no extra warning is wanted.

## Environment Availability

Step 2.6: SKIPPED (no external tools or services; code, config and tests only). Run commands exist in the repo: `pnpm test:unit` (`vitest run`), `pnpm banned`, `pnpm ui:guard`, `pnpm guard`, `pnpm csp:assert`; builds and Playwright were not run in this research.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (projects: core, web, scripts, serial siblings, web-browser) + Playwright 1.65.1 + fake-indexeddb 6.2.8 |
| Config file | root `vitest.config.ts`, `packages/core/vitest.config.ts`, `apps/web/vite.config.ts`, `apps/web/playwright.config.ts`, lane manifest `tooling/vitest/lanes.ts` |
| Quick run command | `pnpm exec vitest run packages/core/src/finance/portfolio.test.ts` (and per-file for the web tests) [command shape ASSUMED from `test:unit: vitest run`] |
| Full suite command | `pnpm test:unit` then `pnpm --filter web exec playwright test tests/e2e/investor tests/e2e/backup-roundtrip.spec.ts` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INV-10 | `ownedInputs` builds all-cash shell with occupied rent, no vacancy line; figures equal a direct `analyze()` call (worked example) | core unit + property test (vacant rent never counted; adding a vacant unit never changes figures) | `vitest run packages/core/src/finance/portfolio.test.ts` | No, Wave 0 |
| INV-10 | schema accepts valid, rejects vacancy-kind line, negative cents, > MAX_CENTS, 0 or 51 units, bad date, extra deal-link misuse | web unit | `vitest run .../portfolio/schema.test.ts` | No, Wave 0 |
| INV-10 | repo create/update/remove/restore, Syncable stamps, tombstone, `atPurchase` and `sourceDealId` preserved on edit, `firstRecordAt` set once | web unit (fake-indexeddb, injected clock) | `vitest run .../portfolioRepo.test.ts` | No, Wave 0 |
| INV-10 | prefill from a deal (rent, expenses minus vacancy, payment > 0 only, price not into value, other income notice) | web unit | `vitest run .../portfolio-form.test.ts` | No, Wave 0 |
| INV-10 | Mark as owned flow, add, edit, remove, Undo in the UI; deal not changed | e2e (Playwright) + browser test for the dialog at 375 px | `playwright test tests/e2e/investor/portfolio.spec.ts` | No, Wave 0 |
| INV-10 / D-14 | Owned tag from live rows; removal clears it; Undo restores it; deal deleted leaves property | web unit (`owned.ts`) + SSR render test of `DealCard` | `vitest run .../owned.test.ts` | No, Wave 0 |
| INV-11 | rollup rent, expenses, cash flow, occupancy "7 of 8 (88%)", label says own entries | core unit; copy test | `portfolio.test.ts`, `copy.test.ts` | No, Wave 0 |
| INV-12 | debt sum; equity coverage "3 of 4"; blank balance rule; entered date stamped only on change; cap rate on value; "Needs a value estimate" when none | core unit + web unit | `portfolio.test.ts` | No, Wave 0 |
| INV-13 | `leaseEnds`: window inclusive 90, ended first, vacant excluded, sorting, `today` injected, month and year boundaries, leap day | core unit (table-driven, plus property test of ordering) | `portfolio.test.ts` | No, Wave 0 |
| INV-14 | v8 block; v7 db upgrades in place keeping rows; table registered XOR excluded; registry test updated; pre-phase backup imports as no-op in merge; portfolio row round-trips; invalid row rejected | web unit + e2e round trip | `vitest run apps/web/src/lib/storage/db.test.ts backup-registry.test.ts backup.test.ts data/schema-registry.test.ts`; `playwright test tests/e2e/backup-roundtrip.spec.ts` | Exists (edit) + new cases |
| D-08/D-22 | sample fixture synthetic: sample ZIP3 only, no emails or phones, never written (repo `count()` stays 0 after render) | web unit + `pnpm guard` | `vitest run .../sample-portfolio.test.ts`, `pnpm guard` | No, Wave 0 |
| D-18 | opening the page spends 0 RentCast calls in sample and live mode | e2e with the request counter (`rentcastCalls(net)`) | `playwright test tests/e2e/investor/portfolio.spec.ts` | No, Wave 0 |
| D-21 | copy has no banned/advice phrases, no "market value", no "appraisal" | copy unit test (`checkAdviceLanguage`) + `pnpm banned` | `copy.test.ts`, `pnpm banned` | No, Wave 0 |
| Registries | nav, routes list, drift, CSP expected pages, overview counts | existing specs edited | routes.spec, routes-drift, assert-csp.test, overview-counts.test | Exist (edit) |
| a11y | axe at 1280 and 375, dialog focus, no horizontal scroll, text-not-color for Owned/Ended | e2e (`sweep.spec.ts` entry) | `playwright test tests/e2e/investor/sweep.spec.ts` | Exists (edit) |

### Mutation proof required (run, record in the SUMMARY, then revert)
1. **Vacancy handling:** change `ownedInputs` to include vacant rent, or to add a 5% vacancy line; the rollup and worked-example tests must fail.
2. **Payment:** drop the subtraction in `cashFlowMonthly`; DSCR guard `pay > 0` removed so a zero payment divides by zero; both caught.
3. **Equity coverage:** include unvalued properties as value 0; coverage-count test fails.
4. **Registry:** remove `PORTFOLIO_BACKUP_TABLES` from `DEFAULT_TABLES`; `backup-registry.test.ts` ("every TranDb table registered XOR excluded"), `schema-registry.test.ts` and the e2e round trip must all go red.
5. **Pre-phase import:** make the registry mark `portfolio` required (or change `?? []`); the no-portfolio-file test must fail.
6. **`firstRecordAt`:** delete the meta write; the repo and reminder tests must fail.
7. **Entered date:** always re-stamp on save; the unchanged-edit test must fail.
8. **Lease window:** change `<= 90` to `< 90`, drop the ended branch, or sort descending; table tests fail.
9. **0 calls:** deliberately call the gateway once from the page; the e2e counter must fail.
10. **Owned tag:** include tombstoned rows in `ownedDealIds`; the remove-clears-tag test fails.

### Sampling Rate
- **Per task commit:** the touched file's test (`vitest run <file>`), plus `pnpm banned` after any copy edit.
- **Per wave merge:** `pnpm test:unit`, `pnpm check`, `pnpm lint`, `pnpm ui:guard`, `pnpm guard`.
- **Phase gate:** `pnpm build:root`, `csp:assert`, `seo:assert`, `budget:assert`, then the investor and backup Playwright specs one project at a time with `--workers=2` (memory: e2e needs one project at a time), full suite green before `/gsd:verify-work`; owner UAT for visual and phone checks.

### Wave 0 Gaps
- [ ] `packages/core/src/finance/portfolio.test.ts` (+ export in `finance/index.ts`)
- [ ] `features/investor/portfolio/{schema,portfolioRepo,portfolio-form,owned,copy,sample-portfolio}.test.ts`
- [ ] `PropertyDialog` browser test at 375 px and 1280 px (focus, Escape, scroll)
- [ ] `tests/e2e/investor/portfolio.spec.ts`
- [ ] Edits to the pinned tests listed in Q3 and Q6
- Framework install: none.

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts (browser-only) |
| V3 Session Management | no | n/a |
| V4 Access Control | no | Single local owner (`ownerId: 'local'`) |
| V5 Input Validation | yes | zod/mini schema on every repo write and every backup import row; bounded cents, unit count, string lengths, strict ISO dates |
| V6 Cryptography | no | None; keys are never stored in or exported with portfolio data |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Hand-edited backup with impossible values (negative cents, huge numbers, a vacancy line) | Tampering | Registry `schema` makes `previewImport` throw `invalid` |
| Free-text notes rendered as HTML | XSS | Svelte text interpolation only; no `{@html}` anywhere in the feature (add a grep assertion in the copy test) |
| Overflow of integer cents | Tampering | `MAX_CENTS` bounds, 50-unit cap, rent cap |
| Private financial data leaking via analytics or logs | Information disclosure | Analytics sends only path (no query), portal and size group (`payload.ts`); `?from=` is a deal id, stripped by the path-only payload; no console logging of rows; privacy page updated |
| Key material pasted into notes | Information disclosure | Export key scan already refuses such a file (Pitfall G) |
| Shared storage origin (sibling sites on `wolfwdavid.github.io`) | Information disclosure | Accepted project risk (CLAUDE.md); portfolio adds sensitive figures, so the privacy sentence in Q7 names them |

## Sources

### Primary (HIGH confidence) - read in this session
- `packages/core/src/finance/analyze.ts`, `types.ts`, `expenses.ts`, `cents.ts`, `defaults.ts`, `definitions.ts`, `index.ts`, `parse.ts`
- `packages/core/src/backup/envelope.ts`, `diff.ts` (grep of `incoming[name] ?? []`), `crm/dates.ts`, `reminder.ts`, `syncable.ts`, `format/more.ts`
- `apps/web/src/lib/storage/db.ts`, `backup-registry.ts`, `backup.ts`, `meta.ts`, `live.svelte.ts`, `studio/tables.ts`
- `apps/web/src/lib/features/investor/deals/{schema,tables,dealsRepo,DealCard,DealsList,deals-view}`, `analyzer/{MoneyInput,NumericField,ExpenseLines,SensitivityUndo,form-model,deal-data,sample-deal}`, `overview/*`, `nav.ts`
- `apps/web/src/lib/features/agent/{ui/UndoStatus,crm/QuickAddDialog,dates,fixtures/sample-contacts,samples/samples}`
- Tests: `storage/{db,backup-registry,backup}.test.ts`, `data/schema-registry.test.ts`, `studio-storage.test.ts`, `renter-storage.test.ts`, `dealsRepo.test.ts`, `tests/e2e/{backup-roundtrip.spec,routes,routes-drift.spec,support/seed-all,investor/routes.spec,privacy-shared-origin.spec}`
- Gates: `scripts/{guard-real-data.mjs,lib/real-data-rules.mjs,lib/banned-terms-rules.mjs,assert-csp.mjs,assert-budget.mjs,test-lanes.test.ts}`, `tooling/vitest/lanes.ts`, `apps/web/kit.options.js`, `lib/seo/sitemap.ts`, `routes/(app)/+layout.svelte`
- Runtime check: `zod/mini` `z.iso.date()` behavior verified with a one-line node run

### Secondary / Tertiary
- None. No web research was needed; no external library behavior is new.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (no new packages; all read from repo)
- Architecture and math: HIGH (analyzer read in full; the all-cash shell behavior follows from the code, not from assumption)
- Storage and pinned-test list: HIGH for what was read; MEDIUM for `data/testing/harness` and the settings copy strings (A2, A3)
- Pitfalls: HIGH

**Research date:** 2026-12-16
**Valid until:** 2026-12-30 (repo-internal; changes if Phase 24 or 26 edit the shared registries first)
