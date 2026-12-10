---
status: partial
phase: 22-public-pages-fair-housing-checker-trust-extension-install
source: [22-VERIFICATION.md]
started: 2026-12-09T21:04:19Z
updated: 2026-12-10T18:40:00Z
---

## Current Test

[tests 2 and 3 awaiting owner; test 3 needs the push first]

## Tests

### 1. Look at the three pages in a real browser
expected: /tools/fair-housing-checker/, /trust/ and /extension/ lay out cleanly in light and dark at 375 and 1280 widths; the 235x32 Edge image is not blurred or oversized; the mix of dark Edge and light Chrome screenshots is acceptable
result: passed (owner approved 2026-12-10 on the local dev server)

### 2. Follow the install steps on live Chrome and Edge
expected: the written load-unpacked steps on /extension/ work as written with a real release zip, and each screenshot matches the step beside it
result: [pending]

### 3. Trust page evidence links after pushing
expected: every evidence link on /trust/ opens the cited file on GitHub (they point at main and return 404 until these commits are pushed)
result: [pending]

## Summary

total: 3
passed: 1
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps
