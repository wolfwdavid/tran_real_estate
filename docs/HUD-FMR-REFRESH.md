# HUD Fair Market Rent: yearly refresh (owner actions)

The Fair Market Rent data is three committed files under `apps/web/static/data/hud-fmr/`
(fiscal year 2027 today): `fmr.json` (metro figures and the ZIP-to-area match), `safmr.json`
(ZIP-level Small Area figures) and `history.json` (fiscal years 2023 to 2027). HUD publishes a new
fiscal year every August or September, effective 1 October. This checklist replaces all three files
with the new year in one command. Nothing in it needs a token, a paid service or a code change, and
nothing downloads on its own: every download below is a manual step.

## When to refresh

- HUD publishes the next fiscal year in August or September (FY2027 was published 1 September 2026) and it takes effect on 1 October.
- From 1 October the check warns ("refresh before ..., when this check starts failing") and still
  passes. The warning window is 60 days.
- A file one fiscal year behind passes until 60 days after 1 October. The FY2027 files pass through
  2027-11-29 and fail from 2027-11-30, which turns `pnpm fixtures:check`, `pnpm verify` and the CI
  quality job red until the files are replaced.
- A file two or more fiscal years behind fails with no grace period.
- The staleness rule applies to all three files, and all three files must carry the same fiscal
  year or the check fails.
- The date rule lives only in `node scripts/gen-hud-fmr.mjs --check`. No Vitest test reads the real
  clock, so `pnpm test:unit` never turns red because of a date.

## Steps

1. Download the County Level Data workbook for the new fiscal year from
   https://www.huduser.gov/portal/datasets/fmr.html in a normal browser (for FY2028 the file is
   named like `FY28_FMRs.xlsx`). huduser.gov blocks scripted requests, so `curl` and the generator
   cannot fetch it. Save it outside the repository, for example in `../hud-source/`.
2. Download the Small Area workbook for the same fiscal year from the same HUD page, also in a
   browser (the name pattern is `FYyy_safmrs.xlsx`, for example `FY28_safmrs.xlsx`). Save it in
   `../hud-source/`. Workbooks are never committed.
3. Download the two Census Bureau 2020 relationship files into the same folder:

   ```sh
   curl -fsSL -o ../hud-source/tab20_zcta520_county20_natl.txt https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt
   curl -fsSL -o ../hud-source/tab20_zcta520_cousub20_natl.txt https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt
   ```

   The Census files are from 2021 and have not changed since, so compare each size and sha256 with
   the table below. A different digest means Census republished the file: say so in the commit
   message and read the generator's counts with extra care.

4. Run the one refresh command (the fiscal year must match the `FYyy` in both workbook file names,
   or the generator refuses):

   ```sh
   node scripts/gen-hud-fmr.mjs --xlsx ../hud-source/FY28_FMRs.xlsx --safmr-xlsx ../hud-source/FY28_safmrs.xlsx --zcta-county ../hud-source/tab20_zcta520_county20_natl.txt --zcta-cousub ../hud-source/tab20_zcta520_cousub20_natl.txt --fy 2028
   ```

   It reads the new county workbook, the new Small Area workbook and the history already on file,
   then rewrites all three files together. If any input is missing or any rule fails it writes
   nothing, so the three files never disagree on the fiscal year. `--out-dir <dir>` changes where
   the files go (the default is `apps/web/static/data/hud-fmr`).

5. Read the printed counts (areas, ZIPs matched, spanning, unresolved, history gaps, and the
   per-state table). Around 74 percent of ZIP areas matching is normal for the FY2027 file.
6. Run `node scripts/gen-hud-fmr.mjs --check`, then `pnpm guard` and `pnpm secrets:scan`.
7. Update this document for the new year: the fiscal years and staleness dates above, the
   measured sizes, the history years and the input record. Then update
   `scripts/hud-fmr-docs.test.ts`, which pins those dates, sizes and workbook names on purpose so
   the document cannot drift from the files. Run `pnpm test:unit`.
