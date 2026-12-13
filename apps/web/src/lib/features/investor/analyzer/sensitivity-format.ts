// Copy and formatting for the what-if panel (24-UI-SPEC). Pure functions: the one home of lever,
// table, break-even, aria-valuetext and announcement strings. Numbers only, no verdicts (D-20); signs and
// words carry every change, never colour (D-09). Figures use the shared formatters.
import { MINUS, pct, pctTrim, rateLabel, ratio, usd } from '@tran/core/format';
import type {
	Availability,
	BreakEven,
	BreakEvenReason,
	LeverName,
	Levers
} from '@tran/core/finance';

export type BreakEvenKey = 'rentCashFlow' | 'vacancyCashFlow' | 'rateCashFlow' | 'rentDscr';
/** DealAnalysis field names of the four table rows. */
export type Metric = 'cashFlowMonthly' | 'capRatePct' | 'cocPct' | 'dscr';
export type DisabledReason = Extract<Availability, { ok: false }>['reason'];

export const NO_CHANGE = 'No change';
export const SAME_AS_SAVED = 'Same as the saved deal';
export const SLIDER_FAILED = 'The sliders could not load. The number boxes still work.';
export const SLIDERS_RESET = 'Sliders reset. What if matches the saved deal.';
export const LEVER_LABEL: Record<LeverName, string> = {
	rent: 'What-if rent',
	rate: 'What-if rate',
	vacancy: 'What-if vacancy'
};
const SAVED_NOUN: Record<LeverName, string> = {
	rent: 'rent',
	rate: 'rate',
	vacancy: 'vacancy'
};

/** Value in the lever's own unit (cents, thousandths, basis points) as shown text. */
export function leverText(lever: LeverName, v: number): string {
	return lever === 'rent' ? usd(v) : lever === 'rate' ? rateLabel(v / 1000) : pctTrim(v);
}

const trim = (n: number, dp: number): string => String(Number(n.toFixed(dp)));
const points = (n: string): string => `${n} ${n === '1' ? 'point' : 'points'}`;

/** Size of a move without its sign: "5%" for rent, "0.75 points" for rate and vacancy. */
function magnitude(lever: LeverName, base: number, value: number): string {
	const d = Math.abs(value - base);
	if (lever === 'rent')
		return `${base === 0 ? 0 : Math.max(0.1, Math.round((d / base) * 1000) / 10)}%`;
	return points(trim(lever === 'rate' ? d / 1000 : d / 100, lever === 'rate' ? 3 : 2));
}

export function changeLabel(lever: LeverName, base: number, value: number): string {
	if (value === base) return SAME_AS_SAVED;
	const sign = value > base ? '+' : MINUS;
	return `${sign}${magnitude(lever, base, value)} from the saved ${leverText(lever, base)}`;
}

/** aria-valuetext for the slider thumb. */
export function valueText(lever: LeverName, base: number | null, value: number | null): string {
	if (base === null || value === null) return 'Not available';
	const shown = lever === 'rent' ? `${usd(value)} a month` : leverText(lever, value);
	const noun = SAVED_NOUN[lever];
	if (value === base) return `${shown}, the saved ${noun}`;
	return `${shown}, ${magnitude(lever, base, value)} ${value > base ? 'above' : 'below'} the saved ${noun}`;
}

export function rangeHelper(
	lever: LeverName,
	min: number,
	max: number,
	sliderLoaded: boolean
): string {
	return `${sliderLoaded ? 'Slider range' : 'Range'}: ${leverText(lever, min)} to ${leverText(lever, max)}.`;
}

export function noteText(
	lever: LeverName,
	note: { kind: 'clamped' | 'invalid'; value: number }
): string {
	return note.kind === 'clamped'
		? `Outside the slider range, so it was set to ${leverText(lever, note.value)}.`
		: `Not a number, so it stayed at ${leverText(lever, note.value)}.`;
}

const FIX_FIELDS = 'Not available until the marked fields in the deal form are fixed.';
const DISABLED: Record<DisabledReason, string> = {
	cash: 'All-cash deal, so there is no rate to test.',
	'blank-rate': 'Enter an interest rate in the deal form to test it.',
	'zero-loan': 'The loan amount is $0, so the rate has no effect.',
	'vacancy-dollar':
		'Vacancy is entered as a dollar amount. Switch it to a percent in the deal form to test it.',
	'no-vacancy-line': 'This deal has no vacancy line.',
	'zero-rent': 'Enter a monthly rent in the deal form to test it.',
	'field-error': FIX_FIELDS
};
export const disabledReason = (reason: DisabledReason): string => DISABLED[reason];

// ---- Table differences: taken from the figures as displayed, so a row's three numbers agree ----

/** The shown figure as a number (dollars, percent or ratio), read back from the shared formatter. */
function shown(metric: Metric, v: number): number {
	const text = metric === 'cashFlowMonthly' ? usd(v) : metric === 'dscr' ? ratio(v, 2) : pct(v, 1);
	return Number(text.replace(MINUS, '-').replace(/[$,%]/g, ''));
}

