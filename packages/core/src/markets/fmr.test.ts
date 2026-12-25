import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	SAMPLE_ZIP3,
	bedroomColumn,
	federalFiscalYear,
	fmrPlan,
	fmrSource,
	historyRows,
	lookupFmr,
	lookupSmallArea,
	needsSafmr,
	parseBedrooms,
	sampleFmrData,
	zipFromAddress,
	type FmrData,
	type HistoryData,
	type SafmrData
} from './fmr.js';

const DATA: FmrData = {
	fiscalYear: 2027,
	areas: [
		{ code: 'A1', name: 'Alpha Area', rent: [900, 1000, 1200, 1500, 1800] },
		{ code: 'B2', name: 'Beta Area', rent: [800, 850, 1100, 1400, 1700] },
		{ code: 'C3', name: 'Gamma Area', rent: [700, 750, 900, 1100, 1300] }
	],
	zips: { '74103': 0, '74201': 1, '10001': 2 },
	spanZips: ['74104', '74103']
};

describe('bedroomColumn', () => {
	it.each([0, 1, 2, 3, 4])('maps %d to its own column', (n) => {
		expect(bedroomColumn(n)).toBe(n);
	});
	it.each([5, 6, 20])('gives over for %d and never the 4-bedroom column', (n) => {
		expect(bedroomColumn(n)).toBe('over');
	});
	it.each([null, -1, 2.5, NaN, Infinity])('gives no input for %s', (n) => {
		expect(bedroomColumn(n as number | null)).toBeNull();
	});
});

describe('parseBedrooms', () => {
	it.each([
		['', null],
		['   ', null],
		['0', 0],
		[' 2 ', 2],
		['20', 20],
		['21', null],
		['2.5', null],
		['-1', null],
		['abc', null],
		['1e1', null],
		['٣', null]
	])('parses %j as %s', (text, expected) => {
		expect(parseBedrooms(text)).toBe(expected);
	});
});

describe('zipFromAddress', () => {
	it.each([
		['5090 Gildenreach Blvd, Harlow Springs, OK 74201', '74201'],
		['12 Elm St, Tulsa, OK 74103-1234', '74103'],
		['12 Elm St, Tulsa, OK 74103  ', '74103'],
		['12 Elm St,Tulsa,74103', '74103'],
		['12345 Main St', null],
		['12345 Main St, Tulsa', null],
		['12 Elm St, Tulsa, OK 7410', null],
		['12 Elm St, Tulsa, OK 741034', null],
		['12 Elm St, Tulsa, OK 74103-12', null],
		['74103 Elm St, Tulsa, OK', null],
		['12 Main St, Springfield, IL 62704, USA', '62704'],
		['12 Main St, Springfield, IL 62704, United States', '62704'],
		['12 Main St, Springfield, IL 62704, US', '62704'],
		['12 Main St, Springfield, IL 62704 U.S.A.', '62704'],
		['12345 Oak Ave, Springfield, IL 62704', '62704'],
		['12345 Oak Ave, Springfield, IL, USA', null],
		['', null]
	])('reads %j as %s', (address, expected) => {
		expect(zipFromAddress(address)).toBe(expected);
	});

	it('handles long pathological input without a match', () => {
		const long = ', 1'.repeat(20_000) + 'x';
		expect(zipFromAddress(long)).toBeNull();
	});
});

describe('fmrSource', () => {
	it.each([
		['74103', true, 'real'],
		['74103', false, 'real'],
		['74203', true, 'sample'],
		['70299', true, 'sample'],
		['85800', true, 'sample'],
		['74203', false, 'none'],
		['70299', false, 'none'],
		['85800', false, 'none'],
		['7420', true, 'none'],
		['741031', false, 'none'],
		['abcde', true, 'none'],
		['00000', false, 'none']
	])('routes %s (sample mode %s) to %s', (zip, sampleMode, expected) => {
		expect(fmrSource(zip, sampleMode)).toBe(expected);
	});

	it('lists the three sample prefixes', () => {
		expect([...SAMPLE_ZIP3]).toEqual(['742', '702', '858']);
	});
});