8. Commit the three files in `apps/web/static/data/hud-fmr/` together with this document and that
   test.

### Bootstrap only: `--history-xlsx`

A normal refresh needs no history workbooks: the generator rolls the history file already on file
(it adds the new year and drops the oldest, so it holds at most five years). `--history-xlsx <prior
year county workbook>` (repeatable, each name carrying its `FYyy`) is only for the first build, to
rebuild a history file that is missing, or to apply a HUD revision of the fiscal year already on
file. The FY2027 first build used the FY23 (revised), FY24, FY25
(revised) and FY26 (revised) county workbooks.

## What `--check` does and does not prove

`node scripts/gen-hud-fmr.mjs --check` scans the whole data directory (`--data-dir`, default
`apps/web/static/data`; `--file <fmr.json>` checks one file). It verifies the committed files' own
integrity and their fiscal year only: all three files parse, every area has five positive
whole-dollar rents and every ZIP points at a real area, no file holds a run of ten or more digits,
the three files share one fiscal year, none is stale, and every file is on the size list and under
its limit. It does not compare the committed files with the HUD workbooks or the Census files, which live outside the
repository and are not available to CI. Only the generator step above ties the committed files to those sources.

## Size limits and measured sizes

Limits are gzip level 9, with 1 KB = 1,000 bytes. A data file that is not on the list fails the
check as unlisted.

| File           | Limit (bytes) | Measured (bytes) |
| -------------- | ------------- | ---------------- |
| `fmr.json`     | 100,000       | 88,383           |
| `safmr.json`   | 400,000       | 171,133          |
| `history.json` | 120,000       | 102,994          |
| total          | 450,000       | 362,510          |

`fmr.json` before and after (DATA-15): the v1.3 file was 156,007 bytes at default gzip (152,312 at
level 9). The repacked file is 89,732 bytes at default gzip (88,383 at level 9), which is 66,624
smaller at default gzip (63,929 at level 9) with every figure, area and ZIP kept. The 157 KB
baseline is 157,000 bytes; the generator prints the difference (-68,617).

`safmr.json` covers 38,601 ZIPs against the 400,000 byte limit, so every ZIP ships and the
designated-metros fallback was not built (D-07, D-21). `history.json` is 312,956 bytes raw, and
`safmr.json` is 857,516 bytes raw.

The service worker never precaches any of the three files; a visitor downloads one only when a
feature needs it.

## What the generator refuses

The generator exits with an error and writes nothing when:

- a workbook header differs from the expected columns (HUD changed the layout);
- fewer than 65 percent of ZIP areas match a single HUD area;
- any of the six New England states (Connecticut, Maine, Massachusetts, New Hampshire, Rhode
  Island, Vermont) has zero matches;
- the `--fy` value disagrees with the fiscal year in a workbook file name;
- an input is missing, or a produced file is over its size limit.

None of these rules is to be weakened to get a refresh through. The generator also never writes
the 10-digit HUD fips code or the input digests into the files: the real-data guard reads a run of
ten digits as a phone number, so no file may carry one. ZIP lists are comma-separated lists only.

## History rules

- `history.json` holds fiscal years 2023 to 2027 (D-11).
- A past year counts for an area only when that year's HUD area code and area name are both
  identical to today's. Any other year is a gap for that area, and a figure from a differently
  named area is never shown as this area's history (D-12).
- A past year is also a gap when the area has the same code and name but a different county or town
  set (D-23). The first build compares those sets across the workbooks. The yearly roll uses the
  matched ZIP set of each area, compared with the `fmr.json` it is replacing, as the stand-in for
  the county or town set. Nothing extra is stored in `history.json`.
- If an older workbook cannot be read, that year is left out for every area, the generator prints
  which year and why, and the file records which years it holds; the other years still ship (D-13).
  For the FY2027 build no year was left out.
