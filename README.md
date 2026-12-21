# Tran Real Estate Tools

A static SvelteKit app with three portals (Renter, Investor, Agent) for people who want
matching listings, deal math, and outreach drafts without refreshing listing sites all day.

There is no backend. Every route is prerendered and served from GitHub Pages on its own origin.
Users bring their own RentCast and model-provider keys, and those keys stay in the user's
browser: a strict Content-Security-Policy meta tag on every page limits `connect-src` to the
provider hosts, and the app refuses to render inside a third-party frame.

This repository is a pnpm workspace:

| Path             | What it is                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`       | The SvelteKit app (adapter-static), its E2E specs, and Playwright config                                                                |
| `packages/core`  | Shared pure logic: backup, RentCast budget and request rules, listings, saved-search alerts                                             |
| `packages/brand` | Design tokens (colors, fonts, radii, shadows) and the WCAG contrast gate; mirrored in `apps/web/src/app.css` `@theme` and parity-tested |
| `scripts`        | Build, CSP assertion, Pages emulator, secret and real-data guards, workflow lint                                                        |
| `docs`           | Owner runbooks such as the deploy checklist                                                                                             |

## Prerequisites

- **Node 24** (`.nvmrc`). The `engines` field pins `>=24 <25`.
- **pnpm 12.18.0**. `package.json` pins `packageManager`. A plain `pnpm` (global 11 or 12) reads the
  pin and switches itself to 12.18.0; `corepack pnpm` also runs 12.18.0, but the package scripts
  call `pnpm` internally, so with corepack the `pnpm` on `PATH` must be 12.x too (a global pnpm 11
  refuses to run under corepack with a version-mismatch error). Every command below uses plain
  `pnpm`; `corepack pnpm` works the same once that holds. pnpm 12 is a native binary, and
  `pnpm-lock.yaml` now starts with a small boot document for pnpm itself, followed by the
  project document.
- **gitleaks 8.30.1** on `PATH`. The pre-commit hook and the unit suite fail closed without it.
  On Windows: `winget install --id Gitleaks.Gitleaks -e`. On other platforms use the release
  binary for that exact version.

## Setup

All four steps are required before `pnpm verify` can pass end to end, because `verify`
runs browser component tests and `test:e2e` (both need Chromium) and finishes with
`lint:workflows` (needs actionlint). Do them in this order.

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Install the pre-commit hook (gitleaks on staged files plus the real-data guard):

   ```sh
   pnpm hooks:install
   ```

3. Install the Chromium build that Playwright expects, for the `web-browser` Vitest project and
   `test:e2e`:

   ```sh
   pnpm --filter web exec playwright install chromium
   ```

4. Install actionlint 1.7.12 into the gitignored `.tools/` directory, for `lint:workflows`:

   ```sh
   gh release download v1.7.12 -R rhysd/actionlint -p 'actionlint_1.7.12_windows_amd64.zip' -D .tools
   ```

   then extract `actionlint.exe` into `.tools/`. On other platforms pick the matching asset name
   from that release. Alternatively set `ACTIONLINT_BIN` to an actionlint binary. The workflow
   lint fails closed when the linter is absent; it never skips.

Then run the whole gate:

```sh
pnpm verify
```

## Commands

| Command                 | What it does                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`              | Vite dev server for `apps/web`                                                                                                                                                                                                                                                             |
| `pnpm hooks:install`    | Install the pre-commit hook (the same command `prepare` runs on install)                                                                                                                                                                                                                   |
| `pnpm check`            | `check` in every workspace package: the web app runs `svelte-kit sync`, `svelte-check` and `tsc` on the service worker; core and brand run `tsc --noEmit`; the extension runs `wxt prepare` and `svelte-check`                                                                             |
| `pnpm lint`             | Prettier check and ESLint (import boundaries, `fetch` and `{@html}` bans)                                                                                                                                                                                                                  |
| `pnpm format`           | Prettier write over the repository                                                                                                                                                                                                                                                         |
| `pnpm banned`           | Banned marketing/legal terms check over routes, components and content                                                                                                                                                                                                                     |
| `pnpm ui:guard`         | Class guard over the shadcn-svelte primitives: brand tokens only, no `dark:`, every animation `motion-safe:`                                                                                                                                                                               |
| `pnpm test:unit`        | Vitest across the `web`, `core`, `brand`, `scripts`, `web-browser` and `extension` projects plus the `core-serial`, `web-serial`, `web-browser-serial` and `scripts-serial` lanes (`extension-browser` runs under `ext:test:browser`)                                                      |
| `pnpm build:root`       | Build for the root origin into `apps/web/build`                                                                                                                                                                                                                                            |
| `pnpm build:sub`        | Build under `BASE_PATH=/tran_real_estate` into `apps/web/build-sub`                                                                                                                                                                                                                        |
| `pnpm build:configured` | Build with the test owner settings (form key, analytics host and website id, contact email) into `apps/web/build-configured`                                                                                                                                                               |
| `pnpm csp:assert`       | Assert the CSP contract on every page of all three builds                                                                                                                                                                                                                                  |
| `pnpm seo:assert`       | Assert sitemap, robots, canonical URLs and share cards on all three builds                                                                                                                                                                                                                 |
| `pnpm budget:assert`    | Assert the initial-JavaScript budget on the root and configured builds                                                                                                                                                                                                                     |
| `pnpm test:e2e`         | Playwright on the `root`, `sub` and `configured` projects: routing, CSP, framing, layout, content, settings, data status, axe WCAG A/AA                                                                                                                                                    |
| `pnpm smoke`            | Read-only smoke suite against a deployed origin (`SMOKE_BASE_URL`, `SMOKE_EXPECT_VERSION`)                                                                                                                                                                                                 |
| `pnpm smoke:local`      | The same smoke suite against the local Pages emulator, on all three builds                                                                                                                                                                                                                 |
| `pnpm audit:deps`       | `pnpm audit` at level low over the dependency tree                                                                                                                                                                                                                                         |
| `pnpm guard`            | Real-data and CoStar guard over every tracked file                                                                                                                                                                                                                                         |
| `pnpm fixtures:gen`     | Regenerate the synthetic sample data in `apps/web/src/lib/data/fixtures/` from `scripts/gen-fixtures.mjs`                                                                                                                                                                                  |
| `pnpm fixtures:check`   | Drift check: fail if the committed sample data differs from what the generator produces, and if the committed HUD Fair Market Rent file is defective or its fiscal year is stale (its own integrity and year only, not a comparison with the HUD or Census source files; part of `verify`) |
| `pnpm hygiene:commits`  | Commit-message hygiene check over the repository history                                                                                                                                                                                                                                   |
| `pnpm secrets:canary`   | Prove the gitleaks config rejects the repository's canary pattern                                                                                                                                                                                                                          |
| `pnpm secrets:scan`     | gitleaks over the full git history                                                                                                                                                                                                                                                         |
| `pnpm lint:workflows`   | actionlint over `.github/workflows`                                                                                                                                                                                                                                                        |
| `pnpm ext:build`        | Build and zip the browser extension in `apps/extension`                                                                                                                                                                                                                                    |
| `pnpm ext:assert`       | Assert the extension manifest and zip in `apps/extension/.output`                                                                                                                                                                                                                          |
| `pnpm ext:test:browser` | The `extension-browser` Vitest project                                                                                                                                                                                                                                                     |
| `pnpm ext:e2e`          | Playwright specs for the extension                                                                                                                                                                                                                                                         |
| `pnpm evidence:clean`   | Empty the gitignored `.tools/audit-evidence/` directory used by the launch audit                                                                                                                                                                                                           |
| `pnpm evidence:e2e`     | Run one Playwright shard and keep its reports in `.tools/audit-evidence/`                                                                                                                                                                                                                  |
| `pnpm evidence:unit`    | Run one Vitest shard and keep its reports in `.tools/audit-evidence/`                                                                                                                                                                                                                      |
| `pnpm evidence:merge`   | Merge the kept shard reports into `apps/web/test-results/`                                                                                                                                                                                                                                 |
| `pnpm audit:launch`     | Regenerate `docs/LAUNCH-AUDIT.md` from the oracles and the merged reports                                                                                                                                                                                                                  |
| `pnpm verify`           | The gates above in the order listed below, as one chain                                                                                                                                                                                                                                    |

