// What-if levers (INV-07, INV-08): centre equality, integer units, slider bounds, availability.
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';

import { analyze } from './analyze.js';
import { dealArb } from './arbitraries.js';
import { MAX_CENTS } from './money.js';
import { parseRateInput } from './parse.js';
import { REFERENCE_CASES } from './reference-cases.js';
import {
	applySensitivity,
	breakEvens,
	clampToBounds,
	leverAvailability,
	leverBaselines,
	leverBounds,
	leverIndexOf,
	leverValueAt
} from './sensitivity.js';
import type { DealInputs, ExpenseLine } from './types.js';

const RUNS = { numRuns: 500 };
const A = REFERENCE_CASES.find((c) => c.id === 'A')!.inputs;

function allFinite(value: unknown): boolean {
	if (typeof value === 'number') return Number.isFinite(value);
	if (value === null || typeof value !== 'object') return true;
	return Object.values(value).every(allFinite);
}

const withRate = (d: DealInputs, pct: number | null): DealInputs => ({
	...d,
	financing: { kind: 'mortgage', downBps: 2000, termYears: 30, annualRatePct: pct }
});

describe('centre equals the saved result', () => {
	test.each(REFERENCE_CASES)('nine reference deals: $id - $title', ({ inputs }) => {
		expect(applySensitivity(inputs, {})).toBe(inputs);
		const b = leverBaselines(inputs);
		const all = { rentCents: b.rentCents, rateMilli: b.rateMilli, vacancyBps: b.vacancyBps };
		expect(applySensitivity(inputs, all)).toBe(inputs);
		expect(analyze(applySensitivity(inputs, all))).toEqual(analyze(inputs));
	});

	test('centre is the identical object (null levers)', () => {
		expect(applySensitivity(A, { rentCents: null, rateMilli: null, vacancyBps: null })).toBe(A);
	});

	test('override equal to baseline is treated as not set', () => {
		expect(applySensitivity(A, { rentCents: A.rentCents })).toBe(A);
		expect(applySensitivity(A, { rateMilli: 7000 })).toBe(A);
		expect(applySensitivity(A, { vacancyBps: 500 })).toBe(A);
	});

	test('generated deals: centre identical, outputs finite for in-bounds levers', () => {
		fc.assert(
			fc.property(dealArb, fc.integer({ min: -20, max: 20 }), (d, i) => {
				const b = leverBaselines(d);
				expect(applySensitivity(d, {})).toBe(d);
				expect(analyze(applySensitivity(d, { rentCents: b.rentCents }))).toEqual(analyze(d));
				const levers = {
					rentCents: leverValueAt('rent', b.rentCents, i),
					rateMilli: b.rateMilli === null ? null : leverValueAt('rate', b.rateMilli, i % 13),
					vacancyBps: b.vacancyBps === null ? null : leverValueAt('vacancy', b.vacancyBps, i % 11)
				};
				const clamped = {
					rentCents: clampToBounds('rent', b.rentCents, levers.rentCents).value,
					rateMilli:
						b.rateMilli === null || levers.rateMilli === null
							? null
							: clampToBounds('rate', b.rateMilli, levers.rateMilli).value,
					vacancyBps:
						b.vacancyBps === null || levers.vacancyBps === null
							? null
							: clampToBounds('vacancy', b.vacancyBps, levers.vacancyBps).value
				};
				return allFinite(analyze(applySensitivity(d, clamped)));
			}),
			RUNS
		);
	});
});

