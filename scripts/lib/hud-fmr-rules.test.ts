// Tests for the pure HUD FMR generator rules. Synthetic tables only: the real workbook is never
// read, and `now` is always injected (no test reads the clock).
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	federalFiscalYear as coreFiscalYear,
	SAMPLE_ZIP3 as CORE_SAMPLE_ZIP3
} from '../../packages/core/src/markets/fmr.ts';
import { makeXlsx } from './make-xlsx.mjs';
import {
	COVERAGE_FLOOR,
	GRACE_DAYS,
	NEW_ENGLAND,
	WORKBOOK_HEADER,
	buildFmrObject,
	checkFmrFile,
	coverageProblems,
	federalFiscalYear,
	joinZips,
	nameFiscalYear,
	parseWorkbook,
	renderFmr,
	staleness,
	SAFMR_HEADER,
	parsePriorYearWorkbook,
	parseSafmrWorkbook,
	FMR_FILE_PATH,
	SAFMR_FILE_PATH,
	buildSafmrObject,
	checkSafmrFile,
	decodeFmr,
	decodeSafmr,
	renderSafmr,
	safmrAreaCodes,
	HISTORY_FILE_PATH,
	DATA_LIMITS,
	TOTAL_LIMIT,
	buildHistory,
	checkDataDir,
	checkHistoryFile,
	fipsByCode,
	gzLen,
	renderHistory,
	rollHistory
} from './hud-fmr-rules.mjs';
import { SAMPLE_ZIP3, findProblems } from './real-data-rules.mjs';
import { readXlsxRows } from './xlsx-mini.mjs';

// toString is the ISO instant so it.each titles do not depend on the local timezone.
const at = (y: number, m: number, d: number, h = 0, mi = 0, sec = 0) => {
	const x = new Date(Date.UTC(y, m - 1, d, h, mi, sec));
	x.toString = () => x.toISOString();
	return x;
};
const j = (...p: string[]) => p.join('');

describe('constants', () => {
	it('pins the grace period, coverage floor and New England states', () => {
		expect(GRACE_DAYS).toBe(60);
		expect(COVERAGE_FLOOR).toBe(0.65);
		expect(NEW_ENGLAND).toEqual(['09', '23', '25', '33', '44', '50']);
	});
});

describe('nameFiscalYear (CR-01)', () => {
	it.each([
		['FY27_FMRs.xlsx', 2027],
		['fy2027_safmrs.xlsx', 2027],
		['FY2026_FMRs.xlsx', 2026],
		['FY26_FMRs_revised.xlsx', 2026],
		['FY202_FMRs.xlsx', null],
		['FY20261_FMRs.xlsx', null],
		['counties.xlsx', null]
	])('%s is %s', (name, fy) => {
		expect(nameFiscalYear(name)).toBe(fy);
	});
});

describe('federalFiscalYear', () => {
	it.each([
		[at(2026, 9, 30), 2026],
		[at(2026, 10, 1), 2027],
		[at(2027, 12, 31), 2028],
		[at(2028, 1, 1), 2028]
	])('%s is FY%d', (d, fy) => {
		expect(federalFiscalYear(d)).toBe(fy);
	});
});

describe('staleness (M1, M2, M3)', () => {
	it.each([
		[2027, at(2026, 9, 30)],
		[2027, at(2026, 10, 1)],
		[2027, at(2027, 9, 30)],
		[2028, at(2026, 12, 16)],
		[2027, at(2026, 12, 17)]
	])('FY%d on %s is ok without a warning', (fy, now) => {
		expect(staleness(fy, now)).toEqual({ ok: true });
	});

	it.each([at(2027, 10, 1), at(2027, 11, 29), at(2027, 11, 29, 23, 59, 59)])(
		'FY2027 on %s is ok with a warning and a deadline',
		(now) => {
			expect(staleness(2027, now)).toEqual({
				ok: true,
				warn: 'refresh due',
				deadline: '2027-11-30'
			});
		}
	);

	it('fails FY2027 from exactly 60 days after 1 October 2027', () => {
		expect(staleness(2027, at(2027, 11, 30))).toEqual({ ok: false, reason: 'stale' });
		expect(staleness(2027, at(2028, 3, 1))).toEqual({ ok: false, reason: 'stale' });
	});

	it('gives no grace to a file two years behind', () => {
		expect(staleness(2025, at(2026, 10, 1))).toEqual({ ok: false, reason: 'stale' });
		expect(staleness(2025, at(2026, 12, 16))).toEqual({ ok: false, reason: 'stale' });
	});

	it('fails a file more than one year ahead as a typo', () => {
		expect(staleness(2029, at(2026, 12, 16))).toEqual({ ok: false, reason: 'future' });
		expect(staleness(2030, at(2026, 9, 1))).toEqual({ ok: false, reason: 'future' });
	});

	it('allows exactly one year ahead (HUD publishes before 1 October)', () => {
		expect(staleness(2027, at(2026, 9, 30))).toEqual({ ok: true });
		expect(staleness(2028, at(2026, 10, 1))).toEqual({ ok: true });
	});
});

describe('script and core twins agree', () => {
	it.each(['2026-09-30', '2026-10-01', '2027-12-31', '2028-01-01', '2028-02-29'])(
		'federalFiscalYear matches core on %s',
		(iso) => {
			const d = new Date(iso);
			expect(federalFiscalYear(d)).toBe(coreFiscalYear(d));
		}
	);

	it('SAMPLE_ZIP3 matches core and real-data-rules', () => {
		expect([...CORE_SAMPLE_ZIP3]).toEqual(SAMPLE_ZIP3);
		expect(SAMPLE_ZIP3).toEqual(['742', '702', '858']);
	});
});

const row = (over: Record<number, string> = {}) => {
	const base = [
		'OK',
		'40',
		'METRO46140M46140',
		'Tulsa County',
		'',
		'1',
		'Tulsa, OK HUD Metro FMR Area',
		'4014399999',
		'680794',
		'947',
		'1007',
		'1229',
		'1611',
		'1882'
	];
	return base.map((v, i) => over[i] ?? v);
};

describe('parseWorkbook', () => {
	it('parses typed rows and never keeps the fips', () => {
		const parsed = parseWorkbook([
			[...WORKBOOK_HEADER],
			row(),
			row({ 7: '0911001080', 4: 'Andover town' })
		]);
		expect(parsed[0]).toEqual({
			state2: '40',
			county3: '143',
			sub5: '99999',
			areaCode: 'METRO46140M46140',
			areaName: 'Tulsa, OK HUD Metro FMR Area',
			rent: [947, 1007, 1229, 1611, 1882]
		});
		expect(parsed[1]).toMatchObject({ state2: '09', county3: '110', sub5: '01080' });
		expect(JSON.stringify(parsed)).not.toMatch(/\d{10}/);
	});

	it('skips fully blank rows', () => {
		expect(parseWorkbook([[...WORKBOOK_HEADER], row(), Array(14).fill('')])).toHaveLength(1);
	});

	it("accepts next year's population column name (WR-04)", () => {
		const header = WORKBOOK_HEADER.map((h) => (h === 'pop2024' ? 'pop2025' : h));
		expect(parseWorkbook([header, row()])).toHaveLength(1);
	});

	it.each([
		[
			'a population column without a year',
			WORKBOOK_HEADER.map((h) => (h === 'pop2024' ? 'pop' : h))
		],
		['a renamed column', WORKBOOK_HEADER.map((h) => (h === 'fmr_4' ? 'fmr_four' : h))],
		['a missing column', WORKBOOK_HEADER.slice(0, 13)],
		['an extra column', [...WORKBOOK_HEADER, 'extra']],
		['a reordered header', [...WORKBOOK_HEADER].reverse()]
	])('hard-fails on %s', (_name, header) => {
		expect(() => parseWorkbook([header, row()])).toThrow(/header differs/);
	});

	it('hard-fails on an empty workbook', () => {
		expect(() => parseWorkbook([])).toThrow(/header differs/);
	});

	it.each(['401439999', '40143999999', 'abcdefghij', '', '40143 9999'])(
		'rejects fips %j',
		(fips) => {
			expect(() => parseWorkbook([[...WORKBOOK_HEADER], row({ 7: fips })])).toThrow(/fips/);
		}
	);

	it.each(['0', '-5', '12.5', '', 'abc', '1e3'])('rejects rent %j', (rent) => {
		expect(() => parseWorkbook([[...WORKBOOK_HEADER], row({ 11: rent })])).toThrow(/rent/);
	});

	it('rejects a missing area code or name', () => {
		expect(() => parseWorkbook([[...WORKBOOK_HEADER], row({ 2: '' })])).toThrow(/area code/);
		expect(() => parseWorkbook([[...WORKBOOK_HEADER], row({ 6: '' })])).toThrow(/area code/);
	});

	it('parses a workbook built and read through the xlsx reader, keeping the leading zero', () => {
		const rows = [[...WORKBOOK_HEADER], row(), row({ 7: '0911001080', 1: '09' })];
		expect(parseWorkbook(readXlsxRows(makeXlsx(rows)))).toHaveLength(2);
	});
});

