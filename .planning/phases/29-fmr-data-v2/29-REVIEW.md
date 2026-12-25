---
phase: 29-fmr-data-v2
reviewed: 2026-12-25T04:05:58Z
depth: standard
files_reviewed: 22
files_reviewed_list:
  - scripts/lib/xlsx-mini.mjs
  - scripts/lib/xlsx-mini.test.ts
  - scripts/lib/hud-fmr-rules.mjs
  - scripts/lib/hud-fmr-rules.test.ts
  - scripts/gen-hud-fmr.mjs
  - scripts/gen-hud-fmr.test.ts
  - scripts/hud-fmr-docs.test.ts
  - scripts/service-worker-guard.test.ts
  - packages/core/src/markets/fmr.ts
  - packages/core/src/markets/fmr.test.ts
  - apps/web/src/lib/data/hud/load.ts
  - apps/web/src/lib/data/hud/load.test.ts
  - apps/web/src/lib/data/hud/loadSafmr.ts
  - apps/web/src/lib/data/hud/loadSafmr.test.ts
  - apps/web/src/lib/data/hud/loadHistory.ts
  - apps/web/src/lib/data/hud/loadHistory.test.ts
  - apps/web/src/lib/data/hud/realFiles.test.ts
  - apps/web/src/lib/data/index.ts
  - apps/web/src/lib/precache-filter.ts
  - apps/web/src/lib/precache-filter.test.ts
  - apps/web/tests/e2e/hud-fmr.spec.ts
  - docs/HUD-FMR-REFRESH.md
findings:
  critical: 1
  warning: 8
  info: 5
  total: 14
status: issues_found
---

# Phase 29: Code Review Report

**Reviewed:** 2026-12-25T04:05:58Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

Reviewed the generator, its rules module, the xlsx reader, the core lookups, the three web loaders,
the precache filter, their tests, the e2e spec and the refresh document against diff base
`a0c25b01`. The three generated JSON files were not read whole; they were measured with a
read-only script.

What holds up:

- The index layouts agree end to end. History is area-major `(area * years + year) * 5` in
  `buildHistory`, `rollHistory`, `checkDataDir`, `historyRows` and the tests. Small Area is
  `row * 5 + column` with per-ZIP cumulative decoding in both `decodeSafmr` and `parseHudSafmr`.
  ZIP deltas decode the same way in the rules module and `decodeDeltas`. No off-by-one was found.
- `node scripts/gen-hud-fmr.mjs --check` is green on the committed files (FY2027, 2,423 areas,
  24,963 ZIPs, 38,601 Small Area ZIPs, 362,510 bytes gzip total).
- The loaders use one fixed URL each, take no ZIP argument, and the precache filter excludes the
  whole `hud-fmr/` directory.
- The zip reader bounds sizes from the central directory and caps inflate output.

What does not hold up: one silent wrong-year path in the generator (proven by running it), a roll
path that trusts unvalidated files on disk (proven), a core lookup that cannot tell "Small Area
file failed to load" from "this ZIP has no Small Area figure", and a "one command, no code change"
refresh claim that the code and tests contradict in four places.

Both generator proofs were run against invented workbooks in a temp directory. Nothing in the
repository was written.

## Critical Issues

### CR-01: A four-digit year in a workbook file name is read as fiscal year 2020, and the history is written under that year

**File:** `scripts/gen-hud-fmr.mjs:97-100` (also `:169-177`, `:258`), `scripts/lib/hud-fmr-rules.mjs:346-353`

**Issue:** `nameFy` uses `/FY(\d{2})/i`. For `FY2026_FMRs.xlsx` it captures `20` and returns 2020.
The history guard only requires `y < fiscalYear`, so the file is accepted and its figures are
stored under 2020.

Proven run: county `FY27_FMRs.xlsx`, Small Area `FY27_safmrs.xlsx`, `--fy 2027`,
`--history-xlsx FY2026_FMRs.xlsx`. Result: exit 0, output line `history years 2020, 2027`,
`history.json` has `"years": [2020,2027]` with the FY2026 rents in the 2020 slot, and
`--check --data-dir` on the result exits 0. `historyRows` would then show real FY2026 rents
labelled FY2020. This is a wrong figure for a year, not a missing one, and no gate catches it.

The same regex makes HUD's own Small Area name unusable: `--safmr-xlsx fy2027_safmrs.xlsx --fy 2027`
exits 1 with "does not match the fiscal year in the Small Area workbook name". That name is the
one the generator's own header comment gives as the example (`gen-hud-fmr.mjs:4`). `workbookFy`
in the rules module has the same pattern, so a file whose `source.workbook` is `fy2027_safmrs.xlsx`
would also fail `--check` as "FY2020 but fiscalYear is 2027".

Likelihood is limited because the document tells the owner to use `FYyy` names and the bootstrap
has already been run once. It is still Critical because the failure is silent, passes every gate
and puts a wrong year on real figures.

**Fix:** Accept two or four digits, refuse anything else, and share one function between the CLI
and the rules module:

```js
// FY27, fy2027: the year must end at a non-digit so FY2026 is never read as FY20.
export const nameFiscalYear = (name) => {
	const m = /FY(\d{4}|\d{2})(?!\d)/i.exec(name);
	if (!m) return null;
	return m[1].length === 4 ? Number(m[1]) : 2000 + Number(m[1]);
};
```

Also bound history years in `generate` (`y >= fiscalYear - 4`), so a mislabelled file is refused
rather than stored. Add a test with `FY2026_FMRs.xlsx` and `fy2027_safmrs.xlsx`.

## Warnings

### WR-01: The yearly roll carries figures from an on-disk history it never validates

**File:** `scripts/gen-hud-fmr.mjs:276-285`, `scripts/lib/hud-fmr-rules.mjs:759-796`

**Issue:** In roll mode the generator does `JSON.parse` on the existing `fmr.json` and
`history.json` and hands them to `rollHistory`. `rollHistory` checks only that the two fiscal
years match and the code lists match. It does not check that `rents.length` equals
`codes * years * 5`, so `from = (k * oldYears.length + y) * 5` can read another year's or another
area's tuple.

Proven run: a valid FY2027 set with years `[2026, 2027]`, then `history.json` edited so
`"years": [2027]` with the rents list left at two years. Rolling to FY2028 exits 0 and writes
`years [2027, 2028]` with area G1's FY2027 tuple equal to `[126,226,326,426,526]` (its FY2026
figures; the true FY2027 value is `[900,1000,1200,1500,1800]`). The finished set passes the
generator's own `checkDataDir`.

The starting file would fail `--check`, so this needs an owner who rolls over a file that is
already red. The generator's contract is "any failed rule writes nothing", and here it reads a
defective file and produces a clean-looking one.

**Fix:** Before rolling, run the existing gate on what is on disk and refuse on any problem:

```js
const old = DATA_NAMES.map((n) => ({ path: `hud-fmr/${n}`, buf: readFileSync(join(outDir, n)) }));
// Judged at the old set's own effective date: only integrity matters here, not the calendar.
const oldFy = JSON.parse(old[0].buf.toString('utf8')).fiscalYear;
const { problems } = checkDataDir(old, new Date(`${oldFy - 1}-10-01T00:00:00Z`));
if (problems.length) throw new Error(`files on disk are defective: ${problems.join('; ')}`);
```

`checkDataDir` already covers the rents length, the code order and the last-year-equals-fmr rule.

### WR-02: `lookupSmallArea` returns the metro figure when the Small Area file failed to load

**File:** `packages/core/src/markets/fmr.ts:166-192`, `apps/web/src/lib/data/hud/loadSafmr.ts:52-55`

**Issue:** `loadHudSafmr` resolves `null` on any failure. `lookupSmallArea(fmr, null, zip, column)`
then falls through to `{ kind: 'metro-fmr-only', rentDollars: <metro> }`. That is the same result
as "HUD has no Small Area figure for this ZIP". The loader comment says a failure reads as "not on
file" (D-17), but the function cannot know which case it is in.

Measured on the committed files:

- 23,514 matched ZIPs have a single-area Small Area row, and the 2-bedroom figure differs from the
  metro figure for 23,284 of them. Example: ZIP `00907`, metro 2BR 706, Small Area 2BR 1,020. With
  `safmr = null` the answer is `metro-fmr-only` 706.
