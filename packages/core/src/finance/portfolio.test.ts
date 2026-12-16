// Owned-portfolio math (INV-10..INV-13): oracle against a live analyze() call, boundary tables
// and property tests.
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';

import { addDays } from '../crm/dates.js';
import { analyze } from './analyze.js';
import {
	LEASE_WINDOW_DAYS,
	MAX_OWNED_UNITS,
	MAX_UNIT_RENT_CENTS,
	daysBetween,
	leaseEnds,
	ownedFigures,
	ownedInputs,
	portfolioTotals,
	stampEntered,
	type OwnedMath,
	type OwnedUnitMath
} from './portfolio.js';
import type { DealInputs, ExpenseLine } from './types.js';

const RUNS = { numRuns: 500 };
const TODAY = '2026-12-16';

const pct = (id: string, kind: ExpenseLine['kind'], bps: number): ExpenseLine => ({
	id,
	kind,
	name: id,
	unit: 'pct',
	bps
});
const usd = (id: string, kind: ExpenseLine['kind'], cents: number | null): ExpenseLine => ({
	id,
	kind,
	name: id,
	unit: 'usd',
	cents
});
const unit = (id: string, rentCents: number, occupied: boolean, leaseEnd: string | null = null) =>
	({ id, label: `Unit ${id}`, rentCents, occupied, leaseEnd }) satisfies OwnedUnitMath;

const EXPENSES: ExpenseLine[] = [
	pct('mgmt', 'management', 800),
	pct('maint', 'maintenance', 500),
	pct('capex', 'capex', 500),
	usd('tax', 'tax', 30_000),
	usd('ins', 'insurance', 10_000)
];

function property(over: Partial<OwnedMath> = {}): OwnedMath {
	return {
		units: [unit('a', 130_000, true), unit('b', 130_000, true), unit('c', 130_000, false)],
		expenses: EXPENSES,
		paymentCents: 90_000,
		loanBalance: { cents: 15_000_000 },
		valueEstimate: { cents: 30_000_000 },
		...over
	};
}

describe('ownedFigures oracle (INV-10)', () => {
	test('matches a live analyze() call on a hand-built all-cash shell', () => {
		const p = property();
		const shell: DealInputs = {
			priceCents: 30_000_000,
			closing: { unit: 'usd', cents: 0 },
			repairsCents: 0,
			financing: { kind: 'cash' },
			rentCents: 260_000,
			otherIncomeCents: 0,
			expenses: EXPENSES
		};
		const a = analyze(shell);
		const f = ownedFigures(p);
		expect(f.rentMonthly).toBe(a.gsiMonthly);
		expect(f.rentMonthly).toBe(260_000);
		expect(f.expensesMonthly).toBe(a.opexMonthly);
		expect(f.noiMonthly).toBe(a.noiMonthly);
		expect(f.noiAnnual).toBe(a.noiAnnual);
		expect(f.capRatePct).toBe(a.capRatePct);
		expect(f.cashFlowMonthly).toBe(a.noiMonthly - 90_000);
		expect(f.cashFlowAnnual).toBe((a.noiMonthly - 90_000) * 12);
		expect(f.dscr).toBe(a.noiAnnual / 1_080_000);
		expect(f.equityCents).toBe(15_000_000);
		expect(f.unitsTotal).toBe(3);
		expect(f.unitsOccupied).toBe(2);
		expect(f.anyOccupied).toBe(true);
		expect(f.missing).toEqual(a.missing);
	});

	test('passes missing tax and insurance through from analyze()', () => {
		const f = ownedFigures(
			property({ expenses: [usd('tax', 'tax', null), usd('ins', 'insurance', null)] })
		);
		expect(f.missing).toEqual(['property-tax', 'insurance']);
	});
});

describe('vacancy is never modelled (D-02, mutation 1)', () => {
	test('a vacant unit with a huge rent changes no figure', () => {
		const base = ownedFigures(property());
		const withHuge = ownedFigures(
			property({ units: [...property().units, unit('z', 99_000_000, false)] })
		);
		expect(withHuge).toEqual({ ...base, unitsTotal: 4 });
	});

	test('a vacancy-kind line does not change expenses or NOI', () => {
		const base = ownedFigures(property());
		const withLine = ownedFigures(
			property({ expenses: [...EXPENSES, pct('vac', 'vacancy', 1000)] })
		);
		expect(withLine.expensesMonthly).toBe(base.expensesMonthly);
		expect(withLine.noiMonthly).toBe(base.noiMonthly);
		expect(ownedInputs(property({ expenses: [pct('vac', 'vacancy', 1000)] })).expenses).toEqual([]);
	});

	test('an all-vacant property has rent 0 and only dollar lines in expenses', () => {
		const f = ownedFigures(property({ units: [unit('a', 130_000, false)], paymentCents: null }));
		expect(f.rentMonthly).toBe(0);
		expect(f.anyOccupied).toBe(false);
		expect(f.expensesMonthly).toBe(40_000);
		expect(f.noiMonthly).toBe(-40_000);
	});
});

