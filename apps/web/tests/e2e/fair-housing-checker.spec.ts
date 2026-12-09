import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { checkFairHousing } from '@tran/core/fair-housing/check';
import { EXAMPLE_AD, EXAMPLE_PHRASES } from '@tran/core/fair-housing/example';
import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from '@tran/core/fair-housing/version';
import { expectHydrated } from './helpers/hydration';

// PUB-01, PUB-02, PUB-05 end to end for /tools/fair-housing-checker/ (22-03). The trust page cites
// this file for "the Fair Housing checker sends nothing": the zero-network test below and its
// non-vacuity controls are the evidence, within the limits its recorder states. Runs on root and sub.

const ROUTE = 'tools/fair-housing-checker/';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// The route budget (60 KB, 58 KB page cap in the oracle) measures the INITIAL shell only. The lazy
// checker (island + lexicon + icons) is capped separately at 12 KB, so the whole page is at most
// 72 KB gz. This gate is not stricter than that.
const INITIAL_CAP = 58 * 1024;
const ISLAND_CAP = 12 * 1024;
const TOTAL_CAP = 72 * 1024;
const FORBIDDEN =
	/\b(pass|passes|passed|compliant|clear|safe|safely|approved|verified|certified)\b/i;
// Neutral copy with no listed phrase; the first test proves that against the real lexicon.
const NEUTRAL = 'Two bedrooms, hardwood floors, laundry in the unit.';

declare global {
	interface Window {
		__announce: number;
		__xss?: number;
	}
}

/** Loads the route and waits for hydration, then for the lazy island (the Check copy button). */
async function open(page: Page) {
	const res = await page.goto(ROUTE);
	expect(res?.status(), `status for ${ROUTE}`).toBe(200);
	await expectHydrated(page);
	await expect(page.getByRole('button', { name: 'Check copy' })).toBeVisible();
}

const box = (page: Page) => page.getByRole('textbox', { name: /ad copy/i });
const check = (page: Page) => page.getByRole('button', { name: 'Check copy', exact: true });
const status = (page: Page) => page.locator('main [role="status"]');
const results = (page: Page) => page.locator('section[aria-labelledby="results-heading"]');

// How long the zero-network test keeps listening after the last press, so a send put off with a
// timer or an idle callback is still seen. A send deferred longer than this is not covered.
const SETTLE_MS = 1000;

/**
 * Every request the page makes from now on breaks "sends nothing": any resource type (fetch, XHR,
 * beacon ping, image, script, EventSource, ...) to any origin, this site included. data: and blob:
 * URLs never leave the browser. WebSocket connections are not `request` events in Playwright, so
 * they have their own listener. Call it only after the island has loaded and the network is idle.
 * Not covered: service-worker requests (never page events) and WebRTC.
 */
function recordRequests(page: Page): string[] {
	const seen: string[] = [];
	page.on('request', (req) => {
		if (!/^(data|blob):/.test(req.url())) seen.push(`${req.resourceType()} ${req.url()}`);
	});
	page.on('websocket', (ws) => seen.push(`websocket ${ws.url()}`));
	return seen;
}

test('the neutral sentence has no listed phrase in the real lexicon', () => {
	expect(checkFairHousing(NEUTRAL)).toEqual([]);
	expect(checkFairHousing(EXAMPLE_AD).length).toBe(EXAMPLE_PHRASES.length);
});

test('zero network: pasting and checking copy sends nothing (PUB-01)', async ({ page }) => {
	await open(page);
	await page.waitForLoadState('networkidle');
	const seen = recordRequests(page);
	await box(page).fill(EXAMPLE_AD);
	await check(page).click();
	await expect(status(page)).toHaveText(/\d+ listed phrases? found/);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await check(page).click();
	await expect(status(page)).toHaveText(/\d+ listed phrases? found/);
	await page.waitForTimeout(SETTLE_MS);
	expect(seen).toEqual([]);
});

