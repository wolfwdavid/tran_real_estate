# Phase 21: Site, Docs & Rollback Drill - Research

**Researched:** 2026-12-08
**Domain:** Svelte copy/link edits, doc corrections pinned by tests, dependency-audit records, one operational Pages rollback drill (codebase research, no ecosystem research)
**Confidence:** HIGH for code facts (read at file:line, read-only `gh`/`curl` queries), MEDIUM for GitHub re-run behaviour (documented behaviour inferred; the drill itself is the proof), LOW for the footer byte cost (must be measured)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: The privacy page's Contact section links to the public repository's issue tracker, `https://github.com/wolfwdavid/tran_real_estate/issues`. No email address is published and the page does not read `PUBLIC_CONTACT_EMAIL`.
- D-02: The sentence "Contact details will be posted here before public launch." is removed; a test fails if it (or "before public launch") comes back on the privacy page.
- D-03: The copy says the issue tracker is public and asks people not to include personal details or API keys there. It passes the banned-terms gate and implies no brokerage, appraisal or advice.
- D-04: The Releases URL is `https://github.com/wolfwdavid/tran_real_estate/releases`.
- D-05: The link lives in the privacy page's existing "Sponsored Listing Filter extension" section and in the site footer, so it is one click from every page. If the footer link pushes any gated route over its JS budget headroom (58 KB corrected count), the footer link is dropped and the privacy section link plus one link on the landing page's existing extension mention (if there is one) is used instead; the budget is never raised.
- D-06: Link text names the extension the way existing copy does ("Sponsored Listing Filter — for Zillow") and keeps the existing non-affiliation wording; the banned-word and non-affiliation tests pass unchanged.
- D-07: `docs/EXTENSION-INSTALL.md` states the Releases URL in step 1.
- D-08: `github.com` is added to the off-site link allowlist (`EXTERNAL_HOSTS`) in the same commit as the first link, and off-site links keep the existing attributes used for other external links.
- D-09: UI contract (no separate UI-SPEC): plain text links using the existing link styles and the footer's existing list pattern; no new component, icon, colour or layout; axe and the 44-route E2E suite stay green; mobile widths unchanged.
- D-10: README.md is corrected against the repository as it is after Phase 20: the `verify` chain (including `smoke:local`, `hygiene:commits`, `lint:workflows` and the extension steps), the `test:unit` project list, the build count (three targets), and the script table (every script in root `package.json`, none that no longer exists).
- D-11: A test pins the README's verify chain and script table to `package.json`, so the next added script cannot leave the README stale.
- D-12: `pnpm audit` ignored count equals the recorded exceptions: the stale entry is removed from whichever of `scripts/lib/audit-exceptions.mjs` / `pnpm-workspace.yaml` is wrong, and the existing test that ties the two together covers it.
- D-13: The Vitest configs import the lane manifest with an explicit file extension so the Vite native-loader warning is gone; the unit run output is checked for the warning.
- D-14: Guard comments that cite Vitest 4.1.12 cite Vitest 5 (the version in the lockfile).
- D-15: The drill runs after the site and docs changes are pushed and green, through the deploy path as it stands after Phase 20.
- D-16: The drill is: redeploy the previous commit's build to Pages, confirm the live `_app/version.json` reports the previous SHA, then roll forward to the current commit and confirm the current SHA and a green live smoke. The exact mechanism (re-run of the previous `ci` run's deploy, or the method the RUNBOOK already documents) is settled by research against the RUNBOOK and GitHub's artifact retention.
- D-17: Each live action (roll back, roll forward) needs the owner's explicit approval at the time; the site is never left on the old commit at the end of the drill.
- D-18: The result (date, SHAs, run ids, how long the old build was live, anything that did not work as the RUNBOOK says) is recorded in `docs/RUNBOOK.md`, and the RUNBOOK's rollback steps are corrected to what worked.
- D-19: One push for the site, docs and records changes, owner-approved, judged by a green `ci` (including the new smoke step) and a green chained live-smoke; the drill follows as its own checkpoint. The RUNBOOK record of the drill is a second, docs-only push, also owner-approved.
- D-20: Plans are fully serial (one working tree). Full `pnpm test:unit` before any push; builds and `pnpm smoke:local` plus `pnpm budget:assert` before the push because site code changes.
- D-21: New gates are mutation-proved as in earlier phases.

### Claude's Discretion
Exact wording of the contact and link copy (within D-03 and D-06), test file layout, and the order of the docs plans.

### Deferred Ideas (OUT OF SCOPE)
- Open Dependabot PRs (#11, #13, #21, #23, #24): outside this milestone's requirements.
- Search Console sitemap read (LIVE-05, carried from the previous milestone): owner action.
- A custom domain (would end the shared-origin storage trade-off): future milestone.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DOCS-01 | Privacy page shows the owner's contact route, not "before public launch" | Privacy page lines 115-116; `ExternalLink` component; no test pins the old sentence today; `marketing.spec.ts:42` pins "Last updated: 30 October 2026" |
| EXT-11 | Releases page one click from the site; install guide gives the URL | Footer `SiteFooter.svelte`; `EXTERNAL_HOSTS` `routes.ts:126`; `routing.spec.ts:70-78`; `extension-docs.test.ts` pins (verbatim paragraphs, banned words, last line); budget headroom |
| DOCS-02 | README matches repo | README vs `package.json` diff below; no test reads README today |
| DOCS-03 | Stale records | `AUDIT_EXCEPTIONS` vs `pnpm-workspace.yaml`; live `pnpm audit` is RED today on a new advisory; 11 config files import lanes without extension; 3 guard comments cite 4.1.12 |
| SMOKE-09 | Rollback drilled once on live site | Mechanism analysis below: deploy-only re-run inside 24 h; full re-run is time-fragile and fails today for the last deployed commit |
</phase_requirements>

## Summary

Five small, mostly mechanical changes plus one live drill. The code and doc edits are low risk because every doc and the privacy page is pinned by an existing `scripts/*.test.ts`; the work is knowing which pin each edit touches. Two findings change the plan shape. First, **`pnpm audit:deps` is red right now** (new advisory GHSA-3924-r96c-gp9w, minimatch 11.0.6 to 11.0.9, low, published 2026-12-04; the lockfile resolves minimatch 11.0.9). It is why the Phase 20 push (ci run 48158499782, head 6ec6c29) failed on the root leg, so **nothing has deployed since b432ade (2026-12-02)** and the live site still serves b432ade. Any Phase 21 push will be red until the lockfile moves minimatch to >= 11.0.10. Dependabot PR #24 is exactly that bump (CONTEXT defers it; it cannot be deferred for this push). Second, the "1 ignored vs 2 recorded" mismatch is explained by the same event: the lockfile no longer contains minimatch 10.x, so the exception GHSA-g3hv-75wg-m249 (minimatch < 11.0.1) is stale and only the deepmerge exception still applies.

For the rollback, the RUNBOOK's documented alternative ("Re-run all jobs" on the previous green `ci` run) **cannot work today for the previous deployed commit**: the Pages artifact expired after 1 day, so a full re-run must rebuild from scratch, and a rebuild of b432ade re-runs `pnpm audit:deps` against the live advisory database and fails on the minimatch advisory. The mechanism that works, and is fast, is a **single-job re-run of the `deploy` job** of a previous green `ci` run while its `github-pages` artifact is still inside the 1-day retention window; `git revert` + push also works but deploys a new SHA, so it cannot satisfy D-16's "version.json reports the previous SHA". To have a previous green run with an unexpired artifact, the plan needs a deploy immediately before the drill target, which means one extra docs-only push (details under "SMOKE-09").

**Primary recommendation:** Land the audit fix first (minimatch to >= 11.0.10, drop the stale exception), push once for everything but the drill; push a docs-only RUNBOOK-correction commit second so there are two consecutive green deploys inside 24 h; drill by re-running only the `deploy` job of the first one, then of the second; record the result in a third docs-only push.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Privacy contact link, extension Releases link | Frontend Server (prerender) / CDN static | Browser (plain anchor, no JS) | adapter-static prerenders every route; links are static HTML, navigation only |
| Off-site link allowlist | Test layer (E2E `routes.ts`) | — | The allowlist is a test oracle, not runtime code |
| README / RUNBOOK / install guide | Repository docs | Unit tests (text oracles) | Docs pinned by `scripts/*.test.ts` |
| Audit exceptions, Vitest config imports | Tooling (`scripts/`, `pnpm-workspace.yaml`, `tooling/vitest`) | CI `quality` root leg | Build-time only, never ships |
| Rollback of the live site | CI/CD (GitHub Actions `deploy` job + Pages) | Live-smoke workflow | No backend; Pages serves whatever the last deployment artifact contained |

## Standard Stack

No new dependency. Everything below exists today.

| Item | Version | Purpose |
|------|---------|---------|
| Vitest (`scripts` project, node) | 5.1.2 [VERIFIED: package.json, pnpm-lock.yaml:241] | Text oracles for docs and records |
| Playwright | 1.65 [VERIFIED: pnpm-lock.yaml] | `routing.spec.ts`, `layout.spec.ts`, `marketing.spec.ts`, budget-transfer specs |
| minimatch | lockfile 11.0.9; fix >= 11.0.10; npm latest 11.0.12 (published 2026-12-08, too new to pick) [VERIFIED: npm view, pnpm-lock.yaml:1870] | The red advisory's package |
| gh CLI (read-only) | signed in | Drill run/artifact queries |

**Legitimacy audit:** no package is installed except a version move of `minimatch`, already in the lockfile from the same registry; slopcheck not needed. 11.0.10 was published 2026-11-30 (8 days ago) [VERIFIED: npm view minimatch time].

## Architecture Patterns

### Change map (serial plans, one working tree)

```
visitor ──> any prerendered page ──> SiteFooter (in +error.svelte, (marketing) and (app) layouts)
                                        └─ new plain <a rel="external"> -> github.com/.../releases   (navigation only)
           /legal/privacy/ ──> Contact <p>  -> ExternalLink -> github.com/.../issues
                          └─> #browser-extension  -> ExternalLink -> github.com/.../releases
tests that must move together: routes.ts EXTERNAL_HOSTS | marketing.spec LAST_UPDATED | extension-docs.test | new text oracles
CI: audit:deps (needs minimatch >= 11.0.10) -> build x3 -> csp/seo/budget -> e2e -> smoke --local -> upload artifact -> deploy -> live-smoke
```

### 1. DOCS-01 / EXT-11: site changes (file:line)

- **Privacy page** `apps/web/src/routes/(marketing)/legal/privacy/+page.svelte`: Contact is `:115-116` (`<h2>Contact</h2>` then `<p>Contact details will be posted here before public launch.</p>`). The extension section is `:118-132`, `<h2 id="browser-extension">` at `:118`. The page already imports `ExternalLink` (`:3`) and renders policy links with it (`:53-55`). `LegalPage` `updated="30 October 2026"` is at `:30`.
- **`ExternalLink`** `apps/web/src/lib/components/legal/ExternalLink.svelte:11-18`: `<a {href} rel="external" class="inline">`, no `target`, a lucide `external-link` icon (14 px, `aria-hidden`) and `<span class="sr-only"> (opens external site)</span>`. This is the one external-link pattern; every off-site link on legal, renter and setup pages uses it. `rel="external"` makes Kit do a full navigation and is what keeps ESLint `svelte/no-navigation-without-resolve` quiet without a disable comment [VERIFIED: file read; the component has no disable comment].
- **Footer** `apps/web/src/lib/components/layout/SiteFooter.svelte`; used by `routes/(marketing)/+layout.svelte:12`, `routes/(app)/+layout.svelte:103`, and `routes/+error.svelte:40`. Because `+error.svelte` imports it, the footer is in the **boot closure of every page** (RUNBOOK "JS budget": "Anything the root `+error.svelte` imports therefore ships on every page"). Link lists are `satisfies FooterLink[]` arrays of `resolve(...)` hrefs (`:10-48`); the one hand-written anchor with a lint disable is Send feedback (`:95-100`). The shared link class is `link` (`:61-62`, `min-h-11`, hover underline).
- **`EXTERNAL_HOSTS`** lives only in `apps/web/tests/e2e/routes.ts:126-144` (an array of 14 hostnames; no `github.com`). It is read by one assertion, `apps/web/tests/e2e/routing.spec.ts:70-78`, inside "every in-page link resolves to a trailing-slash path under the current base": for every anchor on every route in `ROUTES` whose origin differs, it asserts `https:`, `target === null`, and `EXTERNAL_HOSTS` contains the hostname. No other test reads it.
- **Other guards, none need a change** for a `github.com` anchor:
  - ESLint (`eslint.config.js`): no rule mentions external hosts or `github` (grep clean); only the `svelte/no-navigation-without-resolve` rule applies, satisfied by `rel="external"`.
  - CSP oracle `scripts/assert-csp.mjs:28-29`: `connect-src` and `form-action` only. There is no `navigate-to` directive. An `<a>` navigation is not a `connect-src` request, so CSP is unaffected [VERIFIED: grep; CSP semantics CITED: standard behaviour].
  - SEO oracle: reads titles/canonicals/JSON-LD, not outbound links.
  - Smoke: `apps/web/tests/smoke/third-party.smoke.ts:13-23` counts cross-origin **requests** during a page load (`seen` request log); an anchor that is never clicked produces no request. `extension-link.smoke.ts` only checks the `#browser-extension` id count (exactly 1; keep it).
  - `no-network.test.ts` / `layout.spec.ts:98-110` ("every route makes only same-origin requests") are request-based too.
  - Banned terms `scripts/lib/banned-terms-rules.mjs:15-27` (appraisal, guarantee, testimonial, rated 5, star glyph, risk-free, ...): scan `apps/web/src/routes` and `lib/components`; the new copy must avoid those words. No "github" rule.
- **What must change to add `github.com` links:** (1) add `'github.com'` to `EXTERNAL_HOSTS` in the same commit as the first link, with a comment line like the existing ones; (2) use `rel="external"`, no `target` (the routing spec requires `target` null), `https:`.
- **Footer link recommendation:** a plain `<a href="https://github.com/wolfwdavid/tran_real_estate/releases" rel="external" class={link}>` placed as one more `<li>` in the Learn column after Send feedback (`SiteFooter.svelte:95-100`), label e.g. "Browser extension". Do NOT use the `ExternalLink` component in the footer: it drags the lucide icon import into the shared closure (route-chunk today). Do not put it in the Legal list: `layout.spec.ts:77-86` resolves each name in `LEGAL_LINKS` by role+exact name, so extra entries are safe but the Learn column avoids touching that test's data. It needs no `resolve()` and no new array entry typing (it is a literal anchor like Send feedback; the `satisfies FooterLink[]` arrays are for in-site hrefs).
  - Visible text must not read as an endorsement claim; the D-06 name "Sponsored Listing Filter — for Zillow" is fine in the privacy section. In the footer a short "Browser extension" label is cheaper (bytes) and avoids repeating a Zillow mention outside the non-affiliation context. Both options satisfy D-06; the non-affiliation notice stays in the privacy section and the install guide.
- **Existing extension mention on the landing page: none.** `apps/web/src/routes/(marketing)/+page.svelte` and `lib/features/marketing` contain no "extension"/"Zillow" text (grep). So D-05's fallback ("one link on the landing page's existing extension mention, if there is one") has nothing to attach to; if the footer link must be dropped, EXT-11 "one click from the site" degrades to two clicks (footer Privacy, then the section link). See Open Question 1.
- **Pinned text on the privacy page that edits must respect** (`scripts/extension-docs.test.ts:128-148`, whitespace-collapsed `toContain` on the `.svelte` source):
  - `<h2 id="browser-extension">Sponsored Listing Filter extension</h2>` verbatim;
  - the three paragraphs verbatim (start "The Sponsored Listing Filter — for Zillow browser extension runs only on zillow.com pages...", "It does not read prices...", "Permissions: storage, and access to zillow.com pages. Not affiliated with or endorsed by Zillow Group."). **Add the Releases link as a fourth paragraph** (or a sentence in a new `<p>`), never inside those three;
  - the section index must stay after `<h2>Contact</h2>` and before `</LegalPage>`.
  - `marketing.spec.ts:42` pins `'legal/privacy/': 'Last updated: 30 October 2026'` and the page prop is `updated="30 October 2026"` (`+page.svelte:30`). Changing legal copy without bumping the date is dishonest; recommended: bump `updated` to the push date and change the one literal in `marketing.spec.ts:42` in the same commit.
  - `marketing.spec.ts:138-141` (`no server that stores your data`) and `privacy-shared-origin.spec.ts` (shared-origin paragraph) are untouched by these edits.
- **D-02 test:** none exists today for the old sentence (grep of the repo: only the page itself). Add one: a `scripts/` text oracle (or extend `extension-docs.test.ts`, which already reads the privacy source via `PRIVACY`) asserting the file does not match `/before public launch/i` or `Contact details will be posted`, contains the issues URL exactly, and contains no `mailto:` or `PUBLIC_CONTACT_EMAIL` (D-01). Mutation proof: re-add the sentence, watch it go red.
- **`PUBLIC_CONTACT_EMAIL`** is read by `AudiencePage.svelte`, `feedback/+page.svelte`, `site.ts`, `app.d.ts` (grep) and not by the privacy page; nothing to remove.
- **`docs/EXTENSION-INSTALL.md`** step 1 (line 11) says "Open the project's GitHub Releases page" with no URL. Edit to include `https://github.com/wolfwdavid/tran_real_estate/releases`. Pins (`scripts/extension-docs.test.ts:50-90, 233-237`): section headings and order; strings like `sponsored-listing-filter-`; **the file's last non-empty line must equal `Not affiliated with or endorsed by Zillow Group.`**; **no match for `\b(block|blocks|blocker|ad-free|remove|removes|official)\b|Zillow['’]s`** (so do not write "official releases page"); must contain the live privacy URL; must not match `/Add-ons|Web Store|microsoftedge\.microsoft\.com/i`; must not match `/tranrealestate/`. Add one assertion that the doc contains the Releases URL (D-07).

### 2. Budget

- Limit `BUDGET_BYTES = 60 * 1024` at `scripts/assert-budget.mjs:17` (hard, 9 routes via `HARD` at `:18`); the 2,048 B headroom rule (oracle <= 61,440 - 2,048 = 59,392 B = 58 KB) is enforced by `apps/web/tests/e2e/budget-transfer.spec.ts` and `budget-transfer.configured.spec.ts` (helper `helpers/js-transfer.ts`).
- **Headroom per gated route, latest recorded** (`.tools/prepush-budget.log`, Phase 20 pre-push at 2026-12-08, JS gz KB; headroom = 58.00 minus figure): root: feedback 55.2 (est.; configured 55.2/root see below), for-agents 55.9, for-investors 55.9, for-renters 55.9, tools/affordability 57.1, cap-rate 56.6, cash-on-cash 56.8, dscr 56.7, tools/ 50.7. Configured: for-agents 56.0, for-investors 56.1, for-renters 56.1, affordability 57.3, cap-rate 56.8, cash-on-cash 56.9, dscr 56.9, tools/ 50.9, feedback 55.2. Tightest: **configured `tools/affordability/` 57.3 KB oracle**, i.e. 746 B under the 58 KB line per `19-VERIFICATION.md` ("58,646 B vs the 59,392 B line, 746 B inside it"). The tracker chunk (875 B, an explicit named allowance not in the oracle) makes the real transfer 59,521 B, 129 B over the 58 KB line and 1,919 B under the 60 KB hard limit (`19-VERIFICATION.md` WR-03). CONTEXT's "0.27 KB under 58.00 KB" does not match these recorded figures (0.73 KB oracle); re-measure at current HEAD before deciding. Treat the tightest margin as roughly 0.3 to 0.75 KB oracle-side.
- **Cost of a footer link:** one `<li><a rel="external">` plus a short string in the shared layout chunk: a few tens of bytes gz [ASSUMED: ~40 to 120 B; unmeasured]. The `ExternalLink` component with its icon would cost more (icon SVG path data plus the component) and should be avoided in the footer. Re-measure by building and running:
  - `pnpm build:root && pnpm build:configured && pnpm budget:assert` (D-20);
  - `pnpm --filter web exec playwright test --project=<root|configured> budget-transfer` (the specs; confirm project names in `apps/web/playwright.config.ts` before writing plan commands) for the headroom and transfer cross-check.
- Gate rule: if configured `tools/affordability/` oracle exceeds 59,392 B or either cross-check fails, apply D-05's fallback (drop the footer link). The budget is never raised.
- The privacy page is a REPORT-only route (not gated; 52.0 KB configured) so the in-page links cost nothing that is gated, except via shared chunks (none: `ExternalLink` is already used there).

### 3. DOCS-02: README against `package.json` (HEAD includes Phase 20)

Is there a test reading README.md? **No.** `grep README` hits only fixtures inside `banned-terms.test.ts`, `ui-class-guard.test.ts`, `precommit.test.ts`, `test-lane-rules.test.ts` (synthetic file names) and a string in `deploy-checklist.test.ts:57`. So D-11's pin is a new test (suggest `scripts/readme.test.ts`).

Stale statements (README line numbers from the file as read):
1. **Verify chain prose** (`README.md` "`verify` is `check`, `lint`, `banned`, `ui:guard`, `test:unit`, `build:root`, `build:sub`, `csp:assert`, `test:e2e`, `guard`, `fixtures:check`, `secrets:canary`, `secrets:scan`, `lint:workflows`"): the real chain (`package.json` `verify`) is `check, lint, banned, ui:guard, test:unit, build:root, build:sub, build:configured, csp:assert, seo:assert, budget:assert, test:e2e, smoke:local, audit:deps, guard, fixtures:check, hygiene:commits, secrets:canary, secrets:scan, lint:workflows, ext:build, ext:assert, ext:test:browser, ext:e2e`. Missing from README: `build:configured`, `seo:assert`, `budget:assert`, `smoke:local`, `audit:deps`, `hygiene:commits`, and the four `ext:*` steps; `csp:assert` is described as "both builds" (it covers three).
2. **Build count**: "the two builds", "a hygiene job and a two-leg quality matrix (root and sub base paths)", "Assert the CSP contract on every page of both builds", "the two Playwright projects" (`TARGETS = ['root','sub','configured']`, `scripts/lib/build-targets.mjs:25`). Real: three builds and three matrix legs. The runtime figures ("about ten minutes", "about 1,060 tests, seven and a half minutes") are unverified; either drop the numbers or re-measure; do not leave stale numbers.
3. **`test:unit` project list** (README "Vitest across the `web`, `web-browser`, `core`, `brand`, and `scripts` projects"): the root `vitest.config.ts:19-30` lists ten projects: parallel `web` (`apps/web`, `vite.config.ts:78`), `core`, `brand`, `scripts`, `web-browser` (`apps/web/vitest.browser.config.ts:33`), `extension` (`apps/extension/vitest.config.ts:13`); serial `core-serial`, `web-serial`, `web-browser-serial`, `scripts-serial` (names from `tooling/vitest/lanes.ts:128`, `${lane}-serial`). `extension-browser` exists (`apps/extension/vitest.browser.config.ts:26`) but is NOT in the root list; it runs under `ext:test:browser`.
4. **Script table**: every row's script exists today (no row points at a removed script). Scripts in `package.json` **missing from the table**: `hooks:install`, `prepare` (hook install; mentioned in Setup prose), `format`, `build:configured`, `seo:assert`, `budget:assert`, `smoke`, `smoke:local`, `hygiene:commits`, `audit:deps`, `ext:build`, `ext:assert`, `ext:test:browser`, `ext:e2e`, `evidence:clean`, `evidence:e2e`, `evidence:unit`, `evidence:merge`, `audit:launch`. The table also says `test:e2e` runs "on both builds" (three), and the table rows say `corepack pnpm <x>` while CLAUDE.md / lessons say run plain `pnpm` (README Prerequisites already explains both; keep or normalise consistently, a pin test should accept the chosen prefix).
5. Adjacent staleness (not in the DOCS-02 text; fix only the cheap ones, avoid scope creep): "Routes ... Thirty-one pages ship today ... 32 HTML files per build" (the E2E `ROUTES` has 44 entries and `tools/`, `feedback/`, `agent/studio/` pages are absent from the README table); "Not wired yet" (says there is no remote and no Pages deploy; the site is live, `PAGES_ENABLED=true`); "Setup ... all four steps required before verify can pass" lacks the Chromium/extension dependencies (already covered) and gitleaks; "LayerChart 2.5" (STACK says 2.9.2). The one with real reader impact is **"Not wired yet"**; recommend rewriting it to a pointer at RUNBOOK. Flag the others as optional.
- **Pin test design (D-11):** read `README.md` and `package.json`; assert (a) the README names every key of `scripts` in a backticked code span in the Commands table (allowlist `prepare`, and optionally `evidence:*`/`audit:launch`/`format` to a single grouped row if the owner prefers fewer rows), (b) every backticked `pnpm <name>` / table-row script name exists in `scripts` (none dangling), (c) the verify-chain sentence is generated from or equal to the order in `scripts.verify` (extract `pnpm <name>` tokens from `verify`, compare as an ordered list to the README's comma list). Mutation proof: add a dummy script to a package.json copy, delete a README row, and mis-order the chain; each must be red. Pattern to copy: `scripts/verify-parity.test.ts:47-53` (verify-chain tokens via `/pnpm ([\w:.-]+)/g`).

### 4. DOCS-03

**(a) audit mismatch as it stands today** (`pnpm audit:deps` run during research, read-only network query):
- `pnpm-workspace.yaml` `audit.ignore` lists 2 ids (GHSA-gcqx-w48m-w2h4 deepmerge; GHSA-g3hv-75wg-m249 minimatch <11.0.1). `scripts/lib/audit-exceptions.mjs` records the same 2. `scripts/supply-chain.test.ts` ("pnpm-workspace.yaml audit.ignore equals AUDIT_EXCEPTIONS exactly") passes on equality, so the two files agree with each other; the mismatch is between **both files and reality**: `pnpm-lock.yaml` has only `minimatch@11.0.9` (`:1870`, `:3895`) and no 10.x, so GHSA-g3hv-75wg-m249 (vulnerable range `>= 7.0.0, < 11.0.1` [VERIFIED: gh api advisories]) matches nothing and pnpm counts 1 ignored. **Stale entry: GHSA-g3hv-75wg-m249 (minimatch), in both `audit-exceptions.mjs:~17-24` and `pnpm-workspace.yaml` (the second `ignore` line + comment).** Remove it from both in one commit; the existing equality test then covers the pair. `launch-audit.test.ts:522` reads `AUDIT_EXCEPTIONS[0].ghsa` (deepmerge stays index 0) so it is unaffected. `docs/LAUNCH-AUDIT.md` and `docs/launch-proof/2026-10-30/README.md` mention minimatch (historical/generated; leave, or regenerate LAUNCH-AUDIT only via `pnpm audit:launch` if the owner wants).
- **New blocker, not in DOCS-03's text:** `pnpm audit --audit-level low` currently exits 1 with `1 vulnerabilities found` (low): minimatch `>=11.0.6 <=11.0.9`, patched `>=11.0.10`, 43 paths, all dev toolchain (eslint, typescript-eslint, wxt) [VERIFIED: command output; advisory published 2026-12-04]. The root `ci` leg runs `pnpm audit:deps` (`ci.yml`, step "Full dependency audit"), so every push is red until fixed. Dependabot PR #24 ("bump minimatch from 11.0.9 to 11.0.10") is the same fix. Options: (1) apply the identical lockfile bump locally (`pnpm update minimatch` or equivalent, then `pnpm install --frozen-lockfile` check) and let #24 close itself; (2) add an override `'minimatch@>=11.0.6 <=11.0.9': ^11.0.10` to `pnpm-workspace.yaml` ABOVE the `audit:` block (`supply-chain.test.ts` appends to the end of the file and expects the ignore list last; RUNBOOK `:282-284` says the same); (3) a reviewed exception (rejected: the fix exists, 8 days old, and the repo policy is fix over ignore). Recommend (1), falling back to (2) if the resolver keeps 11.0.9. Do not take 11.0.12 (released today, 2026-12-08). Verify with `pnpm audit:deps` exit 0 and "0 vulnerabilities"/ignored count 1 = recorded 1. This is a scope decision (CONTEXT defers #24); the owner must know it is forced (lessons.md 2026-12-08 already records the rule).
- Also: `scripts/lib/audit-exceptions.mjs` deepmerge `revisitBy: '2027-01-31'` stays valid.

**(b) Vitest configs importing the lane manifest without an extension** (warning text from `.tools/prepush-test-unit.log:2-17`: `(!) Your Vite config uses features that are unsupported by configLoader: 'native' ... import "../tooling/vitest/lanes" without a file extension (<file>:<line>:<col>). Add the file extension`). The 11 files that Vite's config loader reads (each needs `'.../tooling/vitest/lanes.ts'`):
`vitest.config.ts:2`, `apps/web/vite.config.ts:6`, `apps/web/vitest.browser.config.ts:7`, `apps/web/vitest.serial.config.ts:2`, `apps/web/vitest.browser-serial.config.ts:2`, `apps/extension/vitest.config.ts:5`, `apps/extension/vitest.browser.config.ts:5`, `packages/core/vitest.config.ts:2`, `packages/core/vitest.serial.config.ts:2`, `packages/brand/vitest.config.ts:2`, `scripts/vitest.config.ts:2`, `scripts/vitest.serial.config.ts:2` (that is 12; the unit log shows one warning block per loaded config). Test files `scripts/lane-configs.test.ts:8` and `scripts/lane-order.test.ts:12` import the same module without an extension but go through Vitest's own transform, not the config loader, so they are not warned about; adding `.ts` there is optional (house style elsewhere already uses `.ts`, e.g. `scripts/provider-hosts.test.ts:5`). Also `lane-configs.test.ts:18-27` imports the configs themselves extensionless (`'../packages/core/vitest.serial.config'`), same: not the loader path.
- Risk: `.ts` specifiers in config files must type-check where `tsc`/`svelte-check` covers the config (`pnpm check`). `apps/web` inherits Kit's tsconfig with `allowImportingTsExtensions` and `apps/web/src` already uses `#lib/site.ts`; `apps/extension/.wxt/tsconfig.json:12` allows it; `packages/*` and `scripts` tsconfig coverage of their config files is not verified here. Run `pnpm check` after the edit (it is in the plan's per-commit gate) and check the unit log for zero `configLoader` lines (`grep -c configLoader .tools/<log>` is 0).
- **Check command (D-13):** run `pnpm test:unit` with output teed to a log and assert no line contains `without a file extension` / `configLoader`. A permanent guard is cheap: extend `scripts/lane-configs.test.ts` or add a text oracle that every `import ... tooling/vitest/lanes` specifier in `**/vitest*.config.ts` and `apps/web/vite.config.ts` ends in `.ts` (mutation: strip one extension, red).

