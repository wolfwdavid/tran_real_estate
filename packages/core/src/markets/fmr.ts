/**
 * HUD Fair Market Rent (FMR) rules for the benchmark line (DATA-06, DATA-08). Pure: no DOM, no
 * clock (`now` is a parameter), no user-facing strings (every label lives in the web copy
 * module), and rents stay whole dollars exactly as HUD publishes them (D-17). The web loader
 * validates the fetched file into `FmrData`; this module still refuses malformed entries.
 */
import { validateZip } from './watched-zips.js';

/** HUD publishes figures for 0 to 4 bedrooms only (D-08). */
export const MAX_FMR_BEDROOMS = 4;

/** Twin of SAMPLE_ZIP3 in scripts/lib/real-data-rules.mjs (parity is tested in the scripts project). */
export const SAMPLE_ZIP3 = ['742', '702', '858'] as const;

export type FmrColumn = 0 | 1 | 2 | 3 | 4;

export type FmrArea = { code: string; name: string; rent: readonly number[] };

/** Shape of `fmr.json`: `zips` values index `areas`; `spanZips` touch more than one HUD area. */
export type FmrData = {
	fiscalYear: number;
	areas: readonly FmrArea[];
	zips: Readonly<Record<string, number>>;
	spanZips: readonly string[];
};

export type FmrSource = 'real' | 'sample' | 'none';

export type FmrPlan =
	| { kind: 'none' }
	| { kind: 'unknown' }
	| { kind: 'over'; source: 'real' | 'sample' }
	| { kind: 'lookup'; source: 'real' | 'sample'; zip: string; column: FmrColumn };

export type FmrLookup =
	| {
			kind: 'area';
			fiscalYear: number;
			areaCode: string;
			areaName: string;
			bedrooms: FmrColumn;
			rentDollars: number;
	  }
	| { kind: 'spans' }
	| { kind: 'unknown' };

/** The synthetic sample fixture (fixtures/fmr.json): invented areas in sample-prefix ZIPs. */
export type SampleFmrFixture = {
	areas: readonly {
		id: string;
		name: string;
		zipCodes: readonly string[];
		rent: readonly number[];
	}[];
};

/** 0 to 4 whole bedrooms map to rent[0..4]; 5 or more is 'over'; anything else is no input. */
export function bedroomColumn(bedrooms: number | null): FmrColumn | 'over' | null {
	if (bedrooms === null || !Number.isInteger(bedrooms) || bedrooms < 0) return null;
	return bedrooms > MAX_FMR_BEDROOMS ? 'over' : (bedrooms as FmrColumn);
}

/** Mirrors the analyzer form's bedrooms rule (whole number 0 to 20, blank is null). */
export function parseBedrooms(text: string): number | null {
	const t = text.trim();
	if (!/^\d+$/.test(t)) return null;
	const n = Number(t);
	return n <= 20 ? n : null;
}

/** The ZIP (or ZIP+4) at the end (before an optional country) of a free-text address that contains a comma; else null. */
export function zipFromAddress(address: string): string | null {
	// A trailing country (USA, US, United States) is dropped so the ZIP before it is still last.
	const t = address.trim().replace(/[\s,]+(?:u\.?s\.?a?\.?|united states)$/i, '');
	if (!t.includes(',')) return null;
	return /[\s,](\d{5})(?:-\d{4})?$/.exec(t)?.[1] ?? null;
}

const isSampleZip = (zip: string) => (SAMPLE_ZIP3 as readonly string[]).includes(zip.slice(0, 3));

/** Which data answers for this ZIP. A sample-prefix ZIP is invented data and never reads in live mode. */
export function fmrSource(zip: string, sampleMode: boolean): FmrSource {
	const v = validateZip(zip);
	if (!v.ok) return 'none';
	if (isSampleZip(v.zip)) return sampleMode ? 'sample' : 'none';
	return 'real';
}

/** What the UI needs: nothing, a no-match line, the over-4 line, or a lookup (D-02, D-08). */
export function fmrPlan(zip: string | null, bedrooms: number | null, sampleMode: boolean): FmrPlan {
	if (zip === null) return { kind: 'none' };
	const v = validateZip(zip);
	const column = bedroomColumn(bedrooms);
	if (!v.ok || column === null) return { kind: 'none' };
	const source = fmrSource(v.zip, sampleMode);
	if (source === 'none') return { kind: 'unknown' };
	if (column === 'over') return { kind: 'over', source };
	return { kind: 'lookup', source, zip: v.zip, column };
}

const isRent = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;

/** Exactly one HUD area, a spanning ZIP, or unknown: never a guess, never another area (D-09, D-18). */
export function lookupFmr(data: FmrData | null, zip: string, column: FmrColumn): FmrLookup {
	if (!data) return { kind: 'unknown' };
	if (Object.hasOwn(data.zips, zip)) {
		const area = data.areas[data.zips[zip]];
		const rent = area?.rent.length === 5 ? area.rent[column] : undefined;
		if (!area || !isRent(rent)) return { kind: 'unknown' };
		return {
			kind: 'area',
			fiscalYear: data.fiscalYear,
			areaCode: area.code,
			areaName: area.name,
			bedrooms: column,
			rentDollars: rent
		};
	}
	return data.spanZips.includes(zip) ? { kind: 'spans' } : { kind: 'unknown' };
}

/** Federal fiscal year: 1 October starts the next one (UTC). */
export function federalFiscalYear(now: Date): number {
	return now.getUTCFullYear() + (now.getUTCMonth() >= 9 ? 1 : 0);
}

/** Turns the synthetic fixture into FmrData; the caller supplies the year so it never looks stale. */
export function sampleFmrData(fixture: SampleFmrFixture, fiscalYear: number): FmrData {
	const zips: Record<string, number> = {};
	fixture.areas.forEach((a, i) => a.zipCodes.forEach((z) => (zips[z] = i)));
	return {
		fiscalYear,
		areas: fixture.areas.map((a) => ({ code: a.id, name: a.name, rent: a.rent })),
		zips,
		spanZips: []
	};
}
