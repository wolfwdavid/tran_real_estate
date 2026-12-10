// Renter saved searches (06-20, RENT-04): save / rename / delete, the 10-search limit, the filtered
// "N new since your last visit" count and View results (newIds + markSeen). Real Phase 4 saved-search
// repo and renter meta repo on fresh fake-indexeddb databases, an injected clock and a gateway fake
// whose spend methods throw: the service only ever peeks (0 calls).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import type { Listing } from '@tran/core/listings';
import { buildSnapshot } from '@tran/core/alerts';
import type { ShortlistItem } from '@tran/core/renter/records';
import {
	DEFAULT_FILTERS,
	MAX_SAVED_SEARCHES,
	type RentalFilters,
	type RenterLocation
} from '@tran/core/renter';
import { savedSearchRepo, type DataGateway, type Provenance } from '#lib/data/index.ts';
// eslint-disable-next-line no-restricted-imports -- test-only isolated DataDb (DataShell.browser.test precedent); the port never exposes createDataDb
import { makeDb, T0 } from '#lib/data/testing/harness.ts';
import { TranDb } from '#lib/storage/db.ts';
import { createSearchMetaRepo } from '../storage/search-meta-repo';
import { searchRequest } from '../data/requests';
import { createRenterSavedSearches } from './saved-searches';

const HOUR = 3_600_000;
const ZIP: RenterLocation = { kind: 'zip', zipCode: '74201' };
const MAX_2000: RentalFilters = { ...DEFAULT_FILTERS, priceMax: 2000 };

function row(id: string, price: number): Listing {
	return {
		id,
		price,
		bedrooms: 2,
		bathrooms: 1,
		squareFootage: 900,
		propertyType: 'Apartment',
		listedDate: new Date(T0 - 2 * 86_400_000).toISOString(),
		lastSeenDate: new Date(T0).toISOString(),
		daysOnMarket: 2,
		status: 'Active',
		removedDate: null,
		formattedAddress: `${id} Main St, Tulsa, OK 74201`,
		city: 'Tulsa',
		state: 'OK',
		zipCode: '74201'
	} as unknown as Listing;
}

const dbs: { close(): void }[] = [];
afterEach(() => {
	for (const db of dbs.splice(0)) db.close();
});

function setup(opts: { source?: Provenance['source'] } = {}) {
	let now = T0;
	const clock = () => now;
	const dataDb = makeDb();
	const tranDb = new TranDb(
		{ indexedDB: new IDBFactory(), IDBKeyRange },
		`t-${crypto.randomUUID()}`
	);
	dbs.push(dataDb, tranDb);
	let rows: Listing[] = [row('a', 1500), row('b', 1900), row('c', 2500)];
	const provenance: Provenance = { source: opts.source ?? 'rentcast', fetchedAt: T0, stale: false };
	const peek = vi.fn(async () => ({
		kind: 'data' as const,
		result: { data: rows, provenance, truncated: false }
	}));
	let shortlist: ShortlistItem[] = [];
	const peekListingById = vi.fn(async () => undefined);
	const spend = vi.fn(() => {
		throw new Error('the saved-search service must never spend');
	});
	const gateway = { peek, peekListingById, get: spend, refresh: spend } as unknown as DataGateway;
	const phase4 = savedSearchRepo({ db: dataDb, clock });
	const meta = createSearchMetaRepo(tranDb, clock);
	const svc = createRenterSavedSearches({
		phase4,
		meta,
		gateway: () => gateway,
		shortlist: async () => shortlist,
		clock
	});
	const base = () => ({
		location: ZIP,
		filters: MAX_2000,
		sort: 'newest' as const,
		rows,
		provenance,
		truncated: false
	});
	/** What Phase 4's scheduler does on a due pass: snapshot the current rows, then complete(). */
	async function schedulerPass(id: string) {
		const prev = (await phase4.snapshot(id)) ?? null;
		const observed = rows.map((r) => ({
			id: r.id,
			price: r.price,
			status: r.status,
			removedDate: r.removedDate
		}));
		await phase4.complete(id, buildSnapshot(prev, observed, { takenAt: now, truncated: false }));
	}
	return {
		svc,
		phase4,
		meta,
		peek,
		spend,
		base,
		schedulerPass,
		setNow: (t: number) => (now = t),
		setRows: (r: Listing[]) => (rows = r),
		setShortlist: (s: ShortlistItem[]) => (shortlist = s),
		peekListingById
	};
}