// hud row: state, county, sub5 (99999 outside New England), area code
const hr = (state2: string, county3: string, sub5: string, areaCode: string, bump = 0) => ({
	state2,
	county3,
	sub5,
	areaCode,
	areaName: `Area ${areaCode}`,
	rent: [1, 2, 3, 4, 5].map((n) => 100 * n + bump)
});
const zc = (zip: string, geoid: string) => ({ zip, geoid });

describe('joinZips (M5, M6, M7, M8)', () => {
	const hudRows = [
		hr('13', '001', '99999', 'A'),
		hr('13', '002', '99999', 'A'),
		hr('13', '003', '99999', 'B'),
		hr('13', '004', '99999', 'B'),
		hr('13', '009', '99999', 'DUP1'),
		hr('13', '009', '99999', 'DUP2'),
		hr('25', '017', '12345', 'MA1'),
		hr('25', '017', '12346', 'MA1'),
		hr('25', '021', '55555', 'MA2'),
		hr('09', '110', '01080', 'CT1'),
		hr('09', '110', '01090', 'CT1'),
		hr('25', '999', '99999', 'MACOUNTY')
	];
	const join = (zctaCounty: ReturnType<typeof zc>[], zctaCousub: ReturnType<typeof zc>[] = []) =>
		joinZips({ hudRows, zctaCounty, zctaCousub });

	it('matches a ZIP in one county', () => {
		expect(join([zc('30001', '13001')]).matched.get('30001')).toBe('A');
	});

	it('keeps a ZIP whose several counties all share one area (M6)', () => {
		const r = join([zc('30001', '13001'), zc('30001', '13002')]);
		expect(r.matched.get('30001')).toBe('A');
		expect(r.spanning.size).toBe(0);
	});

	it('omits a ZIP touching two areas: no first-wins (M5)', () => {
		for (const order of [
			[zc('30002', '13001'), zc('30002', '13003')],
			[zc('30002', '13003'), zc('30002', '13001')]
		]) {
			const r = join(order);
			expect(r.matched.has('30002')).toBe(false);
			expect(r.spanning.has('30002')).toBe(true);
		}
	});

	it('omits a ZIP when a minority area differs: no majority rule (M5)', () => {
		const r = join([zc('30002', '13001'), zc('30002', '13002'), zc('30002', '13003')]);
		expect(r.matched.has('30002')).toBe(false);
		expect(r.spanning.has('30002')).toBe(true);
	});

	it('leaves a ZIP unresolved when a county is missing from HUD, never matched', () => {
		const r = join([zc('30004', '13001'), zc('30004', '13777')]);
		expect(r.matched.has('30004')).toBe(false);
		expect(r.spanning.has('30004')).toBe(false);
		expect(r.unresolved.has('30004')).toBe(true);
		expect(join([zc('30005', '13777')]).unresolved.has('30005')).toBe(true);
	});

	it('leaves a ZIP unresolved when HUD itself lists two areas for the county', () => {
		expect(join([zc('30006', '13009')]).unresolved.has('30006')).toBe(true);
	});

	it('still reports spanning when another piece is unresolved', () => {
		const r = join([zc('30007', '13001'), zc('30007', '13003'), zc('30007', '13777')]);
		expect(r.spanning.has('30007')).toBe(true);
	});

	it('joins New England through towns, not counties (M7)', () => {
		const r = join(
			[zc('02001', '25001'), zc('02001', '25005')],
			[zc('02001', '2500112345'), zc('02001', '2500512346')]
		);
		expect(r.matched.get('02001')).toBe('MA1');
	});

	it('does not match a New England ZIP on a county row', () => {
		// 25999 has a county-style HUD row, but state 25 must only use towns.
		const r = join([zc('02002', '25999')], [zc('02002', '2599988888')]);
		expect(r.matched.has('02002')).toBe(false);
		expect(r.unresolved.has('02002')).toBe(true);
	});

	it('ignores the county part of the key in New England (Connecticut planning regions)', () => {
		const r = join([zc('06001', '09003')], [zc('06001', '0900301080'), zc('06001', '0900701090')]);
		expect(r.matched.get('06001')).toBe('CT1');
	});

	it('omits a New England ZIP whose towns are in two areas', () => {
		const r = join([zc('02003', '25017')], [zc('02003', '2501712345'), zc('02003', '2502155555')]);
		expect(r.spanning.has('02003')).toBe(true);
	});

	it('leaves a New England ZIP seen only in the county file unresolved', () => {
		expect(join([zc('02004', '25017')]).unresolved.has('02004')).toBe(true);
	});

	it('never lets a sample-prefix ZIP into any output (M8)', () => {
		const r = join([
			zc('74201', '13001'),
			zc('70211', '13001'),
			zc('85801', '13001'),
			zc('30001', '13001')
		]);
		for (const z of ['74201', '70211', '85801']) {
			expect(r.matched.has(z) || r.spanning.has(z) || r.unresolved.has(z)).toBe(false);
		}
		expect(r.stats.total).toBe(1);
	});

	it('ignores a malformed ZIP', () => {
		expect(join([zc('3000', '13001'), zc('', '13001')]).stats.total).toBe(0);
	});

	it('counts per state, including a ZIP that crosses a state line', () => {
		const r = join(
			[
				zc('30001', '13001'),
				zc('30002', '13001'),
				zc('30002', '13003'),
				zc('31000', '13001'),
				zc('31000', '12001')
			],
			[]
		);
		expect(r.stats.total).toBe(3);
		expect(r.stats.matched).toBe(1);
		expect(r.stats.spanning).toBe(1);
		expect(r.stats.unresolved).toBe(1);
		expect(r.stats.share).toBeCloseTo(1 / 3);
		expect(r.stats.byState['13']).toEqual({ matched: 1, spanning: 1, unresolved: 1 });
		expect(r.stats.byState['12']).toEqual({ matched: 0, spanning: 0, unresolved: 1 });
	});

	it('reports zero share for no input', () => {
		expect(join([]).stats).toMatchObject({ total: 0, share: 0 });
	});
});