The `verify` chain, in order: `pnpm check`, `pnpm lint`, `pnpm banned`, `pnpm ui:guard`, `pnpm test:unit`,
`pnpm build:root`, `pnpm build:sub`, `pnpm build:configured`, `pnpm csp:assert`, `pnpm seo:assert`,
`pnpm budget:assert`, `pnpm test:e2e`, `pnpm smoke:local`, `pnpm audit:deps`, `pnpm guard`,
`pnpm fixtures:check`, `pnpm hygiene:commits`, `pnpm secrets:canary`, `pnpm secrets:scan`,
`pnpm lint:workflows`, `pnpm ext:build`, `pnpm ext:assert`, `pnpm ext:test:browser`, `pnpm ext:e2e`.
There are three builds (root, sub, configured), and CI runs the same steps, split across a hygiene
job and a quality matrix with one leg per build.

The browser component tests (`*.browser.test.ts`, the `web-browser` project) run inside
`pnpm test:unit` in real Chromium, so `test:unit` also needs
`pnpm --filter web exec playwright install chromium`.

## Local data, API keys and backups

- **Keys are session-only by default.** A pasted key lives in this tab's `sessionStorage` and is gone when the tab closes. "Remember on this device" is opt-in and stores keys in a separate `tran-secrets` IndexedDB database, never in the app data database.
- **Optional passphrase.** Remembered keys can be sealed with a passphrase (PBKDF2-SHA-256, 600,000 iterations, wrapping an AES-GCM data key). It protects keys at rest only: anyone using an unlocked tab can still use them. "Forget all keys" clears every open Tran tab.
- **Backups never contain keys.** Export writes a `tran-backup-v1` JSON file from the registered app tables only, and refuses to download if any key-shaped value or known key appears. Import shows a preview and offers Merge (newer edit wins) or Replace (after a confirmation).
- **The PWA service worker never touches API traffic.** It precaches same-origin build assets only and ignores every cross-origin request.
- **Where the code lives:** `apps/web/src/lib/storage/` (Dexie database, persistence, backup; the key vault is in `storage/secrets/`), `packages/core/src/backup/` (envelope, migrations, merge/replace diff, key scan), and `apps/web/src/service-worker.ts`.
- **UI gate:** `pnpm ui:guard` scans the copied-in shadcn-svelte primitives in `apps/web/src/lib/components/ui/` and fails on raw palette colors, `dark:` variants, `ring-ring/*` focus styles and animations without `motion-safe:`. Before running `shadcn-svelte add` in a later phase, follow the add procedure in `.planning/milestones/v1.0-phases/03-local-platform-storage-key-vault-backup/03-06-SUMMARY.md` (back up `app.css` and `package.json`, add with `--no-deps-install`, restore `app.css`, re-pin exact versions), then run `ui:guard` before committing.

