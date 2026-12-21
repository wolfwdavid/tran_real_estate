import { describe, expect, test } from 'vitest';
import { portfolioDataSchema } from './schema';
import { buildPortfolioView, type ViewProperty } from './portfolio-view';
import { buildLargeSampleProperties } from './fixtures/large-sample-portfolio';
import { buildSampleProperties } from './fixtures/sample-portfolio';
import { buildSummary } from './summary-model';

const TODAY = '2026-12-21';
const sample = buildSampleProperties(TODAY);
const secret = (p: ViewProperty): ViewProperty => ({
	...p,
	name: `Secret Name ${p.id}`,
	address: `1 Secret Address ${p.id}`,
	notes: `Secret Note ${p.id}`
});

describe('buildSummary', () => {
	test('rows carry the view figures untouched', () => {
		const view = buildPortfolioView(sample, TODAY);
		const m = buildSummary(sample, TODAY, false);
		expect(m.rows).toHaveLength(sample.length);
		m.rows.forEach((r, i) => {
			const f = view.cards[i]!.figures;
			expect([r.rentMonthly, r.expensesMonthly, r.cashFlowMonthly]).toEqual([
				f.rentMonthly,
				f.expensesMonthly,
				f.cashFlowMonthly
			]);
			expect([r.loanBalanceCents, r.equityCents]).toEqual([f.loanBalanceCents, f.equityCents]);
		});
		expect(m.totals).toEqual(view.totals);
	});

	test('labels: address, then name when the address is blank; hidden is numbered', () => {
		const props = [sample[0]!, { ...sample[1]!, address: '  ' }];
		expect(buildSummary(props, TODAY, false).rows.map((r) => r.label)).toEqual([
			sample[0]!.address,
			sample[1]!.name
		]);
		expect(buildSummary(props, TODAY, true).rows.map((r) => r.label)).toEqual([
			'Property 1',
			'Property 2'
		]);
	});

	test('hidden mode leaks no name, address or note, and the lease list shares the labels', () => {
		const props = sample.map(secret);
		const m = buildSummary(props, TODAY, true);
		const json = JSON.stringify(m);
		for (const p of props) {
			for (const s of [p.name, p.address, p.notes]) expect(json).not.toContain(s);
		}
		expect(m.leaseItems.length).toBeGreaterThan(0);
		for (const l of m.leaseItems) {
			expect(m.rows.find((r) => r.id === l.propertyId)?.label).toBe(l.propertyName);
		}
		// Shown mode: notes still never appear.
		expect(JSON.stringify(buildSummary(props, TODAY, false))).not.toContain('Secret Note');
	});

	test('hidden mode replaces a free-text unit label with its position, shown mode keeps it', () => {
		const addr = '9 Larkspur Way #2';
		const props = sample.map((p) => ({
			...p,
			units: p.units.map((u, i) => ({ ...u, label: `${addr} ${p.id} ${i}` }))
		}));
		const hidden = buildSummary(props, TODAY, true);
		expect(JSON.stringify(hidden)).not.toContain('Larkspur');
		expect(hidden.leaseItems.length).toBeGreaterThan(0);
		for (const l of hidden.leaseItems) {
			const p = props.find((x) => x.id === l.propertyId)!;
			expect(l.label).toBe(`Unit ${p.units.findIndex((u) => u.id === l.unitId) + 1}`);
		}
		expect(JSON.stringify(buildSummary(props, TODAY, false))).toContain('Larkspur');
	});

	test('missing markers and last-entered text', () => {
		const m = buildSummary(sample, TODAY, false);
		expect(m.rows[1]!.loanBalanceCents).toBeNull();
		expect(m.rows[1]!.equityCents).toBeNull();
		expect(m.rows.every((r) => r.lastEntered === null)).toBe(true);
		const real = buildSummary([{ ...sample[0]!, updatedAt: '2026-12-12T12:00:00' }], TODAY, false);
		expect(real.rows[0]!.lastEntered).toBe('Last entered 12 Dec 2026');
	});

	test('subtitle singular and plural', () => {
		expect(buildSummary([{ ...sample[1]! }], TODAY, false).subtitle).toBe('1 property · 1 unit');
		expect(buildSummary(sample, TODAY, false).subtitle).toBe('3 properties · 5 units');
	});
});

describe('buildLargeSampleProperties', () => {
	const big = buildLargeSampleProperties(TODAY, 25);
	test('25 distinct records that validate', () => {
		expect(big).toHaveLength(25);
		expect(new Set(big.map((p) => p.address)).size).toBe(25);
		for (const p of big) expect(portfolioDataSchema.safeParse(p).success, p.name).toBe(true);
	});
	test('mixes null and set balances and lease ends in and out of the window', () => {
		expect(big.some((p) => p.loanBalance === null)).toBe(true);
		expect(big.some((p) => p.loanBalance !== null)).toBe(true);
		const ends = buildSummary(big, TODAY, false).leaseItems;
		expect(ends.some((e) => e.ended)).toBe(true);
		expect(ends.some((e) => !e.ended)).toBe(true);
		expect(buildSummary(big, TODAY, false).rows.length).toBe(25);
	});
});
