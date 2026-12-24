// Lazy loader for the static HUD Small Area file: one fixed same-origin URL, fetched only when
// called, never carrying a ZIP, area code or state (D-15). Any failure reads as "not on file" (D-17).
import { asset } from '$app/paths';
import * as z from 'zod/mini';
import type { SafmrData } from '@tran/core/markets';
import { decodeDeltas, zipText } from './load';

const whole = z.int().check(z.nonnegative());

const schema = z.object({
	schema: z.literal('tran-hud-safmr'),
	version: z.literal(1),
	fiscalYear: z.int().check(z.positive()),
	zips: z.array(whole),
	rents: z.array(whole),
	multi: z.array(whole)
});

/** Validates and decodes a safmr.json body; throws on a bad file. */
export function parseHudSafmr(raw: unknown): SafmrData {
	const d = schema.parse(raw);
	const zipNums = decodeDeltas(d.zips, 'zips', 99999);
	if (d.rents.length !== zipNums.length * 5) throw new Error('rents is not 5 numbers per ZIP');
	const rents: number[] = [];
	d.rents.forEach((step, i) => {
		const v = (i % 5 === 0 ? 0 : rents[i - 1]!) + step;
		if (v < 1) throw new Error(`rents entry ${i} is out of range`);
		rents.push(v);
	});
	const zips: Record<string, number> = {};
	zipNums.forEach((n, i) => (zips[zipText(n)] = i));
	const multi = decodeDeltas(d.multi, 'multi', Math.max(zipNums.length - 1, 0)).map((i) =>
		zipText(zipNums[i]!)
	);
	return { fiscalYear: d.fiscalYear, zips, rents, multi };
}

let memo: Promise<SafmrData | null> | null = null;

/** One fetch per page load while it works; any failure resolves null and a later call retries. */
export function loadHudSafmr(
	fetchFn: typeof fetch = (...a) => fetch(...a)
): Promise<SafmrData | null> {
	// Promise.resolve().then keeps a synchronous throw from fetchFn inside the chain, so the memo clears after it is set.
	memo ??= Promise.resolve()
		.then(() => fetchFn(asset('data/hud-fmr/safmr.json')))
		.then((r) => {
			if (!r.ok) throw new Error(`HUD Small Area file: HTTP ${r.status}`);
			return r.json() as Promise<unknown>;
		})
		.then(parseHudSafmr)
		.catch(() => {
			memo = null;
			return null;
		});
	return memo;
}

export function resetHudSafmrMemo(): void {
	memo = null;
}