describe('what-if numbers (reference case A)', () => {
	test('rent +10%, rate +1 point, vacancy +2 points match a hand-built deal', () => {
		const adjusted = applySensitivity(A, { rentCents: 220_000, rateMilli: 8000, vacancyBps: 700 });
		const handBuilt: DealInputs = {
			...A,
			rentCents: 220_000,
			financing: { kind: 'mortgage', downBps: 2000, annualRatePct: 8, termYears: 30 },
			expenses: A.expenses.map((l) => (l.kind === 'vacancy' ? { ...l, bps: 700 } : l))
		};
		const got = analyze(adjusted);
		expect(got).toEqual(analyze(handBuilt));
		// GSI 220000, vacancy 15400, EGI 204600, mgmt 16368, maint+capex 11000 each, tax+ins 30000:
		// opex 68368, NOI 136232. $160,000 at 8% over 30 years is $1,174.02.
		expect(got.noiMonthly).toBe(136_232);
		expect(got.paymentMonthly).toBe(117_402);
		expect(got.cashFlowMonthly).toBe(136_232 - 117_402);
	});

	test('only the levers that differ change the deal', () => {
		const r = applySensitivity(A, { rentCents: 210_000 });
		expect(r.rentCents).toBe(210_000);
		expect(r.financing).toBe(A.financing);
		expect(r.expenses).toBe(A.expenses);
		const v = applySensitivity(A, { vacancyBps: 800 });
		expect(v.expenses.map((l) => l.id)).toEqual(A.expenses.map((l) => l.id));
		expect(v.expenses.find((l) => l.kind === 'vacancy')).toMatchObject({ unit: 'pct', bps: 800 });
	});

	test('rate and vacancy overrides are ignored when the lever does not apply', () => {
		const cash: DealInputs = { ...A, financing: { kind: 'cash' } };
		expect(applySensitivity(cash, { rateMilli: 5000 })).toBe(cash);
		const blank = withRate(A, null);
		expect(applySensitivity(blank, { rateMilli: 5000 })).toBe(blank);
		const dollar: DealInputs = {
			...A,
			expenses: A.expenses.map((l) =>
				l.kind === 'vacancy'
					? { id: l.id, kind: l.kind, name: l.name, unit: 'usd' as const, cents: 5000 }
					: l
			)
		};
		expect(applySensitivity(dollar, { vacancyBps: 900 })).toBe(dollar);
	});
});

describe('rate unit', () => {
	const textOf = (m: number) => (m / 1000).toFixed(3);
	const parsed = (m: number) => {
		const r = parseRateInput(textOf(m));
		return r.ok ? r.value : null;
	};
	const applied = (m: number) => {
		const out = applySensitivity(A, { rateMilli: m });
		return out.financing.kind === 'mortgage' ? out.financing.annualRatePct : undefined;
	};

	test('rate unit matches parseRateInput for every thousandth 0..25000', () => {
		for (let m = 0; m <= 25_000; m++) {
			if (m === 7000) continue; // baseline: not applied, equals 7 anyway
			expect(applied(m)).toBe(parsed(m));
		}
	});

	test.each([9, 13, 18, 59, 6750, 6875, 7125, 25000])(
		'rate unit matches parseRateInput at %i',
		(m) => {
			expect(applied(m)).toBe(parsed(m));
		}
	);
});

