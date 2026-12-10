import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectHydrated } from './helpers/hydration';
import { test, expect, RENTER_TEST_OPTIONS, rentcastCalls } from './support/network';
import { mockRentCast, rentcastFixtures, RENTAL_LISTINGS_PATH } from './support/rentcast-mocks';
import { expectLiveMode, withRentCastKey } from './support/seed';

// RENT-09 / RENT-10 end to end on the committed sample fixtures (anchor 2026-10-01): the "Price
// dropped" and "No longer listed" badges on search cards, the detail header and the shortlist,
// with zero RentCast calls from viewing, plus a live-mode row with no stored history.

test.use(RENTER_TEST_OPTIONS);

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// Inside the 30-day drop window of the fixture price changes (late September 2026).
const TODAY = '2026-10-03T12:00:00.000Z';

const DROPPED = 'SAMPLE-74201-R017';
const RELIST_LOWER = 'SAMPLE-70204-R024';
const GONE = 'SAMPLE-74203-R020';
const DROPPED_2 = 'SAMPLE-70201-R027';
const HEDGE = 'It may have been rented or withdrawn.';

async function expectNoViolations(page: Page, label: string) {
	const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
	expect(results.passes.length, `axe evaluated no rules on ${label}`).toBeGreaterThan(0);
	const ids = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help}`);
	expect(results.violations, `axe violations on ${label}:\n${ids.join('\n')}`).toEqual([]);
}

async function openDetail(page: Page, id: string) {
	await page.clock.setFixedTime(TODAY);
	await page.goto(`renter/listing/?id=${encodeURIComponent(id)}`);
	await expectHydrated(page);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

async function saveCurrent(page: Page) {
	await page.getByRole('button', { name: 'Save to shortlist' }).click();
	await expect(page.getByRole('button', { name: 'On your shortlist' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
}

const shortlistIds = (page: Page) =>
	page
		.locator('article[data-shortlist-card]')
		.evaluateAll((els) => els.map((e) => e.getAttribute('data-shortlist-card')));

test('detail of a dropped listing shows the drop badge and no delisted badge', async ({
	page,
	net
}) => {
	await openDetail(page, DROPPED);
	const badge = page.locator('[data-price-drop]');
	await expect(badge).toHaveCount(1);
	await expect(badge).toContainText('Price dropped');
	await expect(badge).toContainText(/Down \$[\d,]+ \(\d+%\) on /);
	await expect(page.locator('[data-delisted]')).toHaveCount(0);
	await expectNoViolations(page, 'detail with price drop');
	expect(rentcastCalls(net)).toBe(0);
});

test('the dropped listing shows the badge on its sample search card, never a delisted badge', async ({
	page,
	net
}) => {
	await page.clock.setFixedTime(TODAY);
	await page.goto('renter/');
	await expectHydrated(page);
	await page.getByRole('button', { name: 'Try a sample search' }).click();
	const cards = page.locator('article[data-listing-card]');
	await expect(cards.first()).toBeVisible();
	await expect(
		page.locator(`article[data-listing-card="${DROPPED}"] [data-price-drop]`)
	).toBeVisible();
	await expect(page.locator('article[data-listing-card] [data-delisted]')).toHaveCount(0);
	expect(rentcastCalls(net)).toBe(0);
});

test('a relist at a lower rent shows no drop badge', async ({ page, net }) => {
	await openDetail(page, RELIST_LOWER);
	await expect(page.locator('[data-price-drop]')).toHaveCount(0);
	await expect(page.locator('[data-delisted]')).toHaveCount(0);
	expect(rentcastCalls(net)).toBe(0);
});

test('a gone listing shows the hedged badge, keeps its shortlist position, and no drop badge', async ({
	page,
	net
}) => {
	await openDetail(page, GONE);
	const badge = page.locator('[data-delisted]');
	await expect(badge).toHaveCount(1);
	await expect(badge).toContainText('No longer listed');
	await expect(badge).toContainText(HEDGE);
	await expect(page.locator('[data-price-drop]')).toHaveCount(0);
	await expectNoViolations(page, 'detail with no longer listed');

	// Shortlist two dropped rows first, then the gone one, and watch the order.
	await openDetail(page, DROPPED);
	await saveCurrent(page);
	await openDetail(page, DROPPED_2);
	await saveCurrent(page);
	await page.goto('renter/shortlist/');
	await expectHydrated(page);
	const before = await shortlistIds(page);
	expect(before.sort()).toEqual([DROPPED, DROPPED_2].sort());
	const beforeOrder = await shortlistIds(page);

	await openDetail(page, GONE);
	await saveCurrent(page);
	await page.goto('renter/shortlist/');
	await expectHydrated(page);
	const gone = page.locator(`article[data-shortlist-card="${GONE}"]`);
	await expect(gone.locator('[data-delisted]')).toContainText(HEDGE);
	await expect(gone.locator('[data-price-drop]')).toHaveCount(0);
	await expect(
		page.locator(`article[data-shortlist-card="${DROPPED}"] [data-price-drop]`)
	).toBeVisible();

	const after = await shortlistIds(page);
	expect(after.filter((id) => id !== GONE)).toEqual(beforeOrder);
	await page.reload();
	await expectHydrated(page);
	expect(await shortlistIds(page)).toEqual(after);

	await expectNoViolations(page, 'shortlist with both badges');
	expect(rentcastCalls(net)).toBe(0);
});

test('live: a row with no stored history renders no badge and no "no drops" text', async ({
	page,
	net
}) => {
	const base = (rentcastFixtures().rentals as Record<string, unknown>[]).find(
		(r) => r.zipCode === '74201'
	);
	if (!base) throw new Error('74201 fixture missing');
	const bare: Record<string, unknown> = { ...structuredClone(base), id: 'LIVE-NO-HISTORY-1' };
	delete bare.history;

	await page.clock.setFixedTime(TODAY);
	await mockRentCast(page, net, { extraRows: [bare] });
	await withRentCastKey(page);
	await page.goto('renter/');
	await expectHydrated(page);
	await expectLiveMode(page);
	await page.getByRole('textbox', { name: 'City and state, or ZIP code' }).fill('74201');
	await page
		.getByRole('search', { name: 'Search rentals' })
		.getByRole('button', { name: /^Search rentals/ })
		.click();

	const card = page.locator('article[data-listing-card="LIVE-NO-HISTORY-1"]');
	await expect(card).toBeVisible();
	await expect(card.locator('[data-price-drop]')).toHaveCount(0);
	await expect(card.locator('[data-delisted]')).toHaveCount(0);
	await expect(card).not.toContainText(/no (price )?drops/i);
	// Exactly the one search call the page needed; viewing the badges added none.
	expect(rentcastCalls(net, RENTAL_LISTINGS_PATH)).toBe(1);
	expect(rentcastCalls(net)).toBe(1);
});
