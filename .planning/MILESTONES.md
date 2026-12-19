# Milestones

## v1.3 Portal Features (Shipped: 2026-12-19)

**Delivered:** Each portal has its next feature and the site has three public trust pages, all browser-only at $0: renter price-drop and no-longer-listed badges, investor what-if sliders and an owned-property portfolio, agent follow-up tasks as a calendar file, a public Fair Housing checker, a "What Tran never does" page, an on-site extension install page, and HUD Fair Market Rent beside the RentCast estimate. Delivery state: `main` is on GitHub and the live origin serves `4c817f38` (ci 50507944998 and live-smoke 50511245336 green, `_app/version.json` checked 2026-12-19).

**Phases completed:** 5 phases (22-26), 45 plans (task count not recorded in the summaries)
**Timeline:** 2026-12-09 → 2026-12-18 (10 days of work; live 2026-12-19), 298 commits, 388 files changed (+83,082 / −2,096)
**Git range:** `ae58d693` (docs: start milestone v1.3 Portal Features) → `4c817f38` (docs: record the full gate rerun after the v1.3 close-outs)
**Audit:** `milestones/v1.3-MILESTONE-AUDIT.md` (status `tech_debt`: 22/22 requirements, 5/5 phases closed, 9/9 integration seams wired, 4/4 flows; nine device or account UAT rows deferred)

**Key accomplishments:**

1. **Public pages (Phase 22).** A zero-network Fair Housing checker that never shows a pass state, a "What Tran never does" page whose statements are each bound to a test or gate, and an extension install page with Chrome and Edge steps and checksums; all three in the footer, sitemap and gates, with no CSP host added.
2. **Renter price badges and agent calendar export (Phase 23).** "Price dropped" and "No longer listed" badges from stored history only, at zero RentCast calls, with per-saved-search counts; one task or all open tasks export to an `.ics` file with a preview, stable ids so a re-import updates events, and contact details off unless the agent opts in.
3. **Investor sensitivity sliders (Phase 24).** Rent, rate and vacancy levers with baseline and adjusted results side by side, break-even points, and the saved deal, autosave, memo and print held on the baseline until "Apply to deal".
4. **Owned portfolio (Phase 25).** Owned properties by manual entry or "Mark as owned", per-property results from the analyzer math, totals, debt and equity, lease ends, and backup coverage; the milestone's only Dexie bump (version 8), with older backups still importing.
5. **HUD Fair Market Rent (Phase 26).** A committed FY2027 file (2,423 areas) served same-origin and fetched on need, shown as a separately labelled, caveated benchmark on the renter fair-rent card and the analyzer with no HUD call, no token and no RentCast call; the build fails when the file is a fiscal year stale and the refresh is one documented command.
6. **Gate at close.** 8,724 unit tests; Playwright root 1,342, sub 1,322 and configured 56 passed with no retries; smoke, CSP, SEO, budget, dependency audit, secrets and extension suites green on fresh builds (recorded in the audit).

### Known Gaps

Accepted as tech debt at completion (the owner delegated the UAT on 2026-12-18; full list in `milestones/v1.3-MILESTONE-AUDIT.md`):

- **Nine UAT rows not checked** because they need a real device or account. None is a pass: 22 row 2 (install steps with a real release zip); 23 rows 1, 2, 6 and 8 (calendar import and re-import in Google, Apple and Outlook; download on iOS and Android; calendar wording; one live RentCast search); 24 row 9 (screen reader, optional); 25 row 15 (real phone keyboard); 26 rows 7 and 16 (HUD terms page, screen reader).
- **The price-drop badge may never show on live results.** Until 23 row 8 is run, it is unknown whether live RentCast payloads carry `history`.
- **Calendar export has no keyless demo** (W2, kept by design): sample tasks are excluded.
- **`fmr.json` is 804 KB raw** against a 600 KB plan bound (154 KB compressed, fetched on need), accepted in UAT.
- **Phase 26 review info items IN-01..IN-07** are unchanged.
- **`docs/LAUNCH-AUDIT.md` is still the November version.**
- **Carried from v1.2, untouched by owner decision:** budget oracle warnings, EXT-10 on a real tag, Dependabot PRs, the README Routes table, the pending HUMAN-UAT ledger rows and LIVE-05.

Known deferred items at close: 38 by the open-artifact scan (17 UAT files, 21 verification files, most from v1.0 to v1.2; see STATE.md Deferred Items)