// Non-vacuity: each control plants one same-origin send of a kind the page could use, and the
// recorder must report it. The deferred one fires inside the settle window, not before it.
const CONTROLS: [string, RegExp, () => void][] = [
	[
		'fetch',
		/^fetch /,
		// eslint-disable-next-line no-restricted-syntax -- control request proving the recorder catches fetches
		() => void fetch(new URL('../../sitemap.xml', location.href))
	],
	[
		'beacon',
		/^ping /,
		() => void navigator.sendBeacon(new URL('../../sitemap.xml', location.href))
	],
	[
		'image',
		/^image /,
		() => void (new Image().src = new URL('../../sitemap.xml', location.href).href)
	],
	[
		'deferred beacon',
		/^ping /,
		() =>
			void setTimeout(() => navigator.sendBeacon(new URL('../../sitemap.xml', location.href)), 500)
	]
];
for (const [name, shape, plant] of CONTROLS) {
	test(`zero-network recorder is not vacuous: a same-origin ${name} is caught`, async ({
		page
	}) => {
		await open(page);
		await page.waitForLoadState('networkidle');
		const seen = recordRequests(page);
		await page.evaluate(plant);
		await page.waitForTimeout(SETTLE_MS);
		expect(seen).toHaveLength(1);
		expect(seen[0]).toMatch(shape);
		expect(seen[0]).toMatch(/\/sitemap\.xml$/);
	});
}

test('example shows marked phrases with reasons and no action controls beyond Check copy (D-02, D-03)', async ({
	page
}) => {
	await open(page);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await expect(box(page)).toHaveValue(EXAMPLE_AD);
	await expect(status(page)).toHaveText('');
	await expect(results(page).locator('ol')).toHaveCount(0);

	await check(page).click();
	const marks = results(page).locator('mark');
	await expect(marks).toHaveCount(EXAMPLE_PHRASES.length);
	for (const [i, p] of EXAMPLE_PHRASES.entries())
		await expect(marks.nth(i)).toContainText(p.phrase);

	const items = results(page).locator('ol > li');
	await expect(items).toHaveCount(EXAMPLE_PHRASES.length);
	for (const [i, p] of EXAMPLE_PHRASES.entries()) {
		await expect(items.nth(i)).toContainText(p.phrase);
		await expect(items.nth(i)).toContainText('Why it is listed');
		await expect(items.nth(i)).toContainText('Suggested wording');
	}
	await expect(results(page).getByText('Listed as discriminatory wording').first()).toBeVisible();
	await expect(results(page).getByText('Listed as wording to review').first()).toBeVisible();
	await expect(results(page).getByRole('heading', { level: 3 })).toHaveText([
		'Your copy, with listed phrases marked',
		'Listed phrases'
	]);

	const names = await page.locator('main').getByRole('button').allInnerTexts();
	expect(names.map((n) => n.trim())).toEqual(['Check copy', 'Try an example']);
	await expect(
		page.getByRole('button', { name: /use alternative|copy text|apply|clear|share|download/i })
	).toHaveCount(0);
});

test('one announcement per press, including a repeat press; no check while typing (D-01)', async ({
	page
}) => {
	await open(page);
	await expect(page.locator('main [role="status"], main [aria-live]')).toHaveCount(1);
	await page.evaluate(() => {
		window.__announce = 0;
		const node = document.querySelector('main [role="status"]')!;
		// Counts the moments non-empty text is inserted into the live region.
		new MutationObserver((records) => {
			for (const r of records) {
				const added = [...r.addedNodes].some((n) => (n.textContent ?? '').trim() !== '');
				const edited = r.type === 'characterData' && (r.target.textContent ?? '').trim() !== '';
				if (added || edited) window.__announce++;
			}
		}).observe(node, { childList: true, subtree: true, characterData: true });
	});
	const announced = () => page.evaluate(() => window.__announce);

	// Typing alone checks nothing and announces nothing.
	await box(page).pressSequentially('Sunny two-bedroom, ');
	await expect(status(page)).toHaveText('');
	await expect(results(page).locator('ol')).toHaveCount(0);
	expect(await announced()).toBe(0);

	await box(page).fill(EXAMPLE_AD);
	await check(page).click();
	await expect(status(page)).toHaveText('3 listed phrases found.');
	expect(await announced()).toBe(1);

	// Same text, second press: announced again.
	await check(page).click();
	await expect(status(page)).toHaveText('3 listed phrases found.');
	await expect.poll(announced).toBe(2);

	// Editing clears the results and says nothing new.
	await box(page).pressSequentially(' x');
	await expect(status(page)).toHaveText('');
	await expect(results(page).locator('ol')).toHaveCount(0);
	expect(await announced()).toBe(2);
});

