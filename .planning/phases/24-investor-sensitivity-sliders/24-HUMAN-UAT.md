---
status: partial
phase: 24-investor-sensitivity-sliders
source: [24-07-PLAN.md]
started: 2026-12-13T00:00:00Z
updated: 2026-12-13T00:00:00Z
---

## Current Test

[test 1 awaiting owner]

## Setup (once, for every test)

Run `pnpm build:root`, then `pnpm --filter web preview` (or the preview command you normally use) and open `/investor/analyze/`. Press "Try a sample deal" so the page has numbers. The panel is the section under Results called "Test rent, rate and vacancy". Nothing in it changes your saved deal until you press "Apply to deal".

## Tests

### 1. Collapsed row at 1280x900: is it easy enough to find?
expected: FACT first. On first load at 1280x900 the "Test rent, rate and vacancy" row is BELOW the fold: the results column starts around y=430 and is about 852 px tall, so the row sits near its bottom, off screen. After the page scrolls about 400 px the row pins to the bottom edge of the results column and stays there while you keep scrolling. Press the row: it opens and its top is in view. Close it: it returns to the bottom edge. Decide: accept this, or ask for a change (for example moving the row above the results figures, or adding a link near the results heading).
result: [pending]

### 2. Phone feel (real phone, or device emulation at 375 px)
expected: drag each of the three sliders and type in each of the three number boxes. The slider thumb is easy to hit with a finger, the page does not scroll sideways, and the numbers in the table update as you drag.
result: [pending]

### 3. Wording tone
expected: read each of these and judge that they read as numbers, not advice: the note under the table ("not saved" note), the four break-even lines, the DSCR sentence ("DSCR is 1.0 at the same rent where cash flow is zero"), and each disabled reason. To see the disabled reasons: switch financing to cash; clear the interest rate; set vacancy to dollars. Also say whether the DSCR sentence reads as helpful rather than repetitive.
result: [pending]

### 4. The "Saved deal" column heading on an unsaved or sample analysis
expected: with the sample deal (never saved) the table heading still reads "Saved deal". It means the numbers currently in the form. Answer yes if that wording is acceptable, or give the wording you want.
result: [pending]

### 5. Apply, Undo, and the memo staying on the saved figures
expected: move rent and vacancy, press "Apply to deal". The form shows the new values, an "Applied to deal: ..." line appears under the buttons, and "Undo" puts the old values back (there is no timed toast; confirm the inline line is acceptable). Then save the sample, move the sliders again, and confirm "Unsaved changes" never appears while dragging. Open "Draft a memo" while the sliders are moved and confirm the memo still shows the SAVED figures, not the what-if ones.
result: [pending]

### 6. Layout at 375 and 1280 wide (and 320 if convenient)
expected: with the panel open, no horizontal scroll and nothing clipped at 375 and at 1280 (and 320). The two buttons ("Apply to deal" and "Reset sliders") may wrap onto two lines.
result: [pending]
w375: [pending]
w1280: [pending]
w320: [pending: optional]

### 7. Choices made in the code review fix: accept each or ask for a change
expected: for each item say "accept" or describe the change you want.
- (a) The "Applied to deal ... Undo" line disappears on ANY change to the deal after Apply, including a field Apply did not write, such as a price autofill.
- (b) Typing a negative number in a box gets the message "not a number" rather than being pulled back to the lower limit.
- (c) Switching the deal to all cash and back discards a what-if rate, and switching the vacancy line to dollars and back discards a what-if vacancy.
- (d) Three pieces of wording that were not in the approved wording list: "Nothing to undo: those fields were changed since.", "Apply undone.", and "Not available" as a break-even reason.
result: [pending]
a: [pending]
b: [pending]
c: [pending]
d: [pending]

### 8. Your own numbers
expected: enter a deal you know well. The cash flow shown at +0% (sliders at centre) equals what your own spreadsheet gives for the same deal.
result: [pending]

### 9. Screen reader spot check (optional)
expected: with a screen reader on, move a slider, then press "Apply to deal". The announcement you hear after pressing Apply is the Apply message (not the earlier what-if figures).
result: [pending: optional]

## Summary

total: 9
passed: 0
issues: 0
pending: 9
skipped: 0
blocked: 0

## Gaps
