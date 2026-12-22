// Rate and rent grid E2E (28-03, INV-15 / INV-16). Proves on the real page: the grid builds only from the
// saved deal (never the what-if sliders), its saved cell equals the Results figure, the chunk is requested
// once and only when the row is open and the grid can show, nothing is written to IndexedDB, the page never
// scrolls sideways at 320/375/1280 with the rate header kept visible at 375, and axe is clean.
import type { Locator, Page } from '@playwright/test';
import { analyze, REFERENCE_CASES } from '@tran/core/finance';
import { pct, ratio, usd } from '@tran/core/format';
import {
	AI_HOSTS,
	INVESTOR_TEST_OPTIONS,
	RENTCAST_ORIGIN,
	collectRequests,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	test
} from './helpers';

test.use(INVESTOR_TEST_OPTIONS);

async function type(page: Page, selector: string, value: string): Promise<void> {
	const field = page.locator(selector);
	await field.fill(value);
	await field.press('Tab');
}

/** A fresh analyzer with the sample deal (?sample=1 ignores any restored draft). */
async function startSample(page: Page): Promise<void> {
	await page.goto('investor/analyze/?sample=1');
	await expect(page.locator('#results [data-metric="cashFlow"]')).toHaveText('$184');
}

async function save(page: Page): Promise<void> {
	await page.getByRole('button', { name: /^Save (deal|changes)$/ }).click();
	await expect(page.locator('[data-save-status]')).toContainText('Saved');
	await expect(page).toHaveURL(/\?id=/);
}

/** A saved sample deal, optionally after editing fields first. */
async function savedSample(page: Page, edit?: () => Promise<void>): Promise<void> {
	await startSample(page);
	await edit?.();
	await save(page);
}

const section = (page: Page) => page.locator('[data-rate-rent-grid]');
const summary = (page: Page) => section(page).locator('summary');
const gate = (page: Page, kind: string) => section(page).locator(`[data-grid-gate="${kind}"]`);
const savedCell = (page: Page) => page.locator('[data-grid-saved-cell]');
const region = (page: Page) => page.locator('[data-grid-region]');

async function openGrid(page: Page): Promise<void> {
	await summary(page).click();
	await expect(region(page)).toBeVisible();
}

const pick = (page: Page, label: string) => page.getByRole('radio', { name: label }).check();

/** The saved cell's text without the word "Saved", whitespace collapsed. */
async function savedText(page: Page): Promise<string> {
	const raw = (await savedCell(page).textContent()) ?? '';
	return raw.replace(/Saved/, '').replace(/\s+/g, ' ').trim();
}

const results = {
	cashFlow: (page: Page) => page.locator('#results p[data-metric="cashFlow"]'),
	coc: (page: Page) => page.locator('#results div[data-metric="coc"] dd span').first(),
	dscr: (page: Page) => page.locator('#results div[data-metric="dscr"] dd span').first()
};

/** Every IndexedDB write the page makes (put, add, delete, clear on any object store). */
async function countWrites(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const w = window as unknown as { __idbWrites: number };
		w.__idbWrites = 0;
		const proto = IDBObjectStore.prototype as unknown as Record<
			string,
			(...a: unknown[]) => unknown
		>;
		for (const m of ['put', 'add', 'delete', 'clear']) {
			const original = proto[m]!;
			proto[m] = function (this: unknown, ...a: unknown[]) {
				w.__idbWrites++;
				return original.apply(this, a);
			};
		}
	});
}
const writes = (page: Page): Promise<number> =>
	page.evaluate(() => (window as unknown as { __idbWrites: number }).__idbWrites);

async function rows(page: Page, store: string): Promise<string> {
	return page.evaluate(
		(name) =>
			new Promise<string>((resolve, reject) => {
				const open = indexedDB.open('tran');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const get = open.result.transaction(name, 'readonly').objectStore(name).getAll();
					get.onerror = () => reject(get.error);
					get.onsuccess = () => {
						open.result.close();
						resolve(JSON.stringify(get.result));
					};
				};
			}),
		store
	);
}

/** Counts JS responses whose body holds a grid-only string literal (the lazy chunk). */
function countGridChunk(page: Page): () => Promise<number> {
	const bodies: Promise<boolean>[] = [];
	page.on('response', (r) => {
		if (!/\.js(\?|$)/.test(r.url())) return;
		bodies.push(
			r
				.text()
				.then((t) => t.includes('data-grid-saved-cell'))
				.catch(() => false)
		);
	});
	return async () => (await Promise.all(bodies)).filter(Boolean).length;
}

const rowCount = (page: Page) => page.locator('[data-grid-table] tbody tr');

test('not saved: the gate note shows and no grid chunk is requested', async ({ page }) => {
	const chunks = countGridChunk(page);
	await startSample(page);
	await summary(page).click();
	await expect(gate(page, 'not-saved')).toBeVisible();
	await expect(region(page)).toHaveCount(0);
	await page.waitForLoadState('networkidle'); // every request has settled; the body match below stays as the check
	expect(await chunks()).toBe(0);
});

test('saved deal: 9 by 9 table, defaults to cash flow, saved cell equals Results and the formatters', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await savedSample(page);
	await openGrid(page);
	await expect(page.getByRole('radio', { name: 'Monthly cash flow' })).toBeChecked();
	await expect(rowCount(page)).toHaveCount(9);
	await expect(page.locator('[data-grid-table] thead th')).toHaveCount(10);

	const a = analyze(REFERENCE_CASES.find((c) => c.id === 'A')!.inputs);
	const cases = [
		['Monthly cash flow', results.cashFlow, usd(a.cashFlowMonthly!)],
		['Cash-on-cash', results.coc, pct(a.cocPct!, 1)],
		['DSCR', results.dscr, ratio(a.dscr!, 2)]
	] as const;
	for (const [label, shown, expected] of cases) {
		await pick(page, label);
		await expect(savedCell(page)).toHaveCount(1);
		const text = await savedText(page);
		const resultText = ((await shown(page).textContent()) ?? '').replace(/\s+/g, ' ').trim();
		expect(text, `${label} saved cell vs Results`).toBe(resultText);
		expect(text, `${label} saved cell vs analyze()`).toBe(expected);
	}
});

test('editing a field gates the grid as unsaved; saving brings it back', async ({ page }) => {
	await savedSample(page);
	await openGrid(page);
	await type(page, '#other-income', '50');
	await expect(gate(page, 'unsaved')).toBeVisible();
	await expect(region(page)).toHaveCount(0);
	await save(page);
	await expect(region(page)).toBeVisible();
	await expect(page.getByRole('radio', { name: 'Monthly cash flow' })).toBeChecked();
	await expect(savedCell(page)).toContainText('$');
});

test('what-if sliders do not change the grid (moving), and Apply gates it until saved', async ({
	page
}) => {
	await savedSample(page);
	await openGrid(page);
	const before = await savedText(page);
	const tableBefore = await page.locator('[data-grid-table]').innerText();
	expect(before).toBe('$184');

	await page.locator('[data-sensitivity] summary').click();
	const rent = page.getByRole('slider', { name: 'What-if rent' });
	await expect(rent).toBeVisible();
	await rent.focus();
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
	await expect(page.locator('[data-sens-row="cashFlow"] td').nth(1)).not.toContainText('$184');
	// Moving is not applying: the grid is untouched, text for text.
	expect(await savedText(page)).toBe(before);
	expect(await page.locator('[data-grid-table]').innerText()).toBe(tableBefore);

	// Apply edits the form, which is an unsaved change: the grid steps aside and never shows slider figures.
	await page.locator('[data-sens-apply]').click();
	await expect(gate(page, 'unsaved')).toBeVisible();
	await save(page);
	await expect(region(page)).toBeVisible();
	await expect(savedCell(page)).toHaveCount(1);
	expect(await savedText(page)).toBe(
		((await results.cashFlow(page).textContent()) ?? '').replace(/\s+/g, ' ').trim()
	);
});

test('lazy chunk: none before the row opens, none when not saved, exactly one once open', async ({
	page
}) => {
	const chunks = countGridChunk(page);
	await savedSample(page);
	await page.waitForLoadState('networkidle');
	expect(await chunks()).toBe(0);
	await openGrid(page);
	expect(await chunks()).toBe(1);
	// Closing and reopening never requests it again.
	await summary(page).click();
	await summary(page).click();
	await expect(region(page)).toBeVisible();
	expect(await chunks()).toBe(1);
});

test('writes nothing: opening and switching figures leave IndexedDB untouched, no RentCast or AI calls', async ({
	page
}) => {
	const external = collectRequests(page, [new URL(RENTCAST_ORIGIN).host, ...AI_HOSTS]);
	await countWrites(page);
	await savedSample(page);
	await page.waitForTimeout(900);
	const before = {
		n: await writes(page),
		draft: await rows(page, 'investorDraft'),
		deals: await rows(page, 'deals')
	};
	await openGrid(page);
	await pick(page, 'Cash-on-cash');
	await pick(page, 'DSCR');
	await pick(page, 'Monthly cash flow');
	await page.waitForTimeout(1200);
	expect(await writes(page)).toBe(before.n);
	expect(await rows(page, 'investorDraft')).toBe(before.draft);
	expect(await rows(page, 'deals')).toBe(before.deals);
	expect(external).toEqual([]);
});

test('static table: no grid role, no focusable cell, clicking a cell changes nothing', async ({
	page
}) => {
	await savedSample(page);
	await openGrid(page);
	await expect(page.locator('[role="grid"]')).toHaveCount(0);
	await expect(page.locator('[data-grid-table] [tabindex]')).toHaveCount(0);
	const url = page.url();
	const form = await page
		.locator('#analyzer-form')
		.evaluate((f) => JSON.stringify(Array.from(new FormData(f as HTMLFormElement).entries())));
	const cells = page.locator('[data-grid-table] tbody td');
	await cells.nth(0).click();
	await cells.nth(40).click();
	await savedCell(page).click();
	expect(page.url()).toBe(url);
	expect(
		await page
			.locator('#analyzer-form')
			.evaluate((f) => JSON.stringify(Array.from(new FormData(f as HTMLFormElement).entries())))
	).toBe(form);
	await expect(gate(page, 'unsaved')).toHaveCount(0);
});

for (const width of [1280, 375, 320]) {
	test(`layout at ${width}: no sideways page scroll, region named and reachable`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await savedSample(page);
		await openGrid(page);
		await expectNoHorizontalScroll(page);
		await expect(page.getByRole('region', { name: 'Rate and rent grid' }).last()).toBeVisible();
		await expect(region(page)).toHaveAttribute('tabindex', '0');
		await expect(region(page)).toHaveAccessibleName('Rate and rent grid');
		// The picker's last radio is the tab stop before the scroll region.
		await page.getByRole('radio', { name: 'DSCR' }).focus();
		await page.keyboard.press('Tab');
		await expect(region(page)).toBeFocused();
		if (width === 1280) return;
		const box = async (l: Locator) => (await l.boundingBox())!;
		const geometry = await region(page).evaluate((r) => {
			r.scrollLeft = r.scrollWidth;
			return { scrollable: r.scrollWidth > r.clientWidth, left: r.scrollLeft };
		});
		expect(geometry.scrollable).toBe(true);
		expect(geometry.left).toBeGreaterThan(0);
		const r = await box(region(page));
		const head = await box(page.locator('[data-grid-table] tbody th').first());
		expect(head.x).toBeGreaterThanOrEqual(r.x - 1);
		expect(head.x + head.width).toBeLessThanOrEqual(r.x + r.width + 1);
		await expectNoHorizontalScroll(page);
	});
}

/** The saved column sits in the middle of the visible area right of the pinned rate column. */
async function expectSavedColumnCentred(page: Page): Promise<void> {
	const r = await region(page).boundingBox();
	const c = await page.locator('[data-grid-saved-col]').boundingBox();
	const mid = c!.x + c!.width / 2;
	// Visible area right of the pinned rate column.
	const pinned = await page.locator('[data-grid-table] thead th').first().boundingBox();
	const visibleLeft = pinned!.x + pinned!.width;
	expect(c!.x).toBeGreaterThanOrEqual(visibleLeft - 1);
	expect(mid).toBeLessThanOrEqual(r!.x + r!.width);
	expect(Math.abs(mid - (visibleLeft + (r!.x + r!.width - visibleLeft) / 2))).toBeLessThan(24);
}

test('initial scroll centres the saved column at 375', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 900 });
	await savedSample(page);
	await openGrid(page);
	await expectSavedColumnCentred(page);
});

test('saved column is centred again after a figure with no value and back, at 375', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 900 });
	// Nothing down and no closing costs: cash-on-cash has no figure, so picking it removes the table.
	await savedSample(page, async () => {
		await type(page, '#down-pct', '0');
		await type(page, '#closing', '0');
	});
	await openGrid(page);
	await pick(page, 'Cash-on-cash');
	await expect(page.locator('[data-grid-metric-unavailable]')).toBeVisible();
	await expect(region(page)).toHaveCount(0);
	await pick(page, 'Monthly cash flow');
	await expect(region(page)).toBeVisible();
	await expectSavedColumnCentred(page);
});

for (const width of [1024, 1280]) {
	test(`at ${width} the open grid sits below the two-column block, clear of the results column`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await savedSample(page);
		await openGrid(page);
		for (const target of [section(page), region(page).locator('tbody tr').last()]) {
			await target.scrollIntoViewIfNeeded();
			const g = (await section(page).boundingBox())!;
			// The sticky wrapper clips what is visible; #results inside it can be taller.
			const res = (await page.locator('.results-col').boundingBox())!;
			expect(res.y + res.height, 'results column ends above the grid').toBeLessThanOrEqual(g.y + 1);
		}
		await expectNoHorizontalScroll(page);
	});
}

test('saved cell is outlined and the rate column is pinned (computed styles)', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 900 });
	await savedSample(page);
	await openGrid(page);
	const outline = await savedCell(page).evaluate((el) => {
		const s = getComputedStyle(el);
		return { w: s.outlineWidth, style: s.outlineStyle };
	});
	expect(outline.style).not.toBe('none');
	expect(outline.w).not.toBe('0px');
	const pos = await page
		.locator('[data-grid-table] tbody th')
		.first()
		.evaluate((el) => getComputedStyle(el).position);
	expect(pos).toBe('sticky');
});

test('axe: collapsed and each gate note', async ({ page }) => {
	for (const width of [1280, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await startSample(page);
		await expectNoAxeViolations(page, `collapsed ${width}`);
		await summary(page).click();
		await expect(gate(page, 'not-saved')).toBeVisible();
		await expectNoAxeViolations(page, `not-saved ${width}`);
		await save(page);
		await type(page, '#other-income', '50');
		await expect(gate(page, 'unsaved')).toBeVisible();
		await expectNoAxeViolations(page, `unsaved ${width}`);
	}
	// Unavailable: an all-cash deal has no rate to test.
	await startSample(page);
	await page.getByRole('radio', { name: 'All cash' }).check();
	await save(page);
	await summary(page).click();
	await expect(gate(page, 'unavailable')).toContainText('All-cash deal');
	await expectNoAxeViolations(page, 'unavailable 375');
});

test('axe: each figure, a dropped-rows deal and a figure that is not available', async ({
	page
}) => {
	for (const width of [1280, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await savedSample(page);
		await openGrid(page);
		for (const label of ['Monthly cash flow', 'Cash-on-cash', 'DSCR']) {
			await pick(page, label);
			await expectNoAxeViolations(page, `${label} ${width}`);
		}
	}

	// Rate 1.0 percent: the rows below 0 percent are dropped and the grid says so.
	await startSample(page);
	await type(page, '#rate', '1');
	await save(page);
	await openGrid(page);
	await expect(page.locator('[data-grid-dropped]')).toContainText('below 0%');
	await expect(rowCount(page)).toHaveCount(7);
	await expect(savedCell(page)).toHaveCount(1);
	await expectNoAxeViolations(page, 'dropped rows 375');

	// Nothing down, no closing costs, no repairs: cash-on-cash has no cash invested to divide by.
	await startSample(page);
	await type(page, '#down-pct', '0');
	await type(page, '#closing', '0');
	await save(page);
	await openGrid(page);
	await pick(page, 'Cash-on-cash');
	await expect(page.locator('[data-grid-metric-unavailable]')).toContainText('not available');
	await expect(region(page)).toHaveCount(0);
	await expect(page.locator('[data-grid-table]')).toHaveCount(0);
	await expectNoAxeViolations(page, 'cash-on-cash not available 375');
});

test('no ranking words in the open section', async ({ page }) => {
	await savedSample(page);
	await openGrid(page);
	for (const label of ['Monthly cash flow', 'Cash-on-cash', 'DSCR']) {
		await pick(page, label);
		expect(await section(page).innerText()).not.toMatch(/best|worst|rank|highest|lowest/i);
	}
});
