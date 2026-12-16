import { describe, expect, test } from 'vitest';
import { defaultExpenseLines, ownedFigures } from '@tran/core/finance';
import { buildPortfolioView, cardNotes, unitRows, type ViewProperty } from './portfolio-view';
import type { OwnedExpenseLine, OwnedUnit } from './schema';

const TODAY = '2026-12-16';

const lines = (tax: number | null, insurance: number | null): OwnedExpenseLine[] =>
	defaultExpenseLines()
		.filter((l): l is OwnedExpenseLine => l.kind !== 'vacancy')
		.map((l) => {
			if (l.kind === 'tax' && l.unit === 'usd') return { ...l, cents: tax };
			if (l.kind === 'insurance' && l.unit === 'usd') return { ...l, cents: insurance };
			return l;
		});

const unit = (n: number, over: Partial<OwnedUnit> = {}): OwnedUnit => ({
	id: `u${n}`,
	label: `Unit ${n}`,
	rentCents: 130_000,
	occupied: true,
	leaseEnd: null,
	...over
});

const prop = (over: Partial<ViewProperty> = {}): ViewProperty => ({
	id: 'p1',
	name: 'Test House',
	address: '',
	propertyType: null,
	units: [unit(1)],
	expenses: lines(30_000, 10_000),
	paymentCents: 90_000,
	loanBalance: { cents: 20_000_000, enteredOn: '2026-12-01' },
	valueEstimate: { cents: 30_000_000, enteredOn: '2026-12-01' },
	notes: '',
	...over
});

const notesOf = (p: ViewProperty) => cardNotes(ownedFigures(p), p);

describe('cardNotes', () => {
	test('a complete property has no notes', () => {
		expect(notesOf(prop())).toEqual([]);
	});
	test('no-balance: payment entered, loan balance blank', () => {
		expect(notesOf(prop({ loanBalance: null }))).toEqual(['no-balance']);
	});
	test('no-balance is not shown without a payment', () => {
		expect(notesOf(prop({ paymentCents: null, loanBalance: null }))).toEqual(['no-payment']);
	});
	test('no-payment: null payment and zero payment', () => {
		expect(notesOf(prop({ paymentCents: null }))).toEqual(['no-payment']);
		expect(notesOf(prop({ paymentCents: 0 }))).toEqual(['no-payment']);
	});
	test('none-occupied when no unit is occupied', () => {
		expect(notesOf(prop({ units: [unit(1, { occupied: false })] }))).toEqual(['none-occupied']);
	});
	test('no-tax and no-insurance follow analyze()', () => {
		expect(notesOf(prop({ expenses: lines(null, 10_000) }))).toEqual(['no-tax']);
		expect(notesOf(prop({ expenses: lines(30_000, null) }))).toEqual(['no-insurance']);
	});
	test('all notes come out in the spec order', () => {
		const p = prop({
			paymentCents: null,
			units: [unit(1, { occupied: false })],
			expenses: lines(null, null)
		});
		expect(notesOf(p)).toEqual(['no-payment', 'none-occupied', 'no-tax', 'no-insurance']);
	});
});

describe('unitRows', () => {
	const rows = (u: OwnedUnit) => unitRows(prop({ units: [u] }), TODAY)[0]!;
	test('occupied with a future lease end', () => {
		expect(rows(unit(1, { leaseEnd: '2027-01-30' }))).toMatchObject({
			status: 'occupied',
			rentText: '$1,300 a month',
			statusText: 'Occupied · lease ends 30 Jan 2027'
		});
	});
	test('occupied with no lease end date', () => {
		expect(rows(unit(1))).toMatchObject({
			status: 'occupied',
			statusText: 'Occupied · no lease end entered'
		});
	});
	test('occupied with a past lease end is ended', () => {
		expect(rows(unit(1, { leaseEnd: '2026-12-12' }))).toMatchObject({
			status: 'ended',
			statusText: 'Occupied · lease ended 12 Dec 2026'
		});
	});
	test('a lease ending today is not ended', () => {
		expect(rows(unit(1, { leaseEnd: TODAY })).status).toBe('occupied');
	});
	test('vacant keeps the listed rent and says it earns $0', () => {
		expect(rows(unit(1, { occupied: false, leaseEnd: '2020-01-01' }))).toMatchObject({
			status: 'vacant',
			rentText: '$1,300 listed, earns $0 now',
			statusText: ''
		});
	});
});

describe('buildPortfolioView', () => {
	test('Q1e property: figures equal the core math', () => {
		const p = prop({
			units: [unit(1), unit(2), unit(3, { occupied: false })]
		});
		const v = buildPortfolioView([p], TODAY);
		expect(v.cards).toHaveLength(1);
		expect(v.cards[0]!.figures).toEqual(ownedFigures(p));
		expect(v.cards[0]!.figures.rentMonthly).toBe(260_000);
		expect(v.cards[0]!.units).toHaveLength(3);
	});

	test('three-property totals equal a hand sum of ownedFigures', () => {
		const ps = [
			prop({ id: 'a' }),
			prop({ id: 'b', loanBalance: null, valueEstimate: null, paymentCents: null }),
			prop({ id: 'c', units: [unit(1), unit(2, { occupied: false })] })
		];
		const f = ps.map((p) => ownedFigures(p));
		const t = buildPortfolioView(ps, TODAY).totals;
		const sum = (g: (x: (typeof f)[number]) => number) => f.reduce((s, x) => s + g(x), 0);
		expect(t.rentMonthly).toBe(sum((x) => x.rentMonthly));
		expect(t.expensesMonthly).toBe(sum((x) => x.expensesMonthly));
		expect(t.cashFlowMonthly).toBe(sum((x) => x.cashFlowMonthly));
		expect(t.unitsOccupied).toBe(sum((x) => x.unitsOccupied));
		expect(t.unitsTotal).toBe(4);
		expect(t.debtCents).toBe(40_000_000);
		expect(t.equityCents).toBe(sum((x) => x.equityCents ?? 0));
		expect(t.equityCovered).toBe(2);
		expect(t.propertyCount).toBe(3);
	});

	test('lease ends carry ids and names, ended first', () => {
		const ps = [
			prop({ id: 'a', name: 'Alpha', units: [unit(1, { leaseEnd: '2027-01-10' })] }),
			prop({ id: 'b', name: 'Beta', units: [unit(2, { leaseEnd: '2026-12-01' })] }),
			prop({ id: 'c', name: 'Gamma', units: [unit(3, { leaseEnd: '2028-01-01' })] })
		];
		const v = buildPortfolioView(ps, TODAY);
		expect(v.leaseEnds.map((l) => [l.propertyId, l.propertyName, l.label, l.ended])).toEqual([
			['b', 'Beta', 'Unit 2', true],
			['a', 'Alpha', 'Unit 1', false]
		]);
		expect(v.anyDatesEntered).toBe(true);
	});

	test('anyDatesEntered ignores dates on vacant units and blank dates', () => {
		const ps = [prop({ units: [unit(1), unit(2, { occupied: false, leaseEnd: '2027-01-01' })] })];
		expect(buildPortfolioView(ps, TODAY).anyDatesEntered).toBe(false);
	});

	test('an empty list gives an empty view', () => {
		const v = buildPortfolioView([], TODAY);
		expect(v.cards).toEqual([]);
		expect(v.leaseEnds).toEqual([]);
		expect(v.totals.propertyCount).toBe(0);
	});
});
