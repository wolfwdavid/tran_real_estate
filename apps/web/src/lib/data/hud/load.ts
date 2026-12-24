// Read-only loader for the static HUD Fair Market Rent file (DATA-08): one same-origin GET, not a
// metered data source, so it stays outside the RentCast request path and stores nothing.
// The file is never imported statically (D-14); it is fetched on first need and validated here.
import { asset } from '$app/paths';
import * as z from 'zod/mini';
import type { FmrData } from '@tran/core/markets';

export type HudFmr = FmrData;

const rentDollars = z.int().check(z.positive());
const whole = z.int().check(z.nonnegative());

/** A delta-encoded ascending list (first value absolute, then positive steps) back to absolute numbers. */
export function decodeDeltas(list: readonly number[], name: string, max: number): number[] {
	let acc = 0;
	return list.map((d, i) => {
		if (i > 0 && d < 1) throw new Error(`${name} is not strictly ascending at entry ${i}`);
		acc += d;
		if (acc > max) throw new Error(`${name} entry ${i} is out of range`);
		return acc;
	});
}

export const zipText = (n: number): string => String(n).padStart(5, '0');

const schema = z.object({
	schema: z.literal('tran-hud-fmr'),
	version: z.literal(2),
	fiscalYear: z.int().check(z.positive()),
	areas: z.array(
		z.tuple([
			z.string().check(z.minLength(1)),
			z.string().check(z.minLength(1)),
			rentDollars,
			rentDollars,
			rentDollars,
			rentDollars,
			rentDollars
		])
	),
	zips: z.array(whole),
	zipArea: z.array(whole),
	spanZips: z.array(whole),
	noSmall: z.array(whole)
});

/** Throws on anything that is not a well-formed FY file; a bad file must read as "unknown", never as a figure. */
export function parseHudFmr(raw: unknown): FmrData {
	const d = schema.parse(raw);
	if (d.zips.length !== d.zipArea.length) throw new Error('zips and zipArea differ in length');
	const n = d.areas.length;
	const zips: Record<string, number> = {};
	decodeDeltas(d.zips, 'zips', 99999).forEach((z, i) => {
		const a = d.zipArea[i]!;
		if (a >= n) throw new Error(`zips[${zipText(z)}] points past the areas list`);
		zips[zipText(z)] = a;
	});
	// noSmall is an absolute ascending index list on disk, passed through unchanged.
	if (d.noSmall.some((v, i) => v >= n || (i > 0 && v <= d.noSmall[i - 1]!)))
		throw new Error('noSmall is not ascending area indices in range');
	return {
		fiscalYear: d.fiscalYear,
		areas: d.areas.map(([code, name, ...rent]) => ({ code, name, rent })),
		zips,
		spanZips: decodeDeltas(d.spanZips, 'spanZips', 99999).map(zipText),
		noSmall: d.noSmall
	};
}

let memo: Promise<FmrData> | null = null;

/** One fetch per page load; a failure clears the memo so a later call retries. */
export function loadHudFmr(fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<FmrData> {
	memo ??= fetchFn(asset('data/hud-fmr/fmr.json'))
		.then((r) => {
			if (!r.ok) throw new Error(`HUD FMR file: HTTP ${r.status}`);
			return r.json() as Promise<unknown>;
		})
		.then(parseHudFmr)
		.catch((e: unknown) => {
			memo = null;
			throw e;
		});
	return memo;
}

export function resetHudFmrMemo(): void {
	memo = null;
}