describe('coverageProblems (M26)', () => {
	const allNe = Object.fromEntries(
		NEW_ENGLAND.map((s) => [s, { matched: 1, spanning: 0, unresolved: 0 }])
	);

	it('passes at the floor and above', () => {
		expect(coverageProblems({ share: 0.65, byState: allNe })).toEqual([]);
		expect(coverageProblems({ share: 0.74, byState: allNe })).toEqual([]);
	});

	it('fails below the floor', () => {
		const p = coverageProblems({ share: 0.64, byState: allNe });
		expect(p).toHaveLength(1);
		expect(p[0]).toMatch(/below the 65% floor/);
		expect(coverageProblems({ share: 0, byState: allNe })).toHaveLength(1);
	});

	it.each(NEW_ENGLAND)('fails when New England state %s has zero matches', (state) => {
		const byState = { ...allNe, [state]: { matched: 0, spanning: 5, unresolved: 5 } };
		const p = coverageProblems({ share: 0.9, byState });
		expect(p).toHaveLength(1);
		expect(p[0]).toContain(state);
	});

	it('fails for a New England state missing from the stats', () => {
		expect(coverageProblems({ share: 0.9, byState: {} })).toHaveLength(6);
	});
});

// HUD's header cells hold line breaks; the parser collapses them before the pin.
const safHeader = SAFMR_HEADER.map((h) => h.replace(' - ', '\n- ').replace(' Rent ', ' Rent\n'));
const BASE = [1000, 1100, 1300, 1700, 2000];
const safRow = (zip: string, code: string, name: string, rent = BASE) => [
	zip,
	code,
	name,
	...rent.flatMap((x) => [String(x), String(Math.round(0.9 * x)), String(Math.round(1.1 * x))])
];

describe('parseSafmrWorkbook', () => {
	it('parses typed rows, collapses header whitespace and drops the 90/110 columns', () => {
		const parsed = parseSafmrWorkbook([
			safHeader,
			safRow('01001', 'M1', 'Area one'),
			Array(18).fill('')
		]);
		expect(parsed).toEqual([{ zip: '01001', areaCode: 'M1', areaName: 'Area one', rent: BASE }]);
	});

	it('parses a workbook built and read through the xlsx reader, keeping the leading zero', () => {
		const rows = [safHeader, safRow('01001', 'M1', 'Area one'), safRow('30001', 'M2', 'Area two')];
		const parsed = parseSafmrWorkbook(readXlsxRows(makeXlsx(rows)));
		expect(parsed.map((r) => r.zip)).toEqual(['01001', '30001']);
	});

	it('hard-fails on a different header', () => {
		const renamed = safHeader.map((h, i) => (i === 3 ? 'SAFMR 0 BR' : h));
		expect(() => parseSafmrWorkbook([renamed, safRow('01001', 'M1', 'A')])).toThrow(
			/header differs/
		);
		expect(() => parseSafmrWorkbook([])).toThrow(/header differs/);
	});

	it.each(['1234', 'abcde', '123456', ''])('rejects ZIP %j', (zip) => {
		expect(() => parseSafmrWorkbook([safHeader, safRow(zip, 'M1', 'A')])).toThrow(
			/workbook row 2: ZIP is not 5 digits/
		);
	});

	it.each([
		['a 90% column off by one', 4, '991'],
		['a 110% column off by one', 5, '1211'],
		['a zero figure', 3, '0'],
		['a fractional figure', 3, '1000.5']
	])('rejects %s with a row-prefixed message', (_name, col, value) => {
		const bad = safRow('01001', 'M1', 'A');
		bad[col] = value;
		expect(() => parseSafmrWorkbook([safHeader, safRow('30001', 'M1', 'A'), bad])).toThrow(
			/^workbook row 3:/
		);
	});

	it('rejects a missing area code or name', () => {
		expect(() => parseSafmrWorkbook([safHeader, safRow('01001', '', 'A')])).toThrow(/area code/);
		expect(() => parseSafmrWorkbook([safHeader, safRow('01001', 'M1', '')])).toThrow(/area code/);
	});
});

describe('parsePriorYearWorkbook', () => {
	const rent = ['947', '1007', '1229', '1611', '1882'];
	// The FY26 layout: the strict header with a renamed population column.
	const fy26Header = WORKBOOK_HEADER.map((h) => (h === 'pop2024' ? 'pop2023' : h));
	// The FY23 layout: reordered and renamed columns (invented values).
	const fy23Header = [
		'fips',
		'hud_area_name',
		'hud_area_code',
		'countyname',
		'county_town_name',
		'State',
		'state_alpha',
		'metro',
		'pop2020',
		'fmr_0',
		'fmr_1',
		'fmr_2',
		'fmr_3',
		'fmr_4'
	];
	const fy23Row = (over: Record<number, string> = {}) =>
		['4014399999', 'Area one', 'AREA1', 'County', '', 'Oklahoma', 'OK', '1', '100', ...rent].map(
			(v, i) => over[i] ?? v
		);

	it('reads the FY26 layout by name', () => {
		expect(parsePriorYearWorkbook([fy26Header, row()], 2026)).toEqual([
			{
				code: 'METRO46140M46140',
				name: 'Tulsa, OK HUD Metro FMR Area',
				rent: [947, 1007, 1229, 1611, 1882],
				fips: '4014399999'
			}
		]);
	});

	it('reads the reordered FY23 layout by name', () => {
		expect(parsePriorYearWorkbook([fy23Header, fy23Row(), Array(14).fill('')], 2023)).toEqual([
			{ code: 'AREA1', name: 'Area one', rent: [947, 1007, 1229, 1611, 1882], fips: '4014399999' }
		]);
	});

	it('reads a workbook built and read through the xlsx reader', () => {
		const out = parsePriorYearWorkbook(readXlsxRows(makeXlsx([fy23Header, fy23Row()])), 2023);
		expect(out).toHaveLength(1);
	});

	it('names the year and the column when one is missing', () => {
		const noFmr3 = fy23Header.filter((h) => h !== 'fmr_3');
		expect(() => parsePriorYearWorkbook([noFmr3, fy23Row()], 2023)).toThrow(
			'FY2023: missing column fmr_3'
		);
		expect(() => parsePriorYearWorkbook([], 2024)).toThrow('FY2024: missing column hud_area_code');
	});

	it.each([
		['a bad fips', { 0: '123' }, /fips/],
		['a zero rent', { 11: '0' }, /rent/],
		['a text rent', { 12: 'abc' }, /rent/],
		['a missing area name', { 1: '' }, /area code or name/]
	])('rejects %s with a row-prefixed message', (_name, over, re) => {
		expect(() => parsePriorYearWorkbook([fy23Header, fy23Row(over)], 2023)).toThrow(re);
		expect(() => parsePriorYearWorkbook([fy23Header, fy23Row(over)], 2023)).toThrow(
			/^workbook row 2:/
		);
	});
});

// A small good file built the way the CLI builds it.
const CENSUS = {
	zctaCounty:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt',
	zctaCousub:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt'
};
const NOW = at(2026, 12, 17);
const NOTICE = 'Rents are HUD figures, unchanged. The ZIP join is this site own work.';
const HUD_ROWS = [
	hr('13', '001', '99999', 'B-AREA'),
	hr('13', '002', '99999', 'A-AREA'),
	hr('13', '003', '99999', 'C-UNUSED')
];
const MATCHED = new Map([
	['30002', 'B-AREA'],
	['30001', 'A-AREA'],
	['30003', 'A-AREA']
]);

function good(over: Record<string, unknown> = {}) {
	return buildFmrObject({
		fiscalYear: 2027,
		effective: '2026-10-01',
		workbookName: 'FY27_FMRs.xlsx',
		censusUrls: CENSUS,
		notice: NOTICE,
		hudRows: HUD_ROWS,
		matched: MATCHED,
		spanning: new Set(['30050', '30040']),
		smallCodes: new Set(['A-AREA']),
		...over
	});
}
type Doc = {
	schema?: unknown;
	version?: unknown;
	effective?: unknown;
	notice?: unknown;
	fiscalYear?: number;
	areas: unknown[][];
	zips: number[];
	zipArea: number[];
	spanZips: number[];
	noSmall: number[];
	source: Record<string, unknown>;
};
const goodText = () => renderFmr(good());
const mutate = (fn: (o: Doc) => void) => {
	const o = JSON.parse(goodText());
	fn(o);
	return JSON.stringify(o, null, 2) + '\n';
};

