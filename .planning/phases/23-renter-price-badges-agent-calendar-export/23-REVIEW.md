---
phase: 23-renter-price-badges-agent-calendar-export
reviewed: 2026-12-10T23:05:00Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - apps/web/src/lib/features/agent/import/csv-export.ts
  - apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts
  - apps/web/src/lib/features/agent/tasks/CalendarExport.svelte
  - apps/web/src/lib/features/agent/tasks/TaskRow.svelte
  - apps/web/src/lib/features/agent/tasks/TodayQueue.svelte
  - apps/web/src/lib/features/agent/tasks/calendar-export.test.ts
  - apps/web/src/lib/features/agent/tasks/calendar-export.ts
  - apps/web/src/lib/features/renter/listing/ListingHeader.svelte
  - apps/web/src/lib/features/renter/saved/SavedSearchesSection.svelte
  - apps/web/src/lib/features/renter/saved/saved-searches.test.ts
  - apps/web/src/lib/features/renter/saved/saved-searches.ts
  - apps/web/src/lib/features/renter/search/ListingCard.svelte
  - apps/web/src/lib/features/renter/search/results-ui.test.ts
  - apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte
  - apps/web/src/lib/features/shared/data/copy/provenance.ts
  - apps/web/src/lib/features/shared/data/copy/since-counts.test.ts
  - apps/web/src/lib/features/shared/listings/DelistedBadge.svelte
  - apps/web/src/lib/features/shared/listings/PriceDropBadge.svelte
  - apps/web/src/lib/features/shared/listings/SavedSearchRow.svelte
  - apps/web/src/lib/features/shared/listings/price-badges.test.ts
  - apps/web/tests/e2e/agent-calendar.spec.ts
  - apps/web/tests/e2e/renter-badges.spec.ts
  - apps/web/tests/e2e/renter-saved.spec.ts
  - packages/core/src/agent/ics.test.ts
  - packages/core/src/agent/ics.ts
  - packages/core/src/renter/price-badge.test.ts
  - packages/core/src/renter/price-badge.ts
findings:
  critical: 1
  warning: 7
  info: 8
  total: 16
status: issues_found
---

# Phase 23: Code Review Report

**Reviewed:** 2026-12-10T23:05:00Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Scope was every file under `apps`, `packages` and `scripts` changed since `42869bb`, read at HEAD.
Called code was followed where a finding depended on it (`history.ts`, `listing-status.ts`,
`crm/dates.ts`, `alerts/diff.ts`, `gateway.ts`, `cache-repo.ts`, `fixture-fetch.ts`, the dialog
wrapper and the bits-ui dialog state).

The `.ics` serializer held up as an injection surface: no input field was found that can add a
line, a property or an event, the escape order is right, phone and email are gated on the flag,
and CRLF and 75-octet folding are correct. The drop rule matches D-01 to D-04 and D-26 for
well-formed history. The hosts respect D-06 and D-26, nothing uses `{@html}`, and
`features/shared/listings` does not import from `features/renter`. The saved-search counts call
only `peek` and `peekListingById`, both cache-only.

The main problem is in the saved-search "no longer listed" count: in the real data flow it can
almost never be non-zero, and the tests that show it working use a sequence the live API cannot
produce. The rest are edge cases and one double-press hole in the download button.

How each finding was established is stated per finding. "Run" means a scratch test outside the
repo imported the module at HEAD and the defect reproduced; "read" means traced in the source
only. No repo test suite was run.

## Narrative Findings

## Critical Issues

### CR-01: The saved-search "no longer listed" count is unreachable once the scheduler has run

**Severity:** BLOCKER
**File:** `apps/web/src/lib/features/renter/saved/saved-searches.ts:184-185` (with `packages/core/src/alerts/diff.ts:44-59` and `packages/core/src/listings/request.ts:68`)
**Established by:** read (each link is deterministic; the existing unit test "ignores shortlisted listings that are not in this search snapshot" already proves the last step)

**Issue:** `countsFor` skips every shortlisted listing whose id is not in the search's latest
snapshot (`if (!(it.listingId in snap.items)) continue;`). `buildSnapshot` writes only the rows
observed in the latest check, and a search always asks RentCast for `status=Active`. A delisted
listing is therefore missing from the next check's results, so it is missing from the snapshot, so
it is skipped. The count fails silent (it never makes a false claim), but the delisted half of
RENT-11 / D-24 does not work.

**Scenario:** Day 1: save a 74201 search and shortlist listing A. Day 5: A is delisted. Day 6: the
renter opens the app, the scheduler re-runs the search, A is absent from the Active-only results,
the new snapshot has no A. Even after the renter opens A's detail page and refreshes it (so the
cache holds `status: Inactive`, `removedDate: day 5`), `delistedCount` is 0. The only window in
which it can be 1 is when a by-id refresh lands after the delisting but before the next scheduled
check.

**Why the tests pass:**
- `saved-searches.test.ts` (the four delisted cases) call `setRows([])` but never
  `schedulerPass(id)`, so the snapshot still holds the ids from the save.
- `renter-saved.spec.ts` "counts a shortlisted listing with stored removal evidence dated after
  the visit" sets `status = 'Inactive'` on a row the mock keeps returning from the listing search.
  A real `status=Active` search would not return it.

**Fix:** Do not decide "from this search" by latest-snapshot membership for shortlisted items.
Either test the stored listing against the saved search itself (location plus `matchRental` on the
shortlist snapshot row, which was Active when saved), or have the scheduler carry forward ids that
dropped out of a non-truncated result. The first is local to this file:

```ts
for (const it of (await deps.shortlist?.()) ?? []) {
	const saved = it.listing as unknown as Listing;
	// "From this search" = the saved row matched it; the latest Active-only snapshot cannot say.
	if (!inLocation(saved, m.location) || !matchRental(saved, m.filters, now)) continue;
	...
}
```

Add a unit case that runs `schedulerPass` after the listing leaves the results and still expects
`delisted: 1`, and make the e2e mock drop Inactive rows from search responses.

## Warnings

### WR-01: "Download file" can fire twice on a double press

**Severity:** WARNING
**File:** `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte:88-93`
**Established by:** read (bits-ui sets `pointerEvents: "auto"` on dialog content in every state, `dialog.svelte.js:275,312`; the content wrapper has a 200 ms closing animation)

**Issue:** `start()` is guarded by `pending`, so the bulk and per-task buttons cannot open two
dialogs. `save()` has no guard. It sets `open = false`, but the dialog content stays mounted and
clickable until the closing animation ends, and `result` does not depend on `open`.

**Scenario:** Double-click "Download file" (or hold Enter on it). Both clicks reach `save()`; two
files are downloaded (`tran-followups-2026-12-10.ics` and `... (1).ics`) and the announcement is
made twice.

**Fix:**
```ts
function save() {
	if (!open || !result) return;
	open = false;
	downloadText(result.filename, result.text, 'text/calendar;charset=utf-8');
	announce(`Downloaded ${result.filename}.`);
}
```

### WR-02: Shortlist card can show a stale "No longer listed" with a fresh "as of" date

**Severity:** WARNING
**File:** `apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte:124-139`
**Established by:** read for the component; run for the core half (a row whose `removedDate` belongs to an earlier episode yields evidence even when the history shows a later relist)

**Issue:** `statusRow` merges two rows field by field with `??`. `Listing.removedDate` is `null`
on an active listing, so `newer?.listing.removedDate ?? row.removedDate` falls back to the saved
snapshot's value. The merge predates this phase, but Phase 23 now turns it into a dated claim and
stamps it with the newer row's provenance.

**Scenario:** A renter shortlists a listing from its detail page while it is Inactive with
`removedDate: 2026-11-15`. It is relisted; a later cached row has `status: Active`,
`removedDate: null`. The card computes `{ status: 'Active', removedDate: '2026-11-15' }`,
`listingStatus` returns `gone`, and the card shows "No longer listed. Delisted Nov 15 (as of
Dec 9)" for a listing the newer row says is active. `countsFor` reads the same listing from one
row only, so the card and the count disagree.

**Fix:** Take all fields from one row.
```ts
const src = $derived(newer?.listing ?? row);
const statusRow = $derived({
	status: src.status || null,
	lastSeenDate: src.lastSeenDate || null,
	removedDate: src.removedDate || null
});
```

### WR-03: Shortlisted listings skip the saved-filter check in the drop count

