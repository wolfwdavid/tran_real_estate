// Read-only loader for the static HUD Fair Market Rent file (DATA-08): one same-origin GET, not a
// metered data source, so it stays outside the RentCast request path and stores nothing.
// The file is never imported statically (D-14); it is fetched on first need and validated here.
import { asset } from '$app/paths';
import * as z from 'zod/mini';
import type { FmrData } from '@tran/core/markets';

export type HudFmr = FmrData;

const zip5 = z.string().check(z.regex(/^\d{5}$/));
const rentDollars = z.int().check(z.positive());

const schema = z.object({
	schema: z.literal('tran-hud-fmr'),
	version: z.literal(1),
	fiscalYear: z.int().check(z.positive()),
	areas: z.array(
		z.object({
			code: z.string().check(z.minLength(1)),
			name: z.string().check(z.minLength(1)),
			rent: z.array(rentDollars).check(z.length(5))
		})
	),
	zips: z.record(zip5, z.int().check(z.nonnegative())),
	spanZips: z.array(zip5)
});

/** Throws on anything that is not a well-formed FY file; a bad file must read as "unknown", never as a figure. */
export function parseHudFmr(raw: unknown): FmrData {
	const d = schema.parse(raw);
	for (const [zip, i] of Object.entries(d.zips)) {
		if (i >= d.areas.length) throw new Error(`zips[${zip}] points past the areas list`);
	}
	return { fiscalYear: d.fiscalYear, areas: d.areas, zips: d.zips, spanZips: d.spanZips };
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
