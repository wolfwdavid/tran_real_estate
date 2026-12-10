# Phase 23: Renter Price Badges & Agent Calendar Export - Context

**Gathered:** 2026-12-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Two small, schema-free features built on data the app already stores:

1. **Renter badges.** "Price dropped" and "No longer listed" badges on listings, derived from stored price history and status at zero RentCast calls (RENT-09, RENT-10).
2. **Agent calendar file.** Export one follow-up task or all open tasks to a `.ics` file of all-day events, with a preview before download and contact details off unless the agent opts in (AGT-08, AGT-09).

Not in this phase: reminders in the file (AGT-V2-03), any calendar account connection, any new RentCast call, any new table or migration.

</domain>

<decisions>
## Implementation Decisions

### What counts as a price drop
- **D-01:** A decrease earns the badge only when it is 1% or more of the previous rent. Smaller changes still show in the detail page's price history.
- **D-02:** The badge shows for 30 days from the drop date, then disappears. (The research proposed 14 days; the owner chose 30.)
- **D-03:** The badge reports the latest decrease in the current listing episode only. If the rent later went up, there is no badge.
- **D-04:** A listing that was delisted and relisted at a lower rent gets nothing extra. A relist starts a new episode and is not a drop. No "Relisted" chip in this phase.

### Where badges appear
- **D-05:** "Price dropped" shows on search result cards, shortlist cards and the listing detail header.
- **D-06:** "No longer listed" shows on shortlist cards, the listing detail and saved items only, as the requirement says. It stays out of search results (search requests Active listings only) and there is no "no longer listed" search filter.
- **D-07:** Saved-search rows gain two counts next to the existing "N new since last visit": price drops and no-longer-listed. This goes beyond RENT-09 and RENT-10 by the owner's choice; the planner should add or extend a requirement line so it is traceable.
- **D-08:** Both counts include only events dated after the renter's last visit to that saved search, using the same rules as the badges (D-01 floor, stored evidence only for no-longer-listed). They follow the existing "since last visit" behaviour.
- **D-09:** Under "No longer listed" the evidence line states what was recorded and its date, then a hedge. Shape: "Delisted Nov 30 (as of Dec 2). It may have been rented or withdrawn." Never "Rented", and nothing about who rented it.
- **D-10:** A shortlisted listing marked "No longer listed" stays in its place. No reordering, no automatic removal (existing RENT-05 rule).

### Calendar export scope
- **D-11:** Bulk export is one action that writes every open task. No range picker.
- **D-12:** An overdue task exports on its original due date, even though that is in the past. The file states what is stored.
- **D-13:** Each event's notes field carries a link that opens that contact in Tran Real Estate Tools. The link holds only an internal id. The owner also asked for the task note, but `Task` has no note field today (`title`, `dueDate`, `status` only), so there is no task note to write. Contact notes are not exported.
- **D-14:** Buttons sit on the full Today queue: the bulk action in its header and a per-task action on each task row. Not on the contact page.

### Preview and contact opt-in
- **D-15:** The preview shows a count and a readable list of events (title, date, notes), with the exact file text behind a "Show file contents" toggle.
- **D-16:** The event title carries the lead's name by default (shape: "Follow up: Dana Lee" or the task title with the name). Phone and email are the opt-in "contact details" and go into the notes only when the agent ticks the box. The preview states that the file contains names.
- **D-17:** The opt-in box starts unticked on every export. The choice is not stored.

### Carried forward (decided before this discussion)
- **D-18:** Badge shows amount, percent, date and an "as of" stamp; viewing it spends no RentCast call (RENT-09).
- **D-19:** "No longer listed" needs a stored delisted event or inactive status. Absence from a search never triggers it (RENT-10).
- **D-20:** Events are all-day (`VALUE=DATE`, exclusive next-day end), with a stable UID per task so re-importing updates instead of duplicating (AGT-08). VEVENT, not VTODO. No METHOD, no attendees, no alarms.
- **D-21:** Copy never says "sync". Use "Download a calendar file (.ics)" and "Your calendar app imports it" (`AGENT_BANNED` list).
- **D-22:** Export filters like the contacts CSV export: live rows, not sample data, contact must exist.
- **D-23:** No calendar library is added. The serializer is written from RFC 5545 rules (CRLF, 75-octet folding on UTF-8 byte boundaries, escaping, CR/LF stripped from titles) and tested without a third-party parser.

### Settled after research (2026-12-10)
- **D-24:** The saved-search "no longer listed" count covers only shortlisted listings from that search that have stored delisted evidence dated after the last visit. Search results are Active-only, so nothing else can be counted honestly. This narrows D-07.
- **D-25:** The saved-search counts are tracked as requirement RENT-11 (added to REQUIREMENTS.md and ROADMAP.md, owner-approved wording).
- **D-26:** When a listing's current episode has ended in a delisting, the "Price dropped" badge is hidden and only "No longer listed" shows.
- **D-27:** Event title is the task title followed by the contact name in brackets, for example "Send lease comps (Dana Lee)". This replaces the "Follow up: Dana Lee" shape in D-16.
- **D-28:** [informational] Research recommendations taken as defaults, not separately confirmed by the owner: the 30-day window is inclusive (day 30 shows, day 31 hides); "since last visit" means strictly after the visit day; sample-data rows may omit the "as of" stamp because the Sample chip already marks them.

