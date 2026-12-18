---
phase: 26-hud-fair-market-rent
plan: 12
subsystem: testing
tags: [hud, fmr, e2e, playwright, zero-spend]
requires:
  - phase: 26-hud-fair-market-rent
    provides: "26-09 renter placement, 26-10 investor placement, 26-04 real data file"
provides:
  - "hud-fmr.spec.ts: 13 end-to-end tests on root and sub covering both placements"
  - "renter-fair-rent.spec.ts: one added case (judgment-free card, call counts unchanged)"
  - "M17 mutation evidence for the zero-spend rule"
affects: [26-13]
tech-stack:
  added: []
  patterns: ["stub the data file with page.route and count answers; real-file test reads the committed file with node:fs"]
key-files:
  created:
    - apps/web/tests/e2e/hud-fmr.spec.ts
  modified:
    - apps/web/tests/e2e/renter-fair-rent.spec.ts
    - apps/web/src/lib/features/renter/fair-rent/ZipMedianTier.svelte
key-decisions:
  - "Live renter listings in a real ZIP are made with mockRentCast extraRows (a clone of the synthetic sample row with another ZIP and bedroom count); the fixture ZIPs are all sample-prefix ZIPs, which read unknown in live mode"
requirements-completed: []
duration: 150min
completed: 2026-12-18
---

# Phase 26 Plan 12: End-to-end proof Summary

**The HUD block was run in a real browser on fresh root and sub builds: both placements show the right line with zero RentCast calls, no external request and one same-origin fmr.json GET per page load; one real layout bug (320 px sideways scroll on the renter card) was found and fixed.**

DATA-06 to DATA-08 are intentionally NOT marked complete (owner UAT first).

## Task Commits

1. App fix found by the browser run: `6a6ed09f` (ZipMedianTier button wraps at 320 px)
2. Specs: `5d456779` (hud-fmr.spec.ts, renter-fair-rent.spec.ts case)
3. M17: no commit (mutation reverted, `git diff apps/web/src/lib/features/shared/fmr` empty)

## What the spec proves (hud-fmr.spec.ts, 13 tests per project)

- Renter sample mode: Sample chip, line "Sample Fair Market Rent", no "HUD" in line or tag, 0 RentCast calls, 0 fmr.json requests, sample note is one sentence, no judgment word closed or open.
- Renter live listing in a real ZIP (stubbed file): HUD tag, line verbatim from the file, one request per page load (reload gives exactly one more), call count unchanged, no `%`/above/below/higher/lower/more than/less than in the block.
- Real committed file: first non-sample ZIP in the file reads its area and 2-bedroom rent verbatim; ZIP 74103 reads "Tulsa, OK HUD Metro FMR Area" and $1,229; one request, `net.external` empty, RentCast blocked count 0.
- Investor keyless: appears while typing, one request over many edits and bedrooms 0 to 4, over line for 5 with no extra request, vanishes when the ZIP is removed (no `[data-fmr]`), focus stays in the typed field, all other inputs and the results panel identical before and after.
- States: spans line, "not on file" line, 500 and invalid JSON read as the same unknown line with no error text, the next bedroom change retries (3 requests in total) and the figure appears.
- Note: closed by default, Enter opens it, five items in order, link href is https://www.huduser.gov/portal/datasets/fmr.html with `rel` containing external and no `target`.
- Layout and axe (wcag2a/2aa/21a/21aa/22aa) at 1280 and 375, no sideways scroll at 1280, 375 and 320, sample-chip sweep: renter figure (long unbroken area name), note open, over, spans, unknown, loading, sample figure; investor the same.
- With a key present: three loads of the analyzer, 0 RentCast calls, call meter text unchanged.

## Run record

| Command | Result |
|---|---|
| `pnpm build:root` (fresh) | exit 0 |
| hud-fmr + renter-fair-rent, root, `--workers=2` | first run 14 passed, 4 failed (see below); after fixes 18 passed |
| root neighbours, each alone: renter-demo-credible | 8 passed |
| investor/sweep | first run 1 failed, 1 passed; rerun alone 2 passed (see flake note) |
| investor/analyze | 11 passed |
| investor/autofill | 8 passed |
| a11y | 99 passed |
| csp | 6 passed |
| pwa | 8 passed |
| `pnpm build:sub` (fresh) | exit 0 |
| hud-fmr + renter-fair-rent, sub | 18 passed |

The first-run failures: two were spec mistakes (a keyless analyzer does show the sample-mode autofill button, so that assertion was wrong and was removed; the link row text carries the `sr-only` "(opens external site)" suffix with no leading space), two were the real app bug below.

## Deviations from Plan

**1. [Rule 1 - Bug] Renter card scrolled sideways at 320 px.** Found by the layout test on a live listing: the Tier 1 button "Load {zip} rent data (1 call)" is `whitespace-nowrap` and `shrink-0`, so the page was 15 px wider than the viewport (not part of the HUD block; the block itself never overflowed). Fix: that one button now has `h-auto min-h-12 max-w-full py-2 text-left whitespace-normal`. Carried by the layout test (red before, green after). Commit `6a6ed09f`, committed before the spec because the spec was already written against it.

**2. Live listing ZIP.** Plan text says "real ZIP, live listing, reuse the existing helper"; the fixture listings are all sample-prefix ZIPs, which are `unknown` in live mode. The specs add rows through `mockRentCast({ extraRows })` instead (ids must begin `E2E-`; a bare id reads "Listing not found").

**3. Flake note.** `investor/sweep.spec.ts` "memo (keyless)" failed once with the memo `h1` hidden, while it ran straight after other work; rerun alone it passed 2 of 2. The memo route has no HUD block and the failing assertion is on the page heading, so it is classified as a load flake, not caused by this phase.

## Mutation evidence

M17 (zero spend): `FmrBenchmark.svelte` made to `fetch('https://api.rentcast.io/v1/markets?zipCode=...')` once in its load effect, `pnpm build:root`, spec run: 12 red, 1 green ("renter card layout and accessibility on both widths, every state", which has no zero-call assertion and whose requests the mutation did not break). Every other test went red, by call count or by the net fixture's external-request teardown. Count assertions named by the failures:
- "renter live listing in a real ZIP ..." failed `expect(rentcastCalls(net)).toBe(base + 1)`: expected 1, received 2.
- "a key and stored rows change nothing: no RentCast call, the call meter is unchanged" failed `expect(rc.count()).toBe(callsBefore)`: expected 0, received 2.
- the remaining tests failed on the teardown "unexpected external requests" assertion (the mutation reaches an outside host when no mock is registered).

Reverted with `git checkout --`, `pnpm build:root` again, spec 13 passed; `git diff apps/web/src/lib/features/shared/fmr` empty. Unit-level counterpart: the loader test and the lint rule already forbid a gateway import in the block.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED
