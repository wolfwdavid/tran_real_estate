# Domain Pitfalls

**Domain:** Adding depth features and closing debt on a live, static, browser-only, BYOK real-estate tool (Tran Real Estate, SvelteKit 3 on GitHub Pages)
**Milestone:** v1.4 Debt Closure and Depth
**Researched:** 2026-12-19
**Overall confidence:** MEDIUM (repo facts HIGH, read directly; HUD/calendar client behaviour MEDIUM from docs and reports; no real-client test was run)

Scope: mistakes specific to ADDING these features to this system. Repo facts come from `.planning/PROJECT.md`, `RETROSPECTIVE.md`, the v1.3 audit, `packages/core/src/agent/ics.ts`, `apps/web/src/lib/analytics/*`, `docs/HUD-FMR-REFRESH.md` and `apps/web/static/data/hud-fmr/fmr.json`.

Two facts frame everything below:

1. Every "does it work in a real client or on a real device" claim in this milestone is unverifiable from the repo. The v1.3 audit already carries nine such rows as open debt. The biggest process risk is turning them into passes.
2. Every new data flow here changes a public trust claim ("What Tran never does", privacy, data-coverage pages) that is bound to tests. A feature that changes data flow without changing those pages in the same commit fails the audit (v1.3 W1/W3/W4).

---

## Critical Pitfalls

