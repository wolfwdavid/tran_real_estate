// Portfolio summary printout E2E (28-06, INV-17 / INV-18). Root, sub and configured projects through
// the no-network harness. Proves: printing starts only from the button, the toolbar and options box
// vanish in print media, the dated header, short disclaimer first and Important block last, the
// Sample data chip and row on sample printouts only (screen and print), page-break CSS on a
// 25-property summary plus a multi-page PDF, "Hide addresses" leaving no name or address in body
// text, title or URL (and the URL never carrying a hide flag), the empty and error states, axe at
// 375 and 1280, no sideways scroll at 320/375/1280, and zero RentCast or AI calls. Real properties
// are written straight into the app database ('tran', table 'portfolio') with synthetic values,
// because the print route reads that table and nothing else.
import type { Page } from '@playwright/test';
import { expectHydrated } from '../helpers/hydration';
import {
	AI_HOSTS,
	INVESTOR_TEST_OPTIONS,
	collectRequests,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	printCount,
	stubPrint,
	test
} from './helpers';

test.use(INVESTOR_TEST_OPTIONS);

const N = 25;
const SHORT = 'Not investment, legal, or tax advice.';

// Timeout: measured 1.2 s for "25 properties: page-break CSS and a multi-page PDF" (root, 2 workers,
// 2026-12-21). Cause: it seeds 25 rows, loads the print route, reads computed styles in print media
// and renders a PDF. 90 s keeps a 75x margin.
const BIG_MS = 90_000;

/** Same local-day rule as the app's localToday(). */
function today(): string {
	const d = new Date();
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const longToday = (): string =>
	new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const name = (i: number): string => `Zephyr Holding ${i + 1}`;
const address = (i: number): string => `${3100 + i * 7} Quillon Way, Harlow Springs, OK 74201`;

/** Opens the portfolio page once (creates the database), then writes n synthetic property rows. */
async function seedProperties(page: Page, n: number): Promise<void> {
	await page.goto('investor/portfolio/');
	await expectHydrated(page);
	await page.evaluate(
		async ({ n, day }) => {
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const req = indexedDB.open('tran');
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error);
			});
			const iso = new Date().toISOString();
			await new Promise<void>((resolve, reject) => {
				const tx = db.transaction('portfolio', 'readwrite');
				const store = tx.objectStore('portfolio');
				for (let i = 0; i < n; i++) {
					const units = (i % 4) + 1;
					store.add({
						id: `5a3b1e00-0000-4000-8700-${String(i + 1).padStart(12, '0')}`,
						ownerId: 'local',
						createdAt: iso,
						// Distinct stamps keep the list order stable (newest first).
						updatedAt: new Date(Date.now() - i * 1000).toISOString(),
						schemaVersion: 1,
						name: `Zephyr Holding ${i + 1}`,
						address: `${3100 + i * 7} Quillon Way, Harlow Springs, OK 74201`,
						propertyType: units > 1 ? 'multi-family' : 'single-family',
						units: Array.from({ length: units }, (_, u) => ({
							id: `5a3b1e00-0000-4000-8800-${String((i + 1) * 10 + u).padStart(12, '0')}`,
							// Address-like unit label: hide mode must not print it (CR-01).
							label: `9 Larkspur Way #${u + 1}`,
							rentCents: 90_000 + ((i + u) % 5) * 12_000,
							occupied: (i + u) % 5 !== 0,
							leaseEnd: (i + u) % 5 === 0 ? null : '2027-01-31'
						})),
						expenses: [
							{ id: `tax-${i}`, kind: 'tax', name: 'Property tax', unit: 'usd', cents: 15_000 },
							{ id: `ins-${i}`, kind: 'insurance', name: 'Insurance', unit: 'usd', cents: 6_000 }
						],
						paymentCents: i % 3 === 0 ? null : 90_000,
						loanBalance: i % 3 === 1 ? null : { cents: 15_000_000, enteredOn: day },
						valueEstimate: i % 4 === 2 ? null : { cents: 28_000_000, enteredOn: day },
						notes: '',
						analyzerVersion: 1
					});
				}
				tx.oncomplete = () => resolve();
				tx.onerror = () => reject(tx.error);
			});
			db.close();
		},
		{ n, day: today() }
	);
}

async function openPrint(page: Page, query = ''): Promise<void> {
	await page.goto(`print/portfolio/${query}`);
	await expect(page.locator('[data-ready]')).toBeAttached();
}

const printButton = (page: Page) => page.getByRole('button', { name: 'Print or save as PDF' });
const sheet = (page: Page) => page.locator('article.print-sheet');

test('sample: chip, sample row, sentence and dated title on screen and in print media', async ({
	page
}) => {
	const outbound = collectRequests(page, [...AI_HOSTS, 'api.rentcast.io']);
	await openPrint(page, '?sample=1');
	await expect(sheet(page).locator('[data-provenance-chip="sample"]')).toBeVisible();
	await expect(
		sheet(page).getByText(
			'Sample data: the properties and every figure in this printout are made up.'
		)
	).toBeVisible();
	await expect(page.locator('[data-summary-sample-row]')).toBeVisible();
	await expect(page).toHaveTitle(`Portfolio summary - ${today()}`);
	await page.emulateMedia({ media: 'print' });
	await expect(sheet(page).locator('[data-provenance-chip="sample"]')).toBeVisible();
	await expect(page.locator('[data-summary-sample-row]')).toBeVisible();
	await page.emulateMedia({ media: 'screen' });
	expect(outbound).toEqual([]);
});

test('real rows: no sample chip or row, dated header, short disclaimer first, Important last, print only on click', async ({
	page
}) => {
	const outbound = collectRequests(page, [...AI_HOSTS, 'api.rentcast.io']);
	await stubPrint(page);
	await seedProperties(page, 3);
	await openPrint(page);
	await expect(page.locator('[data-provenance-chip]')).toHaveCount(0);
	await expect(page.locator('[data-summary-sample-row]')).toHaveCount(0);
	await expect(page).toHaveTitle(`Portfolio summary - ${today()}`);
	await expect(sheet(page)).toContainText(`Prepared ${longToday()}`);
	await expect(printButton(page)).toBeFocused();

	// Never prints on load; one click, one print call.
	expect(await printCount(page)).toBe(0);
	await printButton(page).click();
	await expect.poll(() => printCount(page)).toBe(1);

	// Print media: toolbar and options box hidden; order of the header and closing blocks.
	await page.emulateMedia({ media: 'print' });
	await expect(printButton(page)).toBeHidden();
	await expect(page.locator('[data-print-hidden]').first()).toBeHidden();
	await expect(page.locator('[data-summary-options]')).toBeHidden();
	await expect(sheet(page).locator('[data-print-disclaimer-short]')).toHaveText(SHORT);
	await expect(sheet(page).locator('[data-print-important]')).toBeVisible();
	const order = await page.evaluate(() => {
		const article = document.querySelector('article.print-sheet')!;
		const top = article.querySelector('[data-print-disclaimer-short]')!;
		const end = article.querySelector('[data-print-important]')!;
		const sections = [...article.querySelectorAll('section')];
		return {
			topFirst: Boolean(top.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING),
			endIsLast: sections.at(-1) === end
		};
	});
	expect(order).toEqual({ topFirst: true, endIsLast: true });
	await page.emulateMedia({ media: 'screen' });
	expect(await printCount(page)).toBe(1);

	// The URL carries nothing: no property, no hide flag.
	expect(new URL(page.url()).search).toBe('');
	expect(outbound).toEqual([]);
});

test('25 properties: page-break CSS and a multi-page PDF', async ({ page }) => {
	test.setTimeout(BIG_MS);
	await seedProperties(page, N);
	await openPrint(page);
	await expect(page.locator('[data-summary-row]')).toHaveCount(N);
	await page.emulateMedia({ media: 'print' });
	const css = await page.evaluate(() => {
		const rows = [...document.querySelectorAll('[data-summary-row]')].map((r) => {
			const s = getComputedStyle(r);
			return s.breakInside;
		});
		const totals = document.querySelector('.summary-totals')!;
		return {
			rows,
			thead: getComputedStyle(document.querySelector('[data-summary-table] thead')!).display,
			totalsBreak: getComputedStyle(totals).breakInside
		};
	});
	expect(css.rows).toHaveLength(N);
	expect(css.rows.filter((v) => v !== 'avoid')).toEqual([]);
	expect(css.thead).toBe('table-header-group');
	expect(css.totalsBreak).toBe('avoid');

	const pdf = await page.pdf({ preferCSSPageSize: true });
	// Page-tree nodes each carry a /Count; the root holds the total, so take the largest.
	const pages = Math.max(
		0,
		...[...pdf.toString('latin1').matchAll(/\/Count\s+(\d+)/g)].map((m) => Number(m[1]))
	);
	expect(pages).toBeGreaterThan(1);
	// Budget: measured 8 pages for 25 properties (Chromium, 2026-12-21, root, 2 workers); 10 keeps
	// a 25% margin and still fails if a row-per-page layout (25+) ever appears.
	expect(pages).toBeLessThanOrEqual(10);
	await page.emulateMedia({ media: 'screen' });
});

