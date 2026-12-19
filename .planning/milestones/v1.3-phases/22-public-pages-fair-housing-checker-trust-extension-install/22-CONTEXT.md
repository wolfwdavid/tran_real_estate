# Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install) - Context

**Gathered:** 2026-12-09
**Status:** Ready for planning

<domain>
## Phase Boundary

Three prerendered, indexable marketing pages, registered once in the shared page registries and kept inside the existing gates (60 KB JS per route, axe WCAG 2.2 AA, unchanged CSP host list):

1. A public Fair Housing copy checker: paste ad copy, see listed phrases with reasons and suggested alternatives, zero network.
2. A "What Tran never does" trust page: specific statements, a table of what does leave the browser, how to verify, each statement bound to a test or gate.
3. An on-site extension install page: separate Chrome and Edge load-unpacked steps, the GitHub Releases link, checksum steps, the permissions statement, a not-affiliated-with-Zillow line.

Requirements: PUB-01 to PUB-05. Not in scope: AI on the checker, storing pasted text, new npm dependencies, new CSP hosts, carried v1.2 debt, any other v1.3 feature.

</domain>

<decisions>
## Implementation Decisions

### Fair Housing checker behaviour
- **D-01:** The check runs when the visitor presses a "Check copy" button, not as they type. Results are announced once to assistive technology.
- **D-02:** Findings are read-only: each listed phrase is marked in the text, with its reason and suggested alternative shown. No one-click "Use alternative" and no "Copy text" button on this page.
- **D-03:** The page has a "Try an example" button that fills the box with an invented ad containing a few listed phrases. The banned-terms gate gets a narrow exemption for that example, with a non-vacuity test.
- **D-04:** Keep the lexicon's two severity levels (block and warn) with neutral labels, color plus icon. Labels carry no legal verdict (for example "Listed as discriminatory wording" and "Listed as wording to review"; exact wording is the planner's).

### Trust page claims
- **D-05:** The "never" list contains only statements that an existing test or gate already proves (about 6 to 8). No new tests are written to support extra claims, and no policy promises a test cannot prove.
- **D-06:** Each statement shows a public "how this is checked" link to its test or script file in the GitHub repo. A drift test fails when a linked file no longer exists.
- **D-07:** The "what does leave your browser" table has one row per destination, with columns for what is sent, to whom, when (after which user action) and how to see it in the browser's network tab. A test ties the table to the CSP host list.

### Extension install page content
- **D-08:** Chrome and Edge get separate numbered step lists, each with screenshots.
- **D-09:** Screenshots come from a re-runnable repo script that captures the browser's extensions page only (Developer mode switch, Load unpacked, the loaded card). No Zillow page, logo or UI appears in any image. Images are compressed and have alt text.
- **D-10:** The page shows the extension version read from the extension package at build time, pinned by a test. The SHA-256 is not printed on the site; the visitor compares against `SHA256SUMS.txt` on the release.
- **D-11:** Copy about the extension covers behaviour and permissions only (dims sponsored cards on zillow.com pages the user opens; `storage` and zillow.com; no network requests) plus the not-affiliated-with-Zillow line. No statements about Zillow's business.

### URLs, names and footer
- **D-12:** Paths are `/tools/fair-housing-checker/`, `/trust/` and `/extension/`. The trust page's heading is "What Tran never does".
- **D-13:** Footer placement: the checker link joins the Tools column, the trust link joins the Legal column, and the on-site extension page replaces the footer's external GitHub Releases link (the extension page itself links to Releases).
- **D-14:** The checker gets a card on the `/tools/` hub, and the footer label "All calculators" becomes "All tools".

