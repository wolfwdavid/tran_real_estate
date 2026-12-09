# Feature Landscape: v1.3 Portal Features

**Domain:** Browser-only real estate tools (renter, investor, agent, public trust pages) on a live static app
**Researched:** 2026-12-09
**Milestone type:** Subsequent (adds to a live app; existing features not re-researched)
**Overall confidence:** MEDIUM. Official sources verified for the HUD FMR definition, Chrome/Edge load-unpacked steps and the iCalendar spec basics. Rental-site badge logic, calendar-client import quirks and landlord-tracker conventions rest on domain knowledge and could not be verified from vendor documentation; each is labelled below.

Confidence tags: [H] official source read this session, [M] official source plus domain knowledge, [L] domain knowledge or single secondary source, needs validation in phase research.

Hard constraints applied to every feature: $0, no backend, data stays in IndexedDB, no accounts, not a brokerage or advice, Fair Housing-safe copy, human-in-the-loop, WCAG AA at 375 px, 60 KB gzipped JS per gated route (tightest route today 57.3 KB, so a new route must lazy-load anything heavy).

---

## 1. Renter: "price dropped" and "likely rented" badges

**Existing dependency:** RENT-03 listing detail already keeps price/event history including Delisted/Relisted; RENT-04 "N new since last visit"; RENT-05 shortlist stored snapshots and rent-change notices; DATA-04 "as of" stamps and cache-first reads.

### How comparable products behave
- Zillow, Redfin, Apartments.com style sites show "Price cut" / "Price drop" chips on cards and a price-history table in detail. Typically: the chip shows the amount (and often the date) of the most recent decrease, and only for the current listing episode. Exact rental rules are not documented publicly (search found nothing for rentals) [L].
- "Off market", "Rented", "No longer available" appear on a detail page reached from an old link or saved item. Sites know this because the agent or landlord changed status in the feed. Tran does NOT have that status signal for most listings, only what RentCast returns and what Tran stored.

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| "Price dropped" chip on card, detail and shortlist row showing amount and percent, e.g. "Dropped $75 (3.1%) on Nov 28" | Every rental site does this; amount and date make it checkable | Low | Pure function over stored price history; most recent decrease in the CURRENT listing episode |
| Shown from stored data at 0 RentCast calls | Core budget rule (DATA-03/04) | Low | Must never trigger a fetch |
| Chip carries "as of" date and source | Existing provenance-chip convention | Low | Reuse the provenance chip pattern |
| Does not rely on color alone; accessible name includes the amount | WCAG AA | Low | Icon + text |
| Renter-controlled filter/sort "Price dropped" in search and shortlist | Natural expectation once a badge exists | Low-Med | Local filter like the existing price/bedroom filters |

