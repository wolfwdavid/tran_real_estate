// What-if levers for the analyzer (INV-07, INV-08). Pure: three absolute integer levers are applied
// to a copy of the inputs and the caller runs the unchanged analyze() on the result, so there is no
// second set of formulas.
//
// Units: rent in cents, rate in thousandths of a percentage point (rateMilli / 1000 is the exact
// expression parseRateInput returns), vacancy in basis points. Slider grids are anchored at the
// baseline: index 0 is always the saved value, so the centre is the saved result exactly.
// Only the thumb index uses a float (nearest-step choice); no money is ever computed with one.

import { analyze } from './analyze.js';
import { mulBps, MAX_CENTS } from './money.js';
import type { DealInputs, ExpenseLine } from './types.js';

export type LeverName = 'rent' | 'rate' | 'vacancy';
export interface Levers {
	rentCents?: number | null;
	rateMilli?: number | null;
	vacancyBps?: number | null;
}
export interface LeverBounds {
	min: number;
	max: number;
	minIndex: number;
	maxIndex: number;
}
export type Availability =
	| { ok: true }
	| {
			ok: false;
			reason:
				'zero-rent' | 'cash' | 'blank-rate' | 'zero-loan' | 'vacancy-dollar' | 'no-vacancy-line';
	  };

const RATE_MAX_MILLI = 25_000;
const BPS_MAX = 10_000;
// Index half-range and per-index step: rent 20 x 1%, rate 12 x 0.25 point, vacancy 10 x 1 point.
const SPAN = { rent: 20, rate: 12, vacancy: 10 } as const;
const STEP = { rate: 250, vacancy: 100 } as const;

const vacancyLine = (inputs: DealInputs): ExpenseLine | undefined =>
	inputs.expenses.find((l) => l.kind === 'vacancy');

export function leverBaselines(inputs: DealInputs): {
	rentCents: number;
	rateMilli: number | null;
	vacancyBps: number | null;
} {
	const f = inputs.financing;
	const v = vacancyLine(inputs);
	return {
		rentCents: inputs.rentCents,
		rateMilli:
			f.kind === 'mortgage' && f.annualRatePct !== null ? Math.round(f.annualRatePct * 1000) : null,
		vacancyBps: v && v.unit === 'pct' ? (v.bps ?? 0) : null
	};
}

/** Same object back when nothing differs from the baseline (centre equals the saved result). */
export function applySensitivity(inputs: DealInputs, levers: Levers): DealInputs {
	const base = leverBaselines(inputs);
	const rent =
		levers.rentCents != null && levers.rentCents !== base.rentCents ? levers.rentCents : null;
	const rateMilli =
		levers.rateMilli != null && base.rateMilli !== null && levers.rateMilli !== base.rateMilli
			? levers.rateMilli
			: null;
	const vac =
		levers.vacancyBps != null && base.vacancyBps !== null && levers.vacancyBps !== base.vacancyBps
			? levers.vacancyBps
			: null;
	if (rent === null && rateMilli === null && vac === null) return inputs;

	const out: DealInputs = { ...inputs };
	if (rent !== null) out.rentCents = rent;
	if (rateMilli !== null && out.financing.kind === 'mortgage') {
		out.financing = { ...out.financing, annualRatePct: rateMilli / 1000 };
	}
	if (vac !== null) {
		const target = vacancyLine(inputs);
		out.expenses = inputs.expenses.map((l) => (l === target ? { ...l, bps: vac } : l));
	}
	return out;
}

export function leverValueAt(lever: LeverName, baseline: number, index: number): number {
	if (lever === 'rent') return baseline + mulBps(baseline, index * 100);
	return baseline + index * STEP[lever];
}

export function leverBounds(lever: LeverName, baseline: number): LeverBounds {
	const lo = 0;
	const hi = lever === 'rent' ? MAX_CENTS : lever === 'rate' ? RATE_MAX_MILLI : BPS_MAX;
	const n = SPAN[lever];
	let minIndex = -n;
	while (minIndex < 0 && leverValueAt(lever, baseline, minIndex) < lo) minIndex++;
	let maxIndex = n;
	while (maxIndex > 0 && leverValueAt(lever, baseline, maxIndex) > hi) maxIndex--;
	// A clipped end sits at the hard limit, so a typed 0% or 25% stays reachable.
	const min = Math.max(lo, leverValueAt(lever, baseline, -n));
	const max = Math.min(hi, leverValueAt(lever, baseline, n));
	return { min, max, minIndex, maxIndex };
}

/** Nearest grid step to `value`, kept inside the slider's index range. */
export function leverIndexOf(lever: LeverName, baseline: number, value: number): number {
	const { minIndex, maxIndex } = leverBounds(lever, baseline);
	const step = lever === 'rent' ? baseline / 100 : STEP[lever];
	if (step === 0) return 0;
	const guess = Math.round((value - baseline) / step);
	let best = Math.min(maxIndex, Math.max(minIndex, guess));
	for (const i of [best - 1, best + 1]) {
		if (i < minIndex || i > maxIndex) continue;
		const d = Math.abs(leverValueAt(lever, baseline, i) - value);
		if (d < Math.abs(leverValueAt(lever, baseline, best) - value)) best = i;
	}
	return best;
}

/** In-bounds values are kept exactly; outside ones go to the nearer limit and are flagged. */
export function clampToBounds(
	lever: LeverName,
	baseline: number,
	value: number
): { value: number; clamped: boolean } {
	const { min, max } = leverBounds(lever, baseline);
	if (value < min) return { value: min, clamped: true };
	if (value > max) return { value: max, clamped: true };
	return { value, clamped: false };
}

export function leverAvailability(inputs: DealInputs): Record<LeverName, Availability> {
	const f = inputs.financing;
	const v = vacancyLine(inputs);
	return {
		rent: inputs.rentCents > 0 ? { ok: true } : { ok: false, reason: 'zero-rent' },
		rate:
			f.kind === 'cash'
				? { ok: false, reason: 'cash' }
				: f.annualRatePct === null
					? { ok: false, reason: 'blank-rate' }
					: analyze(inputs).loanCents === 0
						? { ok: false, reason: 'zero-loan' }
						: { ok: true },
		vacancy: !v
			? { ok: false, reason: 'no-vacancy-line' }
			: v.unit === 'usd'
				? { ok: false, reason: 'vacancy-dollar' }
				: { ok: true }
	};
}
