// Owned portfolio E2E (25-10, INV-10..14) on the root and sub builds through the no-network
// harness. Proves: add by hand with units, expenses, payment, loan balance and value estimate;
// totals, debt, equity and lease ends; edit; remove then Undo; Mark as owned from a saved deal;
// the sample-versus-real rule (D-23); zero RentCast calls in sample and live mode (D-18); a
// keyboard-only walk; axe and no sideways scroll at 1280 and 375 px in every page state; and the
// replace-mode import warning (D-27). Properties are created through the dialog only (never by
// writing storage), with synthetic names. A fixed clock makes lease dates deterministic.
import type { Locator, Page } from '@playwright/test';
import { fileFrom, makeBackup } from '../helpers/backup-files';
import { expectHydrated } from '../helpers/hydration';
import { openSettings } from '../helpers/settings';
import { expectLiveMode, expectSampleMode, withRentCastKey } from '../support/seed';
import {
	INVESTOR_TEST_OPTIONS,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	mockRentCast,
	test,
	type Net
} from './helpers';

test.use(INVESTOR_TEST_OPTIONS);

/** Local noon on this day; lease dates below are relative to it. */
const TODAY = '2026-12-15';
const LATER = '2026-12-20';
const ENDED_LEASE = '2026-12-05'; // 10 days before TODAY
const SOON_LEASE = '2027-01-14'; // 30 days after TODAY

const dialog = (page: Page) => page.getByRole('dialog');
const cards = (page: Page) => page.locator('[data-property-card]');
const cardOf = (page: Page, name: string) =>
	cards(page).filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) });
const total = (page: Page, key: string) =>
	page.locator(`[data-portfolio-totals] [data-total="${key}"] dd`).first();
const metric = (card: Locator, key: string) => card.locator(`[data-metric="${key}"] dd`).first();

async function freezeClock(page: Page, day = TODAY): Promise<void> {
	await page.clock.setFixedTime(new Date(`${day}T12:00:00`));
}

/** Live mode: a fake session key plus the counting RentCast mock. */
async function goLive(page: Page, net: Net) {
	await withRentCastKey(page);
	return mockRentCast(page, net);
}

async function openPortfolio(page: Page, query = ''): Promise<void> {
	await page.goto(`investor/portfolio/${query}`);
	await expectHydrated(page);
	await expect(page.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeVisible();
	await expect(page.getByText('Loading your investor data…')).toHaveCount(0);
}

/** Fill a money, text or date field and leave it (validation runs on blur). */
async function put(scope: Page | Locator, selector: string, value: string): Promise<void> {
	const field = scope.locator(selector);
	await field.fill(value);
	await field.press('Tab');
}

const unitRow = (page: Page, n: number) => page.locator('[data-unit-row]').nth(n);

interface UnitSpec {
	rent: string;
	occupied?: boolean;
	lease?: string;
}

interface PropertySpec {
	name: string;
	address?: string;
	units?: UnitSpec[];
	tax?: string;
	insurance?: string;
	payment?: string;
	balance?: string;
	value?: string;
	notes?: string;
}

/** Fills the open add dialog (does not save). */
async function fillDialog(page: Page, p: PropertySpec): Promise<void> {
	const d = dialog(page);
	await put(d, '#property-name', p.name);
	if (p.address) await put(d, '#property-address', p.address);
	const units = p.units ?? [{ rent: '1000' }];
	for (const [i, u] of units.entries()) {
		if (i > 0) await d.locator('[data-add-unit]').click();
		const row = unitRow(page, i);
		await put(row, 'input[id$="-rent"]', u.rent);
		if (u.occupied === false) await row.locator('input[id$="-occupied"]').uncheck();
		if (u.lease) await row.locator('input[id$="-lease"]').fill(u.lease);
	}
	if (p.tax) await put(d, '#property-expense-tax-amount', p.tax);
	if (p.insurance) await put(d, '#property-expense-insurance-amount', p.insurance);
	if (p.payment) await put(d, '#property-payment', p.payment);
	if (p.balance) await put(d, '#property-balance', p.balance);
	if (p.value) await put(d, '#property-value', p.value);
	if (p.notes) await d.locator('#property-notes').fill(p.notes);
}

async function addProperty(page: Page, p: PropertySpec): Promise<void> {
	await page.locator('[data-add-property]').click();
	await expect(dialog(page)).toBeVisible();
	await fillDialog(page, p);
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(cardOf(page, p.name)).toBeVisible();
}

async function saveSampleDeal(page: Page): Promise<string> {
	await page.goto('investor/analyze/?sample=1');
	await expect(page.locator('#analyzer-form[data-restored="true"]')).toBeAttached();
	await expect(page.locator('#deal-name')).toHaveValue('Sample deal');
	await page.getByRole('button', { name: 'Save deal' }).click();
	await expect(page).toHaveURL(/\?id=/);
	return new URL(page.url()).searchParams.get('id')!;
}

/** Saved deal -> its card's Mark as owned link -> Save property in the dialog. */
async function markFirstDealAsOwned(page: Page): Promise<void> {
	await page.goto('investor/deals/');
	await page.locator('[data-deal-card] [data-mark-owned]').first().click();
	await expect(dialog(page)).toBeVisible();
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);
}