### Pitfall 1: "First-party usage counts with no backend and no third-party script" is self-contradictory on GitHub Pages
**What goes wrong:** Pages serves static files and keeps no request log you can read. A count that leaves the browser needs an endpoint. Any endpoint (Umami Cloud, GoatCounter, a Worker, a Google Form) is a new `connect-src` host and a third-party processor. A "first-party" label on that is false. The existing `beacon.ts` posts to a configurable Umami `host`; reviving it as-is adds a host to the CSP, a third party, and a changed trust page.
**Why it happens:** GTM-04 was written as a cut requirement in v1.0 and now carries a constraint it cannot meet literally.
**Consequences:** Either the CSP oracle and the trust-page claims break, or the team ships a counter that quietly sends data to a third party while the site says it does not.
**Prevention:**
- Decide the meaning of "usage count" in requirements before any phase: (a) device-local counters only (Dexie, shown to the user, optionally included in the owner's own export), (b) a third-party beacon with an explicit new host, or (c) owner-side figures from GitHub (Releases download counts for the extension, Pages traffic in the repo Insights, 14-day window). Only (a) and (c) are literally no-backend and no-third-party. Recommend (a)+(c) as the $0 default; if (b) is chosen, treat it as a new fetch site.
- A new fetch site changes four things in one commit: the CSP `connect-src` allowlist, the fetch allowlist, the public trust claim, and both pinned tests (v1.3 pattern). Keep that rule.
- If any beacon survives, keep the existing opt-outs (GPC and DNT in `consent.ts`; no cookies, no localStorage identifier, no IP-derived fields, no path query or hash, no listing ids, ZIPs or addresses in the event). Count events by name only (portal opened, analyzer run), never content.
- Aggregate counts need k-anonymity thinking: a per-ZIP or per-city event on a low-traffic site is identifying. Do not record ZIP.
**Detection:** `connect-src` diff in `assert-csp`; the trust-claims test; any new `fetch(` outside `lib/data`, `lib/ai`, forms. A requirement that says "first-party" next to a host name.
**Phase:** A short decision phase or the first plan of the usage-counts phase. Needs owner decision before build (the cut in P13-4 shows the owner has changed this before).

### Pitfall 2: Marking owner-only UAT rows as passed
**What goes wrong:** Nine device/account rows are deferred (22/2, 23/1, 23/2, 23/6, 23/8, 24/9, 25/15, 26/7, 26/16). Under "debt closure" pressure an agent writes a row as passed because a Playwright test, a emulator run or a code read covers a neighbouring claim. Row 23/8 (does the live RentCast payload carry `history`) and 23/1 (Google/Apple/Outlook import and re-import) cannot be proven by code. Real screen readers (24/9, 26/16) and a real phone keyboard (25/15) cannot be proven by axe or an emulator. The HUD terms read (26/7) needs a human reading the page.
**Why it happens:** The ledger is the milestone's own scoreboard, the owner delegated UAT once already, and "prepared" and "passed" look alike in a table.
**Consequences:** A false pass becomes the basis for requirement validation, launch audit and public claims (for example, calendar wording written to match an unobserved import).
**Prevention:**
- The milestone prepares: an exact checklist per row, a one-page recipe, the expected result, where to record evidence. It never sets status. Only the owner (or a person the owner names, in the ledger, with date and evidence) sets `passed`.
- Keep the three-state vocabulary from v1.3: passed / accepted at default / deferred, and add a machine rule: a row can move to `passed` only with an evidence pointer (screenshot path, run URL, owner initials and date). Extend the existing ledger text oracle (`.planning/HUMAN-UAT.md` has one) to fail on `passed` without evidence. Mutation-prove it by planting a pass without evidence.
- Requirements that depend on a deferred row must read "satisfied in code; device check open", not "validated". Phase VERIFICATION stays `human_needed`.
- Row 23/8 can be turned into a cheap owner step: one live RentCast search (1 call) with the response `history` key inspected, recorded as yes/no. Prepare the script/steps; do not guess. Until it is run, no copy may promise that price-drop badges appear on live results.
- Do not build a calendar, badge or alarm UI whose wording assumes an unobserved client behaviour; write wording for the weakest case.
**Detection:** diffs to `*-HUMAN-UAT.md` or the ledger that flip status without an evidence link; SUMMARY text such as "verified in Google Calendar" with no screenshot.
**Phase:** Every phase; the final debt-closure phase owns the ledger oracle and the owner hand-off pack.

### Pitfall 3: Dropping an alarm into an existing `.ics` writer and assuming all calendars honour it
**What goes wrong:** `ics.ts` writes all-day events, `TRANSP:TRANSPARENT`, no VALARM. The renter feature is "reminders on exported viewings". Viewings are timed (a time of day), which is a different shape from the current all-day output and brings timezone and alarm behaviour that the existing tests do not cover.
**Known client behaviour (MEDIUM):**
- Outlook (per Microsoft's MS-STANOICAL notes) treats every VALARM as a display reminder regardless of ACTION, uses only the first VALARM with a valid duration TRIGGER per event, and ignores alarms with a non-duration TRIGGER. Write exactly one VALARM, `ACTION:DISPLAY`, relative negative-duration trigger (`TRIGGER:-PT1H`).
- Google Calendar: user reports say alarms in imported files from unknown generators are sometimes dropped or replaced by the calendar's default notification, and EMAIL-action alarms are ignored; behaviour differs between file import and URL subscription. Treat a Google alarm as best effort, never as a promise. Wording must say "your calendar app decides whether to show the reminder".
- Apple Calendar/iOS: honours VALARM on import in general (not verified here), but reminders for all-day events are relative to midnight of the day, so `-PT1H` on an all-day event fires at 23:00 the day before. Use an alarm only on timed events, or use an absolute/morning offset for all-day.
- ACTION:AUDIO and ACTION:EMAIL are non-portable; use DISPLAY only. DISPLAY requires DESCRIPTION inside the VALARM (RFC 5545), and several parsers reject a VALARM missing it or missing TRIGGER.
**Prevention:**
- Keep one pure builder with a golden-file test per shape (all-day follow-up, timed viewing with alarm). Extend the existing fold/escape tests; add a VALARM-inside-VEVENT structure test and a "one alarm only" test.
- The UI states the limit honestly and never says "you will be reminded". This is what row 23/6 (wording vs what row 1 finds) is for; keep it open until the owner has the real result.
- Do not claim support per client; list "tested by the owner on <date>" only after the row passes.
**Detection:** a test that parses output and counts VALARM per VEVENT; a grep that fails on `ACTION:EMAIL`/`AUDIO`.
**Phase:** Renter calendar phase; owner rows 23/1, 23/2, 23/6 gate the wording, not the code.

### Pitfall 4: Timezone and re-import traps for timed viewings
**What goes wrong (the likeliest bugs):**
- Floating time (no `Z`, no `TZID`) shows at the same clock time in whatever zone the importer is in. That is correct for "10:00 at the property" only if the user's calendar zone equals the property zone, which is false for any renter looking at a property in another state.
- UTC (`...Z`) from `Date` ISO conversion silently shifts a viewing recorded as "Saturday 10:00" in the property's zone. The app has no stored property timezone: RentCast gives state/ZIP, not an IANA zone, and `Intl` only knows the browser's zone.
- `TZID=America/New_York` without a `VTIMEZONE` block is read inconsistently: Outlook needs the VTIMEZONE definition, Google and Apple map known IANA names. A hand-written VTIMEZONE needs correct DST rules; getting them wrong shifts events by an hour for part of the year.
- DST edge: a viewing at a nonexistent (spring-forward) or ambiguous (fall-back) local time.
- Reusing the all-day `SEQUENCE = minutes since epoch` scheme for viewings is fine for update ordering but a user who edits the viewing and re-imports must get an UPDATE, not a duplicate: that needs a stable UID per viewing (not per export) and a higher SEQUENCE. Google and Apple apply that; Outlook and some others duplicate when UID is missing or `METHOD` differs, and a file import never deletes: a cancelled viewing leaves the old event in the calendar. There is no way to cancel through a plain file import in all clients (METHOD:CANCEL is a scheduling/iTIP path, inconsistent for plain files). Say so in the UI.
- Double alarms on re-import: if the user had added their own reminder or the calendar has a default, re-import can leave two.
- Existing risk: the follow-up UID format `${id}@tran-real-estate` is shared; viewing UIDs need their own namespace or a viewing id equal to a task id would overwrite the follow-up.
**Prevention:**
- Prefer the simplest honest model: let the user choose the property's timezone from a short list (default: the browser's zone, labelled), emit UTC computed from that, and show the resolved local time in the preview ("10:00 Eastern, 7:00 Pacific on your calendar"). Avoid hand-written VTIMEZONE unless required.
- Preview dialog must already work at 375 and 320 px (fixed in v1.3 `6ef19fbd`); re-run that layout check for the longer timed preview.
- Tests with an injected zone and a fixed instant (the writer already takes `exportedAt` injected; keep "no clock"). Test a spring-forward date and a fall-back date.
- Add a unit test pinning that all-day follow-up output is byte-identical after the change (existing events must not change, or users who imported v1.3 files get silent duplicates).
**Detection:** snapshot diffs on existing all-day output; a unit test with `TZ` set to two different zones producing identical bytes.
**Phase:** Renter calendar phase; real behaviour is owner-row territory.

### Pitfall 5: SAFMR matched to the wrong geography (ZIP vs ZCTA, spanning ZIPs, missing ZIPs)
**What goes wrong:** The shipped file maps ZIP to one metro/county FMR area using Census relationship files and drops any ZIP that touches more than one area (8,796 spanning, 32 unresolved, 73.9 percent coverage). Small Area FMR is a different, ZIP-level product and the temptation is to bolt SAFMR onto the same mapping.
**Facts and quirks (MEDIUM; HUD methodology doc and data.gov SAFMR tables):**
- HUD's SAFMR calculation uses Census ZCTAs and supplements them with USPS ZIP data for non-ZCTA addresses; HUD says a PHA may use the SAFMR for either the ZCTA or the ZIP. A ZIP is not a ZCTA: PO-box-only and single-organisation ZIPs have no ZCTA, and some ZCTAs span ZIPs. A user typing a ZIP can hit "no SAFMR" for a valid mailing ZIP.
- A ZCTA can overlap several FMR areas (the data.gov example, 94558, overlaps three MSAs). HUD's SAFMR table is a relationship table, not a boundary file. SAFMR itself is published per ZIP/ZCTA and per metro; the same ZIP can appear under more than one metro in HUD's table. Do not collapse to one row by taking the first; key by (metro area code, ZIP) and decide the display rule on purpose.
- SAFMR applies only in HUD-designated metros (and PHAs that opt in or use exception payment standards up to 110 percent). In a non-designated area the correct benchmark is the metro FMR, not "no data". The UI must say which one applies, or the page misleads where SAFMR is mandatory.
- Not every metro has a SAFMR for all five bedroom sizes with the same rounding; rents are whole dollars; some ZIPs are blank for a bedroom count.
- HUD revises. FMRs get revised after reevaluation requests (the repo notes an FY2026 revision in April), the designated-metro list changes by year, and SAFMR files are published with a separate release cadence and separate methodology doc (FY26 doc dated July 2025). Do not hard-code an assumption that SAFMR and county FMR share the same effective date.
- "Missing ZIP" is a fourth state, distinct from "spans" and "unknown": ZIP valid, SAFMR designated area, ZIP not in table.
**Prevention:**
- Keep the pure-core pattern: a mutation-proven lookup in `packages/core/src/markets` returning a discriminated result (`safmr`, `metro-fmr-only`, `spans`, `not-on-file`) and nothing but copy decides wording. Add the "SAFMR missing" and "ZIP in two metros" cases to the generator's refusal rules and to `hud-fmr-rules` tests.
- Never use a majority or largest-overlap rule to pick one metro (the existing rule says so; keep it for SAFMR). Where SAFMR is published per (metro, ZIP), the ZIP row is authoritative and does not need the county crosswalk at all; use the HUD table directly and keep the Census crosswalk only for the metro fallback.
- Generator refusal rules: header mismatch, coverage floor, per-state zero checks (as today). Add: reject non-whole-dollar rents; reject a ZIP present under two metros unless the format stores both.
- Source file is a browser download (huduser blocks scripts); document the manual step in `docs/HUD-FMR-REFRESH.md` and record sha256 and byte counts as the FY2027 refresh did.
**Detection:** coverage percentage dropping below the floor; a test fixture ZIP known to span metros (use a synthetic one in sample-prefix ZIPs 742/702/858, per the real-data guard, never a real row copied from a HUD file into fixtures beyond what the guard allows).
**Phase:** FMR depth data phase (generator and core first, UI second). Needs a research spike on the current SAFMR file layout (the HUD page only listed FY2024 and earlier in the searched index); flag for phase research.

### Pitfall 6: Payload and budget regression from FMR depth
**What goes wrong:** `fmr.json` is already 804 KB raw / 154 KB gzipped and missed its own 600 KB plan bound. SAFMR (about 25-30k ZIP rows times five bedroom values, plus the metro it belongs to), plus history (several fiscal years), could multiply that by three to ten. Meanwhile gated routes sit at 57.3-58 KB of a 60 KB JS limit with about 2 KB headroom; the budget oracle (WR-01..WR-05) is known to fail open on a Kit boot-script change and does not count lazy chunks or static JSON.
**Why it happens:** The JSON is a static file, so it is not in the JS budget oracle. A growing static file does not fail any current gate, while mobile users pay in transfer and parse time, and the service worker precache must not pick it up (today it does not; keep that).
**Prevention:**
- Measure first, design second (the v1.3 working pattern). Report raw, gzip and brotli size for: current file, SAFMR, 3-5 years of history. GitHub Pages serves gzip, not brotli, so gzip is the number that matters.
- Reduce `fmr.json` by changing the shape, not by trimming data: ZIP keys as sorted arrays or 3-digit-prefix shards (fetch only the prefix needed: one file per ZIP3 or per state), rents as integer arrays with area dictionary, no repeated area names per ZIP (already indexed), history stored as deltas against the latest year. A per-state shard cuts transfer to a few KB per lookup and does not touch the service worker or CSP (same origin).
- Add a size gate for static data: a file-size cap per shard and a total cap in `fixtures:check` or the budget script, with a planted-failure test (a 10 KB padded shard must fail). Name the lazy-island cap the way the Fair Housing checker got 12 KB.
- Lazy-load the FMR view and the SAFMR code; do not import FMR modules from any gated route's initial closure. Re-run `pnpm budget:assert` and the browser cross-check after each phase, on all three builds (root, sub, configured); the v1.2 retro found a defect only a sub leg showed.
- Harden the oracle early (WR-01, WR-03, WR-04, WR-05) before adding features, so new code is measured by an oracle that fails closed. Doing it last means the feature phases ship against the weak oracle.
- Do not raise the 60 KB limit to make room.
**Detection:** `budget:assert` margin shrinking; a browser-transfer cross-check difference above the tolerance; the repo's real-data guard (reads a ten-digit run as a phone number): shard keys and area codes must never carry 10 digits (the generator already strips HUD fips codes; keep that).
**Phase:** Oracle hardening goes first (debt phase); file reshape belongs with the FMR data phase; every UI phase re-measures.

### Pitfall 7: HUD terms, attribution and implied endorsement for SAFMR, history and the report benchmark
**What goes wrong:** FMR and SAFMR are voucher-program payment benchmarks (40th percentile for FMR; SAFMR is a ZIP-level equivalent). Showing a SAFMR line or a history chart in a Market Snapshot that agents hand to clients can read as "market rent", "fair rent" or "what you should charge", and can read as HUD-endorsed. The v1.3 rule is already recorded: never label HUD figures "fair rent" or "market rent", never score them against the RentCast estimate (steering and misleading-comparison risk).
**Specific traps:**
- A history chart makes an annual benchmark look like a market trend. A year-over-year line invites "rents are rising x percent" statements; FMR changes also reflect HUD methodology, area redefinitions and revisions.
- In the printed Market Snapshot, a benchmark line sits on a document that already says "not a CMA or appraisal". It must repeat the caveat and attribution inside the print layout, not only in the web view (the notice text lives in the file header and the data-coverage page).
- HUD area names and figures must be copied unchanged; the ZIP-to-area matching is this site's work. Keep the non-endorsement sentence in the block, the file header and the data-coverage page. Add the same statement to any new data file header.
- Agents may present the report to clients: wording must avoid fair-housing-sensitive framing (neighbourhood quality, "voucher-friendly", "affordable area"). The existing lexicon and banned-terms gate must scope over the new FMR copy; the v1.3 pattern extended banned-terms over new folders: do it again for any new folder.
- UAT row 26/7 (read HUD's data page terms in a browser) is still deferred. Do not describe the HUD terms as reviewed in copy or docs until the owner has done it.
**Prevention:** put the benchmark line behind one shared copy module (as `features/shared/fmr/copy.ts` does), forbid raw strings in print templates, test that every print variant includes attribution and caveat, and keep "Not a CMA or appraisal" adjacent.
**Phase:** FMR depth UI and the Market Snapshot phase; row 26/7 stays open.

---

## Moderate Pitfalls

### Pitfall 8: Sensitivity grid is a dense `<table>`, and tables fail in small ways
**What goes wrong:**
- Rate-by-rent grid is rows of interest rates by columns of rent (or the reverse), 5x5 to 9x9 cells. Common failures: no `<caption>`, missing `scope` on both header axes, cells that convey good/bad by colour alone (existing deal compare marks use colour plus icon; keep it), an unmarked baseline cell, and 375 px layout that forces horizontal page scroll (a gate: "no horizontal scroll").
- Axe passes a table with real headers and still be unusable: a screen reader reads a 9x9 grid cell by cell with no row/column context if headers are `<td>` not `<th scope>`.
- Making the grid keyboard "interactive" (`role="grid"`) without implementing arrow-key navigation is worse than a static table. Use a plain table; make no cell focusable unless it does something.
- Colour ramps fail contrast on the lowest-contrast cells (the repo gates 37 token pairs both modes; a new ramp needs its pairs added).
- Re-render churn: recomputing a full grid on every slider tick; the v1.3 sliders load lazily. Keep the grid in the same lazy island, compute on demand.
- Number formatting: integer-cents math is a project rule; a grid that mixes float interest math at the edge produces cells that disagree by a cent with the analyzer's own result at the same inputs. The baseline cell must equal the analyzer result exactly; add that as a test.
**Prevention:**
- `<table>` with caption, `<th scope="col">`/`<th scope="row">`, visually-hidden units, baseline cell marked with text ("current inputs") as well as styling, no colour-only meaning, wrapped in a region with `tabindex="0"`, `role="region"` and `aria-label` so a scrolling wrapper is keyboard reachable.
- At 375 px prefer a stacked "by rate" list (a `<dl>` or per-row cards) over a scrolled 9-column table, or restrict phone width to 5 columns; test both.
- Provide a plain-text alternative: "At 6.5 percent and 2,100 rent, cash flow is X." for the selected cell, announced politely in a live region once, not on each keystroke (v1.3 row 24/9 about the Apply announcement is still open).
- E2E axe at 1280 and 375 plus keyboard test; real screen-reader row stays an owner row, do not mark it passed.
**Phase:** Investor depth phase.

### Pitfall 9: Printable portfolio summary breaks in print and leaks data
**What goes wrong:**
- Existing print uses a chrome-free `(print)` layout and `window.print()`, with a known cap of 6 US Letter pages for the Snapshot. A portfolio of N properties is unbounded: no row-level `break-inside: avoid`, a table header not repeated across pages (`thead { display: table-header-group }`), a total row split from its body, A4 vs Letter differences, and browsers that drop background colours unless `print-color-adjust: exact`.
- Dark-mode or warm-palette tokens printing as pale text on white; the print layer must force a print palette that still meets AA.
- Print preview differences: Safari and Firefox honour `@page` size/margin differently from Chromium; do not depend on `@page` margin boxes or running headers.
- Privacy: a portfolio printout contains addresses, mortgage balances, equity, lease end dates. It is a deliberate user action, but the page must not be cached by the service worker, indexed (the `(print)` layout emits `noindex`; keep), or populated from URL query data (never put property values in the URL; records travel as `?id=` only).
- Stale data: a summary printed from the last saved rows must show the "as of" date and the data source (manual entry vs RentCast estimate) like every other provenance chip.
- Advice wording (Pitfall 10): totals plus "your equity is" is fact; "you should refinance" is not.
**Prevention:** reuse the memo print route pattern (disclaimer top and bottom, chrome-free, `noindex`), add a print-specific unit/E2E that emulates `print` media and paginates a 25-property sample (synthetic fixtures only, never real data), checks table header repetition via computed style, and asserts a hard page cap or an explicit "continued" note. Choose rows-per-page behaviour deliberately; do not scale content to fit.
**Detection:** Playwright `emulateMedia({media:'print'})` + `page.pdf()` page count; the existing `snapshot-print.spec.ts` as the template.
**Phase:** Investor depth phase (second plan, after the grid).

### Pitfall 10: Wording that reads as investment advice
**What goes wrong:** A rate-by-rent grid answers "what if rates drop", which invites highlighting the "best" cell, labelling cells "good deal", colouring red/green by an implied threshold, or a break-even sentence phrased as a recommendation ("rent at least X to be safe"). A portfolio summary invites "your best performing property" and "consider selling". Existing guards: banned-terms gate, the memo's advice-language check, Terms say "not investment, legal or tax advice", the Fair Housing lexicon for AI text.
**Prevention:**
- State outcomes as arithmetic of the user's own inputs, in the conditional ("At these inputs, monthly cash flow is $-120"). Never rank, never use "safe", "strong", "weak", "good", "bad", "opportunity", "should", "recommend", "undervalued", "buy/sell/hold". Highlight the baseline, not an optimum. Mark the cash-flow-positive boundary as a neutral line labelled "cash flow = 0", which is the break-even already shipped.
- No projections without an explicit label: a grid is "what if", not "what will". Do not extrapolate rent growth or rate forecasts; do not source future rates.
- Extend the banned-terms scope over every new folder (done in v1.3 per phase; repeat) and add the new strings to the copy test with a non-vacuity case.
- The print summary repeats the not-advice disclaimer top and bottom as the memo does.
- Do not feed the grid or portfolio to the AI memo path without the existing numeric post-check; any number not in the analysis stays flagged.
**Detection:** `pnpm banned`; review of new copy modules; no raw strings in Svelte templates (shared copy module).
**Phase:** Investor depth phase; wording decided in the requirements, as v1.3 did with "No longer listed".

### Pitfall 11: Debt closure done in the wrong order, or "fixed" by loosening gates
**What goes wrong:** Budget oracle hardening, Dependabot PRs, extension tag proof and the README table are all tempting to batch last. Specific traps:
- Hardening the oracle after the feature phases means features ship against an oracle that fails open (WR-01). Tightening the 1,024 B cross-check tolerance (WR-02) may immediately fail routes that were quietly inside the slack; plan for a measured re-baseline, not a loosened limit.
- Dependabot: Svelte is held at 5.58.0 or lower by an explicit decision (BUDGET-03); PRs #23, #21, #13 and #11 may include a Svelte bump or a major that changes bundle size, `@types/node` majors were ignored until toolchain, and a merge can turn `pnpm audit:deps` red or green. Decide each PR on a fresh budget and audit run; merging a green PR without running the full gate on three builds repeats the v1.1 near-zero-headroom episode. Never close a PR by editing the ignore list without a recorded exception with a revisit date.
- EXT-10 proof: the gate accepts only a push-triggered green `ci` run on `main` for the exact tagged SHA, and has never run on a real `ext-v*` tag. A test tag is public, creates a release page, and cannot be silently undone; a failed first run can leave a draft release and a tag that must be deleted. Use the dispatch dry-run, a draft release, and a throwaway tag format only if the workflow's tag filter allows it, and record the run URL. Every tag push needs owner approval (standing rule). A tag on a non-tip commit must fail: prove that case too, otherwise the "real tag" proof covers only the happy path.
- Mutation-proof the affordability slider once-only guard: prove it fails when the guard is removed, not that it passes now.
- Docs: the README Routes table is pinned by `scripts/readme.test.ts`; completing 13 missing routes must update the pin in the same commit.
- `docs/LAUNCH-AUDIT.md` is still the November version and is generated; never hand-edit it, regenerate after a deploy.
- Pre-push list: `pnpm audit:deps` before every push; advisories land between pushes (v1.2 lesson, hit twice). Push in smaller batches per phase (v1.3 piled up about 260 local commits).
**Prevention:** order phases oracle-first; every gate change carries a planted failure seen red then green; rebuild all three builds before a gate run if any build directory was touched by a mutation check (v1.3 leftover-build failure); one command at a time at two Playwright workers (project rule); each push, tag, and publish needs owner approval and is recorded with run links.
**Phase:** Debt phase first (oracle, Dependabot), release proof last because it needs owner approval and a pushed commit.

### Pitfall 12: New Dexie data and backups
**What goes wrong:** Usage counters, viewing records with reminder fields, or portfolio print settings are new persisted data. The backup registry exports registered tables only, scans for key material, and migrates older schema versions (Dexie is at version 8). A new table that is not registered is silently left out of backups; a table registered without a migration breaks import of v1.3 backups; a counter table accidentally included in exports leaks usage to whoever receives the file.
**Prevention:** one Dexie version bump per milestone if possible; register the table and extend `backup-roundtrip.spec.ts` (currently seeds 18 tables) in the same commit; keep a test importing a v1.3 backup into v1.4 code. Decide explicitly whether usage counters are excluded from export (recommend: excluded, or opt-in).
**Phase:** whichever phase adds persisted data; check at plan review.

### Pitfall 13: Usage counting privacy, consent and public-claim traps
**What goes wrong (beyond Pitfall 1):**
- The site claims no tracking on the trust page ("What Tran never does", every statement bound to a test). A counter, even device-local, changes the privacy page and the trust claims.
- Shared storage origin: the site shares `wolfwdavid.github.io` storage with about 250 sibling project sites. A localStorage or cookie counter key, or a visitor id, is visible to sibling pages; namespace keys, avoid ids entirely, and never use cookies.
- GPC and DNT: both are honoured today in `consent.ts`; a new counter that ignores them while the existing path respects them is a regression. GPC is legally meaningful in several US states; treat it as an opt-out for any network-sent count.
- "No consent banner" is only defensible if nothing identifying leaves the browser and no storage is used for tracking. A device-local counter shown only to the user is not tracking; a sent beacon with a persistent id is.
- Do not log which portal a user picked together with a coarse region or timestamp precision finer than a day on a tiny audience.
- Service worker: never cache or replay beacons offline (a queue that sends later is re-identification risk and violates the "no background sync" posture).
- Fair-housing optics: no counting by ZIP, city, listing or search terms.
- Smoke tests are read-only and fail closed against the live site (`scripts/smoke.mjs`; a "static read-only guard"). A beacon fired by the live smoke or by CI pollutes counts and may violate the read-only guard; gate on the same "no-op build" convention (`host` empty) and exclude smoke and E2E from counts.
**Prevention:** decide the model in Pitfall 1; add a test that with GPC on, zero requests go out; update the privacy page, trust claims and README in the same plan (v1.3 W1/W3/W4 lesson); keep the beacon module the only fetch in its folder, as today.
**Phase:** Usage-counts phase; privacy/trust text is part of the phase, not a follow-up.

---

## Minor Pitfalls

### Pitfall 14: Re-importing previous `.ics` files and UID collisions across features
Follow-up and viewing events share one calendar; reminder additions to existing follow-up output change bytes for people who already imported. Keep follow-up output unchanged unless alarms are an explicit option, and put a feature tag in the UID or PRODID so a viewing never overwrites a task.

### Pitfall 15: Download behaviour on iOS Safari and Android
Blob downloads of `text/calendar` open the Apple Calendar "Add all" sheet on iOS but some Android browsers download without offering open. This is open row 23/2. Provide a visible filename and a plain "copy the text" fallback; do not claim a one-tap add.

### Pitfall 16: Fixtures and the real-data guard
HUD ZIPs in tests and fixtures must use the sample prefixes (742, 702, 858); a new SAFMR fixture with real ZIP rows trips the guard or, worse, passes and commits real-looking data. Fixture drift check and PII scans cover fixtures but not static data under `static/data`.

### Pitfall 17: Stale fiscal-year gates
The FMR staleness gate fails the build from 2027-11-30 for FY2027. SAFMR and history files need their own staleness check with the same warn-then-fail window, or the new files will rot silently while the old one is kept green. History must carry an explicit "years available" list; an off-by-one in the year range is the most likely bug.

### Pitfall 18: Gate run hygiene
Rebuild before any gate run after a mutation check; run Playwright one project at a time with two workers; check free memory first on this machine; never raise a timeout without a measured annotation (lane guard). Retry that passes fails CI by design.

---

## Phase-Specific Warnings

| Phase topic | Likely pitfall | Mitigation |
|-------------|---------------|------------|
| Budget oracle hardening (WR-01..05) | Tolerance tightening fails routes that were riding slack; a loosened limit to "fix" it | Measure, re-baseline, never raise 60 KB; planted-failure tests; do first |
| Dependabot PRs (#23 #21 #13 #11) | Svelte or toolchain bump eats the 2 KB headroom; audit exception without revisit date | Per-PR fresh three-build gate and budget run; one at a time; `pnpm audit:deps` |
| FMR data (SAFMR, history, size) | ZIP vs ZCTA, ZIP in several metros, designated vs non-designated areas, unmatched ZIPs; payload growth | Direct (metro, ZIP) table; discriminated lookup; shard by ZIP3 or state; static-file size gate; research spike on current SAFMR layout |
| FMR UI and Market Snapshot benchmark | "Market rent" implication, history read as a trend, missing attribution in print | One copy module; attribution and caveat in every print variant; banned-terms scope |
| Investor grid | Table semantics, colour-only meaning, 375 px scroll, advice wording | Caption + scoped headers, baseline text label, stacked mobile layout, conditional neutral copy |
| Portfolio print summary | Unbounded pages, header repetition, palette, privacy | Print-media E2E with page count; noindex; no data in URL |
| Renter calendar reminders | Alarm differences, floating vs UTC time, no cancel on re-import, UID collisions | One DISPLAY alarm, property-timezone choice with preview, separate UID namespace, honest wording |
| Usage counts | Contradictory "first-party, no backend"; CSP and trust page change; GPC ignored; smoke pollution | Decide model first; if sent, treat as new fetch site; update trust/privacy in the same commit |
| Extension release proof | Test tag is public and not undoable; non-tip case unproven | Dry-run first, owner approves tag push, prove the failing case too |
| Owner UAT rows | Marking passed without evidence | Prepare packs only; evidence-required oracle; `human_needed` stays |

## Phases that likely need deeper research
- FMR data: current SAFMR file layout, designated-metro list for FY2027, whether SAFMR rows are keyed by ZIP or ZCTA, FMR history file availability (HUD publishes prior-year FMR tables; confirm format and whether revised values are kept). HUD's pages were not fetchable by script in earlier phases; plan a manual owner download step.
- Calendar reminders: real-client behaviour needs the owner rows (23/1, 23/2, 23/6); code can only pin the format.
- Usage counts: owner decision on the model (local, third-party, or GitHub-side numbers).

## Sources
- Repo: `.planning/PROJECT.md`, `.planning/RETROSPECTIVE.md`, `.planning/milestones/v1.3-MILESTONE-AUDIT.md`, `packages/core/src/agent/ics.ts`, `apps/web/src/lib/analytics/beacon.ts` and `consent.ts`, `docs/HUD-FMR-REFRESH.md`, `apps/web/static/data/hud-fmr/fmr.json` header (HIGH for what exists).
- HUD SAFMR methodology (FY26) https://www.huduser.gov/portal/datasets/fmr/FY26-Public-SAFMR-Methodology.docx (ZCTA basis with USPS ZIP supplement; PHA may use either) (MEDIUM; surfaced by search, not read in full).
- HUD SAFMR table and ZCTA datasets https://catalog.data.gov/dataset/safmr-table and https://catalog.data.gov/dataset/safmr-zip-code-tab-areas (ZCTA to overlapping FMR areas, relationship table; example 94558 overlaps three MSAs) (MEDIUM).
- SAFMR distribution guidance https://www.huduser.gov/portal/datasets/fmr/fmr2022/distribution_guidance_FY2022.pdf (MEDIUM; not read).
- Microsoft MS-STANOICAL, RFC 5545 section 3.6.6 alarms https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/908dc008-2a3a-48c1-88d0-633cdc0aaeee (Outlook ignores ACTION, uses first valid VALARM, needs duration TRIGGER) (MEDIUM).
- Google Calendar community thread on dropped imported VALARMs https://support.google.com/calendar/thread/9627602 (LOW: single user report).
- Apple Calendar import behaviour: no source found (LOW; assumption flagged, owner row 23/1 decides).
- Timezone, VTIMEZONE and cancel-by-file-import statements are from RFC 5545 and general client knowledge, not freshly verified (LOW to MEDIUM).
- Umami/GoatCounter/GPC specifics were not re-verified this round; Pitfall 1 rests on the repo's own CSP and trust-page rules (HIGH for the repo constraint, LOW for third-party product details).
