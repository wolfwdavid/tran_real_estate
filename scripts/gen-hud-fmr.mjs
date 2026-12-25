// Generator and gate for the HUD Fair Market Rent data set (DATA-09, DATA-14).
//
// Yearly refresh (one command, the owner runs it once HUD publishes the new fiscal year):
//   node scripts/gen-hud-fmr.mjs --xlsx <FY27_FMRs.xlsx> --safmr-xlsx <fy2027_safmrs.xlsx> \
//        --zcta-county <tab20_zcta520_county20_natl.txt> --zcta-cousub <tab20_zcta520_cousub20_natl.txt> \
//        --fy 2027 [--out-dir <dir>] [--history-xlsx <FY23..FY26 county workbook>]...
// It writes fmr.json, safmr.json and history.json together or nothing. --history-xlsx is for the
// first build only; later years roll the history already on file.
// Check (verify chain and CI; exit 1 when the data directory is stale or defective):
//   node scripts/gen-hud-fmr.mjs --check [--data-dir <dir>] [--now <ISO date>]
//   node scripts/gen-hud-fmr.mjs --check --file <fmr.json>   (one file only)
//
// huduser.gov blocks scripted requests, so the County Level Data and Small Area workbooks are
// downloaded once a year in a real browser (D-19, D-23); the two Census relationship files are plain
// downloads from www2.census.gov (CENSUS_URLS). This script never downloads anything. Generation
// refuses (exit 1, nothing written) on a changed workbook header, a ZIP match share under 65 percent,
// a New England state with zero matches, a --fy that disagrees with a workbook file name, or any
// failed rule on the three finished texts. The 10-digit HUD fips and the input digests are never
// written to the files; the digests are printed for the refresh record. All rules live in
// scripts/lib/hud-fmr-rules.mjs.
import { createHash } from 'node:crypto';
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import {
	NEW_ENGLAND,
	buildFmrObject,
	buildHistory,
	buildSafmrObject,
	checkDataDir,
	checkFmrFile,
	coverageProblems,
	fipsByCode,
	FMR_FILE_PATH,
	gzLen,
	joinZips,
	nameFiscalYear,
	parsePriorYearWorkbook,
	parseSafmrWorkbook,
	parseWorkbook,
	renderFmr,
	renderHistory,
	renderSafmr,
	rollHistory,
	safmrAreaCodes
} from './lib/hud-fmr-rules.mjs';
import { readXlsxRows } from './lib/xlsx-mini.mjs';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_OUT_DIR = dirname(join(REPO_ROOT, FMR_FILE_PATH));
export const DEFAULT_DATA_DIR = dirname(DEFAULT_OUT_DIR);
export const CENSUS_URLS = {
	zctaCounty:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt',
	zctaCousub:
		'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_cousub20_natl.txt'
};

const USAGE = `Usage:
  node scripts/gen-hud-fmr.mjs --xlsx <county workbook> --safmr-xlsx <Small Area workbook> --zcta-county <file> --zcta-cousub <file> --fy <year> [--out-dir <dir>] [--history-xlsx <prior-year workbook>]...
  node scripts/gen-hud-fmr.mjs --check [--data-dir <dir> | --file <fmr.json>] [--now <ISO date>]`;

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
const nameFy = (p) => nameFiscalYear(basename(p));
const DATA_NAMES = ['fmr.json', 'safmr.json', 'history.json'];

/**
 * Writes the three files as one set: temp files, a re-check of what was read back, then renames
 * with backups. Any failure restores the old files and removes the temps (T-29-06).
 */
export function writeSet(outDir, files, now) {
	mkdirSync(outDir, { recursive: true });
	const state = files.map((f) => ({
		...f,
		path: join(outDir, f.name),
		tmp: join(outDir, `${f.name}.tmp`),
		bak: join(outDir, `${f.name}.bak`),
		baked: false,
		placed: false
	}));
	try {
		for (const f of state) writeFileSync(f.tmp, f.text);
		const reread = state.map((f) => ({ path: `hud-fmr/${f.name}`, buf: readFileSync(f.tmp) }));
		const { problems } = checkDataDir(reread, now);
		if (problems.length) throw new Error(`temp files failed re-check: ${problems.join('; ')}`);
		for (const f of state) {
			if (existsSync(f.path)) {
				renameSync(f.path, f.bak);
				f.baked = true;
			}
			renameSync(f.tmp, f.path);
			f.placed = true;
		}
	} catch (e) {
		// Each file is restored on its own: one stuck file must not strand the others.
		const stuck = [];
		for (const f of state) {
			try {
				if (f.placed) rmSync(f.path, { force: true });
				if (f.baked) renameSync(f.bak, f.path);
				rmSync(f.tmp, { force: true });
			} catch (err) {
				stuck.push(`${f.name}: ${err.message}`);
			}
		}
		console.error(
			stuck.length
				? `write failed (${e.message}) and restore failed for ${stuck.join('; ')}; restore the .bak files by hand`
				: `write failed, old files restored: ${e.message}`
		);
		return false;
	}
	// The new set is in place; a backup that cannot be removed is reported, not thrown.
	for (const f of state) {
		if (!f.baked) continue;
		try {
			rmSync(f.bak, { force: true });
		} catch (err) {
			console.error(
				`written, but could not remove ${f.name}.bak (delete it by hand): ${err.message}`
			);
		}
	}
	return true;
}

