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
				| 'zero-rent'
				| 'cash'
				| 'blank-rate'
				| 'zero-loan'
				| 'vacancy-dollar'
				| 'no-vacancy-line'
				// set by the form layer: the lever's own deal field does not parse
				| 'field-error';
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

// ---- Break-evens (INV-09) ------------------------------------------------------------------------
// Integer bisection over the unchanged analyze(); no closed form, no second formula. Codes only: the
// words shown to the user live in the UI.

export type BreakEvenReason =
	| 'rent-ok-at-zero'
	| 'rent-never'
	| 'vacancy-below-at-zero'
	| 'vacancy-ok-at-full'
	| 'rate-ok-at-max'
	| 'rate-below-at-zero'
	| 'no-loan-rate'
	| 'no-loan-dscr'
	| 'needs-rate'
	| 'vacancy-dollar'
	| 'no-vacancy-line'
	| 'dscr-ok-at-zero'
	| 'dscr-never'
	// solver found no whole-dollar rent
	| 'no-solution'
	// set by the form layer: a deal field feeding the figure has an error
	| 'unavailable';
/** value: rent in cents (whole dollars), vacancy in basis points, rate in thousandths. */
export interface BreakEven {
	value: number | null;
	reason: BreakEvenReason | null;
}
export interface BreakEvens {
	rentCashFlow: BreakEven;
	vacancyCashFlow: BreakEven;
	rateCashFlow: BreakEven;
	rentDscr: BreakEven;
}

const found = (value: number): BreakEven => ({ value, reason: null });
const none = (reason: BreakEvenReason, value: number | null = null): BreakEven => ({
	value,
	reason
});

/** Smallest x in (lo, hi] with g true, given g(lo) false and g(hi) true: an adjacent crossing. */
function crossUp(lo: number, hi: number, g: (x: number) => boolean): number {
	while (hi - lo > 1) {
		const mid = lo + Math.floor((hi - lo) / 2);
		if (g(mid)) hi = mid;
		else lo = mid;
	}
	return hi;
}
/** Largest x in [lo, hi) with g true, given g(lo) true and g(hi) false: an adjacent crossing. */
function crossDown(lo: number, hi: number, g: (x: number) => boolean): number {
	while (hi - lo > 1) {
		const mid = lo + Math.floor((hi - lo) / 2);
		if (g(mid)) lo = mid;
		else hi = mid;
	}
	return lo;
}

/** Cash flow >= 0 (a null cash flow is not a pass). */
const cashFlowOk = (d: DealInputs): boolean => {
	const cf = analyze(d).cashFlowMonthly;
	return cf !== null && cf >= 0;
};
/** DSCR >= 1.0 as an integer compare, never a float ratio (D-22). */
const dscrOk = (d: DealInputs): boolean => {
	const a = analyze(d);
	return a.paymentMonthly !== null && a.paymentMonthly > 0 && a.noiMonthly >= a.paymentMonthly;
};

function rentSolve(
	inputs: DealInputs,
	g: (d: DealInputs) => boolean,
	okAtZero: BreakEvenReason,
	never: BreakEvenReason
): BreakEven {
	const at = (r: number): boolean => g({ ...inputs, rentCents: r });
	if (at(0)) return none(okAtZero, 0);
	const hi = MAX_CENTS - inputs.otherIncomeCents;
	if (!at(hi)) return none(never);
	// Whole dollars, rounded up, then re-checked against the predicate (D-24).
	let dollars = Math.ceil(crossUp(0, hi, at) / 100) * 100;
	for (let step = 0; step <= 5; step++, dollars += 100) {
		if (!at(dollars)) continue;
		// Per-line rounding makes cash flow jitter by a cent or two, so the search can land a dollar
		// or more above the true crossing: walk down while the dollar below still passes.
		while (dollars > 100 && at(dollars - 100)) dollars -= 100;
		return found(dollars);
	}
	return none('no-solution');
}

export function breakEvens(inputs: DealInputs): BreakEvens {
	const f = inputs.financing;
	const base = analyze(inputs);
	const hasLoan = f.kind === 'mortgage' && base.loanCents > 0;
	const blankRate = hasLoan && f.kind === 'mortgage' && f.annualRatePct === null;
	const needsRate = none('needs-rate');

	const rentCashFlow = blankRate
		? needsRate
		: rentSolve(inputs, cashFlowOk, 'rent-ok-at-zero', 'rent-never');

	const v = vacancyLine(inputs);
	let vacancyCashFlow: BreakEven;
	if (!v) vacancyCashFlow = none('no-vacancy-line');
	else if (v.unit === 'usd') vacancyCashFlow = none('vacancy-dollar');
	else if (blankRate) vacancyCashFlow = needsRate;
	else {
		const at = (bps: number): boolean =>
			cashFlowOk({
				...inputs,
				expenses: inputs.expenses.map((l) => (l === v ? { ...l, bps } : l))
			});
		vacancyCashFlow = !at(0)
			? none('vacancy-below-at-zero')
			: at(BPS_MAX)
				? none('vacancy-ok-at-full')
				: found(crossDown(0, BPS_MAX, at));
	}

	let rateCashFlow: BreakEven;
	if (!hasLoan || f.kind !== 'mortgage') rateCashFlow = none('no-loan-rate');
	else {
		const at = (milli: number): boolean =>
			cashFlowOk({ ...inputs, financing: { ...f, annualRatePct: milli / 1000 } });
		rateCashFlow = !at(0)
			? none('rate-below-at-zero')
			: at(RATE_MAX_MILLI)
				? none('rate-ok-at-max')
				: found(crossDown(0, RATE_MAX_MILLI, at));
	}

	const rentDscr =
		!hasLoan || base.paymentMonthly === 0
			? none('no-loan-dscr')
			: blankRate
				? needsRate
				: rentSolve(inputs, dscrOk, 'dscr-ok-at-zero', 'dscr-never');

	return { rentCashFlow, vacancyCashFlow, rateCashFlow, rentDscr };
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