## Data layer (RentCast, sample data, budget)

- **Sample mode without a key.** With no RentCast key saved, every data request is answered from
  synthetic fixtures (fictional addresses, generated by `scripts/gen-fixtures.mjs`, dates shifted
  relative to today at load) and the status bar shows a "Sample data" badge. Sample mode never
  touches the network and never spends a call. Never commit real RentCast responses.
- **Bring your own RentCast key.** Paste a key in Settings → API keys. **Test key** is free: it asks
  RentCast for market data on the never-assigned ZIP `00000`, so a valid key gets a 404 that
  RentCast does not bill; 401 means invalid, 403 means the key is restricted, and a 200 would be
  billed and is labelled as 1 call.
- **One gateway, metered.** Every RentCast call goes through the data gateway in
  `apps/web/src/lib/data/`: cache first, then a ledger reservation, then the fetch. Settings →
  RentCast usage shows "N of 50 calls used this month" (this browser only; the RentCast dashboard
  is authoritative), and buttons that spend show their cost first.
- **Cap.** The default cap is 40 of the free plan's 50 calls, editable in Settings. Past the cap,
  every call asks for confirmation; a cap above 50 shows the possible overage cost first.
- **Cache.** Identical requests are served from the local cache with their original "as of" time
  and a "Refresh (1 call)" option. Lifetimes: listings 24 hours, estimates 7 days, market data
  30 days, no-result (404/400) answers 24 hours.
