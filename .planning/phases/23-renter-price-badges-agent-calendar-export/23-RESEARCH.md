# Phase 23: Renter Price Badges & Agent Calendar Export - Research

**Researched:** 2026-12-10
**Domain:** pure derivation over stored listing history (renter) and a hand-written RFC 5545 serializer (agent); both schema-free, browser-only
**Confidence:** HIGH on codebase facts and RFC rules, LOW on how Google, Apple and Outlook treat a re-imported file (no official statement found; human UAT)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**What counts as a price drop**
- **D-01:** A decrease earns the badge only when it is 1% or more of the previous rent. Smaller changes still show in the detail page's price history.
- **D-02:** The badge shows for 30 days from the drop date, then disappears. (The research proposed 14 days; the owner chose 30.)
- **D-03:** The badge reports the latest decrease in the current listing episode only. If the rent later went up, there is no badge.
- **D-04:** A listing that was delisted and relisted at a lower rent gets nothing extra. A relist starts a new episode and is not a drop. No "Relisted" chip in this phase.

**Where badges appear**
- **D-05:** "Price dropped" shows on search result cards, shortlist cards and the listing detail header.
- **D-06:** "No longer listed" shows on shortlist cards, the listing detail and saved items only, as the requirement says. It stays out of search results (search requests Active listings only) and there is no "no longer listed" search filter.
- **D-07:** Saved-search rows gain two counts next to the existing "N new since last visit": price drops and no-longer-listed. This goes beyond RENT-09 and RENT-10 by the owner's choice; the planner should add or extend a requirement line so it is traceable.
- **D-08:** Both counts include only events dated after the renter's last visit to that saved search, using the same rules as the badges (D-01 floor, stored evidence only for no-longer-listed). They follow the existing "since last visit" behaviour.
- **D-09:** Under "No longer listed" the evidence line states what was recorded and its date, then a hedge. Shape: "Delisted Nov 30 (as of Dec 2). It may have been rented or withdrawn." Never "Rented", and nothing about who rented it.
- **D-10:** A shortlisted listing marked "No longer listed" stays in its place. No reordering, no automatic removal (existing RENT-05 rule).

**Calendar export scope**
- **D-11:** Bulk export is one action that writes every open task. No range picker.
- **D-12:** An overdue task exports on its original due date, even though that is in the past. The file states what is stored.
- **D-13:** Each event's notes field carries a link that opens that contact in Tran Real Estate Tools. The link holds only an internal id. The owner also asked for the task note, but `Task` has no note field today (`title`, `dueDate`, `status` only), so there is no task note to write. Contact notes are not exported.
- **D-14:** Buttons sit on the full Today queue: the bulk action in its header and a per-task action on each task row. Not on the contact page.

**Preview and contact opt-in**
- **D-15:** The preview shows a count and a readable list of events (title, date, notes), with the exact file text behind a "Show file contents" toggle.
- **D-16:** The event title carries the lead's name by default (shape: "Follow up: Dana Lee" or the task title with the name). Phone and email are the opt-in "contact details" and go into the notes only when the agent ticks the box. The preview states that the file contains names.
- **D-17:** The opt-in box starts unticked on every export. The choice is not stored.

**Carried forward (decided before this discussion)**
- **D-18:** Badge shows amount, percent, date and an "as of" stamp; viewing it spends no RentCast call (RENT-09).
- **D-19:** "No longer listed" needs a stored delisted event or inactive status. Absence from a search never triggers it (RENT-10).
- **D-20:** Events are all-day (`VALUE=DATE`, exclusive next-day end), with a stable UID per task so re-importing updates instead of duplicating (AGT-08). VEVENT, not VTODO. No METHOD, no attendees, no alarms.
- **D-21:** Copy never says "sync". Use "Download a calendar file (.ics)" and "Your calendar app imports it" (`AGENT_BANNED` list).
- **D-22:** Export filters like the contacts CSV export: live rows, not sample data, contact must exist.
- **D-23:** No calendar library is added. The serializer is written from RFC 5545 rules (CRLF, 75-octet folding on UTF-8 byte boundaries, escaping, CR/LF stripped from titles) and tested without a third-party parser.

### Claude's Discretion
- Exact badge label and accessible-name wording within D-09 and D-18; icon choice (color is never the only signal).
- Exact wording of the two saved-search counts.
- Title format in D-16 and the link-back URL shape in D-13.
- File name (research suggests `tran-followups-YYYY-MM-DD.ics`).
- Whether `downloadText` is generalized in place or moved to a shared export file, and whether the download counts as an "exit" for the boundary test.
- How the UID and update ordering (SEQUENCE or DTSTAMP) are derived without a schema change.

### Deferred Ideas (OUT OF SCOPE)
- Neutral "Relisted" chip with the relist date (considered in D-04, not chosen).
- Range picker for bulk export (today, next 7 days, next 30 days).
- Export action on the contact page.
- Remembering the contact-details choice on the device.
- A note field on tasks, so events could carry the agent's own note (would need a schema change; this phase is schema-free).
- Price-dropped filter or sort in search and shortlist; selectable drop threshold.
- Reminders in the calendar file (already tracked as AGT-V2-03).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RENT-09 | "Price dropped" badge: amount, percent, date, "as of" stamp, 0 RentCast calls | Pure `priceDrop(events, now)` over `historyEvents` output (section "Episode logic"); `Listing.history` is already on every mapped row and on the shortlist snapshot; wiring points in "Integration points" |
| RENT-10 | "No longer listed" with evidence and date, only on stored evidence | Pure `delistedEvidence(row, events)` (reuses `listingStatus` for the status half); wiring on shortlist card and detail header only |
| RENT-11 (PROPOSED, new) | Saved-search counts of price drops and no-longer-listed since last visit | Section "Saved-search counts"; zero-call data source is the cached search rows plus shortlist; wording proposed there |
| AGT-08 | Export one or all open tasks to .ics, all-day, re-import updates | Core `agent/ics.ts` serializer, UID and ordering design in "Re-import behaviour" |
| AGT-09 | Preview before download; contact details opt-in | Preview dialog, opt-in box, "Calendar file" design |
</phase_requirements>

## Summary

Both halves are derivations over data the app already stores, and nothing here needs a table, a migration, a fixture edit or a new dependency. The renter half is two pure functions in `packages/core/src/renter` (a drop rule and a delisted-evidence rule) fed by `historyEvents`, plus small Svelte wiring on three existing components. The agent half is one pure serializer in `packages/core/src/agent` plus a preview dialog on `TodayQueue`. Every file the planner needs already exists; the new files are small and additive.

Four findings change the plan versus the milestone research and the discussion. (1) The saved-search counts of D-07 and D-08 are mostly a wiring job: `NewSinceBadge` already has `priceChanged` and `gone` props and `SavedSearchRow` hard-codes both to 0 (`SavedSearchRow.svelte:61-63`). But the snapshot tables cannot supply the data: a snapshot item holds only price, status, removedDate and firstSeenAt, the previous snapshot is overwritten each check, and the search is Active-only. The only zero-call source of dated drop events is the cached search rows' `history` (already read by `cachedRows()` for the "new" count), and a "no longer listed" count from a saved search will be zero almost always, because an Active-only search never returns an off-market row and absence from a search is forbidden evidence. The owner should know this before approving D-07. (2) The existing `ListingStatusChip` already prints "No longer listed in RentCast" for any row with `status: Inactive` or a `removedDate`, on search cards, shortlist cards and the detail header, so RENT-10 is partly shipped; what is missing is the date, the hedge, the "as of" stamp and the history-based trigger. (3) The UID question has a clean answer: `Task.id` is a random UUID that never changes, and nothing in the app edits a task's title or due date after creation, so a stable UID is free; the open risk is only client behaviour on re-import, which no vendor documents (human UAT). (4) The milestone research put the serializer at `packages/core/src/crm/ics.ts`, which would not resolve: `@tran/core` exports `./agent/*` and `./renter/*` as single files but `crm/*` only through its barrel. Use `packages/core/src/agent/ics.ts`.

