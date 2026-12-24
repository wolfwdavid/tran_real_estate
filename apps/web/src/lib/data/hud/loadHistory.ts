// Lazy loader for the static HUD rent history file: one fixed same-origin URL, fetched only when
// called, never carrying a ZIP, area code or state (D-15). Any failure reads as "not on file" (D-17).
import { asset } from '$app/paths';
import * as z from 'zod/mini';
import type { HistoryData } from '@tran/core/markets';

const whole = z.int().check(z.nonnegative());

const schema = z.object({
	schema: z.literal('tran-hud-history'),
	version: z.literal(1),
	fiscalYear: z.int().check(z.positive()),
	years: z.array(z.int().check(z.positive())),
	codes: z.array(z.string().check(z.minLength(1))),
	rents: z.array(whole)
});

/** Validates a history.json body; throws on a bad file. Rents are absolute dollars already. */
export function parseHudHistory(raw: unknown): HistoryData {
	const d = schema.parse(raw);
	if (!d.years.length || d.years.some((y, i) => i > 0 && y <= d.years[i - 1]!))
		throw new Error('years is empty or not ascending');
	if (d.years.at(-1) !== d.fiscalYear) throw new Error('years does not end at fiscalYear');
	if (new Set(d.codes).size !== d.codes.length) throw new Error('codes holds a duplicate');
	if (d.rents.length !== d.codes.length * d.years.length * 5)
		throw new Error('rents is not 5 numbers per area and year');
	for (let t = 0; t < d.rents.length; t += 5) {
		const zeros = d.rents.slice(t, t + 5).filter((n) => n === 0).length;
		if (zeros !== 0 && zeros !== 5)
			throw new Error(`rents tuple ${t / 5} is neither a gap nor 5 dollars`);
	}
	return { fiscalYear: d.fiscalYear, years: d.years, codes: d.codes, rents: d.rents };
}

let memo: Promise<HistoryData | null> | null = null;

/** One fetch per page load while it works; any failure resolves null and a later call retries. */
export function loadHudHistory(
	fetchFn: typeof fetch = (...a) => fetch(...a)
): Promise<HistoryData | null> {
	// Promise.resolve().then keeps a synchronous throw from fetchFn inside the chain, so the memo clears after it is set.
	memo ??= Promise.resolve()
		.then(() => fetchFn(asset('data/hud-fmr/history.json')))
		.then((r) => {
			if (!r.ok) throw new Error(`HUD history file: HTTP ${r.status}`);
			return r.json() as Promise<unknown>;
		})
		.then(parseHudHistory)
		.catch(() => {
			memo = null;
			return null;
		});
	return memo;
}

export function resetHudHistoryMemo(): void {
	memo = null;
}
