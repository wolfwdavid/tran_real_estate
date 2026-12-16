// Real-Chromium checks for the add / edit / Mark-as-owned dialog (25-UI-SPEC "Add / edit dialog",
// Interaction Contract, Dialog focus and keyboard). The app CSS is loaded so the full-height phone
// layout, the sticky footer and the scroll padding are real. No fake timers, no timing assertions.
import '../../../../app.css';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import { emptyPropertyForm, type PropertyForm, type UnitForm } from './portfolio-form';
import PropertyDialog from './PropertyDialog.svelte';

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const TODAY = '2026-12-16';

const unit = (i: number, rent = '1,000'): UnitForm => ({
	id: newId(),
	label: `Unit ${i}`,
	rent,
	occupied: true,
	leaseEnd: ''
});

const withUnits = (count: number, rent = '1,000'): PropertyForm => ({
	...emptyPropertyForm(newId),
	units: Array.from({ length: count }, (_, i) => unit(i + 1, rent))
});

type Props = ComponentProps<typeof PropertyDialog>;

async function open(over: Partial<Props> = {}) {
	const onsave = vi.fn(async () => {});
	const onclose = vi.fn();
	const props: Props = {
		open: true,
		mode: 'add',
		initial: emptyPropertyForm(newId),
		today: TODAY,
		onsave,
		onclose,
		...over
	};
	await render(PropertyDialog, { props });
	await expect.poll(() => document.getElementById('property-name')).not.toBeNull();
	return { onsave, onclose, initial: props.initial };
}

const dialogEl = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]')!;
const byId = (id: string) => document.getElementById(id) as HTMLInputElement;
const saveBtn = () => page.getByRole('button', { name: /^Save (property|changes)$/ });
const rows = () => document.querySelectorAll('[data-unit-row]');
const chip = (id: string) =>
	byId(id).closest('.grid')?.querySelector('[data-entered]')?.textContent?.trim();

afterEach(async () => {
	await page.viewport(414, 896);
});

describe('PropertyDialog open and close', () => {
	test('focus lands on Property name, Escape closes through onclose', async () => {
		const { onclose } = await open();
		await expect.poll(() => document.activeElement?.id).toBe('property-name');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onclose.mock.calls.length).toBe(1);
	});

	test('an outside click does not discard the form', async () => {
		await page.viewport(1280, 800);
		const { onclose } = await open();
		const overlay = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!;
		expect(overlay).not.toBeNull();
		await page.elementLocator(overlay).click({ position: { x: 5, y: 5 } });
		await new Promise((r) => requestAnimationFrame(r));
		expect(onclose).not.toHaveBeenCalled();
		expect(dialogEl()).not.toBeNull();
	});

	test('Discard changes closes through onclose without calling onsave', async () => {
		const { onclose, onsave } = await open();
		await page.getByRole('button', { name: 'Discard changes' }).click();
		expect(onclose).toHaveBeenCalledTimes(1);
		expect(onsave).not.toHaveBeenCalled();
	});

	test('the primary button follows the mode', async () => {
		await open({ mode: 'edit', initial: withUnits(1) });
		await expect.element(page.getByRole('button', { name: 'Save changes' })).toBeVisible();
	});
});

describe('PropertyDialog layout', () => {
	test('375 px with 12 units: no sideways scroll, Save inside the viewport, fields clear of the footer', async () => {
		await page.viewport(375, 667);
		expect(window.innerWidth).toBe(375);
		await open({ initial: withUnits(12) });
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
		expect(dialogEl().scrollWidth).toBeLessThanOrEqual(dialogEl().clientWidth);
		// Full width and height on a phone; the open animation scales the box, so wait for it to settle.
		await expect
			.poll(() => Math.round(dialogEl().getBoundingClientRect().width))
			.toBe(document.documentElement.clientWidth);
		await expect
			.poll(() => Math.round(dialogEl().getBoundingClientRect().height))
			.toBe(window.innerHeight);

		const save = saveBtn().element().getBoundingClientRect();
		expect(dialogEl().scrollTop).toBe(0);
		expect(save.top).toBeGreaterThanOrEqual(0);
		expect(save.bottom).toBeLessThanOrEqual(window.innerHeight);

		// Tab to a field near the bottom: it stays clear of the sticky footer.
		byId('property-notes').focus();
		await new Promise((r) => requestAnimationFrame(r));
		const notes = byId('property-notes').getBoundingClientRect();
		const footer = saveBtn().element().getBoundingClientRect();
		expect(notes.bottom).toBeLessThanOrEqual(footer.top + 1);
		// Save is still reachable after scrolling the content.
		expect(saveBtn().element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
			window.innerHeight
		);
	});

	test('1280 px: a centred dialog at most 640 px wide', async () => {
		await page.viewport(1280, 800);
		await open();
		const box = dialogEl().getBoundingClientRect();
		expect(box.width).toBeLessThanOrEqual(640);
		expect(box.width).toBeGreaterThan(400);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1280);
	});
});

describe('PropertyDialog save and keyboard', () => {
	test('Save with a blank unit rent stays open, summarises, and focuses that rent field', async () => {
		const initial = emptyPropertyForm(newId);
		const { onsave, onclose } = await open({ initial });
		await saveBtn().click();
		const alert = document.querySelector('[data-form-errors]');
		expect(alert?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
			'1 field needs a fix before this can be saved.'
		);
		await expect.poll(() => document.activeElement?.id).toBe(`unit-${initial.units[0].id}-rent`);
		expect(onsave).not.toHaveBeenCalled();
		expect(onclose).not.toHaveBeenCalled();
		expect(dialogEl()).not.toBeNull();
	});

	test('Enter in a unit rent field does not save; Enter in Property name does', async () => {
		const initial = emptyPropertyForm(newId);
		const { onsave } = await open({ initial });
		const rent = byId(`unit-${initial.units[0].id}-rent`);
		await userEvent.fill(rent, '1200');
		await userEvent.keyboard('{Enter}');
		expect(onsave).not.toHaveBeenCalled();

		byId('property-name').focus();
		await userEvent.keyboard('Elm Court{Enter}');
		await expect.poll(() => onsave.mock.calls.length).toBe(1);
		const [input] = onsave.mock.calls[0] as unknown as [
			{ name: string; units: { rentCents: number }[] }
		];
		expect(input.name).toBe('Elm Court');
		expect(input.units[0].rentCents).toBe(120_000);
	});

	test('a thrown save keeps the form open with the save-failed line', async () => {
		const onsave = vi.fn(async () => {
			throw new Error('disk');
		});
		await open({ initial: withUnits(1), onsave });
		await saveBtn().click();
		await expect
			.poll(() => document.querySelector('[data-form-errors]')?.textContent?.trim())
			.toBe('The property could not be saved. Your entries are still here. Try again.');
		expect(dialogEl()).not.toBeNull();
	});
});

describe('PropertyDialog units', () => {
	test('Add unit at 50 units is aria-disabled and the count stays 50', async () => {
		await open({ initial: withUnits(50) });
		const add = document.querySelector<HTMLElement>('[data-add-unit]')!;
		expect(add.getAttribute('aria-disabled')).toBe('true');
		add.click();
		await new Promise((r) => requestAnimationFrame(r));
		expect(rows()).toHaveLength(50);
		expect(dialogEl().textContent).toContain('You can add up to 50 units.');
	});

	test('Add unit appends Unit N and focuses its label; Remove returns focus to a label', async () => {
		await open({ initial: withUnits(1) });
		document.querySelector<HTMLElement>('[data-add-unit]')!.click();
		await expect.poll(() => rows()).toHaveLength(2);
		const second = rows()[1].getAttribute('data-unit-row')!;
		await expect.poll(() => document.activeElement?.id).toBe(`unit-${second}-label`);
		expect(byId(`unit-${second}-label`).value).toBe('Unit 2');
		await page.getByRole('button', { name: 'Remove Unit 2' }).click();
		await expect.poll(() => rows()).toHaveLength(1);
		expect(document.activeElement?.id).toMatch(/^unit-.*-label$/);
	});

	test('a vacant unit hides its lease date; occupied brings it back', async () => {
		const initial = withUnits(1);
		await open({ initial });
		const id = initial.units[0].id;
		expect(byId(`unit-${id}-lease`)).not.toBeNull();
		await byId(`unit-${id}-occupied`).click();
		await expect.poll(() => document.getElementById(`unit-${id}-lease`)).toBeNull();
		await byId(`unit-${id}-occupied`).click();
		await expect.poll(() => document.getElementById(`unit-${id}-lease`)).not.toBeNull();
	});

	test('no tenant, income, price or date-of-purchase field exists', async () => {
		await open();
		const labels = [...dialogEl().querySelectorAll('label')].map((l) => l.textContent ?? '');
		expect(
			labels.filter((t) => /tenant|contact|income|purchase|price|phone|email/i.test(t))
		).toEqual([]);
		expect(dialogEl().textContent?.toLowerCase()).not.toContain('vacancy allowance');
	});
});

describe('PropertyDialog Mark as owned', () => {
	test('shows the price, other income and duplicate lines; value and balance are blank', async () => {
		await open({
			mode: 'mark',
			initial: withUnits(1, '2,400'),
			notices: { priceCents: 28_500_000, otherIncomeCents: 15_000, dealName: 'Maple Court' },
			duplicateName: 'Maple Ct'
		});
		const text = document.querySelector('[data-deal-notice]')?.textContent?.replace(/\s+/g, ' ');
		expect(text).toContain(
			'This deal is already in your portfolio as Maple Ct. Saving adds a second copy.'
		);
		expect(text).toContain('Price on the saved deal: $285,000');
		expect(text).toContain('Kept with this property. It is not used as a value estimate.');
		expect(text).toContain('Other income of $150 on the saved deal is not carried over.');
		expect(byId('property-value').value).toBe('');
		expect(byId('property-balance').value).toBe('');
		await expect
			.element(page.getByRole('heading', { name: 'Mark as owned: Maple Court' }))
			.toBeVisible();
	});

	test('no other-income line when it is $0', async () => {
		await open({
			mode: 'mark',
			initial: withUnits(1),
			notices: { priceCents: 100_000, otherIncomeCents: 0, dealName: 'X' }
		});
		expect(document.querySelector('[data-deal-notice]')?.textContent).not.toContain('Other income');
	});
});

describe('PropertyDialog entered chip', () => {
	const initial = (): PropertyForm => ({ ...withUnits(1), value: '250,000' });
	const previous = {
		valueEstimate: { cents: 25_000_000, enteredOn: '2026-11-01' },
		loanBalance: null
	};

	test('changing a stored value shows today; typing the stored value back shows the saved date', async () => {
		await open({ mode: 'edit', initial: initial(), previous });
		expect(chip('property-value')).toBe('entered 1 Nov 2026');
		await userEvent.fill(byId('property-value'), '260,000');
		await expect.poll(() => chip('property-value')).toBe('entered 16 Dec 2026');
		await userEvent.fill(byId('property-value'), '250,000');
		await expect.poll(() => chip('property-value')).toBe('entered 1 Nov 2026');
	});

	test('a blank figure shows no chip', async () => {
		await open({ mode: 'edit', initial: initial(), previous });
		await userEvent.fill(byId('property-value'), '');
		await expect.poll(() => chip('property-value')).toBeUndefined();
	});
});
