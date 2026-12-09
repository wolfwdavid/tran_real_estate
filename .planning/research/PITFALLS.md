# Domain Pitfalls: v1.3 Portal Features

**Domain:** Adding eight features to a live, $0, browser-only real-estate tools site (SvelteKit 3 static on GitHub Pages, BYOK RentCast and LLM, Dexie, strict CSP, hard JS budget, read-only live smoke)
**Researched:** 2026-12-09
**Overall confidence:** MEDIUM. Repo-specific findings are HIGH (read from the code and planning files). The HUD CORS finding is HIGH (probed live 2026-12-09). iCalendar rules are from RFC 5545 as known (HIGH for the standard, MEDIUM/LOW for per-client behaviour, flagged inline). HUD publication timing and Small Area FMR specifics were not re-verified against the live HUD pages (the fetch returned empty); flagged LOW.

Phase labels used below (suggested, numbering continues at Phase 22):
- **DATA** = a data/derivation phase (badges, HUD dataset)
- **MATH** = investor math and UI phase (sliders, portfolio)
- **STORE** = schema, backup and migration work (part of the portfolio phase)
- **EXPORT** = file-export phase (.ics)
- **COPY** = public-copy phase (checker page, trust page, install page)
- **GATE** = cross-cutting gates and records (CSP, budget, sitemap, banned-terms, smoke, README), run in every phase and closed in a final integration phase

Key repo facts the pitfalls rest on (verified by reading code/docs):
- Listing history is RentCast history events (`listed`, `rent-changed`, `delisted`, `relisted`) rendered by `PriceHistory.svelte` via `@tran/core/renter/history`; saved-search snapshots are `SearchSnapshotRow { searchId, takenAt, truncated, items }` in `apps/web/src/lib/data/tables.ts`.
- Dexie schema is append-only (`db.ts` versions 1 to 7); `backup-registry.ts` registers tables; DEBT-05 `backup-roundtrip.spec.ts` seeds "all 18 registered tables".
- The `(public)` layout emits `noindex`; CSP `connect-src` is an exact 7-host list guarded by an independent oracle; `tools/affordability/` is the tightest route at 57.3 KB of 60 KB; the nine-route gated list is still hard-coded (carried WR-04).

---

## Critical Pitfalls

Mistakes that cause a rewrite, a legal or reputational problem, or a user-visible falsehood.

### Pitfall 1: "Likely rented" inferred from absence presented as fact
**What goes wrong:** A listing missing from the latest saved-search snapshot gets a "Rented" or "Likely rented" badge. Absence has many other causes: the search was truncated at 500 rows (`truncated: true`), the filters or location changed, the cache is up to 24 h stale, RentCast simply dropped or re-keyed the listing, or the agent delisted and relisted. A renter then skips a unit that is still available, or never contacts it.
**Why it happens:** The data is already stored, so the diff is a few lines; the inference gap is invisible in code review.
**Consequences:** Misleading claim about a third party's listing; renter harm; reputational damage for a tool whose pitch is "legitimate data". Also a quiet conflict with the not-advice posture.
**Prevention:**
- Derive the badge only from positive evidence in RentCast history: a `delisted` event (or Inactive status) with no later `relisted`. Treat snapshot absence as a weak signal that can at most say "Not in your latest search results (checked <date>)", never "rented".
- If absence is used at all: require a non-truncated snapshot, identical search id and filters, a fresh `takenAt`, and absence in at least two consecutive snapshots at least 24 h apart.
- Wording: "No longer listed on RentCast as of <date>", with a visible "as of" stamp and a "we cannot see whether it was rented" line. Avoid "Rented" as a badge label. If the owner insists on "Likely rented", pair it with the evidence ("Delisted <date>") in the same chip and use a neutral colour, not a success colour.
- Never show the badge on cached data without the existing provenance chip's age.
**Warning signs:** The derivation function takes only `items` and no `truncated`/`takenAt`/filter-equality inputs; the badge copy contains "rented" without "likely" or an evidence date; no test where a listing is absent because of truncation.
**Phase:** DATA. Needs a unit table of cases: truncated, filter changed, stale snapshot, delisted then relisted, first-ever snapshot, sample mode.

