# Tran Real Estate

## What This Is

Tran Real Estate is a go-to-market (GTM) SaaS platform: one Svelte web app with three portals — **Renters**, **Investors**, and **Agents** — covering the entire United States. It replaces "refreshing Zillow all day" with tools that bring matching listings, deal math, and outreach to the user, powered by legitimate listing data (RentCast) and AI drafting. v1 runs at $0 infrastructure cost: a static site on its own GitHub Pages origin where each user brings their own data and AI API keys.

## Core Value

A visitor in any of the three portals can go from "what I'm looking for" to an actionable result — matching listings, an analyzed deal, or a ready-to-send message — in minutes instead of hours, using only legitimate data sources.

## Requirements

### Validated

Validated in Phase 1: Foundation, Origin & Security Baseline (2026-09-22) — all locally provable behaviour verified (35/35 must-haves, `pnpm verify` green: 134 unit tests, 30 browser tests, CSP oracle, secret and real-data scans, actionlint). Live-origin checks stay deferred until the owner creates the GitHub org (see `docs/DEPLOY-CHECKLIST.md`).

- ✓ FND-01 — Every route prerendered; deep-link refresh and branded 404 proven under root and `/tran_real_estate` base paths (Phase 1)
- ✓ FND-02 — Strict hash-mode CSP meta on every page with the exact 7-host `connect-src`; independent oracle + mutation tests (Phase 1)
- ✓ FND-03 — App stays hidden inside cross-origin frames (`<html hidden>` + external frame guard), proven in three iframe variants (Phase 1)
- ✓ FND-04 — Typecheck, lint, unit, E2E and axe gates run locally and in the CI workflow; Pages deploy job fully written but gated on `PAGES_ENABLED` (Phase 1)
- ✓ FND-05 — Pre-commit gitleaks + real-data/CoStar guard proven to block staged secrets and PII; CI scans full history (Phase 1)

Validated in Phase 2: Brand System, Marketing & Legal Pages (2026-10-05) — 5/5 must-haves verified against the codebase; `pnpm verify` green in one run (205 unit tests, 306 browser tests on both base paths, CSP oracle on 14+14 pages, banned-terms gate, secret and real-data scans, actionlint). Three owner-gated items (375px aesthetic pass, professional legal review, live-origin checks) are parked in `02-HUMAN-UAT.md`.

- ✓ BRND-01 — Warm-editorial landing (Fraunces + Inter self-hosted, token palette with WCAG-AA contrast gate) routes to the three portals; no third-party requests (Phase 2)
- ✓ BRND-02 — For Renters / Investors / Agents pages from one typed content file and shared template; banned-terms gate in `verify` and CI with a non-vacuity test (Phase 2)
- ✓ BRND-03 — Every page passes axe WCAG 2.2 AA at 1280 and 375px, with the menu open and on the 404 page; no horizontal scroll (Phase 2)
- ✓ BRND-04 — Privacy, Terms (not a brokerage; not investment, legal or tax advice), Fair Housing and Data-coverage pages reachable from every page's footer (Phase 2)
- ✓ BRND-05 — Portals nav with prerendered `aria-current` on every app page; disclosure menu below 640px with keyboard/Escape behaviour (Phase 2)

Validated in Phase 3: Local Platform: Storage, Key Vault & Backup (2026-10-05) — 6/6 must-haves verified against the codebase; `pnpm verify` green in one run (577 unit tests, 454 browser tests on both base paths, CSP oracle on 14+14 pages, `ui:guard`, banned-terms gate, secret and real-data scans, actionlint); 37/37 validation rows walked, 28-row mutation ledger. Nine real-device checks (Android/desktop install, iOS Add to Home Screen, Firefox persist prompt, Safari persistence, offline launch, real-key smoke) are parked in `03-HUMAN-UAT.md` until the org origin exists.

- ✓ PLAT-01 — Settings API-keys section for RentCast, Anthropic, OpenAI, Gemini and OpenRouter from one provider registry (hosts ⊆ CSP `connect-src`, header auth only); "where your key goes" explanation; one-action forget-all broadcast to every open tab (Phase 3)
- ✓ PLAT-02 — Session-only keys by default (`sessionStorage`); opt-in "remember on this device" migrates keys into the `tran-secrets` IndexedDB table and asks for persistent storage inside the click (Phase 3)
- ✓ PLAT-03 — Passphrase lock with envelope encryption (per-tab DEK), 12-char minimum, 5-attempt cooldown doubling 30 s → 300 s persisted across reload, cross-tab lock, honest "what a passphrase does and does not do" callout (Phase 3)
- ✓ PLAT-04 — JSON export over registered tables only with a raw + JSON-escaped key scan that refuses key-bearing data; import previews added/changed/replaced rows, merges newest-wins in one rw transaction, migrates older schema versions (Phase 3)
- ✓ PLAT-05 — Storage section shows the persistence grant; app-wide `AppNotice` shows "last backup N days ago" once overdue (and "Your keys are locked" first when both apply), live-updating on export, snooze and import (Phase 3)
- ✓ PLAT-06 — PWA manifest, allowlist-only precache service worker (same-origin GET, no runtime caching), pre-hydration `beforeinstallprompt` capture, Install section with iOS Add-to-Home-Screen tip (Phase 3)

Validated in Phase 4: Data Layer: RentCast Gateway, Budget Guard & Demo Fixtures (2026-10-05) — 5/5 must-haves verified against the codebase; `pnpm verify` green in one run (1384 unit tests including the new real-Chromium component project, 496 browser tests on both base paths, CSP oracle on 14+14 pages, fixture drift check, secret and real-data scans over 734 files, actionlint); 54/54 validation rows walked; 8 planned guards plus 15 further mutation runs recorded. Fourteen real-key checks (U1–U14) are parked in `04-HUMAN-UAT.md` until the owner creates a dedicated endpoint-restricted RentCast key.

- ✓ DATA-01 — Without a key every data type (rental and sale listings, rent/value estimates, zip market stats) is served from seeded synthetic fixtures for three invented metros through the same gateway port, badged "Sample data" in the status bar and on every provenance chip; fixtures are PII-scanned with planted-case proof and drift-checked in verify and CI (Phase 4)
- ✓ DATA-02 — Compact meter on every portal route and the full meter in Settings "RentCast usage"; every call-spending action carries a `CostLabel` computed by `estimateCost()` before it runs (Phase 4)
- ✓ DATA-03 — Append-only ledger with reserve-then-settle in one IndexedDB transaction, user-editable cap (default 40, typed "overage" above 50), single-use over-cap grants behind a confirm dialog; proven by call-count tests: 60 calls block #41, 10 re-renders spend 0, 5 due saved searches run once per 24 h even across two tabs (Phase 4)
- ✓ DATA-04 — Cache-first reads return the original "as of" stamp and spend 0; in-flight dedupe and a serial queue; explicit "Refresh (1 call)" bypass (Phase 4)
- ✓ DATA-05 — Locked error taxonomy from `@tran/core/request` rendered by `GatewayError` with specific copy for invalid key, restricted key, rate limit (with countdown), budget cap reached and no results; "Test key (0 calls)" in Settings reports valid / invalid / restricted without a billed call (Phase 4)

Validated in Phase 5: AI Layer: Providers, Streaming & Fair Housing Guardrails (2026-10-05) — 4/4 must-haves verified against the codebase; `pnpm verify` green in one run (2541 unit tests including real-Chromium component tests, 566 browser tests on both base paths with every provider mocked, CSP oracle on 14+14 pages, secret and real-data scans, actionlint). Ten owner-gated checks (H1–H10: deployed-origin CORS per provider, real spend-limited keys, model-ID recheck by 2026-10-18, legal review of the lexicon wording) are parked in `05-HUMAN-UAT.md`.

- ✓ AI-01 — Anthropic, OpenAI, Gemini and OpenRouter raw-`fetch` streaming adapters (no SDKs; Gemini key in the `x-goog-api-key` header only) behind one `LlmProvider` port; `runGeneration` streams with a working Stop that keeps partial text; "Test connection" distinguishes ok / cors-blocked / auth / quota / network; a keyless Fixture provider streams pre-linted sample output; "AI drafting" is Settings section 3 (Phase 5)
- ✓ AI-02 — Deterministic 41-entry Fair Housing lexicon (FHA §3604(c) classes plus state additions, each entry sourced) with a ReDoS-guarded Unicode matcher; 42 bad / 40 neutral suite rows, every entry proven load-bearing by leave-one-out; `block` findings disable all exits until the alternative is applied, `warn` findings need an explicit acknowledgement; inline highlights with popover explanation and one-click "Use alternative" (Phase 5)
- ✓ AI-03 — Prompt inputs pass through `redactPii` with a "What will be sent" preview; a Gemini client-data dialog (Cancel default, session-only acknowledgement) plus an adapter-level `consent-required` guard; E2E proves cancel sends zero requests (Phase 5)
- ✓ AI-04 — `GenerationPanel` exposes exactly Copy, Open in email (`mailto:`) and Mark as sent; enforced by an ESLint boundary for `lib/ai/**`, a TypeScript import-graph walk with a planted non-vacuity case, and a single-implementation assertion (`mailto:` and `navigator.clipboard` appear only in `exits.ts`) (Phase 5)

