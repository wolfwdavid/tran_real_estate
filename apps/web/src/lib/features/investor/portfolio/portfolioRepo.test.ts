// Owned-property repo (INV-10, INV-14): validation, tombstone and restore, entered-date stamping
// and the backup-reminder firstRecordAt write. fake-indexeddb, injected clock and day, no fake timers.
import { afterEach, describe, expect, it } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { DEFAULT_CLOSING, type DealInputs } from '@tran/core/finance';
import { _resetBackupRegistry } from '#lib/storage/backup-registry.ts';
import { TranDb } from '#lib/storage/db.ts';
import { META, getMeta } from '#lib/storage/meta.ts';
import {
	createPortfolioRepo,
	type PortfolioCreateInput,
	type PortfolioInput
} from './portfolioRepo';

const T0 = Date.parse('2026-12-10T12:00:00.000Z');
const MIN = 60_000;
const UNIT_ID = '00000000-0000-4000-8000-0000000000a1';
const DEAL_ID = '11111111-1111-4111-8111-111111111111';

const dbs: TranDb[] = [];
afterEach(() => {
	for (const db of dbs.splice(0)) db.close();
	_resetBackupRegistry();
});

function setup() {
	const db = new TranDb({ indexedDB: new IDBFactory(), IDBKeyRange }, `t-${crypto.randomUUID()}`);
	dbs.push(db);
	let now = T0;
	let day = '2026-12-10';
	let n = 0;
	const repo = createPortfolioRepo(db, {
		now: () => new Date(now),
		today: () => day,
		uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
	});
	return {
		db,
		repo,
		at: (t: number) => {
			now = t;
		},
		on: (d: string) => {
			day = d;
		}
	};
}

function input(o: Partial<PortfolioCreateInput> = {}): PortfolioCreateInput {
	return {
		name: 'Maple Row',
		address: '12 Cedar Lane, Harlow Springs, OK 74201',
		propertyType: 'multi-family',
		units: [{ id: UNIT_ID, label: 'Unit A', rentCents: 90_000, occupied: true, leaseEnd: null }],
		expenses: [],
		paymentCents: 50_000,
		valueEstimateCents: 25_000_000,
		loanBalanceCents: 15_000_000,
		notes: '',
		...o
	};
}

const purchase: DealInputs = {
	priceCents: 20_000_000,
	closing: { ...DEFAULT_CLOSING },
	repairsCents: 0,
	financing: { kind: 'cash' },
	rentCents: 90_000,
	otherIncomeCents: 0,
	expenses: []
};

describe('createProperty', () => {
	it('stamps Syncable fields, validates and stores the row', async () => {
		const { repo, db } = setup();
		const rec = await repo.createProperty(input());
		expect(rec.ownerId).toBe('local');
		expect(rec.createdAt).toBe('2026-12-10T12:00:00.000Z');
		expect(rec.updatedAt).toBe(rec.createdAt);
		expect(rec.deletedAt).toBeUndefined();
		expect(rec.valueEstimate).toEqual({ cents: 25_000_000, enteredOn: '2026-12-10' });
		expect(rec.loanBalance).toEqual({ cents: 15_000_000, enteredOn: '2026-12-10' });
		expect(await db.portfolio.get(rec.id)).toEqual(rec);
	});

	it('rejects invalid data and writes nothing', async () => {
		const { repo, db } = setup();
		await expect(repo.createProperty(input({ name: '   ' }))).rejects.toThrow();
		expect(await db.portfolio.count()).toBe(0);
		expect(await getMeta(db, META.firstRecordAt)).toBeUndefined();
	});

	it('writes firstRecordAt once; a second create does not overwrite it', async () => {
		const { repo, db, at } = setup();
		const first = await repo.createProperty(input());
		expect(await getMeta(db, META.firstRecordAt)).toBe(first.createdAt);
		at(T0 + 5 * MIN);
		const second = await repo.createProperty(input({ name: 'Second' }));
		expect(second.createdAt).not.toBe(first.createdAt);
		expect(await getMeta(db, META.firstRecordAt)).toBe(first.createdAt);
	});

	it('keeps sourceDealId and atPurchase when marked from a deal', async () => {
		const { repo } = setup();
		const rec = await repo.createProperty(input({ sourceDealId: DEAL_ID, atPurchase: purchase }));
		expect(rec.sourceDealId).toBe(DEAL_ID);
		expect(rec.atPurchase).toEqual(purchase);
	});
});

