// Rate-by-rent grid (INV-15): every cell is the unchanged analyzer on the lever-applied inputs.
import { describe, expect, test } from 'vitest';

import { analyze } from './analyze.js';
import { REFERENCE_CASES } from './reference-cases.js';
import { breakEvens, leverBaselines, leverValueAt } from './sensitivity.js';
import { sensitivityGrid } from './sensitivity-grid.js';
import type { DealInputs } from './types.js';

const A = REFERENCE_CASES.find((c) => c.id === 'A')!.inputs;

const withRate = (d: DealInputs, pct: number | null): DealInputs => ({
	...d,
	financing: { kind: 'mortgage', downBps: 2000, termYears: 30, annualRatePct: pct }
});

function ok(inputs: DealInputs) {
	const g = sensitivityGrid(inputs);
	if (!g.ok) throw new Error(`grid unavailable: ${g.reason}`);
	return g;
}

describe('sensitivityGrid', () => {
	test('baseline: centre cell is analyze(inputs) and the saved row and column are marked', () => {
		const g = ok(A);
		const ri = g.rows.findIndex((r) => r.saved);
		const ci = g.cols.findIndex((c) => c.saved);
		expect(g.rows[ri].step).toBe(0);
		expect(g.cols[ci].step).toBe(0);
		expect(g.cells[ri][ci].analysis).toEqual(analyze(A));
	});

	test('decimals: a rate with more than three decimals keeps the centre exact', () => {
		const d = withRate(A, 6.3333);
		const g = ok(d);
		const ri = g.rows.findIndex((r) => r.saved);
		const ci = g.cols.findIndex((c) => c.saved);
		expect(g.cells[ri][ci].analysis).toEqual(analyze(d));
		const base = leverBaselines(d).rateMilli!;
		expect(g.rows.map((r) => r.rateMilli)).toEqual(
			[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => base + k * 500)
		);
	});

	test('full size: 9 by 9, rows ascending by rate, columns ascending by rent, 5% rent step', () => {
		const g = ok(A);
		expect(g.rows).toHaveLength(9);
		expect(g.cols).toHaveLength(9);
		expect(g.cells).toHaveLength(9);
		expect(g.cells.every((r) => r.length === 9)).toBe(true);
		expect(g.rows.map((r) => r.rateMilli)).toEqual(
			[...g.rows.map((r) => r.rateMilli)].sort((a, b) => a - b)
		);
		expect(g.cols.map((c) => c.rentCents)).toEqual(
			[...g.cols.map((c) => c.rentCents)].sort((a, b) => a - b)
		);
		expect(g.cols.map((c) => c.rentCents)).toEqual(
			[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((j) => leverValueAt('rent', A.rentCents, 5 * j))
		);
		expect(g.dropped).toEqual({ rateLow: 0, rateHigh: 0, rentLow: 0, rentHigh: 0 });
	});

	test('bounds drop: rows below 0 percent and columns above the analyzer max are dropped and counted', () => {
		const lowRate = ok(withRate(A, 1));
		// 1.0% = 1000 milli: k=-1 -> -1000 is below 0, so k=-4..-1 (-1000, -2000...) all go; k=-1 is 1000-500=500 kept.
		expect(lowRate.rows.map((r) => r.step)).toEqual([-2, -1, 0, 1, 2, 3, 4]);
		expect(lowRate.dropped.rateLow).toBe(2);
		expect(lowRate.rows.findIndex((r) => r.saved)).toBe(2);
		expect(lowRate.rows.findIndex((r) => r.saved)).not.toBe(4);

		const hugeRent = ok({ ...A, rentCents: 90_000_000_000 });
		expect(hugeRent.dropped.rentHigh).toBeGreaterThan(0);
		expect(hugeRent.cols.length).toBe(9 - hugeRent.dropped.rentHigh - hugeRent.dropped.rentLow);
		expect(hugeRent.cols.some((c) => c.saved)).toBe(true);
	});

	test('flags follow the analyzer integer rules', () => {
		const g = ok(A);
		let below = 0;
		let above = 0;
		for (const row of g.cells) {
			for (const c of row) {
				const a = c.analysis;
				expect(c.cashFlowBelowZero).toBe(a.cashFlowMonthly !== null && a.cashFlowMonthly < 0);
				expect(c.dscrBelowOne).toBe(
					a.paymentMonthly !== null && a.paymentMonthly > 0 && a.noiMonthly < a.paymentMonthly
				);
				if (c.cashFlowBelowZero || c.dscrBelowOne) below++;
				else above++;
			}
		}
		expect(below).toBeGreaterThan(0);
		expect(above).toBeGreaterThan(0);
	});

	test('a cash flow of less than a dollar below zero still sets the flag', () => {
		const be = breakEvens(A).rentCashFlow.value!;
		let rent = -1;
		for (let r = be - 100; r < be; r++) {
			const cf = analyze({ ...A, rentCents: r }).cashFlowMonthly!;
			if (cf <= -1 && cf >= -40) {
				rent = r;
				break;
			}
		}
		expect(rent).toBeGreaterThan(0);
		const d = { ...A, rentCents: rent };
		const g = ok(d);
		const centre = g.cells[g.rows.findIndex((r) => r.saved)][g.cols.findIndex((c) => c.saved)];
		expect(centre.analysis.cashFlowMonthly!).toBeLessThan(0);
		expect(centre.analysis.cashFlowMonthly!).toBeGreaterThanOrEqual(-40);
		expect(centre.cashFlowBelowZero).toBe(true);
	});

	test('unavailable: cash, blank rate, zero loan, zero rent return the reason and no cells', () => {
		const cases: [DealInputs, string][] = [
			[{ ...A, financing: { kind: 'cash' } }, 'cash'],
			[withRate(A, null), 'blank-rate'],
			[
				{ ...A, financing: { kind: 'mortgage', downBps: 10_000, termYears: 30, annualRatePct: 7 } },
				'zero-loan'
			],
			[{ ...A, rentCents: 0 }, 'zero-rent']
		];
		for (const [d, reason] of cases) {
			const g = sensitivityGrid(d);
			expect(g).toEqual({ ok: false, reason });
		}
	});

	test('inputs are not mutated', () => {
		const copy = structuredClone(A);
		sensitivityGrid(A);
		expect(A).toEqual(copy);
	});
});