describe('buildFmrObject and renderFmr (version 2)', () => {
	it('keeps only referenced areas in code order, as rows, with deltas and a noSmall index', () => {
		const o = good();
		expect(o.version).toBe(2);
		expect(o.areas).toEqual([
			['A-AREA', 'Area A-AREA', 100, 200, 300, 400, 500],
			['B-AREA', 'Area B-AREA', 100, 200, 300, 400, 500]
		]);
		expect(o.zips).toEqual([30001, 1, 1]);
		expect(o.zipArea).toEqual([0, 1, 0]);
		expect(o.spanZips).toEqual([30040, 10]);
		expect(o.noSmall).toEqual([1]);
		expect(o.source).toEqual({ workbook: 'FY27_FMRs.xlsx', ...CENSUS });
	});

	it('requires smallCodes so noSmall is never silently empty', () => {
		expect(() => good({ smallCodes: undefined })).toThrow(/smallCodes/);
	});

	it('throws when HUD rows disagree about one area', () => {
		expect(() =>
			good({
				hudRows: [hr('13', '001', '99999', 'A-AREA'), hr('13', '002', '99999', 'A-AREA', 1)],
				matched: new Map([['30001', 'A-AREA']])
			})
		).toThrow(/conflicting/);
	});

	it('renders stable text: one area per line, one comma-separated line per list, trailing newline', () => {
		const text = goodText();
		expect(text).toBe(renderFmr(good()));
		expect(text.endsWith('}\n')).toBe(true);
		expect(text).toContain('\n  "zips": [30001,1,1],\n');
		expect(text).toContain('\n  "zipArea": [0,1,0],\n');
		expect(text.split('\n').filter((l) => l.startsWith('    ["'))).toHaveLength(2);
		expect(JSON.parse(text)).toEqual(good());
		expect(text).not.toMatch(/\d{10,}/);
		expect(findProblems(FMR_FILE_PATH, text)).toEqual([]);
	});

	it('renders empty lists as []', () => {
		const text = renderFmr(good({ spanning: new Set() }));
		expect(text).toContain('"spanZips": []');
		expect(JSON.parse(text).spanZips).toEqual([]);
	});

	it('decodes to every ZIP, area and spanning ZIP the source had', () => {
		const dec = decodeFmr(JSON.parse(goodText()));
		expect(dec.zips).toEqual(['30001', '30002', '30003']);
		expect(dec.zipArea).toEqual([0, 1, 0]);
		expect(dec.spanZips).toEqual(['30040', '30050']);
		expect(dec.areas[1]).toEqual({
			code: 'B-AREA',
			name: 'Area B-AREA',
			rent: [100, 200, 300, 400, 500]
		});
		expect(dec.noSmall).toEqual([1]);
	});
});

describe('checkFmrFile (version 2)', () => {
	const run = (text: string, now = NOW) => checkFmrFile(text, now);

	it('accepts a freshly built file', () => {
		expect(run(goodText())).toEqual({ problems: [], warning: null, fiscalYear: 2027 });
	});

	it('round-trips workbook, join, build, render and check without a problem', () => {
		const rows = [
			[...WORKBOOK_HEADER],
			row({ 7: '1300199999', 0: 'GA', 1: '13', 2: 'AREA1', 6: 'Area one' }),
			row({ 7: '1300299999', 0: 'GA', 1: '13', 2: 'AREA1', 6: 'Area one' }),
			row({ 7: '2501712345', 0: 'MA', 1: '25', 2: 'AREA2', 6: 'Area two', 4: 'Town A' })
		];
		const hudRows = parseWorkbook(readXlsxRows(makeXlsx(rows)));
		const joined = joinZips({
			hudRows,
			zctaCounty: [zc('30001', '13001'), zc('30001', '13002'), zc('02001', '25017')],
			zctaCousub: [zc('02001', '2501712345')]
		});
		const text = renderFmr(
			buildFmrObject({
				fiscalYear: 2027,
				effective: '2026-10-01',
				workbookName: 'FY27_FMRs.xlsx',
				censusUrls: CENSUS,
				notice: 'n',
				hudRows,
				matched: joined.matched,
				spanning: joined.spanning,
				smallCodes: new Set(['AREA1'])
			})
		);
		expect(run(text).problems).toEqual([]);
		// ZIPs keep ascending order, so "02001" decodes before "30001".
		expect(decodeFmr(JSON.parse(text)).zips).toEqual(['02001', '30001']);
	});

	// M25: one planted defect, one reported problem; the clean file is green first.
	it.each<[string, (o: Doc) => void, RegExp]>([
		['a missing fiscalYear', (o) => delete o.fiscalYear, /fiscalYear is missing/],
		['a fractional fiscalYear', (o) => (o.fiscalYear = 2027.5), /fiscalYear is missing/],
		['a wrong schema name', (o) => (o.schema = 'x'), /schema is not/],
		['a wrong version', (o) => (o.version = 9), /version is not 2/],
		['the old version 1', (o) => (o.version = 1), /version is not 2/],
		['a missing effective date', (o) => delete o.effective, /effective is missing/],
		['a non-string effective date', (o) => (o.effective = 20261001), /effective is missing/],
		['a missing notice', (o) => delete o.notice, /notice is missing/],
		['an empty notice', (o) => (o.notice = ''), /notice is missing/],
		['a zero rent', (o) => (o.areas[0][4] = 0), /area 0 rent/],
		['a negative rent', (o) => (o.areas[0][2] = -3), /area 0 rent/],
		['a fractional rent', (o) => (o.areas[1][6] = 1500.5), /area 1 rent/],
		['a string rent', (o) => (o.areas[0][3] = '900'), /area 0 rent/],
		['an area row of 6 entries', (o) => o.areas[0].pop(), /area 0 is not \[code, name, 5 rents\]/],
		[
			'an area row of 8 entries',
			(o) => o.areas[0].push(1),
			/area 0 is not \[code, name, 5 rents\]/
		],
		['an area with no name', (o) => (o.areas[1][1] = ''), /area 1 has no code or name/],
		['a zipArea index past the end', (o) => (o.zipArea[0] = 9), /out of range/],
		['a negative zipArea index', (o) => (o.zipArea[0] = -1), /out of range/],
		['a zipArea one entry short', (o) => o.zipArea.pop(), /differ in length/],
		['a zipArea of fractions', (o) => (o.zipArea[0] = 0.5), /not a list of whole numbers/],
		[
			'an area no ZIP references',
			(o) => o.areas.push(['Z', 'Z', 1, 2, 3, 4, 5]),
			/referenced by no ZIP/
		],
		[
			'a non-ascending zips delta',
			(o) => (o.zips[1] = 0),
			/zips is not strictly ascending at entry 1/
		],
		['a negative zips delta', (o) => (o.zips[2] = -5), /zips is not strictly ascending/],
		['a zips value past 99999', (o) => (o.zips[0] = 100000), /zips entry 0 is out of range/],
		[
			'a fractional zips entry',
			(o) => (o.zips[1] = 1.5),
			/zips holds an entry that is not a whole/
		],
		[
			'a non-ascending spanZips delta',
			(o) => (o.spanZips[1] = 0),
			/spanZips is not strictly ascending/
		],
		[
			'a ZIP in both lists',
			(o) => (o.spanZips = [30001]),
			/ZIP 30001 is in both zips and spanZips/
		],
		[
			'a sample-prefix ZIP in zips',
			(o) => {
				o.zips = [30001, 44200];
				o.zipArea = [0, 1];
			},
			/zips holds sample-prefix ZIP 74201/
		],
		[
			'a sample-prefix ZIP in spanZips',
			(o) => (o.spanZips = [70211]),
			/spanZips holds sample-prefix ZIP 70211/
		],
		[
			'a noSmall index past the end',
			(o) => (o.noSmall = [5]),
			/noSmall is not ascending area indices/
		],
		['a descending noSmall', (o) => (o.noSmall = [1, 0]), /noSmall is not ascending area indices/],
		['a missing noSmall', (o) => delete (o as Partial<Doc>).noSmall, /noSmall is not a list/],
		[
			'a workbook FY that disagrees',
			(o) => (o.source.workbook = 'FY26_FMRs.xlsx'),
			/FY2026 but fiscalYear is 2027/
		],
		[
			'a workbook name without a year',
			(o) => (o.source.workbook = 'counties.xlsx'),
			/does not name a fiscal year/
		],
		[
			'a missing Census URL',
			(o) => delete o.source.zctaCousub,
			/source\.zctaCousub is not an https URL/
		],
		[
			'a non-https Census URL',
			(o) => (o.source.zctaCounty = 'http://www2.census.gov/x.txt'),
			/source\.zctaCounty is not an https URL/
		]
	])('reports exactly one problem for %s', (_name, fn, re) => {
		expect(run(goodText()).problems).toEqual([]);
		const { problems } = run(mutate(fn));
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(re);
	});

	it('reports an empty areas list and an empty zips list', () => {
		const { problems } = run(
			mutate((o) => {
				o.areas = [];
				o.zips = [];
				o.zipArea = [];
			})
		);
		expect(problems).toContain('areas is empty');
		expect(problems).toContain('zips is empty');
	});

	it('reports a planted 10-digit string (M22)', () => {
		const text = goodText().replace('"notice": "', `"notice": "${j('4014', '399999')} `);
		const { problems } = run(text);
		expect(problems.some((p) => /run of 10 or more digits/.test(p))).toBe(true);
		expect(problems.some((p) => /real-looking US phone/.test(p))).toBe(true);
	});

	it('reports a 10-digit run planted in a long joined string (D-27)', () => {
		const text = goodText().replace('"zips": [', `"zips": [${j('3000', '1300', '02003')},`);
		expect(run(text).problems).toContain('file holds a run of 10 or more digits (fips?)');
	});

	it('reports a 10-digit run the phone rule would not flag', () => {
		const text = goodText().replace('"notice": "', `"notice": "${j('1000', '000000')} `);
		expect(run(text).problems).toEqual(['file holds a run of 10 or more digits (fips?)']);
	});

	it('reports an email-like string through the real-data guard', () => {
		const text = goodText().replace('"notice": "', `"notice": "${j('someone', '@', 'gmail.com')} `);
		expect(run(text).problems.some((p) => /real-looking email/.test(p))).toBe(true);
	});

	it('reports invalid JSON and a non-object root', () => {
		expect(run('{ nope').problems).toEqual(['file is not valid JSON']);
		expect(run('[1]').problems).toEqual(['file root is not an object']);
	});

	it('fails a stale file on 2027-11-30 and warns on 2027-11-29', () => {
		expect(run(goodText(), at(2027, 11, 30)).problems).toEqual([
			expect.stringMatching(/FY2027 data is stale/)
		]);
		const warned = run(goodText(), at(2027, 11, 29));
		expect(warned.problems).toEqual([]);
		expect(warned.warning).toMatch(
			/FY2028 is in effect and the file is FY2027; refresh before 2027-11-30/
		);
	});

	it('fails a FY2029 file on 2026-12-16 and a FY2025 file on 2026-10-01', () => {
		const fy = (n: number) =>
			mutate((o) => {
				o.fiscalYear = n;
				o.source.workbook = `FY${String(n).slice(2)}_FMRs.xlsx`;
			});
		expect(run(fy(2029), at(2026, 12, 16)).problems).toEqual([
			expect.stringMatching(/more than one year ahead/)
		]);
		expect(run(fy(2025), at(2026, 10, 1)).problems).toEqual([expect.stringMatching(/stale/)]);
		expect(run(fy(2028), at(2026, 12, 16)).problems).toEqual([]);
	});
});

