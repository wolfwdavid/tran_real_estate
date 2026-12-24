// Pure rules for the HUD Fair Market Rent generator (DATA-09, D-18, D-22, D-23). No I/O and no
// clock: callers pass `now`. scripts/gen-hud-fmr.mjs is the thin CLI over this module.
//
// The refusal rules live here: omit a ZIP on any ambiguity, fail on a stale or defective file.
// The 10-digit HUD `fips` is read to join rows but is never kept or written (a 10-digit run trips
// the real-data guard's phone rule, which is never weakened).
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
	if (header.length !== WORKBOOK_HEADER.length || WORKBOOK_HEADER.some((h, i) => header[i] !== h)) {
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

/**
 * The file object: only areas a matched ZIP uses, ZIPs sorted, spanning ZIPs listed apart.
 * Rents and names are HUD's, unchanged. No digests and no fips (see the header comment).
 */
export function buildFmrObject({
	fiscalYear,
	effective,
	workbookName,
	censusUrls,
	notice,
	hudRows,
	matched,
	spanning
}) {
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
	const zips = {};
	for (const zip of [...matched.keys()].sort()) zips[zip] = index.get(matched.get(zip));
	return {
		schema: 'tran-hud-fmr',
		version: 1,
		fiscalYear,
		effective,
		source: {
			workbook: workbookName,
			zctaCounty: censusUrls.zctaCounty,
			zctaCousub: censusUrls.zctaCousub
		},
		notice,
		areas: used.map((code) => byCode.get(code)),
		zips,
		spanZips: [...spanning].sort()
	};
}

/** Stable text: one area per line, one ZIP per line, sorted, trailing newline. Never run through Prettier. */
export function renderFmr(obj) {
	const j = JSON.stringify;
	const lines = ['{'];
	lines.push(`  "schema": ${j(obj.schema)},`, `  "version": ${j(obj.version)},`);
	lines.push(`  "fiscalYear": ${j(obj.fiscalYear)},`, `  "effective": ${j(obj.effective)},`);
	lines.push(`  "source": ${j(obj.source)},`, `  "notice": ${j(obj.notice)},`);
	lines.push('  "areas": [', obj.areas.map((a) => `    ${j(a)}`).join(',\n'), '  ],');
	lines.push(
		'  "zips": {',
		// Sorted explicitly: integer-like keys ("30001") otherwise jump ahead of "02001" in an object.
		Object.keys(obj.zips)
			.sort()
			.map((z) => `    ${j(z)}: ${obj.zips[z]}`)
			.join(',\n'),
		'  },'
	);
	lines.push('  "spanZips": [', obj.spanZips.map((z) => `    ${j(z)}`).join(',\n'), '  ]', '}', '');
	return lines
		.join('\n')
		.replace(/\[\n\n {2}\]/g, '[]')
		.replace(/\{\n\n {2}\}/g, '{}');
}

const isRentList = (r) =>
	Array.isArray(r) && r.length === 5 && r.every((n) => Number.isInteger(n) && n > 0);

/**
 * Integrity and freshness of a generated file's text. `now` is injected.
 * @param {string} text
 * @param {Date} now
 * @returns {{ problems: string[], warning: string | null, fiscalYear: number | null }}
 */
export function checkFmrFile(text, now) {
	const problems = [];
	let warning = null;
	// Raw-text rules first: JSON.parse keeps the last of two equal keys and hides the first.
	const seen = new Set();
	for (const [, zip] of text.matchAll(/"(\d{5})"\s*:/g)) {
		if (seen.has(zip)) problems.push(`ZIP ${zip} appears twice in zips`);
		seen.add(zip);
	}
	if (/\d{10,}/.test(text)) problems.push('file holds a run of 10 or more digits (fips?)');
	problems.push(...findProblems(FMR_FILE_PATH, text));

	let d;
	try {
		d = JSON.parse(text);
	} catch {
		return { problems: [...problems, 'file is not valid JSON'], warning, fiscalYear: null };
	}
	if (d === null || typeof d !== 'object' || Array.isArray(d)) {
		return { problems: [...problems, 'file root is not an object'], warning, fiscalYear: null };
	}
	const fy = Number.isInteger(d.fiscalYear) && d.fiscalYear >= 2000 ? d.fiscalYear : null;
	if (fy === null) problems.push('fiscalYear is missing or not an integer');

	// Same gate as parseHudFmr in apps/web/src/lib/data/hud/load.ts: a file it rejects must fail here.
	if (d.schema !== 'tran-hud-fmr') problems.push('schema is not "tran-hud-fmr"');
	if (d.version !== 1) problems.push('version is not 1');
	for (const key of ['effective', 'notice']) {
		if (typeof d[key] !== 'string' || !d[key]) problems.push(`${key} is missing or not a string`);
	}

	const areas = Array.isArray(d.areas) ? d.areas : [];
	if (!Array.isArray(d.areas)) problems.push('areas is not an array');
	else if (!areas.length) problems.push('areas is empty');
	areas.forEach((a, i) => {
		if (!a || typeof a.code !== 'string' || !a.code || typeof a.name !== 'string' || !a.name) {
			problems.push(`area ${i} has no code or name`);
		}
		if (!isRentList(a?.rent)) problems.push(`area ${i} rent is not 5 positive whole dollars`);
	});

	const used = new Set();
	const zips = d.zips && typeof d.zips === 'object' && !Array.isArray(d.zips) ? d.zips : null;
	if (!zips) problems.push('zips is not an object');
	else if (!Object.keys(zips).length) problems.push('zips is empty');
	for (const [zip, idx] of Object.entries(zips ?? {})) {
		if (!ZIP5.test(zip)) problems.push(`zips key ${zip} is not a 5-digit ZIP`);
		else if (isSampleZip(zip)) problems.push(`zips holds sample-prefix ZIP ${zip}`);
		if (!Number.isInteger(idx) || idx < 0 || idx >= areas.length) {
			problems.push(`zips ${zip} points at area index ${idx}, out of range`);
		} else used.add(idx);
	}
	areas.forEach((a, i) => {
		if (!used.has(i)) problems.push(`area ${i} (${a?.code}) is referenced by no ZIP`);
	});

	const span = Array.isArray(d.spanZips) ? d.spanZips : [];
	if (!Array.isArray(d.spanZips)) problems.push('spanZips is not an array');
	const spanSeen = new Set();
	for (const zip of span) {
		if (typeof zip !== 'string' || !ZIP5.test(zip)) {
			problems.push(`spanZips entry ${zip} is not a 5-digit ZIP`);
			continue;
		}
		if (spanSeen.has(zip)) problems.push(`spanZips lists ${zip} twice`);
		spanSeen.add(zip);
		if (isSampleZip(zip)) problems.push(`spanZips holds sample-prefix ZIP ${zip}`);
		if (zips && Object.hasOwn(zips, zip)) problems.push(`ZIP ${zip} is in both zips and spanZips`);
	}

	const workbook = d.source?.workbook;
	const wbFy = typeof workbook === 'string' ? /FY(\d{2})/i.exec(workbook)?.[1] : undefined;
	if (wbFy === undefined) problems.push('source.workbook does not name a fiscal year');
	else if (fy !== null && 2000 + Number(wbFy) !== fy) {
		problems.push(`source.workbook is FY20${wbFy} but fiscalYear is ${fy}`);
	}
	for (const key of ['zctaCounty', 'zctaCousub']) {
		if (typeof d.source?.[key] !== 'string' || !d.source[key].startsWith('https://')) {
			problems.push(`source.${key} is not an https URL`);
		}
	}

	if (fy !== null) {
		const s = staleness(fy, now);
		if (!s.ok) {
			problems.push(
				s.reason === 'stale'
					? `FY${fy} data is stale: refresh it (docs/HUD-FMR-REFRESH.md)`
					: `FY${fy} is more than one year ahead of ${isoDay(now.getTime())}`
			);
		} else if (s.warn) {
			warning = `FY${federalFiscalYear(now)} is in effect and the file is FY${fy}; refresh before ${s.deadline}, when this check starts failing`;
		}
	}
	return { problems, warning, fiscalYear: fy };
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