Validated in Phase 6: Renter Portal (2026-10-06) — 8/8 must-haves verified against the codebase; `pnpm verify` green in one run (3180 unit tests, 774 browser tests on both base paths with a deny-all network harness, CSP oracle on 17+17 pages, scoped renter banned-terms gate, secret and real-data scans, actionlint); 44/44 validation rows walked; a full live-mode renter journey spends exactly 3 RentCast calls. Twelve owner-gated checks (R1–R12: real-key journey, real OSM tiles and attribution, the real 24-hour saved-search boundary, real AI key, real phones and screen readers) are parked in `06-HUMAN-UAT.md`.

- ✓ RENT-01 — Search any US city or ZIP with one fetch-wide RentCast call; price, bedrooms, property type and "listed within N days" filter locally at 0 calls; URL state restores without spending; 500-row truncation offers one explicit "Narrow on RentCast (1 call)"; keyless sample search (Phase 6)
- ✓ RENT-02 — Sortable list in pages of 24 and a lazily loaded Leaflet + OpenStreetMap map with clustering, keyboard-operable pins, desktop split view and list↔map linking; sample mode draws a backdrop with zero tile requests (Phase 6)
- ✓ RENT-03 — Listing detail resolves at 0 calls from shortlist, cache or fixtures, with price/event history including Delisted/Relisted, sparkline, safe `tel:`/`mailto:` contact links and look-it-up-elsewhere links (Phase 6)
- ✓ RENT-04 — Save/rename/delete up to 10 searches; "N new since last visit" counts only listings still matching the saved filters; re-runs ride Phase 4's once-per-24-hour scheduler, proven under a controlled clock (Phase 6)
- ✓ RENT-05 — Shortlist board with Saved/Contacted/Toured/Applied/Signed status sections, explicit notes, confirmed removal and rent-change notices, all from stored snapshots at 0 calls (Phase 6)
- ✓ RENT-06 — Fair-rent check: ZIP median by bedroom count (0 calls when cached) and an optional rent estimate with range, confidence and up to 10 comparables, each cost shown before the single call (Phase 6)
- ✓ RENT-07 — Outreach draft from six Fair-Housing-safe inputs through the Phase 5 panel; a flagged phrase blocks every exit; the only outbound path is the renter's own email client (Phase 6)
- ✓ RENT-08 — Zero-call affordability calculator at `/renter/affordability/` as an import-free shared component (Phase 6)

Validated in Phase 7: Investor Portal (2026-10-06) — 6/6 must-haves verified against the codebase; `pnpm verify` green in one run (4140 unit tests, 1062 browser tests on both base paths, CSP oracle on 25+25 pages, nine hand-checked reference deals exact to the cent, secret and real-data scans, actionlint); 57/57 validation rows walked; a keyed investor demo journey spends exactly 6 RentCast calls. Thirteen owner-gated checks (I1–I13) and two copy sign-offs (S1–S2) are parked in `07-HUMAN-UAT.md`.

- ✓ INV-01 — Pure integer-cents deal analyzer (NOI, cap rate, cash flow, cash-on-cash, DSCR, GRM, 1% rule, amortization, editable expense lines) matching nine reference cases exactly, with property-tested invariants; `/investor/analyze/` with live results and draft autosave (Phase 7)
- ✓ INV-02 — Fully manual entry proven at zero calls; "Autofill rent/value estimate (1 call)" shows cost first, never overwrites typed values without confirmation, and tags filled fields with provenance (Phase 7)
- ✓ INV-03 — Saved deals list with sort and confirmed delete; compare up to three deals with Highest/Lowest marks by color and icon, stacked at phone width (Phase 7)
- ✓ INV-04 — Buy boxes over for-sale listings on Phase 4's saved-search scheduler (no second scheduler), new-since flags, zero-call quick metrics from ZIP median rent, "Load ZIP rents (1 call)" and "Deep analyze (2 calls)" (Phase 7)
- ✓ INV-05 — Watch up to five ZIPs; rent-trend-by-bedroom and price-to-rent LayerChart dashboards with data-table alternatives and null months as gaps; a ZIP costs one call only when uncached (Phase 7)
- ✓ INV-06 — `investor/memo.v1` receives only formatted analyzer facts and notes; a numeric post-check flags any number not in the analysis, an advice-language check blocks promises; chrome-free `/print/memo/` prints to PDF with the not-investment-advice disclaimer top and bottom (Phase 7)

Validated in Phase 8: Agent Portal: Profile, Lead Intake & CRM (2026-10-07) — 5/5 success criteria and 7/7 requirements verified against the codebase; artifacts and key links of all 27 plans verified. Seven owner-gated checks (real Web3Forms delivery, paste-back from real mail clients and more) are parked in `08-HUMAN-UAT.md`.

- ✓ AGT-01 — Agent profile (name, brokerage, license number, state, logo, brand colors, postal address) automatically appends the required disclosures to exports and generated content (Phase 8)
- ✓ AGT-02 — Shareable inquiry page emails new leads through the agent's own Web3Forms key, with spam protection (Phase 8)
- ✓ AGT-03 — Lead import by pasting a lead email or manual entry, with duplicate detection (Phase 8)
- ✓ AGT-04 — Drag-and-drop pipeline New → Contacted → Touring → Offer → Closed (Phase 8)
- ✓ AGT-05 — Follow-up tasks with a due-today queue on opening the app (Phase 8)
- ✓ AGT-06 — AI follow-up email drafts with CAN-SPAM elements (postal address, opt-out line) (Phase 8)
- ✓ AGT-07 — Contact CSV import and export (Phase 8)

Validated in Phase 9: Agent Content Studio & Market Snapshot Reports (2026-10-13) — 10/10 must-haves verified after one gap-closure round (09-24/09-25: every studio and host exit (Copy, email, Mark as sent, social-card Copy, Snapshot Save, memo Print) flushes a pending edit recheck before reading the Fair Housing gate; the original stale-gate probe is now refused and mutation-checked). Full unit suite 5851/5852 (one isolated-pass load flake), svelte-check, lint and guards clean. Eight owner/counsel checks (UAT-1..8: real-key prints in three browsers, real social composers, NY/CA disclosure read-through, owner decisions) are parked in `09-HUMAN-UAT.md`.

- ✓ STU-01 — Listing description from agent-entered facts, gated by the Fair Housing checker (Phase 9)
- ✓ STU-02 — Instagram, Facebook and LinkedIn post pack with the brokerage disclosure appended (Phase 9)
- ✓ STU-03 — Founder-story reel script (hook → manual pain → before/after → results → mission → CTA) with timed beats, captions, B-roll list and an AI-disclosure checklist (Phase 9)
- ✓ STU-04 — Branded Market Snapshot report for a ZIP code that prints to PDF, labeled not a CMA or appraisal (Phase 9)

Phase 10: Launch Hardening & Go-to-Market shipped 2026-10-14 (23/23 plans, 5/5 success criteria verified locally). GTM-01..04 stay Active on purpose: their proof (Umami pageviews, Web3Forms delivery, share cards, Search Console) needs the live origin and the owner's accounts (10-HUMAN-UAT.md, 8 rows). Resolved in Phase 13: GTM-01..03 validated on the live origin 2026-10-31, GTM-04 cut (see the Phase 13 block below).

Validated in Phase 11: Zillow Sponsored Listing Filter Extension (2026-10-29) — 4/4 must-haves verified against the production build (241 extension unit tests, 13 popup axe tests, 7 runtime E2E incl. a zero-network monitored session, manifest/bundle/zip oracle). `human_needed`: 7 owner rows in 11-HUMAN-UAT.md (live zillow.com smoke, real-browser zero-network check, the "Showcase" badge decision, Zillow ToU read, privacy URL live, Edge Add-ons submission, `ext-v0.1.0` release once the remote exists); Firefox Add-ons cut per the roadmap cut line.

- ✓ EXT-01 — Zillow user with the extension installed sees sponsored or promoted listing cards dimmed, with a one-click reveal on each (Phase 11)
- ✓ EXT-02 — User can toggle the filter on/off and see the count of hidden sponsored listings from the toolbar popup (Phase 11)
- ✓ EXT-03 — Extension makes no network requests and collects no data (permissions limited to storage and zillow.com) (Phase 11)
- ✓ EXT-04 — User can install the extension from a GitHub Releases zip (with load-unpacked instructions), Microsoft Edge Add-ons, or Firefox Add-ons (Phase 11)

Validated in Phase 12: Go-live Readiness & Local Smoke Suite (2026-10-29) — 5/5 success criteria verified locally; full gate green at `a61db44` (6,803 unit, 2,335 E2E, 363 smoke tests in ~64 s, extension suites, secrets scan over 1,250 commits). The owner gate closed under the owner's own account: `wolfwdavid/tran_real_estate` pushed, first CI run green with `deploy` skipped.