**Severity:** WARNING
**File:** `apps/web/src/lib/features/renter/saved/saved-searches.ts:178-198`
**Established by:** read

**Issue:** Cached rows are counted only when `matchRental(l, m.filters, now)` holds (line 179).
The shortlist loop has no such check and overwrites the map entry. The snapshot holds the wide
location results, not the filtered ones, so any shortlisted listing in the same location is
counted. This contradicts the field's own contract ("cached rows that still match the filters")
and the way `newCount` is computed.

**Scenario:** Saved search "74201, up to $2,000". Listing C in 74201 rents at $2,500 and dropped
from $2,800 after the last visit. Not shortlisted: `dropCount` 0 (covered by a test). Shortlisted:
`dropCount` 1, for a listing the saved search does not match and "View results" will not show.

**Fix:** Apply the same predicate before `items.set(...)` in the shortlist loop for the drop path,
or set a flag so `countsSince` only counts that item's delisting. The test "ignores cached rows
that do not match the saved filters" should gain a shortlisted variant.

### WR-04: A zero or negative recorded rent produces a "100% drop" badge

**Severity:** WARNING
**File:** `packages/core/src/renter/price-badge.ts:40-45`
**Established by:** run

**Issue:** Only `from <= 0` is rejected. `last.rent` of `0` (or a negative number) passes, and
`historyEvents` accepts any finite number as a price.

**Failing input:** history `{ '2026-10-01': { price: 2000 }, '2026-12-05': { price: 0 } }`, now
2026-12-10. `priceDrop` returns `{ from: 2000, to: 0, amount: 2000, percent: 100 }`, shown as
"Down $2,000 (100%) on Dec 5", and it is counted by `countsSince`.

**Fix:**
```ts
if (!last || last.rent === null || last.rent <= 0 || last.change === null || last.change >= 0)
	return null;
```

### WR-05: `countsSince` counts future-dated events that the badges hide

**Severity:** WARNING
**File:** `packages/core/src/renter/price-badge.ts:95-97`
**Established by:** run