describe('fmrPlan', () => {
	it.each([
		[null, 2, false],
		['7420', 2, false],
		['74103', null, false],
		['74103', -1, false],
		['74103', 2.5, true]
	])('gives none for zip %s bedrooms %s', (zip, beds, sample) => {
		expect(fmrPlan(zip, beds, sample)).toEqual({ kind: 'none' });
	});

	it('never plans a lookup for null bedrooms', () => {
		expect(fmrPlan('74103', null, false).kind).not.toBe('lookup');
		expect(fmrPlan('74103', null, true).kind).not.toBe('lookup');
	});

	it.each([5, 12])('gives over for %d bedrooms with the ZIP source', (beds) => {
		expect(fmrPlan('74103', beds, false)).toEqual({ kind: 'over', source: 'real' });
		expect(fmrPlan('74203', beds, true)).toEqual({ kind: 'over', source: 'sample' });
	});

	it('gives unknown for a sample-prefix ZIP in live mode, even over four bedrooms', () => {
		expect(fmrPlan('74203', 2, false)).toEqual({ kind: 'unknown' });
		expect(fmrPlan('74203', 7, false)).toEqual({ kind: 'unknown' });
	});

	it.each([0, 4])('plans a lookup for %d bedrooms', (beds) => {
		expect(fmrPlan('74103', beds, false)).toEqual({
			kind: 'lookup',
			source: 'real',
			zip: '74103',
			column: beds
		});
	});

	it('plans a sample lookup in sample mode and trims the ZIP', () => {
		expect(fmrPlan(' 70211 ', 1, true)).toEqual({
			kind: 'lookup',
			source: 'sample',
			zip: '70211',
			column: 1
		});
	});
});

describe('lookupFmr', () => {
	it('returns the one area with its whole-dollar rent', () => {
		expect(lookupFmr(DATA, '74201', 2)).toEqual({
			kind: 'area',
			fiscalYear: 2027,
			areaCode: 'B2',
			areaName: 'Beta Area',
			bedrooms: 2,
			rentDollars: 1100
		});
		expect(lookupFmr(DATA, '74201', 0)).toMatchObject({ rentDollars: 800, bedrooms: 0 });
		expect(lookupFmr(DATA, '10001', 4)).toMatchObject({ rentDollars: 1300, areaCode: 'C3' });
	});

	it('reports a spanning ZIP', () => {
		expect(lookupFmr(DATA, '74104', 1)).toEqual({ kind: 'spans' });
	});

	it('prefers the area when a ZIP is in both lists', () => {
		expect(lookupFmr(DATA, '74103', 1)).toMatchObject({ kind: 'area', areaCode: 'A1' });
	});

	it.each(['99999', '00001', 'constructor', '__proto__', ''])('gives unknown for %j', (zip) => {
		expect(lookupFmr(DATA, zip, 1)).toEqual({ kind: 'unknown' });
	});

	it('gives unknown for null data', () => {
		expect(lookupFmr(null, '74201', 1)).toEqual({ kind: 'unknown' });
	});

	it.each([3, -1, 1.5])('gives unknown for area index %s', (index) => {
		const data = { ...DATA, zips: { '74201': index } };
		expect(lookupFmr(data, '74201', 1)).toEqual({ kind: 'unknown' });
	});

	it.each([0, -5, 1100.5, Number.NaN])('gives unknown for rent %s', (rent) => {
		const data = {
			...DATA,
			areas: [{ code: 'X', name: 'X', rent: [1, 2, rent, 4, 5] }],
			zips: { '74201': 0 }
		};
		expect(lookupFmr(data, '74201', 2)).toEqual({ kind: 'unknown' });
		expect(lookupFmr(data, '74201', 1)).toMatchObject({ kind: 'area', rentDollars: 2 });
	});

	it('gives unknown when the rent array is not five long', () => {
		const data = {
			...DATA,
			areas: [{ code: 'X', name: 'X', rent: [1, 2, 3, 4] }],
			zips: { '74201': 0 }
		};
		expect(lookupFmr(data, '74201', 4)).toEqual({ kind: 'unknown' });
		expect(lookupFmr(data, '74201', 0)).toEqual({ kind: 'unknown' });
	});
});