- **Saved-search alerts.** Due saved searches are checked when the app opens, at most once per
  24 hours each, inside the cap; more than 3 due asks first.
- **Backups.** The database is at Dexie schema version 8. Backups hold the settings, the RentCast
  call history, saved searches, saved search results and data settings (Phase 4), AI drafts
  (`aiArtifacts`, Phase 5; investment memos included), the rental shortlist and saved rental
  searches (`renterShortlist`, `renterSearchMeta`, Phase 6), and the investor tables (`deals`,
  `investorDraft`, `buyBoxes`, `watchedZips`, Phase 7) and `portfolio` ('Owned properties',
  Phase 25). The response cache (`apiCache`) and the
  local-only `meta` table are deliberately excluded. A schema-registry test
  fails if a new table is neither registered nor excluded.
- **Where the code lives:** `packages/core/src/{budget,request,listings,alerts}/` (pure rules),
  `apps/web/src/lib/data/` (gateway, ledger, cache, scheduler, runtime, RentCast client and
  schemas, fixtures), `apps/web/src/lib/features/shared/data/` (meter, status bar, dialogs).
- **Owner real-key checks** (billing behaviour that only a real key can show) are listed in
  `.planning/milestones/v1.0-phases/04-data-layer-rentcast-gateway-budget-guard-demo-fixtures/04-HUMAN-UAT.md`.

## Routes

Every page is prerendered with a trailing slash. The table lists every route in
`apps/web/tests/e2e/routes.ts` exactly, and `scripts/readme.test.ts` fails when the two differ in
either direction. `csp:assert` checks every HTML file of each build:

| Route                          | Group                                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `/`                            | Marketing (landing)                                                                                  |
| `/for-renters/`                | Marketing                                                                                            |
| `/for-investors/`              | Marketing                                                                                            |
| `/for-agents/`                 | Marketing                                                                                            |
| `/tools/`                      | Marketing: the free calculators hub                                                                  |
| `/tools/affordability/`        | Marketing: affordability calculator                                                                  |
| `/tools/cap-rate/`             | Marketing: cap rate calculator                                                                       |
| `/tools/cash-on-cash/`         | Marketing: cash-on-cash calculator                                                                   |
| `/tools/dscr/`                 | Marketing: DSCR calculator                                                                           |
| `/tools/fair-housing-checker/` | Marketing: paste ad copy, listed Fair Housing phrases with reasons and suggested wording, no network |
| `/trust/`                      | Marketing: what Tran never does, with the file that checks each statement, and where data goes       |
| `/extension/`                  | Marketing: install the Sponsored Listing Filter extension in Chrome or Edge from a release zip       |
| `/feedback/`                   | Marketing: feedback form                                                                             |
| `/legal/privacy/`              | Legal                                                                                                |
| `/legal/terms/`                | Legal                                                                                                |
| `/legal/fair-housing/`         | Legal                                                                                                |
| `/legal/data-coverage/`        | Legal                                                                                                |
| `/renter/`                     | Renter: search, filters, list/map/split view, saved searches                                         |
| `/renter/listing/`             | Renter: listing detail (`?id=`), fair-rent check, outreach draft                                     |
| `/renter/shortlist/`           | Renter: shortlist with status and notes                                                              |
| `/renter/affordability/`       | Renter: affordability check (no data, no storage, no network)                                        |
| `/investor/`                   | Investor: overview (saved deals, new buy-box matches, watched ZIPs)                                  |
| `/investor/analyze/`           | Investor: deal analyzer (`?id=` saved deal, `?sample=1`)                                             |
| `/investor/deals/`             | Investor: saved deals, sort, select 2-3 to compare                                                   |
| `/investor/portfolio/`         | Investor: owned properties with totals and upcoming lease ends (your own entries)                    |
| `/investor/compare/`           | Investor: side-by-side comparison (`?ids=`)                                                          |
| `/investor/memo/`              | Investor: investment memo draft (`?id=`)                                                             |
| `/investor/buy-boxes/`         | Investor: buy boxes over for-sale listings, quick metrics                                            |
| `/investor/markets/`           | Investor: up to 5 watched ZIP codes                                                                  |
| `/investor/market/`            | Investor: one ZIP's rent trend and price-to-rent dashboard (`?zip=`)                                 |
| `/agent/`                      | Agent: home with the due-today queue, pipeline summary, get set up                                   |
| `/agent/today/`                | Agent: today's follow-up tasks (overdue, due today, upcoming)                                        |
| `/agent/pipeline/`             | Agent: pipeline board New to Closed (drag or Move menu)                                              |
| `/agent/contacts/`             | Agent: contacts list, search, smart lists, CSV export                                                |
| `/agent/contact/`              | Agent: one contact (`?id=`): stage, tasks, notes, follow-up draft                                    |
| `/agent/import/`               | Agent: paste a lead email or import a CSV, with duplicate review                                     |
| `/agent/profile/`              | Agent: profile, disclosures, logo, colors, inquiry share link                                        |
| `/agent/studio/`               | Agent: Studio hub for the four drafting tools                                                        |
| `/agent/studio/listing/`       | Agent: Studio listing description                                                                    |
| `/agent/studio/social/`        | Agent: Studio social post pack                                                                       |
| `/agent/studio/reel/`          | Agent: Studio reel script                                                                            |
| `/agent/studio/snapshot/`      | Agent: Studio Market Snapshot (`?id=`)                                                               |
| `/agent/inquire/`              | Public, noindex inquiry form a lead fills in; posts to Web3Forms                                     |
| `/settings/`                   | App: keys, RentCast usage, key security, backup, storage, install                                    |
| `/setup/rentcast/`             | App: guided setup for a free RentCast key                                                            |
| `/print/`                      | Chrome-free print surface                                                                            |
| `/print/memo/`                 | Chrome-free memo printout (`?id=&memo=`), print or save as PDF                                       |
| `/print/snapshot/`             | Chrome-free Market Snapshot printout (`?id=`), print or save as PDF                                  |
| `/print/portfolio/`            | Chrome-free portfolio summary printout (`?sample=1` for sample data), print or save as PDF           |

