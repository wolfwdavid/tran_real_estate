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
	/** Indexes into `areas` that have no Small Area figures, so their ZIPs never need safmr.json. */
	noSmall?: readonly number[];
};

/** Decoded `safmr.json`: `zips` maps a ZIP to its row; `rents` holds five absolute dollars per row. */
export type SafmrData = {
	fiscalYear: number;
	zips: Readonly<Record<string, number>>;
	rents: readonly number[];
	/** ZIPs HUD lists under more than one area. */
	multi: readonly string[];
};

/** Decoded `history.json`: five absolute dollars per area per year, at (area * years + year) * 5. */
export type HistoryData = {
	fiscalYear: number;
	years: readonly number[];
	codes: readonly string[];
	rents: readonly number[];
};

export type HistoryRow = { fiscalYear: number; rent: readonly number[] | null };

export type SmallAreaLookup =
	| { kind: 'spans' }
	| {
			kind: 'safmr';
			fiscalYear: number;
			bedrooms: FmrColumn;
			rentDollars: number;
			metro: { areaCode: string; areaName: string; rentDollars: number } | null;
	  }
	| {
			kind: 'metro-fmr-only';
			fiscalYear: number;
			areaCode: string;
			areaName: string;
			bedrooms: FmrColumn;
			rentDollars: number;
	  }
	| { kind: 'not-on-file' };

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

/**
 * HUD's own ZIP table decides, never a majority or population rule (D-17): multi-area ZIP is
 * `spans` (no figure), one-area ZIP is the Small Area figure, else the metro FMR, else nothing.
 * With no Small Area file (`safmr` null) the metro FMR answers only for a `noSmall` area.
 */
export function lookupSmallArea(
	fmr: FmrData | null,
	safmr: SafmrData | null,
	zip: string,
	column: FmrColumn
): SmallAreaLookup {
	const metro = lookupFmr(fmr, zip, column);
	// A Small Area file from another fiscal year is never mixed with this metro file: it counts as missing.
	if (safmr && fmr && safmr.fiscalYear !== fmr.fiscalYear) safmr = null;
	if (safmr && Object.hasOwn(safmr.zips, zip)) {
		if (safmr.multi.includes(zip)) return { kind: 'spans' };
		const rent = safmr.rents[safmr.zips[zip] * 5 + column];
		if (isRent(rent)) {
			return {
				kind: 'safmr',
				fiscalYear: safmr.fiscalYear,
				bedrooms: column,
				rentDollars: rent,
				metro:
					metro.kind === 'area'
						? { areaCode: metro.areaCode, areaName: metro.areaName, rentDollars: metro.rentDollars }
						: null
			};
		}
	}
	// A ZIP that needs the Small Area file and does not have it has no answer yet (D-17).
	if (!safmr && needsSafmr(fmr, zip)) return { kind: 'not-on-file' };
	if (metro.kind === 'area') return { ...metro, kind: 'metro-fmr-only' };
	return { kind: 'not-on-file' };
}

/** False only when the ZIP's area has no Small Area figures, so that user never fetches safmr.json (D-16). */
export function needsSafmr(fmr: FmrData | null, zip: string): boolean {
	if (!fmr || !Object.hasOwn(fmr.zips, zip)) return true;
	return !(fmr.noSmall ?? []).includes(fmr.zips[zip]);
}

/**
 * One row per year for an area; a stored all-zero (or partly zero) tuple is a gap, never a figure (D-12).
 * `fiscalYear` is the fmr.json year: a history from another year describes other areas, so it gives no rows.
 */
export function historyRows(
	history: HistoryData | null,
	areaCode: string,
	fiscalYear: number
): HistoryRow[] {
	if (!history || history.fiscalYear !== fiscalYear) return [];
	const a = history.codes.indexOf(areaCode);
	if (a < 0) return [];
	return history.years.map((fiscalYear, y) => {
		const from = (a * history.years.length + y) * 5;
		const rent = history.rents.slice(from, from + 5);
		return { fiscalYear, rent: rent.length === 5 && rent.every(isRent) ? rent : null };
	});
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