describe('save', () => {
	it('creates the Phase 4 search, a baseline snapshot and the meta row with one id (0 calls)', async () => {
		const t = setup();
		t.setNow(T0 + HOUR);
		const res = await t.svc.save({ name: '74201 · Up to $2,000', ...t.base() });
		if (!('id' in res)) throw new Error('expected a saved search');
		const [p4] = await t.phase4.list();
		expect(p4).toMatchObject({
			id: res.id,
			portal: 'renter',
			endpoint: 'rental-listings',
			name: '74201 · Up to $2,000',
			params: searchRequest(ZIP).params,
			lastRunAt: T0,
			lastSeenAt: T0 + HOUR,
			claimedAt: null
		});
		const snap = await t.phase4.snapshot(res.id);
		expect(Object.keys(snap!.items).sort()).toEqual(['a', 'b', 'c']);
		const m = (await t.meta.liveAll())[0]!;
		expect(m).toMatchObject({ id: res.id, location: ZIP, sort: 'newest' });
		expect(m.filters.priceMax).toBe(2000);
		expect(await t.svc.newCount(res.id)).toBe(0);
		expect(t.spend).not.toHaveBeenCalled();
	});

	it('trims the name, rejects an empty one and slices to 60 characters', async () => {
		const t = setup();
		expect(await t.svc.save({ name: '   ', ...t.base() })).toEqual({ error: 'empty' });
		expect(await t.phase4.list()).toHaveLength(0);
		const res = await t.svc.save({ name: `  ${'x'.repeat(70)}  `, ...t.base() });
		expect('name' in res && res.name).toBe('x'.repeat(60));
	});

	it(`blocks the ${MAX_SAVED_SEARCHES + 1}th save and writes nothing`, async () => {
		const t = setup();
		for (let i = 0; i < MAX_SAVED_SEARCHES; i++) {
			const r = await t.svc.save({ name: `Search ${i}`, ...t.base() });
			expect('id' in r).toBe(true);
		}
		expect(await t.svc.canSave()).toBe(false);
		expect(await t.svc.save({ name: 'One more', ...t.base() })).toEqual({ error: 'limit' });
		expect(await t.phase4.list()).toHaveLength(MAX_SAVED_SEARCHES);
		expect(await t.meta.liveAll()).toHaveLength(MAX_SAVED_SEARCHES);
	});

	it('counts only renter searches toward the limit', async () => {
		const t = setup();
		await t.phase4.create({
			portal: 'investor',
			name: 'Sales',
			endpoint: 'sale-listings',
			params: { zipCode: '74201' }
		});
		for (let i = 0; i < MAX_SAVED_SEARCHES; i++) await t.svc.save({ name: `S${i}`, ...t.base() });
		expect(await t.svc.listRenter()).toHaveLength(MAX_SAVED_SEARCHES);
	});
});

describe('rename and remove', () => {
	it('renames with a trim, rejects empty and slices to 60', async () => {
		const t = setup();
		const res = await t.svc.save({ name: 'Old', ...t.base() });
		if (!('id' in res)) throw new Error('expected a saved search');
		expect(await t.svc.rename(res.id, '  New name ')).toEqual({ name: 'New name' });
		expect((await t.phase4.list())[0]!.name).toBe('New name');
		expect(await t.svc.rename(res.id, '  ')).toEqual({ error: 'empty' });
		expect((await t.phase4.list())[0]!.name).toBe('New name');
		await t.svc.rename(res.id, 'y'.repeat(61));
		expect((await t.phase4.list())[0]!.name).toBe('y'.repeat(60));
	});

	it('tombstones the search and its meta', async () => {
		const t = setup();
		const res = await t.svc.save({ name: 'Gone', ...t.base() });
		if (!('id' in res)) throw new Error('expected a saved search');
		await t.svc.remove(res.id);
		expect(await t.phase4.list()).toHaveLength(0);
		expect(await t.meta.liveAll()).toHaveLength(0);
		expect(await t.svc.listRenter()).toHaveLength(0);
	});
});