Adding or removing a page means updating three lists as well: `apps/web/tests/e2e/routes.ts`
(a drift test fails if the build and the list disagree), `EXPECTED_PAGES` in
`scripts/assert-csp.mjs`, and this table. Gated pages also join the HARD list and the cross-check
list `CROSS_CHECK_ROUTES` in `scripts/assert-budget.mjs`. The 60 KB gz budget covers each page's
initial shell; the Fair Housing checker's lazy island is capped separately at 12 KB gz by its e2e
spec.

The fonts (Fraunces for headings, Inter for body text) are self-hosted through Fontsource. The
only third-party hosts the app ever contacts are the providers the user brings a key for
(RentCast and the AI providers) and, on the renter map in live mode only, OpenStreetMap tiles
(`tile.openstreetmap.org`, with attribution). Sample mode draws the map with no tiles at all.

## Renter portal (Phase 6)

- **Search** (`/renter/`): every search needs a city and state or a ZIP. A live search is one
  RentCast call (location + `status=Active` + `limit=500`); filters (rent, bedrooms, type, listed
  within) and sort run locally on the cached rows and cost nothing, and the URL keeps them, so a
  reload or a shared link spends nothing. A 500-row answer offers one explicit "Narrow" call,
  never offset paging. List, Map (Leaflet + OpenStreetMap, loaded lazily) and, from 1024px, a
  split list that follows the map view.
- **Listing detail** (`/renter/listing/?id=`): resolved from the shortlist, then the cache, then
  sample data; fetching by id is an explicit "(1 call)" button. Facts, price history (rent
  changes, delistings and relistings), safe `tel:`/`mailto:` contact links, and look-up links.
- **Fair-rent check:** the ZIP median comparison is free when the ZIP's market data is cached
  (otherwise "Load {zip} rent data (1 call)"), and "Get rent estimate (1 call)" is the AVM. The
  copy compares; it never judges a rent or calls it an appraisal.
- **Outreach:** a form drafts a message to the listing contact through the Phase 5 AI panel
  (sample output with no AI key). Every draft passes the Fair Housing checker, and it leaves only
  through the renter's hands: Copy text, Open in email app, or Mark as sent.
- **Shortlist** (`/renter/shortlist/`) with statuses and notes, and **saved searches** that re-run
  at most once per 24 hours and badge what is new.
- **Affordability** (`/renter/affordability/`): 25/30/40% of income, computed in the page; nothing
  is stored or sent.
