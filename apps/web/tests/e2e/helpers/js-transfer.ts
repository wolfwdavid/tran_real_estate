// Real-browser JS transfer measurement for the budget cross-check (BUDGET-01, BUDGET-02).
//
// Scope: the .js files a fresh Chromium context fetches from navigation start to network idle on an
// untouched page, as the gzip-9 size of each decoded body. The service worker is blocked because its
// install precache is background fill independent of the route. Nothing here is a fixed delay: the
// waits are events only (`load`, the specific late responses the caller names, then `networkidle`).
//
// Tracker rule (shared by both specs): the analytics tracker chunk is the one build chunk containing
// the string "/api/send" (the beacon endpoint in lib/analytics/beacon.ts). It is imported late and is
// not counted by the oracle, so it is the one explicitly allowed uncounted file: found by name in the
// served build, asserted at most TRACKER_MAX_GZ (1,024 B) gz, subtracted from the measured figure for the exact
// comparison (tolerance 0). The two limit rules (page code under the headroom line; page code plus
// tracker at or under the limit) come from routeLimitErrors, the same function the oracle gate uses.
import { devices, expect, test, type Browser } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
	BUDGET_BYTES,
	checkBudget,
	CROSS_CHECK_EXEMPT,
	CROSS_CHECK_ROUTES,
	initialJs,
	routeLimitErrors,
	TRACKER_MAX_GZ,
	trackerChunkNames
} from '../../../../../scripts/assert-budget.mjs';
import { compareTransfer } from '../../../../../scripts/lib/transfer-compare.mjs';
import { beaconTag, resetBeacons } from './beacons';
import { siteEnv } from '../site-env';

export async function measureJs(
	browser: Browser,
	url: string,
	opts: { expectJs: RegExp[]; userAgent?: string }
): Promise<{ bytes: number; files: Map<string, number> }> {
	const context = await browser.newContext({ serviceWorkers: 'block', userAgent: opts.userAgent });
	try {
		const page = await context.newPage();
		const files = new Map<string, number>();
		const reads: Promise<void>[] = [];
		page.on('response', (res) => {
			const path = new URL(res.url()).pathname;
			if (!path.endsWith('.js')) return;
			reads.push(res.body().then((b) => void files.set(path, gzipSync(b, { level: 9 }).length)));
		});
		const late = opts.expectJs.map((re) =>
			page.waitForResponse((res) => re.test(new URL(res.url()).pathname))
		);
		await page.goto(url, { waitUntil: 'load' });
		await Promise.all(late);
		await page.waitForLoadState('networkidle');
		await Promise.all(reads);
		return { bytes: [...files.values()].reduce((s, n) => s + n, 0), files };
	} finally {
		await context.close();
	}
}

const jsFiles = (dir: string, sub: string) => {
	const d = join(dir, '_app', 'immutable', sub);
	return existsSync(d) ? readdirSync(d).filter((f) => f.endsWith('.js')) : [];
};

/**
 * File name of the analytics tracker chunk in the build, or undefined when it ships none. More than
 * one match throws (same rule as the oracle: never measure "the first" and leave the rest uncapped).
 */
export const findTracker = (dir: string): string | undefined => {
	const names = trackerChunkNames(dir);
	if (names.length > 1)
		throw new Error(`${names.length} tracker chunks in ${dir}: ${names.join(', ')}`);
	return names[0];
};

