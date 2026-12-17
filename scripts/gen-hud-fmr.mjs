// Generator and staleness gate for the HUD Fair Market Rent file (DATA-09).
//
// Yearly refresh (one command, the owner runs it once HUD publishes the new fiscal year):
//   node scripts/gen-hud-fmr.mjs --xlsx <FY27_FMRs.xlsx> --zcta-county <tab20_zcta520_county20_natl.txt> \
//        --zcta-cousub <tab20_zcta520_cousub20_natl.txt> --fy 2027 [--out <file>]
// Check (verify chain and CI; exit 1 when the committed file is stale or defective):
//   node scripts/gen-hud-fmr.mjs --check [--file <path>] [--now <ISO date>]
//
// huduser.gov blocks scripted requests, so the County Level Data workbook is downloaded once a year
// in a real browser (D-19, D-23); the two Census relationship files are plain downloads from
// www2.census.gov (CENSUS_URLS). This script never downloads anything. Generation refuses (exit 1,
// nothing written) on a changed workbook header, a ZIP match share under 65 percent, a New
// England state with zero matches, or a --fy that disagrees with the workbook file name. The
// 10-digit HUD fips and the input digests are never written to the file; the digests are printed
// for the refresh record. All rules live in scripts/lib/hud-fmr-rules.mjs.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import {
	NEW_ENGLAND,
	buildFmrObject,
	checkFmrFile,
	coverageProblems,
	FMR_FILE_PATH,
	joinZips,
	parseWorkbook,
	renderFmr
} from './lib/hud-fmr-rules.mjs';
import { findProblems } from './lib/real-data-rules.mjs';
import { readXlsxRows } from './lib/xlsx-mini.mjs';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_OUT = join(REPO_ROOT, FMR_FILE_PATH);
export const CENSUS_URLS = {
	zctaCounty:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt',
	zctaCousub:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt'
};

const USAGE = `Usage:
  node scripts/gen-hud-fmr.mjs --xlsx <workbook> --zcta-county <file> --zcta-cousub <file> --fy <year> [--out <file>]
  node scripts/gen-hud-fmr.mjs --check [--file <path>] [--now <ISO date>]`;

const noticeFor = (fy) =>
	`Fair Market Rents are HUD's published figures for fiscal year ${fy}, unchanged. Matching a ZIP code to a HUD area uses Census Bureau relationship files and is this site's own work, not HUD's. This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User.`;

