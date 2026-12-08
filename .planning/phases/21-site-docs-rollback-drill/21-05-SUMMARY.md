---
phase: 21-site-docs-rollback-drill
plan: 05
subsystem: site-docs-rollback-drill
tags: [push, ci, live-smoke, privacy, extension, retention]
requires: [21-01, 21-02, 21-03, 21-04]
provides:
  - Deploy D1 on the live site at 4ee9176 (ci 48185498606, deploy job 147914490814, live-smoke 48189896957)
  - A Pages artifact for D1 that expires 2026-12-15 (7-day retention observed)
affects: [21-06, 21-07]
key-files:
  created: []
  modified: []
key-decisions:
  - "D1 for the rollback drill is 4ee9176"
requirements-completed: []
completed: 2026-12-08
---

# Phase 21 Plan 05: push 1 Summary

Push 1 (`b79fc02..4ee9176`, owner-approved) is live and green on the first run: the privacy contact
link, the extension Releases links and the 7-day Pages artifact retention are deployed.

## Pre-push proof (at 4ee9176, run by the orchestrator)

- `pnpm audit:deps`: no known vulnerabilities
- `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm guard`, `pnpm ui:guard`, `pnpm fixtures:check`,
  `pnpm lint:workflows`, `pnpm secrets:scan`: exit 0
- `pnpm hygiene:commits`: 1637 commits scanned, 0 with assistant attribution
- `pnpm test:unit`: 381 files, 7642 tests passed; no `configLoader` warning in the log
- `pnpm build:root`, `build:sub`, `build:configured`: exit 0
- `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert`: exit 0
- `pnpm smoke:local`: 119 passed on each of the three targets
- Playwright, project `root` (routing, layout, marketing, a11y, disclaimers, feedback,
  privacy-shared-origin, budget-transfer): 597 passed
- Playwright, project `sub` (routing): 4 passed
- Playwright, project `configured` (budget-transfer.configured, feedback.configured): 29 passed
- Not run locally: the full E2E suite and the extension E2E (CI ran them)

## Delivery

| Item | Value |
|------|-------|
| Push | `b79fc02..4ee9176` |
| `ci` | 48185498606: success on `hygiene`, all three `quality` legs and `deploy` |
| Deploy job id | 147914490814 |
| Chained live-smoke | 48189896957: success, 84 passed, no 429, not superseded |
| Live `_app/version.json` | `4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a` |
| Pages artifact | `github-pages`, created 2026-12-08T23:46:15Z, expires 2026-12-15T23:46:13Z |

## Live checks

- The live privacy page links `https://github.com/wolfwdavid/tran_real_estate/issues` in the Contact
  section, and "before public launch" no longer appears on it (DOCS-01).
- The live privacy page links the Releases page in the extension section, and the footer of the privacy
  page and of `/tools/` carries "Sponsored Listing Filter extension" to
  `https://github.com/wolfwdavid/tran_real_estate/releases` (EXT-11). The Releases page has the published
  `ext-v0.1.0` release and the repository's issue tracker is enabled.

## Deviations from Plan

- The orchestrator ran the pre-push proof inline.

## Not verified

- The footer link was read from the served HTML of two pages, not clicked in a browser on the live origin.
- Requirements are ticked at the end of the phase (plan 21-07), not here.