The 60 KB gate does not cover any route these components land on (`/renter/`, `/renter/listing/`, `/renter/shortlist/`, `/agent/today/`, `/agent/`). The gated routes are the marketing tools, audience, feedback, trust and extension pages, and they sit at 59.7 to 59.9 KB. The only risk is editing a shared module those pages import (notably `renter/format.ts` and `renter/dates.ts`, used by `/tools/affordability/`); put all new logic in new files.

**Primary recommendation:** Add `renter/price-badge.ts` and `agent/ics.ts` in core as pure, clock-free modules with table-driven tests; wire three renter components and `TodayQueue`/`TaskRow`; use `UID = <task.id>@tran-real-estate`, DTSTAMP and LAST-MODIFIED from the injected export time, and a SEQUENCE derived from that time in whole minutes so a re-export with a changed title or opt-in state counts as a newer revision; leave Google, Apple and Outlook re-import behaviour as three owner UAT rows.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Drop and delisted rules | Browser (pure core module) | - | No server exists; rules are pure functions in `@tran/core`, UI only renders results |
| Badge rendering | Browser (Svelte components) | - | Prerendered shells, data arrives after hydration from IndexedDB or the cache |
| Saved-search counts | Browser storage (Dexie cache via `gateway.peek`) | Core (pure counting) | Cache-only reads, zero RentCast calls |
| .ics serialization | Browser (pure core module) | - | String building only, no network |
| File download | Browser (blob URL plus `<a download>`) | - | Same mechanism as the CSV export and the backup; no CSP change |
| Contact link-back URL | Browser (`SITE_URL` constant plus `?id=`) | - | `SITE_URL` is a build-time constant; the link opens only on a device holding the contact data |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| (none new) | - | - | D-23 forbids a calendar library; badges use `@tran/core/renter/history`, `listing-status`, `format` already in the repo |

Existing pieces to reuse (all verified by reading the files):

| Piece | Where | Use |
|-------|-------|-----|
| `historyEvents`, `HistoryEvent` | `packages/core/src/renter/history.ts:43` | Newest-first event list with signed `change` on `rent-changed`, plus `delisted` and `relisted` kinds |
| `toRawHistory` | `apps/web/src/lib/features/renter/listing/history.ts:7` | `PriceEvent[]` to the date-keyed shape `historyEvents` reads |
| `listingStatus` | `packages/core/src/renter/listing-status.ts:15` | Gone = `status` Inactive (case-insensitive) or a `removedDate` |
| `utcDayDiff` | `packages/core/src/renter/dates.ts:9` | UTC calendar-day difference, NaN for an unparseable date |
| `formatRent`, `formatMonthDay` | `packages/core/src/renter/format.ts` | Money and "Dec 2" (UTC) |
| `addDays`, `isIsoDate` | `packages/core/src/crm/dates.ts:25,30` | Next-day DTEND for an all-day event, validated, no `Date` local parsing |
| `cleanText` | `packages/core/src/leads/normalize.ts:57` | Already strips hostile characters on write; the serializer must still sanitize (backup or CSV import can bypass) |
| `listOpenTasks`, `listContacts` | `storage/agent/tasks-repo.ts:149`, `contacts-repo.ts:173` | Live open tasks and contacts |
| `downloadText` | `features/agent/import/csv-export.ts:31` | Blob download; generalize with a MIME argument |
| `SITE_URL`, `canonicalPath` | `apps/web/src/lib/site.ts:7`, `lib/seo/paths.ts:7` | Absolute link-back |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-written serializer | `ical-generator`, `ics` | Forbidden by D-23 (supply-chain posture) |
| New `NewSinceBadge` count semantics | Reuse `priceChanged` slot | The slot's copy is "price changes" (rises included) and is pinned by `relative-time.test.ts:91-96` and `NewSinceBadge.browser.test.ts:30`; drops-only counts need their own line (see Saved-search counts) |

**Installation:** none. No package is added, so no registry or slopcheck step applies.

## Package Legitimacy Audit

No external packages are installed in this phase.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| (none) | - | - | - | - | - | - |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
RENTER (all reads are IndexedDB / cache; 0 RentCast calls)

 search cache (apiCache) --peek--> Listing[] (mapped, history: PriceEvent[]) --> ListingCard ----+
 shortlist snapshot (structuredClone of Listing) + peekListingById(newer) ---> ShortlistCard ----+--> toRawHistory
 detail resolve (shortlist | cache | sample) ---------------------------------> ListingHeader ---+       |
                                                                                                         v
                                                                              historyEvents (newest-first, kinds listed/rent-changed/delisted/relisted)
                                                                                      |                       |
                                                                         priceDrop(events, now)    delistedEvidence(row, events)
                                                                         null | {from,to,amount,    null | {on: day|null, basis}
                                                                              pct, on}                         |
                                                                                      |                       |
                                                  PriceDropBadge (+ "as of" from provenance.fetchedAt)   DelistedBadge (+ evidence line + hedge)
                                                  card, shortlist card, detail header                    shortlist card, detail header only

 saved search: SavedSearchRow.lastSeenAt (ms) --day--> countsSince(rows, lastSeenDay, filters, now)
    rows = cached search rows (peek) matching saved filters  U  shortlisted rows that are in the snapshot (newer of snapshot / peekListingById)
    --> { drops, delisted } --> SavedSearchRow line "N price drops, M no longer listed" (zero parts omitted)

AGENT (no network at all)

 Today (full) --click--> listOpenTasks() + listContacts()  --filter live, !sample, contact exists-->  eligible[]
     per-task button: eligible = [that task]            bulk button: eligible = all open
                         |
          buildIcs({ items, includeDetails, exportedAt, siteUrl })  (pure, core, no clock read)
                         |
          preview dialog: count + readable list + "Show file contents" (exact text) + opt-in box (unticked every time)
                         |
          Download --> downloadText(filename, text, 'text/calendar;charset=utf-8') --> user's calendar app imports it
```

### Recommended Project Structure
```
packages/core/src/
├── renter/price-badge.ts        # priceDrop(), delistedEvidence(), countsSince()  (new, pure)
├── renter/price-badge.test.ts
├── agent/ics.ts                 # buildIcs(), foldLine(), escapeText(), toDateValue() (new, pure)
└── agent/ics.test.ts            # incl. tiny strict line-structure validator + planted-violation controls
apps/web/src/lib/features/
├── shared/listings/PriceDropBadge.svelte      # chip + amount, percent, date, as-of
├── shared/listings/DelistedBadge.svelte       # chip + evidence line + hedge
├── shared/listings/SavedSearchRow.svelte      # + dropCount / delistedCount props (edit)
├── renter/search/ListingCard.svelte           # + PriceDropBadge in chips row (edit)
├── renter/shortlist/ShortlistCard.svelte      # + both badges, uses newer ?? row (edit)
├── renter/listing/ListingHeader.svelte        # + both badges (edit)
├── renter/saved/saved-searches.ts             # + dropCount, delistedCount on RenterSavedSearch (edit)
├── agent/tasks/CalendarExport.svelte          # bulk button + dialog (new)
├── agent/tasks/calendar-export.ts             # load rows, filter, build (new, node-testable)
├── agent/tasks/TodayQueue.svelte              # header button, passes per-task handler (edit)
├── agent/tasks/TaskRow.svelte                 # optional onexport prop, open tasks only (edit)
└── agent/import/csv-export.ts                 # downloadText gains a MIME argument (edit)
```
New core files are reachable as `@tran/core/renter/price-badge` and `@tran/core/agent/ics` with no `package.json` edit (`"./renter/*": "./src/renter/*.ts"`, `"./agent/*": "./src/agent/*.ts"`, `packages/core/package.json` exports). A file at `crm/ics.ts` would NOT resolve (the `./*` mapping is `./src/*/index.ts`, one segment only).

### Pattern 1: Episode logic as a pure function over `historyEvents`
**What:** `historyEvents` (`history.ts:43-77`) sorts the date-keyed history ascending, emits `listed` for the first key, `relisted` for the first key after any entry whose `removedDate` produced a `delisted` event, and `rent-changed` (signed `change`, only when both rents are known and differ and the entry is not a relist) otherwise; it returns newest-first with same-day events kept in causal order. A relist therefore never produces a `rent-changed`, which is exactly D-04.
**Algorithm (oldest-first walk of the reversed list):**
1. The current episode starts after the last `relisted` event, or at the start if none.
2. If a `delisted` event exists inside the current episode, the episode is over: return no drop (recommended, see Open Questions).
3. Take the LAST `rent-changed` event of the episode. If none, or `change >= 0`, return null (D-03: a later rise cancels).
4. `previous = rent - change`. Floor test in integers: `abs(change) * 100 >= previous` (1% inclusive, no float).
5. Window: `days = utcDayDiff(now, event.date)`; show when `0 <= days <= 30`. Day 30 shows, day 31 does not. A negative value (future date) hides the badge.
6. Return `{ from: previous, to: rent, amount: abs(change), percent: Math.round(abs(change) * 100 / previous), on: event.date }`. Because of the floor, a rounded percent is never below 1.
**Example (sketch):**
```typescript
// Source: derived from packages/core/src/renter/history.ts and renter/dates.ts (read this session)
import { historyEvents, type HistoryEvent, type RawHistory } from './history.js';
import { utcDayDiff } from './dates.js';

