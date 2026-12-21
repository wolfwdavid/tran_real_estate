// Initial-JS budget oracle over a prerendered build directory (10-RESEARCH Pattern 7).
//
// The bytes a browser loads up front for a route are the <link rel="modulepreload"> set, plus the
// import("….js") targets inside inline boot scripts, plus every <script src>. Dynamic import() from
// components is excluded, which is exactly how the heavy portal libraries stay off marketing pages.
// Each file is gzipped at level 9 and counted once per route. A reference that does not resolve to a
// built file is an error, never a silent 0.
//
// Tool pages (tools/ and tools/<slug>/, including the Fair Housing checker), the three audience pages
// (for-*/), feedback/, trust/ and extension/ are gated at 60 KB gz (Phase 14 DEBT-09, Phase 22); the landing and legal pages are measured and reported only (UI-SPEC).
// Every other route is skipped.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGET_BYTES = 60 * 1024;
// Every hard route's page code (the oracle figure, tracker excluded) stays this much under
// BUDGET_BYTES (the 58 KB line). The tracker is not part of this check (owner decision D-06).
export const HEADROOM_BYTES = 2048;
// The analytics tracker chunk (the one build chunk containing "/api/send") is not part of the
// oracle's initial JS, so it is capped on its own and added to the 60 KB check: page code plus
// tracker must be at or under BUDGET_BYTES.
export const TRACKER_MAX_GZ = 1024;
export const HARD = [
	/^tools\/index\.html$/,
	/^tools\/[^/]+\/index\.html$/,
	/^for-[^/]+\/index\.html$/,
	/^feedback\/index\.html$/,
	/^trust\/index\.html$/,
	/^extension\/index\.html$/
];
export const REPORT = [/^index\.html$/, /^legal\/[^/]+\/index\.html$/];

const walk = (d) =>
	readdirSync(d).flatMap((f) =>
		statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]
	);

const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag)?.[1];
const decode = (s) => s.replace(/&amp;/g, '&');

/** Validates a ref against the build root and returns its absolute path (T-19-01 checks). */
function resolveRef(root, base, page, ref) {
	if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('/')) {
		throw new Error(`${page}: cannot measure non-relative ref ${ref}`);
	}
	const file = resolve(base, ref.split(/[?#]/)[0]);
	const rel = relative(root, file);
	if (rel.startsWith('..') || rel === '') {
		throw new Error(`${page}: ref ${ref} resolves outside the build directory`);
	}
	if (!existsSync(file) || !statSync(file).isFile()) {
		throw new Error(`${page}: referenced file ${ref} does not exist`);
	}
	return file;
}

const gzFiles = (files) =>
	[...files].reduce((s, f) => s + gzipSync(readFileSync(f), { level: 9 }).length, 0);

/** gzip -9 size of every distinct ref, resolved relative to the page's directory. */
function gzSum(dir, page, refs) {
	const root = resolve(dir);
	const base = dirname(join(root, page));
	return gzFiles(new Set([...new Set(refs)].map((r) => resolveRef(root, base, page, r))));
}

/**
 * Initial JS bytes (gzip -9) a browser loads for `page` (build-relative path of an .html file).
 * @param {string} dir
 * @param {string} page
 * @returns {number}
 */
export function initialJs(dir, page) {
	const html = readFileSync(join(dir, page), 'utf8');
	const refs = [];
	let boot = '';
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const href = attr(tag, 'href');
		if (/^modulepreload$/i.test(attr(tag, 'rel') ?? '') && href) refs.push(decode(href));
	}
	for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
		const src = attr(attrs, 'src');
		if (src) {
			refs.push(decode(src));
			continue;
		}
		if (/__sveltekit_\w+\s*=/.test(body)) boot += body;
		for (const [, target] of body.matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g))
			refs.push(target);
	}
	const root = resolve(dir);
	const base = dirname(join(root, page));
	const files = new Set([...new Set(refs)].map((r) => resolveRef(root, base, page, r)));
	// Kit 3 loads the root layout (0), the root error node (1) and the route's node_ids up front.
	const app = [...files].find((f) => /entry[\\/]app(\.[^\\/]*)?\.js$/.test(f));
	if (boot && !app) throw new Error(`${page}: Kit boot script found but entry/app.js was not`);
	if (app) {
		const nodes = new Map(
			[...readFileSync(app, 'utf8').matchAll(/import\(`\.\.\/nodes\/(\d+)\.([^`]+)`\)/g)].map(
				(m) => [Number(m[1]), `../nodes/${m[1]}.${m[2]}`]
			)
		);
		if (nodes.size === 0) {
			throw new Error(`${page}: Kit layout not recognised (entry/app.js has no node loaders)`);
		}
		const nodeIds = /\bnode_ids["']?\s*:\s*\[([^\]]*)\]/.exec(boot);
		if (!nodeIds) {
			throw new Error(`${page}: Kit layout not recognised (no node_ids in the boot script)`);
		}
		const ids = [0, 1, ...(nodeIds[1].match(/\d+/g) || []).map(Number)];
		for (const id of ids) {
			if (!nodes.has(id)) throw new Error(`${page}: node ${id} has no loader in entry/app.js`);
			files.add(resolveRef(root, dirname(app), page, nodes.get(id)));
		}
	}
	// Static-import closure of every counted file; dynamic import( is never matched. The visited
	// set (keyed by absolute path) bounds cycles.
	for (const f of files) {
		for (const [, target] of readFileSync(f, 'utf8').matchAll(
			/(?:from|import)\s*["'`]([^"'`]+\.js)["'`]/g
		)) {
			files.add(resolveRef(root, dirname(f), page, target));
		}
	}
	return gzFiles(files);
}

/**
 * Initial CSS bytes (gzip -9) from every <link rel="stylesheet" href>.
 * @param {string} dir
 * @param {string} page
 * @returns {number}
 */
export function initialCss(dir, page) {
	const html = readFileSync(join(dir, page), 'utf8');
	const refs = [];
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const href = attr(tag, 'href');
		if (/^stylesheet$/i.test(attr(tag, 'rel') ?? '') && href) refs.push(decode(href));
	}
	return gzSum(dir, page, refs);
}

/**
 * File names of every build chunk containing the beacon endpoint "/api/send" (the tracker).
 * @param {string} dir
 * @returns {string[]}
 */
export function trackerChunkNames(dir) {
	const chunks = join(dir, '_app', 'immutable', 'chunks');
	if (!existsSync(chunks)) return [];
	return readdirSync(chunks)
		.filter((f) => f.endsWith('.js') && readFileSync(join(chunks, f)).includes('/api/send'))
		.sort();
}

/**
 * gzip -9 size of the analytics tracker chunk in a build, or null when it ships none (root build).
 * More than one matching chunk throws: measuring "the first" would leave the others uncapped.
 * @param {string} dir
 * @returns {number | null}
 */
export function findTrackerGz(dir) {
	const names = trackerChunkNames(dir);
	if (names.length > 1) {
		throw new Error(
			`${names.length} chunks contain /api/send (${names.join(', ')}); expected one tracker`
		);
	}
	if (names.length === 0) return null;
	const body = readFileSync(join(dir, '_app', 'immutable', 'chunks', names[0]));
	return gzipSync(body, { level: 9 }).length;
}

const kb = (bytes) => (bytes / 1024).toFixed(1);
/** A budget in KB without a pointless .0 (60 * 1024 -> "60"). */
const kbLimit = (bytes) => String(Math.round((bytes / 1024) * 10) / 10);