**Issue:** `priceDrop` hides a drop dated after today. `countsSince` uses `latestEpisodeDrop` and
only checks `on > visitDay`, and the delisted branch has the same shape. The missing 30-day limit
is deliberate; the missing upper bound is not covered by that decision and breaks D-08 ("same
rules as the badges").

**Failing input:** drop dated 2026-12-20, now 2026-12-10, last visit 2026-12-01: `priceDrop` is
`null`, `countsSince(...).drops` is `1`. The row says "1 price drop" and no card shows one.

**Fix:** compute `today = now.toISOString().slice(0, 10)` once and require `on <= today` in both
branches.

### WR-06: `foldLine` can split an escape pair across two physical lines

**Severity:** WARNING
**File:** `packages/core/src/agent/ics.ts:44-56`
**Established by:** run

**Issue:** Folding respects code points but not `\,` `\;` `\\` `\n` pairs. A strict parser unfolds
before unescaping, so the file is valid RFC 5545 and nothing can be injected this way. The phase
brief asks that a pair never be split, and importers that unescape per physical line would show a
stray backslash or drop the character.

**Failing input:** a title of `'a'.repeat(n) + ',,,,,,,,'` for some `n` between 50 and 79 produces
a physical line ending in `\` with the next line starting ` ,`. No test covers this.

**Fix:** carry a dangling backslash to the next line.
```ts
if (curBytes + n > limit) {
	const odd = (/\\+$/.exec(cur)?.[0].length ?? 0) % 2 === 1;
	out.push(odd ? cur.slice(0, -1) : cur);
	cur = odd ? '\\' : '';
	curBytes = cur.length;
}
```
Add a test asserting no physical line ends in an odd run of backslashes.

### WR-07: Tests that cannot fail for the reason they state

**Severity:** WARNING
**File:** `apps/web/tests/e2e/renter-saved.spec.ts` (sample-search case), `apps/web/tests/e2e/agent-calendar.spec.ts:160-163`, `apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts`
**Established by:** read

**Issue:**
- "sample searches show no count line even though the fixtures contain drops": the search is saved
  seconds before the assertion, so every drop predates the visit and both counts are 0 with or
  without the `source === 'sample'` gate. Removing the gate would not fail this test. (The SSR
  test in `since-counts.test.ts` does cover the gate.)
- Reset after a download: at `agent-calendar.spec.ts:161-163` the dialog is reopened after a
  ticked download and the test calls `.check()` without first asserting the box is unticked.
  `.check()` is a no-op on a ticked box, so only reset-after-Cancel is proved.
- No test presses "Download file" or the bulk button twice, although commit 7d0d2a5 removed
  `disabled={pending}` on that premise (see WR-01).
- The delisted-count tests are covered under CR-01.

**Fix:** For the sample case, advance the clock past a fixture drop before asserting, or delete
the claim from the title. Add `await expect(detailsBox(page)).not.toBeChecked()` at line 162. Add
a double-click case asserting exactly one `download` event.

## Info

### IN-01: Due date 9999-12-31 writes an invalid DTEND

**File:** `packages/core/src/agent/ics.ts:115`
**Established by:** run
**Issue:** `isIsoDate('9999-12-31')` is true and `addDays` returns year 10000, giving
`DTEND;VALUE=DATE:100000101` (9 digits).
**Fix:** reject a due date whose next day has a five-digit year, in `previewEvents`.

### IN-02: Ids that sanitise to the same string share a UID; one unusable id fails the whole export

**File:** `packages/core/src/agent/ics.ts:72-73`, `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte:157`
**Established by:** run (shared UID); read (consequences)
**Issue:** Task ids `a b` and `ab` both become `ab@tran-real-estate`, so a calendar app merges the
two events and the keyed `{#each ... (ev.uid)}` gets a duplicate key. An id with no usable
character throws and the bulk export shows the generic error. App-made ids are not affected; an
imported or restored row could be.
**Fix:** skip such tasks in `eligibleItems`, or encode disallowed characters instead of deleting
them.

### IN-03: `currentEpisode` assumes newest-first input without saying so

**File:** `packages/core/src/renter/price-badge.ts:28-35`
**Established by:** run
**Issue:** The same events passed oldest-first return a drop where newest-first returns `null`
(drop then rise). Every current caller passes `historyEvents` output, which is newest-first.
**Fix:** state the precondition in the doc comment, or sort by date inside.

### IN-04: The opt-in reset runs in an effect after `open` flips

**File:** `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte:56-58,75`
**Established by:** read
**Issue:** After a ticked export, `includeDetails` stays `true` until the effect runs on the next
open, so the first derivation of `result` for the new dialog can include phone and email. No
visible or downloadable leak was shown; the ordering is fragile.
**Fix:** set `includeDetails = false` in `start()` before `open = true` and drop the effect.

### IN-05: Per-task export reports empty and error states under the bulk button, in bulk wording

**File:** `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte:70-78,110-118`
**Established by:** read
**Issue:** If one task's export fails or is no longer eligible, the message appears far from the
pressed row and says "There are no open tasks of yours to export yet."
**Fix:** a task-specific line, or rely on the announcement alone for the per-task path.

### IN-06: `in` on the snapshot record matches inherited keys

**File:** `apps/web/src/lib/features/renter/saved/saved-searches.ts:179,185`
**Established by:** read
**Issue:** `'constructor' in snap.items` is true. Listing ids are provider strings, so this is
theoretical.
**Fix:** `Object.hasOwn(snap.items, id)`.

### IN-07: `downloadText` revokes the object URL on a 0 ms timer

**File:** `apps/web/src/lib/features/agent/import/csv-export.ts:41`
**Established by:** read
**Issue:** Unchanged by this phase (only the `mime` parameter was added). The URL is always
released, but some browsers have cancelled downloads whose URL is revoked this early.
**Fix:** a longer delay (for example 10 s) if a Safari report ever appears.

### IN-08: Small output oddities

**File:** `packages/core/src/agent/ics.ts:79-84`, `apps/web/tests/e2e/agent-calendar.spec.ts:34-39,97`
**Established by:** run (empty title); read (others)
**Issue:** A title made only of control characters exports as `" (Name)"`; a phone made only of
control characters exports as `"Phone: "` because `trim()` runs before `oneLine`. In the e2e file,
`localDate(0)` is evaluated more than once, so a run that crosses local midnight fails.
**Fix:** test emptiness after `oneLine`; compute `localDate(0)` once per test.

---

_Reviewed: 2026-12-10T23:05:00Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