async function removeCard(page: Page, card: Locator): Promise<void> {
	await card.getByRole('button', { name: /^Remove / }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Remove property' }).click();
	await expect(page.locator('#portfolio-undo')).toBeFocused();
}

// ---- 1. empty -------------------------------------------------------------------------------

test('empty state with sample data off offers Add property and saved deals, no totals', async ({
	page,
	net
}) => {
	await goLive(page, net);
	await openPortfolio(page);
	await expectLiveMode(page);
	const empty = page.locator('[data-portfolio-empty]');
	await expect(empty).toBeVisible();
	await expect(empty.getByRole('heading', { name: 'No properties yet' })).toBeVisible();
	await expect(empty.getByRole('button', { name: 'Add property' })).toBeVisible();
	await expect(empty.getByRole('link', { name: 'Go to saved deals' })).toHaveAttribute(
		'href',
		/investor\/deals\/$/
	);
	await expect(page.locator('[data-portfolio-totals]')).toHaveCount(0);
	await expect(page.locator('[data-sample-banner]')).toHaveCount(0);
	await expect(cards(page)).toHaveCount(0);
});

// ---- 2. sample versus real (D-23) -----------------------------------------------------------

test('sample properties show with their banner and vanish once a real one is added', async ({
	page
}) => {
	await openPortfolio(page);
	await expectSampleMode(page);
	await expect(page.locator('[data-sample-banner]')).toBeVisible();
	await expect(cards(page)).toHaveCount(3);
	await expect(page.locator('[data-property-card][data-provenance="sample"]')).toHaveCount(3);
	await expect(page.getByRole('button', { name: /^(Edit property|Remove)/ })).toHaveCount(0);
	await expect(page.locator('[data-portfolio-totals]')).toContainText('Sample figures.');

	await addProperty(page, { name: 'Real Row House', units: [{ rent: '1000' }] });
	await expect(page.locator('[data-provenance="sample"]')).toHaveCount(0);
	await expect(page.locator('[data-sample-banner]')).toHaveCount(0);
	await expect(cards(page)).toHaveCount(1);
	await expect(page.locator('[data-portfolio-totals]')).not.toContainText('Sample figures.');
	// Totals are the one real property only (the samples would add far more rent).
	await expect(total(page, 'rent')).toHaveText('$1,000');
	await expect(total(page, 'occupancy')).toHaveText('1 of 1');
});

// ---- 3. add by hand, totals, lease ends, edit ----------------------------------------------

test('add by hand: figures, totals, debt, equity, lease ends; edit changes only what changed', async ({
	page,
	net
}) => {
	await freezeClock(page);
	await goLive(page, net);
	await openPortfolio(page);

	await page.locator('[data-add-property]').click();
	await expect(dialog(page).getByRole('heading', { name: 'Add property' })).toBeVisible();
	await expect(dialog(page).locator('#property-name')).toBeFocused();
	await fillDialog(page, {
		name: 'Birch Row Triplex',
		address: '12 Birch Row',
		units: [
			{ rent: '1000', lease: ENDED_LEASE },
			{ rent: '1000', lease: SOON_LEASE },
			{ rent: '900', occupied: false }
		],
		tax: '300',
		insurance: '100',
		payment: '500',
		balance: '150000',
		value: '300000'
	});
	// The footer total follows the entries: 18% of $2,000 occupied rent + $400.
	await expect(dialog(page).getByText(/^Operating expenses: \$760 a month/)).toBeVisible();
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);

	const card = cardOf(page, 'Birch Row Triplex');
	await expect(card).toBeVisible();
	await expect(card).toContainText('12 Birch Row');
	await expect(card.locator('[data-occupancy]')).toHaveText('2 of 3 units occupied (67%)');
	await expect(metric(card, 'rent')).toHaveText('$2,000');
	await expect(metric(card, 'expenses')).toHaveText('$760');
	await expect(metric(card, 'cashFlow')).toHaveText('$740');
	await expect(metric(card, 'value')).toHaveText('$300,000');
	await expect(card.locator('[data-metric="value"]')).toContainText('entered 15 Dec 2026');
	await expect(metric(card, 'balance')).toHaveText('$150,000');
	await expect(metric(card, 'equity')).toHaveText('$150,000');

	await expect(total(page, 'rent')).toHaveText('$2,000');
	await expect(total(page, 'expenses')).toHaveText('$760');
	await expect(total(page, 'cashFlow')).toHaveText('$740');
	await expect(total(page, 'occupancy')).toHaveText('2 of 3');
	await expect(total(page, 'debt')).toHaveText('$150,000');
	await expect(total(page, 'equity')).toHaveText('$150,000');
	await expect(page.locator('[data-equity-coverage]')).toHaveText('Equity covers 1 of 1 property.');

	// Lease ends: the ended lease first, then the one in the window; the vacant unit has none.
	const rows = page.locator('[data-lease-list] [data-lease-row]');
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(0)).toHaveAttribute('data-ended', 'true');
	await expect(rows.nth(0)).toContainText('Birch Row Triplex, Unit 1');
	await expect(rows.nth(0)).toContainText('5 Dec 2026 · ended 10 days ago');
	await expect(rows.nth(1)).toHaveAttribute('data-ended', 'false');
	await expect(rows.nth(1)).toContainText('Birch Row Triplex, Unit 2');
	await expect(rows.nth(1)).toContainText('14 Jan 2027 · ends in 30 days');

	// Edit five days later: only the value estimate changes, so only its date moves (D-11).
	await freezeClock(page, LATER);
	await page.reload();
	await expect(cardOf(page, 'Birch Row Triplex')).toBeVisible();
	await cardOf(page, 'Birch Row Triplex')
		.getByRole('button', { name: /^Edit property/ })
		.click();
	await expect(dialog(page).getByRole('heading', { name: 'Edit Birch Row Triplex' })).toBeVisible();
	await expect(dialog(page).locator('#property-value')).toHaveValue('300,000');
	await put(dialog(page), '#property-value', '310000');
	await expect(dialog(page).locator('[data-entered]')).toHaveText([
		'entered 15 Dec 2026',
		'entered 20 Dec 2026'
	]);
	await dialog(page).getByRole('button', { name: 'Save changes' }).click();
	await expect(dialog(page)).toHaveCount(0);

	const edited = cardOf(page, 'Birch Row Triplex');
	await expect(metric(edited, 'value')).toHaveText('$310,000');
	await expect(edited.locator('[data-metric="value"]')).toContainText('entered 20 Dec 2026');
	await expect(edited.locator('[data-metric="balance"]')).toContainText('entered 15 Dec 2026');
	await expect(metric(edited, 'balance')).toHaveText('$150,000');
	await expect(metric(edited, 'cashFlow')).toHaveText('$740');
	await expect(metric(edited, 'equity')).toHaveText('$160,000');
	await expect(total(page, 'equity')).toHaveText('$160,000');
});