- ✓ LIVE-01 — History carries zero assistant attribution (145 trailers rewritten with git filter-repo, hashes remapped, gitleaks allowlist re-derived, commit-msg hook + `--history` guard in unit tests and CI) (Phase 12)
- ✓ LIVE-04 — Every web build is stamped with its commit SHA (`/_app/version.json`), checked by unit, E2E and smoke (Phase 12)
- ✓ LIVE-08 — `PUBLIC_SITE_URL` alone drives canonical, sitemap, OG URLs and the extension's origin/privacy URL; configured target pinned to a test origin on every run (Phase 12)
- ✓ SMOKE-01/02/03/05/06 — Read-only, fail-closed smoke suite (10 specs, 363 tests, three local builds) inside `pnpm verify`; static read-only guard; single GPC-off analytics spec; axe on key routes (Phase 12)
- ◐ LIVE-05 — Deploy checklist corrected and Search Console meta slot pinned (Phase 12); live half: property verified 2026-10-31 by the HTML-tag method (Phase 13); sitemap submitted 2026-10-31 12:54Z; its Search Console read is carried to 2026-11-04 by owner decision 2026-11-01 (still "Couldn't fetch" after about 28 h although Googlebot fetches it 200 with 14 URLs; 13-19-SUMMARY.md, ledger L86/L99)

Validated in Phase 13: Live Origin, First CI Run, First Deploy, Post-deploy Smoke & UAT Burn-down (live origin, 2026-10-31) — `https://wolfwdavid.github.io/tran_real_estate/` is public: go-live push `ad5fd08` on 2026-10-30, first green ci + deploy + live-smoke trio on `f070c74`, deployed commit `f169749` audited by `docs/LAUNCH-AUDIT.md` with every row PASS. GTM proofs on the live origin, the 99-row owner ledger with results, the proof bundle and the runbook facts are on file; one item is carried (the Search Console sitemap read, target 2026-11-04, see Current State).

- ✓ GTM-01 — Validated in Phase 13 (live origin, 2026-10-31): fresh-profile walk portal pick -> tour -> Try sample data renders 10 sample rentals (`docs/launch-proof/2026-10-30/21-gtm01-sample-data.png`)
- ✓ GTM-02 — Validated in Phase 13 (live origin, 2026-10-31): Web3Forms waitlist and feedback entries delivered from the live site (`20-web3forms-inbox.png`)
- ✓ GTM-03 — Validated in Phase 13 (live origin, 2026-10-31): the cap-rate share card renders in the LinkedIn Post Inspector and the OpenGraph.xyz validator (D-18 substitution for the login-walled Facebook debugger; `30-linkedin-card.png`, `31-og-validator-card.png`)
- ✗ GTM-04 — Cut 2026-10-30 by owner decision P13-4 (b); moved to v2 (Key Decisions)
- ✓ LIVE-02 — First CI runs green with `deploy` skipped: 40961373692, 40965347969, 40980243892, then 41089068534 and 41099425596 on the Phase 13 code wave (Phase 13)
- ✓ LIVE-03 — Live routing contract held at go-live and on every later deploy: D-13 facts by curl, live-smoke 41149881068 and 41202355014 green, owner fresh-profile checks passed (Phase 13)
- ✓ LIVE-06 — GTM-01..03 proven, GTM-04 cut per its cut line, Search Console property verified (Phase 13)
- ✓ LIVE-07 — 99 + 4 ledger rows with results (`.planning/HUMAN-UAT.md`), `docs/launch-proof/2026-10-30/` with README index, launch audit regenerated at the deployed commit (Phase 13)
- ✓ LIVE-09 — `docs/RUNBOOK.md` with the measured first-deploy facts (Phase 13)
- ✓ SMOKE-04 — `live-smoke.yml` runs after every deploy and fails the run on any failure; green on `f070c74` and `f169749` (Phase 13)

Validated in Phase 14: Carried Debt (2026-11-06) — 9/9 must-haves verified against the codebase (`14-VERIFICATION.md`); every `verify` step green locally at `449ecc5` (6,998 unit tests in 359 files, 2,350 E2E passed with 4 skipped by design, 9 HARD-budget routes under 60 KB), then the same commit verified on GitHub (ci 42289609809 with deploy success, live-smoke 42292936697 121/121, live `version.json` = `449ecc5`) and audited by `docs/LAUNCH-AUDIT.md` with zero FAIL rows. Blame stays clean: every fix is a scoped diff, no file-wide reformat.

- ✓ DEBT-01 — `ListingCard` id prefix; hidden list, split list and selected-listing preview render distinct ids, no duplicate ids on the Map tab (Phase 14)
- ✓ DEBT-02 — Market Snapshot save-gate reason copy: singular and plural must-fix, dedicated review-only string, clear; unit and E2E cover each state (Phase 14)
- ✓ DEBT-03 — Memo notes-only numerals persisted in the artifact `meta` and read back at `/print/memo/`, so a number quoted only from the notes prints (Phase 14)
- ✓ DEBT-04 — `scripts/origin-parity.test.ts` evaluates the extension's `site.ts` under the bundler define and asserts parity with `resolveSiteUrl()` (Phase 14)
- ✓ DEBT-05 — `backup-roundtrip.spec.ts` seeds all 18 registered tables, exports, wipes and imports through the Settings UI at zero RentCast calls (Phase 14)
- ✓ DEBT-06 — `cn()` and the `tv()` config share a tailwind-merge extended with the font-size group; `text-label` survives merging in unit and real-Chromium tests (Phase 14)
- ✓ DEBT-07 — Saved-search scheduler waits up to 10 s for the `tran-alerts` lock with an abort signal instead of `ifAvailable`; two-tab tests and a 60/60 pressure run (Phase 14)
- ✓ DEBT-08 — `scripts/serve-pages.mjs` matches the measured Pages dotfile behaviour (`/.nojekyll` 200, missing dotfile 404, dot-directory 404), pinned by `serve-pages.test.ts` (Phase 14)
- ✓ DEBT-09 — `/feedback/` and the three `/for-*/` pages ship at 56.2 to 59.8 KB gzipped JS and are HARD-gated in the launch audit (owner chose trim; headroom on `/for-*/` is about 0.2 KB) (Phase 14)

Validated in Phase 15: Load-Deterministic Test Lanes (2026-11-11) — 6/6 must-haves verified against the codebase (`15-VERIFICATION.md`); ci 42947670555 green on `11b58f9` with all three quality legs, `--fail-on-flaky-tests` and `using 2 workers` in the E2E log, and 366 unit test files passing with the `*-serial` projects running. Evidence: `docs/test-evidence/2026-11-10.md`.

- ✓ TEST-01 — Wall-clock-budget tests run in serial lanes (`tooling/vitest/lanes.ts` manifest, four `*-serial` projects), each test file in exactly one lane (Phase 15)
- ✓ TEST-02 — Every raised timeout carries a measured annotation, enforced by the lane guard (`scripts/lib/test-lane-rules.mjs`) (Phase 15)
- ✓ TEST-03 — Retry policy documented in config; a pass-on-retry fails CI (`--fail-on-flaky-tests`, `failOnFlakyTests`) (Phase 15)
- ✓ TEST-04 — Worker counts capped in config (Vitest 8 dev / 3 CI, Playwright 4 dev / 2 CI) and recorded; Windows PATH teardown guard tested (Phase 15)
- ✓ TEST-05 — Evidence protocol recorded: three clean `pnpm verify` runs, `--repeat-each 3` on twelve load-sensitive specs, one full E2E run under 12 CPU burners with zero failures (Phase 15)
- ✓ TEST-06 — Shuffled unit run green with recorded seed 1794340461 (Phase 15)

Validated in Phase 16: Toolchain (2026-11-16) — 5/5 must-haves verified

- ✓ TOOL-01..06 — pnpm 12.18, SvelteKit 3.1 with adapter-static 4 and the service worker on `$app/manifest`, Vitest 5 with its browser companions; each step gated by `pnpm verify` and the local smoke and closed by a deploy with a green live smoke; audit exceptions five to two (Phase 16)

Validated in Phase 17: Extension Release (2026-11-20) — 5/6 on the revised goal, the one records gap closed after the report

- ✓ EXT-05 — `ext-v0.1.0` GitHub Release published 2026-11-19 with the zip and `SHA256SUMS.txt`; anonymous download verifies with `sha256sum -c` (Phase 17)
- ✓ EXT-06 — `apps/extension/CHANGELOG.md` with the 0.1.0 entry; release notes drawn from it (Phase 17)
- ✓ EXT-07 — Edge listing assets complete (screenshots, copy, certification notes); the submission itself was cut by the owner (Phase 17)
- ✓ EXT-08 — Release workflow hardened: dispatch dry-run, draft releases, tag-on-main and version checks, zip entry allowlist, live privacy URL probe (Phase 17)

Not validated in v1.1: LIVE-05 (partial; the Search Console sitemap read is carried, HUMAN-UAT L86/L99) and EXT-09 (cut 2026-11-20, GitHub Release only).

