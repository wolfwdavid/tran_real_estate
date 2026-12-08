# Phase 21: Site, Docs & Rollback Drill - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

What the live site, the README and the records say matches the repository, and the rollback path is
proven on the live site. Five requirements: DOCS-01 (privacy contact), EXT-11 (Releases link),
DOCS-02 (README), DOCS-03 (stale records), SMOKE-09 (rollback drill). Two small site copy changes, doc
and config corrections, and one operational drill. No new feature, no new route, no new dependency.

</domain>

<decisions>
## Implementation Decisions

### DOCS-01: privacy contact (owner decision 2026-12-08)
- D-01: The privacy page's Contact section links to the public repository's issue tracker,
  `https://github.com/wolfwdavid/tran_real_estate/issues`. No email address is published and the page
  does not read `PUBLIC_CONTACT_EMAIL`.
- D-02: The sentence "Contact details will be posted here before public launch." is removed; a test
  fails if it (or "before public launch") comes back on the privacy page.
- D-03: The copy says the issue tracker is public and asks people not to include personal details or
  API keys there. It passes the banned-terms gate and implies no brokerage, appraisal or advice.

### EXT-11: one click to the extension Releases page
- D-04: The Releases URL is `https://github.com/wolfwdavid/tran_real_estate/releases`.
- D-05: The link lives in the privacy page's existing "Sponsored Listing Filter extension" section and
  in the site footer, so it is one click from every page. If the footer link pushes any gated route
  over its JS budget headroom (58 KB corrected count), the footer link is dropped and the privacy
  section link plus one link on the landing page's existing extension mention (if there is one) is
  used instead; the budget is never raised.