function diffParts(
	metric: Metric,
	saved: number | null,
	whatIf: number | null
): { up: boolean; text: string; sr: string } | null {
	if (saved === null || whatIf === null) return null;
	const d = shown(metric, whatIf) - shown(metric, saved);
	const abs = Math.abs(d);
	if (Number(abs.toFixed(2)) === 0) return { up: true, text: NO_CHANGE, sr: NO_CHANGE };
	const up = d > 0;
	const sign = up ? '+' : MINUS;
	const word = up ? 'up' : 'down';
	if (metric === 'cashFlowMonthly') {
		const amt = `${usd(Math.round(abs) * 100)} a month`;
		return { up, text: `${sign}${amt}`, sr: `${word} ${amt}` };
	}
	if (metric === 'dscr') {
		const n = abs.toFixed(2);
		return { up, text: `${sign}${n} ${up ? 'higher' : 'lower'}`, sr: `${word} ${n}` };
	}
	const n = `${abs.toFixed(1)} points`;
	return { up, text: `${sign}${n}`, sr: `${word} ${n}` };
}

export const diffText = (m: Metric, saved: number | null, whatIf: number | null) =>
	diffParts(m, saved, whatIf)?.text ?? null;
export const diffSrText = (m: Metric, saved: number | null, whatIf: number | null) =>
	diffParts(m, saved, whatIf)?.sr ?? null;

// ---- Break-evens ----

const BE_LABEL: Record<BreakEvenKey, string> = {
	rentCashFlow: 'Rent for zero cash flow',
	vacancyCashFlow: 'Vacancy for zero cash flow',
	rateCashFlow: 'Interest rate for zero cash flow',
	rentDscr: 'Rent for a DSCR of 1.0'
};
export const breakEvenLabel = (key: BreakEvenKey): string => BE_LABEL[key];

const BE_REASON: Record<BreakEvenReason, string> = {
	'rent-ok-at-zero': 'Cash flow is at or above zero even at $0 rent.',
	'rent-never': 'No break-even: cash flow stays below zero at any rent.',
	'vacancy-below-at-zero': 'No break-even: cash flow is below zero even at 0% vacancy.',
	'vacancy-ok-at-full': 'No break-even: cash flow stays at or above zero at any vacancy.',
	'rate-ok-at-max': 'No break-even: cash flow stays at or above zero at any rate up to 25%.',
	'rate-below-at-zero': 'No break-even: cash flow is below zero even at a 0% rate.',
	'no-loan-rate': 'No loan, so the rate has no effect.',
	'no-loan-dscr': 'No loan, so no DSCR.',
	'needs-rate': 'Needs interest rate',
	'vacancy-dollar': 'Vacancy is entered as a dollar amount.',
	'no-vacancy-line': 'This deal has no vacancy line.',
	'dscr-ok-at-zero': 'DSCR is at or above 1.0 even at $0 rent.',
	'dscr-never': 'No break-even: DSCR stays below 1.0 at any rent.',
	'no-solution': 'Not available',
	unavailable: FIX_FIELDS
};

/** A value and/or a reason; a reason with a value (the "at $0 rent" cases) shows both. */
export function breakEvenText(
	key: BreakEvenKey,
	be: BreakEven
): { value: string | null; reason: string | null } {
	const value =
		be.value === null
			? null
			: key === 'vacancyCashFlow'
				? pctTrim(be.value)
				: key === 'rateCashFlow'
					? rateLabel(be.value / 1000)
					: `${usd(be.value)} a month`;
	return { value, reason: be.reason === null ? null : BE_REASON[be.reason] };
}

// ---- Apply, Undo and announcements ----

function changes(l: Levers): string[] {
	const out: string[] = [];
	if (l.rentCents != null) out.push(`rent ${usd(l.rentCents)}`);
	if (l.rateMilli != null) out.push(`rate ${rateLabel(l.rateMilli / 1000)}`);
	if (l.vacancyBps != null) out.push(`vacancy ${pctTrim(l.vacancyBps)}`);
	return out;
}
export const appliedMessage = (applied: Levers): string =>
	`Applied to deal: ${changes(applied).join(', ')}.`;
export const announceApplied = (applied: Levers): string =>
	`${appliedMessage(applied)} Undo is available.`;
/** "Apply undone. Rent $1,850, rate 6% restored." from the values that were put back. */
export function undoneMessage(restored: Levers): string {
	const text = changes(restored).join(', ');
	if (text === '') return 'Apply undone.';
	return `Apply undone. ${text.charAt(0).toUpperCase()}${text.slice(1)} restored.`;
}
/** Undo pressed after every field Apply wrote had changed again (no UI-SPEC wording for this). */
export const NOTHING_TO_UNDO = 'Nothing to undo: those fields were changed since.';

export function announceWhatIf(saved: number | null, whatIf: number | null): string {
	if (whatIf === null) return 'What if: monthly cash flow not available.';
	const head = `What if: monthly cash flow ${usd(whatIf)}`;
	const d = diffParts('cashFlowMonthly', saved, whatIf);
	if (!d || d.text === NO_CHANGE) return `${head}, same as the saved deal.`;
	return `${head}, ${d.sr.replace(' a month', '')} from the saved deal.`;
}
