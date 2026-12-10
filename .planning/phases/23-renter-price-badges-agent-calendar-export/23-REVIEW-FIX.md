---
phase: 23-renter-price-badges-agent-calendar-export
fixed_at: 2026-12-10T23:20:40Z
review_path: .planning/phases/23-renter-price-badges-agent-calendar-export/23-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 9
skipped: 1
status: partial
---

# Phase 23: Code Review Fix Report

**Fixed at:** 2026-12-10T23:20:40Z
**Source review:** .planning/phases/23-renter-price-badges-agent-calendar-export/23-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 10 (CR-01, WR-01 to WR-07, and IN-01 and IN-03 conditionally)
- Fixed: 9 (CR-01, WR-01 to WR-07, IN-01)
- Left untouched in scope: 1 (IN-03, not a guard)
- Not reproduced: 0
- Out of scope, untouched: IN-02, IN-04, IN-05, IN-06, IN-07, IN-08

Every fix had a test written first and seen failing on the code before the fix, for the reason
the review gives. Fixes were made in the main working tree on `main` (the test tooling needs the
installed workspace), one commit per finding. Nothing was pushed.

| Finding | Status | Commit | Seen red first |
| ------- | ------ | ------ | -------------- |
| CR-01 | fixed, owner should confirm the rule | c1f957b | yes (unit and e2e) |
| WR-03 | fixed | 2f714b4 | yes (unit) |
| WR-04 | fixed | c2c78ba | yes (unit) |
| WR-05 | fixed | d4cfc57 | yes (unit) |
| WR-06 | fixed | 02be73f | yes (unit) |
| WR-02 | fixed | 59f6e2d (test typing: 1f4e631) | yes (browser component) |
| WR-01 | fixed | dbe2967 | yes (browser component, later e2e) |
| WR-07 | fixed | 17ccedc | yes (each case failed on a deliberately broken build) |
| IN-01 | fixed | 202528b | yes (unit) |
| IN-03 | untouched | none | not applicable |

## Fixed Issues

### CR-01: The saved-search "no longer listed" count is unreachable once the scheduler has run

**Files modified:** `apps/web/src/lib/features/renter/saved/saved-searches.ts`, `apps/web/src/lib/features/renter/saved/saved-searches.test.ts`, `apps/web/tests/e2e/renter-saved.spec.ts`, `apps/web/tests/e2e/support/rentcast-mocks.ts`
**Commit:** c1f957b
**Status:** fixed: requires human verification (this changes what "from this search" means)

**Applied fix:** `countsFor` no longer skips a shortlisted listing because its id is missing from
the latest snapshot. A shortlisted listing now belongs to a saved search when its stored shortlist
row (the row as it was when the renter saved it) is in the search's location and passes
`matchRental` against the saved filters. The filter check runs on the stored row, not on the
newer Inactive row, because `matchRental` rejects any row that is not Active.

No location matcher existed in this file or its neighbours (`sameLocation` compares two search
locations, not a listing against one), so a small private `inLocation` was added: ZIP searches
compare `zipCode`; city searches compare `city` and `state` without regard to case.

Kept: only `peek` and `peekListingById` are called; a listing that is both cached and shortlisted
is counted once (the map is still keyed by id); absence from a search is never evidence; evidence
must be stored and dated strictly after the visit day.

**Tests:**

- Unit, `saved-searches.test.ts`. The old case "ignores shortlisted listings that are not in this
  search snapshot" was replaced. New and rewritten cases: still counts after `schedulerPass`
  drops the listing from the snapshot (the case the review asked for); counts a listing in the
  location that matched the filters even if it was never in a snapshot; ignores one outside the
  location; ignores one outside the filters; ignores one that was not Active when saved; a city
  search matches on city and state. The existing delisted cases now store an Active shortlist row
  and supply the removal through `peekListingById`, as the app does. The test `row()` helper
  gained `city`, `state` and `zipCode`. Red before the fix: 6 failed of 27. Green after: 27 of 27.
- E2E, `renter-saved.spec.ts` "counts a shortlisted listing that left the search once a by-id
  refresh stores its removal". The mock now honours the `status` parameter for extra rows
  (Active by default), so an Inactive row leaves a listing search. The evidence is seeded the way
  the real app gets it, with no production hook: after the scheduled check the test opens the
  listing's detail page and presses the live header's "Refresh" (one by-id call), then returns to
  the saved searches. It asserts no count line before the refresh and the line after it, with
  exactly 2 listing-search calls and 1 by-id call. Red on a build of the pre-fix source (failed at
  the final assertion), green on a build with the fix.

