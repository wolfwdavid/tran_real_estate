// Range, basis-point, rate and date formatters (INV-01). Kept apart from ./base so the calculator
// pages do not ship them; ./index re-exports both. Rules are documented in ./index.

import { MINUS, usd } from './base.js';
import type { Cents } from '../finance/cents.js';

export const NOT_AVAILABLE = '—';

const RATE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const MONTH_YEAR = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});
const LONG_DATE = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});

/** "$1,700 to $2,000" */
export function usdRange(loCents: Cents, hiCents: Cents): string {
	return `${usd(loCents)} to ${usd(hiCents)}`;
}

/** Basis points with trailing zeros trimmed: 2000 -> "20%", 550 -> "5.5%", 525 -> "5.25%". */
export function pctTrim(bps: number): string {
	const sign = bps < 0 ? MINUS : '';
	const abs = Math.abs(Math.trunc(bps));
	const whole = Math.trunc(abs / 100);
	const frac = String(abs % 100)
		.padStart(2, '0')
		.replace(/0+$/, '');
	return `${sign}${whole}${frac ? `.${frac}` : ''}%`;
}

/** Interest rate label, up to 3 decimals: 7 -> "7%", 7.125 -> "7.125%". */
export function rateLabel(pctValue: number): string {
	return `${RATE.format(pctValue)}%`;
}

/** 'YYYY-MM' or a Date -> "Oct 2025" (UTC). */
export function monthYear(ym: string | Date): string {
	if (typeof ym === 'string') {
		const m = /^(\d{4})-(\d{2})/.exec(ym);
		if (!m) return NOT_AVAILABLE;
		return MONTH_YEAR.format(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
	}
	return MONTH_YEAR.format(ym);
}

/** Date or epoch ms -> "Oct 1, 2026" (UTC). */
export function longDate(d: Date | number): string {
	return LONG_DATE.format(d);
}
