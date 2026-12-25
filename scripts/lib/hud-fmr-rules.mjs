// Pure rules for the HUD Fair Market Rent generator (DATA-09, D-18, D-22, D-23). No I/O and no
// clock: callers pass `now`. scripts/gen-hud-fmr.mjs is the thin CLI over this module.
//
// The refusal rules live here: omit a ZIP on any ambiguity, fail on a stale or defective file.
// The 10-digit HUD `fips` is read to join rows but is never kept or written (a 10-digit run trips
// the real-data guard's phone rule, which is never weakened).
import { gzipSync } from 'node:zlib';
import { SAMPLE_ZIP3, findProblems } from './real-data-rules.mjs';

export const GRACE_DAYS = 60;
export const COVERAGE_FLOOR = 0.65;
/** FIPS state codes of CT, ME, MA, NH, RI, VT: HUD publishes these by town, not county. */
export const NEW_ENGLAND = ['09', '23', '25', '33', '44', '50'];
/** The verified header of HUD's County Level Data workbook, sheet 1 (26-CONTEXT D-23). */
export const WORKBOOK_HEADER = [
	'stusps',
	'state',
	'hud_area_code',
	'countyname',
	'county_town_name',
	'metro',
	'hud_area_name',
	'fips',
	'pop2024',
	'fmr_0',
	'fmr_1',
	'fmr_2',
	'fmr_3',
	'fmr_4'
];
export const FMR_FILE_PATH = 'apps/web/static/data/hud-fmr/fmr.json';

const DAY_MS = 86_400_000;
const ZIP5 = /^\d{5}$/;
const isSampleZip = (zip) => SAMPLE_ZIP3.some((p) => zip.startsWith(p));

/** Federal fiscal year: 1 October starts the next one (UTC). Twin of core markets/fmr.ts. */
export const federalFiscalYear = (d) => d.getUTCFullYear() + (d.getUTCMonth() >= 9 ? 1 : 0);

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Is a file of fiscal year `fileFy` usable on `now`?
 * Fresh from the current FY on; one year behind passes with a warning until GRACE_DAYS after
 * 1 October; two behind fails; more than one ahead is an impossible typo.
 * @param {number} fileFy
 * @param {Date} now
 * @returns {{ ok: true } | { ok: true, warn: string, deadline: string } | { ok: false, reason: 'stale' | 'future' }}
 */
export function staleness(fileFy, now) {
	const cur = federalFiscalYear(now);
	if (fileFy > cur + 1) return { ok: false, reason: 'future' };
	if (fileFy >= cur) return { ok: true };
	const graceEnd = Date.UTC(cur - 1, 9, 1) + GRACE_DAYS * DAY_MS;
	return fileFy === cur - 1 && now.getTime() < graceEnd
		? { ok: true, warn: 'refresh due', deadline: isoDay(graceEnd) }
		: { ok: false, reason: 'stale' };
}

/**
 * The workbook's rows as typed records. Hard-fails on any other header, a fips that is not 10
 * digits, or a rent that is not a positive whole number (an xlsx keeps text: no left-padding).
 * @param {string[][]} rows header row first
 */
export function parseWorkbook(rows) {
	const header = rows[0] ?? [];
	// HUD renames the population column every year (pop2023, pop2024, ...): pinned by pattern.
	const headerOk = (h, i) =>
		WORKBOOK_HEADER[i] === 'pop2024' ? /^pop\d{4}$/.test(h) : h === WORKBOOK_HEADER[i];
	if (header.length !== WORKBOOK_HEADER.length || !header.every(headerOk)) {
		throw new Error(`workbook header differs from the verified layout: ${header.join(',')}`);
	}
	const out = [];
	rows.slice(1).forEach((row, i) => {
		if (row.every((c) => c === '')) return;
		const at = `workbook row ${i + 2}`;
		const [, , areaCode, , , , areaName, fips] = row;
		if (!/^\d{10}$/.test(fips ?? '')) throw new Error(`${at}: fips is not 10 digits`);
		if (!areaCode || !areaName) throw new Error(`${at}: missing HUD area code or name`);
		const rent = row.slice(9, 14).map((r) => (/^[1-9]\d*$/.test(r ?? '') ? Number(r) : NaN));
		if (rent.length !== 5 || rent.some(Number.isNaN)) {
			throw new Error(`${at}: a rent is not a positive whole number`);
		}
		out.push({
			state2: fips.slice(0, 2),
			county3: fips.slice(2, 5),
			sub5: fips.slice(5),
			areaCode,
			areaName,
			rent
		});
	});
	return out;
}

/** key -> area code, or null when HUD itself lists two areas for the key. */
function indexBy(rows, keyOf) {
	const map = new Map();
	for (const r of rows) {
		const key = keyOf(r);
		const prev = map.get(key);
		map.set(key, prev === undefined || prev === r.areaCode ? r.areaCode : null);
	}
	return map;
}

/**
 * Strict ZIP to HUD area join (D-18). A ZIP matches only when every county (every town in New
 * England, keyed state plus 5-digit subdivision code) it touches resolves to one area code.
 * Two areas is spanning; any piece HUD does not list leaves the ZIP unresolved. No first-wins,
 * no majority. Sample-prefix ZIPs appear in none of the outputs.
 * @param {{ hudRows: ReturnType<typeof parseWorkbook>, zctaCounty: {zip: string, geoid: string}[], zctaCousub: {zip: string, geoid: string}[] }} input
 */
export function joinZips({ hudRows, zctaCounty, zctaCousub }) {
	const ne = new Set(NEW_ENGLAND);
	const counties = indexBy(
		hudRows.filter((r) => !ne.has(r.state2) && r.sub5 === '99999'),
		(r) => r.state2 + r.county3
	);
	const towns = indexBy(
		hudRows.filter((r) => ne.has(r.state2) && r.sub5 !== '99999'),
		(r) => r.state2 + r.sub5
	);
	// zip -> pieces { state, code }, where code is the HUD area code or null when unresolved.
	// A New England ZIP seen only in the county file keeps an empty list and so stays unresolved.
	const pieces = new Map();
	const add = (zip, state, code) => {
		if (!ZIP5.test(zip) || isSampleZip(zip)) return;
		if (!pieces.has(zip)) pieces.set(zip, []);
		if (state !== null) pieces.get(zip).push({ state, code: code ?? null });
	};
	for (const { zip, geoid } of zctaCounty) {
		const state = geoid.slice(0, 2);
		add(zip, ne.has(state) ? null : state, counties.get(geoid));
	}
	for (const { zip, geoid } of zctaCousub) {
		const state = geoid.slice(0, 2);
		add(zip, ne.has(state) ? state : null, towns.get(state + geoid.slice(5)));
	}
	const matched = new Map();
	const spanning = new Set();
	const unresolved = new Set();
	const byState = {};
	for (const [zip, list] of pieces) {
		const codes = new Set(list.filter((p) => p.code !== null).map((p) => p.code));
		let kind;
		if (codes.size > 1) kind = 'spanning';
		else if (list.length === 0 || list.some((p) => p.code === null)) kind = 'unresolved';
		else kind = 'matched';
		if (kind === 'matched') matched.set(zip, [...codes][0]);
		else (kind === 'spanning' ? spanning : unresolved).add(zip);
		for (const state of new Set(list.map((p) => p.state))) {
			byState[state] ??= { matched: 0, spanning: 0, unresolved: 0 };
			byState[state][kind]++;
		}
	}
	const total = pieces.size;
	return {
		matched,
		spanning,
		unresolved,
		stats: {
			total,
			matched: matched.size,
			spanning: spanning.size,
			unresolved: unresolved.size,
			share: total === 0 ? 0 : matched.size / total,
			byState
		}
	};
}

/** Problems that must stop generation: overall share under the floor, a New England state at zero. */
export function coverageProblems(stats) {
	const problems = [];
	if (stats.share < COVERAGE_FLOOR) {
		problems.push(
			`matched ZIP share ${(stats.share * 100).toFixed(1)}% is below the ${COVERAGE_FLOOR * 100}% floor`
		);
	}
	for (const state of NEW_ENGLAND) {
		if ((stats.byState[state]?.matched ?? 0) === 0) {
			problems.push(`no ZIP matched in New England state ${state} (town key mismatch?)`);
		}
	}
	return problems;
}

// ---------------------------------------------------------------------------------------------
// Workbook parsers for the Small Area workbook and the prior-year county workbooks (29-01).
// ---------------------------------------------------------------------------------------------

/** The verified header of HUD's Small Area FMR workbook after whitespace is collapsed (18 names). */
export const SAFMR_HEADER = [
	'ZIP Code',
	'HUD Area Code',
	'HUD Fair Market Rent Area Name',
	...[0, 1, 2, 3, 4].flatMap((n) => [
		`SAFMR ${n}BR`,
		`SAFMR ${n}BR - 90% Payment Standard`,
		`SAFMR ${n}BR - 110% Payment Standard`
	])
];
const WHOLE = /^[1-9]\d*$/;

/**
 * The Small Area workbook as typed rows: one row per ZIP and HUD area. The 90% and 110% columns
 * are checked against the figure and then dropped (they equal Math.round(0.9x) and Math.round(1.1x)).
 * @param {string[][]} rows header row first
 * @returns {{ zip: string, areaCode: string, areaName: string, rent: number[] }[]}
 */
export function parseSafmrWorkbook(rows) {
	// HUD's header cells hold line breaks: collapse whitespace before the pin.
	const header = (rows[0] ?? []).map((h) => h.replace(/\s+/g, ' ').trim());
	if (header.length !== SAFMR_HEADER.length || SAFMR_HEADER.some((h, i) => header[i] !== h)) {
		throw new Error(`workbook header differs from the verified layout: ${header.join(',')}`);
	}
	const out = [];
	rows.slice(1).forEach((row, i) => {
		if (row.every((c) => c === '')) return;
		const at = `workbook row ${i + 2}`;
		const [zip, areaCode, areaName] = row;
		if (!ZIP5.test(zip ?? '')) throw new Error(`${at}: ZIP is not 5 digits`);
		if (!areaCode || !areaName) throw new Error(`${at}: missing HUD area code or name`);
		const rent = [];
		for (let b = 0; b < 5; b++) {
			const [x, lo, hi] = row.slice(3 + 3 * b, 6 + 3 * b);
			if (![x, lo, hi].every((c) => WHOLE.test(c ?? ''))) {
				throw new Error(`${at}: a rent is not a positive whole number`);
			}
			if (
				Number(lo) !== Math.round(0.9 * Number(x)) ||
				Number(hi) !== Math.round(1.1 * Number(x))
			) {
				throw new Error(`${at}: ${b}BR 90% or 110% column is not the rounded 0.9x or 1.1x`);
			}
			rent.push(Number(x));
		}
		out.push({ zip, areaCode, areaName, rent });
	});
	return out;
}

/**
 * A prior-year county workbook read by column NAME (FY23 reorders the columns and every year
 * renames popYYYY). The fips is returned as a string only so the caller can compare county or
 * town sets; it is never written anywhere.
 * @param {string[][]} rows header row first
 * @param {number} fy fiscal year, for messages
 * @returns {{ code: string, name: string, rent: number[], fips: string }[]}
 */
export function parsePriorYearWorkbook(rows, fy) {
	const header = (rows[0] ?? []).map((h) => h.trim());
	const need = [
		'hud_area_code',
		'hud_area_name',
		'fips',
		'fmr_0',
		'fmr_1',
		'fmr_2',
		'fmr_3',
		'fmr_4'
	];
	const col = Object.fromEntries(need.map((n) => [n, header.indexOf(n)]));
	for (const n of need) if (col[n] < 0) throw new Error(`FY${fy}: missing column ${n}`);
	const out = [];
	rows.slice(1).forEach((row, i) => {
		if (row.every((c) => c === '')) return;
		const at = `workbook row ${i + 2}`;
		const code = row[col.hud_area_code];
		const name = row[col.hud_area_name];
		const fips = row[col.fips];
		if (!/^\d{10}$/.test(fips ?? '')) throw new Error(`${at}: fips is not 10 digits`);
		if (!code || !name) throw new Error(`${at}: missing HUD area code or name`);
		const rent = [0, 1, 2, 3, 4].map((b) => {
			const r = row[col[`fmr_${b}`]];
			return WHOLE.test(r ?? '') ? Number(r) : NaN;
		});
		if (rent.some(Number.isNaN)) throw new Error(`${at}: a rent is not a positive whole number`);
		out.push({ code, name, rent, fips });
	});
	return out;
}

/** area code -> sorted unique 10-digit fips of the current workbook (for the county/town set, D-23). */
export function fipsByCode(hudRows) {
	const sets = new Map();
	for (const r of hudRows) {
		if (!sets.has(r.areaCode)) sets.set(r.areaCode, new Set());
		sets.get(r.areaCode).add(r.state2 + r.county3 + r.sub5);
	}
	return new Map([...sets].map(([code, s]) => [code, [...s].sort()]));
}

/** Area codes that have at least one Small Area row (the rest are `noSmall`, D-16). */
export const safmrAreaCodes = (safmrRows) => new Set(safmrRows.map((r) => r.areaCode));

// ---------------------------------------------------------------------------------------------
// Shared encoding helpers.
// ---------------------------------------------------------------------------------------------

export const SAFMR_FILE_PATH = 'apps/web/static/data/hud-fmr/safmr.json';
export const HISTORY_FILE_PATH = 'apps/web/static/data/hud-fmr/history.json';

const zipStr = (n) => String(n).padStart(5, '0');
const toDeltas = (nums) => nums.map((n, i) => (i === 0 ? n : n - nums[i - 1]));
const fromDeltas = (list) => {
	let acc = 0;
	return list.map((d) => (acc += d));
};
const j = JSON.stringify;
const isRentList = (r) => r.length === 5 && r.every((n) => Number.isInteger(n) && n > 0);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ints = (a) => Array.isArray(a) && a.every((n) => Number.isInteger(n));

/** `"key": [..],` as one comma-separated JSON list line (D-27: never a joined digit string). */
const listLine = (key, list, last = false) => `  ${j(key)}: ${j(list)}${last ? '' : ','}`;

/** Text rules every file shares, then JSON.parse. Returns the root object or null. */
function openFile(path, text, problems) {
	if (/\d{10,}/.test(text)) problems.push('file holds a run of 10 or more digits (fips?)');
	problems.push(...findProblems(path, text));
	let d;
	try {
		d = JSON.parse(text);
	} catch {
		problems.push('file is not valid JSON');
		return null;
	}
	if (!isObject(d)) {
		problems.push('file root is not an object');
		return null;
	}
	return d;
}

const fiscalYearOf = (d, problems) => {
	const fy = Number.isInteger(d.fiscalYear) && d.fiscalYear >= 2000 ? d.fiscalYear : null;
	if (fy === null) problems.push('fiscalYear is missing or not an integer');
	return fy;
};

const stringFields = (d, keys, problems) => {
	for (const key of keys) {
		if (typeof d[key] !== 'string' || !d[key]) problems.push(`${key} is missing or not a string`);
	}
};

/** The fiscal year in a workbook name: FY27 or fy2027. The year must end at a non-digit, so FY2026 is never read as FY20. */
export const nameFiscalYear = (name) => {
	const m = /FY(\d{4}|\d{2})(?!\d)/i.exec(name);
	if (!m) return null;
	return m[1].length === 4 ? Number(m[1]) : 2000 + Number(m[1]);
};

const workbookFy = (d, fy, problems) => {
	const workbook = d.source?.workbook;
	const wbFy = typeof workbook === 'string' ? nameFiscalYear(workbook) : null;
	if (wbFy === null) problems.push('source.workbook does not name a fiscal year');
	else if (fy !== null && wbFy !== fy) {
		problems.push(`source.workbook is FY${wbFy} but fiscalYear is ${fy}`);
	}
};

/** Staleness for one file: pushes a problem or returns the warning text (D-09, one rule for all). */
function freshness(fy, now, problems) {
	if (fy === null) return null;
	const s = staleness(fy, now);
	if (!s.ok) {
		problems.push(
			s.reason === 'stale'
				? `FY${fy} data is stale: refresh it (docs/HUD-FMR-REFRESH.md)`
				: `FY${fy} is more than one year ahead of ${isoDay(now.getTime())}`
		);
		return null;
	}
	return s.warn
		? `FY${federalFiscalYear(now)} is in effect and the file is FY${fy}; refresh before ${s.deadline}, when this check starts failing`
		: null;
}

/**
 * A delta-encoded ascending list (first value absolute, then positive steps). Pushes ONE problem
 * and returns null when it is malformed; otherwise the absolute numbers.
 */
function readDeltaList(list, name, max, problems) {
	if (!Array.isArray(list)) {
		problems.push(`${name} is not an array`);
		return null;
	}
	if (!ints(list)) {
		problems.push(`${name} holds an entry that is not a whole number`);
		return null;
	}
	const abs = fromDeltas(list);
	for (let i = 0; i < list.length; i++) {
		if (i > 0 && list[i] < 1) {
			problems.push(`${name} is not strictly ascending at entry ${i}`);
			return null;
		}
		if (abs[i] < 0 || abs[i] > max) {
			problems.push(`${name} entry ${i} is out of range`);
			return null;
		}
	}
	return abs;
}

const sampleZipProblems = (name, abs, problems) => {
	for (const n of abs) {
		if (isSampleZip(zipStr(n))) problems.push(`${name} holds sample-prefix ZIP ${zipStr(n)}`);
	}
};

// ---------------------------------------------------------------------------------------------
// fmr.json version 2.
// ---------------------------------------------------------------------------------------------

/**
 * The file object: only areas a matched ZIP uses, ZIPs ascending as deltas, spanning ZIPs apart.
 * Rents and names are HUD's, unchanged. `smallCodes` is the set of area codes with Small Area
 * rows; the others are listed in `noSmall` (D-16). No digests and no fips (see the header comment).
 */
export function buildFmrObject({
	fiscalYear,
	effective,
	workbookName,
	censusUrls,
	notice,
	hudRows,
	matched,
	spanning,
	smallCodes
}) {
	if (!(smallCodes instanceof Set)) throw new Error('buildFmrObject needs smallCodes (a Set)');
	const byCode = new Map();
	for (const r of hudRows) {
		const prev = byCode.get(r.areaCode);
		if (prev && (prev.name !== r.areaName || prev.rent.join() !== r.rent.join())) {
			throw new Error(`HUD area ${r.areaCode} has conflicting names or rents across rows`);
		}
		byCode.set(r.areaCode, { code: r.areaCode, name: r.areaName, rent: r.rent });
	}
	const used = [...new Set(matched.values())].sort();
	const index = new Map(used.map((code, i) => [code, i]));
	const zips = [...matched.keys()].sort();
	return {
		schema: 'tran-hud-fmr',
		version: 2,
		fiscalYear,
		effective,
		source: {
			workbook: workbookName,
			zctaCounty: censusUrls.zctaCounty,
			zctaCousub: censusUrls.zctaCousub
		},
		notice,
		areas: used.map((code) => {
			const a = byCode.get(code);
			return [a.code, a.name, ...a.rent];
		}),
		zips: toDeltas(zips.map(Number)),
		zipArea: zips.map((z) => index.get(matched.get(z))),
		spanZips: toDeltas([...spanning].sort().map(Number)),
		noSmall: used.flatMap((code, i) => (smallCodes.has(code) ? [] : [i]))
	};
}

/** Stable text: one area per line, every list on one comma-separated line, trailing newline. Never run through Prettier. */
export function renderFmr(obj) {
	const lines = ['{'];
	lines.push(`  "schema": ${j(obj.schema)},`, `  "version": ${j(obj.version)},`);
	lines.push(`  "fiscalYear": ${j(obj.fiscalYear)},`, `  "effective": ${j(obj.effective)},`);
	lines.push(`  "source": ${j(obj.source)},`, `  "notice": ${j(obj.notice)},`);
	lines.push(
		obj.areas.length ? '  "areas": [' : '  "areas": [],',
		...(obj.areas.length ? [obj.areas.map((a) => `    ${j(a)}`).join(',\n'), '  ],'] : [])
	);
	lines.push(listLine('zips', obj.zips), listLine('zipArea', obj.zipArea));
	lines.push(listLine('spanZips', obj.spanZips), listLine('noSmall', obj.noSmall, true), '}', '');
	return lines.join('\n');
}

/** Expanded view of a version 2 fmr object: ZIPs as 5-digit strings, areas as records. */
export function decodeFmr(obj) {
	return {
		fiscalYear: obj.fiscalYear,
		areas: obj.areas.map(([code, name, ...rent]) => ({ code, name, rent })),
		zips: fromDeltas(obj.zips).map(zipStr),
		zipArea: [...obj.zipArea],
		spanZips: fromDeltas(obj.spanZips).map(zipStr),
		noSmall: [...obj.noSmall]
	};
}

/**
 * Integrity and freshness of a generated fmr.json text. `now` is injected.
 * @param {string} text
 * @param {Date} now
 * @returns {{ problems: string[], warning: string | null, fiscalYear: number | null }}
 */
export function checkFmrFile(text, now) {
	const problems = [];
	const d = openFile(FMR_FILE_PATH, text, problems);
	if (!d) return { problems, warning: null, fiscalYear: null };
	const fy = fiscalYearOf(d, problems);

	// Same gate as parseHudFmr in apps/web/src/lib/data/hud/load.ts: a file it rejects must fail here.
	if (d.schema !== 'tran-hud-fmr') problems.push('schema is not "tran-hud-fmr"');
	if (d.version !== 2) problems.push('version is not 2');
	stringFields(d, ['effective', 'notice'], problems);

	const areas = Array.isArray(d.areas) ? d.areas : [];
	if (!Array.isArray(d.areas)) problems.push('areas is not an array');
	else if (!areas.length) problems.push('areas is empty');
	areas.forEach((a, i) => {
		if (!Array.isArray(a) || a.length !== 7) {
			problems.push(`area ${i} is not [code, name, 5 rents]`);
			return;
		}
		if (typeof a[0] !== 'string' || !a[0] || typeof a[1] !== 'string' || !a[1]) {
			problems.push(`area ${i} has no code or name`);
		}
		if (!isRentList(a.slice(2))) problems.push(`area ${i} rent is not 5 positive whole dollars`);
	});

	const zips = readDeltaList(d.zips, 'zips', 99999, problems);
	if (zips) {
		if (!zips.length) problems.push('zips is empty');
		sampleZipProblems('zips', zips, problems);
	}
	const used = new Set();
	if (!Array.isArray(d.zipArea) || !ints(d.zipArea))
		problems.push('zipArea is not a list of whole numbers');
	else {
		if (zips && d.zipArea.length !== zips.length)
			problems.push('zipArea and zips differ in length');
		d.zipArea.forEach((idx, i) => {
			if (idx < 0 || idx >= areas.length) {
				problems.push(`zipArea entry ${i} points at area index ${idx}, out of range`);
			} else used.add(idx);
		});
	}
	// Only judged when zipArea itself is well formed: a broken list says nothing about use.
	if (ints(d.zipArea)) {
		areas.forEach((a, i) => {
			if (!used.has(i))
				problems.push(`area ${i} (${Array.isArray(a) ? a[0] : a}) is referenced by no ZIP`);
		});
	}

	const span = readDeltaList(d.spanZips, 'spanZips', 99999, problems);
	if (span) {
		sampleZipProblems('spanZips', span, problems);
		const inZips = new Set(zips ?? []);
		for (const n of span)
			if (inZips.has(n)) problems.push(`ZIP ${zipStr(n)} is in both zips and spanZips`);
	}

	if (!Array.isArray(d.noSmall) || !ints(d.noSmall))
		problems.push('noSmall is not a list of whole numbers');
	else if (
		d.noSmall.some((n, i) => n < 0 || n >= areas.length || (i > 0 && n <= d.noSmall[i - 1]))
	) {
		problems.push('noSmall is not ascending area indices in range');
	}

	workbookFy(d, fy, problems);
	for (const key of ['zctaCounty', 'zctaCousub']) {
		if (typeof d.source?.[key] !== 'string' || !d.source[key].startsWith('https://')) {
			problems.push(`source.${key} is not an https URL`);
		}
	}
	return { problems, warning: freshness(fy, now, problems), fiscalYear: fy };
}

// ---------------------------------------------------------------------------------------------
// safmr.json version 1.
// ---------------------------------------------------------------------------------------------

/**
 * Small Area figures per ZIP as successive-bedroom differences (0BR absolute, then each bedroom
 * minus the previous, D-22). Rows of one ZIP (one per HUD area) must agree; a ZIP under more than
 * one area is listed in `multi` (D-24). Sample-prefix ZIPs are left out.
 * @param {ReturnType<typeof parseSafmrWorkbook>} rows
 */
export function buildSafmrObject(rows, { fiscalYear, effective, workbookName, notice }) {
	const byZip = new Map();
	for (const r of rows) {
		if (isSampleZip(r.zip)) continue;
		const e = byZip.get(r.zip);
		if (!e) byZip.set(r.zip, { rent: r.rent, codes: new Set([r.areaCode]) });
		else {
			if (e.rent.join() !== r.rent.join()) {
				throw new Error(`SAFMR ZIP ${r.zip} has rows with different figures`);
			}
			e.codes.add(r.areaCode);
		}
	}
	const zips = [...byZip.keys()].sort();
	const rents = [];
	const multi = [];
	zips.forEach((zip, i) => {
		const { rent, codes } = byZip.get(zip);
		rent.forEach((v, b) => {
			const step = b === 0 ? v : v - rent[b - 1];
			if (step < 0) throw new Error(`SAFMR ZIP ${zip}: ${b}BR is below ${b - 1}BR`);
			rents.push(step);
		});
		if (codes.size > 1) multi.push(i);
	});
	return {
		schema: 'tran-hud-safmr',
		version: 1,
		fiscalYear,
		effective,
		source: { workbook: workbookName },
		notice,
		zips: toDeltas(zips.map(Number)),
		rents,
		multi: toDeltas(multi)
	};
}

/** Stable text for safmr.json: scalars first, then one comma-separated line per list. */
export function renderSafmr(obj) {
	return [
		'{',
		`  "schema": ${j(obj.schema)},`,
		`  "version": ${j(obj.version)},`,
		`  "fiscalYear": ${j(obj.fiscalYear)},`,
		`  "effective": ${j(obj.effective)},`,
		`  "source": ${j(obj.source)},`,
		`  "notice": ${j(obj.notice)},`,
		listLine('zips', obj.zips),
		listLine('rents', obj.rents),
		listLine('multi', obj.multi, true),
		'}',
		''
	].join('\n');
}

/** Expanded view of a safmr object: ZIP strings, absolute rent per bedroom, ZIPs under several areas. */
export function decodeSafmr(obj) {
	const zips = fromDeltas(obj.zips).map(zipStr);
	const rents = zips.map((_, i) => fromDeltas(obj.rents.slice(i * 5, i * 5 + 5)));
	return {
		fiscalYear: obj.fiscalYear,
		zips,
		rents,
		multi: fromDeltas(obj.multi).map((i) => zips[i])
	};
}

/**
 * Integrity and freshness of a generated safmr.json text.
 * @returns {{ problems: string[], warning: string | null, fiscalYear: number | null }}
 */
export function checkSafmrFile(text, now) {
	const problems = [];
	const d = openFile(SAFMR_FILE_PATH, text, problems);
	if (!d) return { problems, warning: null, fiscalYear: null };
	const fy = fiscalYearOf(d, problems);

	// Same gate as parseHudSafmr in apps/web/src/lib/data/hud/loadSafmr.ts: a file it rejects must fail here.
	if (d.schema !== 'tran-hud-safmr') problems.push('schema is not "tran-hud-safmr"');
	if (d.version !== 1) problems.push('version is not 1');
	stringFields(d, ['effective', 'notice'], problems);

	const zips = readDeltaList(d.zips, 'zips', 99999, problems);
	if (zips) {
		if (!zips.length) problems.push('zips is empty');
		sampleZipProblems('zips', zips, problems);
	}
	if (!Array.isArray(d.rents) || !ints(d.rents))
		problems.push('rents is not a list of whole numbers');
	else if (zips) {
		if (d.rents.length !== zips.length * 5) problems.push('rents is not 5 numbers per ZIP');
		else {
			for (let i = 0; i < d.rents.length; i++) {
				if (d.rents[i] < (i % 5 === 0 ? 1 : 0)) {
					problems.push(
						`rents entry ${i} (ZIP ${zipStr(zips[Math.floor(i / 5)])}) is out of range`
					);
					break;
				}
			}
		}
	}
	if (zips) readDeltaList(d.multi, 'multi', Math.max(zips.length - 1, 0), problems);

	if (!isObject(d.source)) problems.push('source is not an object');
	workbookFy(d, fy, problems);
	return { problems, warning: freshness(fy, now, problems), fiscalYear: fy };
}

// ---------------------------------------------------------------------------------------------
// history.json version 1.
// ---------------------------------------------------------------------------------------------

const MAX_YEARS = 5;
const GAP = [0, 0, 0, 0, 0];
const sameSet = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * First build of the history (bootstrap). A past year counts for an area only when the HUD area
 * code, the area name AND the county/town set all equal today's (D-12, D-23); otherwise the area
 * has a gap (five zeros) for that year, never a figure from a differently drawn area.
 * @param {ReturnType<typeof buildFmrObject>} fmr the new fmr.json object
 * @param {{ fy: number, entries: ReturnType<typeof parsePriorYearWorkbook> }[]} yearsRead
 * @param {number} newFiscalYear
 * @param {Map<string, string[]>} currentFips from fipsByCode(hudRows)
 */
export function buildHistory(fmr, yearsRead, newFiscalYear, currentFips) {
	const past = [...yearsRead].sort((a, b) => a.fy - b.fy);
	if (past.some((y, i) => y.fy >= newFiscalYear || (i > 0 && y.fy === past[i - 1].fy))) {
		throw new Error('history years must be distinct and earlier than the new fiscal year');
	}
	if (past.length >= MAX_YEARS) throw new Error(`history holds at most ${MAX_YEARS} years`);
	const areas = decodeFmr(fmr).areas;
	const gapCounts = {};
	const perYear = past.map(({ fy, entries }) => {
		const byCode = new Map();
		for (const e of entries) {
			const cur = byCode.get(e.code);
			if (!cur)
				byCode.set(e.code, { name: e.name, rent: e.rent, fips: new Set([e.fips]), bad: false });
			else {
				cur.fips.add(e.fips);
				if (cur.name !== e.name || cur.rent.join() !== e.rent.join()) cur.bad = true;
			}
		}
		gapCounts[fy] = { codeNameGap: 0, drawnGap: 0 };
		return areas.map((a) => {
			const p = byCode.get(a.code);
			if (!p || p.name !== a.name || p.bad) {
				gapCounts[fy].codeNameGap++;
				return GAP;
			}
			if (!sameSet([...p.fips].sort(), currentFips.get(a.code) ?? [])) {
				gapCounts[fy].drawnGap++;
				return GAP;
			}
			return p.rent;
		});
	});
	const rents = areas.flatMap((a, i) => [...perYear.map((y) => y[i]), a.rent].flat());
	return {
		object: {
			schema: 'tran-hud-history',
			version: 1,
			fiscalYear: newFiscalYear,
			effective: fmr.effective,
			notice: fmr.notice,
			years: [...past.map((y) => y.fy), newFiscalYear],
			codes: areas.map((a) => a.code),
			rents
		},
		gapCounts
	};
}

/**
 * The yearly roll: carry every stored year for an area whose code, name and matched ZIP set equal
 * the ones in the fmr.json being replaced (the ZIP set stands in for the county/town set, D-23);
 * any other area restarts with gaps. Appends the new year and drops the oldest beyond five (D-05).
 * Throws, so the caller writes nothing, when the old files disagree.
 */
export function rollHistory({ oldFmr, oldHistory, newFmr }) {
	if (oldFmr.fiscalYear !== oldHistory.fiscalYear) {
		throw new Error('old fmr.json and old history.json are different fiscal years');
	}
	const oldDec = decodeFmr(oldFmr);
	if (
		!sameSet(
			oldDec.areas.map((a) => a.code),
			oldHistory.codes
		)
	) {
		throw new Error('old fmr.json and old history.json list different area codes');
	}
	if (newFmr.fiscalYear <= oldFmr.fiscalYear) {
		throw new Error('the new fiscal year must be later than the one on file');
	}
	const zipSets = (dec) => {
		const sets = dec.areas.map(() => []);
		dec.zips.forEach((z, i) => sets[dec.zipArea[i]].push(z));
		return sets;
	};
	const oldSets = zipSets(oldDec);
	const newDec = decodeFmr(newFmr);
	const newSets = zipSets(newDec);
	const oldYears = oldHistory.years;
	const years = [...oldYears, newFmr.fiscalYear];
	const drop = Math.max(0, years.length - MAX_YEARS);
	const rents = [];
	newDec.areas.forEach((a, i) => {
		const k = oldDec.areas.findIndex((o) => o.code === a.code);
		const same = k >= 0 && oldDec.areas[k].name === a.name && sameSet(oldSets[k], newSets[i]);
		oldYears.forEach((_, y) => {
			if (y < drop) return;
			const from = (k * oldYears.length + y) * 5;
			rents.push(...(same ? oldHistory.rents.slice(from, from + 5) : GAP));
		});
		rents.push(...a.rent);
	});
	return {
		schema: 'tran-hud-history',
		version: 1,
		fiscalYear: newFmr.fiscalYear,
		effective: newFmr.effective,
		notice: newFmr.notice,
		years: years.slice(drop),
		codes: newDec.areas.map((a) => a.code),
		rents
	};
}

/** Stable text for history.json: scalars first, then one comma-separated line per list. */
export function renderHistory(obj) {
	return [
		'{',
		`  "schema": ${j(obj.schema)},`,
		`  "version": ${j(obj.version)},`,
		`  "fiscalYear": ${j(obj.fiscalYear)},`,
		`  "effective": ${j(obj.effective)},`,
		`  "notice": ${j(obj.notice)},`,
		listLine('years', obj.years),
		listLine('codes', obj.codes),
		listLine('rents', obj.rents, true),
		'}',
		''
	].join('\n');
}

/**
 * Integrity and freshness of a generated history.json text.
 * @returns {{ problems: string[], warning: string | null, fiscalYear: number | null }}
 */
export function checkHistoryFile(text, now) {
	const problems = [];
	const d = openFile(HISTORY_FILE_PATH, text, problems);
	if (!d) return { problems, warning: null, fiscalYear: null };
	const fy = fiscalYearOf(d, problems);

	// Same gate as parseHudHistory in apps/web/src/lib/data/hud/loadHistory.ts: a file it rejects must fail here.
	if (d.schema !== 'tran-hud-history') problems.push('schema is not "tran-hud-history"');
	if (d.version !== 1) problems.push('version is not 1');
	stringFields(d, ['effective', 'notice'], problems);

	const years = Array.isArray(d.years) && ints(d.years) ? d.years : null;
	if (!years) problems.push('years is not a list of whole numbers');
	else {
		if (!years.length || years.length > MAX_YEARS)
			problems.push(`years holds 1 to ${MAX_YEARS} years`);
		if (years.some((y, i) => i > 0 && y <= years[i - 1])) problems.push('years is not ascending');
		if (fy !== null && years.at(-1) !== fy) problems.push('years does not end at fiscalYear');
	}
	const codes = Array.isArray(d.codes) ? d.codes : null;
	if (!codes) problems.push('codes is not an array');
	else {
		if (!codes.length) problems.push('codes is empty');
		if (codes.some((c) => typeof c !== 'string' || !c))
			problems.push('codes holds a non-string entry');
		if (new Set(codes).size !== codes.length) problems.push('codes holds a duplicate');
	}
	if (!Array.isArray(d.rents) || !ints(d.rents))
		problems.push('rents is not a list of whole numbers');
	else if (years && codes) {
		if (d.rents.length !== codes.length * years.length * 5) {
			problems.push('rents is not 5 numbers per area and year');
		} else {
			for (let t = 0; t < d.rents.length; t += 5) {
				const tuple = d.rents.slice(t, t + 5);
				const zeros = tuple.filter((n) => n === 0).length;
				if (tuple.some((n) => n < 0) || (zeros !== 0 && zeros !== 5)) {
					problems.push(`rents tuple ${t / 5} is neither a gap nor 5 positive dollars`);
					break;
				}
			}
		}
	}
	return { problems, warning: freshness(fy, now, problems), fiscalYear: fy };
}

// ---------------------------------------------------------------------------------------------
// The size / stale / unlisted / same-year gate for apps/web/static/data (D-06, D-08, D-09, D-26).
// ---------------------------------------------------------------------------------------------

// Gzip level 9, 1 KB = 1,000 bytes. Limits per D-06 and D-26, set above the measured
// 88,444 / 172,785 / 102,918 bytes with a small margin.
export const DATA_LIMITS = {
	'hud-fmr/fmr.json': 100_000,
	'hud-fmr/safmr.json': 400_000,
	'hud-fmr/history.json': 120_000
};
export const TOTAL_LIMIT = 450_000;

export const gzLen = (buf) => gzipSync(buf, { level: 9 }).length;

const CHECKERS = {
	'hud-fmr/fmr.json': checkFmrFile,
	'hud-fmr/safmr.json': checkSafmrFile,
	'hud-fmr/history.json': checkHistoryFile
};

/**
 * Every rule over the data directory, collected (a broken or missing file never hides the others).
 * @param {{ path: string, buf: Buffer }[]} entries path is relative, posix, under data/
 * @param {Date} now
 * @returns {{ problems: string[], warnings: string[], sizes: Record<string, number> }}
 */
export function checkDataDir(entries, now) {
	const problems = [];
	const warnings = [];
	const sizes = {};
	const byPath = new Map(entries.map((e) => [e.path, e]));
	let total = 0;
	for (const { path, buf } of entries) {
		sizes[path] = gzLen(buf);
		total += sizes[path];
		if (!Object.hasOwn(DATA_LIMITS, path))
			problems.push(`${path}: unlisted data file (add it to DATA_LIMITS or remove it)`);
		else if (sizes[path] > DATA_LIMITS[path]) {
			problems.push(
				`${path}: gzip size ${sizes[path]} bytes is over the limit ${DATA_LIMITS[path]} bytes`
			);
		}
	}
	if (total > TOTAL_LIMIT)
		problems.push(
			`data directory: gzip total ${total} bytes is over the limit ${TOTAL_LIMIT} bytes`
		);

	const years = new Map();
	const parsed = {};
	for (const path of Object.keys(DATA_LIMITS)) {
		const e = byPath.get(path);
		if (!e) {
			problems.push(`${path}: file is missing`);
			continue;
		}
		const text = e.buf.toString('utf8');
		const r = CHECKERS[path](text, now);
		problems.push(...r.problems.map((p) => `${path}: ${p}`));
		if (r.warning) warnings.push(`${path}: ${r.warning}`);
		if (r.fiscalYear !== null) years.set(path, r.fiscalYear);
		try {
			parsed[path] = JSON.parse(text);
		} catch {
			/* the checker already reported it */
		}
	}
	if (new Set(years.values()).size > 1) {
		problems.push(
			`data files carry different fiscal years: ${[...years].map(([p, y]) => `${p} FY${y}`).join(', ')}`
		);
	}

	const fmr = parsed['hud-fmr/fmr.json'];
	const hist = parsed['hud-fmr/history.json'];
	const fmrOk = Array.isArray(fmr?.areas) && fmr.areas.every((a) => Array.isArray(a));
	const histOk =
		Array.isArray(hist?.codes) && Array.isArray(hist?.years) && Array.isArray(hist?.rents);
	if (fmrOk && histOk) {
		if (
			!sameSet(
				fmr.areas.map((a) => a[0]),
				hist.codes
			)
		) {
			problems.push('history.json codes are not the fmr.json area codes in the same order');
		} else if (hist.rents.length === hist.codes.length * hist.years.length * 5) {
			const Y = hist.years.length;
			fmr.areas.forEach((a, i) => {
				const last = hist.rents.slice((i * Y + Y - 1) * 5, (i * Y + Y) * 5);
				if (last.some((n) => n !== 0) && last.join() !== a.slice(2).join()) {
					problems.push(`history.json last year differs from fmr.json for area ${a[0]}`);
				}
			});
		}
	}

	// A ZIP whose area is flagged noSmall must have no Small Area row, or needsSafmr (core
	// markets/fmr.ts) hides its figure. If this fires, drop that area from noSmall in buildFmrObject.
	const safmr = parsed['hud-fmr/safmr.json'];
	if ([fmr?.zips, fmr?.zipArea, fmr?.noSmall, safmr?.zips].every(ints)) {
		const small = new Set(fromDeltas(safmr.zips));
		const flagged = new Set(fmr.noSmall);
		fromDeltas(fmr.zips).forEach((z, i) => {
			if (flagged.has(fmr.zipArea[i]) && small.has(z)) {
				problems.push(`ZIP ${zipStr(z)} is in a noSmall area but has a Small Area row`);
			}
		});
	}
	return { problems, warnings, sizes };
}