Archives: `milestones/v1.3-ROADMAP.md`, `milestones/v1.3-REQUIREMENTS.md`, `milestones/v1.3-MILESTONE-AUDIT.md`.

## v1.2 Maintenance & Release Hygiene (Shipped: 2026-12-08)

**Delivered:** The live smoke is a trustworthy signal (paced, no ignored 429, no false red on a superseded push), the JS size gate counts what a route really loads under SvelteKit 3 with 2 KB of headroom, a broken build, a malformed workflow or an unverified tag can no longer reach deploy or release, the privacy page and README say what is true, and the rollback is proven on the live site. No new portal features. Delivery state: the live origin serves `dfd7615`; the drill record, review fixes, milestone audit, slider fix and this archive are pending the final owner-approved push.

**Phases completed:** 4 phases (18-21), 24 plans (task count not recorded in the summaries)
**Timeline:** 2026-11-21 → 2026-12-08 (17 days), 105 commits, 276 files changed (+15,153 / −1,877; 76 of them under `.planning/`)
**Git range:** `f91b91b` (chore: remove REQUIREMENTS.md for v1.1 milestone) → `e88d511` (fix(web): load the affordability slider once and survive a failed import)
**Audit:** `milestones/v1.2-MILESTONE-AUDIT.md` (status `tech_debt`: 14/14 requirements, 4/4 phases verified, 0 broken integration, 4/4 flows)

**Key accomplishments:**

1. **Live smoke stability (Phase 18).** A nine-route third-party sample, one shared service worker install and SEO share tags read from HTML cut the live suite from 121 to 84 tests (projected 1,535 requests against a 1,600 ceiling pinned in the RUNBOOK); a 429 is never ignored and a superseded SHA ends green with a notice; three consecutive pushes each had a green chained live-smoke run (45464746530, 45474914496, 45541492177).
2. **Honest JS budget (Phase 19).** `assert-budget` counts the Kit 3 boot closure and a browser cross-check agrees at 0 B on all nine gated routes; error-node, slider and shell-chunk cuts put every route at or under 58 KB with the 60 KB limit unchanged; Dependabot group PR #20 merged green on both budget steps (`624f9e3`).
3. **Release and deploy gates (Phase 20).** The smoke suite runs on all three CI legs before deploy, actionlint runs over every workflow, `pnpm verify` runs the same commit-hygiene check as CI under a parity test, and `extension-release.yml` creates no release unless a push-triggered `ci` run on `main` is green for the tagged commit; delivered on ci 48162908487 and live-smoke 48168194839 at `b79fc02`.
4. **Site and records match the repository (Phase 21).** The privacy page shows the GitHub issues contact route, the footer and install guide link to the extension Releases page, the README matches the verify chain, test projects, builds and scripts, and the audit ignore list, lane-manifest import and guard comments are corrected (ci 48192295287 and live-smoke 48195914670 at `dfd7615`).
5. **Rollback drilled on the live site (Phase 21).** Pages artifact retention set to 7 days; the RUNBOOK's rollback was found unworkable as first written (1-day retention, "Re-run all jobs" rebuilds) and rewritten as a deploy-only re-run of the tested artifact; drilled on 2026-12-09 UTC (live-smoke 48207933492 expecting `4ee9176`, then 48208706381 expecting `dfd7615`; old build live 5 min 46 s).

### Known Gaps

Accepted as tech debt at completion (owner choice 2026-12-08, after fixing the affordability slider bug in `e88d511` and the stale records in `9657700`; full list in `milestones/v1.2-MILESTONE-AUDIT.md`):