**(c) Guard comments citing Vitest 4.1.12** (grep, repo excluding planning/evidence): `vitest.config.ts:5` ("verified on Vitest 4.1.12"), `tooling/vitest/lanes.ts:119` ("verified on Vitest 4.1.12"), `scripts/lib/test-lane-rules.mjs:16` ("Resolved defaults per API (Vitest 4.1.12 node/browser projects, Playwright 1.63.0)"). Also `docs/test-evidence/2026-11-10.md:3` records the Vitest version of a historical run: leave it (evidence of that run, not a guard comment). `CLAUDE.md:67` says "Vitest 4" only in the history of the Kit 2 scaffold: leave. The first two statements are claims about `VITEST_MAX_WORKERS` overriding `fileParallelism:false`; re-verify (a two-line experiment) or reword to "verified on Vitest 4.1.12, still enforced on Vitest 5" rather than assert unverified Vitest 5 behaviour; the third (`DEFAULTS`: nodeTest 5000, browserTest 15000, nodeHook 10000) cites resolved defaults: confirm the Vitest 5 defaults (`testTimeout` 5000, browser 15000, `hookTimeout` 10000) from the Vitest docs before editing the version, and update Playwright "1.63.0" to the lockfile's 1.65.x in the same comment if kept. No test pins these comment strings (grep of `scripts/*.test.ts` for `4.1` is empty).

