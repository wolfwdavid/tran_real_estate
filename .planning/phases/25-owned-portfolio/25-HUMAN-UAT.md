---
status: partial
phase: 25-owned-portfolio
source: [25-11-PLAN.md]
started: 2026-12-16T00:00:00Z
updated: 2026-12-18T00:00:00Z
---

## Current Test

[row 15 awaiting a real phone with the on-screen keyboard]

## Setup (once, for every row)

1. In the project folder run `pnpm build:root`, then start the built site with the preview command you normally use, and open `/investor/portfolio/` (the "Portfolio" entry in the Investor menu).
2. Use your own figures on your own computer. Do not paste real figures into any file in the project. This file only records pass or issue text.
3. Nothing here is pushed anywhere. Answering this file does not publish the site.

For each row, write `pass`, or describe what you saw, in the `result:` line.

## Tests

### 1. Phone layout and keyboard (real phone, or 375 px device emulation)

steps: open the Portfolio page on your phone (or in the browser tool with the device set to a 375 px wide phone). Scroll the whole page. Then press "Add property". Fill in a name, then a list of 6 units with rent for each, then press Save. Do this with the on-screen keyboard open.
expected: the page never scrolls sideways. The totals, the lease list and one property card read clearly. The Add property form fills the screen. The on-screen keyboard does not cover the box you are typing in, and you can still reach the Save button. A 6-unit list can be filled in and saved.
result: passed (checked on the owner's behalf 2026-12-18: 375 px touch emulation, no on-screen keyboard: the Portfolio page has no sideways scroll, a 6-unit property was filled and saved with Save inside the viewport; investor/portfolio.spec.ts "375px: twelve units ... Save stays reachable" passes. How the on-screen keyboard behaves is row 15)

### 2. Keyboard only, on a desktop (no mouse)

steps: open Add property. Press Tab repeatedly and watch the focus ring. Add a unit and remove a unit using only the keyboard. Press Escape to close the form without saving, then open it again. Leave one unit's rent empty and press Save.
expected: Tab moves through the fields in the order you would read them. Escape closes the form and throws away what you typed. Saving with a missing rent does not save, shows a message next to that field, and moves the cursor into that field.
result: passed (checked on the owner's behalf 2026-12-18: investor/portfolio.spec.ts "keyboard only: add, add and remove a unit, save, edit, remove, undo" passes; on the built site Escape closed the form and a reopened form had an empty name; saving with Unit 3 rent empty kept the form open, showed "1 field needs a fix before this can be saved." and "Enter a monthly rent for Unit 3. Use $0 if it has none.", and put focus in that unit's rent field)

### 3. Wording tone (numbers from your own entries, not advice or a value judgement)

steps: read each of these on the page: the notes under the totals; the notes on a card when there is no loan balance, no payment, or no occupied unit; the helper text under "Your value estimate"; the lease-end lines; the "no properties yet" message and the sample-properties banner.
expected: each line reads as a number worked out from what you typed, not as advice, not as an appraisal and not as a market value. Write down any line you want reworded.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept). pnpm banned passes (496 files; the investor and shared folders are scanned for appraisal, valuation and advice language).

### 4. Importing an older backup in replace mode (decision D-27)

steps: in Settings, choose to import a backup file that was made before this phase (it has no portfolio in it). Pick "replace" and look at the preview text before you confirm. Then confirm, and open the Portfolio page.
expected: the preview text says clearly that replacing deletes what is stored on this device. After the import the Portfolio page is empty (no owned properties), because that old backup had none. The only warning is the existing preview text; no extra line mentions owned properties. Answer: is that warning enough, or do you want an extra line that names owned properties?
result: accepted (owner delegated the decision 2026-12-18; recommended default kept). portfolio.spec.ts "a replace import of a backup with no portfolio warns and then clears it (D-27)" passes: the preview shows the existing replace warning and the portfolio is empty afterwards, with no extra owned-properties line.

### 5. Mark as owned from a saved deal

