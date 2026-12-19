# Phase 23: Renter Price Badges & Agent Calendar Export - Pattern Map

**Mapped:** 2026-12-10
**Files analyzed:** 24 new/modified
**Analogs found:** 22 / 24 (2 with no direct analog)

All paths relative to the repo root `Websites/Tran/tran_real_estate`. Line numbers are from files read 2026-12-10. Where 23-UI-SPEC and 23-RESEARCH disagree on badge placement, UI-SPEC wins (badge is a block: chip plus detail line, placed after/below the chips row, not inside it).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/core/src/renter/price-badge.ts` (new) | utility | transform | `packages/core/src/renter/history.ts` | exact (same folder, same pure style) |
| `packages/core/src/renter/price-badge.test.ts` (new) | test | transform | `packages/core/src/renter/history.test.ts` | exact |
| `packages/core/src/agent/ics.ts` (new) | utility | transform (string builder) | `packages/core/src/csv/csv.ts` (`toCsv`) | role-match |
| `packages/core/src/agent/ics.test.ts` (new) | test | transform | `packages/core/src/csv/csv.test.ts`, `numbers/numbers.property.test.ts` (fast-check) | role-match |
| `apps/web/src/lib/features/shared/listings/PriceDropBadge.svelte` (new) | component | request-response (props in, markup out) | `shared/listings/ListingStatusChip.svelte` | exact |
| `apps/web/src/lib/features/shared/listings/DelistedBadge.svelte` (new) | component | request-response | `shared/listings/ListingStatusChip.svelte` (`gone` branch) | exact |
| `apps/web/src/lib/features/shared/listings/price-badges.test.ts` (new) | test | SSR render | `shared/listings/shared-listings.test.ts` | exact |
| `apps/web/src/lib/features/renter/search/ListingCard.svelte` (edit) | component | request-response | itself L104-105, L179-198 | exact |
| `apps/web/src/lib/features/renter/shortlist/ShortlistCard.svelte` (edit) | component | request-response + cache read | itself L101-126, L194-205 | exact |
| `apps/web/src/lib/features/renter/listing/ListingHeader.svelte` (edit) | component | request-response | itself L43-50 | exact |
| `apps/web/src/lib/features/shared/listings/SavedSearchRow.svelte` (edit) | component | request-response | itself L12-66 | exact |
| `apps/web/src/lib/features/renter/saved/saved-searches.ts` (edit) | service | CRUD (cache-only reads) | itself L128-184 | exact |
| `apps/web/src/lib/features/shared/data/copy/provenance.ts` (edit, count formatter) | utility | transform | `detailText` in the same file (not re-read; see RESEARCH L405) | exact |
| `apps/web/src/lib/features/agent/tasks/CalendarExport.svelte` (new) | component | event-driven (click, dialog, download) | `agent/import/CsvExportButton.svelte` + `agent/crm/QuickAddDialog.svelte` | role-match (two analogs) |
| `apps/web/src/lib/features/agent/tasks/calendar-export.ts` (new) | service | batch (read, filter, join, build) | `agent/import/csv-export.ts` (`buildExport`) | exact |
| `apps/web/src/lib/features/agent/tasks/calendar-export.test.ts` (new) | test | transform | existing `csv-export` unit test in `features/agent/import/` | role-match |
| `apps/web/src/lib/features/agent/tasks/CalendarExport.browser.test.ts` (new) | test | browser component | other `*.browser.test.ts` (e.g. `NewSinceBadge.browser.test.ts`) | role-match |
| `apps/web/src/lib/features/agent/tasks/TodayQueue.svelte` (edit) | component | event-driven | itself L119-123 (full variant header) | exact |
| `apps/web/src/lib/features/agent/tasks/TaskRow.svelte` (edit) | component | event-driven | itself L29, L102-107 (`ondelete` slot) | exact |
| `apps/web/src/lib/features/agent/import/csv-export.ts` (edit) | utility | file-I/O | itself L31-38 | exact |
| `apps/web/tests/e2e/renter-badges.spec.ts` (new) | test | e2e | `renter-saved.spec.ts`, `renter-shortlist.spec.ts` | role-match |
| `apps/web/tests/e2e/agent-calendar.spec.ts` (new) | test | e2e, download | `apps/web/tests/e2e/agent-csv.spec.ts` | exact |
| `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md` (edit, RENT-11) | docs | n/a | themselves | exact |
| (no analog) interlocking `SEQUENCE`/`DTSTAMP` re-import design | - | - | RFC 5545 only | none |
| (no analog) RFC 5545 line folding on UTF-8 bytes | - | - | RFC 5545 only (RESEARCH snippet) | none |

## Pattern Assignments

### `packages/core/src/renter/price-badge.ts` (utility, transform)

**Analog:** `packages/core/src/renter/history.ts`. Same folder, so it is reachable as `@tran/core/renter/price-badge` with no `package.json` edit. New code goes in a NEW file; do not touch `renter/format.ts` or `renter/dates.ts` (imported by gated `/tools/affordability/`, 59.7-59.9 KB of 60).

**Style pattern** (history.ts L1-14, L35-43): header comment states the requirement and purity; interfaces exported; `.js`-suffixed relative imports inside core; small private helpers; no clock reads.
```typescript
export type HistoryEventKind = 'listed' | 'rent-changed' | 'delisted' | 'relisted';
export interface HistoryEvent {
	/** YYYY-MM-DD */
	date: string;
	kind: HistoryEventKind;
	rent: number | null;
	/** Signed difference from the previous recorded rent; only set on 'rent-changed'. */
	change: number | null;
}
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export function historyEvents(h: RawHistory): HistoryEvent[] {
	if (!h || typeof h !== 'object') return [];
```
`historyEvents` returns newest-first; same-day events keep causal order (L71-76). A relist emits `relisted` and never `rent-changed` (L57-58), which is exactly D-04.

**Core pattern** (copy from 23-RESEARCH "Pattern 1" sketch; imports `historyEvents`, `HistoryEvent` from `./history.js` and `utcDayDiff` from `./dates.js`):
- reverse to oldest-first, episode starts after the last `relisted`
- delisted inside the episode returns null (D-26)
- last `rent-changed` with `change < 0`, integer floor test `amount * 100 >= from` (D-01), `0 <= days <= 30` (D-02, D-28)
- `percent = Math.round(amount * 100 / from)`
Also export `delistedEvidence(row, events)` (reuse `listingStatus` from `./listing-status.js`: gone = Inactive status or `removedDate`; date = `removedDate` day, else latest `delisted` event date, else null) and `countsSince(rows, lastSeenAt, filters, now)` (strictly after visit day, `lastSeenAt === null` gives 0).

---

### `packages/core/src/renter/price-badge.test.ts` (test, transform)

**Analog:** `packages/core/src/renter/history.test.ts`.

**Imports + table style** (L1-14, L31-40):
```typescript
import { describe, expect, it } from 'vitest';
import { historyEvents, historySummary, pricePoints, type RawHistory } from './history.js';
// RawHistory fixtures keyed by date, then toEqual on the event list:
const h: RawHistory = {
	'2026-06-01': { price: 1900, listedDate: '2026-06-01', removedDate: '2026-07-10' },
	'2026-08-05': { price: 1950, listedDate: '2026-08-05' }
};
```
Build fixtures through `historyEvents(rawHistory)` then call `priceDrop(events, new Date('...Z'))`. Cases required by RESEARCH validation map: exactly 1% shows / 0.99% hides, day 30 shows / day 31 hides, future date hides, later rise gives null, relist at lower rent gives null, delisted episode gives null, `[]` gives null. Do the mutation proof (flip `>=` and `<= 30`) before closing the plan (feedback: "a green suite alone proves nothing").

---

### `packages/core/src/agent/ics.ts` (utility, transform)

**Analog:** `packages/core/src/csv/csv.ts` (one shared pure serializer; file bytes decided in core, UI only downloads). Exports reachable as `@tran/core/agent/ics` (`"./agent/*"` mapping). NOT `crm/ics.ts` (would not resolve).

**Serializer shape to copy** (csv.ts L33-37):
```typescript
/** Serializes rows with a BOM, every field quoted and escaped, CRLF after every row. */
export function toCsv(rows: readonly (readonly string[])[]): string {
	// ...
	return '﻿' + rows.map(line).join('\r\n') + (rows.length ? '\r\n' : '');
}
```
Differences for `.ics`: NO BOM, CRLF after the final `END:VCALENDAR`, sanitize then escape then fold per line.

**Date helpers:** `addDays`, `isIsoDate` from `packages/core/src/crm/dates.ts` L25, L30 (import via `@tran/core/crm`). Never `new Date('YYYY-MM-DD')` on task dates.
```typescript
import { addDays, isIsoDate } from '@tran/core/crm'; // inside core use the relative path '../crm/dates.js'
const compact = (ymd: string) => ymd.replaceAll('-', '');
const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '');
```
Copy `foldLine`, `oneLine`, `escapeText` verbatim from 23-RESEARCH "Code Examples". Signature: `buildIcs({ items, includeDetails, exportedAt, siteUrl })` with `items = {task, contact}[]`; no `Date.now()` inside. Fields per VEVENT: `UID:<task.id>@tran-real-estate`, `DTSTAMP`, `LAST-MODIFIED`, `SEQUENCE:Math.floor(Date.parse(exportedAt)/60000)`, `DTSTART;VALUE=DATE`, `DTEND;VALUE=DATE` (next day), `SUMMARY` = `{task.title} ({contact.name})` (D-27), `DESCRIPTION`, `TRANSP:TRANSPARENT`. No METHOD, ATTENDEE, ORGANIZER, VALARM, RRULE. Link: `${siteUrl.replace(/\/$/, '')}/agent/contact/?id=${encodeURIComponent(contact.id)}`.

Keep wording neutral and avoid the word family that `AGENT_BANNED` rejects (core is not scanned, but `features/agent` is).

---

### `packages/core/src/agent/ics.test.ts` (test, transform)

**Analog:** `packages/core/src/csv/csv.test.ts` for byte-level assertions; `packages/core/src/numbers/numbers.property.test.ts` for the fast-check pattern (fast-check 4.11.0 is available in core). Include a tiny strict line-structure validator plus planted-violation controls (prove the validator fails on a bare LF, an over-75-octet line, a split multi-byte char) before relying on it. Add an unfold round-trip property over CJK, emoji and accents. Mutation proof: remove the control-character strip and confirm the planted-title case fails.

---

### `apps/web/src/lib/features/shared/listings/PriceDropBadge.svelte` and `DelistedBadge.svelte` (components)

**Analog:** `apps/web/src/lib/features/shared/listings/ListingStatusChip.svelte`. Shared folder is inside `RENTER_SCOPES` and may not import portals.

**Imports pattern** (L6-10):
```typescript
import CircleSlash from '@lucide/svelte/icons/circle-slash';
import { formatMonthDay, relativeListed } from '@tran/core/renter/format';
import { listingStatus } from '@tran/core/renter/listing-status';
```
New: `import TrendingDown from '@lucide/svelte/icons/trending-down';` and `formatRent`, `formatMonthDay` from `@tran/core/renter/format`; `priceDrop`/`delistedEvidence` from `@tran/core/renter/price-badge`; `toRawHistory` from `#lib/features/renter/...` is a PORTAL path, so do NOT import it in `shared/listings`. Have the host (ListingCard/ShortlistCard/ListingHeader) compute events or pass `history: PriceEvent[]`; if the badge must build events itself, inline the three-line mapping instead of importing from `features/renter`.