- **Phase 19 review.** Warnings WR-01 to WR-05 (the budget oracle fails open if Kit's boot script changes shape; the shell chunk split depends on rolldown chunk-name ordering) and the info items are open; the slider fix's once-only guard is not mutation-proven.
- **EXT-10 never run on a real tag.** The `ci-status` step has not run on an `ext-v*` tag push with the workflow token.
- **Dependabot PRs #23, #21, #13 and #11 open** (#23 green only on a base that predates the Phase 20 gates; #13 targets an adapter-static major the repo has left).
- **README Routes table** lacks about 13 of 44 routes.
- **Owner rows.** 67 HUMAN-UAT rows pending; LIVE-05 (Search Console sitemap read, L86/L99) still carried.
- **Phase 18.** SMOKE-08 is not in any SUMMARY frontmatter, `18-VALIDATION.md` has `nyquist_compliant: false`, no code review exists, and the live request figure is a projection from the emulator.
- **Info findings** in the Phase 20 and 21 reviews are open.

Archives: `milestones/v1.2-ROADMAP.md`, `milestones/v1.2-REQUIREMENTS.md`, `milestones/v1.2-MILESTONE-AUDIT.md`.

## v1.1 Launch & Hardening (Shipped: 2026-11-20)

**Delivered:** The v1.0 build is live at `https://wolfwdavid.github.io/tran_real_estate/`, every deploy is followed by a read-only live smoke, the debt carried out of v1.0 is closed, the test suites are deterministic under load, the toolchain is on pnpm 12, SvelteKit 3 and Vitest 5, and the Zillow extension is published as the `ext-v0.1.0` GitHub Release. No new portal features.

**Phases completed:** 6 phases (12-17), 72 plans, 143 tasks
**Timeline:** 2026-10-29 → 2026-11-20 (22 days), 332 commits, 960 files changed (+55,343 / −5,870)
**Git range:** `a60413c` (docs(v1.0): milestone audit) → `1679237` (docs(17-05): record the green ci and live-smoke runs)
**Audit:** `milestones/v1.1-MILESTONE-AUDIT.md` (status `tech_debt`: 39/41 requirements, 6/6 phases verified, integration 20/24 clean with 0 broken, 3/3 flows)

**Key accomplishments:**

1. **Go-live readiness and a local smoke suite (Phase 12).** History rewritten to carry no assistant attribution, every build stamped with its commit SHA, `PUBLIC_SITE_URL` driving every absolute URL and the extension's origin, and a fail-closed, read-only smoke suite green on three local builds.
2. **Live origin (Phase 13).** First green CI on GitHub, first deploy, `live-smoke.yml` chained behind every deploy, GTM-01..03 proven and GTM-04 cut, one owner HUMAN-UAT ledger in place of twelve files, a launch-proof bundle and `docs/RUNBOOK.md`.
3. **Carried debt closed (Phase 14).** Nine v1.0 follow-ups closed to their sourced definitions of done, including the UI-level backup round-trip, the bounded-wait scheduler lock and the 60 KB JS budget as a hard gate on the marketing pages.
4. **Load-deterministic test lanes (Phase 15).** Timing-budget tests in serial lanes, a mechanical guard against unannotated timeout raises and retries, capped workers, pass-on-retry fails CI, and a dated evidence file.
5. **Toolchain (Phase 16).** pnpm 12, SvelteKit 3.1 with adapter-static 4 and the service worker on `$app/manifest`, Vitest 5; each step gated by `pnpm verify` and the local smoke, closed by a deploy and a green live smoke; audit exceptions down from five to two.
6. **Extension release (Phase 17).** `ext-v0.1.0` published from a hardened release workflow (dispatch dry-run, draft releases, tag-on-main and version checks, zip entry allowlist) with checksums and a changelog; checked on live Zillow (three ad-slot items dimmed, no property card marked).

### Known Gaps

Accepted as tech debt at completion (owner choice 2026-11-20; full list in `milestones/v1.1-MILESTONE-AUDIT.md`):

- **LIVE-05 partial.** The checklist corrections are done; the Search Console sitemap read is still carried (HUMAN-UAT L86, L99).
- **EXT-09 cut.** The owner decided on 2026-11-20 to distribute through the GitHub Release only; nothing was submitted to Edge Add-ons. The listing copy, logo and screenshots are kept unused.
- **W1/W2: JS budget.** The weekly Dependabot minor/patch PR (#18) fails CI on the budget (0.06 KB headroom on `tools/cash-on-cash`), and the budget oracle undercounts under Kit 3 (59.78 KB counted against 62.85 KB measured).
- **W3/W4: workflow order.** CI does not run the smoke suite before deploying; the release workflow does not check that ci was green for the tagged commit.
- **W5: privacy page.** The live page still says contact details will be posted before public launch.
- **Not checked on live Zillow:** the reveal click, the popup count line and Edge. L93 lacks the terms "Updated" date and quoted wording.
- **68 owner HUMAN-UAT rows pending**, 2 carried.

Known deferred items at close: 26 (see STATE.md Deferred Items)

## v1.0 MVP (Shipped: 2026-10-29)

**Delivered:** Tran Real Estate Tools v1: one statically built SvelteKit app with three portals (renters, investors, agents), a $0 browser-only architecture where every user brings their own RentCast and LLM keys, a launch surface with SEO tool pages and a first-party analytics beacon, and a hide-only Zillow sponsored-listing browser extension. Built and verified locally; the live demo waits on the owner creating the `tranrealestate` GitHub org and pushing.

**Phases completed:** 11 phases, 209 plans, 475 tasks
**Timeline:** 2026-09-13 → 2026-10-29 (47 days), 1,206 commits, 1,849 files, ~165k lines of TypeScript, Svelte, CSS and scripts (excluding generated output)
**Git range:** `213f4b6` (chore: workspace root) → `a60413c` (docs(v1.0): milestone audit)
**Audit:** `milestones/v1.0-MILESTONE-AUDIT.md` (status `tech_debt`: 58/58 requirements wired, 0 broken flows, owner-gated debt)

**Key accomplishments:**

1. **Security-first static platform (Phases 1-3).** Hash-mode meta CSP with a seven-host `connect-src`, frame guard, SHA-pinned CI with gitleaks and a real-data guard on every commit, and a local key vault (per-tab session by default, opt-in remember, optional PBKDF2 + AES-GCM passphrase lock) with Dexie storage, JSON backup/restore and persistent-storage handling.
2. **Budget-guarded data and AI layers (Phases 4-5).** A single RentCast gateway with IndexedDB cache, request dedupe, a visible monthly call meter and a hard stop at 40 of 50 free calls; synthetic demo fixtures with onboarding; raw-fetch streaming adapters for Claude, OpenAI, Gemini and OpenRouter behind one `GenerationPanel`; a deterministic Fair Housing checker that gates every AI housing text before it can be copied or sent.
3. **Three demo-credible portals (Phases 6-9).** Renter saved searches with "new since last visit", fair-rent check and outreach drafts; investor deal analyzer (cap rate, NOI, cash flow, cash-on-cash, DSCR), buy-box alerts, market dashboards and an exportable AI memo; agent lead form via Web3Forms with paste-import, local CRM with follow-ups, a content studio (listing, social pack, reel script) and a printable Market Snapshot report with disclosure gates.
4. **Launch hardening and go-to-market (Phase 10).** Portal tour and sample-data onboarding, per-portal waitlist and feedback forms, free SEO calculator pages with sitemap and share cards, a GPC/DNT-honouring first-party Umami beacon switched on by repo variables, 60 KB per-route JS budgets, and a generated launch audit (`docs/LAUNCH-AUDIT.md`) whose every row derives from test evidence.
5. **Zillow sponsored-listing filter extension (Phase 11).** WXT MV3 extension with label-first detection plus ad-slot selectors, dim-with-reveal, a toolbar popup with toggle and count, permissions limited to storage and zillow.com, a mutation-tested zero-network oracle over the production manifest/bundle/zip, a gated GitHub Releases workflow, install guide and Edge Add-ons listing copy.
6. **Verification discipline.** 6,647 unit tests, 2,327 Playwright E2E tests with axe at WCAG 2.2 AA on every route in keyless and keyed states, Nyquist-compliant validation maps for all 11 phases, mutation-tested oracles for CSP, SEO, budget, supply chain and the extension, and a composed `pnpm verify` chain that CI mirrors.

### Known Gaps

Accepted as tech debt at completion (owner-gated; see `milestones/v1.0-MILESTONE-AUDIT.md`):

- **GTM-01..GTM-04 (Phase 10) stay `Pending`.** The code shipped and verified locally; proof (Umami pageviews, Web3Forms delivery, share-card unfurl, Search Console) needs the live origin and the owner's accounts.
- **No live demo yet.** The repository has no git remote; the owner must create the `tranrealestate` org and `tranrealestate.github.io` repo, push `main`, enable Pages and walk `docs/DEPLOY-CHECKLIST.md`.
- **77 owner HUMAN-UAT rows** across the 11 phases (real keys, real devices, live origin, Edge Partner Center, Zillow Terms of Use read, three product decisions).
- Small follow-ups carried forward: origin drift test between the extension and the web app, a UI-level backup round-trip spec across all portal stores, tailwind-merge dropping a font-size token class, ListingCard address-link id, print recheck without notes, save-gate reason text, one load-sensitive saved-search spec, four low audit exceptions to revisit by 2027-01-31 or on the Kit 3 migration.