const FMR2: FmrData = { ...DATA, noSmall: [2] };
const SAFMR: SafmrData = {
	fiscalYear: 2027,
	zips: { '74103': 0, '74104': 1, '74201': 2, '99001': 3 },
	rents: [
		950, 1050, 1250, 1550, 1850, 1, 2, 3, 4, 5, 810, 860, 1110, 1410, 1710, 500, 600, 700, 800, 900
	],
	multi: ['74104']
};
const HISTORY: HistoryData = {
	fiscalYear: 2027,
	years: [2026, 2027],
	codes: ['A1', 'B2'],
	rents: [
		0, 0, 0, 0, 0, 900, 1000, 1200, 1500, 1800, 790, 840, 1090, 1390, 1690, 800, 850, 1100, 1400,
		1700
	]
};

describe('lookupSmallArea', () => {
	it('safmr: one-area ZIP gives the Small Area figure with the metro beside it', () => {
		expect(lookupSmallArea(FMR2, SAFMR, '74201', 2)).toEqual({
			kind: 'safmr',
			fiscalYear: 2027,
			bedrooms: 2,
			rentDollars: 1110,
			metro: { areaCode: 'B2', areaName: 'Beta Area', rentDollars: 1100 }
		});
	});
	it('safmr: metro is null when fmr does not resolve the ZIP', () => {
		expect(lookupSmallArea(FMR2, SAFMR, '99001', 0)).toMatchObject({
			kind: 'safmr',
			rentDollars: 500,
			metro: null
		});
		expect(lookupSmallArea(null, SAFMR, '74201', 0)).toMatchObject({ kind: 'safmr', metro: null });
	});
	it('spans: a multi-area ZIP carries no figure, even when fmr resolves it', () => {
		expect(lookupSmallArea(FMR2, SAFMR, '74104', 1)).toEqual({ kind: 'spans' });
		expect(lookupSmallArea(FMR2, { ...SAFMR, multi: ['74103'] }, '74103', 1)).toEqual({
			kind: 'spans'
		});
	});
	it('metro-fmr-only: ZIP absent from safmr but resolved by fmr', () => {
		expect(lookupSmallArea(FMR2, SAFMR, '10001', 3)).toEqual({
			kind: 'metro-fmr-only',
			fiscalYear: 2027,
			areaCode: 'C3',
			areaName: 'Gamma Area',
			bedrooms: 3,
			rentDollars: 1100
		});
		expect(lookupSmallArea(FMR2, null, '10001', 3)).toMatchObject({ kind: 'metro-fmr-only' });
	});
	it('not-on-file: the Small Area file is missing for a ZIP that needs it (WR-02)', () => {
		expect(lookupSmallArea(FMR2, null, '74201', 2)).toEqual({ kind: 'not-on-file' });
		expect(lookupSmallArea(FMR2, null, '74104', 1)).toEqual({ kind: 'not-on-file' });
	});
	it('not-on-file: nothing resolves, null data, or a bad rent', () => {
		expect(lookupSmallArea(FMR2, SAFMR, '55555', 1)).toEqual({ kind: 'not-on-file' });
		expect(lookupSmallArea(null, null, '74201', 1)).toEqual({ kind: 'not-on-file' });
		expect(lookupSmallArea(null, { ...SAFMR, rents: [0, 0, 0, 0, 0] }, '74103', 1)).toEqual({
			kind: 'not-on-file'
		});
	});
	it('a safmr from another fiscal year counts as missing (T-29-11)', () => {
		const old = { ...SAFMR, fiscalYear: 2026 };
		expect(lookupSmallArea(FMR2, old, '99001', 0)).toEqual({ kind: 'not-on-file' });
		expect(lookupSmallArea(FMR2, old, '74201', 1)).toEqual({ kind: 'not-on-file' });
		expect(lookupSmallArea(FMR2, old, '10001', 3)).toMatchObject({ kind: 'metro-fmr-only' });
	});
	it.each(['constructor', '__proto__', ''])('not-on-file for %j', (zip) => {
		expect(lookupSmallArea(FMR2, SAFMR, zip, 1)).toEqual({ kind: 'not-on-file' });
	});
});

