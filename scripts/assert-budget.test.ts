// Tests for scripts/assert-budget.mjs: the initial-JS budget is measured from built HTML exactly the
// way a browser loads a route up front (modulepreload + boot-script imports + script src), and the
// 60 KB tool-page gate is proven non-vacuous with a planted incompressible 200 KB chunk. Fixtures live
// only under os.tmpdir().
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, describe, expect, test } from 'vitest';
import {
	BUDGET_BYTES,
	CROSS_CHECK_EXEMPT,
	CROSS_CHECK_ROUTES,
	HEADROOM_BYTES,
	TRACKER_MAX_GZ,
	checkBudget,
	findTrackerGz,
	initialCss,
	initialJs,
	payloadChunkErrors,
	routeLimitErrors,
	routeSetErrors
} from './assert-budget.mjs';
import type { Row } from './assert-budget.mjs';

type Files = Record<string, string | Buffer>;

const roots: string[] = [];
afterAll(() => {
	for (const r of roots) rmSync(r, { recursive: true, force: true });
});

function build(files: Files): string {
	const dir = mkdtempSync(join(tmpdir(), 'tran-budget-'));
	roots.push(dir);
	for (const [rel, content] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, rel)), { recursive: true });
		writeFileSync(join(dir, rel), content);
	}
	return dir;
}

const gz = (b: string | Buffer) => gzipSync(b, { level: 9 }).length;

/** A Kit-shaped page: modulepreload links, a stylesheet, frame-guard and an inline boot script. */
function page(prefix: string, extraPreload: string[] = [], nodeIds = '0, 5'): string {
	const pre = [
		'_app/immutable/entry/start.js',
		'_app/immutable/chunks/runtime.js',
		...extraPreload
	];
	return `<!doctype html>
<html lang="en" hidden>
	<head>
		<meta charset="utf-8" />
		<link href="${prefix}_app/immutable/assets/app.css" rel="stylesheet" />
		${pre.map((p) => `<link rel="modulepreload" href="${prefix}${p}" />`).join('\n\t\t')}
		<script src="${prefix}frame-guard.js"></script>
	</head>
	<body>
		<div>
			<script>
				{
					__sveltekit_x = { base: new URL("${prefix || '.'}", location).pathname.slice(0, -1) };
					Promise.all([
						import("${prefix}_app/immutable/entry/start.js"),
						import("${prefix}_app/immutable/entry/app.js")
					]).then(([kit, app]) => kit.start(app, document.body, { node_ids: [${nodeIds}], data: [] }));
				}
			</script>
		</div>
	</body>
</html>
`;
}

const START = 'export function start() {}\n'.repeat(40);
const RUNTIME = 'export const runtime = "svelte";\n'.repeat(80);
const nodeLoader = (i: number, h: string) => `() => import(\`../nodes/${i}.${h}.js\`)`;
const APP = `export const nodes = [\n${[
	nodeLoader(0, 'h0'),
	nodeLoader(1, 'h1'),
	nodeLoader(5, 'h5')
].join(',\n')}\n];\n`;
const NODE0 = 'export const layout = "root";\n'.repeat(30);
const NODE1 = 'import { icon } from "../chunks/err.js";\nexport const error = icon;\n';
const NODE5 = 'export const route = "five";\n'.repeat(30);
const ERR = 'export const icon = "svg";\n'.repeat(30);
const FRAME = 'if (top !== self) top.location = self.location;\n';
const CSS = 'body { color: #222; margin: 0 }\n'.repeat(50);

/** Everything every page loads: start, runtime, frame-guard, app, nodes 0/1/5 and the error chunk. */
const BOOT =
	gz(START) + gz(RUNTIME) + gz(FRAME) + gz(APP) + gz(NODE0) + gz(NODE1) + gz(NODE5) + gz(ERR);

function golden(chunk: Buffer): Files {
	return {
		'_app/immutable/entry/start.js': START,
		'_app/immutable/entry/app.js': APP,
		'_app/immutable/chunks/runtime.js': RUNTIME,
		'_app/immutable/chunks/tool.js': chunk,
		'_app/immutable/nodes/0.h0.js': NODE0,
		'_app/immutable/nodes/1.h1.js': NODE1,
		'_app/immutable/nodes/5.h5.js': NODE5,
		'_app/immutable/chunks/err.js': ERR,
		'_app/immutable/assets/app.css': CSS,
		'frame-guard.js': FRAME,
		'index.html': page('./'),
		'tools/index.html': page('../'),
		'tools/x/index.html': page('../../', ['_app/immutable/chunks/tool.js']),
		'for-renters/index.html': page('../'),
		'renter/index.html': page('../')
	};
}