- **Price badges:** listings show a "Price dropped" badge, and shortlisted listings that left the
  market show "No longer listed" with dated evidence and a hedge ("It may have been rented or
  withdrawn"). Both come from stored price history and state a fact; they never judge a rent.
- **HUD benchmark:** the fair-rent card adds a line with the Fair Market Rent HUD publishes for
  the ZIP's area and bedroom count, read from one static file served with the site (no request to
  HUD, no RentCast call). It is a published benchmark, not an appraisal or an HUD endorsement.
- **Budget:** a whole renter journey (search, filters, map, detail, ZIP data, estimate, outreach,
  shortlist, saved search, affordability) costs exactly 3 calls. Proven by
  `apps/web/tests/e2e/renter-journey.spec.ts`; `renter-demo-credible.spec.ts` checks every renter
  route in sample and live mode on both base paths for axe at 1280 and 375px, CSP, sample badges,
  horizontal scroll and third-party requests.
- **Owner checks** that need a real key, the deployed origin or real devices are in
  `.planning/milestones/v1.0-phases/06-renter-portal/06-HUMAN-UAT.md`.

## Investor portal (Phase 7)

- **Analyzer** (`/investor/analyze/`): NOI, cap rate, monthly cash flow, cash-on-cash, DSCR, GRM
  and the 1% rule from numbers the user types, with editable expense lines. Typing never spends a
  call. The math is exact integer cents in `packages/core/src/finance/`, checked against nine
  hand-worked reference cases (A-I, `reference-cases.ts`) and property tests.
- **Autofill:** "Autofill rent estimate (1 call)" and "Autofill value estimate (1 call)" show the
  cost before the click, spend only on the click, read "(0 calls · cached)" afterwards, and never
  overwrite a number the user typed. Every field shows where its value came from.
- **Deals and compare** (`/investor/deals/`, `/investor/compare/?ids=`): save deals, then compare
  2 or 3 in a table (stacked cards at 375px). "Highest" and "Lowest" marks are arithmetic, not a
  recommendation.
- **Sensitivity sliders and break-even points:** on the analyzer, sliders for rent, vacancy
  and interest rate show how the results move and where cash flow crosses zero. They are
  arithmetic on the numbers you typed, change your inputs only when you press Apply, and are not
  a forecast.
- **Portfolio** (`/investor/portfolio/`): the properties you own, entered by hand or started from a
  saved deal with Mark as owned. Rents, expenses, loan balances and value estimates are your own
  entries; totals and upcoming lease ends are arithmetic on them. No lookups: it makes no network
  call, and nothing leaves the browser.
- **Buy boxes** (`/investor/buy-boxes/`): a saved for-sale search is checked with "Save and check
  now (1 call)" or once a day on app open (the Phase 4 scheduler). Quick metrics are free when the
  ZIP's market data is cached, otherwise "Load ZIP rents (1 call)"; "Deep analyze (2 calls)" opens
  the analyzer with rent and value estimates.
- **Markets** (`/investor/markets/`, `/investor/market/?zip=`): up to 5 watched ZIP codes
  (1 call each, then cached for 30 days) with rent-trend and price-to-rent charts drawn by
  LayerChart 2.5, loaded lazily, each with a data table alternative. The components live
  in `apps/web/src/lib/features/shared/markets/` for the agent portal (Phase 8) to reuse.
- **Memo and print** (`/investor/memo/?id=`, `/print/memo/`): the AI writes the words from a FACTS
  block of analyzer figures; the numeric post-check in `packages/core/src/numbers/` (reusable by
  Phase 9) flags any figure the analysis did not produce, and with the Fair Housing and advice
  checks it gates every exit (Copy text, Open in email app, Mark as sent) and the print link. Without an AI key a sample memo streams instead.
  The printout (`apps/web/src/lib/features/shared/print/`) carries the not-investment-advice
  disclaimer at the top and the end and prints only on a click.
- **Budget:** keyless, the whole journey runs on sample data with zero requests to RentCast or an
  AI host; with a key it costs exactly 6 calls (2 autofill, 1 watched ZIP, 1 buy-box check,
  2 Deep analyze). Proven by `apps/web/tests/e2e/investor/demo.spec.ts`; `sweep.spec.ts` checks
  every investor route for axe at 1280 and 375px, CSP and calls in both modes. Run the investor
  E2E subset after the builds with
  `pnpm --filter web exec playwright test tests/e2e/investor`.
