// Text oracle for docs/HUD-FMR-REFRESH.md (26-11, DATA-09). The yearly refresh is one documented
// command, so the commands, URLs, dates and digests the doc quotes are read back from the generator
// it describes. No process is spawned and no clock is read: the staleness dates are pinned as text.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { CENSUS_URLS } from './gen-hud-fmr.mjs';

const ROOT = join(import.meta.dirname, '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const DOC = read('docs/HUD-FMR-REFRESH.md');
/** The doc with every whitespace run collapsed, for prose that Prettier may re-wrap. */
const FLAT = DOC.replace(/\s+/g, ' ');
const GENERATOR = read('scripts/gen-hud-fmr.mjs');

describe('docs/HUD-FMR-REFRESH.md', () => {
	test('carries the exact generate command with its flags and the check command', () => {
		expect(FLAT).toContain('node scripts/gen-hud-fmr.mjs --xlsx ');
		for (const flag of [
			'--xlsx',
			'--safmr-xlsx',
			'--zcta-county',
			'--zcta-cousub',
			'--fy',
			'--out-dir',
			'--history-xlsx'
		]) {
			expect(DOC, flag).toContain(flag);
			expect(GENERATOR, flag).toContain(flag);
		}
		expect(FLAT).toContain('node scripts/gen-hud-fmr.mjs --check');
	});

	test('every --flag the doc mentions exists in the generator source', () => {
		const flags = [...new Set(DOC.match(/(?<![\w-])--[a-z][a-z-]*/g) ?? [])];
		expect(flags.length).toBeGreaterThanOrEqual(8);
		for (const flag of flags) expect(GENERATOR, flag).toContain(flag);
	});

	test('names both Census URLs exactly as the generator records them', () => {
		for (const url of Object.values(CENSUS_URLS)) expect(DOC).toContain(url);
	});

	test('pins the staleness dates, the floor and the fips rule', () => {
		expect(DOC).toContain('2027-11-29');
		expect(DOC).toContain('2027-11-30');
		expect(FLAT).toContain('65 percent');
		expect(FLAT).toMatch(/never writes the 10-digit HUD fips/);
	});

	test('says --check covers the committed files only, not the workbooks or the Census files', () => {
		expect(FLAT).toMatch(/verifies the committed files' own integrity and their fiscal year only/);
		expect(FLAT).toMatch(
			/does not compare the committed files with the HUD workbooks or the Census/
		);
		expect(FLAT).toContain('all three files');
		expect(FLAT).toContain('writes nothing');
	});

	test('pins the limits and the recorded sizes, and the every-ZIP decision', () => {
		for (const n of ['100,000', '400,000', '120,000', '450,000']) expect(DOC, n).toContain(n);
		for (const n of ['88,383', '171,133', '102,994', '362,510', '156,007', '152,312', '89,732'])
			expect(DOC, n).toContain(n);
		expect(FLAT).toContain('every ZIP ships');
		expect(FLAT).toContain('designated-metros fallback was not built');
	});

	test('records a sha256 for every workbook and each Census file', () => {
		for (const name of [
			'FY27_FMRs.xlsx',
			'FY27_safmrs.xlsx',
			'FY26_FMRs_revised.xlsx',
			'FY25_FMRs_revised.xlsx',
			'FY24_FMRs.xlsx',
			'FY23_FMRs_revised.xlsx',
			'tab20_zcta520_county20_natl.txt',
			'tab20_zcta520_cousub20_natl.txt'
		]) {
			const row = DOC.split('\n').find((l) => l.startsWith('|') && l.includes(name));
			expect(row, name).toBeDefined();
			expect(row, name).toMatch(/`[0-9a-f]{64}`/);
		}
	});

	test('says the workbook must be downloaded in a browser', () => {
		expect(FLAT).toContain('huduser.gov blocks scripted requests');
		expect(FLAT).toContain('in a normal browser');
	});
});