describe('initialJs', () => {
	test('sums gzip -9 sizes of modulepreloads, boot-script imports and script src, each once', () => {
		const chunk = Buffer.from('export const tool = 1;\n'.repeat(30));
		const dir = build(golden(chunk));
		const expected = BOOT + gz(chunk);
		expect(initialJs(dir, 'tools/x/index.html')).toBe(expected);
		// start.js is both modulepreloaded and imported by the boot script: counted once.
		expect(initialJs(dir, 'index.html')).toBe(BOOT);
	});

	test('refs resolve relative to the page directory', () => {
		const dir = build(golden(Buffer.from('x')));
		expect(initialJs(dir, 'tools/x/index.html')).toBeGreaterThan(
			initialJs(dir, 'tools/index.html')
		);
	});

	test('a referenced file that does not exist is an error, never 0', () => {
		const files = golden(Buffer.from('x'));
		delete files['_app/immutable/chunks/runtime.js'];
		const dir = build(files);
		expect(() => initialJs(dir, 'index.html')).toThrow(/runtime\.js/);
		const { errors } = checkBudget(dir);
		expect(errors).toContainEqual(expect.stringMatching(/^tools\/x\/index\.html: .*runtime\.js/));
	});

	test('a missing dynamic import target in the boot script is an error', () => {
		const files = golden(Buffer.from('x'));
		delete files['_app/immutable/entry/app.js'];
		expect(() => initialJs(build(files), 'index.html')).toThrow(/app\.js/);
	});
});

describe('initialJs Kit 3 boot closure', () => {
	test('a node named only in node_ids is counted', () => {
		const files = golden(Buffer.from('x'));
		files['_app/immutable/nodes/7.h7.js'] = 'export const seven = 7;\n'.repeat(40);
		files['_app/immutable/entry/app.js'] = APP.replace(']', `,\n${nodeLoader(7, 'h7')}\n]`);
		files['index.html'] = page('./', [], '0, 5, 7');
		const dir = build(files);
		expect(initialJs(dir, 'index.html')).toBe(
			BOOT -
				gz(APP) +
				gz(files['_app/immutable/entry/app.js']) +
				gz(files['_app/immutable/nodes/7.h7.js'])
		);
	});

	test('dynamic import( targets inside counted chunks are not counted', () => {
		const files = golden(Buffer.from('x'));
		files['_app/immutable/chunks/runtime.js'] = RUNTIME + 'const l = () => import("./lazy.js");\n';
		files['_app/immutable/chunks/lazy.js'] = randomBytes(50 * 1024);
		const dir = build(files);
		expect(initialJs(dir, 'index.html')).toBe(
			BOOT - gz(RUNTIME) + gz(files['_app/immutable/chunks/runtime.js'])
		);
	});

	test('a chunk reachable from node 0 and node 1 is counted once', () => {
		const files = golden(Buffer.from('x'));
		const shared = 'export const shared = 1;\n'.repeat(40);
		files['_app/immutable/chunks/shared.js'] = shared;
		files['_app/immutable/nodes/0.h0.js'] = 'import "../chunks/shared.js";\n' + NODE0;
		files['_app/immutable/nodes/1.h1.js'] = 'import "../chunks/shared.js";\n' + NODE1;
		const dir = build(files);
		expect(initialJs(dir, 'index.html')).toBe(
			BOOT -
				gz(NODE0) -
				gz(NODE1) +
				gz(files['_app/immutable/nodes/0.h0.js']) +
				gz(files['_app/immutable/nodes/1.h1.js']) +
				gz(shared)
		);
	});

	test('the error node closure is part of the route figure', () => {
		const dir = build(golden(Buffer.from('x')));
		const withErr = initialJs(dir, 'index.html');
		const files = golden(Buffer.from('x'));
		files['_app/immutable/nodes/1.h1.js'] = 'export const error = 1;\n';
		expect(withErr - initialJs(build(files), 'index.html')).toBeGreaterThan(gz(ERR) - 1);
	});

	test('planted undercount: an error-node chunk outside modulepreload still fails the budget', () => {
		const files = golden(Buffer.from('x'));
		files['_app/immutable/chunks/err.js'] = randomBytes(200 * 1024);
		const { errors } = checkBudget(build(files));
		expect(errors.length).toBeGreaterThan(0);
		expect(errors).toContainEqual(
			expect.stringMatching(
				/^tools\/x\/index\.html: initial JS 2\d\d\.\d KB gz exceeds the 60 KB budget/
			)
		);
	});

	test('app.js referenced with no node loaders fails closed', () => {
		const files = golden(Buffer.from('x'));
		files['_app/immutable/entry/app.js'] = 'export const nodes = [];\n';
		expect(() => initialJs(build(files), 'index.html')).toThrow(/Kit layout not recognised/);
	});

	test('a closure import outside the build directory or to a missing file throws', () => {
		const out = golden(Buffer.from('x'));
		out['_app/immutable/nodes/0.h0.js'] = 'import "../../../../outside.js";\n';
		expect(() => initialJs(build(out), 'index.html')).toThrow(/outside the build directory/);
		const missing = golden(Buffer.from('x'));
		missing['_app/immutable/nodes/0.h0.js'] = 'import "../chunks/gone.js";\n';
		expect(() => initialJs(build(missing), 'index.html')).toThrow(/gone\.js/);
	});
});

