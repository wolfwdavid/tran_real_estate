---
phase: 26-hud-fair-market-rent
reviewed: 2026-12-18T00:00:00Z
depth: standard
files_reviewed: 28
files_reviewed_list:
  - packages/core/src/markets/fmr.ts
  - scripts/lib/xlsx-mini.mjs
  - scripts/lib/hud-fmr-rules.mjs
  - scripts/gen-hud-fmr.mjs
  - apps/web/src/lib/data/hud/load.ts
  - apps/web/src/lib/data/hud/sample.ts
  - apps/web/src/lib/data/index.ts
  - apps/web/src/lib/features/shared/fmr/copy.ts
  - apps/web/src/lib/features/shared/fmr/FmrView.svelte
  - apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte
  - apps/web/src/lib/features/renter/fair-rent/FairRentCheck.svelte
  - apps/web/src/lib/features/investor/analyzer/AnalyzerForm.svelte
  - apps/web/src/lib/precache-filter.ts
  - apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte
  - scripts/lib/banned-terms-rules.mjs
  - scripts/gen-fixtures.mjs
  - eslint.config.js
  - package.json
  - tooling/vitest/lanes.ts
  - apps/web/tests/e2e/hud-fmr.spec.ts
  - apps/web/tests/e2e/renter-fair-rent.spec.ts
  - apps/web/tests/e2e/pwa.spec.ts
  - scripts/test-lanes.test.ts
  - scripts/service-worker-guard.test.ts
  - scripts/trust-claims.test.ts
  - scripts/eslint-rules.test.ts
  - scripts/workflow-gate.test.ts
  - docs/HUD-FMR-REFRESH.md
findings:
  critical: 0
  warning: 6
  info: 7
  total: 13
status: issues_found
---

# Phase 26: Code Review Report

**Reviewed:** 2026-12-18
**Depth:** standard (read-only; one ad-hoc node call of `checkFmrFile` to confirm WR-01)
**Files Reviewed:** 28 (generated `fmr.json` read for shape and counts only; tests skimmed for weak assertions)
**Status:** issues_found (0 blockers)

## Summary

The core lookup, the bedroom mapping (0..4 direct, 5+ is "over", non-integer/negative is none), ZIP
parsing, the loader memo and failure path, and the component state derivation are correct. A late
response cannot show a stale ZIP, because the view derives from the current plan plus held data. The
only network path for the feature is one same-origin `asset()` GET, so there is no cross-origin call
and no CSP change. Copy is verdict-free. The generator fails closed on header, coverage, FY-name and
10-digit-fips problems, and the staleness date maths is right (grace ends 2027-11-30 for the FY2027
file; verified against `Date.UTC(cur-1, 9, 1) + 60d`).

The weak spots are the `--check` gate (it passes a file the web loader rejects, and an empty file), the
xlsx reader's missing row/cell caps plus untested size guards, and a few accessibility, data-quality
and copy points. None is a shipping blocker for the committed FY2027 file.

## Warnings

### WR-01: `--check` accepts a file the web loader rejects, and accepts an empty file

**File:** `scripts/lib/hud-fmr-rules.mjs:261-347`
**Issue:** `checkFmrFile` never validates `schema`, `version`, `effective`, `notice`, or any minimum
size. `apps/web/src/lib/data/hud/load.ts:13-14` requires `schema === 'tran-hud-fmr'` and `version === 1`.
Confirmed by running it: a file with `schema:'x'`, `version:9`, `effective:'1999-01-01'`, `areas:[]`,
`zips:{}`, `spanZips:[]` returns `problems: []`. Failure scenario: a hand edit, a bad merge, or a future
generator change that bumps `version` passes `pnpm fixtures:check` and CI. Production then rejects the
file in `parseHudFmr`, and every ZIP silently reads "No HUD Fair Market Rent on file". The only
catch is the e2e test against the real file, which an empty or edited file might not trip.
**Fix:** in `checkFmrFile` add `d.schema !== 'tran-hud-fmr'`, `d.version !== 1`, and
`d.effective !== \`${fy-1}-10-01\``, require a non-empty `notice` containing "not affiliated", and add
a floor that mirrors generation (for example `Object.keys(zips).length >= 10000` and
`areas.length >= 1000`). Add tests for each.

### WR-02: xlsx reader has no row or cell cap; a malformed workbook can exhaust memory