- 1,435 matched ZIPs are in `safmr.multi`. Example: ZIP `00623`. With the file loaded the answer
  is `spans` (no figure); with `safmr = null` it is `metro-fmr-only` 581.

So the same ZIP gives a figure or no figure depending on whether a network request succeeded. The
metro figure is a true HUD number, which is why this is a Warning, but Phase 30 will label it as
the answer for that ZIP.

**Fix:** `needsSafmr` already says when the Small Area file is required. Use it:

```ts
// A ZIP that needs the Small Area file and does not have it has no answer yet (D-17).
if (!safmr && needsSafmr(fmr, zip)) return { kind: 'not-on-file' };
```

placed before the `metro.kind === 'area'` fallback. The existing test
`lookupSmallArea(FMR2, null, '10001', 3)` still passes because `10001` is in a `noSmall` area. Add
a test for `lookupSmallArea(FMR2, null, '74201', 2)`.

### WR-03: `historyRows` has no fiscal-year guard, unlike `lookupSmallArea`

**File:** `packages/core/src/markets/fmr.ts:201-209`

**Issue:** `lookupSmallArea` refuses a Small Area file from a different fiscal year than
`fmr.json`. `historyRows(history, areaCode)` takes no `fmr` and matches on area code alone. D-12
and D-23 say a year counts only when code, name and county set equal today's, and that comparison
is made at generation time against the `fmr.json` of the same build.

Failing input: after a yearly deploy the browser holds `history.json` FY2027 from the HTTP cache
and fetches `fmr.json` FY2028, in which area `X` kept its code but was renamed or redrawn.
`historyRows(oldHistory, 'X')` returns four years of figures for the old area under the new
area's name.

**Fix:** Take the current year and return nothing on a mismatch:

```ts
export function historyRows(history: HistoryData | null, areaCode: string, fiscalYear: number): HistoryRow[] {
	if (!history || history.fiscalYear !== fiscalYear) return [];
```

### WR-04: The county workbook header pin names `pop2024`, so next year's refresh is refused

**File:** `scripts/lib/hud-fmr-rules.mjs:15-30` and `:65-69`, `docs/HUD-FMR-REFRESH.md:6-8` and `:163-165`