### Pitfall 2: "Price dropped" computed on noisy or incomparable history
**What goes wrong:** A drop is flagged from a `rent-changed` event that is old (months ago), tiny (a $5 rounding), part of a delist/relist reset, or comparing different units under one listing id; or it fires on a listing with a single history point.
**Why it happens:** History is sparse (RentCast rows may omit rent on some events; the existing `PriceHistory` already renders "not recorded" dashes) and agents relist to reset days-on-market.
**Consequences:** False urgency, or "dropped" on a listing that is higher than a prior relist.
**Prevention:** Define the rule once in `@tran/core/renter/history` as a pure function: the latest consecutive pair of non-null rents with the later one lower, inside a stated window (for example 30 days, documented), above a minimum delta, with no intervening `delisted` without a `relisted`. Show "from $X to $Y on <date>", not just "Price dropped". Null rents produce no badge. Pin with property-style tests and a mutation proof (the repo's own standard: a weak pin looks identical to a strong one).
**Warning signs:** Badge appears with no amounts; no window constant; null-rent rows treated as 0.
**Phase:** DATA.

### Pitfall 3: Badges multiply cost or leak into the RentCast budget
**What goes wrong:** To get fresher history, the badge code triggers detail fetches for every listing in a result page (24 per page) or on every render.
**Why it happens:** The history data lives on the detail path; list rows only have the snapshot.
**Consequences:** Blows the 40 of 50 call cap; breaks the "10 re-renders spend 0" guarantee.
**Prevention:** Badges read only stored data at 0 calls (already the milestone wording); the list shows a badge only where history is already cached or in the snapshot diff; no new gateway call sites. Add a call-count test (keyed demo journey) that proves badge rendering spends 0 calls, and an E2E with a real-format key per the Phase 8 lesson ("every no-RentCast test ran keyless").
**Phase:** DATA.

### Pitfall 4: Sensitivity sliders drift from the analyzer's integer-cents math
**What goes wrong:** Slider values are floats (rent 1,850.5, rate 6.25, vacancy 0.075) fed into the pure analyzer through a second code path, or the display recomputes results with floating arithmetic. Sensitivity results then disagree by a cent or more with the saved-deal result at the "centre" (zero offset) position, and the nine hand-checked reference deals no longer hold.
**Why it happens:** Sliders are naturally float; the analyzer takes integer cents, basis points and integer months.
**Consequences:** Two answers for the same deal; loss of the "exact to the cent" claim that the project validated in Phase 7.
**Prevention:**
- Sliders operate on integers only: rent in cents (step 5,000 cents = $50, or a percent step applied with integer rounding rule used by the analyzer), rate and vacancy in basis points.
- Call the existing analyzer function with a modified input object; never fork formulas. Add a test: the slider at its centre position equals the saved result for all nine reference deals.
- Sensitivity output is a derived view, never written back to the deal, the draft autosave, memo input, comparison, or backup unless the user presses an explicit "Apply these values".
- Keep the amortization rounding rule identical (same rounding mode as the analyzer).
**Warning signs:** `parseFloat` or `* 0.01` in slider code; a second `monthlyPayment` implementation; the draft autosave fires while dragging; the investor memo's numeric post-check flags numbers that came from a slider.
**Phase:** MATH.

### Pitfall 5: Slider re-render storms and a recurrence of the once-only guard bug
**What goes wrong:** Each `input` event recomputes the full analyzer plus amortization schedule and re-renders charts and tables (60 months to 30 years of rows), janking on phones; or the slider writes to autosave on every tick (IndexedDB write storm); or a once-only guard is wrong (v1.2 shipped a slider bug fixed in `e88d511`, and "mutation-prove the affordability slider's once-only guard" is a carried item).
**Prevention:** Compute only the headline metrics (NOI, cap rate, cash flow, CoC, DSCR) in the live path and derive the amortization table lazily on demand; use `$derived` from integer state with `requestAnimationFrame` or `input` throttle, and commit on `change`; exclude sliders from draft autosave. Use native `<input type="range">` (a11y, keyboard, no new dependency, no budget cost) with `aria-valuetext` giving the formatted value, and a numeric fallback input. Add a bench-style unit test (for example 1,000 recomputes under a stated ms ceiling in a serial lane, per the Phase 15 lane rules) and an E2E that drags and asserts exactly zero Dexie writes. Mutation-prove the guard.
**Phase:** MATH.
**Budget note:** `/investor/analyze/` is a gated route; measure headroom with the oracle before adding anything. Slider logic should reuse shared code, not add a library.

### Pitfall 6: Portfolio tracker creeping into accounting, tax or advice
**What goes wrong:** Fields and copy accumulate: depreciation, equity "growth", IRR, "your portfolio is up 8%", tax columns, "you should sell", or an RentCast value estimate presented as the property's current value or an appraisal. The site then appears to give investment or tax advice and the Terms ("not investment, legal or tax advice") are contradicted by the UI.
**Why it happens:** Owned-property tracking invites "just one more column".
**Consequences:** Legal/reputational exposure; scope blow-up; the memo gate's advice-language check becomes inconsistent with a tracker page that is not gated.
**Prevention:**
- Write a field allowlist into the requirement: address, purchase date and price, loan balance and rate (user-entered), monthly rent, expenses lines (reuse the analyzer's editable expense lines), notes. Explicit non-goals: tax, depreciation, IRR/XIRR, appraisal, "sell/hold" signals.
- Every derived number is a restatement of user-entered values through the existing analyzer, labelled "from your entries", with the as-of date. No market-value figure unless the user pastes one; if RentCast value estimate is offered, it is a labelled optional autofill with cost label and "estimate, not an appraisal".
- Run the portfolio copy through the same advice-language check used by the investor memo (reuse, do not fork), and add the page to the banned-terms gate scope.
**Warning signs:** Fields named `taxBasis`, `depreciation`, `appreciation%`; green/red performance arrows; the word "return" without "from your entries".
**Phase:** MATH (requirements text) and COPY (disclaimer review).

### Pitfall 7: Portfolio refresh spends RentCast calls per property
**What goes wrong:** "Refresh my portfolio" or open-time auto-refresh fetches an estimate for each of N properties (N calls), or a scheduler is added that duplicates the saved-search scheduler (v1.0 rule: no second scheduler).
**Prevention:** No automatic refresh. Any refresh is an explicit per-property action through the gateway with a `CostLabel`; a batch action shows total cost via `estimateCost()` and obeys the cap and the typed-overage rule. Reuse caches (estimates 14 d). Test: a 10-property portfolio opened 10 times spends 0 calls.
**Phase:** MATH.

### Pitfall 8: New Dexie table without migration, backup, import and roundtrip coverage
**What goes wrong:** (a) Edit of an existing `version(n)` block instead of appending `version(8)` (rule at `db.ts` line 68); (b) table not added to `backup-registry.ts`, so a JSON export silently omits owned properties (data-loss the user only discovers after clearing the browser; Safari evicts after 7 days idle); (c) DEBT-05's "seeds all 18 registered tables" count and any pinned table list not updated, or updated by loosening; (d) import of a newer-schema backup into an older app, or an older backup lacking the table, mishandled; (e) tombstone (`deletedAt`) and `Syncable` fields omitted so merge-newest-wins breaks; (f) a second tab holding the old schema blocks the upgrade (`versionchange`), so the new table is "missing" until reload; (g) sensitive financial data now sits in the backup, and the export's key scan is the only guard.
**Prevention:**
- One new `this.version(8).stores({...})` block, additive only, no `.upgrade()` needed for a new table; extend `backup.test.ts`-style fixtures (they build historical schema versions: add the v8 case and an "old backup without the table imports cleanly" case).
- Register in `backup-registry.ts` with the registry test updated, update the roundtrip spec to seed the new table and pin the new count (do not delete the count assertion).
- Handle the `versionchange` event (close and prompt reload) if not already handled; test with two tabs, matching the repo's two-tab test habit.
- Same-origin sibling sites share `wolfwdavid.github.io` storage: use the existing `tran` database name and table-name prefix convention (for example `ownedProperties`) so nothing collides with sibling sites' IndexedDB.
- Add a privacy-page sentence if portfolio data is stored: it is local, exported in backups, and shared-origin caveat applies.
**Warning signs:** Registry test not in the diff; roundtrip spec still says 18; `db.ts` diff shows edits above the new block.
**Phase:** STORE (must land with the table, before any UI).

### Pitfall 9: Public Fair Housing checker read as legal clearance
**What goes wrong:** A standalone public page shows a green "No issues found" or "Compliant" result. Users take it as clearance. The lexicon (41 entries) is deterministic and finite; it cannot judge context, images, targeting, state/local classes beyond its entries, or intent. A false negative (a discriminatory phrase not in the lexicon) plus a green check is the worst case: a published ad with a "passed" screenshot.
**Consequences:** Legal and reputational risk; possible claim of reliance; the existing in-app gate was acceptable because it only blocks (it never certifies).
**Prevention:**
- Never render a "pass" state. Zero findings reads: "No phrases from our list were found. This does not mean your text is compliant." Use neutral styling (no green check icon).
- Show scope above the fold: "checks <N> listed phrases, sourced from FHA 3604(c) classes and listed state additions; not legal advice; does not review images, targeting or context", plus the lexicon version and date, and a link to HUD resources.
- Do not promise "all protected classes": the lexicon covers what it covers; state the gaps (for example local ordinances, familial-status phrasing nuances, "master" or "exclusive"-type context cases) honestly. The owner has an open counsel review on lexicon wording (05-HUMAN-UAT H10): keep that row visibly open and do not claim review.
- Do not market it as "AI" or "audit". Do not log or transmit input (zero network; no Umami beacon of the text); say so, and prove it in an E2E that monitors zero requests during a check.
- No "Use alternative" suggestion that itself implies a safe harbour; frame alternatives as "examples of neutral wording".
- Keep a live false-negative intake: link to GitHub issues for "phrase we missed".
**Warning signs:** Any success icon or the words "passed", "clean", "approved", "compliant", "safe to publish".
**Phase:** COPY, with a copy sign-off row in the owner ledger (the project already parks counsel checks as human UAT).

### Pitfall 10: The checker page's own content trips the site's Fair Housing and banned-terms gates, or gets indexed wrongly
**What goes wrong:** Example inputs ("no children", "families only" and similar) and the lexicon's explanatory text contain exactly the phrases the repo's banned-terms gate and the lexicon test suites flag; or the page ships example violations in static HTML that a crawler indexes as Tran's own copy. Also the `(public)` layout currently emits `noindex`, so an SEO-motivated public page would not be discoverable until the layout is split.
**Prevention:** Hold example phrases in test data, not page HTML; render examples client-side from the lexicon module only after user action (and keep them out of the sitemap-visible text); make the banned-terms gate allowlist explicit and narrow, with a non-vacuity test (the gate already has one) so the allowlist does not become a loophole. Decide indexing explicitly (a requirement: index or noindex) and set it by the layout, with `assert-seo` updated to match.
**Phase:** COPY + GATE.

### Pitfall 11: "What Tran never does" page makes absolute promises that code or roadmap later break
**What goes wrong:** Statements like "never sends your data anywhere", "never stores your keys", "never tracks you", "never auto-sends email", "no AI sees your data" drift: the Gemini free tier path sends redacted prompt text to a third party by user choice; the lexicon is not legal clearance; remembered keys are stored locally (opt-in); GTM-04 analytics (cut, but possible later) would break "never tracks"; the extension is hide-only today. An absolute claim that becomes false is a misrepresentation, and the page sits on a public repo where anyone can diff it.
**Prevention:**
- Write each claim as a checkable invariant with the exact scope and the proof: "Tran has no server and cannot see your keys (keys go from your browser directly to the provider you choose)". Avoid "never" for anything with a user-opt-in path; state the opt-in.
- Bind every claim to a test or gate that already exists, and cite it in a source-of-claims table inside the planning docs: CSP oracle (connect-src hosts), the exits-only ESLint boundary (no auto-send), the extension zero-network oracle, key scan on export, no-analytics (no Umami variable). Add a unit test that fails if a claim's referenced gate file disappears, in the style of `scripts/readme.test.ts`.
- Put a "last reviewed <date>" line and add a checklist item to the milestone close template so changes to CSP, analytics or AI providers force re-reading the page.
- Exclude promises Tran cannot keep because they depend on others (RentCast data accuracy, listing availability, provider retention, Zillow behaviour).
- Avoid superlatives ("only", "100%", "guarantee"); likely also hits the banned-terms gate (check its list first).
**Warning signs:** Page text and `connect-src` list are edited by different people with no linking test; copy says "never" next to Gemini.
**Phase:** COPY, with a claims-to-evidence table as a deliverable; GATE for the drift test.

### Pitfall 12: HUD FMR cannot be called from the browser (CORS and token exposure)
**What goes wrong:** Plan assumes a live fetch to `https://www.huduser.gov/hudapi/public/fmr/...` like RentCast. Probed 2026-12-09 with `Origin: https://wolfwdavid.github.io`: the unauthenticated GET returns `401 {"error":"Unauthenticated"}` with no `Access-Control-Allow-Origin`, and the preflight `OPTIONS` returns `200` with `Allow: GET,HEAD` and no `Access-Control-Allow-Origin` or `Allow-Headers`. A browser request carrying an `Authorization` bearer header will therefore be blocked. Even if CORS worked, HUD requires a registered token; a shared token in a public static bundle would be extracted within hours (same reasoning as the rejected shared RentCast key), and the API rate limit headers show 60 per window (`X-RateLimit-Limit: 60`). HUD's API terms (per an archived docs page; MEDIUM) ask apps to display a "not endorsed by HUD User" notice.
**Consequences:** A phase built on live calls fails at integration; adding `www.huduser.gov` to CSP `connect-src` would widen the strict key-protection list for nothing.
**Prevention:** Do not use the live API at runtime. Use HUD's published FMR data as a build-time/committed static dataset: a pinned script (`scripts/`) that the maintainer runs with their own token or from HUD's downloadable files, writes a compact JSON, and commits with the fiscal year and source URL in the file header (HUD data is a US government work, but verify the reuse terms and add the "not endorsed by HUD" line; LOW until read from the live terms page). No token in the repo, CI or bundle; the secret scanner already guards this. Do not add a host to `connect-src`; assert the 7-host oracle is unchanged. If a user-supplied-token (BYOK) HUD path is ever wanted, it is blocked by CORS today: do not plan it.
**Warning signs:** A requirement saying "fetch HUD FMR"; a new env var or token name; a CSP oracle diff.
**Phase:** DATA (research and dataset-pipeline decision comes first; this changes the feature from "integration" to "data asset").

### Pitfall 13: Comparing HUD FMR to a market asking rent as if they were the same thing
**What goes wrong:** The UI shows "RentCast estimate $1,950; HUD FMR $1,620; this rent is 20% above market" or ranks listings against it. FMR is a HUD-set benchmark, about the 40th percentile of gross rents (rent plus utilities) for standard-quality units, by bedroom count, for a metro or county (or ZIP for Small Area FMR areas), effective each fiscal year from October 1. It is a policy number for voucher payment standards, not a market price. The percentile claim and gross-rent definition are standard HUD descriptions (HIGH from background knowledge; not re-fetched this session), the exact current fiscal-year publication timing is LOW until read from HUD.
**Consequences:** Misleading "fair rent" verdicts, especially next to the existing fair-rent check (which already has its own caveats); possible Fair Housing adjacency if copy suggests who "should" live where or steers by income source (voucher holders are a protected class in some states: any copy about Section 8 must be neutral).
**Prevention:**
- Label: "HUD Fair Market Rent, FY<year>, <area name>, <N>-bedroom: about the 40th percentile of rents including utilities. A government benchmark, not a market price or an offer."
- Show side by side with no verdict, no percentage "above/below", no colouring; add a one-line "why these differ" note (utilities included, 40th percentile, area-wide vs one unit).
- Show area granularity honestly: metro/county vs Small Area (ZIP); never present a county figure as "your ZIP's".
- Bedrooms: FMR covers 0 to 4 bedrooms; show "not available" above 4, not an extrapolation.
- Keep it out of the investor deal math defaults (do not silently prefill rent with FMR).
**Phase:** DATA (data model: `{fy, areaKind, areaId, name, br0..br4, source}`) and COPY.

### Pitfall 14: Stale or mismatched HUD fiscal year and geography mapping
**What goes wrong:** A committed FY dataset ages silently (FY ends September 30; new FMRs take effect October 1; today's date 2026-12-09 means the current FY should be FY2027 if HUD has published; unverified, LOW). The ZIP-to-area crosswalk is the hard part: FMR is keyed by county, metro (CBSA) or town in New England, while the app's inputs are ZIP or city. A ZIP spanning several counties maps ambiguously; New England uses towns; some metros have Small Area FMR by ZIP and some do not. A wrong mapping shows another area's number confidently.
**Prevention:** Store the FY and "published" date in the dataset and surface it in the UI; add a unit test that fails when the dataset's FY is older than the current FY computed from the build date (a visible "FY too old" gate in `verify` or at least `audit:launch`, with the rollover documented in the RUNBOOK as an annual task for October). Use RentCast's own county/FIPS fields on stored listings or market stats where available instead of building a ZIP crosswalk; when the mapping is ambiguous show "multiple areas" or hide, never guess. Synthetic fixtures only for demo mode: sample metros are invented, so sample-mode HUD values must be invented and badged "Sample data", never real HUD values pretending to belong to fictional metros.
**Phase:** DATA (needs deeper research before requirements: dataset source, crosswalk, size).

### Pitfall 15: HUD dataset blows the 60 KB JS budget or the repo's size
**What goes wrong:** A nationwide table (about 3,000 counties plus about 500 metros, each five bedroom values, plus ZIP-level Small Area data of tens of thousands of rows) imported as a TypeScript module lands in a route chunk; the `/renter/fair-rent` or investor route that shows it is already near 57 to 58 KB.
**Prevention:** Ship data as a static JSON asset under `static/` (not imported JS), fetched same-origin lazily after the user needs it (same-origin fetch is covered by `connect-src 'self'`; no CSP change), sharded by state or by first ZIP digits, with the service worker's allowlist precache deliberately excluding it (the SW is allowlist-only, so check it does not silently include or exclude it). Check the budget oracle and the browser cross-check: it counts JS only, so a JSON asset costs 0 B there, but the small fetch+parse helper still costs real bytes on a tight route: measure before and after. Add the shard path to the smoke's read-only guard expectations and to `assert-seo` exclusions (no JSON in sitemap).
**Warning signs:** `import data from '...fmr.json'` in a `.ts` file; budget oracle jump of tens of KB.
**Phase:** DATA, verified in GATE.

---

## Moderate Pitfalls

### Pitfall 16: .ics file produced with RFC 5545 violations
**What goes wrong:** Invalid files that one client forgives and another rejects or silently misreads.
**Specifics and prevention (RFC 5545, HIGH for the standard):**
- Line endings must be CRLF (`\r\n`), including the final line. Build the string with an explicit `\r\n` join; a test asserts no bare `\n` outside folded/escaped text. Windows or editor normalisation of source files must not change it (generate in code, not from a template file).
- Fold lines longer than 75 octets (octets, not characters) with `CRLF` plus one space/tab; never split inside a UTF-8 multibyte sequence (names, emoji in task text break here). Use `TextEncoder` and fold on code-point boundaries.
- Escape TEXT values: backslash, semicolon, comma become `\\`, `\;`, `\,`; newline becomes the two characters `\n`. Strip or escape stray CR. Do not escape inside property names or parameters; quote parameter values containing `:`, `;` or `,`.
- Required components: `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, and each `VEVENT`/`VTODO` needs `UID` and `DTSTAMP`. Missing `DTSTAMP` makes some clients reject the item.
- Test with an independent parser (a devDependency used only in tests, such as `ical.js` or `node-ical`, if the supply-chain posture accepts it; otherwise a tiny strict hand-written validator in tests with planted-violation controls, matching the repo's oracle-plus-mutation pattern). Do not ship the parser.
**Warning signs:** Files that open in Apple Calendar but not Outlook; long notes fields truncated; contact names with commas or accented characters garbled.
**Phase:** EXPORT.

### Pitfall 17: .ics times: floating vs UTC vs TZID, all-day semantics, and the date model
**What goes wrong:** (a) Floating times (no `Z`, no `TZID`) are interpreted in the importing client's zone, so a 9:00 follow-up lands at 9:00 wherever the file is opened; acceptable for "my own reminder" but wrong if the agent travels or the zone differs. (b) UTC (`...Z`) is exact but shifts local wall-clock across DST if the intent was "9 am local". (c) `TZID=America/New_York` without a `VTIMEZONE` block is invalid or ignored by several clients (Outlook tends to need it; Google and Apple often tolerate the IANA name: MEDIUM/LOW, not verified this session). (d) All-day events must use `DTSTART;VALUE=DATE:20261215` with `DTEND` the next day (end is exclusive); an inclusive end gives two-day events.
**Why it matters here:** The existing `Task` due date type was not verified in this research; if tasks store a date-only string, the natural mapping is all-day; if they store epoch ms, mapping to a time invents precision the user never entered.
**Prevention:** Decide the mapping from the Task model: date-only due dates map to all-day events (`VALUE=DATE`, exclusive end); never invent a time of day. If a time is ever added, use UTC or floating deliberately and document it; avoid TZID unless `VTIMEZONE` is emitted. Test around DST boundaries and year ends, and date-only strings parsed with `new Date('2026-12-15')` (UTC midnight, shows as the previous day in the Americas): parse the components by hand, never through `Date` for date-only values (this is a classic off-by-one).
**Phase:** EXPORT. Clarify the Task due-date shape in requirements first.

### Pitfall 18: UID instability causes duplicate imports, or stability causes stale updates
**What goes wrong:** Random `UID` per export makes every re-export create duplicates in Google/Apple/Outlook. A stable UID without `SEQUENCE`/`LAST-MODIFIED` increments means an edited task does not update the calendar copy; a completed or deleted task cannot be cancelled by a plain re-import.
**Prevention:** `UID = <taskId>@<deployed host>` (derive from the task's stable id and a fixed namespace string, not from `PUBLIC_SITE_URL` alone since the origin may change at a custom-domain cutover; use a constant such as `tran-real-estate`). Include `DTSTAMP`, `LAST-MODIFIED` from the task's `updatedAt`, and a `SEQUENCE` derived from a stored revision or updatedAt monotonic integer. Do not mix `METHOD:PUBLISH` with attendee/organizer semantics: no `ORGANIZER`, no `ATTENDEE` (the user's contacts are PII and invitations would imply sending email). Client behaviour on re-import (Google dedupes by UID on import and updates; Outlook may create duplicates or prompt; Apple updates) is MEDIUM/LOW from background knowledge: put a "what to expect when importing twice" line in the UI and an owner UAT row per client rather than asserting behaviour. Export is a snapshot; state plainly that deleting a task in Tran does not remove the calendar copy.
**Phase:** EXPORT.

### Pitfall 19: .ics leaks contact PII and drafts into a calendar the agent may share
**What goes wrong:** `SUMMARY`/`DESCRIPTION` include the lead's name, phone, email, notes, or an AI-drafted message; calendars are often shared or synced to third-party clouds. The inquiry/CRM data otherwise never leaves the device by design.
**Prevention:** Default export contains the task title and due date only, plus a deep link back to the contact (`?id=` pattern) inside `URL`; the user opts in to include contact details with a visible preview of the file's content before download (parallel to the existing "What will be sent" preview). Run the output through the existing `redactPii` helper for default fields; add a test with a planted phone number and email. Never include Fair Housing-sensitive notes.
**Phase:** EXPORT.

### Pitfall 20: .ics download blocked or broken under strict CSP and on iOS
**What goes wrong:** A `data:` URL link or a navigation to a `blob:` URL is blocked or behaves differently from a download under the page CSP; a stray `connect-src` or `form-action` change is made to "make it work"; iOS Safari opens the blob in a viewer instead of downloading, or ignores the `download` attribute. Also `text/calendar` MIME type and `.ics` extension must both be set or some clients refuse.
**Prevention:** Use `new Blob([text], { type: 'text/calendar;charset=utf-8' })`, `URL.createObjectURL`, an `<a download="tran-followups.ics">` click, and revoke the URL afterwards. This needs no CSP change (downloads are not `connect-src`; confirm there is no `default-src`/`navigate-to`-style restriction in the actual meta CSP: the oracle file lists the full policy: read it, do not assume). Keep the code in a single module so the "exits only" ESLint boundary pattern can allowlist it (the repo restricts `mailto:` and `navigator.clipboard` to `exits.ts`; add `.ics` download to the same discipline or document why it is separate). Test in the real-Chromium component project and add owner UAT rows for iOS Safari and Android (the project's real-device rows are always owner-gated). Do not add a service worker route for it.
**Warning signs:** CSP oracle or `connect-src` diff in the .ics plan; a `window.open(dataUrl)`.
**Phase:** EXPORT.

### Pitfall 21: Alarm and per-client feature differences promised in the UI
**What goes wrong:** `VALARM` reminders are included and the UI says "you'll be reminded"; some clients ignore alarms on import (Google Calendar commonly does; MEDIUM, not verified this session) and apply their own default notifications.
**Prevention:** Make the UI promise only what the file contains ("adds events to your calendar"); skip `VALARM` in v1.3 (smallest complete change) unless owner asks; no recurrence (`RRULE`) for follow-ups.
**Phase:** EXPORT.

### Pitfall 22: Extension install page goes stale (version, URL, steps, browser UI)
**What goes wrong:** The page hard-codes "version 0.1.0", the zip file name, the checksum text or the Chrome "Load unpacked" menu labels, and drifts when `ext-v0.1.1` ships; the GitHub Releases link or asset name changes; Chrome's extensions-page wording changes. A stale step ("enable Developer mode" location) makes the install fail, and the extension has no store listing to fall back on.
**Prevention:**
- Link to the Releases page (`.../releases/latest` or the filtered tag page) instead of a pinned asset URL, and do not hard-code a version number in page copy; if a version is shown, derive it from `apps/extension/package.json` at build time, and a test pins page text against it (the repo has `origin-parity` and `readme` pin tests; add one).
- Document the checksum step (`sha256sum -c SHA256SUMS.txt`) as shown in the release; do not claim "safe" or "verified by Chrome/Google"; the zip is unpacked and unsigned.
- Describe steps generically (open the browser's extensions page, turn on Developer mode, choose Load unpacked, select the unzipped folder) and state the browser versions last checked; list Edge/Chrome/Brave only if tested. Do not instruct disabling security warnings.
- Warn that unpacked extensions show a "developer mode" banner at browser start and that Chrome can disable them (Windows policy); keep to what is verifiable and mark it as an owner UAT row.
- Smoke: the live smoke is read-only and 84 tests with a 1,600-request ceiling; a link to github.com must not be added to the smoke's third-party sample or to the same-origin request counts (map pages that link out and are not fetched).
**Phase:** COPY (+ GATE for the pin test and smoke).

### Pitfall 23: Non-affiliation and trademark wording for Zillow
**What goes wrong:** The install page implies endorsement or association ("Zillow filter", Zillow logo, screenshots of Zillow's UI), or states what Zillow does as fact ("Zillow hides listings", "Zillow sells placements") without a source; or implies the extension reads or exports Zillow data (it must not: hide-only, zero network). The Zillow ToU read (ledger L93, "Updated" date and quoted section 5) is still an open owner row.
**Prevention:** Use "Zillow" nominatively and only to say where it works; include "Tran Real Estate Tools is not affiliated with, endorsed by or sponsored by Zillow, Inc. Zillow is a trademark of its owner."; no Zillow logo or colour trade dress; no screenshots of Zillow pages beyond what the Edge assets already established (check the Phase 17 listing assets for the precedent); describe behaviour only as the code does it ("dims cards the page marks as sponsored ad slots; you can reveal each"), consistent with the Phase 11 detector facts (ad-slot list items; "Showcase" excluded by default, decision D-04). Avoid "block ads" or "bypass" framing. Keep the owner Zillow-ToU row visible until closed; if its result changes copy, grep every planning file and the page for the old wording in the same change (v1.1 lesson 2).
**Phase:** COPY.

### Pitfall 24: Page-level extension claims the extension cannot back
**What goes wrong:** "Collects no data" and "makes no network requests" are repeated on the install page and the trust page; today they are proven by the zero-network oracle for the shipped build, but a later extension release could change that.
**Prevention:** Tie the claims to the oracle by naming it in the claims-to-evidence table (Pitfall 11) and scoping to "release ext-v0.1.0 and later releases that pass the same check".
**Phase:** COPY.

### Pitfall 25: Integration with the repo's gates (CSP, budget, sitemap, banned-terms, smoke, README)
**What goes wrong (each is a way a feature plan passes locally and fails a gate):**
- **JS budget:** New routes (`/fair-housing-checker/`, `/trust/` or similar, `/install-extension/`) are not in the hard-coded nine-route gated list (carried WR-04), so they can grow unnoticed; the checker pulls the whole 41-entry lexicon plus matcher into a public route; the portfolio and sliders land in routes with about 2 KB headroom (`/investor/analyze/`; `tools/affordability/` at 57.3 KB). The launch audit marks `/` FAIL over 60 KB while `assert-budget` only reports it, so changes to shared layout code (footer links for three new pages) can break the landing silently.
- **Footer/nav links:** Adding three new links to the shared footer changes shared JS on every page; re-measure all gated routes on the analytics-on configured build (Phase 10 lesson).
- **CSP:** any new host fails the oracle (Pitfall 12, 20): the correct outcome for v1.3 is zero host changes. Treat "no CSP diff" as an acceptance criterion.
- **Sitemap and SEO:** New public pages must appear in `sitemap.xml`, canonical, OG tags and `assert-seo`, with `trailingSlash: 'always'`; app routes keep `noindex`. Under the `(public)` noindex layout they would not be indexed (Pitfall 10). The Search Console sitemap read is still carried, so do not treat sitemap submission as a verified step.
- **Banned-terms gate:** trust and checker copy naturally contains the words the gate bans (guarantee, "legal", "compliant", "advice") in negations. Read the gate's list first; extend its scope deliberately and keep the non-vacuity test.
- **Smoke:** the live smoke is read-only, fail-closed, zero retries, paced (84 tests, ceiling 1,600 requests). New pages add requests; a new checker with input must not be exercised by posting. Update the route sample and the RUNBOOK ceiling arithmetic; never "fix" a 429 with retries.
- **README and counts:** `scripts/readme.test.ts` pins script table, routes (the Routes table already omits about 13 of 44), verify chain, and test:unit project list; DEBT-05 pins table counts; `launch-audit` is generated: never hand-edit. Update pinned facts in the same commit; run the full `pnpm test:unit`, not one file (Phase 14-era lesson, pushed a red ci once).
- **Pre-push:** `pnpm audit:deps` plus a glance at open Dependabot security PRs before asking for a push (Phase 20 lesson). Build on every CI leg (root, sub, configured) since a spec reading a build may exist only on one leg (Phase 19/21 lesson).
- **Sample/fixture rules:** badge, HUD and portfolio demo data must be synthetic; run `guard-real-data` on the new JSON; any real HUD figure committed is real public data but must not be mixed into the fictional metros.
**Prevention:** Make "gate checklist" an explicit acceptance criterion in each phase, and add a final integration phase (route list for budget derived from the gated set rather than hard-coded, which also closes WR-04 in passing if the owner agrees; otherwise add the new routes by hand).
**Phase:** GATE (every phase) and a final integration phase.

---

## Minor Pitfalls

### Pitfall 26: Badge accessibility and colour-only meaning
**What goes wrong:** Badge meaning conveyed by colour only; badges missing from the screen-reader text; badge crowding at 375 px; the contrast gate (token-pair gate) unaware of new badge colours.
**Prevention:** Text plus icon (the investor compare already uses "color and icon"); add new colour pairs to the contrast gate; axe on every changed route at 1280 and 375 px.
**Phase:** DATA.

### Pitfall 27: Saved-search "N new since last visit" counts interact with badges
**What goes wrong:** Listings that went absent are counted or hidden inconsistently with the "likely rented" badge, and the existing "counts only listings still matching the saved filters" rule is violated.
**Prevention:** Single derivation module consumed by both; unit table of shared cases.
**Phase:** DATA.

### Pitfall 28: Portfolio data and the shared storage origin and the backup reminder
**What goes wrong:** First portfolio record is a new "has records" trigger for the backup reminder; the reminder, the keys-locked notice order and the snooze logic are tested only against existing tables.
**Prevention:** Check `backupReminderDue` input (`hasRecords`) includes the new table via the registry; add the case to its tests.
**Phase:** STORE.

### Pitfall 29: Public checker page loads the whole app shell and Dexie
**What goes wrong:** Reusing `GenerationPanel` or storage-aware components pulls Dexie, key vault and AI code into a public route that must stay light and never read keys.
**Prevention:** Import only the pure matcher and lexicon; add an import-graph test (the repo already has a TypeScript import-graph walk with a planted non-vacuity case for `lib/ai/**`) that forbids storage/vault/gateway imports from the public checker route. No persistence of the pasted text (not even draft autosave): state it in the page.
**Phase:** COPY.

### Pitfall 30: Labelling a HUD value as "RentCast" or mixing provenance
**What goes wrong:** The existing `ProvenanceChip` model (`source`, `fetchedAt`, `stale`) has a `rentcast` and `sample` vocabulary; HUD values rendered with that chip get misattributed, and the sample-data chip rules (every sample value badged) are skipped.
**Prevention:** Extend the provenance source union with a distinct `hud` value (type-level exhaustive switch so every consumer is forced to handle it); chip text "HUD FY2027 benchmark, published <date>" rather than "as of <fetch time>".
**Phase:** DATA.

---

## Phase-Specific Warnings

| Phase topic | Likely pitfall | Mitigation |
|-------------|---------------|------------|
| Renter badges (DATA) | Inference as fact (1), noisy drops (2), budget spend (3), colour-only meaning (26) | Evidence-based derivation, stated window, 0-call test, text+icon |
| Sensitivity sliders (MATH) | Float drift (4), render/write storms (5) | Integer cents and basis points, centre equals saved result on nine references, no autosave while dragging |
| Portfolio (MATH + STORE) | Accounting/advice creep (6), per-property calls (7), migration/backup gaps (8, 28) | Field allowlist, no auto-refresh, `version(8)`, registry, roundtrip count |
| .ics export (EXPORT) | Format (16), times (17), UID (18), PII (19), CSP/iOS (20), alarms (21) | Strict builder with independent validator, all-day for date-only, stable UID plus SEQUENCE, redacted default, Blob download |
| Fair Housing checker page (COPY) | Legal-clearance reading (9), self-tripping gates (10), heavy imports (29) | No pass state, scope text, narrow allowlist, import-graph guard |
| Trust page (COPY) | Absolute promises drifting from code (11) | Claims-to-evidence table, drift test, opt-in wording |
| Extension install page (COPY) | Staleness (22), Zillow wording (23), claims (24) | Link to Releases, version derived and pinned by test, non-affiliation line |
| HUD FMR (DATA) | CORS/token (12), apples-to-oranges (13), stale FY/crosswalk (14), size (15), provenance (30) | Build-time static asset, caveated side-by-side with no verdict, FY gate, lazy JSON shards, own provenance type |
| Integration (GATE) | Budget/CSP/sitemap/banned-terms/smoke/README (25) | Acceptance criterion in every phase; final integration phase; pre-push `audit:deps` |

## Suggested research flags for the roadmap

- **Needs deeper research before requirements:** HUD FMR (dataset source and licence/reuse terms, current FY publication state, ZIP/county/metro crosswalk and Small Area FMR coverage, shard size); the Task due-date shape (date-only or timestamp) for .ics; indexing decision for the `(public)` layout.
- **Standard patterns, unlikely to need research:** sliders (existing pure analyzer), badges (existing history module), extension install page, trust page (copy plus claims table).
- **Needs owner/counsel rows (human UAT), not research:** Fair Housing checker wording and lexicon review (H10 is already open), Zillow ToU read (L93), .ics import on Outlook, Google, Apple (and iOS Safari download), "likely rented" wording choice.

## Sources

- Repo (HIGH): `.planning/PROJECT.md`, `.planning/RETROSPECTIVE.md`, `tasks/lessons.md`, `apps/web/src/lib/storage/db.ts` (append-only versions 1 to 7), `apps/web/src/lib/data/tables.ts` (`SearchSnapshotRow` with `truncated`), `apps/web/src/lib/features/shared/listings/PriceHistory.svelte` (history event kinds).
- Live probe 2026-12-09 (HIGH): `curl` to `https://www.huduser.gov/hudapi/public/fmr/listMetroAreas` with `Origin: https://wolfwdavid.github.io`: GET returned 401 `Unauthenticated` with `X-RateLimit-Limit: 60` and no `Access-Control-Allow-Origin`; OPTIONS returned 200 with `Allow: GET,HEAD` and no CORS headers.
- HUD USER FMR and IL API documentation (archived 2020 copy, MEDIUM): https://webarchive.library.unt.edu/web/20201218003306/https://www.huduser.gov/portal/dataset/fmr-api.html (token created after login and sent as `Authorization: Bearer`; `fmr/data/{entityid}`, `fmr/statedata/{code}`, `?year=`; Small Area example `METRO47900M47900`; "not endorsed by HUD User" notice). The live page and the FMR dataset page (https://www.huduser.gov/portal/datasets/fmr.html) were not readable in this session; percentile, gross-rent and October 1 effectiveness are from background knowledge (HIGH-trust but unverified here; fiscal-year timing LOW).
- RFC 5545 iCalendar (background knowledge, HIGH for the standard): content lines, 75-octet folding, TEXT escaping, `DTSTAMP`/`UID` requirements, `VALUE=DATE` with exclusive end, floating vs UTC vs `TZID`/`VTIMEZONE`. Per-client import behaviour (Google, Outlook, Apple, alarms) is LOW and listed as owner UAT rows rather than asserted.