describe('payment, cash flow and DSCR (D-09, D-12, mutation 2)', () => {
	test('no payment and payment 0 give dscr null and cash flow equal to NOI', () => {
		for (const paymentCents of [null, 0]) {
			const f = ownedFigures(property({ paymentCents }));
			expect(f.dscr).toBeNull();
			expect(f.cashFlowMonthly).toBe(f.noiMonthly);
		}
	});

	test('payment 1 cent gives a finite dscr', () => {
		const f = ownedFigures(property({ paymentCents: 1 }));
		expect(Number.isFinite(f.dscr)).toBe(true);
		expect(f.dscr).toBe(f.noiAnnual / 12);
	});

	test('cash flow subtracts the payment', () => {
		const f = ownedFigures(property({ paymentCents: 90_000 }));
		expect(f.cashFlowMonthly).not.toBe(f.noiMonthly);
		expect(f.noiMonthly - f.cashFlowMonthly).toBe(90_000);
	});

	test('a negative cash flow stays negative', () => {
		const f = ownedFigures(property({ paymentCents: 10_000_000 }));
		expect(f.cashFlowMonthly).toBeLessThan(0);
		expect(f.cashFlowAnnual).toBe(f.cashFlowMonthly * 12);
	});
});

describe('value and equity (INV-12, D-10, D-24, mutation 3)', () => {
	test('no value gives null cap rate and null equity', () => {
		const f = ownedFigures(property({ valueEstimate: null }));
		expect(f.capRatePct).toBeNull();
		expect(f.equityCents).toBeNull();
		expect(f.valueEstimateCents).toBeNull();
	});

	test('value without a balance gives equity equal to the value', () => {
		const f = ownedFigures(property({ loanBalance: null }));
		expect(f.equityCents).toBe(30_000_000);
		expect(f.loanBalanceCents).toBeNull();
	});

	test('equity is value minus balance, and can go negative', () => {
		expect(ownedFigures(property()).equityCents).toBe(15_000_000);
		expect(ownedFigures(property({ loanBalance: { cents: 40_000_000 } })).equityCents).toBe(
			-10_000_000
		);
	});

	test('totals count coverage and leave the unvalued property out of equity', () => {
		const items = [
			property(),
			property({ loanBalance: null }),
			property({ valueEstimate: { cents: 10_000_000 }, loanBalance: { cents: 2_000_000 } }),
			property({ valueEstimate: null, loanBalance: { cents: 5_000_000 } })
		];
		const t = portfolioTotals(items);
		expect(t.propertyCount).toBe(4);
		expect(t.equityCovered).toBe(3);
		expect(t.equityCents).toBe(15_000_000 + 30_000_000 + 8_000_000);
		expect(t.debtCents).toBe(15_000_000 + 2_000_000 + 5_000_000);
		expect(t.debtCount).toBe(3);
	});

	test('no balances give null debt, no values give null equity', () => {
		const t = portfolioTotals([property({ loanBalance: null, valueEstimate: null })]);
		expect(t.debtCents).toBeNull();
		expect(t.debtCount).toBe(0);
		expect(t.equityCents).toBeNull();
		expect(t.equityCovered).toBe(0);
	});

	test('an empty portfolio has zero sums and null occupancy', () => {
		const t = portfolioTotals([]);
		expect(t.propertyCount).toBe(0);
		expect(t.rentMonthly).toBe(0);
		expect(t.occupancyPct).toBeNull();
		expect(t.debtCents).toBeNull();
		expect(t.equityCents).toBeNull();
	});
});

describe('occupancy percent (D-04)', () => {
	const occ = (n: number, total: number): OwnedMath =>
		property({
			units: Array.from({ length: total }, (_, i) => unit(String(i), 100_000, i < n))
		});
	test.each([
		[7, 8, 88],
		[1, 3, 33],
		[2, 3, 67],
		[0, 4, 0],
		[4, 4, 100]
	])('%i of %i units is %i%%', (n, total, expected) => {
		const t = portfolioTotals([occ(n, total)]);
		expect(t.unitsOccupied).toBe(n);
		expect(t.unitsTotal).toBe(total);
		expect(t.occupancyPct).toBe(expected);
	});
	test('zero units gives null', () => {
		expect(portfolioTotals([property({ units: [] })]).occupancyPct).toBeNull();
	});
});