describe('updateProperty', () => {
	const edit = (o: Partial<PortfolioInput> = {}): PortfolioInput => {
		const { sourceDealId: _s, atPurchase: _a, ...base } = input();
		return { ...base, ...o };
	};

	it('keeps id, createdAt, ownerId, schemaVersion, atPurchase and sourceDealId and bumps updatedAt', async () => {
		const { repo, at } = setup();
		const made = await repo.createProperty(input({ sourceDealId: DEAL_ID, atPurchase: purchase }));
		at(T0 + MIN);
		const upd = await repo.updateProperty(made.id, edit({ name: 'Renamed' }));
		expect(upd.name).toBe('Renamed');
		expect(upd.id).toBe(made.id);
		expect(upd.createdAt).toBe(made.createdAt);
		expect(upd.ownerId).toBe('local');
		expect(upd.schemaVersion).toBe(made.schemaVersion);
		expect(upd.sourceDealId).toBe(DEAL_ID);
		expect(upd.atPurchase).toEqual(purchase);
		expect(upd.updatedAt > made.updatedAt).toBe(true);
	});

	it('unchanged value estimate keeps its enteredOn; changed gets today; cleared becomes null', async () => {
		const { repo, on } = setup();
		const made = await repo.createProperty(input());
		on('2026-12-20');
		const same = await repo.updateProperty(made.id, edit());
		expect(same.valueEstimate).toEqual({ cents: 25_000_000, enteredOn: '2026-12-10' });
		expect(same.loanBalance?.enteredOn).toBe('2026-12-10');
		const changed = await repo.updateProperty(made.id, edit({ valueEstimateCents: 26_000_000 }));
		expect(changed.valueEstimate).toEqual({ cents: 26_000_000, enteredOn: '2026-12-20' });
		expect(changed.loanBalance?.enteredOn).toBe('2026-12-10');
		const cleared = await repo.updateProperty(made.id, edit({ valueEstimateCents: null }));
		expect(cleared.valueEstimate).toBeNull();
	});

	it('throws property-not-found for a missing or removed id', async () => {
		const { repo } = setup();
		await expect(
			repo.updateProperty('00000000-0000-4000-8000-00000000ffff', edit())
		).rejects.toThrow('property-not-found');
		const made = await repo.createProperty(input());
		await repo.removeProperty(made.id);
		await expect(repo.updateProperty(made.id, edit())).rejects.toThrow('property-not-found');
	});
});

describe('remove, restore and list', () => {
	it('remove returns the prior row and hides it; restore brings the same row back', async () => {
		const { repo, db, at } = setup();
		const made = await repo.createProperty(input());
		at(T0 + MIN);
		const prior = await repo.removeProperty(made.id);
		expect(prior).toEqual(made);
		expect(await repo.listProperties()).toEqual([]);
		expect(await repo.getProperty(made.id)).toBeNull();
		expect((await db.portfolio.get(made.id))?.deletedAt).toBeDefined();

		at(T0 + 2 * MIN);
		const back = await repo.restoreProperty(prior!);
		expect(back.id).toBe(made.id);
		expect(back.deletedAt).toBeUndefined();
		expect(back.updatedAt > made.updatedAt).toBe(true);
		expect((await repo.listProperties()).map((r) => r.id)).toEqual([made.id]);
		expect('deletedAt' in (await db.portfolio.get(made.id))!).toBe(false);
	});

	it('removing a missing row returns null', async () => {
		const { repo } = setup();
		expect(await repo.removeProperty('00000000-0000-4000-8000-00000000ffff')).toBeNull();
	});

	it('lists live rows newest first', async () => {
		const { repo, at } = setup();
		const a = await repo.createProperty(input({ name: 'A' }));
		at(T0 + MIN);
		const b = await repo.createProperty(input({ name: 'B' }));
		at(T0 + 2 * MIN);
		const c = await repo.createProperty(input({ name: 'C' }));
		await repo.removeProperty(b.id);
		expect((await repo.listProperties()).map((r) => r.id)).toEqual([c.id, a.id]);
	});
});