/** Census pipe-delimited relationship file to `{ zip, geoid }` records (header row, BOM tolerated). */
function parseCensus(text, geoidColumn, geoidPattern, label) {
	const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/);
	const header = (lines.shift() ?? '').split('|');
	const zipAt = header.indexOf('GEOID_ZCTA5_20');
	const geoidAt = header.indexOf(geoidColumn);
	if (zipAt < 0 || geoidAt < 0)
		throw new Error(`${label}: missing column GEOID_ZCTA5_20 or ${geoidColumn}`);
	const out = [];
	lines.forEach((line, i) => {
		if (!line) return;
		const cells = line.split('|');
		const zip = cells[zipAt] ?? '';
		if (zip === '') return; // county with no ZCTA
		const geoid = cells[geoidAt] ?? '';
		if (!geoidPattern.test(geoid))
			throw new Error(`${label} line ${i + 2}: bad ${geoidColumn} "${geoid}"`);
		out.push({ zip, geoid });
	});
	return out;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function generate(values) {
	const { xlsx, 'zcta-county': countyPath, 'zcta-cousub': cousubPath, fy: fyArg, out } = values;
	if (!xlsx || !countyPath || !cousubPath || !fyArg || !/^\d{4}$/.test(fyArg)) {
		console.error(USAGE);
		return 2;
	}
	const fiscalYear = Number(fyArg);
	const workbookName = basename(xlsx);
	const nameFy = /FY(\d{2})/i.exec(workbookName)?.[1];
	if (nameFy === undefined || 2000 + Number(nameFy) !== fiscalYear) {
		console.error(
			`--fy ${fiscalYear} does not match the fiscal year in the workbook name "${workbookName}"`
		);
		return 1;
	}
	for (const p of [xlsx, countyPath, cousubPath]) {
		if (!existsSync(p)) {
			console.error(`input not found: ${p}`);
			return 1;
		}
	}
	const outPath = out ? resolve(process.cwd(), out) : DEFAULT_OUT;

	let hudRows, zctaCounty, zctaCousub;
	const buffers = [xlsx, countyPath, cousubPath].map((p) => readFileSync(p));
	try {
		hudRows = parseWorkbook(readXlsxRows(buffers[0]));
		zctaCounty = parseCensus(
			buffers[1].toString('utf8'),
			'GEOID_COUNTY_20',
			/^\d{5}$/,
			'county file'
		);
		zctaCousub = parseCensus(
			buffers[2].toString('utf8'),
			'GEOID_COUSUB_20',
			/^\d{10}$/,
			'cousub file'
		);
	} catch (e) {
		console.error(`input rejected: ${e.message}`);
		return 1;
	}

	const joined = joinZips({ hudRows, zctaCounty, zctaCousub });
	const { stats } = joined;
	console.log(
		`areas in workbook: ${new Set(hudRows.map((r) => r.areaCode)).size}; ZIPs seen: ${stats.total}; matched: ${stats.matched}; spanning: ${stats.spanning}; unresolved: ${stats.unresolved}; match share: ${(stats.share * 100).toFixed(1)}%`
	);
	for (const s of NEW_ENGLAND) {
		const c = stats.byState[s] ?? { matched: 0, spanning: 0, unresolved: 0 };
		console.log(
			`  state ${s}: matched ${c.matched}, spanning ${c.spanning}, unresolved ${c.unresolved}`
		);
	}
	const coverage = coverageProblems(stats);
	if (coverage.length) {
		for (const p of coverage) console.error(`refusing to write: ${p}`);
		return 1;
	}

	const effective = `${fiscalYear - 1}-10-01`;
	let text;
	try {
		text = renderFmr(
			buildFmrObject({
				fiscalYear,
				effective,
				workbookName,
				censusUrls: CENSUS_URLS,
				notice: noticeFor(fiscalYear),
				hudRows,
				matched: joined.matched,
				spanning: joined.spanning
			})
		);
	} catch (e) {
		console.error(`refusing to write: ${e.message}`);
		return 1;
	}
	// A just-generated file is judged on its own integrity (now = its effective date), not the wall clock.
	const checked = checkFmrFile(text, new Date(`${effective}T00:00:00Z`));
	const problems = [...checked.problems, ...findProblems(FMR_FILE_PATH, text)];
	if (problems.length) {
		for (const p of problems) console.error(`refusing to write: ${p}`);
		return 1;
	}

	mkdirSync(dirname(outPath), { recursive: true });
	writeFileSync(outPath, text);
	const areas = (text.match(/^ {4}\{"code"/gm) ?? []).length;
	console.log(`Wrote ${outPath}: FY${fiscalYear}, ${areas} areas, ${stats.matched} ZIPs`);
	console.log('Input sha256 (record these in the refresh doc; they are not written to the file):');
	console.log(`  workbook   ${sha256(buffers[0])}  ${workbookName}`);
	console.log(`  zcta-county ${sha256(buffers[1])}  ${basename(countyPath)}`);
	console.log(`  zcta-cousub ${sha256(buffers[2])}  ${basename(cousubPath)}`);
	return 0;
}

function check(values, now) {
	const file = values.file ? resolve(process.cwd(), values.file) : DEFAULT_OUT;
	if (!existsSync(file)) {
		console.error(`HUD FMR file not found: ${file}`);
		return 1;
	}
	const text = readFileSync(file, 'utf8');
	const { problems, warning, fiscalYear } = checkFmrFile(text, now);
	if (problems.length) {
		for (const p of problems) console.error(`HUD FMR file problem: ${p}`);
		console.error('Refresh with the command in docs/HUD-FMR-REFRESH.md');
		return 1;
	}
	if (warning) console.warn(`HUD FMR file warning: ${warning}`);
	const body = JSON.parse(text);
	console.log(
		`HUD FMR file OK: FY${fiscalYear}, ${body.areas.length} areas, ${Object.keys(body.zips).length} ZIPs`
	);
	return 0;
}

/** @param {string[]} argv @returns {number} exit code */
export function main(argv) {
	let values;
	try {
		({ values } = parseArgs({
			args: argv,
			strict: true,
			options: {
				check: { type: 'boolean' },
				file: { type: 'string' },
				now: { type: 'string' },
				xlsx: { type: 'string' },
				'zcta-county': { type: 'string' },
				'zcta-cousub': { type: 'string' },
				fy: { type: 'string' },
				out: { type: 'string' }
			}
		}));
	} catch (e) {
		console.error(e.message);
		console.error(USAGE);
		return 2;
	}
	if (!values.check) return generate(values);
	const now = values.now === undefined ? new Date() : new Date(values.now);
	if (Number.isNaN(now.getTime())) {
		console.error(`--now must be an ISO date, got "${values.now}"`);
		return 2;
	}
	return check(values, now);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.exitCode = main(process.argv.slice(2));
}