export const DROP_FLOOR_PCT = 1;
export const DROP_WINDOW_DAYS = 30;

export function priceDrop(events: readonly HistoryEvent[], now: Date) {
	const oldest = [...events].reverse();
	const start = oldest.map((e) => e.kind).lastIndexOf('relisted') + 1; // 0 when none
	const episode = oldest.slice(start);
	if (episode.some((e) => e.kind === 'delisted')) return null;
	const last = [...episode].reverse().find((e) => e.kind === 'rent-changed');
	if (!last || last.rent === null || last.change === null || last.change >= 0) return null;
	const from = last.rent - last.change;
	const amount = -last.change;
	if (amount * 100 < from) return null;
	const days = utcDayDiff(now, last.date);
	if (!(days >= 0 && days <= DROP_WINDOW_DAYS)) return null;
	return { from, to: last.rent, amount, percent: Math.round((amount * 100) / from), on: last.date };
}
```
**Time zones:** the renter side compares by UTC calendar day (`utcDayDiff`, `format.ts` formats with `timeZone: 'UTC'`); history keys are RentCast dates. The agent side is the opposite: LOCAL calendar dates (`features/agent/dates.ts`, "a YYYY-MM-DD string is never handed to the Date constructor"). Do not mix them: the badge uses UTC, the calendar file uses the task's local date string verbatim.

### Pattern 2: "No longer listed" evidence (D-19, RENT-10)
**Trigger:** `listingStatus(row, now).kind === 'gone'` (stored `Inactive` status or a `removedDate`) OR the current episode ends in a `delisted` event with no later `relisted`. Never from absence in a search; `diffSnapshots().gone` and `unknown` must not feed this.
**Date:** `row.removedDate` day, else the latest `delisted` event date, else null (an Inactive row with no date: say "Marked inactive" with no date, do not borrow `lastSeenDate`).
**Copy:** `Delisted Nov 30 (as of Dec 2). It may have been rented or withdrawn.` with the as-of from `provenance.fetchedAt` (the `formatMonthDay(new Date(ms).toISOString())` pattern already used at `ShortlistCard.svelte:112-114`). Undated variant: `Marked inactive by RentCast (as of Dec 2). It may have been rented or withdrawn.` Never "Rented", never "taken", nothing about who. Renter banned list forbids "is available", "still available", "available now"; none are needed.
**Component:** one `DelistedBadge.svelte` (chip anatomy copied from `ListingStatusChip`, `CircleSlash` icon, text "No longer listed", then the evidence `<p>`). In `ShortlistCard` and `ListingHeader` render it instead of `ListingStatusChip` when evidence is non-null (`{#if evidence}<DelistedBadge/>{:else}<ListingStatusChip/>{/if}`), so the card does not carry two gone chips. `ListingCard` (search) keeps `ListingStatusChip` untouched per D-06.

### Pattern 3: Calendar file as a pure builder with injected time
`buildIcs({ items, includeDetails, exportedAt, siteUrl })` where `items` are pre-joined `{ task, contact }`. No `Date.now()` inside (determinism for tests), no `Date` construction from date-only strings (use `addDays` and string slicing; `exportedAt` is an ISO string converted by regex to `YYYYMMDDTHHMMSSZ`).

Per VEVENT: `UID`, `DTSTAMP`, `LAST-MODIFIED`, `SEQUENCE`, `DTSTART;VALUE=DATE`, `DTEND;VALUE=DATE` (next day), `SUMMARY`, `DESCRIPTION`, `TRANSP:TRANSPARENT`. VCALENDAR: `VERSION:2.0`, `PRODID:-//Tran Real Estate Tools//Follow-ups//EN`, `CALSCALE:GREGORIAN`; no `METHOD` (D-20), no `ORGANIZER`/`ATTENDEE`/`VALARM`/`RRULE`. Output ends with CRLF after `END:VCALENDAR`. No BOM (the CSV adds one; an `.ics` must start with `BEGIN:VCALENDAR`).

DESCRIPTION is built as lines then escaped as one TEXT value (real newlines become the two characters `\n`): the contact link first (`{SITE_URL}/agent/contact/?id={encodeURIComponent(contact.id)}`), then, only when opted in, `Phone: ...` and `Email: ...` (skip empty fields). Contact notes are never written (D-13). Add an explicit sentence in the notes that the link opens only in the browser that holds the contact (the id is local).

### Anti-Patterns to Avoid
- **Counting `diffSnapshots().gone` as "no longer listed":** it is absence from an Active-only search; RENT-10 forbids it.
- **Reusing `priceChanged` as "price drops":** the shared copy says "price changes" and includes rises.
- **Putting new code into `renter/format.ts` or `renter/dates.ts`:** `/tools/affordability/` imports them and sits at 59.7 to 59.9 KB of 60 (`docs/LAUNCH-AUDIT.md:160-190`).
- **`new Date('2026-12-15')` for task dates:** UTC midnight shows the previous day west of Greenwich; the agent code parses components by hand.
- **Floating-point percent test:** use `amount * 100 >= previous`.
- **`{@html}` in the preview dialog:** task titles and names are untrusted text; render with normal interpolation.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Event ordering, relist detection | A second history walker | `historyEvents` | Already handles same-day order, relist-not-a-change, null prices |
| Gone detection | A second status test | `listingStatus` | One definition shared with the chip |
| Next-day date for DTEND | `new Date(ymd)` arithmetic | `addDays` from `@tran/core/crm` | UTC-safe, validated, handles month and year rollover |
| Blob download | A new `createObjectURL` copy | `downloadText` (generalized) | Three copies already exist (`csv-export.ts:31`, `storage/backup.ts:99`, logo pipeline); do not add a fourth |
| Calendar library | `ical-generator` and similar | The ~60-line serializer | D-23; the format subset needed is tiny |
| Preview dialog chrome | Custom modal | `#lib/components/ui/dialog` + `Checkbox` | Same primitives `QuickAddDialog` uses |

**Key insight:** the risky parts (folding on UTF-8 byte boundaries, escaping, injection) are small and fully testable; the risky parts of re-import are client behaviour and cannot be tested at all without real clients.

## Runtime State Inventory

Not a rename or migration phase. Omitted. (No stored data changes shape: no table, no field, no key, no backup format change; the new Svelte components and core modules are additive.)

## Common Pitfalls

### Pitfall 1: The saved-search "no longer listed" count is nearly always zero
**What goes wrong:** the owner expects a live count and sees none.
**Why it happens:** search requests `status=Active` (`requests.ts:16-26`; sample fetch defaults the same at `fixture-fetch.ts:296-297`), so cached search rows are never off-market; the snapshot is overwritten per check and drops absent items from view; absence is forbidden evidence.
**How to avoid:** compute the delisted count only from rows that carry stored evidence (shortlisted listings in this search's snapshot, via the newer of snapshot and `peekListingById`, plus any cached row that is gone). Omit the part when zero, as `detailText` already does. Tell the owner in the open questions.
**Warning signs:** a test that passes only by feeding an Inactive row through the search path.

### Pitfall 2: Snapshot data cannot date a drop
**What goes wrong:** using `prev.price !== now.price` from `diffSnapshots` counts rises and cannot say when.
**Why it happens:** `SnapshotItem` is `{ price, status, removedDate, firstSeenAt }` only (`data/tables.ts:60-65`); `scheduler.ts:197-200` overwrites the snapshot and returns only a `newListings` number.
**How to avoid:** date events from `history` on cached rows; use the snapshot only for membership (which ids belong to this search).

### Pitfall 3: History may be absent on live payloads (unverified assumption)
**What goes wrong:** assumption that live RentCast search rows carry `history` is unverified (`SUMMARY.md` gaps; only fixtures carry it).
**Why it happens:** `schemas.ts:72` marks `history` `nullish`; `mappers.ts:60-72` turns absent into `[]`.
**How to avoid:** the code already degrades safely: `history: []` gives `toRawHistory([]) = {}` gives `historyEvents = []` gives `priceDrop = null` and no evidence from history, so no badge and no claim. Prove it with (a) a core unit case with empty events, (b) a component SSR case with `history: []`, and (c) one live-mode e2e row whose payload has no `history` key (the mock helper `rentcastFixtures()` returns mutable rows). The badge must also not render a "no drops" claim (CONTEXT specifics).

### Pitfall 4: Shortlist rows may lack `history`
**What goes wrong:** `ShortlistCard` reads `item.listing as Partial<Listing>`; an older or hand-built snapshot may have no `history` (`records.ts:42-50` is a `looseObject`).
**How to avoid:** `toRawHistory(row.history ?? [])`, and prefer `newer?.listing ?? row` for the history, matching how `statusRow` already prefers the newer cached row (`ShortlistCard.svelte:119-123`).

### Pitfall 5: Re-import update depends on SEQUENCE and DTSTAMP, not just UID
**What goes wrong:** a changed title or a ticked opt-in box does not appear after re-importing.
**Why it happens:** Outlook documents DTSTAMP as the tie-breaker for equal UID and SEQUENCE ([MS-STANOICAL] section 5.3); secondary sources say Google applies an update only when SEQUENCE is higher.
**How to avoid:** make SEQUENCE and DTSTAMP rise with every export (see Re-import behaviour).

### Pitfall 6: Content-line injection through names and titles
**What goes wrong:** a task title or contact name containing CR, LF, U+2028, U+2029, U+0085 or other control characters adds properties or events; a long CJK or emoji name folds mid-character.
**How to avoid:** strip control characters and line-break code points from every value first, escape second, fold last, and fold by UTF-8 byte count (a continuation line is one space plus at most 74 octets). Add planted-violation controls so the validator is shown to fail.

### Pitfall 7: Sample mode breaks the "as of" meaning
**What goes wrong:** sample provenance `fetchedAt` is the load time (`gateway.ts:402`), so "as of Dec 2" would be meaningless for fixture rows.
**How to avoid:** show the as-of stamp for `provenance.source === 'rentcast'` only; sample rows already carry the Sample chip (`ListingCard.svelte:184-186`). Flagged for confirmation (A2).

### Pitfall 8: Agent copy contains the word "sync" in code or comments
**What goes wrong:** `pnpm banned` fails. `AGENT_BANNED` matches `sync`, `syncs`, `synced`, `syncing` as whole words in `.svelte`, `.ts`, `.js`, `.md` under `routes/(app)/agent/`, `routes/(public)/`, `features/agent/` and `lib/leads/` (`banned-terms-rules.mjs:117-131`); test files are excluded, `packages/core` is not scanned. `SyncableFields` and `Syncable` do not match (no word boundary after `sync`).
**How to avoid:** keep comments in `features/agent` free of those words too.

## Code Examples

### Line folding on UTF-8 byte boundaries
```typescript
// Source: RFC 5545 section 3.1 (fetched this session): lines SHOULD NOT exceed 75 octets,
// excluding the CRLF; a fold is CRLF plus one space; never split a multi-octet character.
const enc = new TextEncoder();

export function foldLine(line: string): string {
	if (enc.encode(line).length <= 75) return line;
	const out: string[] = [];
	let cur = '';
	let bytes = 0;
	let limit = 75; // first line 75, continuation lines 74 (they start with one space)
	for (const ch of line) {
		const n = enc.encode(ch).length;
		if (bytes + n > limit) {
			out.push(cur);
			cur = '';
			bytes = 0;
			limit = 74;
		}
		cur += ch;
		bytes += n;
	}
	out.push(cur);
	return out.join('\r\n ');
}
```
(`for...of` iterates code points, so surrogate pairs stay whole.)

### TEXT escaping and sanitizing
```typescript
// Source: RFC 5545 section 3.3.11 (fetched this session): escape \ , ; and write a line break as \n.
// A colon is NOT escaped.
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F\u0085\u2028\u2029]/g; // keeps TAB
export const oneLine = (s: string) => s.replace(/[\r\n\u0085\u2028\u2029]+/g, ' ').replace(CONTROL, '');
export const escapeText = (s: string) =>
	s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
// SUMMARY = escapeText(oneLine(title))   DESCRIPTION = escapeText(lines.map(oneLine).join('\n'))
```

### All-day dates, no `Date` parsing
```typescript
import { addDays, isIsoDate } from '@tran/core/crm';
const compact = (ymd: string) => ymd.replaceAll('-', '');
// DTSTART;VALUE=DATE:20261210   DTEND;VALUE=DATE:20261211  (non-inclusive end: RFC 5545 section 3.6.1)
const start = compact(task.dueDate);
const end = compact(addDays(task.dueDate, 1));
// export time: '2026-12-10T14:03:22.123Z' -> '20261210T140322Z'
const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '');
```

### Re-import behaviour: recommended fields
```
UID:<task.id>@tran-real-estate
DTSTAMP:<exportedAt>          (RFC 5545 section 3.8.7.2: with no METHOD it is the time the information was last revised)
LAST-MODIFIED:<exportedAt>
SEQUENCE:<Math.floor(Date.parse(exportedAt) / 60000)>   (minutes since 1970, about 29.7 million, always rising)
```

## Re-import behaviour (D-20, D-23, research item 3)

**What a Task carries.** `Task extends SyncableFields` (`agent/types.ts:157-165`; `syncable.ts:13-21`): `id` (random UUID from `crypto.randomUUID()`, `tasks-repo.ts:61-65`), `ownerId`, `createdAt`, `updatedAt` (ISO UTC strings), optional `deletedAt`, `schemaVersion`, plus `contactId`, `title`, `dueDate`, `status`, `doneAt`, `sample`. There is no revision counter and no note field (confirmed). Nothing edits `title` or `dueDate` after creation (`tasks-repo.ts` has add, complete, reopen, delete, restore only; the only other writers of `dueDate` are the sample fixture and backup import), so the id is a perfectly stable UID source and a task's own content never changes. What can change between two exports: the contact's name (in SUMMARY), the opt-in box (DESCRIPTION), and `updatedAt` after reopen or restore.

**What RFC 5545 requires** (fetched this session, HIGH):
- UID: "the persistent, globally unique identifier for the calendar component" (3.8.4.7). `<task.id>@tran-real-estate` satisfies it; the constant namespace avoids tying the UID to the host, which can change at a custom-domain cutover (PITFALLS 18).
- DTSTAMP and UID are REQUIRED in a VEVENT; DTSTART is required when no METHOD is present (3.6.1). An iCalendar object MUST have PRODID and VERSION (3.6).
- With no METHOD, DTSTAMP is the date and time the information was last revised (3.8.7.2).
- SEQUENCE starts at 0 and is incremented by the Organizer on each significant revision (3.8.7.4). There is no Organizer here, so using it as a revision counter is a pragmatic reading, not a literal one.
- DTEND is non-inclusive (3.6.1); its value type must match DTSTART (3.8.2.2).
- Folding: 75 octets excluding CRLF, fold = CRLF plus one space/tab (3.1). TEXT escaping: backslash, comma, semicolon, line break as `\n`, never colon (3.3.11).

**What clients do on re-import: no vendor documents it.**
| Client | What was found | Confidence |
|--------|----------------|------------|
| Outlook | Microsoft's Outlook standards document says that on import Outlook uses DTSTAMP as the tie-breaker for items with the same UID and SEQUENCE ([MS-STANOICAL] RFC5546 section 5.3, learn.microsoft.com, updated 2024-08). Says nothing about whether a plain file import updates or duplicates. | MEDIUM for the tie-break rule, LOW for end-to-end behaviour |
| Google Calendar | No official statement found. One vendor blog and forum threads say an update applies only for a matching UID with a higher SEQUENCE; changing the UID produces duplicates. Google's `events.import` API reference does not describe matching. | LOW |
| Apple Calendar | No official statement found. Apple developer forum and community threads report inconsistent results, including a predefined UID being replaced and events not updating; a Mac guide says a second import can move an event or drop notes. | LOW |

Consequence: a stable UID plus a rising SEQUENCE and DTSTAMP is the best available contract and is what the file will contain; whether each client then updates in place cannot be established without importing a real file into each. That is three human UAT rows (see Validation Architecture). The UI must promise only "Importing the same file again updates these events in most calendar apps", and say that deleting a task here does not delete the calendar copy (FEATURES section 4).

**Why SEQUENCE is derived from export time rather than fixed at 0.** With content immutable, `SEQUENCE:0` and `DTSTAMP = task.updatedAt` would give byte-identical re-exports, which is tidy but leaves a changed SUMMARY or a newly ticked opt-in invisible to clients that require a higher SEQUENCE. Minutes since the epoch needs no stored counter, fits in 32 bits for decades, and two exports inside the same minute fall to the DTSTAMP tie-breaker. The accepted cost: a re-import overwrites any edit the agent made to that event in their calendar (that is what "update" means) and a re-export with no change still bumps SEQUENCE (harmless).

## Contact link-back (D-13, research item 2)

- Contact route: `/agent/contact/?id=<contactId>`. The page is prerendered with no params and reads `new URLSearchParams(location.search).get('id')` after hydration (`routes/(app)/agent/contact/+page.svelte:41`). In-app links are built as `resolve('agent/contact/') + '?id=' + encodeURIComponent(contact.id)` (`TaskRow.svelte:42`, `ContactCard.svelte:29`, `ContactsTable.svelte:26`).
- Absolute URL: `SITE_URL` from `#lib/site.ts:7` (validated origin plus base path, for example `https://wolfwdavid.github.io/tran_real_estate`; the comment there forbids building absolute URLs from `$app/paths` or `page.url`) plus the path. Do not use `canonicalPath` unless you need route-group stripping: the path is the fixed string `/agent/contact/`. Result: `${SITE_URL.replace(/\/$/, '')}/agent/contact/?id=${encodeURIComponent(contact.id)}`.
- Pass `siteUrl` into the pure builder as an argument so core stays free of build-time globals. `SITE_URL` is a Vite `define`, so it works in the node Vitest project (`vite.config.ts` top-level `define`, comment at lines 81-82).
- The link carries only a UUID. It opens the contact only in the browser profile that stores it; say so in the notes text and the preview.

## Saved-search counts (D-07 and D-08, research item 1)

**How "N new since last visit" works today.**
- Visit stamp: `SavedSearchRow.lastSeenAt` (epoch ms, `data/tables.ts:50-58`), set to now on create (`saved-search-repo.ts:35,80`) and by `markSeen` when the renter opens the results (`saved-search-repo.ts:127`, called from `openForResults`, `saved-searches.ts:264-280`; the new-ids set is read BEFORE marking seen).
- Snapshot: `SearchSnapshotRow.items: Record<id, { price, status, removedDate, firstSeenAt }>` plus `takenAt` and `truncated` (`tables.ts:60-76`). `buildSnapshot` assigns `firstSeenAt` (`alerts/diff.ts:44-59`); the scheduler overwrites the snapshot on each due check (`scheduler.ts:197-200`).
- Count: `newIdsFor` (`saved-searches.ts:136-146`) calls `filteredNewIds` (`renter/new-since.ts:27-43`): ids whose `firstSeenAt > lastSeenAt`, Active, not removed, and still matching the saved filters, using the cached row from `cachedRows()` (`gateway.peek(searchRequest(location))`, `saved-searches.ts:129-134`, which returns cached data regardless of TTL and never spends, `gateway.ts:341-348`).
- Display: `SavedSearchRow.svelte:60-66` renders `NewSinceBadge` with `priceChanged={0} gone={0}` hard-coded. `NewSinceBadge` and `detailText` already format "{p} price changes, {g} no longer listed" (`copy/provenance.ts:51-65`) but that is dead wiring for the renter row today. `BuyBoxCard` (investor) also uses `NewSinceBadge`.

**What data exists to count drop and delisted events dated after the last visit, at 0 calls.**
| Need | Available? | Source |
|------|-----------|--------|
| Dated drop events | Yes, if the cached rows carry `history` | `cachedRows()` result: `Listing[]` with `history: PriceEvent[]`; run `priceDrop`-style logic with a "dated after last visit" test instead of the 30-day window |
| Which listings belong to the search | Yes | `snapshot.items` keys, plus the saved filters (`matchRental`) so the count never includes a row the list hides |
| Dated delisted events | Only for rows that carry evidence | Cached search rows are Active-only so they almost never do; shortlisted rows (snapshot plus `peekListingById`) can |
| Previous price | No | The prior snapshot is overwritten; do not rely on `diffSnapshots().priceChanged` (it also counts rises and is not persisted) |
| Delisted from absence | Forbidden | `diffSnapshots().gone` and `.unknown` are absence; RENT-10 and D-19 exclude them |

**Rules to implement (pure, in `price-badge.ts`):** `countsSince(rows, lastSeenAt, filters, now)` where the visit day is `new Date(lastSeenAt).toISOString().slice(0, 10)` (UTC, same convention as the badges) and an event counts when `event.date > visitDay` (strictly after the visit day: a same-day event could have been recorded before or after the visit, and counting it risks an overclaim; this is a conservative choice to confirm). The drop test is the same as the badge minus the 30-day window; a never-visited search (`lastSeenAt === null`) counts 0, matching `filteredNewIds`. Delisted counts a row only when `delistedEvidence` is non-null and its date is after the visit day; an undated evidence row does not count (it cannot be shown to be after the visit).

**Where to compute:** inside `createRenterSavedSearches.listRenter()` next to `newIdsFor`, reusing the same `cachedRows()` map (one peek per search, not two), then add `dropCount` and `delistedCount` to `RenterSavedSearch` and pass them through `SavedSearchesSection.svelte:104-113` to `SavedSearchRow`. Shortlist rows come from the existing shortlist repo (renter portal, same feature folder). If the planner wants a smaller phase, the delisted half can be cut: it will read as zero in practice (Pitfall 1).

**Display:** do not reuse `priceChanged` (copy says "price changes"). Add one line under `NewSinceBadge` in `SavedSearchRow`: `{n} price drops` and `{m} no longer listed`, comma-joined, zero parts omitted, singular for 1; extend `copy/provenance.ts` with a small formatter and a test beside `relative-time.test.ts:91-96`. Leave `detailText` and its tests unchanged. Announce nothing (static text). Sample source: the row already forces `newCount` to 0 for sample (`SavedSearchRow.svelte:61`); counts for sample-source searches should follow the same rule.

**Requirement line to add (D-07 asks for traceability):**
> **RENT-11**: Renter sees, on each saved search, how many listings had a price drop and how many were recorded as no longer listed since their last visit, using the same rules as RENT-09 and RENT-10, at 0 RentCast calls

Add it under "### Renter" in `.planning/REQUIREMENTS.md`, add `| RENT-11 | Phase 23 | Pending |` to the traceability table, and change the coverage block from 21 to 22 total and mapped. Update ROADMAP.md Phase 23 `Requirements:` to `RENT-09, RENT-10, RENT-11, AGT-08, AGT-09`. (`gsd-tools` roadmap writes tick stray plan lines; diff ROADMAP.md after, per `tasks/lessons.md` 2026-10-07.)

## Integration points (research items 5 and 7)

| File | Change | Notes |
|------|--------|-------|
| `renter/search/ListingCard.svelte:104-105,182-198` | Add `PriceDropBadge`; extend `hasChips` | `row.history` is present; `provenance` prop supplies the as-of |
| `renter/shortlist/ShortlistCard.svelte:119-126,194-205` | Compute events from `newer?.listing ?? row`; render `DelistedBadge` instead of the chip when evidence exists; add `PriceDropBadge` | Existing `rentChange` line (snapshot vs newer price) stays; it is a different signal |
| `renter/listing/ListingHeader.svelte:43-50` | Add both badges to the chips row | Props already include `row`, `provenance`, `now` |
| `shared/listings/SavedSearchRow.svelte:12-66` | New `dropCount`, `delistedCount` props and a line | Shared folder is in `RENTER_SCOPES`; no portal imports |
| `ShortlistBoard.svelte`, `ResultsList.svelte`, map `SelectedListingPreview.svelte` | None required; `SelectedListingPreview` reuses `ListingCard` and inherits the badge | Check the map preview still fits (`compact` mode) |

**Absent history, what the code does and the test that proves it.** Mapper: `history(r.history)` returns `[]` for a missing or non-object value (`mappers.ts:60-72`). Component: `toRawHistory([])` returns `{}`, `historyEvents({})` returns `[]`, `priceDrop([])` returns null, evidence from history is null. The badge components render nothing (no placeholder, no "no price drops"). Tests: core `priceDrop([], now) === null` and `delistedEvidence(rowWithoutHistory, []) === null` for an Active row; an SSR render (the `shared-listings.test.ts` pattern, `render` from `svelte/server`) of `ListingCard`/`PriceDropBadge` with `history: []` asserting no `data-price-drop` marker; one Playwright live-mode case that strips `history` from a mocked row via `rentcastFixtures()` and asserts the card renders with no badge and `rentcastCalls(net)` unchanged (`support/network`).

**0 RentCast calls.** Nothing new touches the gateway except `peek`/`peekListingById`, which are cache reads. Keep `$effect` free of `gateway.get` (ESLint rule at `eslint.config.js:30-31`). The e2e proof pattern is `rentcastCalls(net)` equal to the pre-view count (`renter-harness.spec.ts:143`).

## Download boundary (research item 4)

The AI-04 "exits" rule is about AI output only. `lib/ai/exits.ts` header: "The ONLY exit implementations for AI output"; `no-auto-send.test.ts:232-238` asserts `navigator.clipboard` and `mailto:` appear in exactly one `lib/ai` production file, and the import-graph layers prove `lib/ai` cannot reach `lib/leads` or web3forms. A blob download of a task file lives in `features/agent`, is not AI output, and is not reachable from `lib/ai`, so it is not an exit and needs no change to that test or the ESLint `lib/ai` block. (The milestone research left this open; this closes it.) Keep it that way: do not import the calendar module from anything under `lib/ai`.

Where `downloadText` should live: generalize in place. Change `csv-export.ts:31` to `downloadText(filename, text, mime = 'text/csv;charset=utf-8')`, keep both existing call sites (`CsvExportButton.svelte:30`, any test) green, and import it from `../import/csv-export` in the calendar module. Moving it is churn: the agent portal may import only `features/agent` and `features/shared` (`eslint.config.js` per-portal block), and shared may not import portals, so a new shared home would also be allowed, but nothing needs it. For the `.ics` pass `text/calendar;charset=utf-8`, filename `tran-followups-YYYY-MM-DD.ics` (`todayLocal()`), no BOM. Blob URL downloads need no CSP change (CSV and backup already do this; `assert-csp.mjs` unchanged). iOS Safari may open the blob in a viewer instead of saving; that is a human UAT row.

## Budget and gates (research item 7)

| Gate | Finding | Action |
|------|---------|--------|
| 60 KB route cap | `assert-budget.mjs:18-26`: HARD = `tools/`, `tools/<slug>/`, `for-*/`, `feedback/`, `trust/`, `extension/`; REPORT = `/` and `legal/*`. No `(app)` route is gated. Current gated sizes: tools 59.7 to 59.9 KB, audience pages 56.7 to 56.8, feedback 55.8, tools hub 52.3, landing 59.4 (`docs/LAUNCH-AUDIT.md:160-190`; recorded 2026-11-16, re-measure before relying on it) | Marketing routes cannot import features or storage (`MARKETING_FORBIDDEN`), so risk is only via shared core modules. Do not edit `renter/format.ts`, `renter/dates.ts`; new logic goes in new files. Still run `pnpm build:root && pnpm budget:assert` once at the end of the phase; do not re-measure per task |
| Banned terms | `RENTER_SCOPES` (`routes/(app)/renter/`, `features/renter/`, `features/shared/listings/`) add: "is available", "still available", "available now", overpriced, underpriced, good deal, bargain, market value, fair market value, valuation report, appraised. `AGENT_SCOPES` add: sync (all inflections), inbox connection, automatically sends, sms/text consent, auto-reply. Global list (guarantee, appraisal, testimonial, star glyphs, etc.) applies to all of `features/*` | New copy "Price dropped", "No longer listed", "may have been rented or withdrawn", "Download a calendar file (.ics)", "Your calendar app imports it" all pass. `packages/core` is not scanned but keep it clean. Run `pnpm banned` after writing copy |
| UI class guard | `scripts/lib/ui-class-rules.mjs` SCOPE is only `apps/web/src/lib/components/ui` | Does not apply unless a shadcn primitive is edited; the plan should not edit one. In feature components use Phase 2 tokens (`bg-surface`, `bg-accent-surface`, `text-foreground`) like `ListingStatusChip` |
| ESLint boundaries | Agent portal may not import renter or the data gateway (`AGENT_NO_GATEWAY`); shared may not import portals; `(public)` routes import neither | Calendar code reads `#lib/storage/agent/*` only; no cross-portal import |
| Test lanes | `scripts/lib/test-lane-rules.mjs`: no elapsed-time reads, no raised timeouts without a `measured` comment, no retries | New tests use no timers; fast-check is available in core (`fast-check 4.11.0`) |
| Hydration | Interacting e2e specs gate on `expectHydrated(page)` (`helpers/hydration.ts`) | Every new Playwright test starts with it |
| Route drift, CSP, SEO | No new route | `routes-drift.spec.ts`, `assert-csp.mjs`, sitemap unchanged |
| Doc wording | The repo's docs never mention AI assistants | Keep summaries and comments neutral |

**Which test lanes new tests join.** Core node project (`packages/core`, `src/**/*.test.ts`): `price-badge.test.ts`, `ics.test.ts`. Web node project (`apps/web`, `src/**/*.test.ts`, SSR via `svelte/server` like `shared-listings.test.ts`): copy and wiring structure, `calendar-export.test.ts`. Web browser project (`*.browser.test.ts`, real Chromium, awaited `render`, `toMatchTextContent`): the preview dialog (axe, focus, toggle). Playwright root and sub projects: one renter spec, one agent spec.

## Existing-sample coverage (for e2e and unit fixtures)

Sample mode rebases fixture dates to now (`fixture-fetch.ts` `rebaseFixtures`; the live-mode mocks rebase too, `rentcast-mocks.ts:5`). Computed against the anchor `2026-10-01` (`fixtures/meta.json`) with the proposed rule (checked by script this session):
- Badge today (in window and at least 1%): `SAMPLE-70201-R027` (4 days, 4.55%), `SAMPLE-70204-R032` (5 days, 6.50%), `SAMPLE-74201-R017` (6 days, 3.28%, this is the detail fixture used by `renter-shortlist.spec.ts`), `SAMPLE-85806-R052` (20 days), `SAMPLE-85801-R057` (3 days), `SAMPLE-85801-R047` (26 days).
- Drop outside window: `SAMPLE-74203-R012` (72 days), `SAMPLE-70201-R037` (60), `SAMPLE-74201-R007` (69).
- Relist at a lower rent (must show nothing, D-04): `SAMPLE-70204-R024`, `SAMPLE-74203-R010`, `SAMPLE-85801-R059`, `SAMPLE-85801-R045` (history has a `removedDate` on the first entry, then a later entry at a lower rent).
- Gone rows (status Inactive, root `removedDate` set, history without a `removedDate` key): `SAMPLE-74203-R020`, `SAMPLE-85806-R058`, `SAMPLE-70201-R039`. They are excluded from the sample search (Active default) but open on the detail page by id and can be shortlisted, so they are the e2e fixtures for "No longer listed". Note this is the root-`removedDate` path, not the history-delisted path; the history path needs a unit fixture only.
No fixture edit is needed (`gen-fixtures.mjs --check` pins the file).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Milestone research: `likelyRentedBadge`, 14-day window, `crm/ics.ts` | "No longer listed" with evidence and hedge, 30-day window, `agent/ics.ts` | Discussion 2026-12-10 and this research | Wording and file paths in `ARCHITECTURE.md` section 1 and 4 are superseded by this document |
| `NewSinceBadge` `priceChanged`/`gone` slots | Own drop/delisted line | This phase | Keeps investor `BuyBoxCard` and its pinned copy untouched |

**Deprecated/outdated:** the "portal routes are not budget-gated" statement in `ARCHITECTURE.md` is confirmed and still true; the `crm/ics.ts` path is wrong for the package exports.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Google Calendar, Apple Calendar and Outlook update an existing event when a re-imported file has the same UID and a higher SEQUENCE/DTSTAMP | Re-import behaviour | Duplicates on re-import; mitigated by honest UI wording and three UAT rows. Not verifiable without real imports |
| A2 | The "as of" stamp should be omitted for sample-source rows (the Sample chip carries provenance) | Pitfall 7 | Owner may want the stamp on every badge per D-18; trivial to flip |
| A3 | `SEQUENCE` as minutes-since-epoch is accepted by all three clients (integer, no upper bound in practice) | Re-import behaviour | A client may reject very large SEQUENCE values; fallback is a smaller counter, e.g. minutes since 2026-01-01 |
| A4 | `TRANSP:TRANSPARENT` keeps all-day follow-ups from showing the agent as busy | Pattern 3 | Cosmetic; drop the line if any client misreads it |
| A5 | A drop badge should be suppressed when the current episode ended in a delisting | Pattern 1, Open Questions | Owner might prefer showing the drop on a now-delisted listing; one-line change |
| A6 | Live RentCast search payloads carry per-listing `history` (inherited, still unverified) | Pitfall 3 | Badges never appear on live search results; shortlist and by-id rows carry history from the by-id fetch only if it is present there too. Behaviour is safe (no badge), value is reduced |
| A7 | Strictly-after-the-visit-day is the right "since last visit" comparison for day-granular events | Saved-search counts | A same-day drop is not counted; under-count rather than overclaim |

## Open Questions

1. **Is the saved-search "no longer listed" count worth building?**
   - What we know: the zero-call evidence is only shortlisted rows (and the rare cached gone row); a typical saved search will show 0 and the part is omitted.
   - What's unclear: whether the owner still wants it given that.
   - Recommendation: keep D-07 as written but implement the delisted half over shortlisted listings in the search's snapshot, and tell the owner it will rarely appear; if the planner wants a smaller phase, cut the delisted half and keep drops.
2. **Day 30 inclusive?** D-02 says "30 days from the drop date". Recommendation: `days <= 30` shows; day 31 hides. Test both boundaries.
3. **Drop badge on a now-delisted listing.** Recommendation: suppress it (the episode is over and "No longer listed" is the honest signal). Needs a one-line owner confirmation.
4. **Event title shape.** D-16 offers "Follow up: Dana Lee" or the task title with the name. Task titles are the agent's own text ("Call about financing pre-approval"). Recommendation: `{task.title} ({contact.name})`.
5. **Requirement RENT-11 wording** above needs owner approval before it is written into REQUIREMENTS.md.
6. **Sample-source as-of stamp** (A2): confirm omission.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node, pnpm, Vitest, Playwright | tests and build | Present in the repo toolchain (not re-probed; low-memory machine) | repo pins | - |
| Real Google, Apple and Outlook calendars | Re-import UAT | Owner-gated | - | None; this is the human UAT row |
| iOS Safari and Android device | Download behaviour | Owner-gated | - | None; human UAT row |

**Missing dependencies with no fallback:** real calendar clients and devices (UAT only; they do not block planning or execution).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (core node, web node, web browser/Chromium) and Playwright 1.65.1 with `@axe-core/playwright` 4.14.1 |
| Config file | `vitest.config.ts` (projects), `packages/core/vitest.config.ts`, `apps/web/vite.config.ts` (`test` block), `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.ts` (projects `root`, `sub`, `configured`) |
| Quick run command | `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts packages/core/src/agent/ics.test.ts --maxWorkers=2` |
| Full suite command | `pnpm test:unit`, then `pnpm build:root && pnpm budget:assert && pnpm csp:assert && pnpm seo:assert && pnpm banned`, then the Playwright root project for the two new specs (do NOT run the whole suite on this machine) |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RENT-09 | Latest decrease in current episode only; rise after drop gives null; relist at lower rent gives null; 1% boundary (exactly 1% shows, 0.99% hides); day 30 shows, day 31 hides, future date hides; delisted episode gives null; empty events give null | unit (table-driven) | `pnpm exec vitest run packages/core/src/renter/price-badge.test.ts` | Wave 0 |
| RENT-09 | Amount, percent, date, as-of rendered; no badge when `history: []`; sample rows omit as-of | web node SSR | `pnpm exec vitest run apps/web/src/lib/features/shared/listings/price-badges.test.ts` | Wave 0 |
| RENT-09 | Badge visible on search card, shortlist card and detail header (sample data, e.g. `SAMPLE-74201-R017`); `rentcastCalls(net)` unchanged by viewing | e2e | `pnpm --filter web exec playwright test renter-badges.spec.ts --project=root` | Wave 0 |
| RENT-09 | Live-mode row with no `history` key renders no badge and no error | e2e | same spec | Wave 0 |
| RENT-10 | Evidence only from stored status/removedDate or an episode ending in `delisted`; Active relisted row gives null; Inactive without a date gives the undated wording; absence from a search never produces evidence | unit | `price-badge.test.ts` | Wave 0 |
| RENT-10 | Copy "Delisted Nov 30 (as of Dec 2). It may have been rented or withdrawn."; never "rented" as fact; shown on shortlist and detail, not on search cards; shortlist order unchanged (D-10) | SSR + e2e (gone sample ids `SAMPLE-74203-R020` etc.) | `price-badges.test.ts`, `renter-badges.spec.ts` | Wave 0 |
| RENT-11 (proposed) | Counts only events dated after the visit day, same floor, zero parts omitted, never-visited gives 0, rows not matching saved filters excluded, absence never counted | unit | `price-badge.test.ts` | Wave 0 |
| RENT-11 | Saved-search row shows "N price drops" line from seeded cache and snapshot; 0 calls | e2e (extend `renter-saved.spec.ts`) | `playwright test renter-saved.spec.ts` | exists, needs edit |
| AGT-08 | CRLF on every line including the last; no bare LF outside escapes; every content line is at most 75 octets; fold never splits a UTF-8 sequence (CJK, emoji, accents) and unfolds back to the original; escaping of `\ ; , \n`; CR/LF/U+2028/U+2029/U+0085 stripped so a title cannot add a property or event (planted-violation controls make the validator fail first) | unit + fast-check property | `pnpm exec vitest run packages/core/src/agent/ics.test.ts` | Wave 0 |
| AGT-08 | `DTSTART;VALUE=DATE`, `DTEND` next day across month, year and leap-day rollovers; overdue exports on its original date (D-12); UID is `<id>@tran-real-estate` and identical across two exports; DTSTAMP/LAST-MODIFIED/SEQUENCE rise with `exportedAt`; no METHOD, ATTENDEE, ORGANIZER, VALARM | unit | `ics.test.ts` | Wave 0 |
| AGT-08 | Filter: tombstoned, done, sample task or sample or missing contact excluded; all open tasks exported including those hidden under "and N more"; per-task export is exactly one event | web node | `pnpm exec vitest run apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` | Wave 0 |
| AGT-08 | Real download: file name `tran-followups-YYYY-MM-DD.ics`, MIME `text/calendar`, content parses as one VEVENT per task; zero RentCast requests | e2e | `playwright test agent-calendar.spec.ts --project=root` | Wave 0 |
| AGT-09 | Preview shows count and event list before any download; "Show file contents" shows the exact bytes that download; default file has no phone or email (planted values); ticking the box adds them; box unticked on every open (D-17); preview says the file contains names | browser component + e2e | `pnpm exec vitest run --project web-browser apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts`, `agent-calendar.spec.ts` | Wave 0 |
| AGT-09 | axe WCAG 2.2 AA with the dialog open, focus trap and return, announcements | e2e (axe state) | `agent-calendar.spec.ts` | Wave 0 |
| D-21 | No "sync" inflection in agent copy | banned gate | `pnpm banned` | exists |

### Sampling Rate
- **Per task commit:** the touched test file(s) via `pnpm exec vitest run <file> --maxWorkers=2`, plus `pnpm exec eslint <touched files>`.
- **Per wave merge:** `pnpm banned`, `pnpm test:unit` on a machine with memory to spare (otherwise the touched project only), `pnpm check` for types.
- **Phase gate:** the two Playwright specs green on root and sub, `pnpm budget:assert` after one `build:root`, owner UAT rows recorded.

### Wave 0 Gaps
- [ ] `packages/core/src/renter/price-badge.ts` and `.test.ts` (RENT-09, RENT-10, RENT-11)
- [ ] `packages/core/src/agent/ics.ts` and `.test.ts` including a tiny strict validator and planted-violation controls (AGT-08)
- [ ] `apps/web/src/lib/features/shared/listings/price-badges.test.ts` (SSR, empty-history proof)
- [ ] `apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` and `CalendarExport.browser.test.ts`
- [ ] `apps/web/tests/e2e/renter-badges.spec.ts` and `agent-calendar.spec.ts` (hydration gate, `rentcastCalls`/`rentcastTripwire`, axe state)
- [ ] `.planning/REQUIREMENTS.md` and ROADMAP.md edits for RENT-11 (if approved)
- [ ] Mutation proof for the two guards that a green suite would not catch: flip the 1% floor to `>` and the window to `<= 31` and confirm a unit case fails; remove the control-character strip and confirm the planted-title case fails (`tasks` lesson "a green suite alone proves nothing")

### Manual-Only Verifications (human UAT, owner)
| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Importing the file into Google Calendar, Apple Calendar and Outlook creates all-day events on the right day; importing it a second time updates rather than duplicates; changing the title or ticking the box and re-importing updates | AGT-08 | No vendor documents the re-import rule; needs real accounts | Export, import, export again (once with the box ticked), import again, count events per client; record per client |
| iOS Safari and Android: the download is handed to the calendar app or saved, not shown as raw text | AGT-08 | Real-device behaviour | Download from `/agent/today/` on each device |
| Badge wording reads honestly next to a real shortlisted listing | RENT-09, RENT-10 | Judgement of tone | Owner review of both hedges |

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | no accounts |
| V3 Session Management | no | no sessions |
| V4 Access Control | no | single-user local data; link-back holds only a UUID |
| V5 Input Validation | yes | sanitize then escape then fold every value written to the file; Svelte text interpolation (never `{@html}`) in the preview; dates validated with `isIsoDate` before use |
| V6 Cryptography | no | nothing signed or encrypted |
| V8 Data Protection | yes | contact details off by default, opt-in unticked every time, preview states the file contains names, nothing stored about the choice |
| V12 Files | yes | fixed file-name pattern from a local date, MIME `text/calendar`, no user-controlled file name, blob URL revoked after click |

### Known Threat Patterns for browser-only .ics export
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Content-line injection: a task title or contact name containing CR/LF or Unicode line separators adds properties, a second VEVENT or an attendee | Tampering | Strip CR, LF, U+0085, U+2028, U+2029 and C0 controls before escaping; planted-title test; validator rejects extra `BEGIN:` or unknown properties |
| Contact PII leaks into a shared or cloud calendar | Information disclosure | Phone and email only on opt-in; names default-on but stated in the preview (D-16); contact notes never exported |
| Link-back leaks data | Information disclosure | Link holds a UUID only; opens only on the device holding the data |
| Oversized or hostile names break folding | Denial of service | Byte-accurate folding; names and titles are capped at 120 characters on write (`schemas.ts:17,22`) but import paths can bypass, so the serializer does not trust the cap |
| Stale calendar copy after a task is deleted or completed | Repudiation (data accuracy) | State plainly that deleting a task here does not delete the calendar copy; no cancel semantics (no METHOD) |
| Badge states a rental fact the data does not support | Spoofing (misleading claim) | Evidence-only trigger, dated, hedged, "as of" stamp, never "Rented" |

## Sources

### Primary (HIGH confidence)
- Repository files read this session: `packages/core/src/renter/{history,listing-status,dates,format,new-since,records}.ts`, `packages/core/src/alerts/diff.ts`, `packages/core/src/agent/types.ts`, `packages/core/src/syncable.ts`, `packages/core/src/crm/dates.ts`, `packages/core/package.json`, `apps/web/src/lib/data/{tables,scheduler,gateway}.ts`, `apps/web/src/lib/data/rentcast/{mappers,schemas}.ts`, `apps/web/src/lib/features/renter/**` (cards, header, saved searches, resolve), `apps/web/src/lib/features/shared/listings/**`, `apps/web/src/lib/features/shared/data/{NewSinceBadge.svelte,copy/provenance.ts}`, `apps/web/src/lib/features/agent/{tasks,import}/**`, `apps/web/src/lib/storage/agent/tasks-repo.ts`, `apps/web/src/lib/ai/{exits.ts,no-auto-send.test.ts}`, `apps/web/src/lib/site.ts`, `scripts/assert-budget.mjs`, `scripts/lib/{banned-terms-rules,ui-class-rules,test-lane-rules}.mjs`, `eslint.config.js`, `docs/LAUNCH-AUDIT.md`
- RFC 5545 text, https://www.rfc-editor.org/rfc/rfc5545.txt (fetched this session): sections 3.1 folding, 3.3.11 TEXT, 3.6 and 3.6.1 required properties and DTEND, 3.8.4.7 UID, 3.8.7.2 to 3.8.7.4 DTSTAMP, LAST-MODIFIED, SEQUENCE
- [MS-STANOICAL] RFC5546 section 5.3 Sequence Number, https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/3311ceca-b6ae-4fa3-9a4f-d2fa851d325c (DTSTAMP as tie-breaker for equal UID and SEQUENCE on Outlook import)

### Secondary (MEDIUM confidence)
- Milestone research: `.planning/research/{FEATURES.md section 1 and 4, ARCHITECTURE.md sections 1 and 4, PITFALLS.md 16-21, SUMMARY.md}` (code claims re-verified above; the `crm/ics.ts` path and the 14-day window are superseded)

### Tertiary (LOW confidence, marked for validation)
- Web search results on Google Calendar, Apple Calendar and Outlook re-import with an existing UID (vendor blogs, Apple developer forum threads, Mozilla bug reports): anecdotal, no official statement. Treated as UAT items, not facts.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (no new packages; every reused module read)
- Architecture: HIGH (data flow and wiring points read at file and line level)
- Re-import client behaviour: LOW (no official source; human UAT)
- Pitfalls: HIGH for code and RFC, MEDIUM for the saved-search delisted-count expectation (reasoned from the Active-only request and snapshot shape, not run)

**Research date:** 2026-12-10
**Valid until:** 2027-01-09 for code facts (the repo is moving; re-check line numbers if Phase 22 follow-ups touch the same files); the client re-import findings do not expire until tested.