**File:** `scripts/lib/xlsx-mini.mjs:107-138`
**Issue:** The 64 MB entry cap bounds the string, not the output. `cells` is padded with `''` up to
the cell's column (up to 16383). A sheet of about 3M tiny rows such as `<row><c r="XFD1"/></row>` fits in
64 MB and allocates about 3M arrays of 16k entries each. The generator then dies with an OOM instead of
a clear "input rejected". The reader is documented as defending against an untrusted file, and
`parseWorkbook` knows the real shape is 14 columns.
**Fix:** cap in `readXlsxRows` (for example `rows.length > 100_000` throws, `at > 255` throws instead of
16383), or stop at the header width. Add a test that feeds `r="XFD1"` and many rows.

### WR-03: the xlsx size and corruption guards are untested

**File:** `scripts/lib/xlsx-mini.test.ts` (cases at lines 11-124), guards at `scripts/lib/xlsx-mini.mjs:51-62`
**Issue:** There is no test for `usize > MAX_ENTRY_BYTES` ("too large"), an inflate output over the
cap (`maxOutputLength` RangeError), "size mismatch", "bad local header", "truncated data", or a
duplicate central-directory name. These are the exact checks the header comment claims make the
reader safe, so a regression (for example deleting the `usize` check) would pass the whole suite.
Also note that duplicate names are silently resolved last-wins (`Map.set`), so an archive can carry two
`sheet1.xml` entries with the later one used. The local-header name is never compared with the
central-directory name.
**Fix:** add one test per guard using `make-xlsx.mjs` with patched headers (a lying `usize`, a
deflate bomb of about 70 MB of zeros, a corrupted local signature, a duplicate name); reject duplicate
names in `zipEntries`.

### WR-04: a failed load reads as "No HUD Fair Market Rent on file" and stays until inputs change

**File:** `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte:325-376`
**Issue:** On a network, 404 or parse failure the block shows the factual claim FMR_UNKNOWN
("No HUD Fair Market Rent on file for this ZIP."). The ZIP may well have one (an offline visitor, an
installed PWA without the file because `hud-fmr/` is deliberately not precached). The effect only
reruns when `plan` changes, so the same ZIP and bedrooms never retry, and `failed` is not cleared
while a retry is running (a retry that is slow shows "unknown", not "loading"). The e2e test asserts
"no error text" as intended behaviour (UI-SPEC), so this is a deliberate trade-off. It is a
correctness risk in the data claim, not a crash.
**Fix:** either make the failed state its own `kind` with neutral wording ("Fair Market Rent could not be
loaded." plus a retry), or at least clear `failed` when a retry starts (`failed = null` before the
call) so the loading line returns.

### WR-05: the live-region policy leaves the result invisible to screen readers

**File:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte:223-261` (policy in 26-UI-SPEC "aria-live policy")
**Issue:** The block appears, changes and disappears as a side effect of typing an address or
bedroom count, with no announcement of any kind. A screen-reader user typing in the analyzer gets no
indication that a benchmark appeared or changed, while the sighted user does. `aria-busy="true"` on a
non-live region does nothing on its own. This is by spec, but it fails the "result appears
as a consequence of an input" pattern (WCAG 4.1.3 Status Messages applies when content changes
without focus).
**Fix:** put a visually hidden `role="status"` (polite) inside the group that only carries the
figure/spans/unknown line text once the state is resolved (not during loading), or document the
exception in the a11y statement. If the spec decision stays, add it to the accepted-risks list.

### WR-06: data-coverage page and block copy misstate what happens to non-matching ZIPs

**File:** `apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte:51-57`
**Issue:** The page says the unmatched ZIPs "say that no figure is on file instead of showing a
guess". About 26 percent (8,796 of about 33,800) are spanning ZIPs, and those show a different
line ("No single HUD Fair Market Rent ... spans two or more HUD areas"), not "no figure on file". Also
the statement "About three in four ZIP areas match" is a hard-coded number that is not regenerated
with the yearly refresh (the refresh doc ties 73.9% to FY2027 only), so it will silently go stale.
**Fix:** reword ("the rest either span more than one HUD area or are not on file; neither shows a
guess") and either drop the number or have the refresh checklist step list this sentence.

## Info

### IN-01: `FairRentCheck`/`AnalyzerForm` heading prop named `'label'` renders a `<p>`

**File:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte:173, 233-237`
**Issue:** `heading?: 'h3' | 'label'` renders `<p id="fmr-heading">`, so the group is labelled by a
paragraph and nothing is a heading in the analyzer. The name `'label'` suggests a `<label>`. The id is
a fixed `fmr-heading`, so two blocks on one page would duplicate it (not the case today).
**Fix:** rename to `'h3' | 'text'` and derive the id with `$props.id()`.