### Carried forward (decided before this discussion)
- **D-15:** Pages live in the `(marketing)` route group so they are indexable and in the sitemap; never `(public)`, which is noindex.
- **D-16:** The checker reuses `@tran/core/fair-housing` unchanged (no fork of the lexicon), states its scope and lexicon version, and reads "no listed phrases found" on zero findings, never "pass" or "compliant".
- **D-17:** The checker loads as a lazy island; the phase's first task is a JS-size measurement on a throwaway build before committing to that design.
- **D-18:** The install page links to the Releases list, not `releases/latest`, and makes no GitHub API call.
- **D-19:** The three new routes join the budget `HARD` list (research recommendation; owner did not object).

### Claude's Discretion
- Exact label and empty-state wording on the checker, within D-04 and D-16.
- Input length limit for the checker box.
- Trust page tone, ordering and its last-updated date.
- Which gates the trust statements cite, as long as each exists today.
- Whether `budget-transfer.spec.ts` counts the lazy checker chunk; document the choice honestly in the plan.
- Page titles, descriptions and share cards for the three pages.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope
- `.planning/ROADMAP.md` (Phase 22 block) — goal, five success criteria, the size-measurement note
- `.planning/REQUIREMENTS.md` — PUB-01 to PUB-05 and the Out of Scope table
- `.planning/PROJECT.md` — constraints, Key Decisions, EXT-11 and DOCS-01 history

### v1.3 research
- `.planning/research/SUMMARY.md` — resolved disagreements, the seven registries, inner order for Phase 22
- `.planning/research/ARCHITECTURE.md` — H6 (marketing import ban), H7 (budget arithmetic), sections 5 to 7, the registry table
- `.planning/research/PITFALLS.md` — pitfalls 9, 10, 11, 22, 23, 24, 29 and the gate-collision notes
- `.planning/research/FEATURES.md` — sections 5, 6 and 7

### Existing docs and gates
- `docs/EXTENSION-INSTALL.md` — current install steps; the on-site page must agree with it (parity test)
- `docs/LAUNCH-AUDIT.md` — per-route JS sizes and the HARD-gated routes
- `docs/RUNBOOK.md` — live-smoke request ceiling to update for the new routes
- `scripts/assert-budget.mjs` — JS budget oracle (what it counts and what it does not)
- `scripts/assert-csp.mjs` — CSP oracle and its expected-pages list

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/core/src/fair-housing` — the deterministic lexicon and matcher; the checker imports only this.
- `apps/web/src/lib/ai/ui/FairHousingText.svelte`, `FindingDetails.svelte`, `FindingsSummary.svelte` — the in-app finding UI; reference for wording and marks, not importable from a marketing route. Research says `segmentText` moves to core so both use one implementation.
- `apps/web/src/lib/components/layout/SiteFooter.svelte` — footer link arrays with route ids for `aria-current`; the external Releases link sits near line 103.
- `apps/web/src/routes/(marketing)/tools/` — the hub and four calculator pages; pattern for a new tools page.
- `apps/web/src/routes/(marketing)/legal/` — static prose pages; pattern for the trust page.

### Established Patterns
- ESLint forbids marketing routes from importing `lib/ai/**`, storage, data or portal features.
- Lazy island by dynamic `import()` from `onMount` (as `LazyMap.svelte` does).
- Every route is prerendered with a trailing slash; internal links use `resolve()`.
- An unlinked route fails the build (`handleUnseenRoutes: 'fail'`).
- Copy passes the banned-terms gate; commits never mention AI assistants.

### Integration Points
- Seven registries per new page: route, footer link, sitemap glob, CSP expected pages, budget HARD list and launch audit, E2E `routes.ts`, README.
- Replacing the footer's Releases link touches whatever test pinned EXT-11 (Phase 21); the privacy page keeps its own Releases link.
- Live smoke route sample and its request-ceiling arithmetic.

</code_context>

<specifics>
## Specific Ideas

- Screenshots show the browser's own extensions page only; nothing from Zillow.
- The extension version on the page comes from the package, so a release does not need a hand edit on the site.
- The trust page is evidence-first: every statement links to the file that checks it.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 22-Public Pages (Fair Housing Checker, Trust, Extension Install)*
*Context gathered: 2026-12-09*
