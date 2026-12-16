import { describe, expect, it } from 'vitest';
import { ownedDealIds } from './owned';
import type { PortfolioRecord } from './schema';

function row(n: number, extra: Partial<PortfolioRecord> = {}): PortfolioRecord {
	return {
		id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
		ownerId: 'local',
		createdAt: '2026-12-01T00:00:00.000Z',
		updatedAt: '2026-12-01T00:00:00.000Z',
		schemaVersion: 1,
		name: `Property ${n}`,
		address: '',
		propertyType: null,
		units: [],
		expenses: [],
		paymentCents: null,
		loanBalance: null,
		valueEstimate: null,
		notes: '',
		analyzerVersion: 1,
		...extra
	};
}

const DEAL_A = '11111111-1111-4111-8111-111111111111';
const DEAL_B = '22222222-2222-4222-8222-222222222222';

describe('ownedDealIds', () => {
	it('returns the sourceDealId of live rows and ignores rows without one', () => {
		const set = ownedDealIds([row(1, { sourceDealId: DEAL_A }), row(2)]);
		expect([...set]).toEqual([DEAL_A]);
	});

	it('ignores tombstoned rows', () => {
		const set = ownedDealIds([
			row(1, { sourceDealId: DEAL_A, deletedAt: '2026-12-02T00:00:00.000Z' }),
			row(2, { sourceDealId: DEAL_B })
		]);
		expect([...set]).toEqual([DEAL_B]);
	});

	it('still returns the id of a deal that no longer exists (no join)', () => {
		expect(ownedDealIds([row(1, { sourceDealId: DEAL_A })]).has(DEAL_A)).toBe(true);
	});

	it('remove clears the tag and Undo restores it', () => {
		const live = row(1, { sourceDealId: DEAL_A });
		const removed = { ...live, deletedAt: '2026-12-02T00:00:00.000Z' };
		const restored = { ...removed, deletedAt: undefined, updatedAt: '2026-12-03T00:00:00.000Z' };
		expect(ownedDealIds([live]).has(DEAL_A)).toBe(true);
		expect(ownedDealIds([removed]).has(DEAL_A)).toBe(false);
		expect(ownedDealIds([restored]).has(DEAL_A)).toBe(true);
	});
});