### 5. SMOKE-09: rollback

**What the RUNBOOK says today, verbatim** (`docs/RUNBOOK.md`, "## Roll back", `:54-88`):

> Preferred: revert the bad commit and push. The revert goes through the full `ci` run, so the rollback is tested like any other deploy. `git revert <bad-sha>` / `git push` ... Then watch `ci`, its `deploy` job and `live-smoke` on the revert commit, exactly as for a redeploy.
>
> A multi-commit migration ... is NOT undone by a single `git revert <bad-sha>` ... revert the whole range: `git revert --no-commit <first-sha>^..<last-sha>` ... `pnpm verify` ... `git commit -m "revert: roll back <migration name>"` Push only with the owner's approval ...
>
> Alternative, when `main` cannot be changed right away: Actions > the previous green `ci` run > **Re-run all jobs**. This rebuilds the same commit and ref (about 27 minutes) and is possible up to 30 days after the run. Re-running only the `deploy` job works only within 1 day of that run, because `actions/upload-pages-artifact@v5.0.0` keeps the `github-pages` artifact for `retention-days: 1`; after that the deploy job has nothing to publish and the full re-run is the only option. Re-runs use the original actor's privileges. A completed re-run of `ci` also triggers `live-smoke` with the old `head_sha`; verify that on the first drill.

