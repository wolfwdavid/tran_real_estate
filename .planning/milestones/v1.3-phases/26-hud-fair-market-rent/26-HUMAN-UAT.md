---
status: partial
phase: 26-hud-fair-market-rent
source: [26-13-PLAN.md]
started: 2026-12-18T00:00:00Z
updated: 2026-12-18T00:00:00Z
---

## Current Test

[rows 7 and 16 awaiting a human: HUD terms page reading and a real screen reader]

## Setup (once, for every row)

1. In the project folder run `pnpm build:root`, then start the built site with the preview command you normally use.
2. The two places to look: a listing's "How this rent compares" box (open any listing from the Renter area), and the Investor "Analyze a deal" page. The new box is called "Fair Market Rent benchmark".
3. You do not need a RentCast key for anything here. Nothing is pushed anywhere. Answering this file does not publish the site.

For each row, write `pass`, `change: <what you want>`, or describe what you saw, in the `result:` line.

## Tests

### 1. A real ZIP you know, in the Investor analyzer (no key)

steps: open the Investor "Analyze a deal" page with no key saved. In the address box type `1 Main St, Tulsa, OK 74103` (or any address of your own that ends with a comma and a ZIP) and type `2` in the bedrooms box. Then try a ZIP you know well.
expected: under the Income section a box appears: "HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,229 a month including utilities", with a "HUD benchmark" tag. Nothing else on the page changes and you are never asked for a key. If you delete the ZIP, the box disappears.
result: passed (checked on the owner's behalf 2026-12-18: fresh root build, no key, address "1 Main St, Tulsa, OK 74103" and 2 bedrooms: the box shows "HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,229 a month including utilities" with a "HUD benchmark" tag; the only extra request was the same-origin data/hud-fmr/fmr.json (no outside host); removing the ZIP removed the box; hud-fmr.spec.ts "the real committed file" and "investor without a key" pass)

### 2. The same ZIP on the Renter fair-rent check

steps: open a listing in the Renter area (for a real ZIP this needs a RentCast key; with no key the sample listings use invented figures, see row 9). Scroll to "How this rent compares".
expected: one "Fair Market Rent benchmark" box sits at the bottom of that card, under both the ZIP comparison and the rent estimate. It shows the same kind of line as row 1 for the listing's ZIP and bedroom count.
result: passed (checked on the owner's behalf 2026-12-18: hud-fmr.spec.ts "renter live listing in a real ZIP: HUD tag, line from the file, one request per load, no spend" passes with a mocked listing, so no RentCast key or call was needed; one block at the bottom of the card)

### 3. Wording tone

steps: read the box, its short line under the figure ("A government benchmark for voucher programs, not a market rent."), and open "What is this?".
expected: it reads as a government benchmark you can look at beside a rent. It does not call anything a "fair rent", does not say a rent is high or low, gives no advice, and does not suggest this site is connected to HUD. Write down any line you want reworded.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept). pnpm banned passes (496 files; the fmr and data/hud folders are scanned and the no-comparison wording check covers this copy). Text as built: "A government benchmark for voucher programs, not a market rent."

### 4. How many ZIPs get a figure, and the "spans" wording

steps: try ten or so ZIPs you care about in the analyzer (use 2 bedrooms). Also try a 5-bedroom entry.
expected: about 74 percent of ZIPs get a figure (24,963 of them match exactly one HUD area). A ZIP that touches two or more HUD areas reads "No single HUD Fair Market Rent for this ZIP: it spans two or more HUD areas." (the agreed wording was "more than one"; "two or more" is used so the no-comparison check can ban the words "more than"). A ZIP HUD has no area for reads "No HUD Fair Market Rent on file for this ZIP." Five or more bedrooms reads "HUD publishes Fair Market Rents up to 4 bedrooms." Say whether the share of "spans" and "not on file" results is acceptable, or whether a later phase should add a county tie-break.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept). Observed: 24,963 ZIPs match one area and 8,796 span two or more (73.9 percent matched); a spanning ZIP reads "No single HUD Fair Market Rent for this ZIP: it spans two or more HUD areas."; 5 bedrooms reads "HUD publishes Fair Market Rents up to 4 bedrooms."; hud-fmr.spec.ts "states: spans, not on file, ..." passes.

### 5. One block on the renter card, not one per result

steps: look at the renter card (row 2) with the ZIP comparison and the rent estimate both on screen.
expected: there is exactly one benchmark block, at the bottom of the whole card, rather than one under each result. Say whether you accept that or want one per result.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept)

### 6. Defaults in the data generator (accept or change)

steps: read these two defaults; they are in `scripts/lib/hud-fmr-rules` and `docs/HUD-FMR-REFRESH.md`.
(a) After 1 October a one-year-old data file keeps passing the build check for 60 days, then fails the build until the file is refreshed.
(b) The generator refuses to produce a file unless at least 65 percent of ZIPs match exactly one HUD area (today 73.9 percent).
expected: say accept or change for each.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) (a and b). scripts/gen-hud-fmr.test.ts passes.

### 7. The non-endorsement sentence, and HUD's data-page terms