describe('bounds and index', () => {
	test('rent bounds and steps', () => {
		expect(leverBounds('rent', 185_000)).toEqual({
			min: 148_000,
			max: 222_000,
			minIndex: -20,
			maxIndex: 20
		});
		expect(leverValueAt('rent', 185_000, 5)).toBe(194_250);
		for (const l of ['rent', 'rate', 'vacancy'] as const)
			expect(leverValueAt(l, 1234, 0)).toBe(1234);
	});

	test('bounds clip at 0 and 25 (rate)', () => {
		expect(leverBounds('rate', 6000)).toEqual({
			min: 3000,
			max: 9000,
			minIndex: -12,
			maxIndex: 12
		});
		expect(leverBounds('rate', 1000)).toMatchObject({ min: 0, minIndex: -4 });
		expect(leverBounds('rate', 24_000)).toMatchObject({ max: 25_000, maxIndex: 4 });
		expect(leverValueAt('rate', 6000, 3)).toBe(6750);
		expect(leverValueAt('rate', 6875, 0)).toBe(6875);
	});

	test('vacancy never below 0 or above 100', () => {
		expect(leverBounds('vacancy', 500)).toEqual({ min: 0, max: 1500, minIndex: -5, maxIndex: 10 });
		expect(leverBounds('vacancy', 9800)).toMatchObject({ max: 10_000, maxIndex: 2 });
		expect(leverBounds('vacancy', 550)).toMatchObject({ min: 0, minIndex: -5 });
		expect(leverValueAt('vacancy', 550, 0)).toBe(550);
	});

	test('rent upper bound never exceeds MAX_CENTS', () => {
		const b = leverBounds('rent', 9_900_000_000);
		expect(b.max).toBeLessThanOrEqual(10_000_000_000);
		expect(leverValueAt('rent', 9_900_000_000, b.maxIndex)).toBeLessThanOrEqual(10_000_000_000);
	});

	test('index is the nearest step', () => {
		expect(leverIndexOf('rent', 185_000, 195_000)).toBe(5);
		expect(leverIndexOf('rent', 185_000, 194_999)).toBe(5);
		expect(leverIndexOf('rate', 6000, 6130)).toBe(1);
		expect(leverIndexOf('rent', 0, 5000)).toBe(0);
		expect(leverIndexOf('rent', 185_000, 999_999)).toBe(20);
	});

	test('typed value kept exactly inside the bounds', () => {
		expect(clampToBounds('rent', 185_000, 191_234)).toEqual({ value: 191_234, clamped: false });
		expect(clampToBounds('rate', 6875, 6130)).toEqual({ value: 6130, clamped: false });
	});

	test('typed value pulled back to the limit outside the bounds', () => {
		expect(clampToBounds('rent', 185_000, 300_000)).toEqual({ value: 222_000, clamped: true });
		expect(clampToBounds('rent', 185_000, 1)).toEqual({ value: 148_000, clamped: true });
		expect(clampToBounds('rate', 6000, 25_000)).toEqual({ value: 9000, clamped: true });
	});
});

describe('availability', () => {
	const ok = { ok: true };
	test('a normal mortgage deal has all three levers', () => {
		expect(leverAvailability(A)).toEqual({ rent: ok, rate: ok, vacancy: ok });
	});
	test('zero rent disables rent', () => {
		expect(leverAvailability({ ...A, rentCents: 0 }).rent).toEqual({
			ok: false,
			reason: 'zero-rent'
		});
	});
	test('cash deal and blank rate disable the rate', () => {
		expect(leverAvailability({ ...A, financing: { kind: 'cash' } }).rate).toEqual({
			ok: false,
			reason: 'cash'
		});
		expect(leverAvailability(withRate(A, null)).rate).toEqual({ ok: false, reason: 'blank-rate' });
	});
	test('zero loan disables the rate', () => {
		const full: DealInputs = {
			...A,
			financing: { kind: 'mortgage', downBps: 10_000, annualRatePct: 7, termYears: 30 }
		};
		expect(leverAvailability(full).rate).toEqual({ ok: false, reason: 'zero-loan' });
	});
	test('dollar vacancy line disables the vacancy lever, no line likewise', () => {
		const dollar: DealInputs = {
			...A,
			expenses: A.expenses.map((l) =>
				l.kind === 'vacancy'
					? { id: l.id, kind: l.kind, name: l.name, unit: 'usd' as const, cents: 5000 }
					: l
			)
		};
		expect(leverAvailability(dollar).vacancy).toEqual({ ok: false, reason: 'vacancy-dollar' });
		const none: DealInputs = { ...A, expenses: A.expenses.filter((l) => l.kind !== 'vacancy') };
		expect(leverAvailability(none).vacancy).toEqual({ ok: false, reason: 'no-vacancy-line' });
	});
});

// ---- break-evens (INV-09) ----------------------------------------------------------------------

/** Scales percent lines down so they total at most `cap` basis points (as properties.test.ts does). */
function capPercentLines(lines: ExpenseLine[], cap: number): ExpenseLine[] {
	const total = lines.reduce((s, l) => s + (l.unit === 'pct' ? (l.bps ?? 0) : 0), 0);
	if (total <= cap) return lines;
	return lines.map((l) =>
		l.unit === 'pct' ? { ...l, bps: Math.floor(((l.bps ?? 0) * cap) / total) } : l
	);
}