describe('new since last visit', () => {
	it('counts new ids that match the saved filters, then 0 after View results', async () => {
		const t = setup();
		const res = await t.svc.save({ name: '74201 · Up to $2,000', ...t.base() });
		if (!('id' in res)) throw new Error('expected a saved search');
		// 25 h later the scheduler sees 3 new listings; 2 are within Max $2,000.
		t.setNow(T0 + 25 * HOUR);
		t.setRows([...t.base().rows, row('n1', 1200), row('n2', 2000), row('n3', 3000)]);
		await t.schedulerPass(res.id);
		expect(await t.svc.newCount(res.id)).toBe(2);
		const list = await t.svc.listRenter();
		expect(list[0]).toMatchObject({ id: res.id, newCount: 2, checkedAt: T0 + 25 * HOUR });

		t.setNow(T0 + 26 * HOUR);
		const opened = await t.svc.openForResults(res.id);
		expect(opened).not.toBeNull();
		expect([...opened!.newIds].sort()).toEqual(['n1', 'n2']);
		expect(opened!.state).toMatchObject({ locInput: '74201', sort: 'newest', view: 'list' });
		expect(opened!.state.filters.priceMax).toBe(2000);
		expect((await t.phase4.list())[0]!.lastSeenAt).toBe(T0 + 26 * HOUR);
		expect(await t.svc.newCount(res.id)).toBe(0);
		expect(t.spend).not.toHaveBeenCalled();
	});

	it('openForResults of an unknown id returns null and writes nothing', async () => {
		const t = setup();
		expect(await t.svc.openForResults('missing')).toBeNull();
	});

	it('sample mode: a fresh saved search shows no fake drift', async () => {
		const t = setup({ source: 'sample' });
		const res = await t.svc.save({ name: 'Sample', ...t.base() });
		if (!('id' in res)) throw new Error('expected a saved search');
		t.setNow(T0 + 25 * HOUR);
		await t.schedulerPass(res.id);
		expect(await t.svc.newCount(res.id)).toBe(0);
	});

	it('lists renter searches by new count, then name', async () => {
		const t = setup();
		const ids: Record<string, string> = {};
		for (const name of ['Charlie', 'alpha', 'Bravo']) {
			const r = await t.svc.save({ name, ...t.base() });
			if (!('id' in r)) throw new Error('expected a saved search');
			ids[name] = r.id;
		}
		t.setNow(T0 + 25 * HOUR);
		t.setRows([...t.base().rows, row('n1', 1200)]);
		await t.schedulerPass(ids.Charlie!);
		const list = await t.svc.listRenter();
		expect(list.map((s) => s.name)).toEqual(['Charlie', 'alpha', 'Bravo']);
		expect(list[1]).toMatchObject({ newCount: 0, summary: '74201 · Up to $2,000' });
		expect(list[0]!.query).toBe('loc=74201&max=2000');
	});

	it('findMatching finds a saved search with the same location and filters', async () => {
		const t = setup();
		const r = await t.svc.save({ name: 'Mine', ...t.base() });
		if (!('id' in r)) throw new Error('expected a saved search');
		expect((await t.svc.findMatching(ZIP, MAX_2000))?.id).toBe(r.id);
		expect(await t.svc.findMatching(ZIP, DEFAULT_FILTERS)).toBeUndefined();
	});
});