### Claude's Discretion
- Exact badge label and accessible-name wording within D-09 and D-18; icon choice (color is never the only signal).
- Exact wording of the two saved-search counts.
- Title format in D-16 and the link-back URL shape in D-13.
- File name (research suggests `tran-followups-YYYY-MM-DD.ics`).
- Whether `downloadText` is generalized in place or moved to a shared export file, and whether the download counts as an "exit" for the boundary test.
- How the UID and update ordering (SEQUENCE or DTSTAMP) are derived without a schema change.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements and roadmap
- `.planning/REQUIREMENTS.md` — RENT-09, RENT-10, AGT-08, AGT-09; AGT-V2-03 (reminders) is deferred
- `.planning/ROADMAP.md` §"Phase 23" — goal and the four success criteria

### Milestone research
- `.planning/research/FEATURES.md` §1 — badge definition rules, what makes "no longer listed" misleading
- `.planning/research/FEATURES.md` §4 — `.ics` technical facts, table stakes, anti-features
- `.planning/research/ARCHITECTURE.md` §"1. Renter badges" and §"4. Agent follow-up tasks to .ics" — where history and tasks live, proposed new modules, copy trap
- `.planning/research/PITFALLS.md` — LISTING and EXPORT rows
- `.planning/research/SUMMARY.md` §"Gaps to Address" — the unverified assumption that live RentCast search payloads carry `history`

### Project rules
- `CLAUDE.md` §"Research Reconciliation Overrides" — routing, RentCast budget, brand and commit rules
- `scripts/lib/banned-terms-rules.mjs` — `AGENT_BANNED` and renter scopes that new copy must pass

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/core/src/renter/history.ts` — `historyEvents` / `historySummary`; `rent-changed` events already carry a signed `change`
- `apps/web/src/lib/features/renter/listing/history.ts` — `toRawHistory`
- `packages/core/src/renter/listing-status.ts` — `listingStatus`
- `packages/core/src/alerts/diff.ts` — `diffSnapshots().priceChanged` / `.gone`, the base for the saved-search counts
- `apps/web/src/lib/features/shared/listings/ListingStatusChip.svelte` — chip anatomy to match
- `apps/web/src/lib/features/shared/listings/PriceHistory.svelte` — already renders the history on the detail page
- `apps/web/src/lib/features/agent/import/csv-export.ts` — `downloadText` (same-origin blob URL, no CSP change)
- `apps/web/src/lib/storage/agent/tasks-repo.ts` (`listOpenTasks`) and `contacts-repo.ts`

### Established Patterns
- Pure logic goes in `packages/core`, UI in `apps/web`; core modules first, UI second
- Record ids travel as `?id=` on prerendered routes (no dynamic route params), which shapes the link back in D-13
- Every figure shown to a renter carries an "as of" stamp
- Checker island sits at about 11.3 KB of a 12 KB cap and routes at 60 KB; new shared code must not push gated routes over budget

### Integration Points
- `apps/web/src/lib/features/renter/search/ListingCard.svelte` — chips row
- `apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte` — status row, uses the newer cached row when present
- `apps/web/src/lib/features/renter/listing/ListingHeader.svelte` — detail header
- `apps/web/src/lib/features/shared/listings/SavedSearchRow.svelte` — the two new counts
- `apps/web/src/lib/features/agent/tasks/TodayQueue.svelte` — bulk button in the full variant header, per-task action on rows
- `packages/core/src/agent/types.ts` — `Task` (`title`, `dueDate` as local `YYYY-MM-DD`, `status`, `sample`; no note field)

</code_context>

<specifics>
## Specific Ideas

- Evidence line shape: "Delisted Nov 30 (as of Dec 2). It may have been rented or withdrawn."
- Event title shape: "Follow up: Dana Lee".
- Preview toggle label: "Show file contents".
- When a listing has no stored history the badge simply does not render; nothing implies "no drops ever".

</specifics>

<deferred>
## Deferred Ideas

- Neutral "Relisted" chip with the relist date (considered in D-04, not chosen).
- Range picker for bulk export (today, next 7 days, next 30 days).
- Export action on the contact page.
- Remembering the contact-details choice on the device.
- A note field on tasks, so events could carry the agent's own note (would need a schema change; this phase is schema-free).
- Price-dropped filter or sort in search and shortlist; selectable drop threshold.
- Reminders in the calendar file (already tracked as AGT-V2-03).

</deferred>

---

*Phase: 23-renter-price-badges-agent-calendar-export*
*Context gathered: 2026-12-10*