// ---- 4. remove, Undo, focus ------------------------------------------------------------------

test('remove asks first, shows Undo with focus on it, and Undo restores the card and focus', async ({
	page,
	net
}) => {
	await goLive(page, net);
	await openPortfolio(page);
	await addProperty(page, { name: 'Elm Street Cottage' });
	await addProperty(page, { name: 'Oak Lane Duplex' });

	const card = cardOf(page, 'Elm Street Cottage');
	await card.getByRole('button', { name: /^Remove / }).click();
	const confirm = page.getByRole('alertdialog', {
		name: 'Remove Elm Street Cottage from your portfolio?'
	});
	await expect(confirm).toBeVisible();
	await expect(confirm.getByRole('button', { name: 'Keep property' })).toBeFocused();
	// Keep: nothing changes.
	await confirm.getByRole('button', { name: 'Keep property' }).click();
	await expect(confirm).toHaveCount(0);
	await expect(cards(page)).toHaveCount(2);

	await card.getByRole('button', { name: /^Remove / }).click();
	await confirm.getByRole('button', { name: 'Remove property' }).click();
	await expect(cards(page)).toHaveCount(1);
	await expect(cardOf(page, 'Elm Street Cottage')).toHaveCount(0);
	const undo = page.locator('#portfolio-undo');
	await expect(undo).toBeFocused();
	await expect(undo).toContainText('Removed Elm Street Cottage.');

	await undo.getByRole('button', { name: 'Undo' }).click();
	await expect(cards(page)).toHaveCount(2);
	await expect(cardOf(page, 'Elm Street Cottage')).toBeVisible();
	await expect(undo).toContainText('Restored Elm Street Cottage.');
	await expect(undo.getByRole('button', { name: 'Undo' })).toHaveCount(0);
	await expect(page.getByRole('heading', { level: 3, name: 'Elm Street Cottage' })).toBeFocused();
});

