// The display formatters every page uses: whole-dollar money, percents and ratios (INV-01).
// Split from ./more so the calculator pages, which need only these, do not ship the date and
// range formatters; ./index re-exports both. Rules are documented in ./index.

import { divRoundHalfAway, type Cents } from '../finance/cents.js';

export const MINUS = '−';

const USD_WHOLE = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	minimumFractionDigits: 0,
	maximumFractionDigits: 0
});
const FIXED = {
	1: new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
	2: new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
} as const;

/** True when a formatted number has a non-zero digit (so a sign is meaningful). */
const hasNonZeroDigit = (s: string): boolean => /[1-9]/.test(s);

/** Integer cents as whole dollars: 185000 -> "$1,850"; -14200 -> "−$142"; -40 -> "$0". */
export function usd(cents: Cents): string {
	const dollars = divRoundHalfAway(Math.abs(cents), 100);
	const text = USD_WHOLE.format(dollars);
	return cents < 0 && dollars > 0 ? MINUS + text : text;
}

/** Fixed decimals, half away from zero (Intl halfExpand), U+2212 for non-zero negatives. */
function signedFixed(value: number, dp: 1 | 2): string {
	const digits = FIXED[dp].format(Math.abs(value));
	return value < 0 && hasNonZeroDigit(digits) ? MINUS + digits : digits;
}

/** Percent value (already x100): 6.43 -> "6.4%" (dp 1); 0.8213 -> "0.82%" (dp 2). */
export function pct(value: number, dp: 1 | 2): string {
	return `${signedFixed(value, dp)}%`;
}

/** Unitless ratio (DSCR, GRM): 1.172403 -> "1.17" (dp 2); -0.2818 -> "−0.28". */
export function ratio(value: number, dp: 1 | 2): string {
	return signedFixed(value, dp);
}