Note the SMOKE-09 requirement text ("re-run the deploy on the previous commit") matches the *alternative*, not the *preferred* path.

**Facts established (read-only):**
- `ci.yml` (`on:` push to main, pull_request, workflow_dispatch). `concurrency: group: ci-${{ github.ref }}, cancel-in-progress: true` (workflow level). The Pages artifact is uploaded inside the `quality` root leg, step "Upload Pages artifact", gated by `matrix.target == 'root' && github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.PAGES_ENABLED == 'true'`, with **no `retention-days:`** (the action default is 1 day). The `deploy` job: `if: github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.PAGES_ENABLED == 'true'`, `needs: [hygiene, quality]`, its own `concurrency: group: pages, cancel-in-progress: false`, `environment: github-pages`.
- **Artifact retention, live check:** `gh api repos/wolfwdavid/tran_real_estate/actions/artifacts` returns **no artifacts** (the Dec 2 deploy run's `github-pages` artifact expired). Repo retention setting allows up to 90 days; the workflow does not ask for it. The last deployed commit is **b432ade** (run 46869579541, 2026-12-02; the `deploy` job took 11 s; live-smoke run 46873028694 took 82 s). Live `curl https://wolfwdavid.github.io/tran_real_estate/_app/version.json` returns `b432aded43cc8bef4a743694ef79aec40a8056d1` [VERIFIED: curl 2026-12-08].
- **Environment `github-pages`** has a custom branch policy of `main` only (`gh api .../environments/github-pages/deployment-branch-policies`). A deployment from a tag or other branch is refused; a re-run on `refs/heads/main` is allowed.
- **Re-run semantics** [CITED: GitHub Actions docs on re-running workflows and jobs; MEDIUM, confirm in drill]: a re-run keeps the original `github.sha`, `github.ref`, `github.event_name` (`push`) and uses the workflow file from that commit, but repository **variables are read at re-run time**. So the deploy `if` is true for a re-run on an older commit of `main`. A re-run attempt joins `concurrency` group `ci-refs/heads/main`: a re-run while another `ci` run for main is queued or in progress cancels it (cancel-in-progress), and a push during the re-run cancels the re-run.
- **`workflow_dispatch` of `ci` at an older ref does NOT deploy** (RUNBOOK says so, and `gate`: `event_name == 'push'`). `gh workflow run --ref` accepts only a branch or tag, never a SHA, and the environment policy would reject a tag anyway. Not a mechanism.

**Mechanisms compared:**

| Mechanism | Works? | Live SHA after | Time | Notes |
|---|---|---|---|---|
| Re-run **only the `deploy` job** of the previous green `ci` run (`gh run rerun <run-id> --job <deploy-job-id>`) | **Yes, while that run's `github-pages` artifact exists (<= 24 h after upload)** | the previous commit's SHA (what D-16 wants) | ~15 s deploy + propagation | `deploy-pages` publishes the run's artifact; no rebuild, no audit, no E2E. `workflow_run` completion triggers `live-smoke` for that old `head_sha` [ASSUMED: re-run attempts emit `workflow_run`; the RUNBOOK itself says "verify that on the first drill"] |
| **Re-run all jobs** of an older green run | In principle, but **fails today for b432ade** | previous SHA (if it succeeds) | ~20-27 min build | Rebuilds from scratch, so every live-state step runs again, including `pnpm audit:deps` (root leg) against the current advisory database: b432ade's lockfile has minimatch 11.0.9 and now fails the audit, so `quality` goes red, no artifact, no deploy. Also [ASSUMED: re-running all jobs inside the 1-day window may hit an artifact-name conflict on `github-pages`]; use deploy-only inside the window. Any recorded old commit is exposed to this time-fragility |
| `git revert` + push (documented "preferred") | Yes | a **new** SHA R (tree equal to the target), never the previous SHA | full ci (~20-27 min) + deploy + live-smoke | Tested like any deploy; the drill acceptance "version.json equals the previous SHA" cannot hold; roll forward is another revert + full ci. Correct for real incidents where the bad commit is identifiable and time is not critical |
| `workflow_dispatch` of ci | No | — | — | deploy gated on push on main |

**What the chained live-smoke does after a deploy-only rollback run** (`.github/workflows/live-smoke.yml`, `scripts/smoke.mjs:158-165, 250-290, 360-400`): trigger is `workflow_run: [ci] completed, branches [main]`; the job runs when `conclusion == 'success' && event == 'push' && head_branch == 'main'` (true for a re-run of an older push run). It checks out `workflow_run.head_sha` (the old SHA) and sets `SMOKE_EXPECT_VERSION` to it; it polls `_app/version.json` for up to 10 minutes. After the rollback deploy, served == expected, so `classifyServed` returns `ok` and the suite runs normally: **reported as success, not superseded** (superseded needs a *different* served SHA that the compare API reports `ahead` of expected; the rolled-back site is the expected one). Failure modes: (a) if a live-smoke for a *newer* commit starts after the rollback (served older than expected), compare reports `behind`, `classifyServed` returns `pending`, and it waits the 10 minutes then exits 3 (red): so do not let another push complete while rolled back; (b) if the roll-forward lands while the rollback's smoke is still polling, that run ends as superseded (exit 0 with `::notice::`), not proof (RUNBOOK says superseded is never proof), so wait for the rollback smoke to finish before rolling forward; (c) a 429 is exit 2 (re-dispatch once). The old-commit checkout means the rollback's smoke runs the old commit's tests, which must contain `pnpm smoke` (true from Phase 13).

**How to roll forward:** re-run only the `deploy` job of the newer green run (its artifact must also be < 24 h old), or push an empty commit (RUNBOOK "Redeploy", ~25 min, a new SHA), or re-run all jobs on the newer run (rebuilds the same SHA; subject to the same audit time-fragility). The first is the drill's roll-forward.

**How long the old build is live (deploy-only path):** deploy job ~15 s, propagation measured `after 0 s` on every deploy to date (RUNBOOK "First deploy facts"; Pages `Cache-Control: max-age=600` means a single cached `version.json` can lag up to 10 min, so use a cache-busting query when curling), live-smoke ~80 s for the rollback's own verification. Realistic window from approval to roll-forward: **3 to 10 minutes**. With full re-runs it would be 20 to 27 minutes each way. With revert: ~25 minutes on the bad build plus a second ~25-minute cycle.

**Can the documented path work as written?** The preferred (revert) path works but is not the drill the requirement names. The documented alternative works only partially: deploy-only inside 24 h works; "Re-run all jobs" is described as possible 30 days after, but it **cannot succeed today for the last deployed commit** (audit time-fragility) and is not safe to promise as an incident path for older commits unless the audit step is robust; also the test-pinned wording "about 27 minutes" is a little high (recent root leg ~20-21 min).

**Recommended sequencing (deviates from D-19's two pushes; requires owner sign-off because it adds a push):**
1. **Push 1** (everything but the drill): audit fix (minimatch >= 11.0.10, stale exception removed), site copy + links, README, Vitest import/comment fixes, tests. Judged by green `ci` + green chained live-smoke. Call this deploy **D1**. Today's live site is b432ade; D1 is the first deploy since.
2. **Push 2** (docs-only): the RUNBOOK rollback corrections (mechanism, windows, caveats) before the drill. Deploy **D2**. Both D1 and D2 now have unexpired Pages artifacts for 24 h.
3. **Drill (owner approves each live action, D-17):**
   - Pre-flight: no other `ci` run queued or running on `main`, no pushes planned during the drill; note `curl -s "<site>/_app/version.json?x=$RANDOM"` equals D2; `gh run list --workflow ci.yml --branch main` gives the D1 and D2 run ids; `gh run view <D1-run> --json jobs` gives the D1 `deploy` job id; `gh api repos/wolfwdavid/tran_real_estate/actions/artifacts` shows both `github-pages` artifacts unexpired.
   - Roll back (approval 1): `gh run rerun <D1-run-id> --repo wolfwdavid/tran_real_estate --job <D1-deploy-job-id>`. Confirm: deploy job green; `_app/version.json` equals D1; the chained `live-smoke` run for head_sha D1 is green (not skipped, not superseded). Record the time the rolled-back version was first served and the first request that returned D2 again.
   - Roll forward (approval 2, after the rollback's live-smoke finishes): `gh run rerun <D2-run-id> --job <D2-deploy-job-id>`. Confirm `version.json` equals D2 and the chained live-smoke for D2 is green. Do this before the 24-hour artifact windows end, and never leave the site on D1 (D-17).
   - If a deploy-only re-run is refused or the live-smoke does not chain, write down exactly what happened and fall back to the revert path for the roll-forward only if the site is still on D1.
4. **Push 3** (docs-only): the drill record (date, SHAs D1/D2, run ids, job ids, times, what differed from the RUNBOOK). Deploys D3 normally.
Alternative if the owner insists on D-19's exact two pushes: the only previous deployment is b432ade, whose artifact is gone, so a literal "previous commit" drill is impossible; the drill would have to be revert-based (not the SHA check D-16 specifies).

**Optional smallest change that makes the incident path robust:** add `retention-days: 7` (or more) to the "Upload Pages artifact" step in `ci.yml` so a deploy-only re-run is possible for a week, not a day. This is a `ci.yml` change: update `scripts/workflow-gate.test.ts` (the upload step is asserted at `:80-84`, `:288-289`, `:402`; `include-hidden-files: true` must stay) and the RUNBOOK text/`runbook.test.ts:137-143` (pins `retention-days: 1`, `30 days`, `1 day`, `original actor`) in the same commit, then run the full `pnpm test:unit` before pushing (lessons.md 2026-11-14: `ci.yml` facts are asserted in more than one file; `live-smoke-gate.test.ts` too) and `node scripts/actionlint.mjs`. Not required by SMOKE-09; recommend offering it to the owner, since without it the only rollback after 24 h is a rebuild.

**RUNBOOK corrections to make (all text-oracle-aware):**
- Roll back section: keep `git revert <bad-sha>` first (test `runbook.test.ts:123-126` requires `git revert` before `Re-run all jobs`; the range block between them, `:128-135`), then document the **single-job deploy re-run** as the fast rollback with its 24-hour artifact window and the exact `gh run rerun <run-id> --job <job-id>` / UI path; state that a full re-run rebuilds and can fail on advisories published since the original run (it re-runs `pnpm audit:deps`), so use it only as a last resort; state that a rolled-back site must not be left while another `ci` run is queued (concurrency cancel, and a newer live-smoke goes red with exit 3 while the site serves an older SHA); roll forward by re-running the newer run's deploy job within its window or by a push.
- Keep these tokens: `git revert <bad-sha>`, `git revert --no-commit`, `<first-sha>^..<last-sha>`, `pnpm install --frozen-lockfile`, `Re-run all jobs`, `retention-days: 1`, `30 days`, `1 day`, `original actor` (or update the test in the same commit).
- Drill record: no new `##` heading (`runbook.test.ts:76-80` requires exactly the twelve `#`/`##` headings); put it under `## Roll back` as a `###` subsection ("Rollback drill, 2026-12-..") or append to `## First deploy facts` (`runbook.test.ts:372-379` requires the body to contain `after \d+ s`, already true).
- The "Redeploy" paragraph and `runbook.test.ts:111-118` stay as they are.

### 6. Tests that pin text in the docs and the privacy page

| File | Pinned by | Breaks / needs extending when |
|---|---|---|
| `README.md` | nothing today | add `scripts/readme.test.ts` (D-11) |
| `docs/RUNBOOK.md` | `scripts/runbook.test.ts` (headings `:76-80`, Roll back `:120-144`, Redeploy `:110-118`, live-smoke exit-code table `:160-172`, request-volume table `:225-268`, local suites `:270-313`, First deploy facts `:372-379`, Variables table `:88-108`) and `scripts/deploy-checklist.test.ts` for DEPLOY-CHECKLIST | rollback prose edits; adding headings; removing the pinned tokens above |
| `docs/EXTENSION-INSTALL.md` | `scripts/extension-docs.test.ts:43-92, 233-237` | URL edit must keep last line, no banned words (note `official`), no store wording, privacy URL; add a Releases-URL assertion |
| privacy page `+page.svelte` | `scripts/extension-docs.test.ts:128-148` (three verbatim paragraphs, id, order), `scripts/origin-parity.test.ts:104-` (id present), `apps/web/tests/smoke/extension-link.smoke.ts` (exactly one `#browser-extension`), `marketing.spec.ts:42` (Last updated), `marketing.spec.ts:138-141`, `privacy-shared-origin.spec.ts`, `analytics.configured.spec.ts:135-139` | date bump needs the `marketing.spec.ts:42` literal changed; new Contact/Releases copy must not alter the three paragraphs; add the D-02/D-01 oracle |
| footer | `layout.spec.ts:77-91` (Legal names by role, "Equal Housing Opportunity", © line), `disclaimers.spec.ts:143-150`, `routing.spec.ts:70-78` | new anchor must be https, no `target`, host in `EXTERNAL_HOSTS` |
| audit records | `scripts/supply-chain.test.ts` ("audit.ignore equals AUDIT_EXCEPTIONS", every exception has fields, no `auditConfig`), `launch-audit.test.ts:522` | remove the stale entry from both files at once |
| lanes / config | `scripts/lane-configs.test.ts`, `lane-order.test.ts`, `runbook.test.ts:295-304` (reads `tooling/vitest/lanes.ts`) | editing `lanes.ts:119` comment must not touch the pinned `MAX_WORKERS`/serial strings |

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| External link markup | a new link component or icon in the footer | `ExternalLink` on the privacy page; one plain `<a rel="external" class={link}>` in the footer | Matches the existing pattern, avoids shared JS |
| README/script drift | a generator | one text-oracle test parsing `package.json` | The repo's house pattern (`verify-parity.test.ts`) |
| Rollback | a custom redeploy script or a manual Pages API call | `gh run rerun --job` of the existing `deploy` job | Uses the same OIDC-approved path and environment policy |
| Audit handling | a bespoke ignore mechanism | fix the dependency; keep `AUDIT_EXCEPTIONS` + `audit.ignore` equality | Policy: shipped vulns fixed, not ignored |

## Common Pitfalls

### Pitfall 1: the push is red before it starts
**What goes wrong:** `pnpm audit:deps` fails on the root leg (new minimatch advisory), so `quality` fails, no artifact, no deploy, and live-smoke is `skipped`.
**How to avoid:** the audit fix is the first commit; run `pnpm audit:deps` immediately before asking for the push (lessons.md 2026-12-08).

### Pitfall 2: the "previous commit" is not redeployable
**What goes wrong:** the previous deployed commit's artifact expired and its rebuild fails on the live audit.
**How to avoid:** deploy-only re-run within 24 h of two consecutive green deploys (sequencing above); do not plan a full re-run of b432ade.

### Pitfall 3: concurrency cancels the drill or the push
**What goes wrong:** a re-run joins `ci-refs/heads/main` and cancels any queued run (or is cancelled by a push); a newer live-smoke started while an older SHA is served goes red after the 10-minute poll.
**How to avoid:** no pushes, no Dependabot merges, no other `ci` runs during the drill; roll forward only after the rollback's live-smoke finished.

### Pitfall 4: editing a pinned paragraph
**What goes wrong:** the verbatim extension paragraphs, the install guide's last line, or the banned-word regex (`official`, `remove`, `block`) break `extension-docs.test.ts`.
**How to avoid:** add new `<p>`/sentences; run `pnpm vitest run scripts/extension-docs.test.ts` after every copy edit.

### Pitfall 5: the footer link costs headroom the oracle does not see
**What goes wrong:** the oracle passes but real transfer (with the 875 B tracker) crosses the 58 KB line on configured `tools/affordability/` (already 129 B over before the change).
**How to avoid:** plain anchor, no icon; measure with `budget:assert` and both transfer specs on the configured build; apply D-05's fallback on any red.

### Pitfall 6: the unit run output hides the config warning
**What goes wrong:** the warning is printed once per config load and is only visible in the log.
**How to avoid:** tee `pnpm test:unit` output, grep for `configLoader`/`without a file extension`, expect 0.

### Pitfall 7: README table tests that disagree on `corepack`
**What goes wrong:** the README uses `corepack pnpm ...`; CLAUDE.md/lessons say plain `pnpm`. A pin test that matches only one prefix will be brittle.
**How to avoid:** the oracle matches script names inside backticks regardless of prefix; decide once.

## Code Examples

Footer anchor (pattern source: `SiteFooter.svelte:95-100`, `ExternalLink.svelte:11`):
```svelte
<li>
	<a href="https://github.com/wolfwdavid/tran_real_estate/releases" rel="external" class={link}>
		Browser extension
	</a>
</li>
```
`EXTERNAL_HOSTS` (`apps/web/tests/e2e/routes.ts:126`): add `// Extension Releases page and the issue tracker (Phase 21).` then `'github.com',`.

Privacy page additions (copy is Claude's discretion; example within D-03/D-06):
```svelte
<h2>Contact</h2>
<p>
	To ask a question or report a problem, open an issue on the public
	<ExternalLink href="https://github.com/wolfwdavid/tran_real_estate/issues">Tran issue tracker</ExternalLink>.
	Issues there are public, so leave out personal details and API keys.
</p>
```
```svelte
<p>
	Download it from the
	<ExternalLink href="https://github.com/wolfwdavid/tran_real_estate/releases">Sponsored Listing Filter — for Zillow releases page</ExternalLink>.
</p>
```
(Prettier will reflow; per the repo's pattern keep greppable strings in a script constant if a test must match across line breaks; `extension-docs.test.ts` collapses whitespace, so a `toContain` on the URL is safe.)

Drill commands (read-only except the two approved reruns):
```bash
gh run list --repo wolfwdavid/tran_real_estate --workflow ci.yml --branch main --limit 5
gh api repos/wolfwdavid/tran_real_estate/actions/artifacts --jq '.artifacts[]|[.name,.expired,.expires_at,.workflow_run.head_sha[0:7]]|@tsv'
gh run view <run-id> --repo wolfwdavid/tran_real_estate --json jobs --jq '.jobs[]|[.name,.databaseId]|@tsv'
gh run rerun <run-id> --repo wolfwdavid/tran_real_estate --job <deploy-job-id>     # owner-approved
curl -s "https://wolfwdavid.github.io/tran_real_estate/_app/version.json?x=$RANDOM"
```

## State of the Art

| Old | Current | Impact |
|---|---|---|
| RUNBOOK: full re-run as the alternative | single-job deploy re-run within 24 h; full re-run is audit-fragile | RUNBOOK rewrite |
| 2 audit exceptions | 1 live exception (deepmerge); minimatch moved to 11.x | remove stale entry; fix new advisory |
| `import '.../lanes'` | `import '.../lanes.ts'` under Vite's native config loader | silence the warning, future-proof |

## Runtime State Inventory

Not a rename/refactor phase. Closest: **Live service config**: GitHub Pages currently serves b432ade; the `github-pages` environment and repository variables (`PAGES_ENABLED=true`, `PUBLIC_SITE_URL`, `BASE_PATH`) are live and read at re-run time. **Stored data:** none. **OS-registered state:** none. **Secrets/env vars:** `PUBLIC_CONTACT_EMAIL` stays unset and unread by the privacy page. **Build artifacts:** the Pages artifact (1 day) is the rollback asset; `.tools/` holds gitignored logs.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A re-run of a single job (`deploy`) of a successful run is allowed and publishes the original run's artifact | SMOKE-09 | The drill falls back to revert; discover on the first rerun attempt before anything is rolled back |
| A2 | Re-run attempts emit `workflow_run` and chain `live-smoke` with the old `head_sha` | SMOKE-09 | Dispatch `live-smoke` by hand (`workflow_dispatch` with `base_url` and `expect_version`) and record it; RUNBOOK already flags this |
| A3 | Repository variables are read at re-run time | SMOKE-09 | If frozen, a rerun still passes `PAGES_ENABLED` since it is `true` now |
| A4 | Full re-run inside the 1-day window may fail on the `github-pages` artifact name conflict | SMOKE-09 | Only affects advice to prefer deploy-only; harmless if wrong |
| A5 | Footer anchor costs ~40-120 B gz | Budget | Fallback D-05; must be measured |
| A6 | Vitest 5 defaults equal 5000/15000/10000 and `VITEST_MAX_WORKERS` still overrides `fileParallelism:false` | DOCS-03 (c) | Wrong comment; verify before rewording, or word it as "verified on 4.1.12" |
| A7 | `packages/*`/`scripts` tsconfig coverage accepts `.ts` import specifiers in config files | DOCS-03 (b) | `pnpm check` red; add `allowImportingTsExtensions` or leave that config extensionless with the warning accepted |

## Open Questions

1. **If the footer link busts the budget, EXT-11's "one click" cannot be met via the landing page (there is no extension mention to link).**
   - Known: tightest margin is 0.3 to 0.75 KB oracle-side; footer anchor should be tens of bytes.
   - Recommendation: measure first; if it fails, owner decides between a Learn-column link on a non-gated route only (not possible, the footer is shared) or accepting a two-click path via the privacy page. Do not raise the budget.
2. **Is the owner willing to split into three pushes (and handle #24's bump) so the drill has a recent previous deploy?**
   - Recommendation: yes; otherwise SMOKE-09 can only be a revert-based drill that cannot confirm "previous SHA".
3. **Bump `Last updated` on the privacy page?** Recommended yes (copy changed); requires the `marketing.spec.ts:42` literal.
4. **Optional `retention-days` on the Pages artifact** (owner call; touches `ci.yml` and four test files).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| gh CLI (signed in) | drill queries and reruns | yes | read queries worked | — |
| pnpm | all gates | yes | 12.18.0 via pin (plain `pnpm`) | — |
| gitleaks | `test:unit` precommit test | yes (per Phase 20 pre-push) | 8.30.1 | — |
| actionlint | `lint:workflows`, `node scripts/actionlint.mjs` | yes (`.tools/`) | 1.7.12 | — |
| Chromium | E2E, browser unit project | per earlier phases | Playwright 1.65 | — |
| Live site | drill | yes | serving b432ade | — |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (projects `scripts`, `scripts-serial`, `web`, `web-browser`, `core`, `brand`, `extension`, serial siblings); Playwright 1.65 for E2E and smoke |
| Config file | `vitest.config.ts` (root projects list), `scripts/vitest.config.ts`, `scripts/vitest.serial.config.ts`, `apps/web/playwright.config.ts` |
| Quick run command | `pnpm vitest run scripts/extension-docs.test.ts scripts/runbook.test.ts scripts/supply-chain.test.ts scripts/readme.test.ts` (readme test is new) |
| Full suite command | `pnpm test:unit` (tee the output to a log and grep for `configLoader`), then `pnpm check && pnpm lint && pnpm banned && pnpm ui:guard` |
| Site gates (D-20) | `pnpm build:root && pnpm build:sub && pnpm build:configured && pnpm csp:assert && pnpm seo:assert && pnpm budget:assert`, budget-transfer specs, `pnpm test:e2e`, `pnpm smoke:local` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DOCS-01 | Privacy page links the issues URL; old sentence and "before public launch" absent; no `mailto:`/`PUBLIC_CONTACT_EMAIL` | unit (text oracle) | `pnpm vitest run scripts/extension-docs.test.ts` (extend) or new `scripts/privacy-contact.test.ts` | extend / Wave 0 |
| DOCS-01 | Page still has "Last updated" matching the bumped date | e2e | `pnpm --filter web exec playwright test --project=root marketing.spec.ts` | edit literal at `marketing.spec.ts:42` |
| EXT-11 | Releases link in privacy section and footer; host allowlisted; https, no target | e2e | `pnpm --filter web exec playwright test --project=root routing.spec.ts layout.spec.ts` | exists, edit `routes.ts` |
| EXT-11 | Install guide contains the Releases URL; still no banned words, last line intact | unit | `pnpm vitest run scripts/extension-docs.test.ts` | exists, extend |
| EXT-11 | Budget headroom holds | e2e/oracle | `pnpm budget:assert` + budget-transfer specs on root and configured | exists |
| DOCS-02 | README verify chain and script table equal `package.json`; mutants red | unit | `pnpm vitest run scripts/readme.test.ts` | Wave 0 |
| DOCS-03 | audit.ignore equals AUDIT_EXCEPTIONS (now 1 = 1); `pnpm audit:deps` exits 0 | unit + tool | `pnpm vitest run scripts/supply-chain.test.ts`; `pnpm audit:deps` | exists |
| DOCS-03 | Lane manifest imported with `.ts` everywhere; unit log has no `configLoader` | unit + log grep | extend `scripts/lane-configs.test.ts` or text oracle; `pnpm test:unit | tee` then grep | Wave 0 (oracle) |
| DOCS-03 | No guard comment cites 4.1.12 | unit (text oracle) | grep in the same oracle | Wave 0 |
| SMOKE-09 | RUNBOOK rollback section states the working mechanism and keeps pinned tokens; drill record present | unit | `pnpm vitest run scripts/runbook.test.ts` (extend) | exists |
| SMOKE-09 | Live drill performed and recorded | manual + owner approval | the drill commands above; evidence = run ids, `version.json` before/after, live-smoke conclusions | manual-only (live, owner-approved) |

### Sampling Rate
- **Per task commit:** the quick run command for the files touched plus `pnpm lint` (Prettier reflows `.svelte` and `.md`).
- **Per wave / before any push:** full `pnpm test:unit`, `pnpm audit:deps`, builds + `smoke:local` + `budget:assert`, E2E on both base paths.
- **Phase gate:** green `ci` + chained live-smoke on push 1; the drill record push judged the same way.

### Wave 0 Gaps
- [ ] `scripts/readme.test.ts` for DOCS-02 (D-11), mutation-proved.
- [ ] D-02 oracle (extend `extension-docs.test.ts` or `scripts/privacy-contact.test.ts`).
- [ ] Config-import-extension oracle and no-4.1.12 oracle (DOCS-03).
- [ ] Mutation proofs for each new gate (D-21): remove the sentence ban, break the README pin, strip one `.ts`.

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V5 Input Validation | no new input | n/a |
| V14 Configuration / supply chain | yes | `pnpm audit` gate; fix over ignore; override above `audit:` block |
| V10 Communications | links only | https, `rel="external"`, no `target`, no new `connect-src` |

### Known Threat Patterns
| Pattern | STRIDE | Mitigation |
|---|---|---|
| Reverse tabnabbing from external links | Spoofing | Same-tab navigation, no `target="_blank"` (pinned by `routing.spec.ts`) |
| Secrets/PII posted to a public tracker | Information disclosure | D-03 copy tells visitors not to post personal details or API keys |
| Rolling back to a build with a known vulnerability | Tampering | The rollback target is a previous green deploy; record and re-fix forward immediately |
| Dependency advisory in dev toolchain | Tampering | minimatch >= 11.0.10; no ship-path exposure (dev only, 0 matches in build) |

## Sources

### Primary (HIGH confidence)
- Repository files read at the cited lines: `.github/workflows/ci.yml`, `.github/workflows/live-smoke.yml`, `scripts/smoke.mjs`, `scripts/runbook.test.ts`, `scripts/extension-docs.test.ts`, `scripts/supply-chain.test.ts`, `scripts/lib/audit-exceptions.mjs`, `pnpm-workspace.yaml`, `package.json`, `vitest.config.ts`, `tooling/vitest/lanes.ts`, `SiteFooter.svelte`, `ExternalLink.svelte`, privacy `+page.svelte`, `routes.ts`, `routing.spec.ts`, `19-VERIFICATION.md`, `.tools/prepush-budget.log`, `.tools/prepush-test-unit.log`
- Live queries 2026-12-08: `gh run list`, `gh api .../actions/artifacts` (empty), `.../environments/github-pages`, `.../deployment-branch-policies`, `gh api advisories/GHSA-3924-r96c-gp9w`, `pnpm audit:deps` (red), `npm view minimatch`, `curl _app/version.json` (b432ade)

### Secondary (MEDIUM)
- GitHub Actions documentation on re-running workflows and jobs, concurrency, `workflow_run` (behaviour of re-run attempts not exercised in this research; drill is the proof)

### Tertiary (LOW)
- Footer byte cost and Vitest 5 default timeouts (unmeasured / unverified, flagged A5, A6)

## Metadata

**Confidence breakdown:**
- Standard stack / code facts: HIGH (read at file:line)
- Rollback mechanism: MEDIUM (artifact and workflow facts verified; re-run chaining unproven until the drill)
- Budget: MEDIUM (recorded figures verified; footer delta must be measured)
- Pitfalls: HIGH

**Research date:** 2026-12-08
**Valid until:** 2026-12-09 for the rollback and audit facts (the live site, the artifact window and advisories change daily); 30 days for the rest