// ---- 5. Mark as owned ------------------------------------------------------------------------

test('Mark as owned fills the dialog, leaves the deal unchanged, tags it Owned and does not reopen', async ({
	page
}) => {
	const dealId = await saveSampleDeal(page);
	await page.goto('investor/deals/');
	const dealCard = page.locator('[data-deal-card]').first();
	await expect(dealCard.locator('[data-owned-tag]')).toHaveCount(0);
	const before = await dealCard.locator('[data-metric]').allInnerTexts();
	expect(before.length).toBeGreaterThan(0);

	await dealCard.locator('[data-mark-owned]').click();
	await expect(page).toHaveURL(new RegExp(`investor/portfolio/\\?from=${dealId}`));
	await expect(
		dialog(page).getByRole('heading', { name: 'Mark as owned: Sample deal' })
	).toBeVisible();
	const notice = dialog(page).locator('[data-deal-notice]');
	await expect(notice).toContainText('Price on the saved deal:');
	await expect(notice).not.toContainText('already in your portfolio');
	await expect(dialog(page).locator('#property-name')).toHaveValue('Sample deal');
	await expect(dialog(page).locator('#property-value')).toHaveValue('');
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);

	// A12: ?from= is gone once the dialog is done, and a reload does not reopen it.
	await expect.poll(() => page.url()).not.toContain('from=');
	await expect(cardOf(page, 'Sample deal')).toBeVisible();
	await page.reload();
	await expectHydrated(page);
	await expect(cardOf(page, 'Sample deal')).toBeVisible();
	await expect(dialog(page)).toHaveCount(0);

	// The deal is unchanged and now carries the Owned tag.
	await page.goto('investor/deals/');
	const owned = page.locator('[data-deal-card]').first();
	await expect(owned.locator('[data-owned-tag]')).toHaveText('Owned');
	await expect(owned.getByRole('link', { name: /^Marked as owned/ })).toBeVisible();
	await expect(owned.locator('[data-mark-owned]')).not.toHaveAttribute('href', /from=/);
	expect(await owned.locator('[data-metric]').allInnerTexts()).toEqual(before);

	// Marking the same deal again warns, and saving still works (a second copy).
	await openPortfolio(page, `?from=${dealId}`);
	await expect(dialog(page).locator('[data-deal-notice]')).toContainText(
		'This deal is already in your portfolio as Sample deal. Saving adds a second copy.'
	);
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(cards(page)).toHaveCount(2);
	await expect.poll(() => page.url()).not.toContain('from=');
});

test('closing the Mark as owned dialog with Escape strips from= and a missing deal says so', async ({
	page
}) => {
	const dealId = await saveSampleDeal(page);
	await openPortfolio(page, `?from=${dealId}`);
	await expect(dialog(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect.poll(() => page.url()).not.toContain('from=');
	await expect(page.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeFocused();
	await page.reload();
	await expectHydrated(page);
	await expect(dialog(page)).toHaveCount(0);

	await openPortfolio(page, '?from=00000000-0000-4000-8000-00000000dead');
	await expect(page.locator('[data-from-missing]')).toBeVisible();
	await expect(dialog(page)).toHaveCount(0);
	await expect.poll(() => page.url()).not.toContain('from=');
});

test('removing the property clears the Owned tag, Undo restores it, deleting the deal keeps the property', async ({
	page
}) => {
	await saveSampleDeal(page);
	await markFirstDealAsOwned(page);

	const tag = () => page.locator('[data-deal-card] [data-owned-tag]');
	await page.goto('investor/deals/');
	await expect(tag()).toHaveCount(1);

	await openPortfolio(page);
	await removeCard(page, cardOf(page, 'Sample deal'));
	await page.goto('investor/deals/');
	await expect(page.locator('[data-deal-card]')).toHaveCount(1);
	await expect(tag()).toHaveCount(0);
	await expect(page.locator('[data-deal-card] [data-mark-owned]')).toHaveCount(1);

	// Undo is on the portfolio page only; go back through the in-page history is not possible, so
	// remove again there and undo before leaving.
	await markFirstDealAsOwned(page);
	await page.goto('investor/portfolio/');
	await expect(cardOf(page, 'Sample deal')).toBeVisible();
	await removeCard(page, cardOf(page, 'Sample deal'));
	await page.locator('#portfolio-undo').getByRole('button', { name: 'Undo' }).click();
	await expect(cardOf(page, 'Sample deal')).toBeVisible();
	await page.goto('investor/deals/');
	await expect(tag()).toHaveCount(1);

	// D-16: deleting the saved deal leaves the property.
	await page.getByRole('button', { name: 'Delete Sample deal' }).click();
	await page
		.getByRole('alertdialog', { name: 'Delete Sample deal?' })
		.getByRole('button', { name: 'Delete deal' })
		.click();
	await expect(page.locator('[data-deal-card]')).toHaveCount(0);
	await openPortfolio(page);
	await expect(cardOf(page, 'Sample deal')).toBeVisible();
});

// ---- 6. zero calls (D-18) --------------------------------------------------------------------

test('opening and reloading the portfolio spends 0 RentCast calls in sample mode', async ({
	page,
	net
}) => {
	const rc = await mockRentCast(page, net);
	await openPortfolio(page);
	await expectSampleMode(page);
	for (let i = 0; i < 3; i++) {
		await page.reload();
		await expectHydrated(page);
		await expect(cards(page)).toHaveCount(3);
	}
	expect(rc.count()).toBe(0);
});

test('opening and reloading the portfolio with a key and stored rows spends 0 RentCast calls', async ({
	page,
	net
}) => {
	const rc = await goLive(page, net);
	await openPortfolio(page);
	await expectLiveMode(page);
	await addProperty(page, { name: 'Zero Call Cottage' });
	for (let i = 0; i < 3; i++) {
		await page.reload();
		await expectHydrated(page);
		await expect(cardOf(page, 'Zero Call Cottage')).toBeVisible();
		await expectLiveMode(page);
	}
	expect(rc.count(), 'RentCast calls from the portfolio page').toBe(0);
});

test('a tab left open past midnight refreshes the date when it becomes visible again', async ({
	page,
	net
}) => {
	await freezeClock(page);
	await goLive(page, net);
	await openPortfolio(page);
	await addProperty(page, { name: 'Midnight Flat', units: [{ rent: '1000', lease: SOON_LEASE }] });
	const row = page.locator('[data-lease-row]');
	await expect(row).toContainText('ends in 30 days');

	await freezeClock(page, LATER);
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	await expect(row).toContainText('ends in 25 days');
});

test('editing the older of two properties keeps focus on its card after it re-sorts', async ({
	page,
	net
}) => {
	await goLive(page, net);
	await openPortfolio(page);
	await addProperty(page, { name: 'Older Duplex' });
	await addProperty(page, { name: 'Newer Duplex' });
	await expect(cards(page).first()).toContainText('Newer Duplex');

	await cardOf(page, 'Older Duplex')
		.getByRole('button', { name: /^Edit property/ })
		.click();
	await put(dialog(page), '#property-value', '250000');
	await dialog(page).getByRole('button', { name: 'Save changes' }).click();
	await expect(dialog(page)).toHaveCount(0);

	await expect(cards(page).first()).toContainText('Older Duplex');
	await expect(page.getByRole('heading', { level: 3, name: 'Older Duplex' })).toBeFocused();
});

// ---- 7. keyboard walk ------------------------------------------------------------------------

test('keyboard only: add, add and remove a unit, save, edit, remove, undo', async ({
	page,
	net
}) => {
	await goLive(page, net);
	await openPortfolio(page);
	const kb = page.keyboard;

	await page.locator('[data-add-property]').focus();
	await kb.press('Enter');
	await expect(dialog(page).locator('#property-name')).toBeFocused();
	await kb.type('Keyboard Flat');
	await kb.press('Tab'); // address
	await kb.type('9 Key Street');
	await kb.press('Tab'); // unit label
	await kb.press('Tab'); // unit rent
	await kb.type('1200');

	await dialog(page).locator('[data-add-unit]').focus();
	await kb.press('Enter');
	await expect(page.locator('[data-unit-row]')).toHaveCount(2);
	await expect(unitRow(page, 1).locator('input[id$="-label"]')).toBeFocused();
	await kb.press('Tab');
	await kb.type('800');

	await dialog(page).getByRole('button', { name: 'Remove Unit 2' }).focus();
	await kb.press('Enter');
	await expect(page.locator('[data-unit-row]')).toHaveCount(1);
	await expect(unitRow(page, 0).locator('input[id$="-label"]')).toBeFocused();

	await dialog(page).getByRole('button', { name: 'Save property' }).focus();
	await kb.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
	const heading = page.getByRole('heading', { level: 3, name: 'Keyboard Flat' });
	await expect(heading).toBeFocused();
	await expect(metric(cardOf(page, 'Keyboard Flat'), 'rent')).toHaveText('$1,200');

	// Edit: Enter in the name field submits.
	await cardOf(page, 'Keyboard Flat')
		.getByRole('button', { name: /^Edit property/ })
		.focus();
	await kb.press('Enter');
	await expect(dialog(page).locator('#property-name')).toBeFocused();
	await kb.press('Control+a');
	await kb.type('Keyboard Flat Renamed');
	await kb.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
	await expect(
		page.getByRole('heading', { level: 3, name: 'Keyboard Flat Renamed' })
	).toBeFocused();

	// Escape from an edit returns focus to the card's heading.
	await cardOf(page, 'Keyboard Flat Renamed')
		.getByRole('button', { name: /^Edit property/ })
		.focus();
	await kb.press('Enter');
	await kb.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(
		page.getByRole('heading', { level: 3, name: 'Keyboard Flat Renamed' })
	).toBeFocused();

	// Remove then Undo.
	await cardOf(page, 'Keyboard Flat Renamed')
		.getByRole('button', { name: /^Remove / })
		.focus();
	await kb.press('Enter');
	const confirm = page.getByRole('alertdialog');
	await expect(confirm.getByRole('button', { name: 'Keep property' })).toBeFocused();
	await confirm.getByRole('button', { name: 'Remove property' }).focus();
	await kb.press('Enter');
	await expect(page.locator('#portfolio-undo')).toBeFocused();
	await kb.press('Tab');
	await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
	await kb.press('Enter');
	await expect(
		page.getByRole('heading', { level: 3, name: 'Keyboard Flat Renamed' })
	).toBeFocused();
});

// ---- 8. replace-mode import (D-27) -----------------------------------------------------------

test('a replace import of a backup with no portfolio warns and then clears it (D-27)', async ({
	page,
	net
}) => {
	await goLive(page, net);
	await openPortfolio(page);
	await addProperty(page, { name: 'Wiped Row One' });
	await addProperty(page, { name: 'Wiped Row Two' });

	await openSettings(page);
	await page
		.locator('#backup-file')
		.setInputFiles(fileFrom(makeBackup({ prefs: 2, idOffset: 100 })));
	await page.getByLabel('Replace', { exact: true }).click();
	await expect(page.getByText('Changes if you replace', { exact: true })).toBeVisible();
	await expect(page.getByRole('row', { name: /^Owned properties\s/ }).locator('th, td')).toHaveText(
		['Owned properties', '2', '0']
	);
	await page.getByRole('button', { name: 'Replace all data…' }).click();
	const confirm = page.getByRole('alertdialog', { name: 'Replace all data in this browser?' });
	await expect(confirm).toContainText(
		/This deletes the \d+ items stored here, including .*owned properties/
	);
	await confirm.getByRole('button', { name: 'Replace all data', exact: true }).click();
	await expect(page.getByTestId('import-result')).toContainText('Import complete.');

	await openPortfolio(page);
	await expect(page.locator('[data-portfolio-empty]')).toBeVisible();
	await expect(cards(page)).toHaveCount(0);
});

// ---- 9. accessibility and overflow in every page state --------------------------------------

/** Axe at 1280, then at 375 with no sideways scroll; leaves the viewport at 1280. */
async function bothWidths(page: Page, label: string): Promise<void> {
	await page.setViewportSize({ width: 1280, height: 900 });
	await expectNoAxeViolations(page, `${label} at 1280px`);
	await page.setViewportSize({ width: 375, height: 812 });
	await expectNoHorizontalScroll(page);
	await expectNoAxeViolations(page, `${label} at 375px`);
	await page.setViewportSize({ width: 1280, height: 900 });
}

test('axe and no overflow: empty, sample and real states at 1280 and 375', async ({
	page,
	net
}) => {
	await freezeClock(page);
	await goLive(page, net);
	await openPortfolio(page);
	await expect(page.locator('[data-portfolio-empty]')).toBeVisible();
	await bothWidths(page, 'portfolio empty');

	await addProperty(page, {
		name: 'Axe Row Triplex',
		address: '3 Axe Row',
		units: [
			{ rent: '1000', lease: ENDED_LEASE },
			{ rent: '900', occupied: false }
		],
		tax: '300',
		payment: '500',
		balance: '150000',
		value: '300000',
		notes: 'A note for the card.'
	});
	await expect(page.locator('[data-lease-row]')).toHaveCount(1);
	await bothWidths(page, 'portfolio real');
	await cardOf(page, 'Axe Row Triplex').locator('summary').first().click();
	await bothWidths(page, 'portfolio real, units open');
});

test('axe and no overflow: sample state at 1280 and 375', async ({ page }) => {
	await freezeClock(page);
	await openPortfolio(page);
	await expectSampleMode(page);
	await expect(cards(page)).toHaveCount(3);
	await bothWidths(page, 'portfolio sample');
});

test('axe and no overflow: add, errors, edit and confirm dialogs at 1280 and 375', async ({
	page,
	net
}) => {
	await freezeClock(page);
	await goLive(page, net);
	await openPortfolio(page);

	await page.locator('[data-add-property]').click();
	await expect(dialog(page)).toBeVisible();
	await bothWidths(page, 'add dialog');

	// Error state: a blank rent and a bad date are reported with the summary line.
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page).locator('[data-form-errors]')).toBeVisible();
	await bothWidths(page, 'add dialog with errors');
	await dialog(page).getByRole('button', { name: 'Discard changes' }).click();
	await expect(dialog(page)).toHaveCount(0);

	await addProperty(page, { name: 'Dialog Cottage', value: '250000' });
	await cardOf(page, 'Dialog Cottage')
		.getByRole('button', { name: /^Edit property/ })
		.click();
	await expect(dialog(page)).toBeVisible();
	await bothWidths(page, 'edit dialog');
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);

	await cardOf(page, 'Dialog Cottage')
		.getByRole('button', { name: /^Remove / })
		.click();
	await expect(page.getByRole('alertdialog')).toBeVisible();
	await bothWidths(page, 'confirm dialog');
	await page.getByRole('alertdialog').getByRole('button', { name: 'Remove property' }).click();
	await expect(page.locator('#portfolio-undo')).toBeFocused();
	await bothWidths(page, 'undo line');
});