/** A generated deal that always has a loan and a rate, with capped percent lines. */
const loanDealArb = dealArb.map((d): DealInputs => {
	const f = d.financing;
	return {
		...d,
		expenses: capPercentLines(d.expenses, 6000),
		financing: {
			kind: 'mortgage',
			downBps: f.kind === 'mortgage' ? Math.min(f.downBps, 9000) : 2000,
			annualRatePct: f.kind === 'mortgage' ? (f.annualRatePct ?? 6.5) : 6.5,
			termYears: f.kind === 'mortgage' ? f.termYears : 30
		}
	};
});

const cfOk = (d: DealInputs) => {
	const cf = analyze(d).cashFlowMonthly;
	return cf !== null && cf >= 0;
};
const withRent = (d: DealInputs, r: number): DealInputs => ({ ...d, rentCents: r });
const withVacancy = (d: DealInputs, bps: number): DealInputs => ({
	...d,
	expenses: d.expenses.map((l) => (l.kind === 'vacancy' ? { ...l, bps } : l))
});
const withMilli = (d: DealInputs, m: number): DealInputs =>
	d.financing.kind === 'mortgage'
		? { ...d, financing: { ...d.financing, annualRatePct: m / 1000 } }
		: d;
const dollarVacancy = (d: DealInputs): DealInputs => ({
	...d,
	expenses: d.expenses.map((l) =>
		l.kind === 'vacancy'
			? { id: l.id, kind: l.kind, name: l.name, unit: 'usd' as const, cents: 5000 }
			: l
	)
});

describe('break-evens: adjacent crossing properties', () => {
	test('pinned: rounding jitter does not leave the rent break-even a dollar high (seed 488853598)', () => {
		const d: DealInputs = {
			priceCents: 66571290,
			closing: { unit: 'usd', cents: 0 },
			repairsCents: 0,
			financing: { kind: 'mortgage', downBps: 2000, annualRatePct: 6.5, termYears: 30 },
			rentCents: 0,
			otherIncomeCents: 13496,
			expenses: [
				{ id: 'vacancy', kind: 'vacancy', name: 'Vacancy allowance', unit: 'pct', bps: 998 },
				{
					id: 'management',
					kind: 'management',
					name: 'Property management',
					unit: 'pct',
					bps: 1593
				},
				{ id: 'maintenance', kind: 'maintenance', name: 'Maintenance', unit: 'pct', bps: 1247 },
				{ id: 'capex', kind: 'capex', name: 'Capital reserves', unit: 'pct', bps: 1958 },
				{ id: 'tax', kind: 'tax', name: 'Property tax', unit: 'usd', cents: 288336 },
				{ id: 'insurance', kind: 'insurance', name: 'Insurance', unit: 'usd', cents: 1 },
				{ id: 'hoa', kind: 'hoa', name: 'HOA dues', unit: 'usd', cents: null },
				{
					id: 'utilities',
					kind: 'utilities',
					name: 'Owner-paid utilities',
					unit: 'usd',
					cents: null
				},
				{ id: 'custom-0', kind: 'custom', name: 'Other', unit: 'pct', bps: 202 }
			]
		} as DealInputs;
		const r = breakEvens(d).rentCashFlow;
		expect(r.value).not.toBeNull();
		expect(cfOk(withRent(d, r.value!))).toBe(true);
		expect(cfOk(withRent(d, r.value! - 100))).toBe(false);
	});

	test('vacancy and rate: adjacent crossing, g(x) and not g(x + 1)', () => {
		fc.assert(
			fc.property(loanDealArb, (d) => {
				const b = breakEvens(d);
				if (b.vacancyCashFlow.value !== null) {
					const x = b.vacancyCashFlow.value;
					expect(cfOk(withVacancy(d, x))).toBe(true);
					expect(cfOk(withVacancy(d, x + 1))).toBe(false);
				}
				if (b.rateCashFlow.value !== null) {
					const x = b.rateCashFlow.value;
					expect(x).toBeGreaterThanOrEqual(0);
					expect(x).toBeLessThan(25_000);
					expect(cfOk(withMilli(d, x))).toBe(true);
					expect(cfOk(withMilli(d, x + 1))).toBe(false);
				}
			}),
			RUNS
		);
	});

	test('rent is rounded up to a whole dollar and still satisfies cash flow >= 0', () => {
		fc.assert(
			fc.property(loanDealArb, (d) => {
				const r = breakEvens(d).rentCashFlow;
				if (r.value === null) return;
				expect(r.value % 100).toBe(0);
				expect(cfOk(withRent(d, r.value))).toBe(true);
				// adjacent crossing: the dollar below the shown rent does not pass
				if (r.value > 0) expect(cfOk(withRent(d, r.value - 100))).toBe(false);
			}),
			RUNS
		);
	});

	test('DSCR break-even equals cash-flow break-even whenever a loan exists', () => {
		fc.assert(
			fc.property(loanDealArb, (d) => {
				const b = breakEvens(d);
				if (analyze(d).paymentMonthly === 0) return;
				expect(b.rentDscr.value).toBe(b.rentCashFlow.value);
				expect(b.rentDscr.reason === null).toBe(b.rentCashFlow.reason === null);
			}),
			RUNS
		);
	});

	test('all outputs finite and in range', () => {
		fc.assert(
			fc.property(dealArb, (d) => {
				const b = breakEvens(d);
				expect(allFinite(b)).toBe(true);
				for (const e of Object.values(b)) {
					expect(e.value !== null || e.reason !== null).toBe(true);
				}
				if (b.rentCashFlow.value !== null) {
					expect(b.rentCashFlow.value).toBeLessThanOrEqual(MAX_CENTS);
				}
			}),
			RUNS
		);
	});
});