describe('initialJs WR-01 fail-closed boot parsing', () => {
	const expected = BOOT;

	test('WR-01: a backtick import() of the app chunk is followed, not skipped', () => {
		const files = golden(Buffer.from('x'));
		files['index.html'] = page('./').replace(
			'import("./_app/immutable/entry/app.js")',
			'import(`./_app/immutable/entry/app.js`)'
		);
		expect(files['index.html']).toContain('import(`./_app');
		expect(initialJs(build(files), 'index.html')).toBe(expected);
	});

	test('WR-01: a quoted "node_ids" key still parses and counts its nodes', () => {
		const files = golden(Buffer.from('x'));
		files['index.html'] = page('./').replace('node_ids:', '"node_ids":');
		expect(files['index.html']).toContain('"node_ids": [');
		expect(initialJs(build(files), 'index.html')).toBe(expected);
	});

	test('WR-01: a Kit boot script with no entry/app chunk throws', () => {
		const files = golden(Buffer.from('x'));
		files['index.html'] = page('./').replace(
			/\s*import\("\.\/_app\/immutable\/entry\/app\.js"\)/,
			''
		);
		expect(files['index.html']).not.toContain('entry/app.js');
		expect(() => initialJs(build(files), 'index.html')).toThrow(
			'index.html: Kit boot script found but entry/app.js was not'
		);
	});

	test('WR-01: a boot script with no node_ids throws, never an empty node list', () => {
		const files = golden(Buffer.from('x'));
		files['index.html'] = page('./').replace('node_ids: [0, 5], ', '');
		expect(files['index.html']).not.toContain('node_ids');
		expect(() => initialJs(build(files), 'index.html')).toThrow(
			'index.html: Kit layout not recognised (no node_ids in the boot script)'
		);
	});
});

describe('WR-04 route-set check', () => {
	const row = (route: string): Row => ({
		route,
		jsGz: 1,
		cssGz: 1,
		budget: BUDGET_BYTES,
		result: 'PASS'
	});
	const all = [...CROSS_CHECK_ROUTES, ...CROSS_CHECK_EXEMPT].map((r) => row(`${r}index.html`));

	test('WR-04: the cross-check list plus the exempt route is exactly the hard routes', () => {
		expect(routeSetErrors(all)).toEqual([]);
		expect(CROSS_CHECK_ROUTES).toHaveLength(11);
	});

	test('WR-04: a new hard-budget route that is in neither list is named', () => {
		expect(routeSetErrors([...all, row('tools/new/index.html')])).toEqual([
			'tools/new/: hard-budget route is not in CROSS_CHECK_ROUTES or CROSS_CHECK_EXEMPT'
		]);
	});

	test('WR-04: a listed route missing from the build is named', () => {
		expect(routeSetErrors(all.filter((r) => r.route !== 'tools/dscr/index.html'))).toEqual([
			'tools/dscr/: listed in CROSS_CHECK_ROUTES but not a hard-budget route in the build'
		]);
	});

	test('WR-04: report-only rows are ignored', () => {
		const report: Row = { ...row('index.html'), budget: null, result: 'REPORT' };
		expect(routeSetErrors([...all, report])).toEqual([]);
	});
});