### IN-02: `zipFromAddress` rejects a trailing country and can take a non-ZIP number

**File:** `packages/core/src/markets/fmr.ts:72-76`
**Issue:** `"12 Main St, Tulsa, OK 74101, USA"` returns null (no block). `"Hwy 99, PO Box 12345"` returns
`12345` (a wrong ZIP, shown as an HUD area). Both are edge cases; the first is common in pasted
formatted addresses.
**Fix:** strip an optional `, USA|US|United States` before matching; require a two-letter state before
the ZIP if you want to rule out the second.

### IN-03: `--now` without a time zone is parsed in local time

**File:** `scripts/gen-hud-fmr.mjs:200-206`
**Issue:** `new Date('2027-11-30T00:00')` is local, so the 60-day boundary moves by the runner's
offset. Date-only values are UTC and the tests use those, so only a full-timestamp use hits this.
**Fix:** reject values that are not `YYYY-MM-DD` or that lack a `Z`/offset.

### IN-04: `parseWorkbook` row numbers are off when the sheet has blank rows

**File:** `scripts/lib/hud-fmr-rules.mjs:70-72`
**Issue:** `i + 2` counts the rows array, which skips nothing but `readXlsxRows` does not keep
`<row r="N">` numbers, so a message such as "workbook row 41" can point at the wrong spreadsheet row if
HUD ever adds blank rows.
**Fix:** keep the row `r` attribute in `readXlsxRows` or word the message "data row".

### IN-05: the "HUD benchmark" tag and Landmark icon are more prominent than the non-endorsement line

**File:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte:238-242, 282`
**Issue:** The block shows a pill with a government-building icon beside the heading. The
"not affiliated with, endorsed by or certified by" sentence is only inside the collapsed `<details>`
(plus the data-coverage page). A reader who never opens the note sees a government-flavoured badge
with no disclaimer. The copy itself is verdict-free; the risk is the implied-endorsement look.
**Fix:** drop the Landmark icon, or move the one-line non-endorsement sentence next to the caveat.

### IN-06: `FMR_NOTE_1` states "about the 40th percentile" for every area

**File:** `apps/web/src/lib/features/shared/fmr/copy.ts:92-93`
**Issue:** HUD has used a different percentile for some areas in past years (50th percentile
areas). The sentence is stated for all areas without qualification.
**Fix:** "HUD generally sets this figure at about the 40th percentile ..." or verify against the FY2027
notice and keep a citation in the refresh doc.

### IN-07: duplicated class string and an exact-copy of `ProvenanceChip` base

**File:** `apps/web/src/lib/features/shared/fmr/FmrView.svelte:176-178`
**Issue:** `TAG` is a hand copy of ProvenanceChip's private `BASE`; a restyle of the chip will drift.
**Fix:** export the base class from ProvenanceChip or a small `ChipShell` component.

---

_Reviewed: 2026-12-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Disposition (Phase 27)

| Finding | Disposition                                                                                                                                                                | Reference     |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| IN-01   | Fixed: heading variant renamed to `text`. The id derivation is left as is because there is one FMR block per page.                                                         | afbfd1f3      |
| IN-02   | Fixed: `zipFromAddress` ignores a trailing country.                                                                                                                        | 0161a5ac      |
| IN-03   | Closed: folded into Phase 29 (FMR Data v2), which rewrites the generator.                                                                                                  | Phase 29      |
| IN-04   | Closed: folded into Phase 29 (FMR Data v2), which rewrites the generator.                                                                                                  | Phase 29      |
| IN-05   | Fixed: the non-endorsement sentence is its own paragraph beside the caveat, visible without opening the note.                                                              | 72b64da3    |
| IN-06   | Fixed: the note reads "HUD generally sets this figure at about the 40th percentile".                                                                                       | 72b64da3    |
| IN-07   | Fixed: the tag shares the provenance chip base classes.                                                                                                                    | afbfd1f3      |