- D-06: Link text names the extension the way existing copy does ("Sponsored Listing Filter — for
  Zillow") and keeps the existing non-affiliation wording; the banned-word and non-affiliation tests
  pass unchanged.
- D-07: `docs/EXTENSION-INSTALL.md` states the Releases URL in step 1.
- D-08: `github.com` is added to the off-site link allowlist (`EXTERNAL_HOSTS`) in the same commit as
  the first link, and off-site links keep the existing attributes used for other external links.
- D-09: UI contract (no separate UI-SPEC): plain text links using the existing link styles and the
  footer's existing list pattern; no new component, icon, colour or layout; axe and the 44-route E2E
  suite stay green; mobile widths unchanged.

### DOCS-02: README
- D-10: README.md is corrected against the repository as it is after Phase 20: the `verify` chain
  (including `smoke:local`, `hygiene:commits`, `lint:workflows` and the extension steps), the
  `test:unit` project list, the build count (three targets), and the script table (every script in
  root `package.json`, none that no longer exists).
- D-11: A test pins the README's verify chain and script table to `package.json`, so the next added
  script cannot leave the README stale.

### DOCS-03: stale records
- D-12: `pnpm audit` ignored count equals the recorded exceptions: the stale minimatch entry
  GHSA-g3hv-75wg-m249 (the lockfile has no minimatch 10.x; main is on 11.0.10 since PR #24) is removed
  from both `scripts/lib/audit-exceptions.mjs` and `pnpm-workspace.yaml`; `supply-chain.test.ts` ties
  the two together. `pnpm audit:deps` is part of every pre-push proof (tasks/lessons.md 2026-12-08).
- D-13: The Vitest configs import the lane manifest with an explicit file extension so the Vite
  native-loader warning is gone; the unit run output is checked for the warning.
- D-14: Guard comments that cite Vitest 4.1.12 cite Vitest 5 (the version in the lockfile).

### SMOKE-09: rollback drill
- D-15: The drill runs after the site and docs changes are pushed and green, through the deploy path
  as it stands after Phase 20.
- D-16: Mechanism (research 2026-12-08, owner-approved): re-run only the `deploy` job of the previous
  green `ci` run (`gh run rerun <run> --job <deploy-job-id>`), confirm the live `_app/version.json`
  reports the previous SHA and that run's chained live-smoke is green, then roll forward by re-running
  the newest run's `deploy` job and confirm the current SHA and a green live smoke. "Re-run all jobs"
  and `workflow_dispatch` do not work for rollback and the RUNBOOK must say so. No other push or
  `ci` run on `main` during the drill; roll forward only after the rollback's own smoke has finished.
- D-22: The `Upload Pages artifact` step gets `retention-days: 7` (owner decision 2026-12-08) so a
  deploy from the last week can be re-run; `workflow-gate.test.ts` and the pinned tokens in
  `runbook.test.ts` change in the same commit, and the RUNBOOK states the 7-day window.
- D-17: Each live action (roll back, roll forward) needs the owner's explicit approval at the time;
  the site is never left on the old commit at the end of the drill.
- D-18: The result (date, SHAs, run ids, how long the old build was live, anything that did not work
  as the RUNBOOK says) is recorded in `docs/RUNBOOK.md`, and the RUNBOOK's rollback steps are corrected
  to what worked.

### Process
- D-19: Three pushes, each owner-approved and judged by a green `ci` and a green chained live-smoke
  (owner-approved sequence 2026-12-08): push 1 = site, docs, records and the retention change; push 2 =
  docs-only RUNBOOK rollback corrections (gives two consecutive deploys with live artifacts); then the
  drill (roll back to push 1's deploy, forward to push 2's), each live step approved at the time;
  push 3 = the drill record.
- D-20: Plans are fully serial (one working tree). Full `pnpm test:unit` before any push; builds and
  `pnpm smoke:local` plus `pnpm budget:assert` before the push because site code changes.
- D-21: New gates are mutation-proved as in earlier phases.

### Claude's Discretion
Exact wording of the contact and link copy (within D-03 and D-06), test file layout, and the order of
the docs plans.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/src/routes/(marketing)/legal/privacy/+page.svelte`: Contact section (line ~115) and the
  `#browser-extension` section.
- `EXTERNAL_HOSTS` allowlist and its test (`apps/web/tests/e2e/routes.ts`, `routing.spec.ts`).
- `scripts/banned-terms.mjs`, the rendered-copy compliance E2E, the non-affiliation tests.
- `scripts/assert-budget.mjs` and the transfer cross-check specs (Phase 19).
- `scripts/lib/audit-exceptions.mjs`, `pnpm-workspace.yaml`, `tooling/vitest` lane manifest.
- `docs/RUNBOOK.md` rollback section, `scripts/runbook.test.ts`.

### Established Patterns
- Copy that greps target lives in script constants so Prettier cannot split it.
- Every doc statement that matters is pinned by a `scripts/*.test.ts`.
- Builds are stamped with the commit SHA; live smoke compares `_app/version.json`.

### Integration Points
- Footer component in the marketing/app layouts (shared JS: watch the budget).
- `README.md`, `docs/EXTENSION-INSTALL.md`, `docs/RUNBOOK.md`.
- `.github/workflows/ci.yml` deploy job (used, not changed, by the drill).

</code_context>

<specifics>
## Specific Ideas

- Owner chose the GitHub issues link over an email address or the feedback form (2026-12-08).
- Tightest recorded JS headroom is on tools/affordability (configured build), under 1 KB by the oracle;
  re-measure with `pnpm budget:assert` and the transfer specs after the footer change (see RESEARCH).
- EXT-11 fallback note: the landing page has no extension mention, so if the footer link must be dropped
  for budget reasons, stop and ask the owner rather than degrade to two clicks.

</specifics>

<deferred>
## Deferred Ideas

- Open Dependabot PRs (#11, #13, #21, #23, #24): outside this milestone's requirements.
- Search Console sitemap read (LIVE-05, carried from the previous milestone): owner action.
- A custom domain (would end the shared-origin storage trade-off): future milestone.

</deferred>