### Definition rules that avoid misleading badges (the key design work)
- **Episode scoping:** a drop is a lower price than the previous price WITHIN one active listing episode. A Delisted then Relisted listing at a lower price is a relist, not a drop. Decide explicitly and show it as "Relisted" instead [L].
- **Compare like with like:** only compare the same listing id and the same price field. If the source starts reporting a different figure (base rent vs total price with required fees) a "drop" can be a definition change, not a real cut [L; Zillow's own "Total price" badge shows this is live in the market, see sources].
- **Noise floor:** ignore sub-1% or trivially small changes, or at least do not badge them; show full history in detail.
- **Most recent only:** badge shows the latest drop; a later increase removes the badge (otherwise "dropped" next to a higher current price is misleading).
- **Stale data:** badge is only as fresh as the stored snapshot. A cached 24 h listing might have already changed. Say "as of".
- **First sight bias:** Tran only knows price changes it has observed or that RentCast history contains. A listing first seen today with no history gets no badge; do not imply "no drops ever".

### "Likely rented" - what makes it misleading
Absence from a search result is NOT evidence of rented. Causes of absence: 500-row truncation, changed filters, stale cache, listing pulled for repairs, relisted under a new id, owner leased through a different channel, RentCast delisting lag or error.
- Assert only when there is positive evidence: a stored Delisted event or an inactive status from RentCast (or a detail lookup), AND the listing was previously seen active. Absence from a broader search is at most "Not in latest results" (neutral, no badge).
- Wording: "Likely no longer available" or "Probably rented" with "as of <date>", never "Rented". Do not claim a reason (it may be withdrawn, not rented).
- Never imply anything about who rented it (Fair Housing-neutral; no tenant inference).
- A "likely rented" listing stays in shortlist with the stored snapshot; do not auto-delete (RENT-05 confirmed removal rule).
- Offer a human action: "Check on the listing source" link (existing look-it-up-elsewhere links).

| Differentiator | Value | Complexity | Notes |
|----------------|-------|------------|-------|
| Evidence line under the badge ("Delisted Nov 30; was active when last seen Nov 28") | Transparency competitors lack; explains the inference | Low | Directly renders the stored events |
| Saved-search digest line: "3 price drops, 2 likely rented since last visit" | Fits existing "N new since last visit" | Low-Med | Count only listings still matching the saved filters (existing rule) |
| Drop threshold selectable (any / 2%+ / 5%+) | Renter control | Low | Local pref |
| Price-drop tie into Fair-rent check ("asking now below the ZIP median") | Pairs with RENT-06 | Low | Careful wording, see HUD section |

| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| "Rented" as a fact or "Off market" when merely absent from a result set | False positives mislead renters and erode trust | "Likely no longer available" only on positive evidence, with as-of |
| Urgency copy ("Hurry, dropping fast!", countdowns) | Manipulative; contradicts trust page | Neutral facts |
| "Motivated landlord" / "negotiate harder" labelling | Implies advice and profiles the lessor | Show the numbers only |
| Extra RentCast calls to verify status automatically | Burns the 50-call budget | Optional user-initiated "Refresh (1 call)" using existing cost label |
| Predicting drops or "likely to drop" | Advice/forecast, no data | Skip |

**Complexity:** Low-Medium overall. Risk is definitional (episode rules, truncation), not UI. Needs a pure `deriveListingSignals(history, lastSeen, status)` with a unit-test matrix (drop then rise, relist lower, fee redefinition, truncation absence, first sight).

---

## 2. Investor: live sensitivity sliders (rent, rate, vacancy)

**Existing dependency:** INV-01 pure integer-cents analyzer (NOI, cap rate, cash flow, CoC, DSCR, GRM, 1% rule, amortization, editable expense lines) with nine reference cases; INV-03 saved deals and compare; INV-06 memo with numeric post-check. Check whether vacancy is currently a percent input or an expense line, because a vacancy slider needs a single source of truth [unverified, read the analyzer].

### What comparable analyzers expose
BiggerPockets-style calculators, DealCheck, Stessa and spreadsheet templates commonly provide: a baseline column and an adjusted column, sliders or +/- steppers on rent, vacancy, interest rate, purchase price, and sometimes expenses; some offer a two-way grid (rate x rent) and a break-even readout [M].

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Three sliders with paired numeric inputs: monthly rent, interest rate, vacancy % | Sliders alone are imprecise; typed value is the accessibility and mobile path | Low-Med | `<input type=range>` + number input, same state; arrow keys; `aria-valuetext` with units |
| Sensible bounded ranges derived from baseline: rent roughly -20% to +20%, rate baseline -2 to +3 points in 0.125 steps, vacancy 0 to 20% in 0.5 steps | Prevents nonsense; ranges are conventions, not predictions | Low | Show range endpoints; allow typing outside with a warning |
| Live recompute of ALL outputs that depend on the input, shown beside baseline with signed deltas | Core of the feature | Low | Rent: NOI, cap rate, cash flow, CoC, DSCR, GRM, 1% rule. Vacancy: same set. Rate: monthly payment, cash flow, CoC, DSCR only; NOI and cap rate must NOT move (a visible correctness check) |
| Reset to baseline | Expected | Low | Per slider and all |
| Does not overwrite the saved deal or draft unless the user clicks "Apply to deal" | Avoid silent data change; autosave draft exists (INV-01) | Low | Scenario state is separate from the draft |
| Integer-cents math reused, no float drift | Existing invariants | Low | Reuse analyzer; property test that scenario at baseline equals baseline exactly |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Break-even readouts: rent at which cash flow = 0; rent at DSCR = 1.0 and at a user-set lender threshold (commonly 1.20 to 1.25, label as typical, user-editable); vacancy at which cash flow = 0; rate at which cash flow = 0 | The most useful sensitivity output; closed-form or bisection on pure functions | Med | Say "none within range" when no solution; show as numbers not verdicts |
| Rate x rent grid (e.g. 5x5) with data-table semantic and color+icon for negative cash flow | Common in pro tools; fits existing LayerChart/data-table alternative habit | Med | Plain HTML table, no chart lib, protects the 60 KB budget |
| Scenario included in saved deal compare and memo | Natural extension | Med | Memo post-check (INV-06) must still reconcile every number; scenario numbers need to be in the allowed set or excluded |
| "Stress" preset buttons (rent -10%, rate +1 pt, vacancy 10%) | Quick, standard | Low | Labelled as illustrative, not predictions |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| Labels like "safe", "good investment", "you should buy" next to results | Investment advice; violates constraints and memo advice-language gate | Neutral numbers; "illustrative scenario, not a forecast" |
| Monte Carlo / probability of loss | False precision, advice-adjacent, heavy code | Deterministic scenarios only |
| Auto-pulling "forecast" rent or rate | No data source, advice | User-entered ranges |
| Slider with no text equivalent | WCAG and mobile touch problems | Paired number inputs |
| Writing scenario values back into saved deals silently | Data integrity | Explicit "Apply to deal" |

**Complexity:** Low-Medium. Pure functions exist. Cost is UI (accessible dual inputs at 375 px) and the break-even solvers. Needs hand-checked reference scenarios like the existing nine cases.

---

## 3. Investor: owned-portfolio tracking

**Existing dependency:** INV-03 saved deals (promote a deal to an owned property); Dexie tables and PLAT-04 export/import registered-tables rule; DEBT-05 backup round-trip test seeds all 18 registered tables (adding a table means updating that count and test); analyzer expense lines and amortization.

### What small landlords actually keep (comparable: Stessa, Landlord Studio, spreadsheet templates) [M/L]
A property row with purchase facts, current loan, rent, expenses, vacancy status, lease end, and a handful of rollups. Accounting-grade features (rent ledgers, receipts, bank sync, Schedule E, depreciation) are what turns a tracker into accounting software.

### Table stakes (minimal)
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Property list with: nickname/address, units, purchase price and date, loan balance, rate, monthly P&I, current monthly rent (per property or per unit), monthly expense lines (taxes, insurance, HOA, maintenance reserve, management), occupied/vacant flag, lease end date, user-entered current value, notes | Smallest set that supports rollups | Med | Reuse analyzer expense-line model; all user-entered, no RentCast needed (0 calls) |
| Per-property monthly NOI and cash flow using the same analyzer math | Consistency with deal analyzer | Low | Share the pure functions |
| Portfolio rollups: total monthly rent, total expenses, total cash flow, total debt (user-entered balance), equity = user-entered value minus debt, occupancy (occupied / total units), upcoming lease ends (next 90 days) | The reason to have a portfolio view | Low-Med | Integer cents |
| Add from a saved deal ("Mark as owned") | Natural bridge from INV-03 | Low | Copies inputs; keeps the deal |
| Included in JSON backup and import preview | PLAT-04 contract | Low-Med | New table registered; update DEBT-05 seeding; schema migration |
| Every value labelled "as you entered" with last-updated date | Stale-data honesty | Low | |
| Empty state and sample portfolio in sample-data mode | Existing demo-mode convention | Low | Synthetic only |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Lease-end reminders surfaced as a due-style list (reuse the due-today queue idea) | Practical for small landlords | Low-Med | Local, shown on open |
| Optional "refresh rent estimate (1 call)" per property against RentCast with cost label | Compare current rent to estimate | Med | Existing gateway, cost label; neutral wording |
| Property vs original underwriting (deal analyzer snapshot vs current actuals) | Close the loop between analyzer and portfolio | Med | Needs saved-deal link |
| Portfolio view that prints (reuse print CSS path) | Lenders/partners ask | Med | Disclaimer top and bottom as memo does |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| Rent collection ledger, payment history, receipts, bank sync, Plaid | Accounting software, backend, PII | Out of scope |
| Tax schedules, depreciation, "tax savings" | Tax advice | Not built |
| Tenant records (names, contacts, screening, income) | PII, Fair Housing and screening risk, project out-of-scope list | Unit label and occupied flag only; optional free-text note the user owns |
| "Sell / hold / refinance" signals or portfolio score | Investment advice | Show numbers only |
| Automated valuation of owned property presented as current value | Appraisal-like | User-entered value; optional RentCast value estimate clearly labelled "estimate" |
| Cloud sync / multi-device | No backend | JSON export/import (existing) |

**Complexity:** Medium. Biggest risks: schema migration and backup registration, scope creep toward accounting, and keeping per-property math identical to the analyzer.

---

## 4. Agent: follow-up tasks exported to .ics

**Existing dependency:** AGT-05 follow-up tasks with due-today queue; AGT-03/04 leads and pipeline; AGT-01 profile disclosures (not needed in the file); Blob/download exit must respect the existing "exits" boundary pattern (AI-04 lint rule confines `mailto:` and clipboard to `exits.ts`; a download exit is a new exit, decide whether it lives there or in a sibling file and extend the boundary test) and the strict CSP (blob download via `<a download>`; verify no CSP change is needed) [L].

### What users expect
Click "Add to calendar" and the task appears in Apple Calendar, Google Calendar or Outlook at the right day, once. Re-exporting after edits updates rather than duplicates. Reminders optional.

### Key technical facts
- iCalendar requires CRLF line endings and folding at 75 octets; the file needs `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, and each component needs `UID` (and `DTSTAMP`, `DTSTART` for events) [H for line rules and date formats, M for required-property list; RFC 5545].
- Date vs date-time: all-day uses `DTSTART;VALUE=DATE:YYYYMMDD` (no time, no zone problem). Date-time can be UTC (`Z`), floating (no `Z`, no TZID, interpreted in the viewer's zone) or TZID-qualified (needs a VTIMEZONE block) [H].
- UID is the matching key clients use to update instead of duplicate; stable UID plus rising SEQUENCE (and DTSTAMP as tie-breaker in Outlook) is the update contract [M; secondary sources]. Google Calendar's exact re-import behaviour for an `.ics` file with an existing UID was not verified [L].
- VTODO (true tasks) support in calendar import is uneven across clients (some ignore it) [L]. VEVENT is the portable choice.

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Per-task "Add to calendar" and a bulk "Export open tasks" for a chosen range (today, next 7, 30 days, all open) | Users want both single and batch | Low-Med | One file, many VEVENTs |
| Date-only tasks export as all-day events | Existing tasks have due dates; avoids time-zone shifts | Low | `VALUE=DATE`, DTEND next day (exclusive end) |
| Tasks with a time (if the model has one) export as floating local time; document it | Avoids shipping VTIMEZONE; matches how the agent typed it | Low-Med | Alternative is UTC conversion, which shifts across DST; floating is the simpler honest choice [M] |
| Stable UID derived from the task id (e.g. `<taskId>@tran-real-estate`) and SEQUENCE incremented on edit | Re-import updates instead of duplicating | Low | Store a per-task export sequence or derive from an edit counter |
| Title like "Follow up: <lead name>" and description with the stored task note | Useful event | Low | |
| Completed or deleted tasks excluded; deleted-after-export tasks cannot be un-exported (say so) | Honest limits | Low | |
| Correct escaping of commas, semicolons, backslashes and newlines; UTF-8; folding; CRLF | Imports silently break otherwise | Low-Med | Unit test with a planted tricky string; round-trip through a parser in tests (verify a parser dependency is not added to the shipped bundle, dev-only) |
| Filename `tran-followups-YYYY-MM-DD.ics` | Expected | Low | |
| Works on mobile: iOS/Android hand the file to the calendar app | Mobile constraint | Low | Download link, `text/calendar` MIME |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Optional alarm (VALARM) toggle: none by default, or "at start of day" / "1 day before"; trigger via negative DURATION | Reminders are the reason people export | Low | `TRIGGER:-PT15M` style; for all-day events use an explicit time-of-day convention (e.g. 9:00 relative) [L, verify per client] |
| "Include contact details" off by default (title only has the lead's name; phone and email omitted unless ticked) | Calendar data leaves the browser; minimise PII | Low | Mirrors the redactPii mindset |
| Preview of what will be written (count, first few lines) before download | Human-in-the-loop, trust | Low | |
| Disclose "re-importing the same file updates events in most apps; deleting a task here does not delete the calendar event" | Prevents surprise duplicates | Low | Copy only |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| Live calendar subscription URL (webcal feed) | Needs a server | Manual file export |
| Google/Outlook OAuth calendar push | Accounts, backend, new CSP hosts, keys | Plain `.ics` |
| `METHOD:REQUEST` / attendees / invites | Triggers meeting-invite flows, emails third parties | No METHOD (or PUBLISH); no ATTENDEE |
| Exporting lead email/phone by default | PII spreading to third-party calendars | Opt-in |
| Fair Housing text inside event descriptions generated by AI without the gate | AI copy must pass the checker | Export only agent-entered note text, or run it through the existing gate |

**Complexity:** Low-Medium. Small generator; the risk is correctness across clients, so test against RFC rules and plan a human check in Apple Calendar, Google Calendar and Outlook (owner rows, as with earlier phases).

---

## 5. Public: standalone Fair Housing copy checker page

**Existing dependency:** AI-02 deterministic 41-entry lexicon and ReDoS-guarded Unicode matcher with inline highlights, popover explanations and "Use alternative". Reuse as-is; do not fork the lexicon. Check route JS budget (lexicon plus matcher plus highlight UI); lazy-load the matcher. The `(public)` layout currently emits `noindex` per Phase 13 notes: decide whether this page should be indexable for GTM and place it in a layout that allows that [M, verify in code]. The site-wide banned-terms gate and any copy lint must exempt the checker's own example "bad phrases".

### What comparable tools do and promise
Fair-housing ad checkers from brokerages, trade bodies and vendors paste-and-scan for protected-class terms and steering language ("no kids", "perfect for young professionals", "walking distance to church"), flag with explanations and offer alternatives, and carry disclaimers [M]. Responsible versions say they reduce risk but do not certify compliance.

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Paste text, see inline highlights with plain-language reason and suggested alternative per hit | The standard interaction | Low-Med (reuse) | Existing matcher/popover |
| Runs entirely in the browser; statement "your text is not sent anywhere" backed by the CSP and a network test | Core to the Tran promise; competitors upload | Low | E2E with deny-all network (existing harness) |
| Severity levels as existing (block vs warn) with plain labels | Parity with in-app behaviour | Low | |
| Clear scope statement: checks wording against a fixed phrase list (federal classes under FHA 3604(c) plus listed state additions); cannot judge context, images, or targeting | Honest limits | Low | |
| Result summary: "N phrases to fix, M to review" and "Copy cleaned text" after the user applies alternatives | Task completion | Low | Human applies each alternative |
| Not-legal-advice and "no phrase hit does not mean compliant" disclaimer adjacent to the result | Legal-safe | Low | |
| Mobile and keyboard operable; findings in a list, not only highlights | WCAG | Med | Findings list is the accessible equivalent |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Viewable lexicon with source per entry and "lexicon version/date" stamp | Transparency; rare in competitors | Low | Entries already sourced (AI-02) |
| Sample ads (good and flagged) to try | Teaches and demos | Low | Synthetic text |
| Link out to HUD and state resources; "last reviewed" date | Credibility | Low | Verify URLs |
| Same checker reachable from agent content studio and vice versa | Cross-sell | Low | Links only |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| "Compliant", "approved", "safe", "100% accurate", "guaranteed", any score or grade | Cannot be promised; legal exposure | "No listed phrases found" |
| AI rewriting or AI scan on the public page | Needs keys, breaks "nothing is sent" simplicity, AI copy needs its own gate | Deterministic alternatives only |
| Storing, logging or sharing pasted text; history; share links | Privacy promise, no backend | Ephemeral |
| Auto-replacing text silently | Human-in-the-loop | One-click per finding the user confirms |
| Claiming coverage of every state or of image/targeting rules | Overclaim | List exactly which states' additions are included |

**Complexity:** Low (mostly reuse), Medium if the accessible findings list and budget lazy-loading need work.

---

## 6. Public: "What Tran never does" trust page

**Existing dependency:** BRND-04 legal pages; Phase 2 banned-terms gate (the page's own wording must pass it); CSP 7-host `connect-src`; PLAT-01/02 key handling; EXT-03 zero-network extension; Out of Scope list in PROJECT.md; footer links.

### What credible trust pages contain [M]
Plain-language, specific, verifiable commitments; what data exists and where it goes; how to check; known limits; a date and a change log. Not slogans.

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| A short list of "never" statements, each one sentence and each true today: no accounts; no servers storing your data; no shared or bundled API keys; no auto-sent messages (you send everything); no scraping; no tenant screening or eligibility decisions; no investment, legal or tax advice; not a brokerage or appraiser; no selling data; no tracking scripts | The page's purpose | Low | Verify each against the repo at write time. Analytics was cut (GTM-04), so "no analytics" is true only if still true; the waitlist/feedback forms DO send data to Web3Forms and must be disclosed, not omitted |
| "What does leave your browser" table: RentCast (your key, your searches), your chosen AI provider (your prompt, after your preview), Web3Forms (only if you submit a form), map tiles (OSM), GitHub Pages hosting | Honesty about the exceptions makes the "nevers" credible | Low | Mirror the CSP host list |
| "How to check this yourself": browser network tab, the CSP, open-source repo link, extension is zero-network | Verifiability is the differentiator of trust pages | Low | Link to repo and to release checksums |
| Limits and non-promises ("sample data is synthetic", "estimates are estimates", "Fair Housing check reduces risk, does not certify") | Credibility | Low | |
| Last-updated date and a small change log | Staleness signals | Low | |
| Prerendered, indexable, in the footer and on landing | Discoverability | Low | Same layout choice as item 5 |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Each claim links to the proof (test name, CI gate, doc) | Rare; fits this repo's verify culture | Low-Med | Link to docs or a "claims" doc; claims-to-tests mapping kept in a unit test that fails if a claim is removed from the typed content without review |
| Typed content file feeding the page (same pattern as For-* pages) | Consistent, testable | Low | |
| Key-vault explanation link (PLAT-01..03) | Reuse | Low | |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| Absolute or unverifiable claims ("we are 100% secure", "bank-grade encryption", "never makes mistakes") | Not provable, legal risk | Specific, checkable statements |
| Security-badge theater, fake certifications, testimonials | Dishonest | Link to evidence |
| Promising future behaviour ("we will never add accounts") | Becomes false | State present behaviour with a date |
| Legalese walls | Not read | Short plain sentences; link to Privacy and Terms |

**Complexity:** Low, but accuracy-critical. Each statement needs an owner sign-off item (counsel-style rows already exist as owner-gated UAT).

---

## 7. Public: on-site extension install page

**Existing dependency:** EXT-04/05/06 (GitHub Release `ext-v0.1.0`, zip, `SHA256SUMS.txt`, CHANGELOG), EXT-11 footer link and `docs/EXTENSION-INSTALL.md` (source text to adapt), DEBT-04 origin parity helper (`PUBLIC_SITE_URL`), EXT-03 permissions statement. Edge Add-ons and Firefox were cut: do not mention them as options.

### What a good load-unpacked guide covers
Verified steps [H]:
- Chrome: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, choose the extension folder; pin via the puzzle-piece menu; reload via the refresh icon on the extension card after updating (content scripts also need the host page reloaded).
- Edge: Extensions button or Settings and more > Extensions > **Manage extensions**; turn on **Developer mode**; **Load unpacked**; select the folder containing `manifest.json`; Reload and Remove links on the card; refresh the page after reloading.
Other points from domain knowledge [M/L]: unzip first (Load unpacked wants a folder, not the zip) to a permanent location because deleting the folder removes the extension; select the folder that directly contains `manifest.json` (common error: "Manifest file is missing or unreadable" when picking the parent or the zip); Chrome may show a startup prompt about developer-mode extensions [L, unverified]; updates are manual (download new zip, replace folder contents, Reload).

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Why it is not in a store: one honest sentence (free, no store fee, no listing) | Users ask "why so many steps" | Low | |
| Numbered steps for Chrome and Edge separately, with exact menu names | Different paths | Low | Text first; screenshots optional (they cost bytes and go stale) |
| Download button to the GitHub Releases page (not a hard-coded version URL that rots) plus the current version number from a build constant | Always points to the real release | Low | Single source of truth with the extension version; test that the page's version matches `apps/extension` manifest |
| Checksum verification instructions (`sha256sum -c SHA256SUMS.txt`, Windows `Get-FileHash`, macOS `shasum -a 256`) | Release already ships SHA256SUMS | Low | Mark as optional |
| What it does and what permissions it has: hides sponsored cards on zillow.com; `storage` + zillow.com only; makes no network requests; collects nothing | Install trust | Low | Matches EXT-03; cross-link to the trust page |
| Update, disable, remove steps | Lifecycle | Low | |
| Troubleshooting: wrong folder, extension not appearing on Zillow (refresh the tab), pin the icon, Zillow layout changes can break hiding | Reduces support load | Low | |
| Supported browsers stated: Chrome and Edge (Chromium); Firefox and mobile not supported | Avoid failed installs | Low | Other Chromium browsers (Brave etc.) "may work, untested" |

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Zero-network proof instruction ("open DevTools > Network on a Zillow page; the extension adds none") | Verifiable | Low | |
| Link to the changelog and to a "report a problem" GitHub issues link | Existing routes | Low | |
| Browser auto-detect to open the right tab first | Convenience | Low | Progressive enhancement only; both sets of steps stay visible |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| One-click install claims, "Add to Chrome" buttons, or store badges | False; there is no listing | Honest manual steps |
| Telling users to disable security features or run unsigned installers | Harmful | Only the developer-mode toggle |
| Hosting the zip on the site or committing it | Duplicates the release, breaks checksums | Link to the GitHub Release |
| Implying it works on mobile or Firefox | Unsupported | State supported browsers |

**Complexity:** Low. Static content page; main risk is staleness and the 60 KB budget (it is text, so low).

---

## 8. Platform: HUD Fair Market Rent next to RentCast estimates (new data source)

**Existing dependency:** RENT-06 Fair-rent check (ZIP median by bedroom and rent estimate); INV-02 rent autofill and INV-05 ZIP dashboards; DATA gateway, "Sample data" provenance chip and cost label conventions; CSP `connect-src` (HUD host is not in the 7-host list); Data-coverage page; Out of Scope rule "no real RentCast responses in repo".

### What FMR is (verified) [H]
- Gross rent estimate: shelter rent plus tenant-paid utilities (excluding telephone).
- The 40th percentile of the rent distribution for standard-quality units occupied by recent movers (moved within about the past 15 months), with public housing and substandard units excluded; HUD itself says recent-mover rents run about 6 percent above others (HUD USER FMR pages, Federal Register notice 2025-08-22).
- Used to set payment standards and limits in housing voucher and related programs. Set per fiscal year (October 1 start); published annually. Because it is a 40th percentile policy figure, it generally sits below a typical market rent; that last inference is mine, not a HUD figure.
- Unverified: whether the current HUD API sends CORS headers (no result addressed it); the HUD API requires a registered token [M: search results], and a token held in the browser conflicts with the app's no-third-party-account stance. ZIP-level Small Area FMRs exist only for designated metros; the exact current list was not verified [L]. A ZIP-to-county/metro crosswalk is needed because the app is ZIP-keyed [L; HUD publishes a USPS ZIP crosswalk, availability and terms not verified].

### How benchmarks are normally shown next to a market estimate
As a separate, labelled reference line or small chip next to (not merged into) the estimate: "HUD FMR (FY2027), 2 bd, <area>: $1,xxx gross incl. utilities" beside "Estimated rent (RentCast): $x,xxx", with a one-line explanation and a link to the HUD page. Comparison is shown as a neutral difference, not a verdict.

### Table stakes
| Feature | Why expected | Complexity | Notes |
|---------|--------------|------------|-------|
| FMR value matched to bedroom count (studio to 4) for the selected ZIP/area, with fiscal-year label and area name (county/metro or ZIP for small-area) | Mismatched bedroom or year is misleading | Med-High | Needs ZIP to area mapping |
| Separate "HUD Fair Market Rent" label with an info popover: "40th percentile gross rent for voucher programs; includes utilities; not a market rent, not a price limit on landlords" | Without the caveat, users read it as "fair rent" | Low | |
| Never labelled "fair rent", "fair price", "market rent", "overpriced" or "bargain" based on FMR | Name collision risk: "Fair Market Rent" invites misreading | Low | Add to banned/marketing terms checks for the renter scope |
| Gross-vs-asking difference noted: FMR includes utilities, asking rent usually does not | Apples to oranges otherwise | Low | |
| Provenance chip: source HUD USER, fiscal year, "static dataset, 0 calls", dataset date | Existing provenance convention | Low | |
| Works with no key (HUD data is not billed and not RentCast) and in sample mode | Demo parity | Med | Sample metros are invented; for sample ZIPs either synthetic FMR values or hide the line; do not show real HUD numbers next to fictional metros |
| Graceful "no FMR for this area" state | Coverage gaps | Low | |

### Data approach (recommendation)
Ship FMRs as a static, sharded JSON generated by a script from HUD's published public data, loaded same-origin on demand, instead of calling HUD from the browser. Reasons: no token in the browser, no new CSP host, no new call budget, works offline, deterministic tests. Cost: a yearly refresh task and bundle/size care; shard by ZIP prefix so only a small file loads, keeping the route under the JS budget (data files are not JS). HUD data is public federal data; confirm the repo rule against committing "real data" is about RentCast and PII only, and record that decision [L].

### Differentiators
| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Investor side: show FMR in the rent autofill area as a reference floor ("voucher-program benchmark") | Useful for rent sanity checks; neutral | Med | Never auto-fill rent from FMR; the autofill rule says never overwrite typed values |
| Renter side: for voucher holders, a note that their housing authority sets the payment standard (typically a percentage band around FMR) and decides what is eligible | Correct context | Low | Wording [L] verify; do NOT filter listings by voucher status or suggest landlords decline vouchers |
| Show a small FMR history across years | Context | Med | Needs multi-year data |
| Add to the Market Snapshot report as an optional labelled line | Agent value | Med | Must keep "not a CMA" labelling |

### Anti-features
| Anti-feature | Why avoid | Instead |
|--------------|-----------|---------|
| Presenting FMR as the "fair" or "market" rent, or computing "overpriced by X" | FMR is a policy benchmark below typical market rent | Side-by-side with caveat |
| Using FMR to filter or rank listings by voucher acceptance, or any source-of-income steering | Fair Housing risk | No voucher targeting |
| Calling the HUD API live with a user-pasted token | New secret in the vault, CSP change, unverified CORS | Static dataset |
| Blending FMR into the RentCast estimate or range | Corrupts a sourced estimate | Keep separate |
| Treating FMR as a ceiling landlords must obey | False | Explain it is a program benchmark |

**Complexity:** High relative to the rest: data acquisition and refresh, the ZIP crosswalk, sharding, sample-mode handling and careful wording. This is the one feature flagged for phase-level deeper research.

---

## Feature Dependencies

```
Price-drop / likely-rented (1) -> RENT-03 history, RENT-04 saved-search counts, RENT-05 shortlist
Sensitivity sliders (2) -> INV-01 pure analyzer (and its vacancy model)
   -> break-even solvers -> optional memo (INV-06) reconcile, saved-deal compare (INV-03)
Owned portfolio (3) -> INV-03 saved deals (promote), analyzer math, new Dexie table
   -> PLAT-04 export/import registration, DEBT-05 round-trip test update
Task .ics (4) -> AGT-05 tasks (date/time model), exits boundary test, CSP/download check
Public checker (5) -> AI-02 lexicon + matcher (reuse), public layout choice (index vs noindex), banned-terms exemption
Trust page (6) -> truthful audit of CSP, key vault, forms, analytics state; banned-terms gate
Install page (7) -> EXT-05/06 release artifacts, EXT-11 link/doc, origin helper, version constant
FMR (8) -> RENT-06 fair-rent check, INV-02 autofill, ZIP crosswalk data, provenance chips, sample-mode rules
Cross-links: 7 <-> 6 (permissions/no-network claims), 5 <-> agent studio, 8 <-> Data-coverage page
```

## MVP Recommendation for scoping

Highest value for lowest risk (all low-medium, mostly reuse): 1 (badges), 2 (sliders with break-evens), 4 (.ics), 5 (checker page), 6 (trust page), 7 (install page). Then 3 (portfolio), which is the largest shared-schema change. Do 8 last and research first: it carries the new data source, the ZIP-to-area mapping problem and the highest misreading risk.

Defer or cut: rate x rent grid, portfolio print view, FMR history, FMR in Market Snapshot, VALARM defaults beyond a simple toggle.

Order suggestion: pages that need no new data model first (6, 7, 5), then 4, 1, 2, 3, then 8. Anything that adds a route re-checks the 60 KB per-route budget and the CSP oracle page count.

## Cross-cutting pitfalls to carry into planning
- The site's banned-terms and Fair Housing gates may reject the checker's example bad phrases and the trust page's "never" list; plan exemptions with non-vacuity tests.
- Every new Dexie table or setting must join backup and the round-trip seed test.
- Wording gate: "Fair Market Rent" must not appear next to "fair rent" claims; the existing "Fair-rent check" feature name makes this collision likely.
- Every new numeric display uses integer-cents formatting and a stated "as of".

## Sources
- HUD USER Fair Market Rents overview: https://www.huduser.gov/portal/datasets/fmr.html (page text could not be fetched; definition drawn from search extracts) [M]
- HUD FY26 Public FMR methodology: https://www.huduser.gov/portal/datasets/fmr/fmr2026/FY26-Public-FMR-Methodology.pdf [M]
- Federal Register FMR notice (Aug 22, 2025): https://www.govinfo.gov/content/pkg/FR-2025-08-22/html/2025-16060.htm [M]
- HUD 1995 FMR percentile change: https://www.govinfo.gov/content/pkg/FR-1995-08-15/html/95-19834.htm [M]
- Chrome load unpacked: https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world [H]
- Edge sideloading (updated 2026-08-12): https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading [H]
- RFC 5545 iCalendar: https://www.rfc-editor.org/rfc/rfc5545 (read through section 3.3.10 only) [H for read parts]
- UID/SEQUENCE matching behaviour: Microsoft RFC 5545/5546 summaries (msdn.microsoft.com ee624914, ee624534) and a secondary blog [M/L]
- Zillow total-price badge (evidence that rental price definitions are shifting): https://www.zillow.com/learn/rental-pricing-transparency/ [M]
- Rental badge logic, landlord tracker conventions, trust-page and Fair Housing checker norms: domain knowledge, not verified [L]
