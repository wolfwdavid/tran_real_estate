// Tests for the pure HUD FMR generator rules. Synthetic tables only: the real workbook is never
// read, and `now` is always injected (no test reads the clock).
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
	parseWorkbook,
	renderFmr,
	staleness,
	SAFMR_HEADER,
	parsePriorYearWorkbook,
	parseSafmrWorkbook
} from './hud-fmr-rules.mjs';
import { SAMPLE_ZIP3 } from './real-data-rules.mjs';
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

	it.each([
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

// A small good file built the way the CLI builds it.
const CENSUS = {
	zctaCounty:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt',
	zctaCousub:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt'
};
const NOW = at(2026, 12, 17);

function good(over: Record<string, unknown> = {}) {
	const hudRows = [
		hr('13', '001', '99999', 'B-AREA'),
		hr('13', '002', '99999', 'A-AREA'),
		hr('13', '003', '99999', 'C-UNUSED')
	];
	const matched = new Map([
		['30002', 'B-AREA'],
		['30001', 'A-AREA'],
		['30003', 'A-AREA']
	]);
	return buildFmrObject({
		fiscalYear: 2027,
		effective: '2026-10-01',
		workbookName: 'FY27_FMRs.xlsx',
		censusUrls: CENSUS,
		notice: 'Rents are HUD figures, unchanged. The ZIP join is this site own work.',
		hudRows,
		matched,
		spanning: new Set(['30050', '30040']),
		...over
	});
}
type Doc = {
	schema?: unknown;
	version?: unknown;
	effective?: unknown;
	notice?: unknown;
	fiscalYear?: number;
	areas: { code: string; name: string; rent: unknown[] }[];
	zips: Record<string, number>;
	spanZips: string[];
	source: Record<string, unknown>;
};
const goodText = () => renderFmr(good());
const mutate = (fn: (o: Doc) => void) => {
	const o = JSON.parse(goodText());
	fn(o);
	return JSON.stringify(o, null, 2) + '\n';
};

describe('buildFmrObject and renderFmr', () => {
	it('keeps only referenced areas and indexes them in code order', () => {
		const o = good();
		expect(o.areas.map((a: { code: string }) => a.code)).toEqual(['A-AREA', 'B-AREA']);
		expect(o.zips).toEqual({ '30001': 0, '30002': 1, '30003': 0 });
		expect(Object.keys(o.zips)).toEqual(['30001', '30002', '30003']);
		expect(o.spanZips).toEqual(['30040', '30050']);
		expect(o.source).toEqual({ workbook: 'FY27_FMRs.xlsx', ...CENSUS });
		expect(o.areas[0]).toEqual({
			code: 'A-AREA',
			name: 'Area A-AREA',
			rent: [100, 200, 300, 400, 500]
		});
	});

	it('throws when HUD rows disagree about one area', () => {
		expect(() =>
			good({
				hudRows: [hr('13', '001', '99999', 'A-AREA'), hr('13', '002', '99999', 'A-AREA', 1)],
				matched: new Map([['30001', 'A-AREA']])
			})
		).toThrow(/conflicting/);
	});

	it('renders stable text, one entry per line, ending with a newline', () => {
		const text = goodText();
		expect(text).toBe(renderFmr(good()));
		expect(text.endsWith('}\n')).toBe(true);
		expect(text).toContain('\n    "30001": 0,\n');
		expect(text.split('\n').filter((l) => l.includes('"code"'))).toHaveLength(2);
		expect(JSON.parse(text)).toEqual(good());
		expect(text).not.toMatch(/\d{10,}/);
	});

	it('renders empty lists as []', () => {
		const text = renderFmr(good({ spanning: new Set() }));
		expect(text).toContain('"spanZips": []');
		expect(JSON.parse(text).spanZips).toEqual([]);
	});
});

describe('checkFmrFile', () => {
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
				spanning: joined.spanning
			})
		);
		expect(run(text).problems).toEqual([]);
		// Order is checked on the text: a parsed object puts "30001" before "02001".
		expect([...text.matchAll(/^ {4}"(\d{5})": \d+,?$/gm)].map((m) => m[1])).toEqual([
			'02001',
			'30001'
		]);
	});

	// M25: one planted defect, one reported problem.
	it.each<[string, (o: Doc) => void, RegExp]>([
		['a missing fiscalYear', (o) => delete o.fiscalYear, /fiscalYear is missing/],
		['a fractional fiscalYear', (o) => (o.fiscalYear = 2027.5), /fiscalYear is missing/],
		['a wrong schema name', (o) => (o.schema = 'x'), /schema is not/],
		['a wrong version', (o) => (o.version = 9), /version is not 1/],
		['a missing effective date', (o) => delete o.effective, /effective is missing/],
		['a non-string effective date', (o) => (o.effective = 20261001), /effective is missing/],
		['a missing notice', (o) => delete o.notice, /notice is missing/],
		['an empty notice', (o) => (o.notice = ''), /notice is missing/],
		['a zero rent', (o) => (o.areas[0].rent[2] = 0), /area 0 rent/],
		['a negative rent', (o) => (o.areas[0].rent[0] = -3), /area 0 rent/],
		['a fractional rent', (o) => (o.areas[1].rent[4] = 1500.5), /area 1 rent/],
		['a rent array of length 4', (o) => o.areas[0].rent.pop(), /area 0 rent/],
		['a rent array of length 6', (o) => o.areas[0].rent.push(1), /area 0 rent/],
		['a string rent', (o) => (o.areas[0].rent[1] = '900'), /area 0 rent/],
		['a zips index past the end', (o) => (o.zips['40004'] = 9), /out of range/],
		['a negative zips index', (o) => (o.zips['40004'] = -1), /out of range/],
		['a fractional zips index', (o) => (o.zips['40004'] = 0.5), /out of range/],
		[
			'an area no ZIP references',
			(o) => o.areas.push({ code: 'Z', name: 'Z', rent: [1, 2, 3, 4, 5] }),
			/referenced by no ZIP/
		],
		['a non-5-digit zips key', (o) => (o.zips['4004'] = 0), /not a 5-digit ZIP/],
		['a non-5-digit spanZips entry', (o) => o.spanZips.push('abc'), /spanZips entry abc/],
		['a ZIP in both lists', (o) => o.spanZips.push('30001'), /both zips and spanZips/],
		['a duplicate in spanZips', (o) => o.spanZips.push('30040'), /lists 30040 twice/],
		['a sample-prefix ZIP in zips', (o) => (o.zips['74201'] = 0), /sample-prefix ZIP 74201/],
		['a sample-prefix ZIP in spanZips', (o) => o.spanZips.push('70211'), /sample-prefix ZIP 70211/],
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
		const { problems } = run(mutate(fn));
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(re);
	});

	it('reports an empty areas list and an empty zips map', () => {
		const { problems } = run(
			mutate((o) => {
				o.areas = [];
				o.zips = {};
			})
		);
		expect(problems).toContain('areas is empty');
		expect(problems).toContain('zips is empty');
	});

	it('detects a ZIP twice in zips on the raw text', () => {
		const text = goodText().replace('    "30001": 0,\n', '    "30001": 0,\n    "30001": 0,\n');
		const { problems } = run(text);
		expect(problems).toEqual(['ZIP 30001 appears twice in zips']);
	});

	it('reports a planted 10-digit string (M22)', () => {
		const text = goodText().replace('"notice": "', `"notice": "${j('4014', '399999')} `);
		const { problems } = run(text);
		expect(problems.some((p) => /run of 10 or more digits/.test(p))).toBe(true);
		expect(problems.some((p) => /real-looking US phone/.test(p))).toBe(true);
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