describe('needsSafmr', () => {
	it('is false only for a ZIP whose area is listed in noSmall', () => {
		expect(needsSafmr(FMR2, '10001')).toBe(false);
		expect(needsSafmr(FMR2, '74201')).toBe(true);
	});
	it('is true for unresolved ZIPs, null fmr and a file without noSmall', () => {
		expect(needsSafmr(FMR2, '55555')).toBe(true);
		expect(needsSafmr(null, '10001')).toBe(true);
		expect(needsSafmr(DATA, '10001')).toBe(true);
	});
});

describe('historyRows', () => {
	it('decodes an all-zero tuple to a gap and a full tuple to its rents', () => {
		expect(historyRows(HISTORY, 'A1', 2027)).toEqual([
			{ fiscalYear: 2026, rent: null },
			{ fiscalYear: 2027, rent: [900, 1000, 1200, 1500, 1800] }
		]);
		expect(historyRows(HISTORY, 'B2', 2027)[0].rent).toEqual([790, 840, 1090, 1390, 1690]);
	});
	it('gives no rows for an unknown code or null history', () => {
		expect(historyRows(HISTORY, 'ZZ', 2027)).toEqual([]);
		expect(historyRows(null, 'A1', 2027)).toEqual([]);
	});
	it('gives no rows when the history is from another fiscal year than fmr.json (WR-03)', () => {
		expect(historyRows(HISTORY, 'A1', 2028)).toEqual([]);
	});
	it('treats a partly zero tuple as a gap, never a figure', () => {
		const h = { ...HISTORY, rents: [900, 0, 1200, 1500, 1800, ...HISTORY.rents.slice(5)] };
		expect(historyRows(h, 'A1', 2027)[0].rent).toBeNull();
	});
});

describe('federalFiscalYear', () => {
	it.each([
		['2026-09-30', 2026],
		['2026-10-01', 2027],
		['2027-09-30', 2027],
		['2027-10-01', 2028],
		['2027-12-31', 2028],
		['2028-01-01', 2028]
	])('%s is FY%d', (iso, fy) => {
		const [y, m, d] = iso.split('-').map(Number);
		expect(federalFiscalYear(new Date(Date.UTC(y, m - 1, d)))).toBe(fy);
	});
});

describe('sampleFmrData', () => {
	const fixture = {
		areas: [
			{
				id: 'fmr-742',
				name: 'Sample Metro A',
				zipCodes: ['74201', '74202'],
				rent: [1, 2, 3, 4, 5]
			},
			{ id: 'fmr-702', name: 'Sample Metro B', zipCodes: ['70201'], rent: [6, 7, 8, 9, 10] }
		]
	};
	const data = sampleFmrData(fixture, 2031);

	it('builds the zips map from zipCodes and uses the supplied year', () => {
		expect(data.fiscalYear).toBe(2031);
		expect(data.zips).toEqual({ '74201': 0, '74202': 0, '70201': 1 });
		expect(data.areas[1]).toEqual({
			code: 'fmr-702',
			name: 'Sample Metro B',
			rent: [6, 7, 8, 9, 10]
		});
		expect(data.spanZips).toEqual([]);
	});

	it('resolves through lookupFmr and leaves other ZIPs unknown', () => {
		expect(lookupFmr(data, '70201', 3)).toMatchObject({
			areaName: 'Sample Metro B',
			rentDollars: 9
		});
		expect(lookupFmr(data, '74299', 3)).toEqual({ kind: 'unknown' });
	});
});

describe('core holds no user-facing label', () => {
	it('has no label text inside string literals of fmr.ts', () => {
		const src = readFileSync(new URL('./fmr.ts', import.meta.url), 'utf8')
			.replace(/\/\*[\s\S]*?\*\//g, '')
			.replace(/\/\/.*$/gm, '');
		const literals = src.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? [];
		expect(literals.length).toBeGreaterThan(0);
		for (const lit of literals) expect(lit).not.toMatch(/fair market rent|hud|benchmark|bedroom/i);
	});
});