- **Owner checks** that need a real key, a real AI key, real devices or the deployed origin are in
  `.planning/milestones/v1.0-phases/07-investor-portal/07-HUMAN-UAT.md`.

## Agent portal (Phase 8)

- **Local data only:** the agent CRM (`/agent/` and its sub-pages) keeps contacts, tasks,
  activities and the profile in this browser's IndexedDB and makes zero RentCast calls, which
  both an import-graph test (`scripts/agent-boundary.test.ts`) and a request tripwire across every
  agent flow (`apps/web/tests/e2e/agent-no-rentcast.spec.ts`) prove. Twelve synthetic sample
  contacts load with one click and can be removed again (with Undo).
- **Leads in:** the public inquiry page (`/agent/inquire/`, noindex, none of the app's chrome)
  posts each inquiry to the agent's own Web3Forms access key behind a honeypot and a 3-second
  gate, with a `TRAN-LEAD v1` block that pastes back into **Import leads** exactly. The Web3Forms
  access key is public by design, so it lives in the agent profile and its share link, not in the
  key vault. Leads can also be pasted from any email, added by hand or imported from CSV, always
  through a duplicate review.
- **Work the leads:** a pipeline board (New, Contacted, Touring, Offer, Closed) with a keyboard
  Move menu, follow-up tasks with a due-today queue on `/agent/`, and AI follow-up drafts that
  carry the agent's postal address, an opt-out line and the state disclosure in every exit (Copy
  text, Open in email app, Mark as sent). There is no SMS feature. Contacts export to CSV and the
  export re-imports as "Already in contacts".
- **Calendar export:** follow-up tasks with a due date export to a standard `.ics` file after a
  preview; nothing is uploaded and sample tasks are left out.
- **Owner checks** that need a real Web3Forms key, real email clients or counsel are in
  `.planning/milestones/v1.0-phases/08-agent-portal-profile-lead-intake-crm/08-HUMAN-UAT.md`.

## End-to-end ports

`test:e2e` starts `scripts/serve-pages.mjs`, a small GitHub Pages emulator, on three loopback
ports:

| Port | Serves                                                  | Override            |
| ---- | ------------------------------------------------------- | ------------------- |
| 4273 | `apps/web/build` at `/`                                 | `E2E_PORT_ROOT`     |
| 4274 | `apps/web/build-sub` at `/tran_real_estate`             | `E2E_PORT_SUB`      |
| 4275 | An attacker page that frames the root origin three ways | `E2E_PORT_ATTACKER` |

The defaults sit 100 above the Vite preview defaults (4173 and up) because those ports belong to
another project on the original development machine. The emulator reproduces the Pages
behaviours that `vite preview` does not: a directory without a trailing slash answers 301, an
unknown path serves `404.html` with status 404, and `.nojekyll` is honoured.

## Windows notes

- If the machine `PATH` omits `C:\Windows\System32`, Playwright cannot find `taskkill` and its
  web-server teardown appears to hang. `apps/web/playwright.config.ts` guards this inside the
  runner, so no machine change is required for the suite.
- Never set `BASE_PATH` from Git Bash: MSYS rewrites a leading `/` as a Windows path. Use
  `pnpm build:root` and `pnpm build:sub`, which set it internally.
- `pnpm install` reporting "Already up to date" skips the `prepare` step. On a stale checkout
  run `pnpm check` (which runs `svelte-kit sync`) before `pnpm test:unit`.

## Live site and operations

The site is live at <https://wolfwdavid.github.io/tran_real_estate/>. Every push to `main` runs the
`ci` workflow, whose `deploy` job publishes the root build to GitHub Pages. RentCast and Web3Forms
keys are entered by each user in the browser and never live in this repository.

Redeploying, rolling back, reading a smoke result and the repository variables are in
[`docs/RUNBOOK.md`](docs/RUNBOOK.md); the hosting steps and live-origin checks are in
[`docs/DEPLOY-CHECKLIST.md`](docs/DEPLOY-CHECKLIST.md).