// Small Area rows: one ZIP under one area, one under two areas with the same figures (multi), a
// leading-zero ZIP, and a sample-prefix ZIP that must stay out.
const SAF_META = {
	fiscalYear: 2027,
	effective: '2026-10-01',
	workbookName: 'FY27_safmrs.xlsx',
	notice: NOTICE
};
const sr = (zip: string, areaCode: string, rent = BASE) => ({
	zip,
	areaCode,
	areaName: `Area ${areaCode}`,
	rent
});
const SAF_ROWS = [
	sr('01001', 'M1'),
	sr('30001', 'M1', [900, 950, 1200, 1500, 1500]),
	sr('30001', 'N1', [900, 950, 1200, 1500, 1500]),
	sr('30002', 'M2', [800, 800, 900, 1000, 1100]),
	sr('74201', 'M2')
];
const safmrGood = () => buildSafmrObject(SAF_ROWS, SAF_META);
const safmrText = () => renderSafmr(safmrGood());

describe('buildSafmrObject, renderSafmr and decodeSafmr', () => {
	it('stores ZIP deltas and successive-bedroom differences, and flags multi-area ZIPs', () => {
		const o = safmrGood();
		expect(o.zips).toEqual([1001, 29000, 1]);
		expect(o.rents).toEqual([
			1000, 100, 200, 400, 300, 900, 50, 250, 300, 0, 800, 0, 100, 100, 100
		]);
		expect(o.multi).toEqual([1]);
		expect(o.source).toEqual({ workbook: 'FY27_safmrs.xlsx' });
		expect(JSON.stringify(o)).not.toMatch(/90%|110%/);
	});

	it('renders then decodes to every ZIP, figure and multi flag, keeping the leading zero', () => {
		const dec = decodeSafmr(JSON.parse(safmrText()));
		expect(dec.zips).toEqual(['01001', '30001', '30002']);
		expect(dec.rents).toEqual([
			[1000, 1100, 1300, 1700, 2000],
			[900, 950, 1200, 1500, 1500],
			[800, 800, 900, 1000, 1100]
		]);
		expect(dec.multi).toEqual(['30001']);
	});

	it('renders stable text with zero real-data hits and a trailing newline', () => {
		const text = safmrText();
		expect(text).toBe(renderSafmr(safmrGood()));
		expect(text.endsWith('}\n')).toBe(true);
		expect(findProblems(SAFMR_FILE_PATH, text)).toEqual([]);
		expect(text).not.toMatch(/\d{10,}/);
		expect(JSON.parse(text)).toEqual(safmrGood());
	});

	it('refuses a ZIP whose rows disagree', () => {
		expect(() =>
			buildSafmrObject([sr('30001', 'M1'), sr('30001', 'N1', [1, 2, 3, 4, 5])], SAF_META)
		).toThrow(/ZIP 30001 has rows with different figures/);
	});

	it('refuses a bedroom below the one before it', () => {
		expect(() =>
			buildSafmrObject([sr('30001', 'M1', [1000, 900, 1300, 1700, 2000])], SAF_META)
		).toThrow(/ZIP 30001: 1BR is below 0BR/);
	});

	it('leaves sample-prefix ZIPs out', () => {
		expect(decodeSafmr(safmrGood()).zips).not.toContain('74201');
	});

	it('lists the area codes that have Small Area rows', () => {
		expect([...safmrAreaCodes(SAF_ROWS)].sort()).toEqual(['M1', 'M2', 'N1']);
	});
});

