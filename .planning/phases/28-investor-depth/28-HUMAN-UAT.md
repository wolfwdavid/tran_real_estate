---
status: deferred
phase: 28-investor-depth
source: [28-VERIFICATION.md]
started: 2026-12-21T19:10:00-05:00
updated: 2026-12-24T09:00:00-05:00
---

## Current Test

[none; two rows deferred by the owner]

## Tests

### 1. Screen-reader pass of the rate and rent grid
expected: On /investor/analyze/ with a saved deal, open "Rate and rent grid". NVDA, JAWS or VoiceOver announces the table caption, the column (rent) and row (rate) headers for each cell, and the word "Saved" on the saved row, column and cell. Flagged cells are announced with their text ("below $0", "below 1.0").
result: skipped (deferred by the owner on 2026-12-24; not a pass, still to be done on a real screen reader / real printers)

### 2. Paper or PDF print of the portfolio summary in Chrome, Safari and Firefox
expected: From /investor/portfolio/, "Print summary" then Print. The sheet shows the date, totals and the not-advice disclaimer; no property row splits across pages; the table header repeats on each page. With "Hide addresses" ticked, rows read "Property N" and lease rows read "Property N, Unit N", with no name, address or typed unit label anywhere. A print from sample data shows the "Sample data" banner.
result: skipped (deferred by the owner on 2026-12-24; not a pass, still to be done on a real screen reader / real printers)

### 3. Grid beside the sticky results column at 1024 px and wider
expected: At 1024 px and 1280 px wide, the open grid sits full width below the two-column block and neither overlaps nor is covered by the sticky results column while scrolling.
result: passed (automated, not by eye: sensitivity-grid.spec.ts "at 1024/1280 the open grid sits below the two-column block, clear of the results column")

### 4. Saved column re-centres after a metric round trip at 375 px
expected: At 375 px wide, with a deal where one figure is not available (for example an all-cash deal for DSCR), switch to that figure and back. The saved column is centred in the scroll region again, not scrolled to the left edge.
result: passed (automated, not by eye: sensitivity-grid.spec.ts "saved column is centred again after a figure with no value and back, at 375"; failed when the fix was reverted, passes on the real code)

### 5. Reason text when a figure is not available
expected: For a deal where cash-on-cash or DSCR cannot be computed, picking that figure shows a plain reason sentence in place of the table, with no empty table and no advice wording.
result: passed (automated, not by eye: sensitivity-grid.spec.ts asserts the reason sentence and that no table or scroll region is rendered; wording is swept by grid-copy.test.ts)

## Summary

total: 5
passed: 3
issues: 0
pending: 0
skipped: 2
blocked: 0

## Gaps