test('axe and no overflow: Mark as owned dialog, deals with an Owned card, overview with four cards', async ({
	page
}) => {
	const dealId = await saveSampleDeal(page);
	await openPortfolio(page, `?from=${dealId}`);
	await expect(dialog(page)).toBeVisible();
	await bothWidths(page, 'mark as owned dialog');
	await dialog(page).getByRole('button', { name: 'Save property' }).click();
	await expect(dialog(page)).toHaveCount(0);

	await page.goto('investor/deals/');
	await expect(page.locator('[data-owned-tag]')).toBeVisible();
	await bothWidths(page, 'deals with Owned card');

	await page.goto('investor/');
	await expect(page.locator('[data-overview-cards] > li')).toHaveCount(4);
	await expect(page.locator('[data-overview-card="portfolio"] [data-overview-count]')).toHaveText(
		'1 owned'
	);
	await bothWidths(page, 'overview');
});

test('375px: twelve units and $1,234,567 in every figure fit, Save stays reachable', async ({
	page,
	net
}) => {
	await freezeClock(page);
	await goLive(page, net);
	await page.setViewportSize({ width: 375, height: 812 });
	await openPortfolio(page);

	await page.locator('[data-add-property]').click();
	const d = dialog(page);
	await put(d, '#property-name', 'Wide Figures Apartment Building With A Long Name');
	await put(unitRow(page, 0), 'input[id$="-rent"]', '999999');
	for (let i = 1; i < 12; i++) {
		await d.locator('[data-add-unit]').click();
		await put(unitRow(page, i), 'input[id$="-rent"]', '999999');
	}
	await expect(page.locator('[data-unit-row]')).toHaveCount(12);
	await put(d, '#property-expense-tax-amount', '1,234,567');
	await put(d, '#property-expense-insurance-amount', '1,234,567');
	await put(d, '#property-payment', '1,234,567');
	await put(d, '#property-balance', '1,234,567');
	await put(d, '#property-value', '1,234,567');
	await expectNoHorizontalScroll(page);
	await expect(d.getByRole('button', { name: 'Save property' })).toBeInViewport();
	await expectNoAxeViolations(page, 'twelve-unit dialog at 375px');

	await d.getByRole('button', { name: 'Save property' }).click();
	await expect(d).toHaveCount(0);
	await expect(total(page, 'debt')).toHaveText('$1,234,567');
	await expect(total(page, 'equity')).toHaveText('$0');
	await expectNoHorizontalScroll(page);
	await expectNoAxeViolations(page, 'wide figures page at 375px');
});
