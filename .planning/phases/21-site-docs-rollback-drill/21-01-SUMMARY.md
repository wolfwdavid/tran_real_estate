---
phase: 21-site-docs-rollback-drill
plan: 01
subsystem: site-docs
tags: [privacy, footer, extension, releases-link, budget, mutation-proof]
requires: []
provides:
  - privacy Contact section linking the public GitHub issue tracker (placeholder removed)
  - Releases link in the privacy #browser-extension section, the site footer (Learn column) and docs/EXTENSION-INSTALL.md step 1
  - scripts/privacy-contact.test.ts (9 tests) and one new assertion in scripts/extension-docs.test.ts
affects: [21-05]
key-files:
  created:
    - scripts/privacy-contact.test.ts
  modified:
    - apps/web/src/routes/(marketing)/legal/privacy/+page.svelte
    - apps/web/src/lib/components/layout/SiteFooter.svelte
    - apps/web/tests/e2e/routes.ts
    - apps/web/tests/e2e/marketing.spec.ts
    - apps/web/tests/e2e/layout.spec.ts
    - docs/EXTENSION-INSTALL.md
    - scripts/extension-docs.test.ts
key-decisions:
  - "Footer anchor is a literal <a> with rel=external and no target (no ExternalLink, no icon) to keep the shared chunk small"
  - "Privacy `updated` bumped to 8 December 2026 and the literal in marketing.spec.ts moved with it"
requirements-completed: []
completed: 2026-12-08
---

# Phase 21 Plan 01: Contact route and extension Releases links Summary

The privacy page now sends contact to the public issue tracker, and the extension Releases page is one click from every chrome page via the footer, with the same URL in the privacy extension section and the install guide. DOCS-01 and EXT-11 are not marked complete here (phase verification owns that).

## Links (text, URL, location)
- "Tran issue tracker on GitHub" -> https://github.com/wolfwdavid/tran_real_estate/issues : privacy page, Contact section. Copy states the issue tracker is public and asks visitors to leave out personal details or API keys. No mailto, no PUBLIC_CONTACT_EMAIL.
- "Sponsored Listing Filter — for Zillow releases" -> https://github.com/wolfwdavid/tran_real_estate/releases : fourth paragraph at the end of the privacy `#browser-extension` section (after the three pinned paragraphs, before `</LegalPage>`), via ExternalLink.
- "Sponsored Listing Filter extension" -> https://github.com/wolfwdavid/tran_real_estate/releases : SiteFooter, Learn column, after "Send feedback"; literal anchor, `rel="external"`, no `target`.
- docs/EXTENSION-INSTALL.md step 1 states the same Releases URL in plain text.
- `github.com` added to EXTERNAL_HOSTS in apps/web/tests/e2e/routes.ts.

## Commits
- 83f2729 feat(21-01): issue-tracker contact and extension Releases links (8 files)

## JS budget (gz oracle, KB from budget:assert; exact bytes from the budget-transfer specs, limit 59,392 B)
Before = 21-RESEARCH.md recorded (Phase 20 pre-push log); after = fresh builds at 83f2729.

| Route | root before | root after | configured before | configured after |
|-------|-------------|-----------|-------------------|------------------|
| feedback/ | 55.2 | 55.1 (56,406 B) | 55.2 | 55.3 (56,611 B) |
| for-agents/ | 55.9 | 55.9 (57,257 B) | 56.0 | 56.1 (57,463 B) |
| for-investors/ | 55.9 | 56.0 (57,327 B) | 56.1 | 56.2 (57,535 B) |
| for-renters/ | 55.9 | 56.0 (57,324 B) | 56.1 | 56.2 (57,532 B) |
| tools/affordability/ | 57.1 | 57.1 (58,518 B) | 57.3 (58,646 B) | 57.4 (58,728 B) |
| tools/cap-rate/ | 56.6 | 56.7 (58,031 B) | 56.8 | 56.8 (58,204 B) |
| tools/cash-on-cash/ | 56.8 | 56.8 (58,205 B) | 56.9 | 57.0 (58,382 B) |
| tools/dscr/ | 56.7 | 56.8 (58,171 B) | 56.9 | 57.0 (58,349 B) |
| tools/ | 50.7 | 50.8 (51,971 B) | 50.9 | 50.9 (52,165 B) |

Tightest route: configured tools/affordability/, 58,728 B oracle, +82 B against the research figure, 664 B inside the 59,392 B line. Tightest on root: tools/affordability/ 58,518 B, 874 B inside. The footer link stayed inside the 58 KB rule on every gated route, so no stop was needed. The budget was not changed.

## Verification
- RED first: privacy-contact.test.ts + extension-docs.test.ts: 8 failed / 26 passed before edits; after: 2 files, 34 passed.
- `pnpm banned` passed (455 files); `pnpm lint` exit 0 (only the pre-existing GenerationPanel.svelte warning); `pnpm check` 0 errors both apps.
- Full `pnpm test:unit`: 7627 passed (7617 at HEAD + 10 new).
- `pnpm build:root`, `build:configured`, `build:sub` exit 0 at 83f2729; `pnpm budget:assert` exit 0 (9 gated routes within 60 KB on both builds).
- Playwright root: budget-transfer.spec.ts 10 passed; routing + layout + marketing 365 passed; a11y + disclaimers + feedback + privacy-shared-origin (222 passed in the first run, 61 re-run for the last three). sub: routing.spec.ts 4 passed. configured: budget-transfer.configured.spec.ts 10 passed; feedback.configured.spec.ts 19 passed.

## Mutation proofs (D-21), each restored by copy from scratchpad and `cmp`-identical
1. Re-added "Contact details will be posted here before public launch." to the privacy page: red (placeholder test).
2. Issues link replaced by a mailto: address: red (2 tests: issues link, no email).
3. Footer Releases `<li>` deleted: red (footer anchor test).
4. `target="_blank"` added to the footer anchor: red (footer anchor test).
5. `'github.com'` replaced in EXTERNAL_HOSTS: red (allowlist test).
6. Releases URL removed from the install guide: red (2 tests: new extension-docs assertion and the privacy-contact guide test).

## Deviations from Plan
None. Prettier reflowed the privacy and footer markup as the plan anticipated.

## Not verified
- The live site (nothing pushed); the links were checked only against local builds. The Releases and issues URLs were not fetched.
- Builds are now stale relative to the docs commit that follows this summary; plan 21-05 rebuilds before the push.
- The footer test in layout.spec.ts asserts the href only, not a click through to GitHub.

## Self-Check: PASSED
- 83f2729 present in git log; scripts/privacy-contact.test.ts exists; working tree had no mutant left (git status clean before the docs commit).