for (const [label, value] of [
	['empty', ''],
	['whitespace-only', '   \n  ']
] as const) {
	test(`${label} submit shows the error, marks the box invalid and focuses it`, async ({
		page
	}) => {
		await open(page);
		await box(page).fill(value);
		await check(page).click();
		await expect(status(page)).toHaveText('Add some ad copy to check, then press Check copy.');
		await expect(box(page)).toHaveAttribute('aria-invalid', 'true');
		await expect(box(page)).toBeFocused();
		await expect(results(page).locator('ol')).toHaveCount(0);
	});
}

test('markup pasted into the box renders as text, never as elements', async ({ page }) => {
	await open(page);
	const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
	await box(page).fill(`${payload} ${EXAMPLE_PHRASES[0].phrase}`);
	await check(page).click();
	await expect(results(page).locator('mark')).toHaveCount(1);
	await expect(results(page).locator('mark').locator('xpath=..')).toContainText(payload);
	expect(await page.evaluate(() => window.__xss)).toBeUndefined();
	await expect(results(page).locator('img, script')).toHaveCount(0);
});

test('zero findings reads "No listed phrases found." and no pass language appears (D-16, PUB-02)', async ({
	page
}) => {
	const visible = async () =>
		(await page.locator('main').innerText()).replace(/it is not a compliance review/i, '');
	const expectNoPassLanguage = async (state: string) => {
		const text = await visible();
		expect(text, `${state}: forbidden word`).not.toMatch(FORBIDDEN);
		expect(text, `${state}: "no violations"`).not.toMatch(/no violations/i);
		expect(text, `${state}: compliance wording`).not.toMatch(/\bcompliance\b/i);
	};

	await open(page);
	await expectNoPassLanguage('empty');

	await box(page).fill(NEUTRAL);
	await check(page).click();
	await expect(status(page)).toHaveText('No listed phrases found.');
	await expect(results(page)).toContainText(
		`Checked against ${LEXICON_ENTRY_COUNT} listed phrases, version ${LEXICON_VERSION}.`
	);
	await expect(results(page).locator('mark')).toHaveCount(0);
	await expectNoPassLanguage('zero findings');
});