**Issue:** `parseWorkbook` requires the header to equal `WORKBOOK_HEADER` exactly, including
`pop2024`. The same module says the column changes every year (`:242-243`: "every year renames
popYYYY"), and its tests use `pop2023` for FY26 and `pop2020` for FY23. A FY2028 workbook with
`pop2025` exits 1 with "workbook header differs from the verified layout".

The document says "Nothing in it needs a token, a paid service or a code change" and "if HUD
changes the header, the generator refuses and its alias list is the one place to adjust". There
is no alias list anywhere in `scripts/`. The refusal fails closed, so no wrong data results, but
the DATA-14 one-command refresh will not run next year as written.

**Fix:** Pin the population column by pattern:

```js
const headerOk = (h, i) => (WORKBOOK_HEADER[i] === 'pop2024' ? /^pop\d{4}$/.test(h) : h === WORKBOOK_HEADER[i]);
if (header.length !== WORKBOOK_HEADER.length || !header.every(headerOk)) throw ...
```

and delete the "alias list" sentence from the document.

### WR-05: Tests pin FY2027 values of the committed files, so a correct refresh turns the suite red

**File:** `apps/web/src/lib/data/hud/realFiles.test.ts:33-34`, `:46`, `:56`; `apps/web/tests/e2e/hud-fmr.spec.ts:276-283`; `scripts/hud-fmr-docs.test.ts:45-46`, `:62`; `docs/HUD-FMR-REFRESH.md:59`

**Issue:** `realFiles.test.ts` (new in this phase) asserts `fiscalYear` 2027, exactly 2,423 areas,
exactly 38,601 ZIPs and years `[2023..2027]`. The e2e spec asserts `FY2027` and Tulsa 2BR = 1,229.
The docs test pins the FY2027 sizes and dates. Step 7 of the refresh document says "Commit the
three files. Nothing else changes."

Failing input: a correct FY2028 refresh. `pnpm test:unit` fails on `toBe(2027)`,
`toHaveLength(2423)` and `toHaveLength(38601)`, and the e2e fails on the Tulsa line. The owner
following the document gets a red suite with no instruction.

**Fix:** Make the real-file test relative: derive the year from `rawFmr.fiscalYear`, assert
`history.years.at(-1) === fmr.fiscalYear` and `years.length <= 5`, and use lower bounds
(`areas.length > 2000`). In the e2e, read the Tulsa figure and the year from the file as the first
half of that test already does. If the counts stay pinned on purpose, add a step to the document
listing the files to update.

### WR-06: A failed restore inside `writeSet` abandons the remaining restores and escapes uncaught

**File:** `scripts/gen-hud-fmr.mjs:130-139`

**Issue:** The rollback loop runs inside the `catch` with no guard of its own. If one
`renameSync(f.bak, f.path)` or `rmSync` throws, the loop stops, the files after it are not
restored, their `.tmp` files stay, "write failed, old files restored" is never printed, and the
exception leaves `main` as a stack trace.

Failing input on Windows: `fmr.json` and `safmr.json` are placed, the rename for `history.json`
fails, and during rollback `fmr.json` is held open by an editor or a scanner (EBUSY or EPERM).
The restore of `fmr.json` throws; `safmr.json` stays at the new year with `safmr.json.bak`
beside it, and `history.json` is the old year. The set now disagrees on the fiscal year, which is
the state D-04 forbids. The next `--check` does catch it (different years, unlisted `.bak`).

The success path has the same shape at `:139`: a failing `rmSync(f.bak)` throws after all three
files were written.

**Fix:** Restore every file independently and report what could not be restored:

```js
const stuck = [];
for (const f of state) {
	try {
		if (f.placed) rmSync(f.path, { force: true });
		if (f.baked) renameSync(f.bak, f.path);
		rmSync(f.tmp, { force: true });
	} catch (err) {
		stuck.push(`${f.name}: ${err.message}`);
	}
}
console.error(stuck.length
	? `write failed (${e.message}) and restore failed for ${stuck.join('; ')}; restore the .bak files by hand`
	: `write failed, old files restored: ${e.message}`);
```

### WR-07: Nothing checks that a ZIP in a `noSmall` area is absent from `safmr.json`

**File:** `scripts/lib/hud-fmr-rules.mjs:455` and `:903-973`, `packages/core/src/markets/fmr.ts:195-198`

**Issue:** `noSmall` is set per area: the area code has no row in the Small Area workbook.
`needsSafmr` uses it per ZIP: the ZIP's Census-matched area is in `noSmall`, so `safmr.json` is
never fetched. Those are two different joins. HUD's table can list a ZIP under an area other than
the one the Census join gives it. For such a ZIP `needsSafmr` returns false and the user gets
`metro-fmr-only`, while `lookupSmallArea` with the file loaded would return `safmr` or `spans`.

On the committed FY2027 files the condition holds: 0 of 24,963 matched ZIPs sit in one of the 4
`noSmall` areas and also have a Small Area row. Nothing enforces it for the next year.

**Fix:** Add the cross-file rule to `checkDataDir` next to the history cross-check:

```js
// A ZIP whose area is flagged noSmall must have no Small Area row, or needsSafmr hides its figure.
const small = new Set(fromDeltas(safmr.zips));
const flagged = new Set(fmr.noSmall);
fromDeltas(fmr.zips).forEach((z, i) => {
	if (flagged.has(fmr.zipArea[i]) && small.has(z))
		problems.push(`ZIP ${zipStr(z)} is in a noSmall area but has a Small Area row`);
});
```

If it ever fires, drop that area from `noSmall` in `buildFmrObject`.

### WR-08: The documented path for a mid-year HUD revision is refused by the generator

**File:** `docs/HUD-FMR-REFRESH.md:163-165`, `scripts/lib/hud-fmr-rules.mjs:772-774`

**Issue:** The document says of revised FMRs: "Re-run the same steps with the revised workbooks".
The same steps are the roll command with no `--history-xlsx`, and `rollHistory` throws "the new
fiscal year must be later than the one on file" when the year is unchanged (pinned by the test at
`gen-hud-fmr.test.ts:455-457`). Revisions are routine: three of the four history inputs recorded
in the document are `_revised` files.