describe('checkSafmrFile', () => {
	const run = (text: string, now = NOW) => checkSafmrFile(text, now);
	type SDoc = {
		schema?: unknown;
		version?: unknown;
		fiscalYear?: number;
		notice?: unknown;
		zips: number[];
		rents: number[];
		multi: number[];
		source: Record<string, unknown>;
	};
	const smutate = (fn: (o: SDoc) => void) => {
		const o = JSON.parse(safmrText());
		fn(o);
		return JSON.stringify(o, null, 2) + '\n';
	};

	it('accepts a freshly built file', () => {
		expect(run(safmrText())).toEqual({ problems: [], warning: null, fiscalYear: 2027 });
	});

	it.each<[string, (o: SDoc) => void, RegExp]>([
		['a wrong schema name', (o) => (o.schema = 'tran-hud-fmr'), /schema is not "tran-hud-safmr"/],
		['a wrong version', (o) => (o.version = 2), /version is not 1/],
		['a missing notice', (o) => delete o.notice, /notice is missing/],
		['a non-ascending zips delta', (o) => (o.zips[1] = 0), /zips is not strictly ascending/],
		['a negative bedroom difference', (o) => (o.rents[7] = -1), /rents entry 7 .* is out of range/],
		['a zero 0BR figure', (o) => (o.rents[5] = 0), /rents entry 5 .* is out of range/],
		['a rents list one short', (o) => o.rents.pop(), /5 numbers per ZIP/],
		['a multi position past the last ZIP', (o) => (o.multi = [3]), /multi entry 0 is out of range/],
		['a descending multi list', (o) => (o.multi = [2, 0]), /multi is not strictly ascending/],
		[
			'a sample-prefix ZIP',
			(o) => (o.zips = [1001, 73200, 1000]),
			/zips holds sample-prefix ZIP 74201/
		],
		['a workbook FY that disagrees', (o) => (o.source.workbook = 'FY26_safmrs.xlsx'), /FY2026 but/]
	])('reports exactly one problem for %s', (_name, fn, re) => {
		expect(run(safmrText()).problems).toEqual([]);
		const { problems } = run(smutate(fn));
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(re);
	});

	it('reports a planted 10-digit run and invalid JSON', () => {
		const text = safmrText().replace('"notice": "', `"notice": "${j('1000', '000000')} `);
		expect(run(text).problems).toEqual(['file holds a run of 10 or more digits (fips?)']);
		expect(run('{ nope').problems).toEqual(['file is not valid JSON']);
	});

	it('follows the staleness rule', () => {
		expect(run(safmrText(), at(2027, 11, 30)).problems).toEqual([expect.stringMatching(/stale/)]);
		expect(run(safmrText(), at(2027, 11, 29)).warning).toMatch(/refresh before 2027-11-30/);
	});
});

// A prior-year entry in the shape parsePriorYearWorkbook returns.
const pe = (code: string, name: string, fips: string, bump = 0) => ({
	code,
	name,
	rent: [1, 2, 3, 4, 5].map((n) => 100 * n + bump),
	fips
});
// 10-digit strings are built from parts so no digit run sits in this source.
const FA = j('13', '002', '99999');
const FB = j('13', '001', '99999');
const CURRENT_FIPS = fipsByCode(HUD_ROWS);
const fullYear = (bump: number) => [
	pe('A-AREA', 'Area A-AREA', FA, bump),
	pe('B-AREA', 'Area B-AREA', FB, bump)
];
const tupleOf = (o: { years: number[]; rents: number[] }, area: number, year: number) =>
	o.rents.slice((area * o.years.length + o.years.indexOf(year)) * 5).slice(0, 5);
const GAPS = [0, 0, 0, 0, 0];

describe('fipsByCode', () => {
	it('lists the sorted unique county or town fips of each area', () => {
		expect(CURRENT_FIPS.get('A-AREA')).toEqual([FA]);
		expect(CURRENT_FIPS.get('C-UNUSED')).toEqual([j('13', '003', '99999')]);
	});
});

describe('buildHistory (D-11, D-12, D-13, D-23)', () => {
	it('holds each past year and the new year, area-major, with the new year equal to fmr.json', () => {
		const { object, gapCounts } = buildHistory(
			good(),
			[
				{ fy: 2026, entries: fullYear(10) },
				{ fy: 2025, entries: fullYear(20) }
			],
			2027,
			CURRENT_FIPS
		);
		expect(object.years).toEqual([2025, 2026, 2027]);
		expect(object.codes).toEqual(['A-AREA', 'B-AREA']);
		expect(tupleOf(object, 0, 2025)).toEqual([120, 220, 320, 420, 520]);
		expect(tupleOf(object, 1, 2026)).toEqual([110, 210, 310, 410, 510]);
		expect(tupleOf(object, 1, 2027)).toEqual([100, 200, 300, 400, 500]);
		expect(gapCounts).toEqual({
			2025: { codeNameGap: 0, drawnGap: 0 },
			2026: { codeNameGap: 0, drawnGap: 0 }
		});
	});

	it('makes a gap when the area name differs, never a neighbour figure (D-12)', () => {
		const entries = [pe('A-AREA', 'Renamed area', FA, 10), pe('B-AREA', 'Area B-AREA', FB, 10)];
		const { object, gapCounts } = buildHistory(good(), [{ fy: 2026, entries }], 2027, CURRENT_FIPS);
		expect(tupleOf(object, 0, 2026)).toEqual(GAPS);
		expect(tupleOf(object, 1, 2026)).toEqual([110, 210, 310, 410, 510]);
		expect(gapCounts[2026]).toEqual({ codeNameGap: 1, drawnGap: 0 });
	});

	it('makes a gap when the code is missing that year (D-12)', () => {
		const { object, gapCounts } = buildHistory(
			good(),
			[{ fy: 2026, entries: [pe('B-AREA', 'Area B-AREA', FB, 10)] }],
			2027,
			CURRENT_FIPS
		);
		expect(tupleOf(object, 0, 2026)).toEqual(GAPS);
		expect(gapCounts[2026].codeNameGap).toBe(1);
	});

	it('makes a gap when code and name match but the county or town set differs (D-23)', () => {
		const entries = [
			pe('A-AREA', 'Area A-AREA', FA, 10),
			pe('A-AREA', 'Area A-AREA', j('13', '777', '99999'), 10),
			pe('B-AREA', 'Area B-AREA', FB, 10)
		];
		const { object, gapCounts } = buildHistory(good(), [{ fy: 2026, entries }], 2027, CURRENT_FIPS);
		expect(tupleOf(object, 0, 2026)).toEqual(GAPS);
		expect(tupleOf(object, 1, 2026)).toEqual([110, 210, 310, 410, 510]);
		expect(gapCounts[2026]).toEqual({ codeNameGap: 0, drawnGap: 1 });
	});

	it('makes a gap when one year lists one area twice with different figures', () => {
		const entries = [pe('A-AREA', 'Area A-AREA', FA, 10), pe('A-AREA', 'Area A-AREA', FA, 11)];
		const { object } = buildHistory(good(), [{ fy: 2026, entries }], 2027, CURRENT_FIPS);
		expect(tupleOf(object, 0, 2026)).toEqual(GAPS);
	});

	it('leaves an unreadable year out of `years` when the caller drops it (D-13)', () => {
		const bad = [
			['hud_area_code', 'hud_area_name', 'fips', 'fmr_0', 'fmr_1', 'fmr_2', 'fmr_4'],
			[]
		];
		expect(() => parsePriorYearWorkbook(bad, 2024)).toThrow('FY2024: missing column fmr_3');
		const { object } = buildHistory(
			good(),
			[
				{ fy: 2026, entries: fullYear(10) },
				{ fy: 2023, entries: fullYear(30) }
			],
			2027,
			CURRENT_FIPS
		);
		expect(object.years).toEqual([2023, 2026, 2027]);
	});

	it('refuses a year that is not earlier, a repeated year, or more than five years', () => {
		const y = (fy: number) => ({ fy, entries: fullYear(0) });
		expect(() => buildHistory(good(), [y(2027)], 2027, CURRENT_FIPS)).toThrow(/earlier/);
		expect(() => buildHistory(good(), [y(2026), y(2026)], 2027, CURRENT_FIPS)).toThrow(/distinct/);
		expect(() =>
			buildHistory(good(), [y(2022), y(2023), y(2024), y(2025), y(2026)], 2027, CURRENT_FIPS)
		).toThrow(/at most 5/);
	});
});