describe('since-last-visit counts (RENT-11)', () => {
	const DAY = 86_400_000;
	// Visit day is 2026-10-15 (T0). A drop must be dated strictly after it.
	const withHistory = (r: Listing, drop: { on: string; from: number }): Listing =>
		({
			...r,
			history: [
				{ date: '2026-10-01', event: 'Rental Listing', price: drop.from },
				{ date: drop.on, event: 'Rental Listing', price: r.price }
			]
		}) as unknown as Listing;
	const shortlisted = (r: Partial<Listing> & { id: string }, fetchedAt = T0): ShortlistItem =>
		({
			listingId: r.id,
			listing: { ...row(r.id, 1500), ...r },
			provenance: { source: 'rentcast', fetchedAt }
		}) as unknown as ShortlistItem;

	/** A by-id detail refresh a day after the save found the listing delisted (cache only). */
	const refreshedGone = (t: ReturnType<typeof setup>, id: string, removedDate: string | null) =>
		t.peekListingById.mockResolvedValue({
			listing: { ...row(id, 1500), status: 'Inactive', removedDate },
			provenance: { source: 'rentcast', fetchedAt: T0 + DAY, stale: false }
		} as never);

	async function saved(t: ReturnType<typeof setup>, location: RenterLocation = ZIP) {
		const res = await t.svc.save({ name: 'S', ...t.base(), location });
		if (!('id' in res)) throw new Error('expected a saved search');
		t.setNow(T0 + 3 * DAY);
		return res.id;
	}
	const counts = async (t: ReturnType<typeof setup>) => {
		const [s] = await t.svc.listRenter();
		return { drops: s!.dropCount, delisted: s!.delistedCount };
	};

	it('counts a drop dated strictly after the visit day, not one on the visit day', async () => {
		const t = setup();
		await saved(t);
		t.setRows([withHistory(row('a', 1500), { on: '2026-10-17', from: 1600 }), row('b', 1900)]);
		expect(await counts(t)).toEqual({ drops: 1, delisted: 0 });
		t.setRows([withHistory(row('a', 1500), { on: '2026-10-15', from: 1600 }), row('b', 1900)]);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
	});

	it('applies the 1% floor', async () => {
		const t = setup();
		await saved(t);
		t.setRows([withHistory(row('a', 1500), { on: '2026-10-17', from: 1507 })]);
		expect((await counts(t)).drops).toBe(0);
	});

	it('ignores cached rows that do not match the saved filters', async () => {
		const t = setup();
		await saved(t);
		t.setRows([withHistory(row('c', 2500), { on: '2026-10-17', from: 2800 })]);
		expect((await counts(t)).drops).toBe(0);
	});

	it('counts a delisted shortlisted listing dated after the visit, and not one that is not shortlisted', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'a' })]);
		refreshedGone(t, 'a', '2026-10-17');
		expect(await counts(t)).toEqual({ drops: 0, delisted: 1 });
		// not shortlisted: the same stored row in the cache alone counts nothing
		t.setShortlist([]);
		t.setRows([{ ...row('a', 1500), status: 'Inactive', removedDate: '2026-10-17' } as Listing]);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
	});

	it('does not count undated or pre-visit delisting evidence', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'a' })]);
		refreshedGone(t, 'a', null);
		expect((await counts(t)).delisted).toBe(0);
		refreshedGone(t, 'a', '2026-10-10');
		expect((await counts(t)).delisted).toBe(0);
	});

	it('a listing absent from the cache never counts as delisted', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'a' })]);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
	});

	it('uses the newer cached row of a shortlisted listing when it was fetched later', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'a' }, T0)]);
		t.peekListingById.mockResolvedValue({
			listing: { ...row('a', 1500), status: 'Inactive', removedDate: '2026-10-17' },
			provenance: { source: 'rentcast', fetchedAt: T0 + DAY, stale: false }
		} as never);
		expect((await counts(t)).delisted).toBe(1);
	});

	it('a shortlisted listing with a drop is counted once, as a drop', async () => {
		const t = setup();
		await saved(t);
		const dropped = withHistory(row('a', 1500), { on: '2026-10-17', from: 1600 });
		t.setRows([dropped]);
		t.setShortlist([shortlisted(dropped)]);
		expect(await counts(t)).toEqual({ drops: 1, delisted: 0 });
	});

	it('still counts a delisted shortlisted listing after the scheduler pass drops it from the snapshot', async () => {
		const t = setup();
		const id = await saved(t);
		t.setShortlist([shortlisted({ id: 'a' })]);
		// The Active-only search no longer returns the delisted listing, so the new snapshot lacks it.
		t.setRows([row('b', 1900), row('c', 2500)]);
		await t.schedulerPass(id);
		expect(Object.keys((await t.phase4.snapshot(id))!.items).sort()).toEqual(['b', 'c']);
		refreshedGone(t, 'a', '2026-10-17');
		expect(await counts(t)).toEqual({ drops: 0, delisted: 1 });
		expect(t.spend).not.toHaveBeenCalled();
	});

	it('counts a shortlisted listing in the search location that matched the saved filters when saved', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'never-in-a-snapshot' })]);
		refreshedGone(t, 'never-in-a-snapshot', '2026-10-17');
		expect((await counts(t)).delisted).toBe(1);
	});

	it('ignores a shortlisted listing outside the search location', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'a', zipCode: '74999' })]);
		refreshedGone(t, 'a', '2026-10-17');
		expect((await counts(t)).delisted).toBe(0);
	});

	it('ignores a shortlisted listing that did not match the saved filters when saved', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([shortlisted({ id: 'c', price: 2500 })]);
		refreshedGone(t, 'c', '2026-10-17');
		expect((await counts(t)).delisted).toBe(0);
	});

	it('ignores a shortlisted listing that was not Active when it was saved', async () => {
		const t = setup();
		await saved(t);
		t.setRows([]);
		t.setShortlist([
			shortlisted({ id: 'a', status: 'Inactive', removedDate: '2026-10-17' } as Partial<Listing> & {
				id: string;
			})
		]);
		expect((await counts(t)).delisted).toBe(0);
	});

	it('a city search matches the stored city and state, not the ZIP', async () => {
		const t = setup();
		await saved(t, { kind: 'city', city: 'Tulsa', state: 'OK' });
		t.setRows([]);
		refreshedGone(t, 'a', '2026-10-17');
		t.setShortlist([shortlisted({ id: 'a', city: 'tulsa', zipCode: '74999' })]);
		expect((await counts(t)).delisted).toBe(1);
		t.setShortlist([shortlisted({ id: 'a', city: 'Owasso' })]);
		expect((await counts(t)).delisted).toBe(0);
	});

	it('a shortlisted listing outside the saved filters adds no drop', async () => {
		const t = setup();
		await saved(t);
		// Max $2,000 saved; c rents at $2,500 and dropped from $2,800 after the visit.
		const dropped = withHistory(row('c', 2500), { on: '2026-10-17', from: 2800 });
		t.setRows([dropped]);
		t.setShortlist([shortlisted(dropped)]);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
	});

	it('a shortlisted listing whose newer row left the saved filters adds no drop', async () => {
		const t = setup();
		const res = await t.svc.save({
			name: 'S',
			...t.base(),
			filters: { ...DEFAULT_FILTERS, priceMin: 1500 }
		});
		if (!('id' in res)) throw new Error('expected a saved search');
		t.setNow(T0 + 3 * DAY);
		t.setRows([]);
		// Saved at $1,600 (inside Min $1,500); the newer by-id row dropped to $1,400 (outside).
		t.setShortlist([shortlisted({ id: 'a', price: 1600 })]);
		t.peekListingById.mockResolvedValue({
			listing: withHistory(row('a', 1400), { on: '2026-10-17', from: 1600 }),
			provenance: { source: 'rentcast', fetchedAt: T0 + DAY, stale: false }
		} as never);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
	});

	it('never visited (no snapshot) gives 0 and 0, and nothing spends', async () => {
		const t = setup();
		const created = await t.phase4.create({
			portal: 'renter',
			name: 'Never',
			endpoint: 'rental-listings',
			params: { zipCode: '74201' }
		});
		await t.meta.put(created.id, { location: ZIP, filters: MAX_2000, sort: 'newest' });
		t.setShortlist([shortlisted({ id: 'a' })]);
		refreshedGone(t, 'a', '2026-10-17');
		t.setNow(T0 + 3 * DAY);
		expect(await counts(t)).toEqual({ drops: 0, delisted: 0 });
		expect(t.spend).not.toHaveBeenCalled();
	});

	it('computing the counts only peeks (zero spending calls)', async () => {
		const t = setup();
		await saved(t);
		t.setRows([withHistory(row('a', 1500), { on: '2026-10-17', from: 1600 })]);
		t.setShortlist([shortlisted({ id: 'b' })]);
		await t.svc.listRenter();
		expect(t.spend).not.toHaveBeenCalled();
		expect(t.peek).toHaveBeenCalled();
	});
});
