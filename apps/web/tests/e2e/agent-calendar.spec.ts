import { readFileSync } from 'node:fs';
import { test, expect, type Download, type Page } from '@playwright/test';
import {
	addLeadByHand,
	announcer,
	expectAxeClean,
	loadSampleContacts,
	rentcastTripwire
} from './agent-helpers';
import { expectHydrated } from './helpers/hydration';

// Calendar file export (23-07; AGT-08, AGT-09) on the real built site: the download's exact bytes,
// phone and email opt-in, the preview equal to the file, the per-task button, axe and focus on the
// open dialog. Tasks are real (sample tasks are never exported), made through the contact page.
// Zero RentCast requests throughout.

const NAME = 'Dana Lee';
const PHONE = '(555) 555-0100'; // quick-add needs 10 digits
const EMAIL = 'planted@example.test';
const TODAY_TASK = 'Send lease comps';
const OVERDUE_TASK = 'Chase the signed addendum';
const EMPTY = 'There are no open tasks of yours to export yet.';
const FILE_RE = /^tran-followups-\d{4}-\d{2}-\d{2}\.ics$/;

const bulkButton = (page: Page) =>
	page.getByRole('button', { name: 'Download a calendar file (.ics)' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Calendar file preview' });
const detailsBox = (page: Page) =>
	dialog(page).getByRole('checkbox', { name: 'Include phone and email' });
const rowFor = (page: Page, title: string) =>
	page.locator('li[data-task-id]').filter({ has: page.locator('label', { hasText: title }) });

/** Local calendar date (the app's own notion of a day), offset by whole days. */
function localDate(offsetDays: number): string {
	const d = new Date();
	d.setDate(d.getDate() + offsetDays);
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The file with RFC 5545 folded lines joined, so a long value can be searched as one string. */
const unfold = (text: string) => text.replace(/\r\n[ \t]/g, '');

async function addTask(page: Page, title: string, due: string) {
	await page.getByLabel('Task', { exact: true }).fill(title);
	await page.getByLabel('Due', { exact: true }).fill(due);
	await page.getByRole('button', { name: 'Add task' }).click();
	await expect(rowFor(page, title)).toBeVisible();
}

/** One real contact (phone and email) with a task due today and an overdue one. */
async function seed(page: Page) {
	await addLeadByHand(page, { name: NAME, phone: PHONE, email: EMAIL });
	await page.getByRole('link', { name: NAME }).first().click();
	await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeVisible();
	await expectHydrated(page);
	await addTask(page, TODAY_TASK, localDate(0));
	await addTask(page, OVERDUE_TASK, localDate(-1));
}

async function openToday(page: Page) {
	await page.goto('agent/today/');
	await expectHydrated(page);
	await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
	await expect(bulkButton(page)).toBeVisible();
}

async function download(page: Page): Promise<{ dl: Download; bytes: Buffer; text: string }> {
	const [dl] = await Promise.all([
		page.waitForEvent('download'),
		dialog(page).getByRole('button', { name: 'Download file' }).click()
	]);
	const bytes = readFileSync(await dl.path());
	return { dl, bytes, text: bytes.toString('utf8') };
}

let rentcastHits: string[];

test.beforeEach(async ({ page }) => {
	rentcastHits = await rentcastTripwire(page);
});

test.afterEach(() => {
	expect(rentcastHits, 'agent pages must never call RentCast').toEqual([]);
});

test('bulk download is a well-formed file without phone or email', async ({ page }) => {
	await seed(page);
	await openToday(page);
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();
	await expect(dialog(page)).toContainText('This file has 2 follow-up tasks as all-day events.');

	const { dl, bytes, text } = await download(page);
	const filename = dl.suggestedFilename();
	expect(filename).toMatch(FILE_RE);
	expect(filename).toBe(`tran-followups-${localDate(0)}.ics`);

	// No byte order mark: calendar apps read the file as plain UTF-8.
	expect([bytes[0], bytes[1], bytes[2]]).not.toEqual([0xef, 0xbb, 0xbf]);
	expect(text.startsWith('BEGIN:VCALENDAR')).toBe(true);
	expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
	expect(text, 'every line ending is CRLF').not.toMatch(/[^\r]\n/);
	expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);

	const flat = unfold(text);
	expect(flat).toContain(`SUMMARY:${TODAY_TASK} (${NAME})`);
	expect(flat).toContain(`SUMMARY:${OVERDUE_TASK} (${NAME})`);
	// The overdue task keeps its stored date, it is not moved to today.
	expect(flat).toContain(`DTSTART;VALUE=DATE:${localDate(-1).replaceAll('-', '')}`);
	expect(flat).toContain(`DTSTART;VALUE=DATE:${localDate(0).replaceAll('-', '')}`);
	expect(flat).not.toContain(PHONE);
	expect(flat).not.toContain(EMAIL);

	await expect(announcer(page)).toHaveText(`Downloaded ${filename}.`);
	await expect(dialog(page)).toHaveCount(0);
});

test('the text shown under Show file contents is the file that downloads', async ({ page }) => {
	await seed(page);
	await openToday(page);
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();

	await dialog(page).locator('[data-ics-details] summary').click();
	const shown = page.locator('[data-ics-text]');
	await expect(shown).toBeVisible();
	const preview = (await shown.textContent()) ?? '';
	expect(preview.startsWith('BEGIN:VCALENDAR')).toBe(true);

	const { text } = await download(page);
	expect(text).toBe(preview);
});

test('phone and email are added only when ticked, and the box resets on reopen', async ({
	page
}) => {
	await seed(page);
	await openToday(page);
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();
	await expect(detailsBox(page)).not.toBeChecked();
	await expect(dialog(page)).not.toContainText(`Phone: ${PHONE}`);

	await detailsBox(page).check();
	await expect(announcer(page)).toHaveText('Phone and email added to the file.');
	await dialog(page).locator('[data-ics-details] summary').click();
	await expect(dialog(page)).toContainText(`Phone: ${PHONE}`);
	await expect(dialog(page)).toContainText(`Email: ${EMAIL}`);
	// The file text folds long lines, so search it unfolded.
	await expect
		.poll(async () => unfold((await page.locator('[data-ics-text]').textContent()) ?? ''))
		.toContain(`Phone: ${PHONE}`);

	const { text } = await download(page);
	const flat = unfold(text);
	expect(flat).toContain(`Phone: ${PHONE}`);
	expect(flat).toContain(`Email: ${EMAIL}`);

	// Reopen after that ticked download: the choice was not kept.
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();
	await expect(detailsBox(page)).not.toBeChecked();
	await expect(dialog(page)).not.toContainText(`Phone: ${PHONE}`);

	// Cancel, reopen: the choice was not kept and the file contents are closed again.
	await detailsBox(page).check();
	await dialog(page).getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();
	await expect(detailsBox(page)).not.toBeChecked();
	await expect(dialog(page).locator('[data-ics-details]')).not.toHaveAttribute('open', '');
	await expect(dialog(page)).not.toContainText(`Phone: ${PHONE}`);
});

test('a double press on Download file downloads one file and announces once', async ({ page }) => {
	await seed(page);
	await openToday(page);
	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();

	const downloads: Download[] = [];
	page.on('download', (d) => downloads.push(d));
	await dialog(page).getByRole('button', { name: 'Download file' }).dblclick();
	await expect(dialog(page)).toHaveCount(0);
	await expect.poll(() => downloads.length).toBeGreaterThan(0);
	// Give a second download time to start, if one were coming.
	await page.waitForTimeout(500);
	expect(downloads.map((d) => d.suggestedFilename())).toEqual([
		`tran-followups-${localDate(0)}.ics`
	]);
});

test('the per-task button exports exactly that task; queues and Done today have none', async ({
	page
}) => {
	await seed(page);

	// The compact queue on /agent/ lists the tasks but offers no calendar action.
	await page.goto('agent/');
	await expectHydrated(page);
	const compact = page.locator('[data-today-queue="compact"]');
	await expect(compact.locator('li[data-task-id]')).toHaveCount(2);
	await expect(compact.locator('[data-task-export]')).toHaveCount(0);

	await openToday(page);
	await expect(page.locator('[data-task-export]')).toHaveCount(2);
	const button = rowFor(page, TODAY_TASK).locator('[data-task-export]');
	await button.click();
	await expect(dialog(page)).toBeVisible();
	await expect(dialog(page)).toContainText('This file has 1 follow-up task as an all-day event.');
	await expect(dialog(page).locator('li')).toHaveCount(1);

	const { text } = await download(page);
	expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
	expect(unfold(text)).toContain(`SUMMARY:${TODAY_TASK} (${NAME})`);
	expect(text).not.toContain(OVERDUE_TASK);

	// Finish a task: it moves under Done today, where it has no export button.
	await rowFor(page, OVERDUE_TASK).locator('[data-task-checkbox]').click();
	await expect(announcer(page)).toHaveText(`Done: ${OVERDUE_TASK}.`);
	const done = page.locator('details[data-group="done-today"]');
	await expect(done).toBeVisible();
	await done.locator('summary').click();
	await expect(done.locator('li[data-task-id]')).toHaveCount(1);
	await expect(done.locator('[data-task-export]')).toHaveCount(0);
	await expect(page.locator('[data-task-export]')).toHaveCount(1);
});

test('with only sample tasks the bulk button says there is nothing to export', async ({ page }) => {
	await loadSampleContacts(page);
	await openToday(page);
	await bulkButton(page).click();
	await expect(page.locator('[data-calendar-export-empty]')).toHaveText(EMPTY);
	await expect(announcer(page)).toHaveText(EMPTY);
	await expect(page.locator('[data-calendar-preview]')).toHaveCount(0);
	await expect(page.locator('[data-task-export]')).toHaveCount(0);
});

test('axe finds nothing with the dialog closed, and nothing with it open and fully expanded', async ({
	page
}) => {
	await seed(page);
	await openToday(page);
	await expectAxeClean(page, '/agent/today/ with tasks');

	await bulkButton(page).click();
	await expect(dialog(page)).toBeVisible();
	await detailsBox(page).check();
	await dialog(page).locator('[data-ics-details] summary').click();
	await expect(page.locator('[data-ics-text]')).toBeVisible();
	await expectAxeClean(page, 'calendar dialog open, box ticked, contents open');
});

test('at 375 and 320 with the file contents open, the dialog does not scroll sideways', async ({
	page
}) => {
	await seed(page);
	for (const width of [375, 320]) {
		await page.setViewportSize({ width, height: 812 });
		await openToday(page);
		await bulkButton(page).click();
		await expect(dialog(page)).toBeVisible();
		await detailsBox(page).check();
		await dialog(page).locator('[data-ics-details] summary').click();
		await expect(page.locator('[data-ics-text]')).toBeVisible();
		const { scrollWidth, clientWidth } = await dialog(page).evaluate((el) => ({
			scrollWidth: el.scrollWidth,
			clientWidth: el.clientWidth
		}));
		expect(scrollWidth, `dialog content wider than the dialog at ${width}px`).toBeLessThanOrEqual(
			clientWidth
		);
		const box = (await dialog(page).getByRole('button', { name: 'Download file' }).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(width);
		await dialog(page).getByRole('button', { name: 'Cancel' }).click();
	}
});

test('focus moves into the dialog, stays inside it and returns to the opener', async ({ page }) => {
	await seed(page);
	await openToday(page);

	const opener = bulkButton(page);
	await opener.click();
	await expect(dialog(page)).toBeVisible();
	await expect(dialog(page).getByRole('heading', { name: 'Calendar file preview' })).toBeFocused();

	// Tab (and Shift+Tab) never leave the dialog.
	const inside = () =>
		page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null);
	for (let i = 0; i < 12; i++) {
		await page.keyboard.press('Tab');
		expect(await inside(), `Tab ${i + 1} stayed in the dialog`).toBe(true);
	}
	for (let i = 0; i < 12; i++) {
		await page.keyboard.press('Shift+Tab');
		expect(await inside(), `Shift+Tab ${i + 1} stayed in the dialog`).toBe(true);
	}

	// Escape closes and focus goes back to the bulk button.
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(opener).toBeFocused();

	// Cancel returns it too.
	await opener.click();
	await dialog(page).getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(opener).toBeFocused();

	// So does a finished download.
	await opener.click();
	await download(page);
	await expect(dialog(page)).toHaveCount(0);
	await expect(opener).toBeFocused();

	// The per-task button gets focus back after Cancel and after download as well.
	const rowButton = rowFor(page, TODAY_TASK).locator('[data-task-export]');
	await rowButton.click();
	await dialog(page).getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog(page)).toHaveCount(0);
	await expect(rowButton).toBeFocused();
	await rowButton.click();
	await download(page);
	await expect(dialog(page)).toHaveCount(0);
	await expect(rowButton).toBeFocused();
});