Failing input: `--xlsx FY27_FMRs_revised.xlsx --safmr-xlsx FY27_safmrs.xlsx --fy 2027` with FY2027
files on disk exits 1. The only way through is a full bootstrap with all four prior-year
workbooks, which the document reserves for "the first build or to rebuild a history file that is
missing".

**Fix:** Either allow a same-year roll that replaces the last year instead of appending
(`newFmr.fiscalYear === oldFmr.fiscalYear`: keep `oldYears.slice(0, -1)` and apply the same
name and ZIP-set test), or change the document to say a revision needs the bootstrap command and
list the four workbooks.

## Info

### IN-01: The xlsx reader misreads two unusual cell forms as values

**File:** `scripts/lib/xlsx-mini.mjs:97`, `:129-138`

**Issue:** `attr` only matches double-quoted attributes. A cell written `<c r='A1' t='s'><v>5</v></c>`
has no detected type, so the shared-string index `5` is returned as the cell value. Separately,
`<c t="s"><v></v></c>` gives `Number('') === 0` and returns shared string 0. Excel and HUD's files
use double quotes, and a wrong value in a rent or ZIP column would have to pass the whole-number
and 90/110 percent rules, so this is not reachable with real files.

**Fix:** Accept either quote in `attr` (`${name}=(["'])(.*?)\\1`) and require `/^\d+$/` on a
shared-string index before `Number(v)`.

### IN-02: `checkHistoryFile` is looser than `parseHudHistory`, and a current-year gap passes

**File:** `scripts/lib/hud-fmr-rules.mjs:841-848`, `:967`

**Issue:** The comment at `:836` says a file the web loader rejects must fail the check. A history
with `"years": [0, 2027]` passes the check (whole numbers, ascending, ends at the fiscal year) and
is rejected by the loader (`z.int().check(z.positive())`), so the history is silently absent in
the app. Also, `checkDataDir` accepts an all-zero tuple for the current year
(`last.some((n) => n !== 0) && ...`, pinned by the test "but allows a gap"), although the
generator never produces a gap for the year `fmr.json` itself supplies.

**Fix:** Require `years.every((y) => y >= 2000)` and require the last-year tuple to equal the
`fmr.json` rents with no gap exception.

### IN-03: The "real Small Area size" reader test passes under the old caps too

**File:** `scripts/lib/xlsx-mini.test.ts:152-158`, `scripts/lib/xlsx-mini.mjs:12-14`

**Issue:** The test builds 51,872 rows and 933,696 cells. The caps before this phase were 100,000
rows and 1,000,000 cells, so the test would pass without the change and does not prove the raise
was needed. D-25 records the cap as 1,000,000; the code now has 2,500,000 with no stated reason.

**Fix:** Either restore the 1,000,000 cap (the real sheet fits) or state the reason for 2,500,000
in the comment and test a sheet between the two caps.

### IN-04: The e2e spec does not assert that no request URL carries a ZIP

**File:** `apps/web/tests/e2e/hud-fmr.spec.ts:39-40`, `:268`, `:285`

**Issue:** The spec counts requests whose URL contains `hud-fmr/fmr.json`. A request for
`fmr.json?zip=30301` would still count as one. The exact-URL guarantee rests on the three loader
unit tests (`toBe('/data/hud-fmr/safmr.json')` and its twins), which is adequate because the
loaders take no ZIP argument, but the e2e header comment claims more than the spec checks. The
Small Area and history files have no e2e coverage yet because nothing in the app calls them
until Phase 30.

**Fix:** In Phase 30, record request URLs and assert each equals the fixed path with an empty
query string.

### IN-05: The roll accepts a skipped fiscal year without saying so

**File:** `scripts/lib/hud-fmr-rules.mjs:772-785`

**Issue:** `rollHistory` requires only that the new year is later. Rolling FY2027 to FY2029
writes years `[2024, 2025, 2026, 2027, 2029]` with no message. The result is truthful (each year
carries its own label) but a skipped year is more likely a typo in `--fy` and a matching file
rename than a real gap.

**Fix:** Print a line when `newFmr.fiscalYear !== oldFmr.fiscalYear + 1`, or refuse it.

---

_Reviewed: 2026-12-25T04:05:58Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
