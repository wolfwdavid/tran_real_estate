// Rate-by-rent grid (INV-15). Pure: every cell is the unchanged analyze() on applySensitivity() inputs,
// so there is no second set of formulas. The saved deal sits at step 0 on both axes (applySensitivity
// returns the same inputs object there, so the centre is analyze(inputs) exactly).

import { analyze } from './analyze.js';
import {
	applySensitivity,
	leverAvailability,
	leverBaselines,
	leverBounds,
	leverValueAt,
	type Availability
} from './sensitivity.js';
import type { DealAnalysis, DealInputs } from './types.js';

// Fixed, not parameters (D-03): rate 500 milli-percent = lever index 2, rent 5% = lever index 5.
const RATE_STEP_INDEX = 2;
const RENT_STEP_INDEX = 5;
const HALF_SPAN = 4;

export interface GridRow {
	/** -4..4, 0 is the saved rate. */
	step: number;
	rateMilli: number;
	saved: boolean;
}
export interface GridCol {
	step: number;
	rentCents: number;
	saved: boolean;
}
export interface GridCell {
	analysis: DealAnalysis;
	cashFlowBelowZero: boolean;
	dscrBelowOne: boolean;
}
export type GridResult =
	| {
			ok: true;
			rows: GridRow[];
			cols: GridCol[];
			/** cells[row][col] */
			cells: GridCell[][];
			dropped: { rateLow: number; rateHigh: number; rentLow: number; rentHigh: number };
	  }
	| { ok: false; reason: Extract<Availability, { ok: false }>['reason'] };

const steps = Array.from({ length: 2 * HALF_SPAN + 1 }, (_, i) => i - HALF_SPAN);

export function sensitivityGrid(inputs: DealInputs): GridResult {
	const avail = leverAvailability(inputs);
	if (!avail.rent.ok) return { ok: false, reason: avail.rent.reason };
	if (!avail.rate.ok) return { ok: false, reason: avail.rate.reason };
	const base = leverBaselines(inputs);
	const rateMilli0 = base.rateMilli as number; // non-null: rate availability is ok
	const rateB = leverBounds('rate', rateMilli0);
	const rentB = leverBounds('rent', base.rentCents);

	const rateKept = steps.filter(
		(k) => k * RATE_STEP_INDEX >= rateB.minIndex && k * RATE_STEP_INDEX <= rateB.maxIndex
	);
	const rentKept = steps.filter(
		(j) => j * RENT_STEP_INDEX >= rentB.minIndex && j * RENT_STEP_INDEX <= rentB.maxIndex
	);
	const rows: GridRow[] = rateKept.map((k) => ({
		step: k,
		rateMilli: leverValueAt('rate', rateMilli0, k * RATE_STEP_INDEX),
		saved: k === 0
	}));
	const cols: GridCol[] = rentKept.map((j) => ({
		step: j,
		rentCents: leverValueAt('rent', base.rentCents, j * RENT_STEP_INDEX),
		saved: j === 0
	}));
	const cells = rows.map((r) =>
		cols.map((c): GridCell => {
			const analysis = analyze(
				applySensitivity(inputs, { rentCents: c.rentCents, rateMilli: r.rateMilli })
			);
			return {
				analysis,
				cashFlowBelowZero: analysis.cashFlowMonthly !== null && analysis.cashFlowMonthly < 0,
				dscrBelowOne:
					analysis.paymentMonthly !== null &&
					analysis.paymentMonthly > 0 &&
					analysis.noiMonthly < analysis.paymentMonthly
			};
		})
	);
	return {
		ok: true,
		rows,
		cols,
		cells,
		dropped: {
			rateLow: HALF_SPAN - rateKept.filter((k) => k < 0).length,
			rateHigh: HALF_SPAN - rateKept.filter((k) => k > 0).length,
			rentLow: HALF_SPAN - rentKept.filter((j) => j < 0).length,
			rentHigh: HALF_SPAN - rentKept.filter((j) => j > 0).length
		}
	};
}