Validated in Phase 18: Live Smoke Stability (2026-11-28) — 4/4 success criteria verified (`18-VERIFICATION.md`, criterion 1 by owner override: volume counted on the emulator and projected to 1,535 requests, not counted on the live origin). Three consecutive pushes each had a green chained live-smoke run: 45464746530 (`e9fbb74`), 45474914496 (`5a68c3f`), 45541492177 (`dac9e51`), 84 tests each, zero retries.

- ✓ SMOKE-07 — The live smoke is paced (nine-route third-party sample, one shared service worker install, SEO share tags from HTML; 121 tests cut to 84, ceiling 1,600 requests pinned in the RUNBOOK), maps no 429 to a pass, and keeps zero retries (Phase 18)
- ✓ SMOKE-08 — A push superseded by a newer deploy ends the chained live smoke green with a notice instead of a false red, pinned by tests on `scripts/smoke.mjs` and `live-smoke.yml` (Phase 18)

Validated in Phase 19: JS Budget Accuracy & Headroom (2026-12-02) — 4/4 success criteria verified (`19-VERIFICATION.md`), live at `624f9e3`.

- ✓ BUDGET-01 — `scripts/assert-budget.mjs` counts the Kit 3 boot closure; a browser cross-check agrees with it at 0 B difference on all nine gated routes on both builds (Phase 19)
- ✓ BUDGET-02 — Every gated route is at or under 58 KB by the corrected count with the 60 KB limit unchanged; tightest is `tools/affordability/` at 57.3 KB on the configured build. The analytics tracker chunk (about 0.9 KB) is a named allowance outside that count (Phase 19)
- ✓ BUDGET-03 — Svelte held at 5.58.0 or lower for Dependabot; group PR #20 merged green on both JS budget steps (Phase 19)