test('hide addresses: no name or address in body text, title or URL; numbered labels; untick restores', async ({
	page
}) => {
	test.setTimeout(BIG_MS);
	await seedProperties(page, N);
	await openPrint(page);
	const urlBefore = page.url();
	const leaks = Array.from({ length: N }, (_, i) => [
		name(i),
		address(i),
		`${3100 + i * 7} Quillon`
	]).flat();
	leaks.push('Larkspur');

	// Screen media, then print media: addresses shown first.
	const bodyText = () => page.evaluate(() => document.body.innerText);
	const title = () => page.evaluate(() => document.title);
	expect(await bodyText()).toContain(address(0));

	await page.locator('#hide-addresses').check();
	for (const media of ['screen', 'print'] as const) {
		await page.emulateMedia({ media });
		const text = await bodyText();
		const t = await title();
		for (const needle of leaks) {
			expect(text, `"${needle}" in body text (${media})`).not.toContain(needle);
			expect(t, `"${needle}" in title (${media})`).not.toContain(needle);
		}
		expect(t).toBe(`Portfolio summary - ${today()}`);
	}
	await page.emulateMedia({ media: 'screen' });

	const labels = await page.locator('[data-summary-row] th[scope="row"]').allInnerTexts();
	expect(labels).toHaveLength(N);
	for (const l of labels) expect(l.trim().split(/\r?\n/)[0]).toMatch(/^Property \d+$/);
	const leaseLabels = await page.locator('[data-lease-row]').allInnerTexts();
	expect(leaseLabels.length).toBeGreaterThan(0);
	for (const l of leaseLabels) {
		expect(l).toMatch(/Property \d+, Unit \d+/);
		expect(l).not.toContain('Quillon');
		expect(l).not.toContain('Zephyr');
	}

	// URL: unchanged, no address, no hide flag.
	expect(page.url()).toBe(urlBefore);
	expect(new URL(page.url()).search).toBe('');
	expect(page.url().toLowerCase()).not.toMatch(/hide|quillon|zephyr/);

	await page.locator('#hide-addresses').uncheck();
	expect(await bodyText()).toContain(address(0));
});

test('empty: nothing seeded and no sample flag shows Nothing to print yet, no print button, no network', async ({
	page
}) => {
	const outbound = collectRequests(page, [...AI_HOSTS, 'api.rentcast.io']);
	await page.goto('print/portfolio/');
	await expect(page.locator('[data-not-found-panel]')).toBeVisible();
	await expect(page.getByText('Nothing to print yet')).toBeVisible();
	await expect(printButton(page)).toHaveCount(0);
	await expectNoAxeViolations(page, 'portfolio print, empty');
	expect(outbound).toEqual([]);
});

test('error: an unreadable database shows the error panel', async ({ page }) => {
	await page.addInitScript(() => {
		// Make every IndexedDB open fail so listProperties() rejects.
		indexedDB.open = () => {
			throw new Error('blocked for test');
		};
	});
	await page.goto('print/portfolio/');
	await expect(page.locator('[data-summary-error]')).toBeVisible();
	await expect(page.getByText('The summary could not be prepared')).toBeVisible();
	await expect(printButton(page)).toHaveCount(0);
	await expectNoAxeViolations(page, 'portfolio print, error');
});

test('axe at 1280 and 375 and no sideways scroll at 320, 375 and 1280', async ({ page }) => {
	test.setTimeout(BIG_MS);
	const outbound = collectRequests(page, [...AI_HOSTS, 'api.rentcast.io']);
	await seedProperties(page, N);
	await openPrint(page);
	for (const [width, label] of [
		[1280, 'ready real'],
		[375, 'ready real']
	] as const) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoAxeViolations(page, `portfolio print ${label} at ${width}`);
	}
	await page.locator('#hide-addresses').check();
	for (const width of [1280, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoAxeViolations(page, `portfolio print hidden at ${width}`);
	}
	for (const width of [320, 375, 1280]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page);
	}
	expect(outbound).toEqual([]);
});

test('sample: axe at 1280 and 375', async ({ page }) => {
	await openPrint(page, '?sample=1');
	for (const width of [1280, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoAxeViolations(page, `portfolio print sample at ${width}`);
		await expectNoHorizontalScroll(page);
	}
});

test.describe('evening in a US timezone', () => {
	test.use({ timezoneId: 'America/Los_Angeles' });

	test('title and header show the local day, not the UTC day', async ({ page }) => {
		// 8 pm on Jun 1 in Los Angeles is already Jun 2 in UTC.
		await page.clock.setFixedTime(new Date('2026-06-02T03:00:00Z'));
		await openPrint(page, '?sample=1');
		await expect(page).toHaveTitle('Portfolio summary - 2026-06-01');
		await expect(sheet(page)).toContainText('Prepared Jun 1, 2026');
	});
});
