# HUD Fair Market Rent: yearly refresh (owner actions)

The Fair Market Rent block reads one committed file, `apps/web/static/data/hud-fmr/fmr.json`
(fiscal year 2027 today). HUD publishes a new fiscal year every August or September, effective
1 October. This checklist replaces the file with the new year. Nothing in it needs a token, a
paid service or a code change, and nothing downloads on its own: every download below is a manual
step.

## When to refresh

- HUD publishes the next fiscal year in August or September (FY2027 was published 1 September 2026) and it takes effect on 1 October.
- From 1 October the check warns ("refresh before ..., when this check starts failing") and still
  passes. The warning window is 60 days.
- A file one fiscal year behind passes until 60 days after 1 October. The FY2027 file passes through
  2027-11-29 and fails from 2027-11-30, which turns `pnpm fixtures:check`, `pnpm verify` and the CI
  quality job red until the file is replaced.
- A file two or more fiscal years behind fails with no grace period.
- The date rule lives only in `node scripts/gen-hud-fmr.mjs --check`. No Vitest test reads the real
  clock, so `pnpm test:unit` never turns red because of a date.

## Steps

1. Download the County Level Data workbook for the new fiscal year from
   https://www.huduser.gov/portal/datasets/fmr.html in a normal browser (for FY2028 the file is
   named like `FY28_FMRs.xlsx`). huduser.gov blocks scripted requests, so `curl` and the generator
   cannot fetch it. Save it outside the repository, for example in `../hud-source/`.
2. Download the two Census Bureau 2020 relationship files into the same folder:

   ```sh
   curl -fsSL -o ../hud-source/tab20_zcta520_county20_natl.txt https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt
   curl -fsSL -o ../hud-source/tab20_zcta520_cousub20_natl.txt https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt
   ```

   The Census files are from 2021 and have not changed since, so compare each size and sha256 with
   the table below. A different digest means Census republished the file: say so in the commit
   message and read the generator's counts with extra care.

3. Run the one refresh command (the fiscal year must match the year in the workbook file name, or
   the generator refuses):

   ```sh
   node scripts/gen-hud-fmr.mjs --xlsx ../hud-source/FY28_FMRs.xlsx --zcta-county ../hud-source/tab20_zcta520_county20_natl.txt --zcta-cousub ../hud-source/tab20_zcta520_cousub20_natl.txt --fy 2028
   ```

4. Read the printed counts (areas, ZIPs matched, spanning, unresolved, and the per-state table).
   Around 74 percent of ZIP areas matching is normal for the FY2027 file.
5. Run `node scripts/gen-hud-fmr.mjs --check`, then `pnpm guard` and `pnpm secrets:scan`.
6. Commit the one file `apps/web/static/data/hud-fmr/fmr.json`. Nothing else changes.

## What `--check` does and does not prove

`node scripts/gen-hud-fmr.mjs --check` verifies the committed file's own integrity and its fiscal
year only: the file parses, every area has five positive whole-dollar rents and every ZIP points at a real
area, it holds no run of ten or more digits, and its fiscal year is not stale. It does not compare the committed file with the HUD
workbook or the Census files, which live outside the repository and are not available to CI. Only
the generator step above ties the committed file to those sources.

## What the generator refuses

The generator exits with an error and writes nothing when:

- the workbook header differs from the expected columns (HUD changed the layout);
- fewer than 65 percent of ZIP areas match a single HUD area;
- any of the six New England states (Connecticut, Maine, Massachusetts, New Hampshire, Rhode
  Island, Vermont) has zero matches;
- the `--fy` value disagrees with the fiscal year in the workbook file name.

None of these rules is to be weakened to get a refresh through. The generator also never writes
the 10-digit HUD fips code or the input digests into the file: the real-data guard reads a run of
ten digits as a phone number, so the file must never carry one.

## Input record (FY2027 refresh)

| File                                                         | Bytes      | sha256                                                             |
| ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------ |
| `FY27_FMRs.xlsx` (HUD County Level Data, a browser download) | 375,708    | `423d1c6f8ef285a0fec63526768245396ec6fca0c9a086f21f709cc0ac89d1b7` |
| `tab20_zcta520_county20_natl.txt` (Census)                   | 6,821,287  | `3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf` |
| `tab20_zcta520_cousub20_natl.txt` (Census)                   | 16,262,349 | `406d2f1b11692a185e930e53f63a68951e5b64dbb7b0cf201a934a8e54aee27b` |

The generator prints the digests of the files it read, so the next refresh can be compared line by
line. The committed output is 803,814 bytes raw (about 154 KB gzipped): 2,423 areas, 24,963 ZIP
areas matched to one HUD area, 8,796 spanning more than one area, 32 unresolved, 73.9 percent
coverage. The service worker never precaches it; a visitor downloads it only when a ZIP and a
bedroom count are present.

## Coverage notes

- A ZIP area is matched only when every county (every town in New England) it touches belongs to
  one HUD area. ZIP areas that span two or more HUD areas, and ZIP codes that are not Census ZIP
  code tabulation areas (PO-box-only and single-organisation ZIPs), read "not on file". No
  majority rule and no largest-overlap rule is used.
- A county name from RentCast could break ties for the spanning ZIP areas. That was rejected for
  this phase: stored RentCast snapshots carry no county, so it needs a mapper change and a data
  migration.
- HUD may publish revised FMRs for areas after reevaluation requests (the FY2026 revision was in
  April). Re-run the same steps with the revised workbook, assuming the same layout; if HUD
  changes the header, the generator refuses and its alias list is the one place to adjust.
- Some areas use ZIP-level Small Area FMRs for voucher payment standards, so the metro figure is
  not always the one a housing authority applies. The block's caveat says so.

## Attribution rules

- HUD's figures and area names are copied unchanged.
- The ZIP-to-area match is this site's own work using Census Bureau relationship files, and is
  labelled that way in the file header and on the data coverage page.
- The site never implies HUD or HUD User endorses, certifies or is affiliated with it. The
  non-endorsement sentence stays in the block's note, the file header and the data coverage page.