for (const width of [375, 1280]) {
	test(`axe: empty, findings and zero findings at ${width}px (PUB-05)`, async ({ page }) => {
		await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
		await open(page);
		const scan = async (state: string) => {
			const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
			expect(
				violations.map((v) => `${state} ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
				state
			).toEqual([]);
		};
		await scan('empty');

		await page.getByRole('button', { name: 'Try an example' }).click();
		await check(page).click();
		await expect(results(page).locator('mark')).toHaveCount(EXAMPLE_PHRASES.length);
		await scan('findings');

		await box(page).fill(NEUTRAL);
		await check(page).click();
		await expect(status(page)).toHaveText('No listed phrases found.');
		await scan('zero findings');
	});
}

test('when the island chunk cannot load, the shell shows the failure alert and stays axe clean', async ({
	page
}) => {
	// The island is the only JS file carrying the marker, so find it by body and abort just that one.
	let aborted = 0;
	await page.route('**/_app/immutable/**/*.js', async (route) => {
		const res = await route.fetch();
		if ((await res.text()).includes('data-fh-checker')) {
			aborted++;
			await route.abort('failed');
		} else {
			await route.fulfill({ response: res });
		}
	});
	const res = await page.goto(ROUTE);
	expect(res?.status()).toBe(200);
	await expectHydrated(page);
	const alert = page.locator('main [role="alert"]');
	await expect(alert).toContainText('The checker could not load');
	await expect(alert).toContainText('Reload the page to try again. Nothing was sent.');
	expect(aborted, 'the island request was intercepted').toBeGreaterThan(0);
	await expect(page.getByRole('button', { name: 'Check copy' })).toHaveCount(0);
	const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
});

test.describe('lazy island size and timing (D-17)', () => {
	test.use({ serviceWorkers: 'block' });

	test('initial shell, lazy checker and total stay in budget; nothing is fetched after Check copy', async ({
		page
	}) => {
		const order: string[] = []; // .js request paths in the order the browser asked for them
		const gz = new Map<string, number>();
		const islandHits: string[] = [];
		const reads: Promise<void>[] = [];
		page.on('request', (req) => {
			const path = new URL(req.url()).pathname;
			if (path.endsWith('.js')) order.push(path);
		});
		page.on('response', (res) => {
			const path = new URL(res.url()).pathname;
			if (!path.endsWith('.js')) return;
			reads.push(
				res.body().then((b) => {
					gz.set(path, gzipSync(b, { level: 9 }).length);
					if (b.toString('utf8').includes('data-fh-checker')) islandHits.push(path);
				})
			);
		});
		await open(page);
		await page.waitForLoadState('networkidle');
		await Promise.all(reads);

		expect(islandHits, 'exactly one chunk carries the island marker').toHaveLength(1);
		const islandPath = islandHits[0];

		// Lazy = the island chunk and everything the browser asked for after it (its lexicon, check
		// engine and icon chunks). The island is imported from onMount, so it is the first lazy request.
		const lazy = order.slice(order.indexOf(islandPath));
		const initial = order.slice(0, order.indexOf(islandPath));
		const sum = (paths: string[]) => paths.reduce((n, p) => n + (gz.get(p) ?? 0), 0);
		const lazyBytes = sum(lazy);
		const initialBytes = sum(initial);
		console.log(
			`CHECKER island=${gz.get(islandPath)} lazy=${lazyBytes} initial=${initialBytes} total=${lazyBytes + initialBytes} lazyFiles=${JSON.stringify(lazy.map((p) => [p.split('/').pop(), gz.get(p)]))}`
		);

		// The lazy chunks are a dynamic import: none is named in the prerendered HTML.
		const html = await (await page.request.get(ROUTE)).text();
		for (const p of lazy) {
			expect(html, `prerendered HTML references lazy chunk ${p}`).not.toContain(
				p.split('/').pop()!
			);
		}

		expect(initialBytes, 'initial shell gz JS').toBeLessThanOrEqual(INITIAL_CAP);
		expect(lazyBytes, 'island plus the chunks it pulls in, gz').toBeLessThanOrEqual(ISLAND_CAP);
		expect(initialBytes + lazyBytes, 'total gz JS up to network idle').toBeLessThanOrEqual(
			TOTAL_CAP
		);

		const before = order.length;
		const late = recordLateJs(page);
		await box(page).fill(EXAMPLE_AD);
		await check(page).click();
		await expect(status(page)).toHaveText('3 listed phrases found.');
		await page.waitForLoadState('networkidle');
		expect(late).toEqual([]);
		expect(order.length).toBe(before);
	});
});

function recordLateJs(page: Page): string[] {
	const late: string[] = [];
	page.on('request', (req) => {
		if (new URL(req.url()).pathname.endsWith('.js')) late.push(req.url());
	});
	return late;
}

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('the shell still shows the heading, scope facts and the JavaScript sentence', async ({
		page
	}) => {
		const res = await page.goto(ROUTE);
		expect(res?.status()).toBe(200);
		// frame-guard.js keeps <html hidden> until script runs (site-wide), so assert the prerendered
		// DOM, not visibility.
		await expect(page.locator('h1')).toHaveText('Fair Housing copy checker');
		const scope = page.locator('section[aria-labelledby="scope-heading"]');
		await expect(scope).toContainText(LEXICON_VERSION);
		await expect(scope).toContainText(String(LEXICON_ENTRY_COUNT));
		// Playwright reads <noscript> text as empty here, so check the markup.
		expect(await page.locator('main noscript').innerHTML()).toContain(
			'The checker needs JavaScript to run in your browser.'
		);
		await expect(page.locator('button', { hasText: 'Check copy' })).toHaveCount(0);
	});
});