function generate(values) {
	const {
		xlsx,
		'safmr-xlsx': safmrPath,
		'zcta-county': countyPath,
		'zcta-cousub': cousubPath,
		fy: fyArg,
		'out-dir': outArg,
		'history-xlsx': historyPaths = []
	} = values;
	if (!xlsx || !safmrPath || !countyPath || !cousubPath || !fyArg || !/^\d{4}$/.test(fyArg)) {
		console.error(USAGE);
		return 2;
	}
	const fiscalYear = Number(fyArg);
	for (const [label, p] of [
		['workbook', xlsx],
		['Small Area workbook', safmrPath]
	]) {
		if (nameFy(p) !== fiscalYear) {
			console.error(
				`--fy ${fiscalYear} does not match the fiscal year in the ${label} name "${basename(p)}"`
			);
			return 1;
		}
	}
	for (const p of historyPaths) {
		const y = nameFy(p);
		// The history holds five years, so a name outside that window is a mislabelled file.
		if (y === null || y >= fiscalYear || y < fiscalYear - 4) {
			console.error(
				`history workbook "${basename(p)}" must carry a fiscal year from ${fiscalYear - 4} to ${fiscalYear - 1}`
			);
			return 1;
		}
	}
	for (const p of [xlsx, safmrPath, countyPath, cousubPath, ...historyPaths]) {
		if (!existsSync(p)) {
			console.error(`input not found: ${p}`);
			return 1;
		}
	}
	const outDir = outArg ? resolve(process.cwd(), outArg) : DEFAULT_OUT_DIR;
	const workbookName = basename(xlsx);

	const inputs = [xlsx, safmrPath, countyPath, cousubPath, ...historyPaths].map((p) => ({
		p,
		buf: readFileSync(p)
	}));
	console.log('Input sha256 (record these in the refresh doc; they are not written to the files):');
	for (const { p, buf } of inputs)
		console.log(`  ${sha256(buf)}  ${basename(p)}  ${buf.length} bytes`);

	let hudRows, safmrRows, zctaCounty, zctaCousub;
	try {
		hudRows = parseWorkbook(readXlsxRows(inputs[0].buf));
		safmrRows = parseSafmrWorkbook(readXlsxRows(inputs[1].buf));
		zctaCounty = parseCensus(
			inputs[2].buf.toString('utf8'),
			'GEOID_COUNTY_20',
			/^\d{5}$/,
			'county file'
		);
		zctaCousub = parseCensus(
			inputs[3].buf.toString('utf8'),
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
	const notice = noticeFor(fiscalYear);
	let fmr, safmr, history;
	try {
		fmr = buildFmrObject({
			fiscalYear,
			effective,
			workbookName,
			censusUrls: CENSUS_URLS,
			notice,
			hudRows,
			matched: joined.matched,
			spanning: joined.spanning,
			smallCodes: safmrAreaCodes(safmrRows)
		});
		safmr = buildSafmrObject(safmrRows, {
			fiscalYear,
			effective,
			workbookName: basename(safmrPath),
			notice
		});
		if (historyPaths.length) {
			// An unreadable year is left out for every area; the other years still ship (D-13).
			const yearsRead = [];
			historyPaths.forEach((p, i) => {
				const y = nameFy(p);
				try {
					yearsRead.push({
						fy: y,
						entries: parsePriorYearWorkbook(readXlsxRows(inputs[4 + i].buf), y)
					});
				} catch (e) {
					console.log(`history: FY${y} left out: ${e.message}`);
				}
			});
			const built = buildHistory(fmr, yearsRead, fiscalYear, fipsByCode(hudRows));
			history = built.object;
			for (const [y, g] of Object.entries(built.gapCounts)) {
				console.log(
					`history: FY${y}: ${g.codeNameGap} areas are gaps for a different code or name, ${g.drawnGap} for a different county or town set`
				);
			}
		} else {
			const oldFmrPath = join(outDir, 'fmr.json');
			const oldHistPath = join(outDir, 'history.json');
			if (!existsSync(oldFmrPath) || !existsSync(oldHistPath)) {
				throw new Error(`no history on file in ${outDir}; give --history-xlsx for the first build`);
			}
			// The roll carries figures out of the files on disk, so they pass the full gate first.
			// fmr.json exists (checked above), so it is the first entry.
			const old = DATA_NAMES.filter((n) => existsSync(join(outDir, n))).map((n) => ({
				path: `hud-fmr/${n}`,
				buf: readFileSync(join(outDir, n))
			}));
			const oldFmr = JSON.parse(old[0].buf.toString('utf8'));
			// Judged at the old set's own effective date: only integrity matters here, not the calendar.
			const { problems } = checkDataDir(old, new Date(`${oldFmr.fiscalYear - 1}-10-01T00:00:00Z`));
			if (problems.length) throw new Error(`files on disk are defective: ${problems.join('; ')}`);
			history = rollHistory({
				oldFmr,
				oldHistory: JSON.parse(readFileSync(oldHistPath, 'utf8')),
				newFmr: fmr
			});
			console.log(`history: rolled to years ${history.years.join(', ')}`);
		}
	} catch (e) {
		console.error(`refusing to write: ${e.message}`);
		return 1;
	}

	// A just-generated set is judged on its own integrity (now = its effective date), not the wall clock.
	const now = new Date(`${effective}T00:00:00Z`);
	const files = [
		{ name: 'fmr.json', text: renderFmr(fmr) },
		{ name: 'safmr.json', text: renderSafmr(safmr) },
		{ name: 'history.json', text: renderHistory(history) }
	];
	const { problems } = checkDataDir(
		files.map((f) => ({ path: `hud-fmr/${f.name}`, buf: Buffer.from(f.text) })),
		now
	);
	if (problems.length) {
		for (const p of problems) console.error(`refusing to write: ${p}`);
		return 1;
	}
	if (!writeSet(outDir, files, now)) return 1;
	console.log(
		`Wrote ${outDir}: FY${fiscalYear}, ${fmr.areas.length} areas, ${stats.matched} ZIPs, safmr ${safmr.rents.length / 5} ZIPs, history years ${history.years.join(', ')}`
	);
	for (const f of files) {
		const buf = Buffer.from(f.text);
		console.log(`  ${f.name}: ${buf.length} bytes raw, ${gzLen(buf)} bytes gzip`);
	}
	return 0;
}

/** Every file under `dir`, as `{ path: relative posix path, buf }`. */
function listFiles(dir, rel = '') {
	return readdirSync(join(dir, rel), { withFileTypes: true }).flatMap((e) => {
		const r = rel ? `${rel}/${e.name}` : e.name;
		return e.isDirectory() ? listFiles(dir, r) : [{ path: r, buf: readFileSync(join(dir, r)) }];
	});
}

const BASELINE_FMR_GZIP = 157_000; // v1.3 gzip size of fmr.json (DATA-15)
const HINT = 'Refresh with the command in docs/HUD-FMR-REFRESH.md';

function checkSingle(file, now) {
	if (!existsSync(file)) {
		console.error(`HUD FMR file not found: ${file}`);
		return 1;
	}
	const text = readFileSync(file, 'utf8');
	const { problems, warning, fiscalYear } = checkFmrFile(text, now);
	if (problems.length) {
		for (const p of problems) console.error(`HUD FMR file problem: ${p}`);
		console.error(HINT);
		return 1;
	}
	if (warning) console.warn(`warning: ${warning}`);
	const body = JSON.parse(text);
	console.log(
		`HUD FMR file OK: FY${fiscalYear}, ${body.areas.length} areas, ${body.zipArea.length} ZIPs`
	);
	return 0;
}

function check(values, now) {
	if (values.file) return checkSingle(resolve(process.cwd(), values.file), now);
	const dir = values['data-dir'] ? resolve(process.cwd(), values['data-dir']) : DEFAULT_DATA_DIR;
	if (!existsSync(dir)) {
		console.error(`HUD data directory not found: ${dir}`);
		return 1;
	}
	const { problems, warnings, sizes } = checkDataDir(listFiles(dir), now);
	for (const w of warnings) console.warn(`warning: ${w}`);
	if (problems.length) {
		for (const p of problems) console.error(`HUD data problem: ${p}`);
		console.error(HINT);
		return 1;
	}
	const [fmr, safmr, hist] = DATA_NAMES.map((n) =>
		JSON.parse(readFileSync(join(dir, 'hud-fmr', n), 'utf8'))
	);
	const g = (name) => sizes[`hud-fmr/${name}`];
	const total = Object.values(sizes).reduce((a, b) => a + b, 0);
	console.log(
		`HUD data OK: FY${fmr.fiscalYear}, ${fmr.areas.length} areas, ${fmr.zipArea.length} ZIPs, safmr ${safmr.rents.length / 5} ZIPs, history ${hist.years.join(',')}; gzip fmr ${g('fmr.json')} safmr ${g('safmr.json')} history ${g('history.json')} total ${total}; fmr vs v1.3 baseline ${BASELINE_FMR_GZIP}: ${g('fmr.json') - BASELINE_FMR_GZIP}`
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
				'data-dir': { type: 'string' },
				xlsx: { type: 'string' },
				'safmr-xlsx': { type: 'string' },
				'history-xlsx': { type: 'string', multiple: true },
				'zcta-county': { type: 'string' },
				'zcta-cousub': { type: 'string' },
				fy: { type: 'string' },
				'out-dir': { type: 'string' }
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