**Chip anatomy** (L22-25, L56-59):
```svelte
const BASE =
	'inline-flex items-center gap-1 border border-transparent px-2 py-1 text-label font-semibold tabular-nums';
...
<span data-listing-status="gone" class="{BASE} {NEUTRAL}">
	<CircleSlash class="size-3.5 shrink-0" aria-hidden="true" />
	<span>No longer listed in RentCast</span>
</span>
```
Per UI-SPEC use `rounded-full ... bg-secondary-surface` (drop) and `bg-surface` (delisted), wrapped in `<div data-price-drop class="flex flex-col items-start gap-1">` / `<div data-delisted ...>` with a detail `<p class="text-label text-foreground tabular-nums">`. Dates via `<time datetime>`. As-of stamp only when `provenance.source === 'rentcast'`. Delisted year rule per UI-SPEC A3.

**As-of date idiom** (ShortlistCard L112-114): `formatMonthDay(new Date(provenance.fetchedAt).toISOString())`.

**Guardrails:** no Svelte `{@html}`; copy must pass renter banned list (no "is available", "still available", "available now", "good deal", "bargain"); hedge sentence exactly `It may have been rented or withdrawn.`; render nothing when core returns null.

---

### `apps/web/src/lib/features/shared/listings/price-badges.test.ts` (test, SSR)

**Analog:** `shared/listings/shared-listings.test.ts` L1-35 (copy the `html()` / `text()` helpers and `NOW`).
```typescript
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function html(component: Component<any>, props: Record<string, unknown>): string {
	const r = render(component, { props });
	const out = r.body + r.head;
	outputs.push(out);
	return out;
}
```
Cases: drop line text, sample omits "as of", `history: []` renders no `data-price-drop`, delisted evidence strings, wording scan (no "rented" outside the hedge, no banned phrases). The file's existing `no rendered output says "available"` test (L235) scans `outputs`; new outputs pushed through `html()` join that guard.

---

### `ListingCard.svelte` (edit, renter search card)

**Analog:** itself. Integration points:
- L104-105: `const status = $derived(listingStatus(row, now)); const hasChips = ...` leave `hasChips` unchanged (UI-SPEC).
- L179-198: chips row ends at L198 `{/if}`; add `<PriceDropBadge ... />` as the LAST child of the content column (after L198, before `</div>` at L199), rendered regardless of `hasChips`.
- `ListingStatusChip` at L196 stays untouched (D-06).
Compute events: `historyEvents(toRawHistory(row.history ?? []))` (`toRawHistory` at `features/renter/listing/history.ts` L7-14; ListingCard is in the renter portal so importing it is allowed).