describe('leaseEnds (INV-13, D-06, mutation 8)', () => {
	const one = (u: OwnedUnitMath, name = 'P', id = 'p') => [{ id, name, units: [u] }];
	const dayOffset = (n: number) => addDays(TODAY, n);

	test.each([
		[0, true],
		[1, true],
		[89, true],
		[90, true],
		[91, false],
		[-1, true],
		[-400, true]
	])('lease %i days from today kept: %s', (n, kept) => {
		const res = leaseEnds(one(unit('u', 1, true, dayOffset(n))), TODAY);
		expect(res.length).toBe(kept ? 1 : 0);
		if (kept) {
			expect(res[0]!.daysFromToday).toBe(n);
			expect(res[0]!.ended).toBe(n < 0);
		}
	});

	test('day 90 is included and day 91 is not (window constant)', () => {
		expect(LEASE_WINDOW_DAYS).toBe(90);
		expect(leaseEnds(one(unit('u', 1, true, dayOffset(90))), TODAY)).toHaveLength(1);
		expect(leaseEnds(one(unit('u', 1, true, dayOffset(91))), TODAY)).toHaveLength(0);
	});

	test('vacant, no-date and invalid-date units are dropped', () => {
		const props = [
			{
				id: 'p',
				name: 'P',
				units: [
					unit('v', 1, false, dayOffset(5)),
					unit('n', 1, true, null),
					unit('bad', 1, true, '2026-13-45'),
					unit('junk', 1, true, 'next spring')
				]
			}
		];
		expect(leaseEnds(props, TODAY)).toEqual([]);
	});

	test('ended first (most overdue first), then soonest, ties by property then label', () => {
		const props = [
			{
				id: 'p2',
				name: 'Beta',
				units: [unit('x', 1, true, dayOffset(10)), unit('y', 1, true, dayOffset(-5))]
			},
			{
				id: 'p1',
				name: 'Alpha',
				units: [unit('w', 1, true, dayOffset(10)), unit('z', 1, true, dayOffset(-400))]
			}
		];
		expect(leaseEnds(props, TODAY).map((r) => `${r.propertyName}/${r.unitId}`)).toEqual([
			'Alpha/z',
			'Beta/y',
			'Alpha/w',
			'Beta/x'
		]);
	});

	test('month, year and leap-day boundaries', () => {
		expect(daysBetween('2028-02-28', '2028-02-29')).toBe(1);
		expect(daysBetween('2028-02-29', '2028-03-01')).toBe(1);
		expect(daysBetween('2027-12-31', '2028-01-01')).toBe(1);
		expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
		expect(daysBetween('2026-12-16', '2026-12-15')).toBe(-1);
		expect(leaseEnds(one(unit('u', 1, true, '2028-02-29')), '2028-02-28')[0]!.daysFromToday).toBe(
			1
		);
	});

	test('a custom window narrows the result', () => {
		expect(leaseEnds(one(unit('u', 1, true, dayOffset(30))), TODAY, 29)).toHaveLength(0);
		expect(leaseEnds(one(unit('u', 1, true, dayOffset(30))), TODAY, 30)).toHaveLength(1);
	});
});

describe('stampEntered (D-11, mutation 7)', () => {
	const prev = { cents: 100_000, enteredOn: '2026-01-05' };
	test('unchanged cents keeps the object and its date', () => {
		const next = stampEntered(prev, 100_000, TODAY);
		expect(next).toBe(prev);
		expect(next!.enteredOn).toBe('2026-01-05');
	});
	test('changed cents gets today', () => {
		expect(stampEntered(prev, 110_000, TODAY)).toEqual({ cents: 110_000, enteredOn: TODAY });
	});
	test('first entry gets today', () => {
		expect(stampEntered(null, 5, TODAY)).toEqual({ cents: 5, enteredOn: TODAY });
	});
	test('null clears', () => {
		expect(stampEntered(prev, null, TODAY)).toBeNull();
		expect(stampEntered(null, null, TODAY)).toBeNull();
	});
	test('changing back to the old value gets today', () => {
		const changed = stampEntered(prev, 110_000, '2026-06-01');
		expect(stampEntered(changed, 100_000, TODAY)).toEqual({ cents: 100_000, enteredOn: TODAY });
	});
});

describe('limits (T-25-01)', () => {
	test('worst-case occupied rent stays within MAX_CENTS and is finite', () => {
		const units = Array.from({ length: MAX_OWNED_UNITS }, (_, i) =>
			unit(String(i), MAX_UNIT_RENT_CENTS, true)
		);
		const f = ownedFigures(property({ units, valueEstimate: { cents: 1 } }));
		expect(f.rentMonthly).toBe(MAX_OWNED_UNITS * MAX_UNIT_RENT_CENTS);
		expect(Number.isFinite(f.capRatePct)).toBe(true);
		expect(Number.isSafeInteger(f.noiAnnual)).toBe(true);
	});
});