describe('WR-05 payload chunk check', () => {
	const ERROR = 'Kit payload module is not its own chunk (see vite.config.ts shell group)';
	const entry = (files: Files) => build(files);

	test('WR-05: a payload chunk that start.js references passes', () => {
		const dir = entry({
			'_app/immutable/entry/payload.abc123.js': 'export const base = "";\n',
			'_app/immutable/entry/start.def456.js': 'import { base } from "./payload.abc123.js";\n'
		});
		expect(payloadChunkErrors(dir)).toEqual([]);
	});

	test('WR-05: start.js that does not reference the payload chunk fails', () => {
		const dir = entry({
			'_app/immutable/entry/payload.abc123.js': 'export const base = "";\n',
			'_app/immutable/entry/start.def456.js': 'import { base } from "../chunks/shell.js";\n'
		});
		expect(payloadChunkErrors(dir)).toEqual([ERROR]);
	});

	test('WR-05: no payload chunk fails', () => {
		const dir = entry({ '_app/immutable/entry/start.def456.js': 'export {};\n' });
		expect(payloadChunkErrors(dir)).toEqual([ERROR]);
	});

	test('WR-05: no entry directory fails', () => {
		expect(payloadChunkErrors(entry({ 'index.html': '' }))).toEqual([ERROR]);
	});
});