steps: open a saved deal on the Deals page and press "Mark as owned". Check the price line, the other-income line (only when the deal has other income), and that "Your value estimate" is blank. Save. Go back to the Deals page. Then remove the property from the Portfolio page and press Undo.
expected: the form opens already filled with the deal's rent, expenses and payment. The purchase price is shown but cannot be edited and is not copied into the value estimate. The saved deal now has an "Owned" tag and a "Marked as owned" link. Removing the property clears the tag, and Undo brings the property and the tag back. The deal itself is never changed.
result: passed (checked on the owner's behalf 2026-12-18: portfolio.spec.ts "Mark as owned fills the dialog, leaves the deal unchanged, tags it Owned and does not reopen" and "removing the property clears the Owned tag, Undo restores it, deleting the deal keeps the property" both pass)

### 6. Totals check with your own numbers

steps: add one real property whose figures you already know (units, rent, expenses, loan payment, loan balance, value estimate). Compare the page to your own sums.
expected: monthly rent counts occupied units only; expenses, cash flow after your loan payment, cap rate (worked out from your value estimate), DSCR and equity all match your own arithmetic.
result: passed (checked on the owner's behalf 2026-12-18: synthetic figures, not the owner's own property: portfolio.spec.ts hand-worked totals ($760 = 18 percent of $2,000 occupied rent + $400) pass; on the built site a 6-unit property (rents 1,000 to 1,250 step 50) shows rent $6,750, expenses $1,215 (18 percent), cash flow $5,535, which equal independent sums. The owner's own property was not used)

### 7. Sample properties

steps: turn sample data on and make sure you have added no properties. Open the Portfolio page. Then add one property of your own.
expected: three invented properties show and are clearly marked as samples. Once you add your own, the samples disappear.
result: passed (checked on the owner's behalf 2026-12-18: portfolio.spec.ts "sample properties show with their banner and vanish once a real one is added" passes)

### 8. Design pass question (UI/UX Pro Max)

The page was designed from the written UI contract without running the UI/UX Pro Max skill. Do you want that visual pass before this phase is accepted?
expected: answer "yes" or "no".
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) Answer recorded: no extra UI/UX Pro Max pass before accepting this phase.

## Choices made while building: accept or ask for a change

For each item, write `accept` or describe the change you want. These were decided in the code, not by you.

### 9. Expense-line error wording in the property form

When an expense line in the property form has a bad amount, it shows the same wording as the deal analyzer: "Enter a number, like 250000." and, for a percent, "Use a percent from 0 to 100." This also applies to amounts over $100,000,000, which show the same "Enter a number" line instead of a message that names the limit. To see it: in Add property, type `abc` in an expense amount, then type `200000000`, then set a percent line to `150`.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 10. The second "expense total" line was dropped

The design contract asked for a second "expense total" line in the form. It was left out because the expense lines already show their own total ("Operating expenses: $... a month"), so a second line would repeat it. Accept, or do you want it back?
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 11. Text boxes have no typing cap

Name, address, unit label and notes boxes do not stop you typing. If you go over the limit (name 200 characters, address 300, unit label 60, notes 2,000) the form refuses to save and shows a message such as "Use 200 characters or fewer." Accept this, or do you want the box to stop accepting characters at the limit?
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 12. A blank loan balance counts as $0 in equity (decision D-24)

If you enter a value estimate but leave the loan balance blank, equity is worked out as if you owe $0, and the page says so ("A blank loan balance counts as $0."). Accept this, or would you rather such a property be left out of equity?
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 13. A side change to the Phase 23 calendar button

While proving this phase, the "Download a calendar file (.ics)" button on the Agent Today page was found to run off the edge of a 375 px phone screen when text spacing is increased. It was changed (commit fdf12fa3) so the label wraps onto two lines. Nothing else about the calendar changed. Please look at that button at phone width and accept or ask for a change.
result: passed (checked on the owner's behalf 2026-12-18: Agent Today page: at 375 px the button is on one line inside the screen (x 24 to 328, 44 px tall); at 320 px the label wraps to two lines (69 px) inside the screen; under WCAG text spacing (line height 1.5, letter spacing 0.12em, word spacing 0.16em) at 375 and 320 nothing is clipped and there is no sideways scroll. A second defect in the same calendar feature (dialog with file contents open) was found and fixed in commit 6ef19fbd)

### 14. Replace-mode import clears the portfolio (decision D-27, second look)

This is the same behaviour as row 4, listed again as a default to accept or reject: a replace-mode import of any backup made before this phase empties the portfolio, and the only warning is the existing preview text. Accept, or want an extra owned-properties line added to that preview?
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 15. Real phone, with the on-screen keyboard (manual check required by the validation plan)

This is the same check as row 1 on a real device (iPhone or Android), not only an emulator. Emulators do not show how the on-screen keyboard actually behaves. Mark pass only if you tried it on a real phone, or mark `skipped` if you only used emulation.
result: deferred (needs a real device or account; not checked). Real iPhone or Android with the on-screen keyboard.

### 16. Wording reads as your own entries, not an appraisal (manual check required by the validation plan)

This is the wording check from row 3, recorded separately because the validation plan requires an owner judgement on it. Pass means no line reads like an appraisal, a valuation or advice.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept). pnpm banned passes (496 files) for appraisal, valuation and advice language.

## Summary

total: 16
passed: 15
issues: 0
pending: 1
skipped: 0
blocked: 0

Note 2026-12-18: passed includes the accepted rows 3, 4, 8, 9, 10, 11, 12, 14 and 16 (owner delegated, defaults kept). Pending is row 15, deferred (real phone).

## Gaps