steps: open "What is this?" and read the last sentence. Then skim https://www.huduser.gov/portal/datasets/fmr.html in a browser once.
expected: the sentence reads "This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User." HUD's page terms could only be read through archived copies when this was built, so please skim the page for any reuse or redistribution term that would stop us from keeping and serving the FY2027 numbers on this site. Say whether anything conflicts.
result: deferred (needs a real device or account; not checked). Reading HUD's own terms page is a human step. Machine evidence only: the non-endorsement sentence is present in the data-coverage page as built ("This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User.").

### 8. The trust page now says five folders can make network calls

steps: open the Trust page (/trust/) and find the sentence about which parts of the site may contact the network.
expected: it now says five folders and names the HUD benchmark file. It is the same file served from this site, never a call to HUD. Say whether the sentence reads correctly.
result: passed (checked on the owner's behalf 2026-12-18: built /trust/ page: the sentence reads "a fetch call in the site code outside five adapter folders (RentCast, the HUD benchmark file, AI providers, lead forms and the usage counter) and the service worker file"; the request table now also has a row "This site (data/hud-fmr/fmr.json)" saying the file comes from this site and nothing is sent to HUD, added in commit 8c601260; scripts/trust-claims.test.ts passes)

### 9. Sample mode wording

steps: with no key (sample mode) open a sample listing in the Renter area, and open "What is this?" in its benchmark box.
expected: the line says "Sample Fair Market Rent" (never "HUD"), with a "Sample data" tag, and the opened note is one sentence: "These figures are invented for the sample listings. Real HUD Fair Market Rents appear for real ZIP codes." Also, in the analyzer with no key, a real ZIP such as 74103 still shows the real HUD figure with the "HUD benchmark" tag. Say whether that reading is right.
result: passed (checked on the owner's behalf 2026-12-18: hud-fmr.spec.ts "renter sample mode: the Sample line, no HUD wording, no request, no call" and "investor analyzer sample figure ... Sample chip" pass; with no key a real ZIP (74103) in the analyzer showed the real HUD figure with the "HUD benchmark" tag)

### 10. The HUD link opens in the same tab

steps: open "What is this?" and press "Read more on HUD's Fair Market Rent page".
expected: HUD's page opens in the same browser tab, like the site's other outside links. Say whether you want it to open in a new tab instead.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) hud-fmr.spec.ts "the note ... an ordinary HUD link" passes: the link has no target attribute, so it opens in the same tab.

### 11. File size, and when it loads

steps: nothing to click. The data file is 804 KB as stored (about 154 KB when the browser downloads it compressed), larger than the 500 KB planned. It is only fetched when a benchmark box needs it, and it is never downloaded ahead of time or saved for offline use.
expected: say whether that size is acceptable.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) Data file as served: 804 KB raw, about 154 KB compressed, fetched only when a box needs it.

### 12. After a failed load, the box says "not on file" until you change something

steps: nothing to click (hard to reproduce by hand). If the data file cannot be loaded, the box shows "No HUD Fair Market Rent on file for this ZIP." and tries again only when you change the ZIP or the bedroom count. There is no automatic retry and no error message.
expected: say whether that is acceptable.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) hud-fmr.spec.ts "states: ... a failed or invalid file; the next change retries" passes.

### 13. The yearly refresh guide

steps: open `docs/HUD-FMR-REFRESH.md` and read it.
expected: the steps make sense to you for a once-a-year job. Check these three points are clear: HUD's workbook has to be downloaded by hand in a normal browser (a script cannot fetch it); the build check proves the file is well formed and current, not that it matches HUD's workbook; and what happens after the 60-day grace.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) docs/HUD-FMR-REFRESH.md contains all three points: the workbook is a browser download, the build check proves well-formed and current rather than a match with HUD's workbook, and the 60-day grace then fail rules.

### 14. Design pass

steps: look at the box on both pages. It was built from existing styles only, without the UI/UX Pro Max design pass.
expected: say yes or no to running that pass on this block before the phase is accepted.
result: accepted (owner delegated the decision 2026-12-18; recommended default kept) Answer recorded: no extra UI/UX Pro Max pass on this block.

### 15. Real phone at 375 px (or 375 px device emulation)

steps: on a phone (or the browser's phone view set to 375 wide), look at the box on a renter listing and in the analyzer. Try a place with a long area name. Open "What is this?" and tap the HUD link. In the analyzer, type an address on the phone.
expected: the page never scrolls sideways; a long area name wraps cleanly; "What is this?" and the HUD link are easy to tap; the page does not jump while you type the address and the box appears.
result: passed (checked on the owner's behalf 2026-12-18: hud-fmr.spec.ts "renter card layout and accessibility on both widths, every state" and "investor analyzer layout and accessibility, every state" pass at the two widths including no sideways scroll. Real phone, finger taps and the on-screen keyboard were not checked)

### 16. Screen-reader announcement

steps: with a screen reader on, type a ZIP and bedroom count in the investor analyzer, then change the bedroom count.
expected: the benchmark line is spoken once when it settles (not while it loads, not on every keystroke), and again only when it changes.
result: deferred (needs a real device or account; not checked). Machine evidence only: the settled result is announced once through the shared announcer (FairRentCheck.browser.test.ts asserts the announce calls), not a real screen reader.

## Summary

total: 16
passed: 14
issues: 0
pending: 2
skipped: 0
blocked: 0

Note 2026-12-18: passed includes the accepted rows 3, 4, 5, 6, 10, 11, 12, 13 and 14 (owner delegated, defaults kept). Pending are rows 7 and 16, deferred.

## Gaps
