// Spawned-CLI tests for scripts/gen-hud-fmr.mjs (DATA-08, DATA-09, DATA-14) over invented
// workbooks built in temp directories with makeXlsx. The real workbooks and the real committed
// data directory are never touched, and the staleness rule only ever sees an injected --now, never
// the clock. The round trip over the real files lives in plan 04's tests, not here.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { writeSet } from './gen-hud-fmr.mjs';
import { makeXlsx } from './lib/make-xlsx.mjs';
import {
	NEW_ENGLAND,
	SAFMR_HEADER,
	WORKBOOK_HEADER,
	decodeFmr,
	decodeSafmr
} from './lib/hud-fmr-rules.mjs';
import { findProblems } from './lib/real-data-rules.mjs';

// In-process only (the spawned CLI is untouched): lets one test make a chosen rename fail.
const fsHook = vi.hoisted(() => ({ rename: null as ((from: string, to: string) => void) | null }));
vi.mock('node:fs', async (importOriginal) => {
	const real = await importOriginal<typeof import('node:fs')>();
	return {
		...real,
		renameSync: (from: string, to: string) => {
			fsHook.rename?.(from, to);
			real.renameSync(from, to);
		}
	};
});

const repoRoot = join(import.meta.dirname, '..');
const j = (...p: string[]) => p.join('');
const root = mkdtempSync(join(tmpdir(), 'gen-hud-fmr-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const cli = (args: string[]) => {
	const r = spawnSync(process.execPath, ['scripts/gen-hud-fmr.mjs', ...args], {
		cwd: repoRoot,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr };
};

// --- invented inputs ---------------------------------------------------------------------------
const wrow = (
	st: string,
	state2: string,
	county3: string,
	sub5: string,
	code: string,
	name: string
) => [
	st,
	state2,
	code,
	'County',
	sub5 === '99999' ? '' : 'Town',
	'1',
	name,
	state2 + county3 + sub5,
	'1000',
	'900',
	'1000',
	'1200',
	'1500',
	'1800'
];

type Opts = {
	unresolvedExtra?: number;
	skipState?: string;
	areaNameSuffix?: string;
	header?: string[];
	safmrDisagree?: boolean;
	safmrBadPct?: boolean;
};

/** County workbook rows, county file text and cousub file text for a small, healthy dataset. */
function inputs(opts: Opts = {}) {
	const rows = [
		opts.header ?? [...WORKBOOK_HEADER],
		wrow('GA', '13', '001', '99999', 'G1', `Area one${opts.areaNameSuffix ?? ''}`),
		wrow('GA', '13', '002', '99999', 'G1', `Area one${opts.areaNameSuffix ?? ''}`),
		wrow('GA', '13', '003', '99999', 'G2', 'Area two')
	];
	const county = ['OID|GEOID_ZCTA5_20|GEOID_COUNTY_20|AREALAND_PART'];
	const cousub = ['OID|GEOID_ZCTA5_20|GEOID_COUSUB_20|AREALAND_PART'];
	const c = (zip: string, geoid: string) => county.push(`1|${zip}|${geoid}|1`);
	county.push('2||13001|1'); // a county with no ZCTA
	c('30001', '13001');
	c('30001', '13002'); // two counties, one area: matched
	c('30002', '13003'); // matched
	c('30003', '13001');
	c('30003', '13003'); // two areas: spanning
	c('30004', '13555'); // county HUD does not list: unresolved
	c('74201', '13001'); // sample prefix: must never appear
	c('70211', '13003');
	for (let i = 0; i < (opts.unresolvedExtra ?? 0); i++) c(`3100${i}`, '13555');
	for (const s of NEW_ENGLAND) {
		if (s === opts.skipState) continue;
		rows.push(wrow('NE', s, '001', '11111', `NE-${s}`, `Town area ${s}`));
		c(`${s}001`, `${s}001`);
		cousub.push(`1|${s}001|${s}00111111|1`);
	}
	if (opts.skipState) {
		c(`${opts.skipState}001`, `${opts.skipState}001`);
		cousub.push(`1|${opts.skipState}001|${opts.skipState}00122222|1`);
	}
	return { rows, county: county.join('\n') + '\n', cousub: cousub.join('\n') + '\n' };
}

/** Small Area workbook rows: cells of the header hold line breaks, as HUD's do. */
function safmrRows(opts: Opts = {}) {
	const sa = (zip: string, code: string, name: string, rent: number[]) => [
		zip,
		code,
		name,
		...rent.flatMap((x) => [x, Math.round(0.9 * x), Math.round(1.1 * x)]).map(String)
	];
	const r1 = [800, 900, 1100, 1400, 1700];
	const r2 = [850, 950, 1150, 1450, 1750];
	const r3 = [700, 700, 900, 1200, 1500];
	const rows = [
		SAFMR_HEADER.map((h) => h.replace(/ /g, '\n')),
		sa('30001', 'G1', 'Area one', r1), // one area only
		sa('30003', 'G1', 'Area one', r2), // under two areas with identical figures
		sa('30003', 'NE-09', 'Town area 09', r2),
		sa('30009', 'G1', 'Area one', r3), // no county-table match
		sa('74201', 'G1', 'Area one', r1) // sample prefix: must never appear
	];
	// G2 has no Small Area rows, so it is the one `noSmall` entry.
	if (opts.safmrDisagree) rows[3] = sa('30003', 'NE-09', 'Town area 09', r1);
	if (opts.safmrBadPct) rows[1][4] = String(Number(rows[1][4]) + 1);
	return rows;
}

type Variant = 'same' | 'reordered' | 'renamed' | 'missing' | 'drawn' | 'nofmr3';
/** A prior-year county workbook read by column name; variants break one thing each. */
function priorYearRows(fy: number, variant: Variant) {
	const rent = [1, 2, 3, 4, 5].map((i) => String(i * 100 + (fy % 100)));
	const entry = (code: string, name: string, fips: string) => ({
		hud_area_code: code,
		hud_area_name: name,
		fips,
		...Object.fromEntries(rent.map((r, i) => [`fmr_${i}`, r])),
		[`pop${fy}`]: '1000'
	});
	const list = [
		entry('G1', 'Area one', '1300199999'),
		...(variant === 'drawn' ? [] : [entry('G1', 'Area one', '1300299999')]),
		...(variant === 'missing'
			? []
			: [entry('G2', variant === 'renamed' ? 'Area two renamed' : 'Area two', '1300399999')]),
		...NEW_ENGLAND.map((s) => entry(`NE-${s}`, `Town area ${s}`, `${s}00111111`))
	];
	let cols = [
		'hud_area_code',
		'hud_area_name',
		'fips',
		'fmr_0',
		'fmr_1',
		'fmr_2',
		'fmr_3',
		'fmr_4',
		`pop${fy}`
	];
	if (variant === 'reordered') cols = [...cols].reverse();
	if (variant === 'nofmr3') cols = cols.filter((c) => c !== 'fmr_3');
	return [cols, ...list.map((e) => cols.map((c) => (e as Record<string, string>)[c]))];
}

let n = 0;
type Case = ReturnType<typeof setup>;
/**
 * Writes the inputs for fiscal year `fy` and returns CLI args. `history` lists one variant per
 * prior year (fy-4 .. fy-1); `null` gives the roll form with no --history-xlsx. `into` shares
 * another case's output directory.
 */
function setup(
	opts: Opts = {},
	fy = 2027,
	o: {
		into?: Case;
		history?: (Variant | null)[] | null;
		workbook?: string;
		safmrName?: string;
	} = {}
) {
	const dir = join(root, `case-${n++}`);
	mkdirSync(dir, { recursive: true });
	const yy = String(fy).slice(2);
	const workbook = o.workbook ?? `FY${yy}_FMRs.xlsx`;
	const safmrName = o.safmrName ?? `FY${yy}_safmrs.xlsx`;
	const i = inputs(opts);
	writeFileSync(join(dir, workbook), makeXlsx(i.rows));
	writeFileSync(join(dir, safmrName), makeXlsx(safmrRows(opts)));
	writeFileSync(join(dir, 'county.txt'), i.county);
	writeFileSync(join(dir, 'cousub.txt'), i.cousub);
	const variants =
		o.history === undefined ? ['reordered', 'renamed', 'drawn', 'missing'] : o.history;
	const history = (variants ?? []).flatMap((v, k) => {
		if (v === null) return [];
		const y = fy - 4 + k;
		const p = join(dir, `FY${String(y).slice(2)}_FMRs.xlsx`);
		writeFileSync(p, makeXlsx(priorYearRows(y, v)));
		return [p];
	});
	const outDir = o.into?.outDir ?? join(dir, 'data', 'hud-fmr');
	return {
		dir,
		outDir,
		dataDir: dirname(outDir),
		args: [
			'--xlsx',
			join(dir, workbook),
			'--safmr-xlsx',
			join(dir, safmrName),
			'--zcta-county',
			join(dir, 'county.txt'),
			'--zcta-cousub',
			join(dir, 'cousub.txt'),
			'--fy',
			String(fy),
			'--out-dir',
			outDir,
			...history.flatMap((p) => ['--history-xlsx', p])
		]
	};
}

/** The args without one flag and its value. */
const without = (args: string[], flag: string) => {
	const at = args.indexOf(flag);
	return [...args.slice(0, at), ...args.slice(at + 2)];
};
const withValue = (args: string[], flag: string, value: string) =>
	args.map((a, k) => (args[k - 1] === flag ? value : a));

/** Names and bytes of everything directly in a directory (a subdirectory shows as "<dir>"). */
function snapshot(dir: string) {
	return Object.fromEntries(
		readdirSync(dir)
			.sort()
			.map((f) => [
				f,
				statSync(join(dir, f)).isDirectory() ? '<dir>' : readFileSync(join(dir, f), 'utf8')
			])
	);
}
const read = (c: Case, name: string) => readFileSync(join(c.outDir, name), 'utf8');

let fy27: Case;
let genResult: ReturnType<typeof cli>;
let fmrText: string;
beforeAll(() => {
	fy27 = setup();
	genResult = cli(fy27.args);
	fmrText = existsSync(join(fy27.outDir, 'fmr.json')) ? read(fy27, 'fmr.json') : '';
});

/** Writes `text` to a file and runs the single-file --check on it. */
function checkText(text: string, now: string) {
	const file = join(root, `plant-${n++}.json`);
	writeFileSync(file, text);
	return cli(['--check', '--file', file, '--now', now]);
}
type Doc = { zips: number[]; zipArea: number[]; areas: (string | number)[][] };
const planted = (fn: (o: Doc) => void) => {
	const o = JSON.parse(fmrText);
	fn(o);
	return JSON.stringify(o, null, 2) + '\n';
};

// --- generate mode -----------------------------------------------------------------------------
describe('generate', () => {
	test('bootstrap writes three files, prints every digest and the per-year gap counts', () => {
		expect(genResult.code).toBe(0);
		expect(readdirSync(fy27.outDir).sort()).toEqual(['fmr.json', 'history.json', 'safmr.json']);
		expect(genResult.out).toMatch(/matched: 8; spanning: 1; unresolved: 1; match share: 80\.0%/);
		// county, Small Area, two Census files and four prior-year workbooks
		expect(genResult.out.match(/\b[0-9a-f]{64}\b/g)).toHaveLength(8);
		expect(genResult.out).toContain('state 09: matched 1');
		expect(genResult.out).toMatch(/FY2023: 0 areas are gaps for a different code or name, 0 for/);
		expect(genResult.out).toMatch(/FY2024: 1 areas are gaps for a different code or name, 0 for/);
		expect(genResult.out).toMatch(/FY2025: 0 areas are gaps for a different code or name, 1 for/);
		expect(genResult.out).toMatch(/FY2026: 1 areas are gaps for a different code or name, 0 for/);
	});

	test('the three files agree on the fiscal year and hold the expected content', () => {
		const fmr = JSON.parse(read(fy27, 'fmr.json'));
		const safmr = JSON.parse(read(fy27, 'safmr.json'));
		const hist = JSON.parse(read(fy27, 'history.json'));
		expect([fmr.fiscalYear, safmr.fiscalYear, hist.fiscalYear]).toEqual([2027, 2027, 2027]);
		expect(fmr.version).toBe(2);
		expect(fmr.effective).toBe('2026-10-01');
		expect(fmr.source.workbook).toBe('FY27_FMRs.xlsx');
		const d = decodeFmr(fmr);
		expect(d.areas.map((a: { code: string }) => a.code)).toEqual([
			'G1',
			'G2',
			...NEW_ENGLAND.map((s) => `NE-${s}`)
		]);
		expect(d.zips.sort()).toEqual(
			['09001', '23001', '25001', '30001', '30002', '33001', '44001', '50001'].sort()
		);
		expect(d.spanZips).toEqual(['30003']);
		expect(d.noSmall).toEqual([1, 3, 4, 5, 6, 7]); // only G1 and NE-09 have Small Area rows
		expect(d.areas[0].rent).toEqual([900, 1000, 1200, 1500, 1800]);

		const s = decodeSafmr(safmr);
		expect(s.zips).toEqual(['30001', '30003', '30009']); // 74201 left out
		expect(s.multi).toEqual(['30003']);
		expect(s.rents[0]).toEqual([800, 900, 1100, 1400, 1700]);

		expect(hist.years).toEqual([2023, 2024, 2025, 2026, 2027]);
		expect(hist.codes).toEqual(d.areas.map((a: { code: string }) => a.code));
		const tuple = (area: number, yearIx: number) =>
			hist.rents.slice((area * 5 + yearIx) * 5, (area * 5 + yearIx) * 5 + 5);
		expect(tuple(0, 0)).toEqual([123, 223, 323, 423, 523]); // G1 FY23 (reordered header, same data)
		expect(tuple(0, 2)).toEqual([0, 0, 0, 0, 0]); // G1 FY25 drawn differently: a gap
		expect(tuple(1, 1)).toEqual([0, 0, 0, 0, 0]); // G2 FY24 renamed: a gap
		expect(tuple(1, 3)).toEqual([0, 0, 0, 0, 0]); // G2 FY26 missing: a gap
		expect(tuple(1, 0)).toEqual([123, 223, 323, 423, 523]); // G2 FY23 kept
		expect(tuple(1, 4)).toEqual([900, 1000, 1200, 1500, 1800]); // G2 FY27 is the new year
	});

	test('no sample-prefix ZIP, no 10-digit run, guard clean, digests not written', () => {
		for (const name of ['fmr.json', 'safmr.json', 'history.json']) {
			const text = read(fy27, name);
			expect(text).not.toContain('74201');
			expect(text).not.toMatch(/\d{10,}/);
			expect(findProblems(`apps/web/static/data/hud-fmr/${name}`, text)).toEqual([]);
			for (const digest of genResult.out.match(/\b[0-9a-f]{64}\b/g) ?? []) {
				expect(text).not.toContain(digest);
			}
		}
	});

	test('generating twice from the same inputs is byte-identical', () => {
		const second = join(fy27.dir, 'second');
		expect(cli(withValue(fy27.args, '--out-dir', second)).code).toBe(0);
		for (const name of ['fmr.json', 'safmr.json', 'history.json']) {
			expect(readFileSync(join(second, name), 'utf8')).toBe(read(fy27, name));
		}
	});

	test('an unreadable prior year is left out for every area and the other years ship', () => {
		const s = setup({}, 2027, { history: ['same', 'same', 'nofmr3', 'same'] });
		const r = cli(s.args);
		expect(r.code).toBe(0);
		expect(r.out).toMatch(/history: FY2025 left out: FY2025: missing column fmr_3/);
		expect(JSON.parse(read(s, 'history.json')).years).toEqual([2023, 2024, 2026, 2027]);
	});

	test('a failing rule exits 1 and leaves the output directory byte-identical', () => {
		const before = snapshot(fy27.outDir);
		const header = WORKBOOK_HEADER.map((h) => (h === 'fmr_4' ? 'fmr_four' : h));
		const cases: [string, Opts, RegExp][] = [
			['65 percent floor', { unresolvedExtra: 6 }, /below the 65% floor/],
			['New England state', { skipState: '50' }, /no ZIP matched in New England state 50/],
			['county header', { header }, /header differs/],
			[
				'10-digit run',
				{ areaNameSuffix: ` ${j('4014', '399999')}` },
				/run of 10 or more digits|real-looking US phone/
			],
			[
				'rows of one ZIP disagree',
				{ safmrDisagree: true },
				/SAFMR ZIP 30003 has rows with different figures/
			],
			['90/110 off by one', { safmrBadPct: true }, /90% or 110% column is not the rounded/]
		];
		for (const [label, opts, re] of cases) {
			const r = cli(setup(opts, 2027, { into: fy27 }).args);
			expect(r.code, label).toBe(1);
			expect(r.all, label).toMatch(re);
			expect(snapshot(fy27.outDir), label).toEqual(before);
		}
	});

	test('refuses a name without the right fiscal year, a missing input or a bad geoid', () => {
		const before = snapshot(fy27.outDir);
		const into = fy27;
		const bad = [
			cli(withValue(setup({}, 2027, { into }).args, '--fy', '2028')),
			cli(setup({}, 2027, { into, workbook: 'counties.xlsx' }).args),
			cli(setup({}, 2027, { into, safmrName: 'safmrs.xlsx' }).args),
			cli(setup({}, 2027, { into, safmrName: 'FY26_safmrs.xlsx' }).args)
		];
		for (const r of bad) expect(r.code).toBe(1);
		expect(bad[0].all).toMatch(/does not match the fiscal year in the workbook name/);
		expect(bad[2].all).toMatch(/Small Area workbook name/);
		const s = setup({}, 2027, { into });
		expect(cli(s.args.map((a) => (a.endsWith('county.txt') ? a + '.missing' : a))).code).toBe(1);
		writeFileSync(join(s.dir, 'county.txt'), 'OID|GEOID_ZCTA5_20|GEOID_COUNTY_20\n1|30001|13\n');
		expect(cli(s.args).code).toBe(1);
		// a history workbook that is not older than --fy
		const s2 = setup({}, 2027, { into });
		const extra = join(s2.dir, 'FY27_hist.xlsx');
		writeFileSync(extra, makeXlsx(priorYearRows(2027, 'same')));
		expect(cli([...s2.args, '--history-xlsx', extra]).code).toBe(1);
		expect(snapshot(fy27.outDir)).toEqual(before);
	});

	test('a four-digit year in a workbook name is read as that year, never as FY20 (CR-01)', () => {
		const s = setup({}, 2027, { safmrName: 'fy2027_safmrs.xlsx', history: [] });
		const prior = join(s.dir, 'FY2026_FMRs.xlsx');
		writeFileSync(prior, makeXlsx(priorYearRows(2026, 'same')));
		expect(cli([...s.args, '--history-xlsx', prior]).code).toBe(0);
		expect(JSON.parse(read(s, 'history.json')).years).toEqual([2026, 2027]);
		expect(JSON.parse(read(s, 'safmr.json')).source.workbook).toBe('fy2027_safmrs.xlsx');
		expect(cli(['--check', '--data-dir', s.dataDir, '--now', '2027-01-15']).code).toBe(0);
	});

	test('refuses a history workbook older than the five-year window', () => {
		const s = setup({}, 2027, { history: [] });
		const old = join(s.dir, 'FY20_FMRs.xlsx');
		writeFileSync(old, makeXlsx(priorYearRows(2020, 'same')));
		const r = cli([...s.args, '--history-xlsx', old]);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/must carry a fiscal year from 2023 to 2026/);
		expect(existsSync(s.outDir)).toBe(false);
	});

	test('reads a Census file that starts with a byte order mark', () => {
		const s = setup();
		const text = readFileSync(join(s.dir, 'county.txt'), 'utf8');
		writeFileSync(join(s.dir, 'county.txt'), String.fromCharCode(0xfeff) + text);
		expect(cli(s.args).code).toBe(0);
		expect(read(s, 'fmr.json')).toBe(read(fy27, 'fmr.json'));
	});

	test('exits 2 on missing arguments, an unknown flag and a bad --fy', () => {
		expect(cli([]).code).toBe(2);
		expect(cli(without(fy27.args, '--fy')).code).toBe(2);
		expect(cli(without(fy27.args, '--safmr-xlsx')).code).toBe(2);
		expect(cli(['--bogus']).code).toBe(2);
		expect(cli(withValue(fy27.args, '--fy', 'abcd')).code).toBe(2);
	});
});

// --- roll mode -----------------------------------------------------------------------------------
describe('roll', () => {
	test('a second year with no --history-xlsx appends the year and drops the oldest', () => {
		const first = setup();
		expect(cli(first.args).code).toBe(0);
		const next = setup({}, 2028, { into: first, history: null });
		const r = cli(next.args);
		expect(r.code).toBe(0);
		expect(r.out).toContain('history: rolled to years 2024, 2025, 2026, 2027, 2028');
		const hist = JSON.parse(read(first, 'history.json'));
		expect(hist.years).toEqual([2024, 2025, 2026, 2027, 2028]);
		expect(hist.fiscalYear).toBe(2028);
		const tuple = (area: number, yearIx: number) =>
			hist.rents.slice((area * 5 + yearIx) * 5, (area * 5 + yearIx) * 5 + 5);
		expect(tuple(1, 0)).toEqual([0, 0, 0, 0, 0]); // G2 FY24 gap carried
		expect(tuple(0, 3)).toEqual([900, 1000, 1200, 1500, 1800]); // G1 FY27 became a past year
		expect(JSON.parse(read(first, 'fmr.json')).fiscalYear).toBe(2028);
		expect(JSON.parse(read(first, 'safmr.json')).fiscalYear).toBe(2028);
		expect(readdirSync(first.outDir).sort()).toEqual(['fmr.json', 'history.json', 'safmr.json']);
	});

	test('refuses with no history on file, and refuses a year that is not later', () => {
		const fresh = setup({}, 2027, { history: null });
		const r = cli(fresh.args);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/no history on file/);
		expect(existsSync(fresh.outDir)).toBe(false);

		const first = setup();
		expect(cli(first.args).code).toBe(0);
		const before = snapshot(first.outDir);
		const again = cli(setup({}, 2027, { into: first, history: null }).args);
		expect(again.code).toBe(1);
		expect(again.all).toMatch(/must be later than the one on file/);
		expect(snapshot(first.outDir)).toEqual(before);
	});

	test('refuses to roll over files on disk that fail the check, and writes nothing (WR-01)', () => {
		const first = setup({}, 2027, { history: [null, null, null, 'same'] });
		expect(cli(first.args).code).toBe(0);
		// One year named, two years of rents: the roll would read FY2026 figures as FY2027.
		const p = join(first.outDir, 'history.json');
		const hist = JSON.parse(readFileSync(p, 'utf8'));
		expect(hist.years).toEqual([2026, 2027]);
		writeFileSync(p, JSON.stringify({ ...hist, years: [2027] }, null, 2) + '\n');
		const before = snapshot(first.outDir);
		const r = cli(setup({}, 2028, { into: first, history: null }).args);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(
			/files on disk are defective: .*rents is not 5 numbers per area and year/
		);
		expect(snapshot(first.outDir)).toEqual(before);
	});

	test('a rename failure restores the old files and leaves no temp file', () => {
		const first = setup();
		expect(cli(first.args).code).toBe(0);
		// A non-empty directory where the history backup would go makes that rename fail.
		mkdirSync(join(first.outDir, 'history.json.bak'));
		writeFileSync(join(first.outDir, 'history.json.bak', 'keep'), 'x');
		const before = snapshot(first.outDir);
		const r = cli(setup({}, 2028, { into: first, history: null }).args);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/write failed, old files restored/);
		expect(snapshot(first.outDir)).toEqual(before);
		expect(readdirSync(first.outDir).some((f) => f.endsWith('.tmp'))).toBe(false);
	});

	test('a restore that fails for one file still restores the others and says so (WR-06)', () => {
		const dir = join(root, `restore-${n++}`);
		cpSync(fy27.outDir, dir, { recursive: true });
		const files = ['fmr.json', 'safmr.json', 'history.json'].map((name) => ({
			name,
			text: read(fy27, name)
		}));
		// The write fails at the last file, then the first file's backup cannot be put back.
		fsHook.rename = (from, to) => {
			if (basename(from) === 'history.json.tmp') throw new Error('planted write failure');
			if (basename(from) === 'fmr.json.bak' && basename(to) === 'fmr.json')
				throw new Error('planted restore failure');
		};
		const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
		try {
			expect(writeSet(dir, files, new Date('2026-10-01T00:00:00Z'))).toBe(false);
			expect(errors.mock.calls.flat().join(' ')).toMatch(
				/write failed \(planted write failure\) and restore failed for fmr\.json: planted restore failure/
			);
		} finally {
			fsHook.rename = null;
			errors.mockRestore();
		}
		// safmr.json and history.json are back with no backup or temp left; only fmr.json is stuck.
		expect(readdirSync(dir).sort()).toEqual(['fmr.json.bak', 'history.json', 'safmr.json']);
	});
});

// --- check mode ----------------------------------------------------------------------------------
describe('--check on a file', () => {
	const run = (now: string) =>
		cli(['--check', '--file', join(fy27.outDir, 'fmr.json'), '--now', now]);

	test('a generated file is OK on 2027-01-15 and 2026-12-17', () => {
		for (const now of ['2027-01-15', '2026-12-17']) {
			const r = run(now);
			expect(r.code).toBe(0);
			expect(r.out).toMatch(/HUD FMR file OK: FY2027, 8 areas, 8 ZIPs/);
		}
	});

	test('exits 0 with a warning inside the grace period (2027-11-29)', () => {
		const r = run('2027-11-29');
		expect(r.code).toBe(0);
		expect(r.err).toMatch(
			/warning: FY2028 is in effect and the file is FY2027; refresh before 2027-11-30/
		);
	});

	test('exits 1 when stale from 2027-11-30 (M4)', () => {
		const r = run('2027-11-30');
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/FY2027 data is stale/);
	});

	test('exits 1 for a FY2029 file on 2026-12-16', () => {
		const s = setup({}, 2029);
		expect(cli(s.args).code).toBe(0);
		const r = cli(['--check', '--file', join(s.outDir, 'fmr.json'), '--now', '2026-12-16']);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/more than one year ahead/);
	});

	test('fails a planted sample-prefix ZIP (M8)', () => {
		const r = checkText(
			planted((o) => {
				const last = o.zips.reduce((a, b) => a + b, 0);
				o.zips.push(74201 - last);
				o.zipArea.push(0);
			}),
			'2027-01-15'
		);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/sample-prefix ZIP 74201/);
	});

	test('fails a planted 10-digit fips (M22)', () => {
		const text = fmrText.replace('"notice": "', `"notice": "${j('4014', '399999')} `);
		const r = checkText(text, '2027-01-15');
		expect(r.code).toBe(1);
		// Two independent layers (the digit-run rule and the real-data guard); either one fails the check.
		expect(r.err).toMatch(/run of 10 or more digits|real-looking US phone/);
	});

	test('fails a short area record and a zero rent (M25)', () => {
		const short = checkText(
			planted((o) => o.areas[0].pop()),
			'2027-01-15'
		);
		expect(short.code).toBe(1);
		expect(short.err).toMatch(/area 0 is not \[code, name, 5 rents\]/);
		const zero = checkText(
			planted((o) => (o.areas[0][2] = 0)),
			'2027-01-15'
		);
		expect(zero.code).toBe(1);
		expect(zero.err).toMatch(/area 0 rent is not 5 positive whole dollars/);
	});

	test('fails a missing file and exits 2 for a bad --now', () => {
		expect(cli(['--check', '--file', join(root, 'nope.json'), '--now', '2027-01-15']).code).toBe(1);
		expect(
			cli(['--check', '--file', join(fy27.outDir, 'fmr.json'), '--now', 'notadate']).code
		).toBe(2);
	});
});

describe('--check on a data directory (--data-dir)', () => {
	const NOW = '2027-01-15';
	const checkDir = (dir: string, now = NOW) => cli(['--check', '--data-dir', dir, '--now', now]);
	/** A fresh temp copy of the generated data directory. */
	const copy = () => {
		const dir = join(root, `copy-${n++}`);
		cpSync(fy27.dataDir, dir, { recursive: true });
		return dir;
	};
	/** Plants a change, shows --check red with `re`, restores, shows it green again (D-10). */
	function redThenGreen(re: RegExp, plant: (dir: string) => void, unplant: (dir: string) => void) {
		const dir = copy();
		expect(checkDir(dir).code, 'baseline').toBe(0);
		plant(dir);
		const red = checkDir(dir);
		expect(red.code).toBe(1);
		expect(red.err).toMatch(re);
		expect(red.err).toContain('docs/HUD-FMR-REFRESH.md');
		unplant(dir);
		expect(checkDir(dir).code, 'after removal').toBe(0);
	}
	const edit = (dir: string, name: string, fn: (o: Record<string, unknown>) => void) => {
		const p = join(dir, 'hud-fmr', name);
		const original = readFileSync(p, 'utf8');
		const o = JSON.parse(original);
		fn(o);
		writeFileSync(p, JSON.stringify(o, null, 2) + '\n');
		return () => writeFileSync(p, original);
	};

	test('a good directory is OK, reports sizes against the v1.3 baseline, and writes nothing', () => {
		const dir = copy();
		const before = snapshot(join(dir, 'hud-fmr'));
		const r = checkDir(dir);
		expect(r.code).toBe(0);
		expect(r.out).toMatch(
			/HUD data OK: FY2027, 8 areas, 8 ZIPs, safmr 3 ZIPs, history 2023,2024,2025,2026,2027; gzip fmr \d+ safmr \d+ history \d+ total \d+; fmr vs v1.3 baseline 157000: -\d+/
		);
		expect(snapshot(join(dir, 'hud-fmr'))).toEqual(before);
	});

	test('warns inside the grace period and fails once stale', () => {
		const dir = copy();
		const grace = checkDir(dir, '2027-11-29');
		expect(grace.code).toBe(0);
		expect(grace.err).toMatch(/warning: hud-fmr\/fmr\.json: FY2028 is in effect/);
		const stale = checkDir(dir, '2027-11-30');
		expect(stale.code).toBe(1);
		expect(stale.err).toMatch(/FY2027 data is stale/);
	});

	test('a planted oversize safmr.json fails, then passes once removed', () => {
		let undo = () => {};
		redThenGreen(
			/hud-fmr\/safmr\.json: gzip size \d+ bytes is over the limit 400000/,
			(dir) => {
				// 64-character strings: one huge run would also be valid but slow the real-data guard.
				const pad = Array.from({ length: 15_000 }, () => randomBytes(32).toString('hex'));
				undo = edit(dir, 'safmr.json', (o) => (o.pad = pad));
			},
			() => undo()
		);
	});

	test('a planted stale history.json fails, then passes once removed', () => {
		let undo = () => {};
		redThenGreen(
			/hud-fmr\/history\.json: FY2025 data is stale/,
			(dir) => (undo = edit(dir, 'history.json', (o) => (o.fiscalYear = 2025))),
			() => undo()
		);
	});

	test('a planted unlisted file fails, then passes once removed', () => {
		redThenGreen(
			/extra\.json: unlisted data file/,
			(dir) => writeFileSync(join(dir, 'extra.json'), '{}\n'),
			(dir) => rmSync(join(dir, 'extra.json'))
		);
		redThenGreen(
			/hud-fmr\/notes\.txt: unlisted data file/,
			(dir) => writeFileSync(join(dir, 'hud-fmr', 'notes.txt'), 'x'),
			(dir) => rmSync(join(dir, 'hud-fmr', 'notes.txt'))
		);
	});

	test('files of different fiscal years fail', () => {
		let undo = () => {};
		redThenGreen(
			/data files carry different fiscal years/,
			(dir) => (undo = edit(dir, 'safmr.json', (o) => (o.fiscalYear = 2026))),
			() => undo()
		);
	});

	test('a history that does not line up with fmr.json fails', () => {
		let undo = () => {};
		redThenGreen(
			/history\.json codes are not the fmr\.json area codes in the same order/,
			(dir) =>
				(undo = edit(dir, 'history.json', (o) => (o.codes = (o.codes as string[]).reverse()))),
			() => undo()
		);
		redThenGreen(
			/history\.json last year differs from fmr\.json for area G1/,
			(dir) =>
				(undo = edit(dir, 'history.json', (o) => {
					const rents = o.rents as number[];
					rents[20] = 901; // G1 (area 0), last year (index 4), first bedroom
				})),
			() => undo()
		);
	});

	test('a missing file and a missing directory fail', () => {
		const dir = copy();
		rmSync(join(dir, 'hud-fmr', 'safmr.json'));
		const r = checkDir(dir);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/hud-fmr\/safmr\.json: file is missing/);
		expect(checkDir(join(root, 'no-such-dir')).code).toBe(1);
		// a missing directory names itself; a bad --now or a flag with no value is a usage error (exit 2)
		const missing = cli(['--check', '--data-dir', join(root, 'no-such-dir'), '--now', NOW]);
		expect(missing.err).toMatch(/HUD data directory not found/);
		expect(cli(['--check', '--data-dir', dir, '--now', 'notadate']).code).toBe(2);
		expect(cli(['--check', '--data-dir']).code).toBe(2); // flag without a value
	});
});