describe('WR-03 tracker size and headroom', () => {
	const tracker = (extra: number) =>
		Buffer.concat([Buffer.from('fetch("/api/send");'), randomBytes(extra)]);
	const withTracker = (t: Buffer) => ({
		...golden(Buffer.from('x')),
		'_app/immutable/chunks/trk.js': t
	});

	test('a build with no tracker chunk reports null and passes when no tracker is expected', () => {
		const dir = build(golden(Buffer.from('x')));
		expect(findTrackerGz(dir)).toBeNull();
		expect(checkBudget(dir).errors).toEqual([]);
	});

	test('WR-01: a build with no tracker chunk fails when a tracker is expected', () => {
		const dir = build(golden(Buffer.from('x')));
		expect(checkBudget(dir, { expectTracker: true }).errors).toEqual([
			`${dir}: no tracker chunk (no chunk contains /api/send) but --expect-tracker is set`
		]);
	});

	test('WR-01: an expected tracker that is present passes', () => {
		const dir = build(withTracker(tracker(10)));
		expect(checkBudget(dir, { expectTracker: true }).errors).toEqual([]);
	});

	test('WR-01: two chunks containing /api/send fail, with or without the expectation', () => {
		const dir = build({
			...withTracker(tracker(10)),
			'_app/immutable/chunks/trk2.js': tracker(10)
		});
		const err = 'chunks contain /api/send (trk.js, trk2.js); expected one tracker';
		expect(() => findTrackerGz(dir)).toThrow(`2 ${err}`);
		for (const expectTracker of [false, true]) {
			expect(checkBudget(dir, { expectTracker }).errors).toEqual([`2 ${err}`]);
		}
	});

	test('a 2 KB tracker chunk fails its own cap', () => {
		const t = tracker(2048);
		const dir = build(withTracker(t));
		expect(findTrackerGz(dir)).toBe(gz(t));
		expect(checkBudget(dir).errors).toEqual([
			`tracker chunk is ${gz(t)} B gz, over TRACKER_MAX_GZ (${TRACKER_MAX_GZ})`
		]);
	});

	const kbl = (limit: number) => Math.round((limit / 1024) * 10) / 10;
	const oracle = () => initialJs(build(golden(Buffer.from('x'))), 'tools/x/index.html');

	test('rule (a): page code alone over the headroom line fails with the headroom message', () => {
		const o = oracle();
		const limit = o + HEADROOM_BYTES - 1; // line = o - 1
		const { rows, errors } = checkBudget(build(golden(Buffer.from('x'))), { limit });
		expect(errors.filter((e) => e.startsWith('tools/x/'))).toEqual([
			`tools/x/index.html: page code ${o} B gz is over the ${limit - HEADROOM_BYTES} B headroom line (${kbl(limit)} KB limit minus ${HEADROOM_BYTES} B), over by 1 B`
		]);
		expect(rows.find((r) => r.route === 'tools/x/index.html')?.result).toBe('FAIL');
	});

	test('the tracker does not count toward the headroom line: page code on the line passes with a tracker', () => {
		const o = oracle();
		const t = tracker(700);
		const limit = o + HEADROOM_BYTES; // line = o, page code exactly on it; o + tracker <= limit
		expect(checkBudget(build(withTracker(t)), { limit }).errors).toEqual([]);
	});

	test('rule (b), integrated: page code on the line but page code + tracker over the limit fails with the with-tracker message', () => {
		const o = oracle();
		const t = tracker(3000); // over TRACKER_MAX_GZ and over HEADROOM_BYTES, so (b) can trip alone
		const limit = o + HEADROOM_BYTES; // (a) satisfied: o is not above the line
		const { errors, rows } = checkBudget(build(withTracker(t)), { limit });
		const tx = errors.filter((e) => e.startsWith('tools/x/'));
		expect(tx).toEqual([
			`tools/x/index.html: page code ${o} B + tracker ${gz(t)} B gz is over the ${kbl(limit)} KB limit with the tracker, over by ${o + gz(t) - limit} B`
		]);
		expect(tx[0]).not.toContain('headroom line');
		// The tracker's own cap is a separate error.
		expect(errors).toContain(
			`tracker chunk is ${gz(t)} B gz, over TRACKER_MAX_GZ (${TRACKER_MAX_GZ})`
		);
		expect(rows.find((r) => r.route === 'tools/x/index.html')?.result).toBe('FAIL');
	});

	test('rule (b), by figures: evaluated independently of (a) at the limit boundary', () => {
		const limit = BUDGET_BYTES;
		const line = limit - HEADROOM_BYTES;
		expect(routeLimitErrors('r', line, 2048, limit)).toEqual([]); // line + 2048 === limit
		const errs = routeLimitErrors('r', line, 2049, limit);
		expect(errs).toEqual([
			`r: page code ${line} B + tracker 2049 B gz is over the 60 KB limit with the tracker, over by 1 B`
		]);
		// A within-cap tracker cannot trip (b) while (a) holds: documented, not a gap.
		expect(routeLimitErrors('r', line, TRACKER_MAX_GZ, limit)).toEqual([]);
		// Both rules can be reported together.
		expect(routeLimitErrors('r', line + 1, 2048, limit)).toHaveLength(2);
	});
});

describe('initialCss', () => {
	test('sums gzip sizes of link rel=stylesheet hrefs', () => {
		const dir = build(golden(Buffer.from('x')));
		expect(initialCss(dir, 'tools/x/index.html')).toBe(gz(CSS));
	});
});

