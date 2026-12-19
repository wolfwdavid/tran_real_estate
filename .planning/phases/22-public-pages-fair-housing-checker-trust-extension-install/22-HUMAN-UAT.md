---
status: partial
phase: 22-public-pages-fair-housing-checker-trust-extension-install
source: [22-VERIFICATION.md]
started: 2026-12-09T21:04:19Z
updated: 2026-12-18T00:00:00Z
---

## Current Test

[test 2 awaiting owner: needs a real release zip and a real Chrome and Edge]

## Tests

### 1. Look at the three pages in a real browser
expected: /tools/fair-housing-checker/, /trust/ and /extension/ lay out cleanly in light and dark at 375 and 1280 widths; the 235x32 Edge image is not blurred or oversized; the mix of dark Edge and light Chrome screenshots is acceptable
result: passed (owner approved 2026-12-10 on the local dev server)

### 2. Follow the install steps on live Chrome and Edge
expected: the written load-unpacked steps on /extension/ work as written with a real release zip, and each screenshot matches the step beside it
result: deferred (needs a real device or account; not checked)

### 3. Trust page evidence links after pushing
expected: every evidence link on /trust/ opens the cited file on GitHub (they point at main and return 404 until these commits are pushed)
result: passed (2026-12-10 after the push at 394ac23: the live page carries 15 evidence links and each returned HTTP 200 from GitHub; checked by script at the owner's request)

## Summary

total: 3
passed: 2
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps
