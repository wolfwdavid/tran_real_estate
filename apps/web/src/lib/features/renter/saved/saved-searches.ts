// Renter saved searches (RENT-04) on top of Phase 4's alerts model.
//
// Phase 4 owns the saved search (name, endpoint, the WIDE server params, lastRunAt/lastSeenAt,
// claims), its snapshot and the check-on-open scheduler that re-runs each due search at most once
// per 24 hours. This module stores the renter's location/filters/sort in the companion meta row
// (same id), computes the FILTERED new count (core filteredNewIds: new AND still matching the saved
// filters) and marks a search seen when its results are opened.
//
// It never spends. Rows come from gateway.peek (cache only, 0 calls); only Phase 4's scheduler
// fetches. Call it from onMount or event handlers (it touches IndexedDB).
import {
	savedSearchRepo,
	type DataGateway,
	type Provenance,
	type SavedSearchInput,
	type SavedSearchRepo
} from '#lib/data/index.ts';
import type { Listing } from '@tran/core/listings';
import { buildSnapshot, isDue } from '@tran/core/alerts';
import {
	canSaveAnother,
	DEFAULT_VIEW,
	encodeSearchParams,
	filteredNewIds,
	locationDisplay,
	matchRental,
	savedSearchSummary,
	type RentalFilters,
	type RenterLocation,
	type RenterSearchMeta,
	type RenterSortId,
	type SearchUrlState
} from '@tran/core/renter';
import { historyEvents } from '@tran/core/renter/history';
import { countsSince } from '@tran/core/renter/price-badge';
import type { ShortlistItem } from '@tran/core/renter/records';
import { toRawHistory } from '../listing/history';
import { searchRequest } from '../data/requests';
import { getSearchMetaRepo, type SearchMetaRepo } from '../storage/search-meta-repo';
import { getShortlistRepo } from '../storage/shortlist-repo';

/** Longest saved-search name (UI-SPEC Name field, maxlength 60). */
export const NAME_MAX = 60;

type Phase4Row = Awaited<ReturnType<SavedSearchRepo['list']>>[number];
type GatewayLike = Pick<DataGateway, 'peek'> & Partial<Pick<DataGateway, 'peekListingById'>>;

export interface RenterSavedSearchDeps {
	phase4: SavedSearchRepo;
	meta: SearchMetaRepo;
	/** The runtime's current gateway (peek only); null before the runtime starts. */
	gateway: () => GatewayLike | null;
	/** Live shortlist rows; only shortlisted listings can count as "no longer listed". */
	shortlist?: () => Promise<readonly ShortlistItem[]>;
	clock: () => number;
}

export interface SaveInput {
	name: string;
	location: RenterLocation;
	filters: RentalFilters;
	sort: RenterSortId;
	/** The current results: the baseline snapshot, so only later listings count as new. */
	rows: readonly Listing[];
	provenance: Pick<Provenance, 'fetchedAt'> | null;
	truncated: boolean;
}

export type SaveResult = { id: string; name: string } | { error: 'limit' | 'empty' };
export type RenameResult = { name: string } | { error: 'empty' };

/** One renter saved search as the Saved searches section shows it. */
export interface RenterSavedSearch {
	id: string;
	name: string;
	location: RenterLocation;
	filters: RentalFilters;
	sort: RenterSortId;
	/** "74201 · Up to $2,000 · 2 bd" */
	summary: string;
	newCount: number;
	/** Price drops dated after the last visit (cached rows that still match the filters). */
	dropCount: number;
	/**
	 * Shortlisted listings with stored delisted evidence dated after the last visit. "From this
	 * search" means the shortlisted row, as saved, is in the location and matched the filters.
	 */
	delistedCount: number;
	/** When Phase 4's scheduler (or the save) last checked it; null = never. */
	checkedAt: number | null;
	/** Due for a check (no check in the last 24 hours). With the cap reached it is waiting. */
	due: boolean;
	/** The /renter/ query string that restores it (the caller adds `saved={id}`). */
	query: string;
}

/** Trim and cap a user-typed name; null when nothing is left. */
export function cleanName(name: string): string | null {
	const n = name.trim().slice(0, NAME_MAX).trimEnd();
	return n === '' ? null : n;
}

/** The wide server params Phase 4's scheduler re-runs (undefined values dropped, arrays copied). */
function storedParams(location: RenterLocation): SavedSearchInput['params'] {
	const out: SavedSearchInput['params'] = {};
	for (const [k, v] of Object.entries(searchRequest(location).params)) {
		if (v === undefined || v === null) continue;
		out[k] = typeof v === 'object' ? [...(v as readonly (string | number)[])] : v;
	}
	return out;
}

const sameFilters = (a: RentalFilters, b: RentalFilters) =>
	a.priceMin === b.priceMin &&
	a.priceMax === b.priceMax &&
	a.beds === b.beds &&
	a.listedWithin === b.listedWithin &&
	[...a.types].sort().join('|') === [...b.types].sort().join('|');

const sameLocation = (a: RenterLocation, b: RenterLocation) =>
	locationDisplay(a).toLowerCase() === locationDisplay(b).toLowerCase();

/** Whether a listing row lies in a saved search's location (its ZIP, or its city and state). */
function inLocation(l: Pick<Listing, 'zipCode' | 'city' | 'state'>, loc: RenterLocation): boolean {
	const same = (a: string | null | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();
	return loc.kind === 'zip'
		? l.zipCode === loc.zipCode
		: same(l.city, loc.city) && same(l.state, loc.state);
}

/** Whether a saved search has this location and these filters (the "Saved search" state). */
export function matchesSearch(
	s: Pick<RenterSavedSearch, 'location' | 'filters'>,
	location: RenterLocation,
	filters: RentalFilters
): boolean {
	return sameLocation(s.location, location) && sameFilters(s.filters, filters);
}

export function createRenterSavedSearches(deps: RenterSavedSearchDeps) {
	const { phase4, meta, clock } = deps;

	async function renterRows(): Promise<Phase4Row[]> {
		return (await phase4.list()).filter((r) => r.portal === 'renter');
	}

	async function metaById(): Promise<Partial<Record<string, RenterSearchMeta>>> {
		return Object.fromEntries((await meta.liveAll()).map((m) => [m.id, m]));
	}

	/** Cached rows for the search's location (peek: 0 calls); empty when nothing is cached. */
	async function cachedRows(location: RenterLocation): Promise<Map<string, Listing>> {
		const gateway = deps.gateway();
		const peeked = gateway ? await gateway.peek<Listing[]>(searchRequest(location)) : undefined;
		const data = peeked?.kind === 'data' ? peeked.result.data : [];
		return new Map(data.map((l) => [l.id, l]));
	}

	async function newIdsFor(
		row: Phase4Row,
		m: RenterSearchMeta,
		cached?: Map<string, Listing>
	): Promise<Set<string>> {
		const snap = await phase4.snapshot(row.id);
		if (!snap) return new Set();
		return filteredNewIds(
			snap.items,
			row.lastSeenAt,
			cached ?? (await cachedRows(m.location)),
			m.filters,
			new Date(clock())
		);
	}

	type CountItem = Parameters<typeof countsSince>[0][number];
	const eventsOf = (l: Pick<Listing, 'history'>) =>
		historyEvents(toRawHistory((l.history as Listing['history'] | undefined) ?? []));

	/** Cache peeks and local storage only. Absence from a search is never an input (D-19, D-24). */
	async function countsFor(
		row: Phase4Row,
		m: RenterSearchMeta,
		cached: Map<string, Listing>
	): Promise<{ drops: number; delisted: number }> {
		const snap = row.lastSeenAt === null ? null : await phase4.snapshot(row.id);
		if (!snap) return { drops: 0, delisted: 0 };
		const now = new Date(clock());
		const items = new Map<string, CountItem>();
		for (const [id, l] of cached) {
			if (id in snap.items && matchRental(l, m.filters, now)) {
				items.set(id, { row: l, events: eventsOf(l), countDelisted: false });
			}
		}
		const gw = deps.gateway();
		for (const it of (await deps.shortlist?.()) ?? []) {
			// "From this search" = the row as it was saved (Active then) is in the location and matched
			// the filters. The latest snapshot cannot say: an Active-only search drops a delisted listing.
			const saved = it.listing as unknown as Listing;
			if (!inLocation(saved, m.location) || !matchRental(saved, m.filters, now)) continue;
			let l = saved;
			const fresh = await gw?.peekListingById?.(it.listingId);
			if (fresh && fresh.provenance.fetchedAt > it.provenance.fetchedAt) l = fresh.listing;
			items.set(it.listingId, {
				row: {
					status: l.status ?? null,
					lastSeenDate: l.lastSeenDate ?? null,
					removedDate: l.removedDate ?? null
				},
				events: eventsOf(l),
				countDelisted: true,
				// Same rule as the cached rows: a drop counts only while the row still matches the filters.
				countDrop: matchRental(l, m.filters, now)
			});
		}
		return countsSince([...items.values()], row.lastSeenAt, now);
	}

	function toItem(
		row: Phase4Row,
		m: RenterSearchMeta,
		newCount: number,
		counts: { drops: number; delisted: number } = { drops: 0, delisted: 0 }
	): RenterSavedSearch {
		const locationText = locationDisplay(m.location);
		return {
			id: row.id,
			name: row.name,
			location: m.location,
			filters: m.filters,
			sort: m.sort,
			summary: savedSearchSummary(locationText, m.filters),
			newCount,
			dropCount: counts.drops,
			delistedCount: counts.delisted,
			checkedAt: row.lastRunAt,
			due: isDue(row, clock()),
			query: encodeSearchParams({
				locInput: locationText,
				filters: m.filters,
				sort: m.sort,
				view: DEFAULT_VIEW
			}).toString()
		};
	}

	/** Live renter searches with their meta, newest-news first, then by name. */
	async function listRenter(): Promise<RenterSavedSearch[]> {
		const metas = await metaById();
		const out: RenterSavedSearch[] = [];
		for (const row of await renterRows()) {
			const m = metas[row.id];
			if (!m) continue;
			const cached = await cachedRows(m.location);
			out.push(
				toItem(row, m, (await newIdsFor(row, m, cached)).size, await countsFor(row, m, cached))
			);
		}
		return out.sort(
			(a, b) =>
				b.newCount - a.newCount ||
				a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
				a.id.localeCompare(b.id)
		);
	}

	async function find(id: string) {
		const row = (await renterRows()).find((r) => r.id === id);
		const m = row ? (await metaById())[id] : undefined;
		return row && m ? { row, m } : undefined;
	}

	return {
		listRenter,

		/** True while fewer than MAX_SAVED_SEARCHES renter searches exist. */
		async canSave(): Promise<boolean> {
			return canSaveAnother((await renterRows()).length);
		},

		/**
		 * Saves the current search. The Phase 4 row starts as just checked (lastRunAt = when these
		 * results were fetched, lastSeenAt = now) with a baseline snapshot of `rows`, so the scheduler
		 * re-runs it 24 hours after the data was fetched and only later listings count as new.
		 */
		async save(input: SaveInput): Promise<SaveResult> {
			const name = cleanName(input.name);
			if (name === null) return { error: 'empty' };
			if (!canSaveAnother((await renterRows()).length)) return { error: 'limit' };
			const now = clock();
			const created = await phase4.create({
				portal: 'renter',
				name,
				endpoint: 'rental-listings',
				params: storedParams(input.location)
			});
			try {
				const takenAt = input.provenance?.fetchedAt ?? now;
				const observed = input.rows.map((l) => ({
					id: l.id,
					price: l.price,
					status: l.status,
					removedDate: l.removedDate
				}));
				await phase4.complete(
					created.id,
					buildSnapshot(null, observed, { takenAt, truncated: input.truncated })
				);
				await meta.put(created.id, {
					location: input.location,
					filters: input.filters,
					sort: input.sort
				});
			} catch (e) {
				// The two stores live in different databases: undo the half-written search.
				await phase4.remove(created.id);
				await meta.remove(created.id);
				throw e;
			}
			return { id: created.id, name };
		},

		async rename(id: string, next: string): Promise<RenameResult> {
			const name = cleanName(next);
			if (name === null) return { error: 'empty' };
			await phase4.rename(id, name);
			return { name };
		},

		/** Tombstones the search, its snapshot's owner row and the meta. The shortlist is untouched. */
		async remove(id: string): Promise<void> {
			await phase4.remove(id);
			await meta.remove(id);
		},

		async newCount(id: string): Promise<number> {
			const found = await find(id);
			return found ? (await newIdsFor(found.row, found.m)).size : 0;
		},

		/**
		 * View results: the saved state to restore (0 calls) and the ids to badge "New", read BEFORE
		 * the search is marked seen, so the next visit starts from this snapshot.
		 */
		async openForResults(
			id: string
		): Promise<{ state: SearchUrlState; newIds: ReadonlySet<string> } | null> {
			const found = await find(id);
			if (!found) return null;
			const newIds = await newIdsFor(found.row, found.m);
			await phase4.markSeen(id);
			return {
				state: {
					locInput: locationDisplay(found.m.location),
					filters: found.m.filters,
					sort: found.m.sort,
					view: DEFAULT_VIEW
				},
				newIds
			};
		},

		/** The saved search with this location and filters, if any ("Saved search" state). */
		async findMatching(
			location: RenterLocation,
			filters: RentalFilters
		): Promise<RenterSavedSearch | undefined> {
			return (await listRenter()).find((s) => matchesSearch(s, location, filters));
		}
	};
}

export type RenterSavedSearches = ReturnType<typeof createRenterSavedSearches>;

/** The app instance on the app databases. Call from onMount / event handlers only. */
export function getRenterSavedSearches(gateway: () => GatewayLike | null): RenterSavedSearches {
	return createRenterSavedSearches({
		phase4: savedSearchRepo(),
		meta: getSearchMetaRepo(),
		gateway,
		shortlist: () => getShortlistRepo().liveAll(),
		clock: () => Date.now()
	});
}
