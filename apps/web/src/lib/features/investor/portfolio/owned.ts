// Which saved deals are marked Owned (D-14, D-16, D-17): the sourceDealId of LIVE portfolio rows
// only. No join to the deals table, so deleting a deal never changes the tag; removing the
// property clears it and Undo restores it.
import type { PortfolioRecord } from './schema';

export function ownedDealIds(records: readonly PortfolioRecord[]): ReadonlySet<string> {
	const ids = new Set<string>();
	for (const r of records) {
		if (r.deletedAt === undefined && r.sourceDealId) ids.add(r.sourceDealId);
	}
	return ids;
}