- Prior-year workbooks are read by column name, not position (D-25).
- D-16 was amended (D-22): `safmr.json` stores figures as differences between successive bedroom
  sizes, not as differences from the metro figure. The 90 and 110 percent columns are not stored.
  The ZIPs HUD places under more than one area are listed and carry no figure.

## Input record (FY2027 refresh)

| File                                                         | Bytes      | sha256                                                             |
| ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------ |
| `FY27_FMRs.xlsx` (HUD County Level Data, a browser download) | 375,708    | `423d1c6f8ef285a0fec63526768245396ec6fca0c9a086f21f709cc0ac89d1b7` |
| `FY27_safmrs.xlsx` (HUD Small Area, a browser download)      | 4,388,722  | `532d862a0a95ebb6ef7ff35a9a12924d2451a5fc985ca57a83fc334f229f0a8a` |
| `FY26_FMRs_revised.xlsx` (HUD County Level Data, history)    | 367,248    | `0b130fd046c7bedbee5d206ab55654d390d27da423ff22e307e0698fbb56ad9c` |
| `FY25_FMRs_revised.xlsx` (HUD County Level Data, history)    | 362,571    | `10e70da5b4d8ce7d938e460730abda052e71255c4bc5e9a95bec601c2d49b5db` |
| `FY24_FMRs.xlsx` (HUD County Level Data, history)            | 364,591    | `9f6b3d53b7d53bf3a0285caf0874bd6e61d0ed0a906e6e355776080eef1f1127` |
| `FY23_FMRs_revised.xlsx` (HUD County Level Data, history)    | 361,752    | `91e2fbb54228f45c5045f35dec5414664ccfe9021817c1021c6e186d1595cf9e` |
| `tab20_zcta520_county20_natl.txt` (Census)                   | 6,821,287  | `3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf` |
| `tab20_zcta520_cousub20_natl.txt` (Census)                   | 16,262,349 | `406d2f1b11692a185e930e53f63a68951e5b64dbb7b0cf201a934a8e54aee27b` |

The generator prints the digests of the files it read, so the next refresh can be compared line by
line. The FY2027 build produced 2,423 areas, 24,963 ZIP areas matched to one HUD area, 8,796
spanning more than one area, 32 unresolved and 73.9 percent coverage (2,606 workbook areas, 33,791
ZIP areas seen).

## Coverage notes

- A ZIP area is matched only when every county (every town in New England) it touches belongs to
  one HUD area. ZIP areas that span two or more HUD areas, and ZIP codes that are not Census ZIP
  code tabulation areas (PO-box-only and single-organisation ZIPs), read "not on file". No
  majority rule and no largest-overlap rule is used.
- A county name from RentCast could break ties for the spanning ZIP areas. That was rejected for
  this phase: stored RentCast snapshots carry no county, so it needs a mapper change and a data
  migration.
- HUD may publish revised FMRs for areas after reevaluation requests (the FY2026 revision was in
  April). The normal steps refuse a revision of the year already on file ("the new fiscal year
  must be later than the one on file"), so run the generate command with the revised workbooks
  plus one `--history-xlsx` for each of the four prior-year county workbooks, then follow the
  remaining steps. This assumes the same layout; if HUD changes the header, the generator refuses. The yearly rename of the population column
  (`pop2024`, `pop2025`, and so on) is accepted.
- Some areas use ZIP-level Small Area FMRs for voucher payment standards, so the metro figure is
  not always the one a housing authority applies. The block's caveat says so.

## Attribution rules

- HUD's figures and area names are copied unchanged.
- The ZIP-to-area match is this site's own work using Census Bureau relationship files, and is
  labelled that way in the file header and on the data coverage page.
- The site never implies HUD or HUD User endorses, certifies or is affiliated with it. The
  non-endorsement sentence stays in the block's note, the file header and the data coverage page.
