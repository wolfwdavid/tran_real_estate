---
phase: 23-renter-price-badges-agent-calendar-export
verified: 2026-12-10T23:59:00Z
status: human_needed
score: 4/4 roadmap truths verified in code at HEAD (eb4b2ab); 9 owner checks pending
re_verification: false
gaps: []
human_verification:
  - test: "UAT rows 1-9 in 23-HUMAN-UAT.md (calendar-app import and re-import, iOS/Android download, badge tone, 375/1280 layout, flagged defaults, calendar wording, rare non-zero drop count, live payload history, saved-search count rule)"
    expected: "Owner confirms or asks for changes"
    why_human: "Needs real calendar apps, devices, a live RentCast call and owner decisions"
---

# Phase 23 Verification

**Goal:** Renters see honest price-change and delisting evidence on listings they already hold, and agents can move follow-up tasks into their own calendar.
**Status:** human_needed. Code-side must-haves hold at HEAD; nothing in 23-HUMAN-UAT.md is checked.

## Roadmap success criteria

| # | Truth | Verdict | Evidence |
|---|-------|---------|----------|
| 1 | "Price dropped" badge with amount, percent, date, "as of" stamp; 0 RentCast calls | VERIFIED (stamp only on live rows) | `packages/core/src/renter/price-badge.ts:37-61` (current-episode drop, 1% floor, 30-day window, rejects non-positive/non-finite rent); `PriceDropBadge.svelte:28-31` renders amount, percent, date and the stamp when `showAsOf`; wired in `ListingCard.svelte:109,205`, `ShortlistCard.svelte:136,217`, `ListingHeader.svelte:29,62`. Pure derivation from stored `history`, no fetch. |
| 2 | "No longer listed" only from stored delisted event or inactive status, never from absence from a search | VERIFIED | `price-badge.ts:63-74` needs `listingStatus(...)==='gone'` or a `delisted` event in the current episode; `DelistedBadge.svelte` mounted only in `ShortlistCard.svelte:210` and `ListingHeader.svelte:59`, never on search cards. `saved-searches.ts:176-216` header comment and code use no snapshot-absence input. |
| 3 | Export one or all open tasks to .ics, all-day events, re-import updates not duplicates | VERIFIED in code, import behaviour unverified | `ics.ts:97-128`: `DTSTART/DTEND;VALUE=DATE`, stable `UID:<taskId>@tran-real-estate` (`ics.ts:87`), SEQUENCE = export minute so later exports supersede, CRLF + 75-octet folding. Bulk button `CalendarExport.svelte`, per-task button `TaskRow.svelte:112-122` wired through `TodayQueue.svelte:116,128`. |
| 4 | Preview before download; contacts absent unless opt-in | VERIFIED | Preview and file come from one input (`calendar-export.ts:60-66`); `save()` is the only download path (`CalendarExport.svelte:88-94`); phone/email added only when `includeDetails` (`ics.ts:82-85`), box resets on open (`CalendarExport.svelte:57`). Allow-list in `eligibleItems` (`calendar-export.ts:31-45`). |

## Requirements coverage

| ID | Verdict | Evidence |
|----|---------|----------|
| RENT-09 | SATISFIED for live (RentCast) rows; sample rows omit the "as of" stamp | `price-badge.ts:10-14`: `ASOF_ON_SAMPLE_ROWS = false`, `showAsOf` returns true for `rentcast`. Live rows show "(as of <date>)" (`PriceDropBadge.svelte:30`). Sample rows show no stamp. One-line flip: `price-badge.ts:11` set `ASOF_ON_SAMPLE_ROWS` to true. Owner decision pending (UAT 5). |
| RENT-10 | SATISFIED | `price-badge.ts:63-74`; shortlist and detail only; evidence line with date or "Marked inactive" (`DelistedBadge.svelte:68-73`). Saved listings = shortlist rows; search cards intentionally have no such badge. |
| RENT-11 | SATISFIED as built (rule pending owner, UAT 9) | `saved-searches.ts:180-216` -> `countsSince` (`price-badge.ts:85-112`) -> `SavedSearchRow.svelte:52` via `sinceCountsText` (`copy/provenance.ts:65-75`). Peeks and local storage only, 0 calls. Delisted rows count by stored shortlist row in location and matching filters (CR-01 fix). |
| AGT-08 | SATISFIED in code | `ics.ts`, `calendar-export.ts`, `CalendarExport.svelte`, `TaskRow.svelte:112`. Real calendar import is human-only. |
| AGT-09 | SATISFIED | See criterion 4. |

All five IDs appear in the plans' frontmatter and in REQUIREMENTS.md (lines 12-14, 29-30, traceability 110-114); no orphans. Requirements left Pending, not marked complete.

## Flagged defaults (built as described, not gaps)

Day 30 inclusive (`price-badge.ts:60`); counts strictly after the visit day and not in the future (`:101`); saved-search drop count has no 30-day limit (`:99`); drop badge hidden once the episode ended in a delisting (`:82`, D-26).

## Checks run in this verification

- `packages/core`: `price-badge.test.ts`, `ics.test.ts` -> 64 passed.
- `apps/web`: `saved-searches.test.ts`, `price-badges.test.ts`, `calendar-export.test.ts`, `since-counts.test.ts` -> 66 passed.
- Debt-marker grep (TBD/FIXME/XXX) over the phase source files: none.
- Review fixes present in HEAD code: CR-01 (`saved-searches.ts:190-213`), WR-03 `countDrop` (`price-badge.ts:90,105`), WR-04 non-positive rent (`:45`), WR-05 future dates (`:101`), WR-06 escape-pair folding (`ics.ts:48-52`), WR-02 single-row status (`ShortlistCard.svelte:122-137`), WR-01 double download guard (`CalendarExport.svelte:88-90`), 9999-12-31 refusal (`ics.ts:74`).

## Not checked / not run

Full unit suite, full e2e suite, `configured` e2e project, and `sub` e2e after the fixes were not run. Gate results listed by the orchestrator (builds, budget, csp, seo, smoke:local, banned, guard, fixtures, hygiene, secrets, audit) were not re-run here. Browser-component and e2e specs were not re-run here. Not verifiable without the owner: real calendar import/re-import, iOS/Android download, badge tone, layout at 375/1280, and whether live RentCast payloads carry per-listing `history` (if not, the drop badge and drop count never appear on live results; UAT 8).

## Gaps

None found.

## UAT outcome (2026-12-18)

The owner delegated the UAT on 2026-12-18. Of 9 rows in 23-HUMAN-UAT.md: 5 passed or accepted (rows 3, 4, 5, 7, 9; row 3 accepted on delegation, row 4 checked by script on the owner's behalf), 4 deferred because they need a real device or account (rows 1, 2, 6, 8: calendar-app import and re-import, iOS and Android download, calendar wording, one live RentCast call for the `history` field). Status stays `human_needed` for the four deferred rows; they are carried as open debt, not as passes.