**Limit worth knowing:** a saved filter of "listed within N days" is checked against today's date,
so a shortlisted listing that has aged out of that window stops counting for that search. This
matches how the cached rows are treated.

### WR-03: Shortlisted listings skip the saved-filter check in the drop count

**Files modified:** `apps/web/src/lib/features/renter/saved/saved-searches.ts`, `apps/web/src/lib/features/renter/saved/saved-searches.test.ts`, `packages/core/src/renter/price-badge.ts`, `packages/core/src/renter/price-badge.test.ts`
**Commit:** 2f714b4
**Status:** fixed: requires human verification (logic)

**Applied fix:** CR-01's rule already covers the review's scenario (a shortlisted $2,500 listing
under a "up to $2,000" search is skipped). One gap remained: a listing that matched when saved but
whose newer row no longer matches (for example it dropped below the saved minimum rent) was still
counted as a drop. `countsSince` items gained an optional `countDrop` flag (default true); the
shortlist loop sets it to `matchRental(newest row, filters, now)`. A delisting still counts.

**Tests:** `saved-searches.test.ts` "a shortlisted listing outside the saved filters adds no drop"
(red on the code before CR-01, green after it) and "a shortlisted listing whose newer row left the
saved filters adds no drop" (red after CR-01, green after this commit). `price-badge.test.ts`
"does not count a drop when countDrop is false, and still counts its delisting" (red, then green).

### WR-04: A zero or negative recorded rent produces a "100% drop" badge

**Files modified:** `packages/core/src/renter/price-badge.ts`, `packages/core/src/renter/price-badge.test.ts`
**Commit:** c2c78ba
**Status:** fixed

**Applied fix:** `latestEpisodeDrop` returns null unless the new rent is greater than 0 and the
previous rent is finite. With a positive finite new rent and a positive drop, the previous rent is
then positive too.

**Tests:** "shows no drop to a recorded rent of 0 or below, and counts none" and "shows no drop
when either side of the change is not a positive finite rent" (0, Infinity, NaN, and an infinite
or NaN change). Red: 2 failed. Green: 29 of 29.

### WR-05: `countsSince` counts future-dated events that the badges hide

**Files modified:** `packages/core/src/renter/price-badge.ts`, `packages/core/src/renter/price-badge.test.ts`
**Commit:** d4cfc57
**Status:** fixed

**Applied fix:** both branches now require the date to be after the visit day and not after today
(UTC day of `now`). No 30-day limit was added; the existing test "does not apply the 30-day
window" still passes.

**Tests:** "ignores a future-dated drop, as the badge does, and counts one dated today" and
"ignores a future-dated delisting and counts one dated today". Red: 2 failed. Green: 31 of 31.

### WR-06: `foldLine` can split an escape pair across two physical lines

**Files modified:** `packages/core/src/agent/ics.ts`, `packages/core/src/agent/ics.test.ts`
**Commit:** 02be73f
**Status:** fixed

**Applied fix:** when a fold would leave an odd run of backslashes at the end of a line, the last
backslash is carried to the next line with the character it escapes. Lines are still at most 75
octets and a code point is never split.