---

### `ShortlistCard.svelte` (edit)

**Analog:** itself.
- Row source: L101-105 `newer` (cached row when fetched later than snapshot). Use `newer?.listing ?? row` for history and as-of provenance (Pitfall 4: `row.history ?? []`).
- L118-126 `statusRow`, `showStatusChip` already prefer `newer`.
- Replace L194-198 with:
```svelte
{#if evidence}
	<DelistedBadge ... />
{:else if showStatusChip}
	<div class="flex flex-wrap gap-2"><ListingStatusChip row={statusRow} context="card" /></div>
{/if}
{#if drop && !evidence}<PriceDropBadge ... />{/if}
```
placed before the existing `{#if rentChange}` block (L200-205), which stays (UI-SPEC A9). Keep the `$effect` free of `gateway.get` (ESLint rule); `peekListingById` is a cache read already used at L83-99.

---

### `ListingHeader.svelte` (edit)

**Analog:** itself L43-50. Props already `row`, `provenance`, `now`. Remove `ListingStatusChip` (L49) from the chips row when evidence exists; render `DelistedBadge` below the row, and `PriceDropBadge` below the row when there is a drop and no evidence:
```svelte
<div class="mt-2 flex flex-wrap items-center gap-2">
	{#if provenance.source === 'sample'}<ProvenanceChip {provenance} />{:else}<ProvenanceRow {provenance} {onRefresh} />{/if}
	<ListingStatusChip {row} {now} context="detail" />   <!-- conditional on !evidence -->
</div>
```
`SelectedListingPreview` reuses `ListingCard` and inherits the drop badge; check `compact` fit.

---

### `SavedSearchRow.svelte` (edit)

**Analog:** itself L12-66. Add two number props beside `newCount` (L18) and one `<p>` right after `</NewSinceBadge>` block (after L66, before the `{#if waiting}` at L67). Leave `priceChanged={0} gone={0}` (L62-63) as is.
```svelte
<NewSinceBadge newCount={source === 'sample' ? 0 : newCount} priceChanged={0} gone={0} {checkedAt} {source} />
<!-- add: -->
{#if line}<p data-since-counts class="text-label text-muted-foreground tabular-nums">{line}</p>{/if}
```
Sample source passes 0 for both (same rule as `newCount`). Formatter goes beside `detailText` in `features/shared/data/copy/provenance.ts`; add a test next to `relative-time.test.ts:91-96`; do not change `detailText` tests.

---

### `saved-searches.ts` (edit, renter saved searches service)

**Analog:** itself. Reuse the single `cachedRows` peek per search (L128-134) and the `newIdsFor` shape (L136-146):
```typescript
async function newIdsFor(row: Phase4Row, m: RenterSearchMeta): Promise<Set<string>> {
	const snap = await phase4.snapshot(row.id);
	if (!snap) return new Set();
	return filteredNewIds(snap.items, row.lastSeenAt, await cachedRows(m.location), m.filters, new Date(clock()));
}
```
Add `dropCount`, `delistedCount` to `toItem` (L148-166) and `RenterSavedSearch`; call `countsSince` from `@tran/core/renter/price-badge` with the same `cachedRows` map, passing snapshot ids for membership. In `listRenter` (L170-184) compute both counts in the loop at L176. Thread through `SavedSearchesSection.svelte` (RESEARCH cites L104-113) to `SavedSearchRow`. Delisted count covers shortlisted listings only (D-24).

---

### `CalendarExport.svelte` (component, event-driven)

**Analogs (two):** `features/agent/import/CsvExportButton.svelte` for the button, helper, empty-line, announce and download flow; `features/agent/crm/QuickAddDialog.svelte` for the dialog frame.

**Button + empty + announce flow** (CsvExportButton L6-47):
```svelte
import Download from '@lucide/svelte/icons/download';
import { Button, announce } from '#lib/features/shared/data/platform-ui.ts';
import { listContacts } from '#lib/storage/agent/contacts-repo.ts';
import { todayLocal } from '../dates';
import { buildExport, downloadText } from './csv-export';
...
let pending = $state(false);
let empty = $state(false);
async function exportCsv() {
	if (pending) return;
	pending = true;
	try {
		const out = buildExport(await listContacts(), todayLocal());
		if (out === null) { empty = true; announce(EMPTY); return; }
		empty = false;
		downloadText(out.filename, out.text);
		announce(`Downloaded ${out.filename}.`);
	} finally { pending = false; }
}
<div class="flex max-w-sm flex-col gap-1" data-csv-export>
	<Button variant="outline" class="min-h-11 self-start" disabled={pending} onclick={exportCsv}>
```
Change: the click opens the preview dialog instead of downloading; the download happens from the dialog's "Download file" button, then close and `announce('Downloaded {filename}.')`. Add `data-calendar-export`, `data-calendar-export-empty`, `data-calendar-export-error`.

**Dialog frame** (QuickAddDialog L14, L27-36, L67-80, L140-156, L285-290):
```svelte
import * as Dialog from '#lib/components/ui/dialog/index.js';
let { open = $bindable(false), ... } = $props();
// Reset every field each time the dialog opens.
$effect(() => { if (!open) return; name = ''; ... });
<Dialog.Root bind:open>
	<Dialog.Content showCloseButton={false} class="max-h-[calc(100dvh-2rem)] overflow-y-auto"
		onOpenAutoFocus={(e) => { e.preventDefault(); nameEl?.focus(); }}>
		<Dialog.Title>Add a lead</Dialog.Title>
		...
		<Dialog.Footer>
			<Button variant="outline" class="min-h-11" onclick={() => (open = false)}>Cancel</Button>
```
Use this `$effect` reset to untick the opt-in checkbox and close the details on every open (D-17). Focus goes to the `Dialog.Title` (`tabindex="-1"`) via `onOpenAutoFocus`. Checkbox from `#lib/components/ui/checkbox/index.js` (as used in `TaskRow.svelte` L10, L66-73 with a `<label for>`). The "Show file contents" native `<details>` copies the "Done today" summary classes in `TodayQueue.svelte` L177-185. Render text only by interpolation (no `{@html}`).

---

### `calendar-export.ts` (service, batch)

**Analog:** `features/agent/import/csv-export.ts` `buildExport` (L17-25): a pure-ish module that filters, names the file and returns `null` when nothing is exportable; the Svelte component only handles UI.
```typescript
export function buildExport(contacts: readonly Contact[], today: string): ContactsExport | null {
	const count = contacts.filter((c) => !c.sample && isLive(c)).length;
	if (count === 0) return null;
	return { filename: `tran-contacts-${today}.csv`, text: exportContactsCsv(contacts), count };
}
```
Copy the shape: `buildCalendarExport(tasks, contacts, { today, includeDetails, exportedAt, siteUrl })` returns `{ filename: 'tran-followups-YYYY-MM-DD.ics', text, count, events } | null`. Filter: open, `isLive`, `!task.sample`, contact exists and `!contact.sample` (D-22). Reads at click time: `listOpenTasks()` (`storage/agent/tasks-repo.ts` L149-156) and `listContacts()` (`contacts-repo.ts`). Imports from `#lib/storage/agent/*` only (agent portal may not import renter or the gateway). `SITE_URL` from `#lib/site.ts` is passed in by the component. Event list order: due date ascending, then title (same as the file).

---

### `csv-export.ts` (edit): generalize `downloadText`

**Analog:** itself L27-38. Change only the signature and the Blob type; keep both call sites green:
```typescript
export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
	const url = URL.createObjectURL(new Blob([text], { type: mime }));
	const a = Object.assign(document.createElement('a'), { href: url, download: filename });
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
```
Calendar passes `'text/calendar;charset=utf-8'`. Not an AI "exit": do not import it from anything under `lib/ai`.

---

### `TodayQueue.svelte` and `TaskRow.svelte` (edits)

**TodayQueue analog:** itself. Full-variant header, L122-123:
```svelte
{:else if full}
	<p class="text-label text-muted-foreground">{formatWeekdayLong(today)}</p>
	{#if dueNow === 0}
```
Insert `<CalendarExport ... />` (bulk button, `mt-4`) directly after the date line, shown once `loaded` and independent of `dueNow` (coming-up tasks export too). Per-task: in the `rows` snippet (L101-117) pass `onexport={full ? openExport : undefined}` to `TaskRow` (L106-113); the dialog instance is owned by `CalendarExport` and opened for one task. Compact variant gets nothing (D-14).

**TaskRow analog:** itself L16-34 props and L102-107 slot:
```svelte
{#if ondelete}
	<Button variant="ghost" class="min-h-11 shrink-0" onclick={ondelete}>
		<Trash2 size={16} aria-hidden="true" />
		Delete
	</Button>
{/if}
```
Add `onexport?: (task: Task) => void` and a sibling block `{#if onexport && !done && !task.sample && !contact.sample}` with `variant="ghost" class="min-h-11 shrink-0 px-2 sm:px-4" data-task-export`, `CalendarArrowDown` icon, `<span class="sr-only sm:not-sr-only">Calendar file</span>`, `aria-label` = "Download calendar file for {title} ({name})", `title="Download a calendar file (.ics)"`. Focus returns to the opener on close (bits-ui default).

---

### `apps/web/tests/e2e/agent-calendar.spec.ts` (test, download)

**Analog:** `apps/web/tests/e2e/agent-csv.spec.ts` (exact).
```typescript
import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { addLeadByHand, announcer, loadSampleContacts, rentcastTripwire } from './agent-helpers';
import { expectHydrated } from './helpers/hydration';
let rentcastHits: string[];
test.beforeEach(async ({ page }) => { rentcastHits = await rentcastTripwire(page); });
test.afterEach(() => { expect(rentcastHits, 'agent pages must never call RentCast').toEqual([]); });
const [dl] = await Promise.all([page.waitForEvent('download'), exportButton(page).click()]);
expect(dl.suggestedFilename()).toMatch(/^tran-contacts-\d{4}-\d{2}-\d{2}\.csv$/);
const bytes = readFileSync(await dl.path());
```
Adapt: filename `^tran-followups-\d{4}-\d{2}-\d{2}\.ics$`, bytes start with `BEGIN:VCALENDAR` (no BOM), CRLF, one VEVENT per task, no phone/email by default, planted phone/email appear only after ticking. Note the analog's `page.waitForTimeout(1000)` (L50-53) is the sort of pattern the test-lane rules restrict elsewhere; prefer an explicit download-count assertion without elapsed-time reads for new tests. Every interacting test starts with `expectHydrated(page)` (axe state test included).

---

### `apps/web/tests/e2e/renter-badges.spec.ts` (test, e2e)

**Analog:** `renter-saved.spec.ts` / `renter-shortlist.spec.ts` (not re-read; structure and mock helpers `rentcastFixtures()`, `rentcastCalls(net)` per RESEARCH L437-439, `renter-harness.spec.ts:143` for the "0 calls" assertion). Fixtures to use (no fixture edits): drop `SAMPLE-74201-R017`, relist-at-lower `SAMPLE-70204-R024`, gone `SAMPLE-74203-R020` (open by id and shortlist). One live-mode case strips `history` from a mocked row and asserts no badge and unchanged `rentcastCalls`.

---

## Shared Patterns

### Chip anatomy and tokens
**Source:** `shared/listings/ListingStatusChip.svelte` L22-25, L56-59. **Apply to:** both badges. Token classes only (`bg-surface`, `bg-secondary-surface`, `text-foreground`, `text-label`), 14px icon `size-3.5 shrink-0` with `aria-hidden="true"`, no `dark:` variants, no raw hex.

### Pure logic in core, UI second
**Source:** `renter/history.ts`, `csv/csv.ts`. **Apply to:** `price-badge.ts`, `ics.ts`. No `Date.now()`, no `new Date('YYYY-MM-DD')`. Renter side compares by UTC calendar day (`utcDayDiff`); agent side uses the task's local date string verbatim (UTC vs local must not mix).

### History to events
**Source:** `features/renter/listing/history.ts` L7-14 plus `historyEvents`. **Apply to:** ListingCard, ShortlistCard, ListingHeader.
```typescript
export function toRawHistory(events: readonly PriceEvent[]): RawHistory {
	return Object.fromEntries(events.map((e) => [e.date, { event: e.event, price: e.price, removedDate: e.removedDate ?? null }]));
}
```
Always `row.history ?? []`; empty history yields no badge and no claim.

### Announce and platform UI
**Source:** `import { Button, announce } from '#lib/features/shared/data/platform-ui.ts'` (CsvExportButton L7, TaskRow L11). **Apply to:** `CalendarExport.svelte`. One polite announcement per event; badges and counts are never announced.

### Same-origin download
**Source:** `csv-export.ts` L31-38 (generalized). **Apply to:** calendar download. No CSP change; blob URL revoked after click.

### Route links in agent code
**Source:** `TaskRow.svelte` L42 and L87 `eslint-disable svelte/no-navigation-without-resolve` pairing (`resolve('agent/contact/') + '?id=' + encodeURIComponent(contact.id)`). For the absolute link inside the file use `SITE_URL` + `/agent/contact/?id=` (RESEARCH "Contact link-back"), passed into the pure builder.

### Banned terms and boundaries
**Source:** `scripts/lib/banned-terms-rules.mjs`. Renter scopes (`features/renter/`, `features/shared/listings/`, `routes/(app)/renter/`) forbid "is available", "still available", "available now", "good deal", "bargain" and similar; agent scopes (`features/agent/`) forbid every inflection of the `AGENT_BANNED` word, including in comments. Test files are excluded, `packages/core` is not scanned (keep it clean anyway). Run `pnpm banned` after copy lands. ESLint: agent portal imports only `features/agent`, `features/shared`, `#lib/storage/agent/*`; shared may not import portals; `$effect` must not call `gateway.get`.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| RFC 5545 folding / escaping inside `agent/ics.ts` | utility | transform | No calendar or byte-aware line folding exists; use the RESEARCH "Code Examples" snippets (`foldLine`, `oneLine`, `escapeText`) and RFC 5545 sections 3.1, 3.3.11 |
| Re-import ordering (`SEQUENCE`/`DTSTAMP` from export time) | config | n/a | No precedent; follow RESEARCH "Re-import behaviour"; client behaviour is owner UAT (Google, Apple, Outlook) |

## Metadata

**Analog search scope:** `packages/core/src/{renter,csv,crm,agent}`, `apps/web/src/lib/features/{renter,shared/listings,agent}`, `apps/web/src/lib/storage/agent`, `apps/web/tests/e2e`.
**Files read:** about 20 (history.ts, history.test.ts head, ListingStatusChip, ShortlistCard, ListingHeader, ListingCard L95-205, SavedSearchRow, saved-searches.ts L100-189, csv-export.ts, CsvExportButton, QuickAddDialog, TodayQueue, TaskRow, tasks-repo L135-164, agent-csv.spec head, shared-listings.test head, csv.ts grep).
**Not re-read (cited from RESEARCH):** `provenance.ts` `detailText`, `SavedSearchesSection.svelte`, `renter-saved.spec.ts`, `renter-shortlist.spec.ts`, `contacts-repo.ts`.
**Pattern extraction date:** 2026-12-10
