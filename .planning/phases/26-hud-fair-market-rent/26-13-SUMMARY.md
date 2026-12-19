---
phase: 26-hud-fair-market-rent
plan: 13
subsystem: hud-fmr
tags: [gates, validation, uat, csp, mutation-m28]
requires: [26-12]
provides: [phase gate record, M28 evidence, owner UAT record]
affects: []
requirements: [DATA-06, DATA-07, DATA-08, DATA-09]
requirements-completed: [DATA-06, DATA-07, DATA-08, DATA-09]
key-files:
  created:
    - .planning/phases/26-hud-fair-market-rent/26-HUMAN-UAT.md
  modified:
    - .planning/phases/26-hud-fair-market-rent/26-VALIDATION.md
    - apps/web/tests/e2e/routes.ts
decisions:
  - "Owner UAT delegated 2026-12-18: decisions kept at the recommended defaults; machine-checkable rows run on the owner's behalf; reading HUD's terms page and a real screen reader are deferred."
metrics:
  tasks: 2
  completed: 2026-12-18
---

# Phase 26 Plan 13: Phase gate, CSP oracle proof and owner UAT Summary

The whole phase gate passed on fresh builds, the CSP host oracle was shown to be unchanged and to reject an added HUD host (M28), and the owner UAT is closed with two rows deferred. The deferred rows are open debt, not passes.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1a | Allow the HUD User data page host in the external link allowlist | dd131169 |
| 1 | Gate run and the owner UAT file | 083df224 |
| 2 | Owner UAT (delegated, see below) | this close-out |

## Post-checkpoint commits

- Verification, security and review reports: 8370d825, ea7a5c8b, 4060c690, 2fcd9504.
- Review fixes: acbf8401 (file check rejects what the web loader rejects), 18cb341e (xlsx column, row and cell caps), 25915dda (duplicate zip entry names, size and corruption guard tests), 503e1eac (loading state on retry), 8ea0efb7 (data-coverage wording for ZIPs without a single figure).
- Announcement: 1b34e2a5 (settled results announced politely, WR-05), with the validation record e6db7140 and the full gate re-run 90ec8a66.
- Audit warning fixes: 8c601260 (W1: trust and privacy pages list the same-origin HUD file request), c4ef197b (W4: data-coverage page says the HUD line needs a connection the first time), 0f420e76 (W3: README and audience pages describe the v1.3 features), and 6ef19fbd (calendar dialog containment, a Phase 23 fix found in the same pass).

## Gate evidence (26-VALIDATION.md)

First run (2026-12-18): check 0 errors, lint (one pre-existing warning), banned, ui:guard, test:unit (429 files, 8706 tests), three fresh builds, csp, seo, budget, Playwright root 1340 of 1341 (the one failure was the external-host allowlist, fixed in dd131169), sub 1320 passed with 16 skipped by design and the same single failure, configured 56, smoke:local 130 x3, audit:deps clean, guard, fixtures:check, hygiene, secrets canary and scan, lint:workflows, ext:build, ext:assert, ext:test:browser (13), ext:e2e (7).

Re-run after the announcement change (HEAD e6db7140): test:unit 429 files, 8723 tests; Playwright root 1341 passed, sub 1321 passed with 16 skipped by design, configured 56 passed; all other commands exit 0 as above.

## M28: CSP host oracle

Adding the HUD host to `connect-src` in `apps/web/src/lib/csp-policy.js` left `scripts/provider-hosts.test.ts` green (7 of 7) and made `csp:assert` fail on all 49 pages ("CSP assertion failed (49)", each page showing `https://www.huduser.gov` in `connect-src`). Reverted with `git checkout --`. `git diff 6a8cd4fd..HEAD` over `csp-policy.js`, `assert-csp.mjs` and `provider-hosts.test.ts` is empty, so the HUD data path adds no host; the figures come from a same-origin file.

Note on provenance: the M28 result was written in the close-out brief but was not present in 26-VALIDATION.md; it was re-run on 2026-12-18 during the close-out and the output above is from that run (also appended to 26-VALIDATION.md).

Other mutations M1 to M27 and X1 to X4 have observed failing outputs in the SUMMARYs of plans 01 to 12.

## Owner UAT outcome (26-HUMAN-UAT.md, 16 rows)

The owner delegated the UAT on 2026-12-18. Result: 14 passed or accepted, 2 deferred.

- Passed (checked on the owner's behalf by script or spec): rows 1, 2, 8, 9, 15. Row 15 was checked with 375 px emulation, not a real phone.
- Accepted on delegation, recommended default kept: rows 3, 4, 5, 6, 10, 11, 12, 13, 14. Row 4 default: 24,963 ZIPs match one area, 8,796 span two or more (73.9 percent matched).
- Deferred, still open: row 7 (reading HUD's own data-page terms in a browser; HUD pages are blocked for scripts) and row 16 (a real screen reader announcing the settled result).

## Deviations from Plan

- Task 2 was not a live owner session: it was delegated, as above.
- The plan expected `fmr.json` near 500 KB; it is 804 KB raw (about 154 KB compressed, fetched only when needed). Accepted in row 11.

## Known Stubs

None.

## Self-Check: PASSED

26-HUMAN-UAT.md and 26-VALIDATION.md exist; commits dd131169, 083df224, 1b34e2a5, 8c601260, c4ef197b, 0f420e76 present.
