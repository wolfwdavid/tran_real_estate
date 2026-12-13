// What-if panel E2E (24-06, INV-07..09). Runs on the root and sub projects through the 06-09
// no-network harness. Proves on the real page: Results keeps the saved figures while the panel shows
// the what-if ones, lever drags make literally zero IndexedDB writes, Apply and Undo round-trip
// through the deal form, Reset is exact, form edits clear the right lever and the Undo line, and
// the panel passes axe and never scrolls sideways at 375 and 320.
import type { Page } from '@playwright/test';
import {
	INVESTOR_TEST_OPTIONS,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	test
} from './helpers';

test.use(INVESTOR_TEST_OPTIONS);

async function openAnalyzer(page: Page): Promise<void> {
	await page.goto('investor/analyze/');
	await expect(page.locator('#analyzer-form[data-restored="true"]')).toBeAttached();
}

async function type(page: Page, selector: string, value: string): Promise<void> {
	const field = page.locator(selector);
	await field.fill(value);
	await field.press('Tab');
}

const cashFlow = (page: Page) => page.locator('#results [data-metric="cashFlow"]');

async function trySample(page: Page): Promise<void> {
	await page.locator('#results').getByRole('button', { name: 'Try a sample deal' }).click();
	await expect(cashFlow(page)).toHaveText('$184');
}

const summary = (page: Page) => page.locator('[data-sensitivity] summary');
const thumb = (page: Page, lever: 'rent' | 'rate' | 'vacancy') =>
	page.getByRole('slider', { name: `What-if ${lever}` });

async function openPanel(page: Page): Promise<void> {
	await summary(page).click();
	await expect(thumb(page, 'rent')).toBeVisible();
}

async function press(page: Page, lever: 'rent' | 'rate' | 'vacancy', key: string, times: number) {
	await thumb(page, lever).focus();
	for (let i = 0; i < times; i++) await page.keyboard.press(key);
}

const row = (page: Page, id: string) => page.locator(`[data-sens-row="${id}"]`);
const savedCell = (page: Page) => row(page, 'cashFlow').locator('td').nth(0);
const whatIfCell = (page: Page) => row(page, 'cashFlow').locator('td').nth(1);

/** Every row of an IndexedDB store as one JSON string (read only). */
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

const draftUpdatedAt = async (page: Page): Promise<string> =>
	(JSON.parse(await rows(page, 'investorDraft')) as { updatedAt: string }[])[0]?.updatedAt ?? '';

/** Count every IndexedDB write the page makes (put, add, delete, clear on any object store). */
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

test('side by side: Saved stays put while What if moves', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 3);
	await expect(savedCell(page)).toHaveText('$184');
	await expect(whatIfCell(page)).toContainText('$230');
	await expect(row(page, 'cashFlow').locator('[data-sens-diff]')).toContainText('a month');
	await expect(cashFlow(page)).toHaveText('$184');
});

test('no writes: positive control, a real form edit is observed', async ({ page }) => {
	await countWrites(page);
	await openAnalyzer(page);
	await trySample(page);
	await page.waitForTimeout(900);
	const before = { n: await writes(page), draft: await rows(page, 'investorDraft') };
	await type(page, '#other-income', '50');
	await page.waitForTimeout(900);
	expect(await writes(page)).toBeGreaterThan(before.n);
	expect(await rows(page, 'investorDraft')).not.toBe(before.draft);
});

test('no writes: dragging and typing in the panel touch nothing in IndexedDB', async ({ page }) => {
	await countWrites(page);
	await openAnalyzer(page);
	await trySample(page);
	await page.getByRole('button', { name: 'Save deal' }).click();
	await expect(page.locator('[data-save-status]')).toContainText('Saved');
	await page.waitForTimeout(900);
	const before = {
		n: await writes(page),
		draft: await rows(page, 'investorDraft'),
		deals: await rows(page, 'deals'),
		stamp: await draftUpdatedAt(page)
	};
	expect(before.deals).toContain('Sample');

	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 4);
	await press(page, 'rate', 'ArrowLeft', 3);
	await press(page, 'vacancy', 'ArrowRight', 2);
	for (const [id, v] of [
		['#sens-rent', '2300'],
		['#sens-rate', '6'],
		['#sens-vacancy', '8']
	] as const) {
		await page.locator(id).fill(v);
		await page.locator(id).press('Enter');
	}
	await expect(whatIfCell(page)).not.toHaveText('$184');
	await page.waitForTimeout(1500);

	expect(await writes(page)).toBe(before.n);
	expect(await draftUpdatedAt(page)).toBe(before.stamp);
	expect(await rows(page, 'investorDraft')).toBe(before.draft);
	expect(await rows(page, 'deals')).toBe(before.deals);
	await expect(page.locator('[data-save-status]')).not.toContainText('Unsaved changes');
});

test('memo and print untouched by lever state', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await page.getByRole('button', { name: 'Save deal' }).click();
	await expect(page).toHaveURL(/\?id=/);
	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 5);
	await press(page, 'rate', 'ArrowRight', 3);
	await press(page, 'vacancy', 'ArrowRight', 3);
	await expect(whatIfCell(page)).not.toHaveText('$184');
	await page.getByRole('link', { name: 'Draft a memo' }).click();
	await expect(page).toHaveURL(/\/investor\/memo\/\?id=/);
	const memoCash = page.locator('[data-memo-metrics] [data-metric="cashFlow"]');
	await expect(memoCash).toContainText('$184');
	await page.emulateMedia({ media: 'print' });
	await expect(memoCash).toContainText('$184');
});

test('apply writes the form, autosave runs, and Undo restores it', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await page.waitForTimeout(900);
	const stamp = await draftUpdatedAt(page);
	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 3);
	await press(page, 'vacancy', 'ArrowRight', 2);
	const vacancyBefore = await page.locator('#expense-vacancy-amount').inputValue();
	const whatIf = (await whatIfCell(page).locator('span').first().textContent())!.trim();
	expect(whatIf).not.toBe('$184');
	await page.locator('[data-sens-apply]').click();

	await expect(page.locator('#rent')).toHaveValue('2,060');
	await expect(page.locator('[data-undo-status]')).toContainText('Applied to deal: rent');
	await expect(page.locator('[data-undo-status]')).toContainText('vacancy');
	// .all() does not wait: without the count an empty list would pass the loop.
	const applied = row(page, 'cashFlow').locator('[data-sens-diff]');
	await expect(applied).toHaveCount(1);
	for (const d of await applied.all()) await expect(d).toContainText('No change');
	await expect(page.getByText('Edited by you').first()).toBeVisible();
	await expect(cashFlow(page)).toHaveText(whatIf);
	await expect.poll(() => draftUpdatedAt(page)).not.toBe(stamp);
	const vacancyApplied = await page.locator('#expense-vacancy-amount').inputValue();
	expect(vacancyApplied).not.toBe(vacancyBefore);

	await page.locator('[data-undo-status]').getByRole('button', { name: 'Undo' }).click();
	await expect(page.locator('#rent')).toHaveValue('2,000');
	await expect(page.locator('#expense-vacancy-amount')).toHaveValue(vacancyBefore);
	await expect(cashFlow(page)).toHaveText('$184');
	await expect(page.locator('[data-sens-apply]')).toBeFocused();
});

test('reset returns every lever to the saved deal', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 3);
	await press(page, 'rate', 'ArrowRight', 2);
	await expect(whatIfCell(page)).not.toHaveText('$184');
	await page.locator('[data-sens-reset]').click();
	const diffs = page.locator('[data-sens-diff]');
	await expect(diffs).toHaveCount(4);
	for (const d of await diffs.all()) await expect(d).toContainText('No change');
	await expect(whatIfCell(page).locator('span').first()).toHaveText(
		(await savedCell(page).textContent())!.trim()
	);
});

test('form edits: own-field edit clears one lever, others stay, any edit retires Undo', async ({
	page
}) => {
	await openAnalyzer(page);
	await trySample(page);
	await openPanel(page);
	await press(page, 'rent', 'ArrowRight', 3);
	await press(page, 'vacancy', 'ArrowRight', 2);
	const rentChange = page.locator('[data-lever="rent"] [data-lever-change]');
	const vacChange = page.locator('[data-lever="vacancy"] [data-lever-change]');
	await expect(rentChange).not.toHaveText('Same as the saved deal');
	await expect(vacChange).not.toHaveText('Same as the saved deal');

	await type(page, '#rent', '2200');
	await expect(rentChange).toHaveText('Same as the saved deal');
	await expect(vacChange).not.toHaveText('Same as the saved deal');

	await press(page, 'rent', 'ArrowRight', 2);
	await expect(rentChange).not.toHaveText('Same as the saved deal');
	await type(page, '#expense-tax-amount', '250');
	await expect(rentChange).not.toHaveText('Same as the saved deal');
	await expect(vacChange).not.toHaveText('Same as the saved deal');

	await page.locator('[data-sens-apply]').click();
	await expect(page.locator('[data-undo-status]')).toBeVisible();
	await type(page, '#expense-tax-amount', '260');
	await expect(page.locator('[data-undo-status]')).toHaveCount(0);
});

test('a lever that becomes unavailable does not come back moved', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await openPanel(page);
	await press(page, 'vacancy', 'ArrowRight', 2);
	await press(page, 'rate', 'ArrowRight', 2);
	const rateChange = page.locator('[data-lever="rate"] [data-lever-change]');
	const vacChange = page.locator('[data-lever="vacancy"] [data-lever-change]');
	await expect(rateChange).not.toHaveText('Same as the saved deal');
	await expect(vacChange).not.toHaveText('Same as the saved deal');

	const unit = page.getByRole('group', { name: 'Vacancy allowance entered as' });
	await unit.getByText('$ per month').click();
	await expect(page.locator('[data-lever="vacancy"] [data-lever-reason]')).toBeVisible();
	await unit.getByText('% of rent').click();
	await expect(vacChange).toHaveText('Same as the saved deal');
	await expect(rateChange).not.toHaveText('Same as the saved deal');

	await page.getByLabel('All cash').check();
	await expect(page.locator('[data-lever="rate"] [data-lever-reason]')).toBeVisible();
	await page.getByLabel('Mortgage').check();
	await expect(rateChange).toHaveText('Same as the saved deal');
	await expect(page.locator('[data-sens-apply]')).toHaveAttribute('aria-disabled', 'true');
});

test('sample deal opens the same way via ?sample=1', async ({ page }) => {
	await page.goto('investor/analyze/?sample=1');
	await expect(cashFlow(page)).toHaveText('$184');
	await openPanel(page);
	await expect(savedCell(page)).toHaveText('$184');
});

test('disabled levers: an all-cash deal has no rate to test', async ({ page }) => {
	await openAnalyzer(page);
	await trySample(page);
	await page.getByLabel('All cash').check();
	await openPanel(page);
	await expect(page.locator('[data-lever="rate"] [data-lever-reason]')).toHaveText(
		'All-cash deal, so there is no rate to test.'
	);
	await expect(thumb(page, 'rate')).toBeDisabled();
	await expectNoAxeViolations(page, 'disabled lever');
});

test('empty state: nothing to test until price and rent are entered', async ({ page }) => {
	await openAnalyzer(page);
	await summary(page).click();
	await expect(page.locator('[data-sens-empty]')).toBeVisible();
	await expectNoAxeViolations(page, 'empty what-if panel');
});

test('a11y at 1280: collapsed, open, focused slider, undo line', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await openAnalyzer(page);
	await trySample(page);
	await expectNoAxeViolations(page, 'collapsed panel 1280');
	await openPanel(page);
	await expectNoAxeViolations(page, 'open panel 1280');
	await press(page, 'rent', 'ArrowRight', 1);
	await expect(thumb(page, 'rent')).toHaveAttribute(
		'aria-valuetext',
		/^\$2,020 a month, 1% above the saved rent$/
	);
	await expectNoAxeViolations(page, 'focused slider 1280');
	await page.locator('[data-sens-apply]').click();
	await expect(page.locator('[data-undo-status]')).toBeVisible();
	await expectNoAxeViolations(page, 'undo line 1280');
});

test('a11y and layout at 375: no sideways scroll, sample and five-digit deals', async ({
	page
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await openAnalyzer(page);
	await trySample(page);
	await expect(thumb(page, 'rent')).toHaveCount(0);
	await openPanel(page);
	await expect(thumb(page, 'rent')).toHaveAttribute('aria-valuetext', /the saved rent$/);
	await expectNoAxeViolations(page, 'open panel 375');
	for (const width of [375, 320]) {
		await page.setViewportSize({ width, height: 812 });
		await expectNoHorizontalScroll(page);
	}
	// Positive five-digit monthly cash flow, then a negative one.
	for (const [price, rent] of [
		['5000000', '60000'],
		['5000000', '1000']
	] as const) {
		await type(page, '#price', price);
		await type(page, '#rent', rent);
		await press(page, 'rent', 'ArrowRight', 2);
		await expect(whatIfCell(page)).toContainText(/\d,\d{3}/);
		for (const width of [375, 320]) {
			await page.setViewportSize({ width, height: 812 });
			await expectNoHorizontalScroll(page);
		}
	}
	await expectNoAxeViolations(page, 'five-digit deal 320');
});

test('collapsed row visible at 1280x900 once the column pins, and stays while scrolling', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await openAnalyzer(page);
	await trySample(page);
	const top = async () => (await summary(page).boundingBox())!;
	// Observed, not asserted: before any scroll the column starts below the action row, so the
	// pinned row sits at the column's bottom edge, below the 900px fold (reported in the SUMMARY).
	test.info().annotations.push({
		type: 'collapsed-row-y-before-scroll',
		description: String((await top()).y)
	});
	for (const by of [700, 400]) {
		await page.evaluate((dy) => window.scrollBy(0, dy), by);
		await page.waitForTimeout(300);
		const box = await top();
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + box.height).toBeLessThanOrEqual(900);
		const col = (await page.locator('.results-col').boundingBox())!;
		expect(col.y + col.height - (box.y + box.height)).toBeLessThan(24);
	}
	await summary(page).click();
	await expect(thumb(page, 'rent')).toBeVisible();
	// ontoggle scrolls the column so the opened panel is on screen.
	await expect.poll(async () => (await top()).y).toBeGreaterThanOrEqual(0);
	await expect.poll(async () => (await top()).y).toBeLessThan(900);
});