describe('checkBudget', () => {
	test('BUDGET_BYTES is 60 KB', () => {
		expect(BUDGET_BYTES).toBe(60 * 1024);
	});

	test('a planted 200 KB incompressible chunk on a tools page fails, naming route, KB and budget', () => {
		const dir = build(golden(randomBytes(200 * 1024)));
		const { rows, errors } = checkBudget(dir);
		expect(errors).toHaveLength(1);
		expect(errors[0]).toMatch(
			/^tools\/x\/index\.html: initial JS 2\d\d\.\d KB gz exceeds the 60 KB budget/
		);
		expect(rows.find((r) => r.route === 'tools/x/index.html')).toMatchObject({
			budget: BUDGET_BYTES,
			result: 'FAIL'
		});
		expect(rows.find((r) => r.route === 'tools/index.html')?.result).toBe('PASS');
	});

	test('the same fixture with a 1 KB chunk passes', () => {
		const dir = build(golden(randomBytes(1024)));
		const { rows, errors } = checkBudget(dir);
		expect(errors).toEqual([]);
		const tool = rows.find((r) => r.route === 'tools/x/index.html');
		expect(tool).toMatchObject({ budget: BUDGET_BYTES, result: 'PASS' });
		expect(tool?.jsGz).toBe(initialJs(dir, 'tools/x/index.html'));
		expect(tool?.cssGz).toBe(gz(CSS));
	});

	test('an audience page over 60 KB is a HARD FAIL naming the route (DEBT-09)', () => {
		const files = golden(randomBytes(1024));
		files['_app/immutable/chunks/audience.js'] = randomBytes(200 * 1024);
		files['for-renters/index.html'] = page('../', ['_app/immutable/chunks/audience.js']);
		const { rows, errors } = checkBudget(build(files));
		expect(errors).toHaveLength(1);
		expect(errors[0]).toMatch(
			/^for-renters\/index\.html: initial JS 2\d\d\.\d KB gz exceeds the 60 KB budget/
		);
		expect(rows.find((r) => r.route === 'for-renters/index.html')).toMatchObject({
			budget: BUDGET_BYTES,
			result: 'FAIL'
		});
	});

	test('the feedback page over 60 KB is a HARD FAIL naming the route (DEBT-09)', () => {
		const files = golden(randomBytes(1024));
		files['_app/immutable/chunks/feedback.js'] = randomBytes(200 * 1024);
		files['feedback/index.html'] = page('../', ['_app/immutable/chunks/feedback.js']);
		const { rows, errors } = checkBudget(build(files));
		expect(errors).toHaveLength(1);
		expect(errors[0]).toMatch(/^feedback\/index\.html: initial JS .* exceeds the 60 KB budget/);
		expect(rows.find((r) => r.route === 'feedback/index.html')).toMatchObject({
			budget: BUDGET_BYTES,
			result: 'FAIL'
		});
	});

	test.each([
		['trust', 'trust/index.html'],
		['extension', 'extension/index.html'],
		['the Fair Housing checker (tools pattern)', 'tools/fair-housing-checker/index.html']
	])('%s over 60 KB is a HARD FAIL naming the route (PUB-05)', (_n, route) => {
		const files = golden(randomBytes(1024));
		files['_app/immutable/chunks/big.js'] = randomBytes(200 * 1024);
		files[route] = page('../'.repeat(route.split('/').length - 1), [
			'_app/immutable/chunks/big.js'
		]);
		const { rows, errors } = checkBudget(build(files));
		expect(errors).toHaveLength(1);
		expect(errors[0].startsWith(`${route}: initial JS `)).toBe(true);
		expect(errors[0]).toContain('exceeds the 60 KB budget');
		expect(rows.find((r) => r.route === route)).toMatchObject({
			budget: BUDGET_BYTES,
			result: 'FAIL'
		});
	});

	test('the landing and legal pages over 60 KB stay REPORT rows and do not fail', () => {
		const files = golden(randomBytes(1024));
		files['_app/immutable/chunks/landing.js'] = randomBytes(200 * 1024);
		files['index.html'] = page('./', ['_app/immutable/chunks/landing.js']);
		files['legal/terms/index.html'] = page('../../', ['_app/immutable/chunks/landing.js']);
		const { rows, errors } = checkBudget(build(files));
		expect(errors).toEqual([]);
		const landing = rows.find((r) => r.route === 'index.html');
		expect(landing).toMatchObject({ budget: null, result: 'REPORT' });
		expect(landing?.jsGz).toBeGreaterThan(BUDGET_BYTES);
		const legal = rows.find((r) => r.route === 'legal/terms/index.html');
		expect(legal).toMatchObject({ budget: null, result: 'REPORT' });
		expect(legal?.jsGz).toBeGreaterThan(BUDGET_BYTES);
	});

	test('routes outside the HARD and REPORT lists are skipped', () => {
		const { rows } = checkBudget(build(golden(Buffer.from('x'))));
		expect(rows.map((r) => r.route).sort()).toEqual([
			'for-renters/index.html',
			'index.html',
			'tools/index.html',
			'tools/x/index.html'
		]);
	});

	test('a custom limit is honoured', () => {
		const { errors } = checkBudget(build(golden(Buffer.from('x'))), { limit: 100 });
		// Every HARD route in the fixture: tools/, tools/x/ and for-renters/.
		expect(errors.map((e) => e.split(':')[0]).sort()).toEqual([
			'for-renters/index.html',
			'tools/index.html',
			'tools/x/index.html'
		]);
	});
});
