---
status: partial
phase: 23-renter-price-badges-agent-calendar-export
source: [23-07-PLAN.md]
started: 2026-12-10T23:00:00Z
updated: 2026-12-11T00:00:00Z
---

## Current Test

[test 1 awaiting owner]

## Tests

### 1. Import the calendar file into three calendar apps, then import it again
expected: download the file from /agent/today/ (Download a calendar file). Import it into Google Calendar, Apple Calendar and Outlook. All-day events land on the right day (an overdue task on its stored date). Then import the same file again twice more: once after ticking "Include phone and email", and once after changing a contact's name. Count the events per app after each re-import and record whether the app updated the existing events or made duplicates.
result: [pending]
google_calendar: [pending: updated | duplicated]
apple_calendar: [pending: updated | duplicated]
outlook: [pending: updated | duplicated]

### 2. Download on iOS Safari and on Android
expected: the .ics download is handed to the calendar app or saved as a file, and is not shown as raw text in the browser.
result: [pending]
ios_safari: [pending]
android: [pending]

### 3. Read both badge hedges next to a real shortlisted listing
expected: the price-drop and no-longer-listed badges, and their hedging words, read as honest and calm rather than alarming or certain. Judge the tone.
result: [pending]

### 4. Layout at 375 and 1280 wide (single light theme only)
expected: the badges (search card, shortlist card, listing header), the saved-search count line, and the calendar dialog (event list, checkbox, file contents, footer buttons) lay out cleanly at 375 and at 1280 wide, with no horizontal scroll and nothing clipped.
result: [pending]

### 5. Confirm the flagged defaults (D-28)
expected: you accept each default, or name the one you want changed.
- Day 30 is inclusive, and a drop counts only when it is strictly after the visit day.
- Sample rows omit the "as of" stamp. RENT-09 literally asks for the stamp; the one-line flip is `ASOF_ON_SAMPLE_ROWS` in `packages/core/src/renter/price-badge.ts` (currently false).
- The drop badge is hidden once the episode ended in a delisting (D-26). One-line change in `priceBadgeState` in the same file.
- The saved-search "no longer listed" drop count has no 30-day limit.
result: pass (owner accepted all four defaults, 2026-12-11)

### 6. Confirm the calendar wording
expected: the dialog sentence "Importing the same file again updates these events in most calendar apps" matches what test 1 found, and the file title including the contact's name (D-16, D-27) is acceptable.
result: [pending]

### 7. Know that the saved-search "no longer listed" count will rarely be non-zero
expected: you accept this. The search asks for Active listings only, and only shortlisted listings can be counted as no longer listed, so the number is usually 0.
result: pass (owner accepted, 2026-12-11)

### 8. Live payload check (spends one RentCast call of the 50 free)
expected: run ONE live search with a real RentCast key. Check whether the result cards and the saved-search row show a price drop wherever a listing has history, and record whether the live search payload carries a per-listing `history` field at all. If it does not, the drop badge and the drop count never appear on live results and you decide the follow-up.
result: [pending]
payload_has_history: [pending: yes | no]

### 9. Confirm what "from this search" means for the no-longer-listed count
expected: after the code review fix (c1f957b), a shortlisted listing counts toward a saved search when the listing, as it was when shortlisted, is in that search's location (same ZIP, or same city and state) and matched its filters. It no longer has to appear in the search's latest results, because an active-only search drops a delisted listing. The count still needs stored evidence, which in practice arrives when the renter presses Refresh on the listing's detail page. The owner accepts this rule, or asks for the count to be cut.
result: pass (owner accepted the rule, 2026-12-11)

## Summary

total: 9
passed: 3
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