**Tests:** "a title with an escaped comma on the 75-octet boundary keeps the pair on one line"
(66 letters then a comma puts the backslash at octet 75); "no fold splits an escape pair for
`,` `;` `\` at any offset" (161 offsets each, with multi-byte text after); the property test now
also asserts no physical line ends inside a pair. The strict validator and the round-trip
assertions stay green. Red: 4 failed. Green: 32 of 32.

### WR-02: Shortlist card can show a stale "No longer listed" with a fresh "as of" date

**Files modified:** `apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte`, `apps/web/src/lib/features/renter/shortlist/ShortlistCard.browser.test.ts`
**Commit:** 59f6e2d (and 1f4e631, a typing fix to the new test found by `pnpm check`)
**Status:** fixed

**Applied fix:** the card picks one row, the newer cached row when there is one and the saved
snapshot otherwise, and reads status, last-seen date, removal date and history from that row
together.

**Tests:** `ShortlistCard.browser.test.ts` "drops a saved removal date when a newer cached row is
Active again": the saved snapshot alone shows the badge; with a newer Active row there is no
badge. Red: 1 failed. Green: 5 of 5.

### WR-01: "Download file" can fire twice on a double press

**Files modified:** `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte`, `apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts`
**Commit:** dbe2967
**Status:** fixed

**Applied fix:** `save()` returns when the dialog is already closing (`!open`), and sets
`open = false` before downloading. The opening button was not given `disabled` again.

**Tests:** `CalendarExport.browser.test.ts` "a double press on Download file downloads once"
(a real double click; the object URL is made once). Red: made twice. Green: 7 of 7. An e2e
double-press case was added under WR-07.

### WR-07: Tests that cannot fail for the reason they state

**Files modified:** `apps/web/tests/e2e/renter-saved.spec.ts`, `apps/web/tests/e2e/agent-calendar.spec.ts`
**Commit:** 17ccedc
**Status:** fixed

**Applied fix:**

- Sample-search case, now "sample searches show no count line even when a sample drop is dated
  after the visit". Sample dates move with the clock, so the test saves a 74201 sample search and
  reopens ten days later; the fixture drop is then dated four days after the visit and only the
  sample gate keeps the line away.
- `agent-calendar.spec.ts`: after a ticked download the dialog is reopened and the box is asserted
  unticked (and the phone line absent) before the Cancel path runs.
- New e2e case "a double press on Download file downloads one file and announces once".
- The delisted-count tests were handled under CR-01.

**Proof they can fail:** a build with three deliberate breaks (sample gate removed, opt-in reset
removed, double-press guard removed) failed all three cases at the new assertions. The breaks were
reverted with `git checkout`, the site rebuilt, and all three passed.

### IN-01: Due date 9999-12-31 writes an invalid DTEND

**Files modified:** `packages/core/src/agent/ics.ts`, `packages/core/src/agent/ics.test.ts`
**Commit:** 202528b
**Status:** fixed

**Applied fix:** a one-line guard in `previewEvents`: the day after the due date must also be a
valid four-digit-year date, otherwise the existing `RangeError` is thrown.

**Tests:** "a due date whose next day has a five-digit year throws instead of writing a bad
DTEND" (9999-12-30 still exports with DTEND 99991231). Red, then green: 33 of 33.

**Consequence:** one task due 9999-12-31 now makes the whole bulk export show the generic "could
not be made" message, as any other unusable due date already does. Before, the file downloaded
with one invalid event. Skipping such a task instead is the IN-02 style of fix and was not done.

## Skipped Issues

### IN-03: `currentEpisode` assumes newest-first input without saying so

**File:** `packages/core/src/renter/price-badge.ts:28-35`
**Reason:** left untouched. It is not a one- or two-line guard with a test: the choices are a doc
comment (no test) or sorting inside, which changes how same-date events are ordered. Every current
caller passes `historyEvents` output, which is newest-first.
**Original issue:** the same events passed oldest-first return a drop where newest-first returns
null.

### Out of scope (untouched)

IN-02, IN-04, IN-05, IN-06, IN-07, IN-08.

## Final gates

Run after the last source change, on a `pnpm build:root` of the final source.

| Gate | Result |
| ---- | ------ |
| `pnpm build:root` | done |
| e2e `renter-badges.spec.ts` (root) | 5 passed |
| e2e `renter-saved.spec.ts` (root) | 6 passed |
| e2e `agent-calendar.spec.ts` (root) | 8 passed |
| e2e `renter-harness`, `renter-map`, `renter-outreach` (root; they share the changed mock) | 7, 12 and 6 passed |
| `pnpm banned` | passed (466 files) |
| `pnpm check` | 0 errors, 0 warnings (after 1f4e631) |
| eslint and prettier on every touched file | clean |
| unit `price-badge.test.ts` | 31 passed |
| unit `ics.test.ts` | 33 passed |
| unit `price-badges.test.ts` | 8 passed |
| unit `calendar-export.test.ts` | 19 passed |
| unit `since-counts.test.ts` | 10 passed |
| unit `saved-searches.test.ts` | 29 passed |
| unit `results-ui.test.ts` | 13 passed |
| browser `CalendarExport.browser.test.ts` | 7 passed |
| browser `ShortlistCard.browser.test.ts` | 5 passed |

Not run: the full unit suite, `pnpm verify`, the full e2e suite, and the `sub` and `configured`
e2e projects.

---

_Fixed: 2026-12-10T23:20:40Z_
_Fixer: gsd-code-fixer_
_Iteration: 1_
