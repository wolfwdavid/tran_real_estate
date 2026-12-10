// Calendar export dialog in real Chromium (AGT-08, AGT-09): phone and email are opt-in and the
// opt-in resets on every open, the file text equals what downloads, empty opens no dialog, and a
// sample contact's task gets no per-task button. Seeds the real agent tables in IndexedDB.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { getDb } from '#lib/storage/db.ts';
import { addContact } from '#lib/storage/agent/contacts-repo.ts';
import { addTask } from '#lib/storage/agent/tasks-repo.ts';
import CalendarExport from './CalendarExport.svelte';
import TaskRow from './TaskRow.svelte';

const PHONE = '555-0100';
const EMAIL = 'planted@example.test';
const SITE = 'https://example.test/app';

async function seed(sample = false) {
	const contact = await addContact({
		name: 'Dana Lee',
		phone: PHONE,
		email: EMAIL,
		propertyOfInterest: '',
		notes: '',
		source: 'manual',
		consentSource: 'unknown',
		sample
	});
	const task = await addTask(contact.id, 'Send lease comps', '2026-12-15');
	return { contact, task };
}

beforeEach(async () => {
	const db = getDb();
	await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(() => vi.restoreAllMocks());

const bulk = () => page.getByRole('button', { name: 'Download a calendar file (.ics)' });
const dialog = () => document.querySelector<HTMLElement>('[data-calendar-preview]');
const fileText = () => document.querySelector('[data-ics-text]')?.textContent ?? '';
// The file folds long lines (RFC 5545); unfold to search for a phrase.
const unfolded = () => fileText().replaceAll('\r\n ', '');
const box = () => page.getByRole('checkbox', { name: 'Include phone and email' });
const listText = () => dialog()?.querySelector('ul')?.textContent ?? '';

async function openDialog() {
	await render(CalendarExport, { props: { siteUrl: SITE } });
	await bulk().click();
	await vi.waitFor(() => expect(dialog()).not.toBeNull());
}

describe('CalendarExport', () => {
	test('opens a preview with the count, names statement and no phone or email by default', async () => {
		await seed();
		await openDialog();
		const text = dialog()!.textContent ?? '';
		expect(text).toContain('This file has 1 follow-up task as an all-day event.');
		expect(text).toContain(
			"The file contains names: each event title includes the contact's name."
		);
		expect(listText()).toContain('Send lease comps (Dana Lee)');
		expect(listText()).toContain('Dec 15, 2026');
		await expect.element(box()).not.toBeChecked();
		for (const s of [PHONE, EMAIL]) {
			expect(listText()).not.toContain(s);
			expect(fileText()).not.toContain(s);
		}
	});

	test('ticking adds phone and email to the list and the file text', async () => {
		await seed();
		await openDialog();
		await box().click();
		await vi.waitFor(() => expect(unfolded()).toContain(`Phone: ${PHONE}`));
		expect(unfolded()).toContain(`Email: ${EMAIL}`);
		expect(listText()).toContain(`Phone: ${PHONE}`);
		expect(listText()).toContain(`Email: ${EMAIL}`);
	});

	test('reopening starts unticked with the file contents closed', async () => {
		await seed();
		await openDialog();
		await box().click();
		await vi.waitFor(() => expect(fileText()).toContain(PHONE));
		document.querySelector<HTMLDetailsElement>('[data-ics-details]')!.open = true;
		await page.getByRole('button', { name: 'Cancel' }).click();
		await vi.waitFor(() => expect(dialog()).toBeNull());
		await bulk().click();
		await vi.waitFor(() => expect(dialog()).not.toBeNull());
		await expect.element(box()).not.toBeChecked();
		expect(fileText()).not.toContain(PHONE);
		expect(document.querySelector<HTMLDetailsElement>('[data-ics-details]')!.open).toBe(false);
	});

	test('the file that downloads is exactly the text shown', async () => {
		await seed();
		const blobs: Blob[] = [];
		const real = URL.createObjectURL.bind(URL);
		vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
			blobs.push(b as Blob);
			return real(b as Blob);
		});
		await openDialog();
		await box().click();
		await vi.waitFor(() => expect(fileText()).toContain(PHONE));
		const shown = fileText();
		await page.getByRole('button', { name: 'Download file' }).click();
		await vi.waitFor(() => expect(blobs).toHaveLength(1));
		expect(await blobs[0].text()).toBe(shown);
		expect(blobs[0].type).toContain('text/calendar');
		await vi.waitFor(() => expect(dialog()).toBeNull());
	});

	test('a double press on Download file downloads once', async () => {
		await seed();
		const made = vi.spyOn(URL, 'createObjectURL');
		await openDialog();
		// Two presses before the closing dialog is gone: both clicks reach the button.
		await page.getByRole('button', { name: 'Download file' }).dblClick();
		await vi.waitFor(() => expect(dialog()).toBeNull());
		expect(made).toHaveBeenCalledTimes(1);
	});

	test('with no open tasks the empty line shows and no dialog opens', async () => {
		await render(CalendarExport, { props: { siteUrl: SITE } });
		await bulk().click();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-calendar-export-empty]')?.textContent).toContain(
				'There are no open tasks of yours to export yet.'
			)
		);
		expect(dialog()).toBeNull();
	});

	test('a sample contact gets no per-task button, a live one does', async () => {
		const live = await seed();
		const onexport = vi.fn();
		const { unmount } = await render(TaskRow, {
			props: { task: live.task, contact: live.contact, today: '2026-12-10', onexport }
		});
		expect(document.querySelector('[data-task-export]')).not.toBeNull();
		await unmount();
		await render(TaskRow, {
			props: {
				task: live.task,
				contact: { ...live.contact, sample: true },
				today: '2026-12-10',
				onexport
			}
		});
		expect(document.querySelector('[data-task-export]')).toBeNull();
	});
});