/**
 * The two per-route limit rules, shared with the browser specs (one source of truth).
 * (a) page code alone (tracker excluded) must be at or under `limit - HEADROOM_BYTES`;
 * (b) page code plus the tracker chunk must be at or under `limit`.
 * A page over `limit` on its own reports the single "exceeds" error instead of (a) and (b).
 * @param {string} route
 * @param {number} jsGz oracle figure, tracker excluded
 * @param {number} trackerGz tracker chunk size, 0 when the build ships none
 * @param {number} [limit]
 * @returns {string[]}
 */
export function routeLimitErrors(route, jsGz, trackerGz, limit = BUDGET_BYTES) {
	if (jsGz > limit) {
		return [`${route}: initial JS ${kb(jsGz)} KB gz exceeds the ${kbLimit(limit)} KB budget`];
	}
	const errs = [];
	const line = limit - HEADROOM_BYTES;
	if (jsGz > line) {
		errs.push(
			`${route}: page code ${jsGz} B gz is over the ${line} B headroom line (${kbLimit(limit)} KB limit minus ${HEADROOM_BYTES} B), over by ${jsGz - line} B`
		);
	}
	if (jsGz + trackerGz > limit) {
		errs.push(
			`${route}: page code ${jsGz} B + tracker ${trackerGz} B gz is over the ${kbLimit(limit)} KB limit with the tracker, over by ${jsGz + trackerGz - limit} B`
		);
	}
	return errs;
}

/**
 * @typedef {{ route: string; jsGz: number; cssGz: number; budget: number | null; result: 'PASS' | 'FAIL' | 'REPORT' }} Row
 */

/**
 * Measures every gated and reported route.
 * @param {string} dir
 * @param {{ limit?: number; expectTracker?: boolean }} [opts] expectTracker: the build must ship a tracker chunk
 * @returns {{ rows: Row[]; errors: string[] }}
 */
export function checkBudget(dir, { limit = BUDGET_BYTES, expectTracker = false } = {}) {
	/** @type {Row[]} */
	const rows = [];
	/** @type {string[]} */
	const errors = [];
	if (!existsSync(dir)) return { rows, errors: [`${dir}: build directory missing`] };
	let trackerGz = null;
	try {
		trackerGz = findTrackerGz(dir);
	} catch (e) {
		errors.push(e.message);
	}
	if (expectTracker && trackerGz === null && !errors.length) {
		errors.push(
			`${dir}: no tracker chunk (no chunk contains /api/send) but --expect-tracker is set`
		);
	}
	if (trackerGz !== null && trackerGz > TRACKER_MAX_GZ) {
		errors.push(`tracker chunk is ${trackerGz} B gz, over TRACKER_MAX_GZ (${TRACKER_MAX_GZ})`);
	}
	const pages = walk(dir)
		.filter((f) => f.endsWith('index.html'))
		.map((f) => relative(dir, f).split(sep).join('/'))
		.sort();
	for (const route of pages) {
		const hard = HARD.some((r) => r.test(route));
		if (!hard && !REPORT.some((r) => r.test(route))) continue;
		let jsGz;
		let cssGz;
		try {
			jsGz = initialJs(dir, route);
			cssGz = initialCss(dir, route);
		} catch (e) {
			errors.push(e.message);
			continue;
		}
		if (!hard) {
			rows.push({ route, jsGz, cssGz, budget: null, result: 'REPORT' });
			continue;
		}
		const errs = routeLimitErrors(route, jsGz, trackerGz ?? 0, limit);
		rows.push({ route, jsGz, cssGz, budget: limit, result: errs.length ? 'FAIL' : 'PASS' });
		errors.push(...errs);
	}
	return { rows, errors };
}

// The routes js-transfer.ts cross-checks against a real browser (WR-04). routeSetErrors fails the
// gate when the hard-budget routes in a build drift from this list plus the exempt list.
export const CROSS_CHECK_ROUTES = [
	'tools/',
	'tools/affordability/',
	'tools/cap-rate/',
	'tools/cash-on-cash/',
	'tools/dscr/',
	'for-investors/',
	'for-renters/',
	'for-agents/',
	'feedback/',
	'trust/',
	'extension/'
];
// Its island is fetched from onMount, so a browser cross-check would flake; the oracle still gates it.
export const CROSS_CHECK_EXEMPT = ['tools/fair-housing-checker/'];

/**
 * WR-04: every hard-budget route is either browser cross-checked or explicitly exempt, and every
 * listed route exists in the build.
 * @param {Row[]} rows
 * @returns {string[]}
 */
export function routeSetErrors(rows) {
	const hard = rows
		.filter((r) => r.budget !== null)
		.map((r) => r.route.replace(/index\.html$/, ''));
	const listed = [...CROSS_CHECK_ROUTES, ...CROSS_CHECK_EXEMPT];
	return [
		...hard
			.filter((r) => !listed.includes(r))
			.map((r) => `${r}: hard-budget route is not in CROSS_CHECK_ROUTES or CROSS_CHECK_EXEMPT`),
		...listed
			.filter((r) => !hard.includes(r))
			.map((r) => `${r}: listed in CROSS_CHECK_ROUTES but not a hard-budget route in the build`)
	];
}

/**
 * WR-05: Kit's payload module must stay its own chunk (start.js imports it before init()). When the
 * shell group swallows it, `version`/`base` are undefined and every error page reloads forever.
 * @param {string} root
 * @returns {string[]}
 */
export function payloadChunkErrors(root) {
	const error = 'Kit payload module is not its own chunk (see vite.config.ts shell group)';
	const entry = join(root, '_app', 'immutable', 'entry');
	if (!existsSync(entry)) return [error];
	const names = readdirSync(entry);
	const payload = names.find((n) => /^payload\.[^.]+\.js$/.test(n));
	const start = names.find((n) => /^start\.[^.]+\.js$/.test(n));
	if (!payload || !start) return [error];
	return readFileSync(join(entry, start), 'utf8').includes(`./${payload}`) ? [] : [error];
}

/** The table the CLI prints. */
export function formatRows(rows) {
	const lines = [['route', 'JS gz KB', 'CSS gz KB', 'budget', 'result']];
	for (const r of rows) {
		lines.push([
			r.route,
			kb(r.jsGz),
			kb(r.cssGz),
			r.budget === null ? '-' : `${kbLimit(r.budget)} KB`,
			r.result
		]);
	}
	const widths = lines[0].map((_, i) => Math.max(...lines.map((l) => l[i].length)));
	return lines.map((l) => l.map((c, i) => c.padEnd(widths[i])).join(' | ')).join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const usage =
		'usage: node scripts/assert-budget.mjs <dir> [--json <file>] [--require-tools] [--expect-tracker]';
	const args = process.argv.slice(2);
	const j = args.indexOf('--json');
	const jsonFile = j === -1 ? undefined : args[j + 1];
	if (j !== -1 && (!jsonFile || jsonFile.startsWith('--'))) {
		console.error(`--json needs a file\n${usage}`);
		process.exit(2);
	}
	const requireTools = args.includes('--require-tools');
	const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--json') ?? 'build';
	const { rows, errors } = checkBudget(dir, { expectTracker: args.includes('--expect-tracker') });
	if (rows.length) console.log(formatRows(rows));
	if (jsonFile) writeFileSync(jsonFile, JSON.stringify(rows, null, '\t') + '\n');
	const hardRows = rows.filter((r) => r.budget !== null).length;
	if (requireTools && hardRows === 0) {
		errors.push(`${dir}: no tools pages found (--require-tools)`);
	}
	if (requireTools) errors.push(...routeSetErrors(rows));
	errors.push(...payloadChunkErrors(dir));
	if (errors.length) {
		console.error(`Budget assertion failed (${errors.length}):\n- ` + errors.join('\n- '));
		process.exit(1);
	}
	console.log(
		`Budget assertion passed: ${hardRows} gated route(s) within ${kbLimit(BUDGET_BYTES)} KB, ${rows.length - hardRows} reported, in ${dir}`
	);
}
