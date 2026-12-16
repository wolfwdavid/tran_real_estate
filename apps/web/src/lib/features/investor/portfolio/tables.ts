// Phase 25 table name, Dexie stores and backup label. Dependency-free at runtime apart from the
// zod/mini record schema (no Dexie, no #lib/storage import), like deals/tables.ts, so
// #lib/storage/db.ts and backup-registry.ts can import it without a cycle.
//
// Every row is a Syncable record (uuid id, ownerId 'local', ISO timestamps, deletedAt OMITTED on
// live rows and set on tombstones), because the backup envelope merges by id.
import type { TranDb } from '#lib/storage/db.ts';
import type { Table } from 'dexie';
import { portfolioRecordSchema, type PortfolioRecord } from './schema';

export const PORTFOLIO_TABLE = 'portfolio';

/** schemaVersion stamped on every portfolio record. */
export const PORTFOLIO_RECORD_SCHEMA_VERSION = 1;

/** Dexie stores for TranDb's version 8 block. No sourceDealId index: the owned-set scan reads few rows. */
export const PORTFOLIO_STORES = Object.freeze({
	[PORTFOLIO_TABLE]: 'id, updatedAt, deletedAt'
});

/** Built into the registry's default list so a backup made before any portfolio module loads includes it. */
export const PORTFOLIO_BACKUP_TABLES: readonly {
	readonly name: string;
	readonly label: string;
	readonly schema: { safeParse(value: unknown): { success: boolean } };
}[] = Object.freeze([
	Object.freeze({
		name: PORTFOLIO_TABLE,
		label: 'Owned properties',
		schema: portfolioRecordSchema
	})
]);

export const portfolioTable = (db: TranDb): Table<PortfolioRecord, string> => db.portfolio;