describe('break-evens: reference case A', () => {
	test('A solves all four, rent rounded up to a whole dollar', () => {
		const b = breakEvens(A);
		for (const e of Object.values(b)) {
			expect(e.reason).toBeNull();
			expect(e.value).not.toBeNull();
		}
		expect(b.rentCashFlow.value! % 100).toBe(0);
		expect(b.rentCashFlow.value!).toBeLessThan(A.rentCents);
		expect(b.rentDscr.value).toBe(b.rentCashFlow.value);
	});

	test('follows the other levers (D-14)', () => {
		const base = breakEvens(A);
		const moved = breakEvens(applySensitivity(A, { rentCents: 230_000 }));
		expect(moved.vacancyCashFlow.value).not.toBe(base.vacancyCashFlow.value);
		expect(moved.rateCashFlow.value).not.toBe(base.rateCashFlow.value);
		// the solved lever is overwritten, so the rent readout does not depend on the rent lever
		expect(moved.rentCashFlow).toEqual(base.rentCashFlow);
		const rate = breakEvens(applySensitivity(A, { rateMilli: 9000 }));
		expect(rate.rentCashFlow.value).toBeGreaterThan(base.rentCashFlow.value!);
	});

	test('200 calls finish well under the ceiling', () => {
		const t = Date.now();
		for (let i = 0; i < 200; i++) breakEvens(A);
		expect(Date.now() - t).toBeLessThan(2000);
	});
});

