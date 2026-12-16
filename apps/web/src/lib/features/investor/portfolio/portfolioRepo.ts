// Owned properties (INV-10, INV-14). A row stores inputs only; every figure is recomputed with the
// pure portfolio math. Every write validates with portfolioRecordSchema. Delete is a tombstone and
// Undo (restoreProperty) brings the same row back. The first create writes META.firstRecordAt so
// the backup reminder fires even when a property is the user's first record (Pitfall B).
//
// Callers pass plain data: `$state.snapshot(form)` before calling, never a Svelte proxy (IndexedDB
// structured-clones the value and cannot clone a proxy). Call from onMount / event handlers only.
import { newSyncable, tombstone } from '@tran/core';
import { ANALYZER_VERSION, stampEntered, type DealInputs } from '@tran/core/finance';
import { getDb, type TranDb } from '#lib/storage/db.ts';
import { live } from '#lib/storage/live.svelte.ts';
import { META } from '#lib/storage/meta.ts';
import { localToday } from './dates';
import { portfolioRecordSchema, type PortfolioData, type PortfolioRecord } from './schema';
import { PORTFOLIO_RECORD_SCHEMA_VERSION, portfolioTable } from './tables';

/** Form shape: the entered figures are plain cents; their dates are stamped by the repo (D-11). */
export type PortfolioInput = Omit<
	PortfolioData,
	'valueEstimate' | 'loanBalance' | 'sourceDealId' | 'atPurchase'
> & {
	valueEstimateCents: number | null;
	loanBalanceCents: number | null;
};

/** Create also accepts the deal link and the frozen purchase snapshot; update never changes them. */
export type PortfolioCreateInput = PortfolioInput & {
	sourceDealId?: string;
	atPurchase?: DealInputs;
};

export interface PortfolioRepo {
	createProperty(input: PortfolioCreateInput): Promise<PortfolioRecord>;
	/** Rejects with Error('property-not-found') when the row is missing or removed. */
	updateProperty(id: string, input: PortfolioInput): Promise<PortfolioRecord>;
	/** null when missing or tombstoned. */
	getProperty(id: string): Promise<PortfolioRecord | null>;
	/** Live rows, most recently updated first. */
	listProperties(): Promise<PortfolioRecord[]>;
	/** Tombstones the row and returns the prior live row (for Undo); null for a missing row. */
	removeProperty(id: string): Promise<PortfolioRecord | null>;
	/** Puts the prior row back with a newer updatedAt and no deletedAt. */
	restoreProperty(prior: PortfolioRecord): Promise<PortfolioRecord>;
}

export interface PortfolioRepoOptions {
	now?: () => Date;
	uuid?: () => string;
	/** Local calendar day used to stamp entered figures. */
	today?: () => string;
}

const isLive = (r: PortfolioRecord) => r.deletedAt === undefined;

/** Allowlist of the editable fields, as a fresh plain object (drops stray keys). */
function pickData(i: PortfolioInput) {
	return {
		name: i.name,
		address: i.address,
		propertyType: i.propertyType,
		units: i.units,
		expenses: i.expenses,
		paymentCents: i.paymentCents,
		notes: i.notes
	};
}

export function createPortfolioRepo(db: TranDb, o: PortfolioRepoOptions = {}): PortfolioRepo {
	const now = o.now ?? (() => new Date());
	const uuid = o.uuid ?? (() => crypto.randomUUID());
	const today = o.today ?? (() => localToday());
	const table = () => portfolioTable(db);

	const save = async (rec: PortfolioRecord): Promise<PortfolioRecord> => {
		portfolioRecordSchema.parse(rec);
		await table().put(rec);
		return rec;
	};

	return {
		createProperty(input) {
			return db.transaction('rw', [table(), db.meta], async () => {
				const at = now();
				const day = today();
				const rec: PortfolioRecord = {
					...newSyncable({
						id: uuid(),
						now: at,
						schemaVersion: PORTFOLIO_RECORD_SCHEMA_VERSION
					}),
					...pickData(input),
					valueEstimate: stampEntered(null, input.valueEstimateCents, day),
					loanBalance: stampEntered(null, input.loanBalanceCents, day),
					...(input.sourceDealId !== undefined && { sourceDealId: input.sourceDealId }),
					...(input.atPurchase !== undefined && { atPurchase: input.atPurchase }),
					analyzerVersion: ANALYZER_VERSION
				};
				await save(rec);
				if (!(await db.meta.get(META.firstRecordAt))) {
					await db.meta.put({ key: META.firstRecordAt, value: at.toISOString() });
				}
				return rec;
			});
		},

		updateProperty(id, input) {
			return db.transaction('rw', table(), async () => {
				const existing = await table().get(id);
				if (!existing || !isLive(existing)) throw new Error('property-not-found');
				const day = today();
				const rec: PortfolioRecord = {
					id: existing.id,
					ownerId: existing.ownerId,
					createdAt: existing.createdAt,
					updatedAt: now().toISOString(),
					schemaVersion: existing.schemaVersion,
					...pickData(input),
					valueEstimate: stampEntered(existing.valueEstimate, input.valueEstimateCents, day),
					loanBalance: stampEntered(existing.loanBalance, input.loanBalanceCents, day),
					...(existing.sourceDealId !== undefined && { sourceDealId: existing.sourceDealId }),
					...(existing.atPurchase !== undefined && { atPurchase: existing.atPurchase }),
					analyzerVersion: ANALYZER_VERSION
				};
				return save(rec);
			});
		},

		async getProperty(id) {
			const rec = await table().get(id);
			return rec && isLive(rec) ? rec : null;
		},

		async listProperties() {
			const rows = await table().filter(isLive).toArray();
			return rows.sort((a, b) =>
				a.updatedAt === b.updatedAt ? 0 : a.updatedAt < b.updatedAt ? 1 : -1
			);
		},

		removeProperty(id) {
			return db.transaction('rw', table(), async () => {
				const existing = await table().get(id);
				if (!existing || !isLive(existing)) return null;
				await table().put(tombstone(existing, now()));
				return existing;
			});
		},

		async restoreProperty(prior) {
			const rest = { ...prior };
			delete rest.deletedAt;
			return save({ ...rest, updatedAt: now().toISOString() });
		}
	};
}

let instance: PortfolioRepo | undefined;

/** App singleton bound to the app database. Call from onMount / event handlers only. */
export function getPortfolioRepo(): PortfolioRepo {
	instance ??= createPortfolioRepo(getDb());
	return instance;
}

export const createProperty = (input: PortfolioCreateInput) =>
	getPortfolioRepo().createProperty(input);
export const updateProperty = (id: string, input: PortfolioInput) =>
	getPortfolioRepo().updateProperty(id, input);
export const getProperty = (id: string) => getPortfolioRepo().getProperty(id);
export const listProperties = () => getPortfolioRepo().listProperties();
export const removeProperty = (id: string) => getPortfolioRepo().removeProperty(id);
export const restoreProperty = (prior: PortfolioRecord) =>
	getPortfolioRepo().restoreProperty(prior);

/** Reactive list of live properties (undefined until the first query resolves). Read in templates. */
export function portfolioLive(): { readonly current: PortfolioRecord[] | undefined } {
	return live<PortfolioRecord[] | undefined>(() => listProperties(), undefined);
}