/** File name of the root error node (nodes/1.*.js), which the oracle counts on every route. */
export function errorNodeName(dir: string): string {
	const app = jsFiles(dir, 'entry').find((f) => f.startsWith('app.'))!;
	const m = /import\(`\.\.\/nodes\/(1\.[^`]+)`\)/.exec(
		readFileSync(join(dir, '_app', 'immutable', 'entry', app), 'utf8')
	);
	if (!m) throw new Error('root error node loader not found in entry/app');
	return m[1];
}

// The cross-checked routes are every hard-budget route in the build except CROSS_CHECK_EXEMPT. The
// Fair Housing checker is exempt: its island chunk is fetched from onMount, which the browser counts
// and the oracle does not, so the exact comparison would fail. Its initial JS is still gated by the
// oracle and its island is capped by fair-housing-checker.spec.ts.
const endsWith = (name: string) => new RegExp(`/${name.replace(/\./g, '\\.')}$`);

/** Registers the cross-check and headroom tests for one build; the spec file picks the project. */
export function budgetTransferTests(project: 'root' | 'configured', dir: string) {
	// The spec file is also collected by projects whose CI leg never builds `dir` (the sub leg has
	// only build-sub), so nothing may read the build at collection time when it is absent.
	if (!existsSync(join(dir, '_app'))) {
		test(`${project} build is present`, () => {
			test.skip(test.info().project.name !== project, `${project} build only`);
			throw new Error(`${dir} is not built`);
		});
		return;
	}
	// Derived here, after the early return: the sub CI leg collects this file without a build.
	const gated = checkBudget(dir)
		.rows.filter((r) => r.budget !== null)
		.map((r) => r.route.replace(/index\.html$/, ''))
		.filter((r) => !CROSS_CHECK_EXEMPT.includes(r));
	const tracker = findTracker(dir);
	const errorNode = errorNodeName(dir);
	const tag = beaconTag('budget');
	const userAgent = tracker ? `${devices['Desktop Chrome'].userAgent} ${tag}` : undefined;
	const { collector } = siteEnv(project);

	test.beforeEach(async ({ request }, testInfo) => {
		test.skip(testInfo.project.name !== project, `${project} build only`);
		// Beacons from the tagged page loads are removed so other specs' reads stay clean.
		if (tracker) await resetBeacons(request, collector, tag);
	});
	test.afterEach(async ({ request }, testInfo) => {
		if (tracker && testInfo.project.name === project) await resetBeacons(request, collector, tag);
	});

	test('the build ships the tracker exactly when the project requires it', () => {
		test.skip(test.info().project.name !== project, `${project} build only`);
		expect(tracker !== undefined, `tracker chunk in ${dir}`).toBe(project === 'configured');
	});

	test('the derived route list is CROSS_CHECK_ROUTES', () => {
		test.skip(test.info().project.name !== project, `${project} build only`);
		expect([...gated].sort()).toEqual([...CROSS_CHECK_ROUTES].sort());
	});

	for (const route of gated) {
		test(`oracle matches the browser: ${route}`, async ({ browser }, testInfo) => {
			const base = testInfo.project.use.baseURL!;
			const oracle = initialJs(dir, `${route}index.html`);
			const expectJs = [endsWith(errorNode), ...(tracker ? [endsWith(tracker)] : [])];
			const { bytes, files } = await measureJs(browser, new URL(route, base).href, {
				expectJs,
				userAgent
			});
			let measured = bytes;
			if (tracker) {
				const gz = [...files].find(([p]) => p.endsWith(`/${tracker}`))?.[1];
				expect(gz, `tracker chunk ${tracker} fetched`).toBeDefined();
				expect(gz!, 'tracker chunk gz bytes').toBeLessThanOrEqual(TRACKER_MAX_GZ);
				measured -= gz!;
			}
			const { ok, diff } = compareTransfer({ oracle, measured });
			console.log(`BUDGET ${project} ${route} oracle=${oracle} browser=${measured} diff=${diff}`);
			expect(ok, `${route}: oracle ${oracle} B vs browser ${measured} B (diff ${diff})`).toBe(true);
			expect(
				routeLimitErrors(route, oracle, bytes - measured),
				`${route} limit rules (headroom on page code, ${BUDGET_BYTES} B with tracker)`
			).toEqual([]);
		});
	}

	test('landing is under the budget', () => {
		expect(initialJs(dir, 'index.html')).toBeLessThan(BUDGET_BYTES);
	});
}
