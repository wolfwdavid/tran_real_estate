---
phase: 29-fmr-data-v2
verified: 2026-12-24T00:00:00Z
status: passed
score: 4/4 roadmap criteria verified (DATA-13, DATA-14, DATA-15 satisfied)
overrides_applied: 0
---

# Phase 29: FMR Data v2 Verification Report

**Phase Goal:** The new Fair Market Rent data exists as small, fresh, same-origin whole files that are fetched only when needed.
**Status:** passed. **Re-verification:** No.

## Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SAFMR and history load as static same-origin whole files only when needed; no ZIP or area in any URL | VERIFIED | `loadSafmr.ts` and `loadHistory.ts` fetch one constant `asset('data/hud-fmr/<file>.json')`, only inside the exported function, memoized, and resolve null on failure. They are the only `fetch(` sites besides `load.ts`. Nothing outside `apps/web/src/lib/data/` and tests imports them (`data/index.ts` only re-exports `loadHudSafmr`). `precache-filter.ts` excludes the whole `hud-fmr/` directory, and `precache-filter.test.ts` pins safmr and history. Files exist: `apps/web/static/data/hud-fmr/{fmr,safmr,history}.json`. |
| 2 | Build fails on an oversize or stale bundled file, proven by planted files | VERIFIED | `scripts/gen-hud-fmr.test.ts` `redThenGreen` asserts baseline exit 0, then plants, asserts exit 1 plus the message regex, then undoes and asserts exit 0. Cases: oversize safmr.json (gzip over 400000), stale history.json (FY2025), unlisted file, and the stale date rule at 2027-11-30. `--check` is wired through the existing fixtures:check and verify (orchestrator: every verify step exited 0). I re-ran `node scripts/gen-hud-fmr.mjs --check`, which exits 0 and prints "HUD data OK: FY2027 ... total 362510". |
| 3 | Yearly refresh is one documented command | VERIFIED | `docs/HUD-FMR-REFRESH.md` step 4 gives a single `node scripts/gen-hud-fmr.mjs --xlsx --safmr-xlsx --zcta-county --zcta-cousub --fy [--out-dir]`. The flags match the generator's parse list (`xlsx`, `safmr-xlsx`, `zcta-county`, `zcta-cousub`, `fy`, `out-dir`, `history-xlsx`; usage line in `gen-hud-fmr.mjs`). `scripts/hud-fmr-docs.test.ts` pins the doc to the generator. |
| 4 | Existing FMR file is under the 157 KB gzip baseline, figure recorded | VERIFIED | `--check` reports fmr gzip 88,383 bytes, which is 68,617 under the 157,000 baseline. The doc records it (line ~93-94: 63,929 at gzip level 9, difference -68,617). The generator prints the figure on every check. |

## Requirements Coverage

| ID | Plans | Status | Evidence |
|----|-------|--------|----------|
| DATA-13 | 29-01, 29-03, 29-04 | SATISFIED | Truth 1. Lookup functions in `packages/core/src/markets/fmr.ts` and lazy loaders. |
| DATA-14 | 29-01, 29-02, 29-04, 29-05 | SATISFIED | Truths 2 and 3. Pure size and stale rules plus `--check`. |
| DATA-15 | 29-01, 29-04, 29-05 | SATISFIED | Truth 4. |

All three IDs appear in PLAN frontmatter, are mapped to Phase 29 in REQUIREMENTS.md (still Pending, as expected), and no orphaned requirement exists. Plan must-haves for 29-01 through 29-05 are consistent with this evidence (size limits fmr 100,000, safmr 400,000, history 120,000, total 450,000; actual gzip sizes 88,383, 171,133, 102,994, 362,510, all under limits). The SAFMR designated-metros fallback was correctly not built, since safmr is under 400 KB gzip.

## Judgment on "only when a feature needs them"

No UI feature calls `loadHudSafmr` or `loadHudHistory` yet; Phase 30 consumes them. I judge criterion 1 as met by construction. The loaders fetch only when invoked, nothing eagerly imports or fetches the files at startup, and the service worker does not precache them. A user who never triggers a call downloads zero bytes of the new files. Until Phase 30 wires a caller, the proof of "needed" is structural, not an end-to-end flow. This is a stated scope boundary, not a gap.

## Anti-Patterns

Debt-marker scan (TBD, FIXME, XXX) on the loaders, filter and doc found nothing needing action. Generator and test sources were not exhaustively scanned for markers.

## Not Verified by Me

- I did not re-run `pnpm verify`, Playwright or builds. I relied on the orchestrator's evidence (exit 0 on every step).
- I did not re-run the planted-file unit tests myself. I read them and ran only `--check` on the real data.
- The sha256 and size facts for the HUD workbooks in the doc were not re-hashed. The workbooks live outside the repo.

## Human Verification Required

None.

_Verifier: Claude (gsd-verifier)_