const unitArb = fc.record({
	id: fc.uuid(),
	label: fc.string({ maxLength: 8 }),
	rentCents: fc.integer({ min: 0, max: MAX_UNIT_RENT_CENTS }),
	occupied: fc.boolean(),
	leaseEnd: fc.option(
		fc.integer({ min: -500, max: 500 }).map((n) => addDays(TODAY, n)),
		{ nil: null }
	)
});
const expenseArb: fc.Arbitrary<ExpenseLine> = fc.oneof(
	fc.record({
		id: fc.uuid(),
		kind: fc.constantFrom('vacancy', 'management', 'maintenance', 'capex', 'custom' as const),
		name: fc.constant('x'),
		unit: fc.constant('pct' as const),
		bps: fc.option(fc.integer({ min: 0, max: 10_000 }), { nil: null })
	}),
	fc.record({
		id: fc.uuid(),
		kind: fc.constantFrom('tax', 'insurance', 'hoa', 'utilities', 'vacancy' as const),
		name: fc.constant('x'),
		unit: fc.constant('usd' as const),
		cents: fc.option(fc.integer({ min: 0, max: 100_000_000 }), { nil: null })
	})
);
const propArb: fc.Arbitrary<OwnedMath> = fc.record({
	units: fc.array(unitArb, { minLength: 1, maxLength: MAX_OWNED_UNITS }),
	expenses: fc.array(expenseArb, { maxLength: 8 }),
	paymentCents: fc.option(fc.integer({ min: 0, max: 100_000_000 }), { nil: null }),
	loanBalance: fc.option(fc.record({ cents: fc.integer({ min: 0, max: 5_000_000_000 }) }), {
		nil: null
	}),
	valueEstimate: fc.option(fc.record({ cents: fc.integer({ min: 1, max: 5_000_000_000 }) }), {
		nil: null
	})
});

describe('property tests', () => {
	test('appending a vacant unit never changes the figures', () => {
		fc.assert(
			fc.property(propArb, unitArb, (p, extra) => {
				const a = ownedFigures(p);
				const b = ownedFigures({ ...p, units: [...p.units, { ...extra, occupied: false }] });
				expect({ ...b, unitsTotal: 0 }).toEqual({ ...a, unitsTotal: 0 });
			}),
			RUNS
		);
	});

	test('lease ends are sorted, occupied only and within the window', () => {
		fc.assert(
			fc.property(fc.array(propArb, { maxLength: 3 }), (ps) => {
				const props = ps.map((p, i) => ({ id: `p${i}`, name: `N${i % 2}`, units: p.units }));
				const res = leaseEnds(props, TODAY);
				const occupiedIds = new Set(
					props.flatMap((p) => p.units.filter((u) => u.occupied).map((u) => u.id))
				);
				const endedCount = res.filter((r) => r.ended).length;
				res.forEach((r, i) => {
					expect(occupiedIds.has(r.unitId)).toBe(true);
					expect(r.daysFromToday).toBeLessThanOrEqual(LEASE_WINDOW_DAYS);
					expect(r.ended).toBe(i < endedCount);
					if (i > 0 && r.ended === res[i - 1]!.ended) {
						expect(r.daysFromToday).toBeGreaterThanOrEqual(res[i - 1]!.daysFromToday);
					}
				});
			}),
			RUNS
		);
	});

	test('every numeric output is finite or null', () => {
		fc.assert(
			fc.property(propArb, (p) => {
				for (const v of Object.values(ownedFigures(p))) {
					if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
				}
			}),
			RUNS
		);
	});

	test('totals equal the sum of per-property figures', () => {
		fc.assert(
			fc.property(fc.array(propArb, { maxLength: 5 }), (ps) => {
				const fs = ps.map(ownedFigures);
				const t = portfolioTotals(ps);
				const sum = (pick: (f: (typeof fs)[number]) => number) =>
					fs.reduce((s, f) => s + pick(f), 0);
				expect(t.rentMonthly).toBe(sum((f) => f.rentMonthly));
				expect(t.expensesMonthly).toBe(sum((f) => f.expensesMonthly));
				expect(t.noiMonthly).toBe(sum((f) => f.noiMonthly));
				expect(t.cashFlowMonthly).toBe(sum((f) => f.cashFlowMonthly));
				expect(t.paymentCents).toBe(sum((f) => f.paymentCents ?? 0));
				expect(t.unitsTotal).toBe(sum((f) => f.unitsTotal));
				expect(t.unitsOccupied).toBe(sum((f) => f.unitsOccupied));
				expect(t.equityCovered).toBe(fs.filter((f) => f.equityCents !== null).length);
			}),
			RUNS
		);
	});
});