describe('rollHistory (D-05, D-23)', () => {
	const fipsOld = CURRENT_FIPS;
	const oldFmr = () => good({ fiscalYear: 2026, workbookName: 'FY26_FMRs.xlsx' });
	const oldHistory = () =>
		buildHistory(
			oldFmr(),
			[22, 23, 24, 25].map((n) => ({ fy: 2000 + n, entries: fullYear(n) })),
			2026,
			fipsOld
		).object;
	const newFmr = (over: Record<string, unknown> = {}) =>
		good({ hudRows: HUD_ROWS.map((r) => ({ ...r, rent: r.rent.map((n) => n + 7) })), ...over });

	it('appends the new year and drops the oldest at five years', () => {
		const before = oldHistory();
		expect(before.years).toEqual([2022, 2023, 2024, 2025, 2026]);
		const rolled = rollHistory({ oldFmr: oldFmr(), oldHistory: before, newFmr: newFmr() });
		expect(rolled.years).toEqual([2023, 2024, 2025, 2026, 2027]);
		expect(rolled.fiscalYear).toBe(2027);
		expect(tupleOf(rolled, 0, 2023)).toEqual(tupleOf(before, 0, 2023));
		expect(tupleOf(rolled, 1, 2026)).toEqual(tupleOf(before, 1, 2026));
		expect(tupleOf(rolled, 0, 2027)).toEqual([107, 207, 307, 407, 507]);
		expect(rolled.rents).toHaveLength(2 * 5 * 5);
	});

	it('keeps all years while under five, and carries gaps unchanged', () => {
		const first = buildHistory(
			oldFmr(),
			[{ fy: 2025, entries: [fullYear(1)[1]] }],
			2026,
			fipsOld
		).object;
		const rolled = rollHistory({ oldFmr: oldFmr(), oldHistory: first, newFmr: newFmr() });
		expect(rolled.years).toEqual([2025, 2026, 2027]);
		expect(tupleOf(rolled, 0, 2025)).toEqual(GAPS);
		expect(tupleOf(rolled, 1, 2025)).toEqual([101, 201, 301, 401, 501]);
	});

	it('turns every prior year into a gap for an area whose name changed', () => {
		const renamed = HUD_ROWS.map((r) =>
			r.areaCode === 'B-AREA' ? { ...r, areaName: 'Another name' } : r
		);
		const rolled = rollHistory({
			oldFmr: oldFmr(),
			oldHistory: oldHistory(),
			newFmr: good({ hudRows: renamed })
		});
		for (const y of [2023, 2024, 2025, 2026]) expect(tupleOf(rolled, 1, y)).toEqual(GAPS);
		expect(tupleOf(rolled, 1, 2027)).toEqual([100, 200, 300, 400, 500]);
		expect(tupleOf(rolled, 0, 2026)).not.toEqual(GAPS);
	});

	it('turns prior years into gaps for an area whose matched ZIP set changed, and for a new area', () => {
		const moved = new Map(MATCHED).set('30003', 'B-AREA');
		const rolled = rollHistory({
			oldFmr: oldFmr(),
			oldHistory: oldHistory(),
			newFmr: good({ matched: moved })
		});
		expect(tupleOf(rolled, 0, 2026)).toEqual(GAPS);
		expect(tupleOf(rolled, 1, 2026)).toEqual(GAPS);
		const withNew = new Map(MATCHED).set('30004', 'C-UNUSED');
		const grown = rollHistory({
			oldFmr: oldFmr(),
			oldHistory: oldHistory(),
			newFmr: good({ matched: withNew, smallCodes: new Set(['A-AREA']) })
		});
		expect(grown.codes).toEqual(['A-AREA', 'B-AREA', 'C-UNUSED']);
		expect(tupleOf(grown, 2, 2026)).toEqual(GAPS);
		expect(tupleOf(grown, 2, 2027)).toEqual([100, 200, 300, 400, 500]);
	});

	it('refuses when the old files disagree or the year does not advance', () => {
		const old = oldHistory();
		expect(() =>
			rollHistory({ oldFmr: oldFmr(), oldHistory: { ...old, fiscalYear: 2025 }, newFmr: newFmr() })
		).toThrow(/different fiscal years/);
		expect(() =>
			rollHistory({
				oldFmr: oldFmr(),
				oldHistory: { ...old, codes: ['B-AREA', 'A-AREA'] },
				newFmr: newFmr()
			})
		).toThrow(/different area codes/);
		expect(() => rollHistory({ oldFmr: oldFmr(), oldHistory: old, newFmr: oldFmr() })).toThrow(
			/later/
		);
	});
});

describe('renderHistory and checkHistoryFile', () => {
	const hist = () =>
		buildHistory(
			good(),
			[
				{ fy: 2025, entries: [pe('A-AREA', 'Area A-AREA', FA, 20)] },
				{ fy: 2026, entries: fullYear(10) }
			],
			2027,
			CURRENT_FIPS
		).object;
	const histText = () => renderHistory(hist());
	const run = (text: string, now = NOW) => checkHistoryFile(text, now);
	type HDoc = {
		schema?: unknown;
		version?: unknown;
		fiscalYear?: number;
		notice?: unknown;
		years: number[];
		codes: string[];
		rents: number[];
	};
	const hmutate = (fn: (o: HDoc) => void) => {
		const o = JSON.parse(histText());
		fn(o);
		return JSON.stringify(o, null, 2) + '\n';
	};

	it('renders stable text that parses back to the source object, with no real-data hits', () => {
		const text = histText();
		expect(text).toBe(renderHistory(hist()));
		expect(text.endsWith('}\n')).toBe(true);
		expect(JSON.parse(text)).toEqual(hist());
		expect(text).toContain('\n  "years": [2025,2026,2027],\n');
		expect(findProblems(HISTORY_FILE_PATH, text)).toEqual([]);
		expect(text).not.toMatch(/\d{10,}/);
	});

	it('accepts a freshly built file', () => {
		expect(run(histText())).toEqual({ problems: [], warning: null, fiscalYear: 2027 });
	});

	it.each<[string, (o: HDoc) => void, RegExp]>([
		['a wrong schema name', (o) => (o.schema = 'x'), /schema is not "tran-hud-history"/],
		['a wrong version', (o) => (o.version = 2), /version is not 1/],
		['a missing notice', (o) => delete o.notice, /notice is missing/],
		['descending years', (o) => (o.years = [2026, 2025, 2027]), /years is not ascending/],
		[
			'years not ending at fiscalYear',
			(o) => (o.years = [2024, 2025, 2026]),
			/does not end at fiscalYear/
		],
		[
			'six years',
			(o) => {
				o.years = [2022, 2023, 2024, 2025, 2026, 2027];
				o.rents = Array(60).fill(1);
			},
			/years holds 1 to 5/
		],
		['a duplicate code', (o) => (o.codes = ['A-AREA', 'A-AREA']), /codes holds a duplicate/],
		['a rents list one short', (o) => o.rents.pop(), /5 numbers per area and year/],
		['a partly zero tuple', (o) => (o.rents[2] = 0), /rents tuple 0 is neither a gap/],
		['a negative figure', (o) => (o.rents[7] = -1), /rents tuple 1 is neither a gap/],
		['a fractional figure', (o) => (o.rents[7] = 1.5), /not a list of whole numbers/]
	])('reports exactly one problem for %s', (_name, fn, re) => {
		expect(run(histText()).problems).toEqual([]);
		const { problems } = run(hmutate(fn));
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(re);
	});

	it('reports a planted 10-digit run, invalid JSON and a stale file', () => {
		const text = histText().replace('"notice": "', `"notice": "${j('1000', '000000')} `);
		expect(run(text).problems).toEqual(['file holds a run of 10 or more digits (fips?)']);
		expect(run('{ nope').problems).toEqual(['file is not valid JSON']);
		expect(run(histText(), at(2027, 11, 30)).problems).toEqual([expect.stringMatching(/stale/)]);
		expect(run(histText(), at(2027, 11, 29)).warning).toMatch(/refresh before 2027-11-30/);
	});
});