describe('break-evens: reasons', () => {
	const cash: DealInputs = { ...A, financing: { kind: 'cash' } };
	const zeroLoan: DealInputs = {
		...A,
		financing: { kind: 'mortgage', downBps: 10_000, annualRatePct: 7, termYears: 30 }
	};

	test.each([
		['cash deal', cash],
		['a $0 loan', zeroLoan]
	])('no loan: %s has no rate or DSCR readout, rent and vacancy still solve', (_n, d) => {
		const b = breakEvens(d);
		expect(b.rateCashFlow).toEqual({ value: null, reason: 'no-loan-rate' });
		expect(b.rentDscr).toEqual({ value: null, reason: 'no-loan-dscr' });
		expect(
			b.vacancyCashFlow.reason === null || b.vacancyCashFlow.reason.startsWith('vacancy')
		).toBe(true);
		expect(b.rentCashFlow.value).not.toBeNull();
		// with no loan, cash flow is NOI: the shown rent is the first whole dollar with NOI >= 0
		const r = b.rentCashFlow.value!;
		expect(analyze(withRent(d, r)).noiMonthly).toBeGreaterThanOrEqual(0);
	});

	test('needs interest rate: rent, vacancy and DSCR need it, the rate readout still solves', () => {
		const b = breakEvens(withRate(A, null));
		expect(b.rentCashFlow).toEqual({ value: null, reason: 'needs-rate' });
		expect(b.vacancyCashFlow).toEqual({ value: null, reason: 'needs-rate' });
		expect(b.rentDscr).toEqual({ value: null, reason: 'needs-rate' });
		expect(b.rateCashFlow.reason).toBeNull();
		expect(b.rateCashFlow.value).toBe(breakEvens(A).rateCashFlow.value);
	});

	test('dollar amount vacancy has no vacancy readout', () => {
		expect(breakEvens(dollarVacancy(A)).vacancyCashFlow).toEqual({
			value: null,
			reason: 'vacancy-dollar'
		});
	});

	test('no vacancy line', () => {
		const d: DealInputs = { ...A, expenses: A.expenses.filter((l) => l.kind !== 'vacancy') };
		expect(breakEvens(d).vacancyCashFlow).toEqual({ value: null, reason: 'no-vacancy-line' });
	});

	test('rate ok at 25: still non-negative at the 25% ceiling', () => {
		const d: DealInputs = { ...A, rentCents: 2_000_000 };
		expect(breakEvens(d).rateCashFlow).toEqual({ value: null, reason: 'rate-ok-at-max' });
	});

	test('rate below at 0: negative even at a 0% rate', () => {
		const d: DealInputs = { ...A, rentCents: 50_000 };
		expect(breakEvens(d).rateCashFlow).toEqual({ value: null, reason: 'rate-below-at-zero' });
	});

	test('vacancy below at 0 and ok at full', () => {
		expect(breakEvens({ ...A, rentCents: 50_000 }).vacancyCashFlow.reason).toBe(
			'vacancy-below-at-zero'
		);
		// no operating costs and a cash deal: even 100% vacancy leaves cash flow at zero
		const free: DealInputs = {
			...cash,
			expenses: A.expenses.map((l) =>
				l.kind === 'vacancy' ? l : { ...l, unit: 'usd' as const, cents: 0 }
			) as ExpenseLine[]
		};
		expect(breakEvens(free).vacancyCashFlow.reason).toBe('vacancy-ok-at-full');
	});

	test('rent ok at $0 and DSCR ok at $0', () => {
		const free: DealInputs = {
			...cash,
			expenses: A.expenses.map((l) => ({
				id: l.id,
				kind: l.kind,
				name: l.name,
				unit: 'usd' as const,
				cents: 0
			}))
		};
		expect(breakEvens(free).rentCashFlow).toEqual({ value: 0, reason: 'rent-ok-at-zero' });
		// other income alone covers the payment, so DSCR is already 1.0 at $0 rent
		const loan = breakEvens({ ...free, otherIncomeCents: 1_000_000, financing: A.financing });
		expect(loan.rentDscr).toEqual({ value: 0, reason: 'dscr-ok-at-zero' });
	});

	test('rent never and DSCR never when percent lines absorb all rent', () => {
		const absorb: DealInputs = {
			...A,
			expenses: [{ id: 'x', kind: 'custom', name: 'Other', unit: 'pct', bps: 10_000 }]
		};
		const b = breakEvens(absorb);
		expect(b.rentCashFlow).toEqual({ value: null, reason: 'rent-never' });
		expect(b.rentDscr).toEqual({ value: null, reason: 'dscr-never' });
	});
});