Validated in Phase 20: CI & Release Gates (2026-12-08) — 4/4 must-haves verified (`20-VERIFICATION.md`, `human_needed` for one runner-only item); ci 48162908487 and live-smoke 48168194839 green at `b79fc02` after a first push went red on a new minimatch advisory (cleared by merging Dependabot PR #24).

- ✓ CI-01 — `ci.yml` runs the smoke suite against the local build on all three legs before the deploy job, and a failing smoke blocks the deploy (Phase 20)
- ✓ CI-02 — actionlint runs over every workflow file in the hygiene job and a workflow error fails the run (Phase 20)
- ✓ CI-03 — `pnpm verify` runs the same commit-hygiene history check as CI, with the parity pinned by a test (Phase 20)
- ✓ EXT-10 — `extension-release.yml` creates no release unless a push-triggered `ci` run on `main` concluded success for the tagged commit; covered by `extension-release-gate.test.ts`; never run on a real `ext-v*` tag (Phase 20)

Validated in Phase 21: Site, Docs & Rollback Drill (2026-12-08) — 5/5 must-haves verified (`21-VERIFICATION.md`, `human_needed` for the final push); ci 48185498606 and live-smoke 48189896957 at `4ee9176`, ci 48192295287 and live-smoke 48195914670 at `dfd7615`.

- ✓ SMOKE-09 — Rollback by deploy-only re-run of the tested Pages artifact drilled on the live site on 2026-12-09 UTC (live-smoke 48207933492 expecting `4ee9176`, then 48208706381 expecting `dfd7615`; old build live 5 min 46 s) and recorded in `docs/RUNBOOK.md`; artifact retention set to 7 days (Phase 21)
- ✓ EXT-11 — The footer and privacy page link to the extension's GitHub Releases page; `docs/EXTENSION-INSTALL.md` gives the URL (Phase 21)
- ✓ DOCS-01 — The privacy page shows the GitHub issues link as the contact route and no longer says contact details will be posted before launch (Phase 21)
- ✓ DOCS-02 — `README.md` matches the verify chain, `test:unit` project list, build count and script table (pinned by `scripts/readme.test.ts`); the Routes table still omits about 13 pages (Phase 21)
- ✓ DOCS-03 — Audit ignore list equals the recorded exceptions, Vitest configs import the lane manifest without the native-loader warning, guard comments cite Vitest 5 (Phase 21)

Validated in v1.3 Portal Features (Phases 22-26, closed 2026-12-18, live 2026-12-19 at `4c817f38`) — 22/22 requirements verified in code (`milestones/v1.3-MILESTONE-AUDIT.md`); gate on fresh builds: 8,724 unit tests, Playwright root 1,342, sub 1,322 and configured 56 passed. Nine UAT rows that need a real device or account are deferred and are not passes.

- ✓ PUB-01, PUB-02 — Public Fair Housing checker page: flagged phrases with reasons and alternatives, nothing sent over the network, scope and lexicon version stated, never a pass or compliant state — v1.3 (Phase 22)
- ✓ PUB-03 — "What Tran never does" trust page; each statement bound to a test or gate, with a table of what does leave the browser — v1.3 (Phase 22)
- ✓ PUB-04 — On-site extension install page with Chrome and Edge load-unpacked steps, Releases link and checksum steps — v1.3 (Phase 22; the install steps were not walked with a real release zip)
- ✓ PUB-05 — The three pages are in the footer and sitemap, indexable, pass axe, and add no CSP host; the 60 KB budget covers the initial shell with the lazy checker capped at 12 KB — v1.3 (Phase 22)
- ✓ RENT-09, RENT-10, RENT-11 — "Price dropped" and "No longer listed" badges from stored history only, with per-saved-search counts, at 0 RentCast calls — v1.3 (Phase 23; whether live payloads carry `history` is unverified)
- ✓ AGT-08, AGT-09 — Follow-up tasks export to an `.ics` file of all-day events with stable ids, a preview before download, and contact details off unless opted in — v1.3 (Phase 23; import into real calendar apps not checked)
- ✓ INV-07, INV-08, INV-09 — Rent, rate and vacancy sliders with baseline and adjusted results, break-even points, and the saved deal untouched until "Apply to deal" — v1.3 (Phase 24)
- ✓ INV-10..INV-14 — Owned portfolio: add, edit, remove or "Mark as owned", per-property results, totals, debt and equity, lease ends, and backup export and import with older backups still importing (Dexie version 8) — v1.3 (Phase 25)
- ✓ DATA-06..DATA-09 — HUD Fair Market Rent as a separately labelled, caveated line from a static same-origin file (no HUD call, no token, no RentCast call), with a build-failing staleness check and a one-command yearly refresh — v1.3 (Phase 26)

**Validated in v1.4 (Phase 27: Gates and Records Foundation)**

- ✓ DEBT-10 — The budget oracle fails closed (unparsed boot scripts, a route missing from its list, a merged payload chunk), the browser cross-check tolerance is 0, and the analytics-on build must ship exactly one tracker chunk; the 2,048 B headroom applies to page code and page code plus the tracker stays within 60 KB (owner decision D-06) — v1.4 (Phase 27)
- ✓ DEBT-11 — Phase 26 review items IN-01..IN-07 each fixed or closed with a reason; the HUD non-endorsement sentence is visible without opening the note — v1.4 (Phase 27; IN-03 and IN-04 folded into Phase 29)
- ✓ DEBT-12 — The README Routes table lists all 48 routes and a test pins it to the route registry in both directions — v1.4 (Phase 27)
- ✓ DEBT-13 — Phase 18 to 21 record items each fixed, closed or carried with a recorded reason — v1.4 (Phase 27; several info items are carried, not fixed)
- ✓ DEBT-14 — The affordability slider's once-only guard is mutation-proven, with a behavioural browser test and a source pin on the wiring — v1.4 (Phase 27)
- ✓ DEBT-15 — Every Dependabot PR open at phase start merged or closed with a reason on fresh gate runs: #11, #25, #29 merged; #21, #13 closed; tailwind-variants majors held — v1.4 (Phase 27)
- ✓ DEBT-16 — A "passed" UAT ledger row needs a checkable pointer (`commit <sha>`, a proof file, or this repo's run URL); row L91 reset to pending by the owner — v1.4 (Phase 27; a shallow clone checks only the shape of a commit pointer)

**Validated in v1.4 (Phase 28: Investor Depth)**

- ✓ INV-15 — A saved deal has a rate-by-rent sensitivity grid, one figure at a time, whose saved cell equals the saved analysis exactly — v1.4 (Phase 28)
- ✓ INV-16 — The grid is a real table with row and column headers, works at phone width, marks the saved cell in text and never ranks cells — v1.4 (Phase 28; the screen-reader pass on a real reader is deferred by the owner, not passed)
- ✓ INV-17 — The portfolio summary prints dated, with totals and the not-advice disclaimer, and no property row split across pages — v1.4 (Phase 28; a paper or PDF print in Chrome, Safari and Firefox is deferred by the owner, not passed)
- ✓ INV-18 — A summary printed from sample data carries a visible "Sample data" banner — v1.4 (Phase 28)

**Validated in v1.4 (Phase 29: FMR Data v2)**

- ✓ DATA-13 — The Small Area and history figures are static same-origin whole files with lazy loaders, never precached, and no ZIP or area in any URL — v1.4 (Phase 29; no feature calls the loaders until Phase 30, so the on-demand fetch is proven by construction and unit tests only)
- ✓ DATA-14 — `gen-hud-fmr.mjs --check` fails the build on an oversize, stale, unlisted or mixed-year data file, each proven by a planted file, and the yearly refresh is one documented command — v1.4 (Phase 29)
- ✓ DATA-15 — `fmr.json` is 88,383 B gzip against the 157,000 B v1.3 baseline; safmr 171,133 B, history 102,994 B, total 362,510 B of a 450,000 B limit — v1.4 (Phase 29)

**Validated in v1.4 (Phase 30: FMR Consumers)**

- ✓ DATA-10 — The HUD block shows the Small Area figure for the ZIP with the area figure beside it, and falls back to the area figure with a note where HUD publishes none — v1.4 (Phase 30; a real-data lookup in the browser is carried to the Phase 33 owner UAT, not passed)
- ✓ DATA-11 — A ZIP that spans several areas or is not on file says so and shows no figure; a failed file load is its own line with a retry — v1.4 (Phase 30)
- ✓ DATA-12 — Up to five fiscal years open as a plain per-year table with gap rows, loaded only on first open, with no trend or forecast wording — v1.4 (Phase 30)
- ✓ AGT-12 — The Market Snapshot report carries an attributed HUD block marked "not a comparative market analysis or a professional valuation", frozen at save time; snapshots saved before v1.4 still open — v1.4 (Phase 30; a print to PDF is carried to the Phase 33 owner UAT, not passed)

### Active

**Platform (shared)**
- [x] One SvelteKit app, statically built for GitHub Pages under a dedicated free GitHub organization (own origin `tranrealestate.github.io`), with the landing page, audience pages, legal pages and branded portal placeholders — skeleton in Phase 1, real marketing surface in Phase 2
- [x] Bring-your-own-key settings: user pastes a RentCast API key and an LLM key (Claude / OpenAI / Gemini / OpenRouter); keys stored only in that browser, sent only to the provider — shipped in Phase 3 (key testing hook lands with each provider in Phases 4–5)
- [x] Demo mode with synthetic fixture data when no key is present, plus onboarding on getting a free RentCast key (never a bundled shared key) — shipped in Phase 4 (sample gateway + fixtures; the "Getting started" onboarding section lands in Phase 10)
- [x] Shared RentCast data layer: single gateway with IndexedDB cache, request dedupe, visible monthly call meter, and a default hard stop before the free 50-call limit (overage is $0.20/call with no provider-side cap) — shipped in Phase 4
- [x] Local data durability: JSON export/import backup and persistent-storage request (Safari evicts after 7 days idle) — shipped in Phase 3
- [x] Deterministic Fair Housing copy checker gating all AI-generated housing text, plus not-financial-advice / not-a-brokerage disclaimers — checker shipped in Phase 5, disclaimers on the Phase 2 legal pages
- [ ] Warm editorial visual identity (warm palette, elegant serif headings, cinematic imagery) designed with UI/UX Pro Max
- [x] GTM surface: marketing landing pages per audience that explain the value and drive usage — shipped in Phase 2 (`/`, `/for-renters/`, `/for-investors/`, `/for-agents/`)

**Renter portal**
- [x] Saved-search alerts: filter nationwide rentals by price, location, bedrooms, property type, and days-on-market; saved searches re-run on app open only when cache is stale, highlighting "N new since last visit" — shipped in Phase 6
- [x] AI outreach drafts: draft an interest message to the listing agent (asking about availability, pets, amenities not in the data); human reviews and sends — shipped in Phase 6
- [x] Fair-rent check: compare a listing's asking rent against estimated market rent — shipped in Phase 6
- [x] Zillow sponsored filter: MV3 browser extension that only hides promoted/sponsored listing cards on Zillow pages the user views (no network calls, no scraping); distributed free via the load-unpacked GitHub Release zip only (the Edge Add-ons listing was dropped by the owner on 2026-11-20) — shipped in Phase 11 (`apps/extension`: dim-with-reveal, popup toggle + count, storage + zillow.com permissions only, gated GitHub Release workflow, Edge listing copy; store submission and the live-site smoke are owner steps)

**Investor portal**
- [x] Deal analyzer: cap rate, NOI, cash flow, cash-on-cash return, DSCR using rent estimates and comps — shipped in Phase 7
- [x] Deal-flow alerts: saved buy-box searches over for-sale listings, re-run on app open when stale — shipped in Phase 7
- [x] Market dashboards: rent trends, price-to-rent, and related market stats by zip — shipped in Phase 7
- [x] AI investment memo: one-click proposal/report generated from a deal analysis, exportable — shipped in Phase 7

**Agent portal**
- [x] Lead capture + inbox: shareable inquiry form delivering to the agent's email via Web3Forms (free tier); agent imports leads into the app by pasting the email (free tiers have no read API) — shipped in Phase 8
- [x] AI content studio: generate listing descriptions, social posts, and founder-story video scripts — shipped in Phase 9
- [x] Client CRM + follow-ups: track leads locally with AI follow-up reminders and drafted messages — shipped in Phase 8
- [x] Market reports: branded market reports (no demographic/school/crime data) agents can export and send to clients — shipped in Phase 9 (Market Snapshot)

**Next milestone**
- v1.4 Debt Closure and Depth: requirements are in `.planning/REQUIREMENTS.md` (scope under Current Milestone). The v1.3 items moved to Validated.

### Out of Scope

- MLS API / IDX / VOW data — no broker or agent sponsor; authorization cannot be obtained legitimately right now
- Scraping Zillow (or any site) — violates Zillow Terms of Use; no public Zillow API since 2021
- Faking credentials or implying Tran is a licensed brokerage — explicit user requirement: legitimate access only
- NYU CoStar in any form (product, repo, or offline research for Tran) — CoStar academic terms prohibit use with direct or indirect benefit, financial or otherwise
- Hosted backend, user accounts, and Stripe billing — v1 is free-only and browser-only; paid SaaS must also move off GitHub Pages (Pages terms disallow commercial SaaS)
- Server-side scheduled jobs / email alert digests — no backend in v1; alerts are check-on-open
- A shared/bundled RentCast demo key — RentCast terms make keys confidential and non-shareable
- Committing real RentCast responses to the public repo — use synthetic fixtures only
- Auto-sending outreach emails/SMS — human-in-the-loop send only (CAN-SPAM/TCPA and reputation risk)
- Tenant screening or housing-eligibility decisions — Fair Housing risk; restricted by LLM provider usage policies
- Hosting under the shared `wolfwdavid.github.io` origin — browser storage is shared with every sibling Pages site, exposing stored keys — ✗ Superseded 2026-10-29 (owner decision at the Phase 12 gate): the site is a project site at `https://wolfwdavid.github.io/tran_real_estate/`; browser storage shared with sibling project sites is accepted; revisit with a custom domain (D-05)
- Paid Chrome Web Store listing in v1 — $5 fee breaks $0 budget; load-unpacked from the GitHub Release instead (no store listing, owner decision 2026-11-20)

## Context

- **Origin:** A viral thread argued Zillow shows a "limited slice" (paid listings promoted first) and proposed pulling MLS rentals via a legitimate API into a database, auto-filtering, and drafting agent outreach. Feasibility review concluded the code is medium difficulty but MLS *access* is the hard, non-code part; MLS also doesn't include all rentals.
- **Data source:** RentCast API — nationwide active rental and sale listings, rent/value estimates, comps, zip-level market stats. Browser-callable (CORS `*`, GET + `x-api-key` only). Terms permit display/redistribution; keys are confidential. Only HTTP 200 responses are billed; free tier 50 calls/month, overage $0.20/call. Listings lack photos, descriptions, amenities, pet policy, and availability date; listing agent email/phone are present. One search returns up to 500 listings, so client-side filtering stretches calls.
- **LLM providers:** Anthropic (official browser header), OpenAI (`dangerouslyAllowBrowser`, Responses API; historically brittle CORS), Gemini (browser build; free tier may use content for training → warn before sending client/CRM data).
- **Lead forms:** Web3Forms free = 250 submissions/month, email delivery only; read API is paid.
- **Compliance:** HUD withdrew its 2024 AI/digital-advertising guidance (2025/2026), but the Fair Housing Act and 24 CFR 100.75 still apply; New York AI advertising disclosure law effective June 2026; state rules require brokerage/license disclosure on agent ads.
- **Reference content:** Callen Faulkner / The Uncommon Business 63-second founder-story reel. Serves as a GTM content template (hook → manual pain → before/after → results → mission → CTA) for the agent content studio and marketing pages, and as the visual mood reference (warm cinematic B-roll, serif captions).
- **Brand:** Public brand is "Tran Real Estate Tools" (descriptor avoids implying a licensed brokerage); Tran is also the client behind the sibling AI trading desk (`Websites/Tran/Tran_desktop`, Svelte frontend).
- **Research:** `.planning/research/` (STACK, FEATURES, ARCHITECTURE, PITFALLS, SUMMARY) — 2026-09-13.

## Current State

**Shipped v1.0 MVP on 2026-10-29** (11 phases, 209 plans, 475 tasks, 1,206 commits, ~165k lines). Everything in the v1 scope is built and verified locally: three portals, the key vault and budget-guarded data layer, four BYOK LLM providers behind the Fair Housing gate, the launch surface, and the Zillow extension. Gates: 6,647 unit tests, 2,327 E2E with axe on every route, launch audit all rows PASS, dependency audit clean with four reviewed low exceptions.

**Phase 12 complete, pushed, not yet deployed (2026-10-29; superseded by the Phase 13 paragraph below).** The owner chose the personal account over a new org: the public repo is `wolfwdavid/tran_real_estate`, `main` + `v1.0` are pushed, the first CI run (40961373692) is green with `deploy` skipped, Pages source is GitHub Actions, secret scanning + push protection + Dependabot are on. The live origin will be `https://wolfwdavid.github.io/tran_real_estate/` (sub-path build, shared `wolfwdavid.github.io` storage origin accepted by the owner). Phase 13 sets `PUBLIC_SITE_URL`, deploys with `PAGES_ENABLED=true`, and runs the live smoke; the 77 HUMAN-UAT rows and GTM-01..04 still await that origin.

**CI baseline (Phase 13 success criterion 1, observed 2026-10-29):** three `ci.yml` runs on `main` (`event: push`), all `success` with the `deploy` job skipped while `PAGES_ENABLED` is unset. Read live with `gh run view <id> --json jobs`; durations are per job (hygiene, root E2E leg, sub E2E leg, configured E2E leg).

| Run | Head SHA | hygiene | root | sub | configured |
|-----|----------|---------|------|-----|------------|
| https://github.com/wolfwdavid/tran_real_estate/actions/runs/40961373692 | 62d9973 | 8 s | 27m03s | 21m33s | 6m08s |
| https://github.com/wolfwdavid/tran_real_estate/actions/runs/40965347969 | 396b5aa | 8 s | 21m52s | 26m13s | 5m36s |
| https://github.com/wolfwdavid/tran_real_estate/actions/runs/40980243892 | eed27e6 | 8 s | 26m38s | 25m29s | 5m30s |

**Phase 13 complete (2026-11-01) with one carried item: the Search Console sitemap read.** The site is live at `https://wolfwdavid.github.io/tran_real_estate/` (project site under the owner's account): go-live push `ad5fd08` on 2026-10-30, first green ci + deploy + live-smoke trio on `f070c74`, deployed commit `f169749` = the commit `docs/LAUNCH-AUDIT.md` audits (every row PASS); the docs-only close-out push `7372b61` (no change under `apps`, `packages`, `scripts` or `.github` since `f169749`) ended the phase on a green trio: ci 41218226897 with deploy success, live-smoke 41220812811 121/121, `version.json` = `7372b61`. Records: the owner ledger `.planning/HUMAN-UAT.md` (99 origin rows + 4 Phase 13 rows: 13 passed, 1 decided, 5 cut, 12 carried, 68 still pending owner action, each with its result and evidence), the proof bundle `docs/launch-proof/2026-10-30/` (`README.md` indexes every file and run), and `docs/RUNBOOK.md` (redeploy, roll back, read a smoke result, worker counts, measured first-deploy facts). GTM-01..03 validated, GTM-04 cut to v2. The carried item: Search Console has not yet read the submitted `sitemap.xml` (submitted 2026-10-31 12:54Z; the property is verified). Every re-check through 2026-11-01 17:12Z (about 28 h) showed "Couldn't fetch" with 0 discovered, while a Googlebot-UA fetch returns 200 with 14 URLs and the URL Inspection live test says "URL is available to Google". The owner chose on 2026-11-01 to close the phase with the read carried to 2026-11-04, so LIVE-05 stays unticked and ledger rows L86/L99 read `carried (sitemap read; owner, target 2026-11-04)` (tracked in 13-19-SUMMARY.md). Follow-up: when the read lands, add `docs/launch-proof/2026-10-30/41-search-console-sitemap.png`, set ledger rows L86/L99 to passed, tick LIVE-05 and set its traceability row to `| LIVE-05 | Phase 12 | Complete |`; if the row still reads "Couldn't fetch" on 2026-11-04, resubmit once using the full sitemap URL, then investigate. Separately, the live-smoke CDN-429 hardening is open: map HTTP 429 on navigation to the exit-2 precondition path of `scripts/smoke.mjs`, keeping zero retries for every other status (chained run 41220466187 failed 35 tests with 429 on the close-out push; the dispatched re-run 41220812811 passed 121/121). The rows still pending owner action (device checks, real-key journeys, counsel reviews, the contact-email decision, the four AI-provider CORS re-probes carried to Phase 14) are listed with their targets in the ledger.

**Phase 14 complete (2026-11-06): the nine carried-debt items are closed to their sourced definitions of done.** Twelve plans, 36 commits, pushed as `449ecc5` (49 commits over `7372b61`, including the Phase 13 close-out and Phase 14 planning docs): ci 42289609809 green with the deploy job, live-smoke 42292936697 121/121, live `version.json` = `449ecc5`, and `docs/LAUNCH-AUDIT.md` regenerated at that commit with every row PASS and the four marketing routes HARD-gated. Owner decisions recorded in Key Decisions as D-01..D-04 (14-10). Ledger: L66 and L89 decided (superseded by DEBT-03 and DEBT-09); tally decided 6, carried 7. Follow-ups: ledger L51 (06-HUMAN-UAT R12, duplicate ids) can be re-checked now that DEBT-01 is in; the `/for-*/` budget headroom is about 0.2 KB on the shipped build, so the Kit 3 upgrade (Phase 16) must re-measure before touching marketing routes; the audit's Human UAT item 9 still points at a report-only section that now reads "None." (generated from `scripts/lib/pitfalls-evidence.mjs`, one-line fix); the Search Console sitemap read (LIVE-05, L86/L99) remains the only Phase 12/13 item open.

**Phase 15 complete (2026-11-11): unit and E2E runs are deterministic under parallel load.** Eleven plans; serial lanes for timing-budget tests, a mechanical guard against unannotated timeout raises and retries, capped workers, and a dated evidence file. ci 42947670555 is green on `11b58f9`. Open items: the advisory code review (`15-REVIEW.md`) found guard bypasses (1 critical: a timeout of `0` passes every rule; 9 warnings), none exploited by a file in the tree today, not yet fixed; the live smoke fails on HTTP 429 from the live site (open quick task); the Search Console sitemap read is still carried from Phase 13.

**Shipped v1.1 Launch & Hardening on 2026-11-20** (6 phases, 72 plans, 143 tasks, 332 commits). The site is live at `https://wolfwdavid.github.io/tran_real_estate/` with a read-only live smoke after every deploy; the toolchain is pnpm 12, SvelteKit 3.1 and Vitest 5 (Phase 16, 2026-11-16); the extension is published as the `ext-v0.1.0` GitHub Release (Phase 17; no store listing, owner decision 2026-11-20). Last proven state: ci 44809028792 and live-smoke 44812409812 green on `ae7f163`. Requirements 39/41 (LIVE-05 partial, EXT-09 cut). The milestone audit closed with status `tech_debt` and no blocker; the open items became the scope of milestone v1.2.

**Shipped v1.2 Maintenance & Release Hygiene on 2026-12-08** (4 phases, 24 plans, 105 commits). The live smoke is paced and trustworthy (84 tests, no ignored 429, superseded pushes end green), the JS budget oracle counts what Kit 3 ships with 2 KB of headroom under an unchanged 60 KB limit, smoke runs before deploy, actionlint and the hygiene parity run in CI, the extension release is gated on a green `ci` run, the privacy page names the GitHub issues contact route, and the rollback (deploy-only re-run, 7-day artifact retention) is drilled on the live site. Requirements 14/14; the milestone audit closed `tech_debt` and the owner chose to close with the debt on 2026-12-08 after fixing the affordability slider bug (`e88d511`) and the stale records (`9657700`). Last proven state on the live origin: ci 48192295287 and live-smoke 48195914670 green at `dfd7615`; the rollback drill ended on the same build. The final push is done: `main` and the `v1.2` tag are on GitHub at `28e21b1` (checked 2026-12-09).

**Shipped v1.3 Portal Features on 2026-12-19** (5 phases, 45 plans, 298 commits, 388 files changed, +83,082 / −2,096). Each portal gained a feature and the site gained three public pages, all browser-only at $0 with no CSP host added: renter price-drop and no-longer-listed badges, investor sensitivity sliders and an owned portfolio (Dexie version 8), agent calendar export, the public Fair Housing checker, the trust page, the extension install page, and HUD Fair Market Rent from a committed FY2027 file. Requirements 22/22; the milestone audit closed `tech_debt` with no code gap. The owner delegated the UAT on 2026-12-18 and nine rows that need a real device or account are deferred, not passed. Last proven state on the live origin: ci 50507944998 and live-smoke 50511245336 green at `4c817f38`, `_app/version.json` equal to that commit (checked 2026-12-19). Known open points: it is unverified whether live RentCast payloads carry `history` (the price-drop badge may not appear on live results), `fmr.json` is 804 KB raw (154 KB compressed, fetched on need), and `docs/LAUNCH-AUDIT.md` is still the November version.

Archive: `.planning/milestones/v1.3-ROADMAP.md`, `v1.3-REQUIREMENTS.md`, `v1.3-MILESTONE-AUDIT.md`, `v1.2-ROADMAP.md`, `v1.2-REQUIREMENTS.md`, `v1.2-MILESTONE-AUDIT.md`, `v1.1-ROADMAP.md`, `v1.1-REQUIREMENTS.md`, `v1.1-MILESTONE-AUDIT.md`, `v1.0-ROADMAP.md`, `v1.0-REQUIREMENTS.md`, `v1.0-MILESTONE-AUDIT.md`; summary in `.planning/MILESTONES.md`; lessons in `.planning/RETROSPECTIVE.md` and `tasks/lessons.md`.

**Phase 27 complete (2026-12-21).** The gates for v1.4 are hardened and the carried debt is closed or honestly deferred; verification passed 5 of 5 criteria and the site is live at `f664cf89` (ci 50725237767, live-smoke 50728115003). Dependencies were updated by Dependabot #29 (SvelteKit 3.5.3, Vite 8.4.4, Playwright 1.66.0; Svelte held at 5.58.0). Open after the phase: the tightest gated route, `tools/affordability/` on the analytics-on build, has 332 B of page-code margin; the landing page `index.html` is not a gated route and sits 165 B under 60 KB with the tracker; Dependabot #30 is undecided; the stack table in `CLAUDE.md` lists the pre-#29 versions. Next: Phase 28 (Investor Depth).

**Phase 28 complete (2026-12-24).** The investor portal has the rate-by-rent grid and the printable portfolio summary; the site is live at `1186d941` (ci 51634741886). Both print pages now date by the reader's local day. Two manual checks are deferred by the owner and are not passes: the grid on a real screen reader, and a paper or PDF print in three browsers; both carry to the Phase 33 owner UAT. `domutils` and `postcss-selector-parser` are pinned to patched versions through workspace overrides. Open: review notes IN-01 to IN-03, Dependabot #30 to #33, and the 2,048 B JS growth ceiling used in this phase is a default, not an owner decision. Next: Phase 29 (FMR Data v2).

**Phase 29 complete (2026-12-24), local only, not pushed.** The HUD data is three generated files (fmr v2, Small Area, five-year history) from the FY23 to FY27 workbooks, with a size, stale and same-year gate; verification passed 4 of 4 criteria and every `pnpm verify` step is green locally. Code review 29-REVIEW.md is open with 1 critical and 8 warnings, the critical being a four-digit year in a workbook file name read as FY2020.

**Phase 30 complete (2026-12-26), local only, not pushed.** The HUD block now shows the Small Area figure, the spans and not-on-file states and a five-year table, and the Market Snapshot report carries a HUD block frozen at save time. Every gate stage was green at `9ab78bb6`; verification found 4 of 4 criteria met in code and is `human_needed` because two owner checks (print to PDF, real-data lookup) were not performed and carry to the Phase 33 owner UAT. Code review warnings WR-01 to WR-05 are fixed; notes IN-02, IN-03 and IN-05 to IN-08 are open. Security: 27 of 27 threats closed, two as accepted risks. The owner accepted initial-JS growth of about 3.2 KB gz on three ungated routes and kept the "professional valuation" wording. Next: Phase 31 (Calendar Depth).

## Current Milestone: v1.4 Debt Closure and Depth

**Goal:** Close the debt carried from v1.2 and v1.3 and deepen the investor, renter and agent tools with the features already written down as v2 requirements. Phase numbering continues at Phase 27.

**Target features:**

- **v1.3 debt:** the nine deferred device or account UAT rows (22 row 2; 23 rows 1, 2, 6, 8; 24 row 9; 25 row 15; 26 rows 7, 16), a keyless demo for calendar export (W2), the `fmr.json` size, Phase 26 review items IN-01..IN-07, regenerating `docs/LAUNCH-AUDIT.md`.
- **v1.2 debt:** budget oracle hardening (WR-01..WR-05), release proof on a real `ext-v*` tag (EXT-10), Dependabot PRs #23, #21, #13, #11, the affordability slider mutation proof, the README Routes table, the Phase 18, 20 and 21 record items.
- **Investor depth:** rate-by-rent sensitivity grid, printable portfolio summary.
- **Renter depth:** calendar reminders on exported viewings.
- **FMR depth:** Small Area FMR by ZIP, FMR history, the FMR benchmark in the Market Snapshot report.
- **Usage counts (GTM-04):** first-party usage counts, cut from v1.1 and brought back here.

**Key context:** monetization is deferred by owner decision 2026-12-19 (it needs accounts, billing and a host other than GitHub Pages). The $0, browser-only, BYOK rules stand. Device and account UAT rows need the owner's hardware or accounts; the milestone prepares and records them but cannot pass them on the owner's behalf.

### Carried from v1.2

From the v1.2 debt (`.planning/milestones/v1.2-MILESTONE-AUDIT.md`) and the existing Future items; not in scope for v1.3 by owner decision 2026-12-09; taken into v1.4 on 2026-12-19 except the owner items and monetization:

- **Budget oracle hardening:** make the oracle fail closed if Kit's boot script changes shape (WR-01), tighten the 1,024 B cross-check tolerance (WR-02), count the tracker chunk in the headroom rule (WR-03), derive the nine-route list from the gated set (WR-04), and guard the `shell` chunk split against rolldown ordering (WR-05).
- **Release proof:** run the `ci-status` gate on a real `ext-v*` tag push (EXT-10); decide Dependabot PRs #23, #21, #13 and #11; mutation-prove the affordability slider's once-only guard.
- **Docs and records:** complete the README Routes table (about 13 of 44 routes missing); close the Phase 18 record items (SMOKE-08 frontmatter, `nyquist_compliant`) and the info findings in the Phase 20 and 21 reviews.
- **Owner items (no phase work):** the Search Console sitemap read (LIVE-05, HUMAN-UAT L86/L99), the 67 pending HUMAN-UAT rows, the Zillow terms "Updated" date and quoted section 5 wording (L93), and the live Zillow checks not run in v1.1 (reveal click, popup count line, Edge).
- **Future requirements already tracked:** GTM-04 (Umami usage counts), monetization (needs a host other than GitHub Pages).

## Constraints

- **Tech stack**: SvelteKit 3 (Svelte 5) + adapter-static, TypeScript pinned to 6.x, Tailwind 4 + shadcn-svelte, Dexie, pnpm workspace — user requirement (Svelte) + research
- **Workflow**: GSD for planning/execution; UI/UX Pro Max skill active for all UI work — user requirement
- **Hosting**: GitHub Pages project site under the owner's account at https://wolfwdavid.github.io/tran_real_estate/ (shared origin accepted); Hugging Face only if needed — user decision, $0
- **Budget**: $0/month — RentCast free tier + BYOK; no paid infra, no paid store listings
- **No backend**: browser-only; secrets user-supplied and stored client-side; nothing secret committed (public repo); CSP via meta tag restricting connect-src to provider hosts
- **Legal/compliance**: legitimate data only — no scraping, no MLS without authorization, no CoStar, respect RentCast terms, human-in-the-loop outreach, Fair Housing-safe AI copy, not-a-brokerage disclaimers
- **Market**: nationwide US from day one (any US city/zip; every search requires a location)
- **Accessibility/responsive**: mobile widths and WCAG AA contrast

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| GTM = go-to-market SaaS for renters, investors, agents | User clarified; one product per audience | — Pending |
| One platform, three portals (not three sites) | Shared data layer, brand, and deploy | — Pending |
| RentCast as listing data source instead of MLS | No sponsor → MLS not legitimately accessible; nationwide + free tier + browser CORS | — Pending |
| BYOK for RentCast and LLM keys, stored in browser | $0 budget + no backend + public repo; RentCast keys non-shareable | — Pending |
| No backend / accounts / billing in v1 | User chose free-only; v1 done = live demo of all 3 portals | — Pending |
| Dedicated free GitHub org for Pages origin | Shared wolfwdavid.github.io origin would expose stored keys to sibling sites | ✗ Superseded 2026-10-29 (personal-account project site) |
| Client-side hard stop before RentCast free limit | Overage billed at $0.20/call with no provider cap | — Pending |
| Lead inbox = Web3Forms email delivery + paste-to-import | Free tiers have no read API | — Pending |
| Alerts re-run on app open when cache is stale | No background server; protects call budget | — Pending |
| Zillow filter as hide-only MV3 extension, load-unpacked from the GitHub Release only (no store listing; Edge Add-ons dropped by the owner 2026-11-20) | ToS-safe, no scraping; $0 distribution | ✓ ext-v0.1.0 published 2026-11-19 |
| No CoStar at all | Academic terms prohibit indirect/financial benefit (reversed earlier "offline research" decision) | — Pending |
| Include Gemini in v1 with training-data warning | User choice; Claude + OpenAI + Gemini | — Pending |
| Deterministic Fair Housing checker on AI copy | FHA still applies after HUD guidance withdrawal; NY AI ad law | — Pending |
| Warm editorial visual direction | Matches reference video's premium, trustworthy mood | — Pending |
| Public brand = "Tran Real Estate Tools" | "Real Estate" alone implies a licensed brokerage; descriptor signals a software tool | — Pending |
| Analytics = first-party fetch beacon to Umami free tier, no third-party scripts | Any script on the origin can read stored keys; page/portal events only, no PII | ✗ Cut 2026-10-30 (GTM-04 to v2) |
| GitHub org name `tranrealestate` → `tranrealestate.github.io` | Dedicated origin; name available 2026-09-13; owner creates org in browser | ✗ Superseded at the Phase 12 gate |
| Host under the owner's account: `wolfwdavid/tran_real_estate` → `wolfwdavid.github.io/tran_real_estate/` | Owner decision 2026-10-29 at the go-live gate ("just use my own github account"); trade-off accepted: browser storage shared with the owner's other Pages sites; sub-path build already exists and is CI-tested | ✓ Phase 12 |
| v1 depth = all three portals at capped depth | Honors "live demo of all 3 portals" without solo-build scope creep; each portal phase has demo-credible exit criteria and a named cut line | — Pending |
| Zillow detection: ad-slot list items are the primary signal; label text is secondary | Live zillow.com (2026-10-25) shows no visible "Sponsored/Featured" label on any card; paid placements render as iframe ad-slot `li`s (`search-list-{first,second,third}-ad`). The "Showcase" paid badge stays opt-in until the owner decides (11-HUMAN-UAT row 3) | ✓ Phase 11 |
| Audit exceptions only for code that never ships, with proof | `pnpm audit --audit-level low` moves between phases (12 advisories on unchanged pins appeared 2026-10-23). Patch-level bumps are applied; a major-only fix (Kit 2→3, build-time deepmerge) is recorded in `scripts/lib/audit-exceptions.mjs` with a grep of the shipped output and a revisit date | ✓ Phase 11 close-out |
| Origin = `PUBLIC_SITE_URL=https://wolfwdavid.github.io` (origin only) + new repository variable `BASE_PATH=/tran_real_estate` read by the root (deploy) leg; `DEFAULT_SITE_ORIGIN` = `https://wolfwdavid.github.io`; extension privacy URL = origin + base path from one helper | D-01..D-04: the origin validator is not loosened; one function composes origin and base so web and extension cannot disagree | ✓ Phase 13 |
| HUMAN-UAT count is 99 rows, not 77 | Counting rule: one `### ` heading under `## Tests` or one `\| X<n> \|` table row per per-phase file (`### A.` step recipes in 04/05 are not rows); 77 came from counting the 06/07 owner lists as 8 rows instead of 27 | ✓ Phase 13 |
| Ship without usage counts; GTM-04 moved to v2 | Phase 10 cut line, applied by owner decision P13-4 (b) in the Phase 13 live check (2026-10-30): analytics was never switched on (no Umami website, probe, or variable), so no pageview data exists | ✓ Phase 13 |
| Project-site `robots.txt` is ignored by crawlers | Google reads robots.txt only at the host root; `https://wolfwdavid.github.io/robots.txt` is a 404, so the project robots lines are inert. `sitemap.xml` is submitted in Search Console, and the `(app)`, `(print)`, `(public)` layouts and `+error.svelte` already emit `noindex` | ✓ Phase 13 (accepted) |
| Project-instructions Origin rule updated to the project-site origin | Owner decision A, 2026-10-30 | ✓ Phase 13 |
| `@types/node` majors ignored by Dependabot until Phase 14/16 | Owner decision B, 2026-10-30 | ✓ Phase 13 |
| Privacy copy names the shared storage origin and points to Forget all keys | Owner decision C, 2026-10-30; about 250 sibling project sites share wolfwdavid.github.io | ✓ Phase 13 |
| All-sections Market Snapshot sample prints on 6 US Letter pages; `snapshot-print.spec.ts` cap stays 6; no print-CSS change | Owner decision D-01, 2026-11-05 (09-HUMAN-UAT UAT-6, ledger L79): condensing the data tables would drop required content or go below the UI-SPEC type sizes | ✓ Phase 14 (owner, 2026-11-05) |
| Studio disclosure keeps the fixed NY-safe title "Licensed Real Estate Salesperson"; the Phase 8 email footer keeps per-state titles | Owner decision D-02, 2026-11-05 (UAT-7, L80): the conservative label is lawful everywhere; re-open L80 only if counsel asks | ✓ Phase 14 (owner, 2026-11-05; pending counsel) |
| A phrase that is both an advertising claim and advice language keeps both reasons in the investor memo gate; `memo-checks.ts` unchanged | Owner decision D-03, 2026-11-05 (UAT-8, L81): the duplicate is harmless and both reasons are true | ✓ Phase 14 (owner, 2026-11-05) |
| Zillow "Showcase" placements stay excluded by default from the extension's sponsored filter (REQUIREMENTS EXT-F3) | Owner decision D-04, taken 2026-10-29 (11-HUMAN-UAT row 3, ledger L92); recorded here so Phase 17 cites one place | ✓ decided 2026-10-29 (recorded Phase 14) |
| Privacy contact route = the GitHub issues link; no email address published | Owner decision 2026-12-08: no public mailbox to maintain at $0; the page names a route that exists | ✓ Phase 21 (live at `dfd7615`) |
| Pages artifact retention 7 days (`retention-days: 7` on the upload) | Owner decision 2026-12-08: the action default of 1 day made any rollback after a day impossible; 7 days keeps the tested artifact available to re-run | ✓ Phase 21 (drilled) |
| Rollback = deploy-only re-run (`gh run rerun <run-id> --job <deploy-job-id>`), not "Re-run all jobs" | Owner decision 2026-12-08 after the procedure as first written was found unworkable: a full re-run rebuilds and re-runs the dependency audit; the deploy-only re-run republishes the tested artifact | ✓ Phase 21 (drilled 2026-12-09 UTC) |
| Merge Dependabot PR #24 to clear a new minimatch advisory | A new advisory published between pushes turned the first Phase 20 `ci` run red at `pnpm audit:deps`; the green Dependabot PR was the fix main was missing, and the audit exception it replaced no longer exists | ✓ Phase 20 |
| Extension release gate accepts only a push-triggered green `ci` run on `main` for the exact tagged SHA | A cancelled run, a `workflow_dispatch` run or a tag on a non-tip commit must not release; fails closed and is documented in the RUNBOOK | ✓ Phase 20 in code and tests; ⚠️ Revisit: never run on a real `ext-v*` tag |
| Close v1.2 with tech debt | Owner decision 2026-12-08 after the audit: fix the slider bug (`e88d511`) and the stale records (`9657700`), carry the rest (review warnings, Dependabot PRs, README Routes table, owner rows) | ✓ v1.2 |
| v1.3 is features only; no carried v1.2 debt in scope | Owner decision 2026-12-09 | ✓ v1.3 |
| The delisting badge reads "No longer listed", not "Likely rented" | Owner decision 2026-12-09: a delisting also covers withdrawn listings; the badge appears only on a stored delisted event or inactive status | ✓ Phase 23 |
| The 60 KB route budget covers the initial shell; the lazy Fair Housing checker is capped separately at 12 KB (72 KB total on that page) | Owner decision in Phase 22 (22-03): the lexicon and checker load on mount, so the first paint stays inside the budget | ✓ Phase 22; ⚠️ Revisit: the lazy chunk is counted by browser transfer but not by the oracle |
| HUD Fair Market Rent comes from a committed static same-origin file, never a live HUD call | The HUD API needs a token and sends no CORS headers (probed 2026-12-09); a token in a public bundle would leak. A staleness check fails the build after a fiscal year | ✓ Phase 26 |
| HUD figures are never labelled "fair rent" or "market rent" and never scored against the RentCast estimate | HUD FMR is a 40th-percentile voucher-program benchmark; a comparison would mislead and raises a steering risk | ✓ Phase 26 |
| Calendar export has no demo for keyless visitors; sample tasks are excluded | Product call at the milestone audit (W2): an exported sample event would land in a real calendar | ✓ Phase 23; — Pending a demo decision |
| Close v1.3 with nine device or account UAT rows deferred | The owner delegated the UAT on 2026-12-18; rows that could be checked were passed or accepted at the recommended default, the rest stay open and are not passes | ✓ v1.3 (open debt) |
| Tracker counted against the hard 60 KB limit only (D-06) | With the tracker counted against the 2,048 B margin, four tool pages were 59 to 627 B over; no small trim exists and SvelteKit needs the preload helper on every page. The 60 KB limit is unchanged | ✓ Phase 27 |
| UAT ledger row L91 reset from passed to pending | The only record was a written note with no capture | ✓ Phase 27 (owner, 2026-12-19); re-run with a capture in Phase 33 |
| Hold tailwind-variants at 3.x | Version 4 removes `twMergeConfig`, used at three call sites | ✓ Phase 27; upgrade is a planned migration |
| Phase 28 closed with two manual checks deferred | The owner chose to complete the phase; the screen-reader and paper-print rows are recorded as skipped, not passed | ✓ Phase 28 (owner, 2026-12-24); carried to Phase 33 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-26 after Phase 30*