describe('limits and checkDataDir (D-06, D-08, D-09, D-26)', () => {
	const history = (fmr = good()) => buildHistory(fmr, [], fmr.fiscalYear, CURRENT_FIPS).object;
	// ZIP 30002 sits in B-AREA, which good() flags noSmall, so the clean set has no Small Area row for it.
	const SAF_CLEAN = SAF_ROWS.filter((r) => r.zip !== '30002');
	const files = (over: Record<string, string> = {}) => ({
		'hud-fmr/fmr.json': goodText(),
		'hud-fmr/safmr.json': renderSafmr(buildSafmrObject(SAF_CLEAN, SAF_META)),
		'hud-fmr/history.json': renderHistory(history()),
		...over
	});
	const entriesOf = (f: Record<string, string>) =>
		Object.entries(f).map(([path, text]) => ({ path, buf: Buffer.from(text) }));
	const check = (f: Record<string, string>, now = NOW) => checkDataDir(entriesOf(f), now);
	// Valid JSON that does not compress: n random bytes as hex, in 64-character strings (one long
	// alphanumeric run would make the real-data guard's email pattern quadratic).
	const bulky = (n: number) =>
		JSON.stringify({
			filler: randomBytes(n)
				.toString('hex')
				.match(/.{1,64}/g)
		});

	it('pins the limits and the gzip measure', () => {
		expect(DATA_LIMITS).toEqual({
			'hud-fmr/fmr.json': 100_000,
			'hud-fmr/safmr.json': 400_000,
			'hud-fmr/history.json': 120_000
		});
		expect(TOTAL_LIMIT).toBe(450_000);
		expect(gzLen(Buffer.alloc(10_000))).toBeLessThan(100);
	});

	it('passes the clean set and reports the sizes', () => {
		const r = check(files());
		expect(r.problems).toEqual([]);
		expect(r.warnings).toEqual([]);
		expect(Object.keys(r.sizes).sort()).toEqual(Object.keys(DATA_LIMITS).sort());
	});

	it('fails an unlisted file, then passes without it', () => {
		const r = check(files({ 'hud-fmr/extra.json': '{}' }));
		expect(r.problems).toEqual([expect.stringMatching(/hud-fmr\/extra\.json: unlisted data file/)]);
		expect(check(files()).problems).toEqual([]);
	});

	it('fails an oversize file naming the file and both sizes, then passes without it', () => {
		const r = check(files({ 'hud-fmr/safmr.json': bulky(450_000) }));
		const over = r.problems.find((p) =>
			/^hud-fmr\/safmr\.json: gzip size \d+ bytes is over the limit 400000 bytes$/.test(p)
		);
		expect(over).toBeDefined();
		expect(check(files()).problems).toEqual([]);
	});

	it('fails when the total is over the limit even though no listed file is', () => {
		const r = check(files({ 'hud-fmr/extra.json': bulky(460_000) }));
		expect(
			r.problems.some((p) => /gzip total \d+ bytes is over the limit 450000 bytes/.test(p))
		).toBe(true);
		expect(check(files()).problems).toEqual([]);
	});

	it('fails a missing file without hiding problems in the others', () => {
		const f = files();
		delete (f as Partial<typeof f>)['hud-fmr/history.json'];
		const r = check({ ...f, 'hud-fmr/safmr.json': '{ nope' });
		expect(r.problems).toContain('hud-fmr/history.json: file is missing');
		expect(r.problems).toContain('hud-fmr/safmr.json: file is not valid JSON');
	});

	it('fails files of different fiscal years, then passes with one year', () => {
		const old = buildSafmrObject(SAF_CLEAN, {
			...SAF_META,
			fiscalYear: 2026,
			workbookName: 'FY26_safmrs.xlsx'
		});
		// 2026-10-15: the FY2026 file is one year behind, inside the grace period, so only the mismatch fails.
		const r = check(files({ 'hud-fmr/safmr.json': renderSafmr(old) }), at(2026, 10, 15));
		expect(r.problems).toEqual([expect.stringMatching(/different fiscal years/)]);
		expect(check(files()).problems).toEqual([]);
	});

	it('fails a stale file two years behind, then passes with the current year', () => {
		const f2025 = good({ fiscalYear: 2025, workbookName: 'FY25_FMRs.xlsx' });
		const r = check(files({ 'hud-fmr/history.json': renderHistory(history(f2025)) }));
		expect(r.problems.some((p) => /^hud-fmr\/history\.json: FY2025 data is stale/.test(p))).toBe(
			true
		);
		expect(check(files()).problems).toEqual([]);
	});

	it('warns for a file one year behind inside the grace period', () => {
		const r = check(files(), at(2027, 11, 1));
		expect(r.problems).toEqual([]);
		expect(r.warnings).toHaveLength(3);
		expect(r.warnings[0]).toMatch(/^hud-fmr\/fmr\.json: FY2028 is in effect/);
	});

	it('fails history codes that are not the fmr area codes in order, then passes aligned', () => {
		const h = history();
		const swapped = renderHistory({ ...h, codes: [...h.codes].reverse() });
		const r = check(files({ 'hud-fmr/history.json': swapped }));
		expect(r.problems).toEqual([
			'history.json codes are not the fmr.json area codes in the same order'
		]);
		expect(check(files()).problems).toEqual([]);
	});

	it('fails a history last year that differs from fmr.json, but allows a gap', () => {
		const h = history();
		const rents = [...h.rents];
		rents[0] = 1;
		const r = check(files({ 'hud-fmr/history.json': renderHistory({ ...h, rents }) }));
		expect(r.problems).toEqual(['history.json last year differs from fmr.json for area A-AREA']);
		const gap = [...h.rents];
		gap.splice(0, 5, 0, 0, 0, 0, 0);
		expect(
			check(files({ 'hud-fmr/history.json': renderHistory({ ...h, rents: gap }) })).problems
		).toEqual([]);
	});

	it('fails a ZIP in a noSmall area that has a Small Area row, then passes without it (WR-07)', () => {
		const r = check(files({ 'hud-fmr/safmr.json': safmrText() }));
		expect(r.problems).toEqual(['ZIP 30002 is in a noSmall area but has a Small Area row']);
		expect(check(files()).problems).toEqual([]);
	});

	it('keeps the rules module pure: no file system and no clock', () => {
		const src = readFileSync(new URL('./hud-fmr-rules.mjs', import.meta.url), 'utf8');
		expect(src).not.toMatch(/node:fs|new Date\(\)|Date\.now/);
	});
});
