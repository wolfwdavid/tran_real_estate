// Spawned-CLI tests for scripts/gen-hud-fmr.mjs (DATA-08, DATA-09) over synthetic inputs built in
// a temp directory. The real workbook and the real committed file are never touched, and the
// staleness rule only ever sees an injected --now, never the clock.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { makeXlsx } from './lib/make-xlsx.mjs';
import { NEW_ENGLAND, WORKBOOK_HEADER } from './lib/hud-fmr-rules.mjs';
import { findProblems } from './lib/real-data-rules.mjs';

const repoRoot = join(import.meta.dirname, '..');
const j = (...p: string[]) => p.join('');
const root = mkdtempSync(join(tmpdir(), 'gen-hud-fmr-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const cli = (args: string[]) => {
	const r = spawnSync(process.execPath, ['scripts/gen-hud-fmr.mjs', ...args], {
		cwd: repoRoot,
		encoding: 'utf8'
	});
	return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr };
};

// --- synthetic inputs -------------------------------------------------------------------------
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
};

/** Workbook rows, county file text and cousub file text for a small, healthy dataset. */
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

let n = 0;
/** Writes the inputs and returns CLI args for generating FY `fy` into a fresh out path. */
function setup(opts: Opts = {}, fy = 2027, workbook = `FY${String(fy).slice(2)}_FMRs.xlsx`) {
	const dir = join(root, `case-${n++}`);
	mkdirSync(dir, { recursive: true });
	const i = inputs(opts);
	writeFileSync(join(dir, workbook), makeXlsx(i.rows));
	writeFileSync(join(dir, 'county.txt'), i.county);
	writeFileSync(join(dir, 'cousub.txt'), i.cousub);
	const out = join(dir, 'out', 'fmr.json');
	return {
		dir,
		out,
		args: [
			'--xlsx',
			join(dir, workbook),
			'--zcta-county',
			join(dir, 'county.txt'),
			'--zcta-cousub',
			join(dir, 'cousub.txt'),
			'--fy',
			String(fy),
			'--out',
			out
		]
	};
}

let fy27: ReturnType<typeof setup>;
let fy27Text: string;
let genResult: ReturnType<typeof cli>;
beforeAll(() => {
	fy27 = setup();
	genResult = cli(fy27.args);
	fy27Text = existsSync(fy27.out) ? readFileSync(fy27.out, 'utf8') : '';
});

/** Writes `text` to a file and runs --check on it. */
function checkText(text: string, now: string) {
	const file = join(root, `plant-${n++}.json`);
	writeFileSync(file, text);
	return cli(['--check', '--file', file, '--now', now]);
}
type Doc = { zips: Record<string, number>; areas: { rent: number[] }[] };
const planted = (fn: (o: Doc) => void) => {
	const o = JSON.parse(fy27Text);
	fn(o);
	return JSON.stringify(o, null, 2) + '\n';
};

// --- generate mode ------------------------------------------------------------------------------
describe('generate', () => {
	test('writes a file from synthetic inputs and prints counts and the three digests', () => {
		expect(genResult.code).toBe(0);
		expect(genResult.out).toMatch(/matched: 8; spanning: 1; unresolved: 1; match share: 80\.0%/);
		expect(genResult.out.match(/\b[0-9a-f]{64}\b/g)).toHaveLength(3);
		expect(genResult.out).toContain('state 09: matched 1');
	});

	test('the file keeps matched ZIPs and areas, with spanning ZIPs listed apart', () => {
		const d = JSON.parse(fy27Text);
		expect(d.fiscalYear).toBe(2027);
		expect(d.effective).toBe('2026-10-01');
		expect(d.areas[d.zips['30001']].code).toBe('G1');
		expect(d.areas[d.zips['30002']].code).toBe('G2');
		expect(Object.keys(d.zips).sort()).toEqual(
			['09001', '23001', '25001', '30001', '30002', '33001', '44001', '50001'].sort()
		);
		expect(d.spanZips).toEqual(['30003']);
		expect(d.areas.find((a: { code: string }) => a.code === 'G1').rent).toEqual([
			900, 1000, 1200, 1500, 1800
		]);
		expect(d.source.workbook).toBe('FY27_FMRs.xlsx');
	});

	test('zips and spanZips are disjoint, no sample-prefix ZIP, no 10-digit run, guard clean', () => {
		const d = JSON.parse(fy27Text);
		expect(d.spanZips.filter((z: string) => z in d.zips)).toEqual([]);
		for (const z of [...Object.keys(d.zips), ...d.spanZips]) {
			expect(/^(742|702|858)/.test(z)).toBe(false);
		}
		expect(fy27Text).not.toContain('74201');
		expect(fy27Text).not.toContain('70211');
		expect(fy27Text).not.toMatch(/\d{10,}/);
		expect(findProblems('apps/web/static/data/hud-fmr/fmr.json', fy27Text)).toEqual([]);
	});

	test('the digests are not written into the file', () => {
		for (const digest of genResult.out.match(/\b[0-9a-f]{64}\b/g) ?? []) {
			expect(fy27Text).not.toContain(digest);
		}
	});

	test('generating twice from the same inputs is byte-identical', () => {
		const second = join(fy27.dir, 'second.json');
		const args = fy27.args.slice(0, -1).concat(second);
		expect(cli(args).code).toBe(0);
		expect(readFileSync(second, 'utf8')).toBe(fy27Text);
	});

	test('refuses and writes nothing below the 65 percent floor (M26)', () => {
		const s = setup({ unresolvedExtra: 6 });
		const r = cli(s.args);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/below the 65% floor/);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses and writes nothing when a New England state has no match (M26)', () => {
		const s = setup({ skipState: '50' });
		const r = cli(s.args);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/no ZIP matched in New England state 50/);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses when --fy disagrees with the workbook name', () => {
		const s = setup({}, 2027, 'FY27_FMRs.xlsx');
		const r = cli([...s.args.slice(0, s.args.indexOf('--fy')), '--fy', '2028', '--out', s.out]);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/does not match the fiscal year in the workbook name/);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses a workbook name with no fiscal year', () => {
		const s = setup({}, 2027, 'counties.xlsx');
		expect(cli(s.args).code).toBe(1);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses a changed workbook header', () => {
		const header = WORKBOOK_HEADER.map((h) => (h === 'fmr_4' ? 'fmr_four' : h));
		const s = setup({ header });
		const r = cli(s.args);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/header differs/);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses a 10-digit run from the workbook before writing (M22)', () => {
		const s = setup({ areaNameSuffix: ` ${j('4014', '399999')}` });
		const r = cli(s.args);
		expect(r.code).toBe(1);
		expect(r.all).toMatch(/run of 10 or more digits|real-looking US phone/);
		expect(existsSync(s.out)).toBe(false);
	});

	test('refuses a missing input file', () => {
		const s = setup();
		const r = cli(s.args.map((a) => (a.endsWith('county.txt') ? a + '.missing' : a)));
		expect(r.code).toBe(1);
		expect(existsSync(s.out)).toBe(false);
	});

	test('reads a Census file that starts with a byte order mark', () => {
		const s = setup();
		const text = readFileSync(join(s.dir, 'county.txt'), 'utf8');
		writeFileSync(join(s.dir, 'county.txt'), String.fromCharCode(0xfeff) + text);
		expect(cli(s.args).code).toBe(0);
		expect(readFileSync(s.out, 'utf8')).toBe(fy27Text);
	});

	test('refuses a Census file with a bad geoid', () => {
		const s = setup();
		writeFileSync(join(s.dir, 'county.txt'), 'OID|GEOID_ZCTA5_20|GEOID_COUNTY_20\n1|30001|13\n');
		expect(cli(s.args).code).toBe(1);
		expect(existsSync(s.out)).toBe(false);
	});

	test('never lets a sample-prefix ZIP into the output even when the input has them (M8)', () => {
		expect(fy27Text).not.toMatch(/"(742|702|858)\d\d"/);
	});

	test('exits 2 on missing arguments, an unknown flag and a bad --fy', () => {
		expect(cli([]).code).toBe(2);
		expect(cli(fy27.args.filter((_, i, a) => a[i - 1] !== '--fy' && a[i] !== '--fy')).code).toBe(2);
		expect(cli(['--bogus']).code).toBe(2);
		expect(cli([...fy27.args.slice(0, fy27.args.indexOf('--fy')), '--fy', 'abcd']).code).toBe(2);
	});
});

// --- check mode ---------------------------------------------------------------------------------
describe('--check', () => {
	const run = (now: string) => cli(['--check', '--file', fy27.out, '--now', now]);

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
		const r = cli(['--check', '--file', s.out, '--now', '2026-12-16']);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/more than one year ahead/);
	});

	test('fails a planted sample-prefix ZIP (M8)', () => {
		const r = checkText(
			planted((o) => (o.zips['74201'] = 0)),
			'2027-01-15'
		);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/sample-prefix ZIP 74201/);
	});

	test('fails a planted 10-digit fips (M22)', () => {
		const text = fy27Text.replace('"notice": "', `"notice": "${j('4014', '399999')} `);
		const r = checkText(text, '2027-01-15');
		expect(r.code).toBe(1);
		// Two independent layers (the digit-run rule and the real-data guard); either one fails the check.
		expect(r.err).toMatch(/run of 10 or more digits|real-looking US phone/);
	});

	test('fails a rent array of length 4 (M25)', () => {
		const r = checkText(
			planted((o) => o.areas[0].rent.pop()),
			'2027-01-15'
		);
		expect(r.code).toBe(1);
		expect(r.err).toMatch(/area 0 rent is not 5 positive whole dollars/);
	});

	test('fails a missing file and exits 2 for a bad --now', () => {
		expect(cli(['--check', '--file', join(root, 'nope.json'), '--now', '2027-01-15']).code).toBe(1);
		expect(cli(['--check', '--file', fy27.out, '--now', 'notadate']).code).toBe(2);
	});
});
