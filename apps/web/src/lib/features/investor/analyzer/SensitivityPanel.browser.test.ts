// Real-browser checks for the what-if panel: collapsed by default, lazy once-only slider load, the saved
// vs what-if table, guarded Apply and Reset, the inline Undo line, break-evens, failure and empty states,
// axe, and a narrow column with five-digit figures. Component tests load no CSS, so presence (not
// visibility) is asserted for CSS-sized elements and the width check only catches content that cannot shrink.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { announcementSequence, announcerMessage } from '#lib/components/a11y/announcer.svelte.js';
import { axeViolations } from '#lib/testing/axe.ts';
import type { AnalyzerPageState } from './analyzer-page.svelte';
import type { AnalyzerForm } from './form-model';
import { loadSlider } from './load-slider';
import Harness from './testing/SensitivityPanelHarness.svelte';

vi.mock('./load-slider', () => ({
	loadSlider: vi.fn(() => import('#lib/components/ui/slider/index.js'))
}));

beforeEach(() => {
	vi.mocked(loadSlider).mockClear();
});

const q = (sel: string) => document.querySelector(sel);
const txt = (sel: string) => q(sel)?.textContent?.replace(/\s+/g, ' ').trim();
const cash = (f: AnalyzerForm) => {
	f.financing = 'cash';
};

async function setup(
	extra: { patch?: (f: AnalyzerForm) => void; width?: number } = {},
	opts: { open?: boolean } = {}
) {
	let deal!: AnalyzerPageState;
	const result = await render(Harness, { props: { ...extra, onpage: (p) => (deal = p) } });
	if (opts.open !== false) await openPanel();
	return { result, deal: () => deal };
}

async function openPanel() {
	await page.getByRole('heading', { name: 'Test rent, rate and vacancy' }).click();
}

async function openWithSliders(extra: Parameters<typeof setup>[0] = {}) {
	const s = await setup(extra);
	await expect.poll(() => document.querySelectorAll('[role="slider"]').length).toBe(3);
	return s;
}

const rentThumb = () => page.getByRole('slider', { name: 'What-if rent' }).element() as HTMLElement;

async function nudgeRent(times = 1) {
	rentThumb().focus();
	for (let i = 0; i < times; i++) await userEvent.keyboard('{ArrowRight}');
	await expect
		.poll(() => txt('[data-lever="rent"] [data-lever-change]'))
		.not.toBe('Same as the saved deal');
}

// Measured: the panel sends the settle announcement 1000 ms after the last change, and expect.poll
// defaults to 1 s. Cause: the poll would expire before the timer fires; 4 s = 4x the delay.
const SETTLE = { timeout: 4000 };
async function typeIn(id: string, value: string) {
	await userEvent.fill(document.getElementById(id) as HTMLInputElement, value);
	await userEvent.tab();
}

const applyBtn = () => q('[data-sens-apply]') as HTMLElement;
const resetBtn = () => q('[data-sens-reset]') as HTMLElement;
const diffOf = (row: string) =>
	q(`[data-sens-row="${row}"] [data-sens-diff] [aria-hidden="true"]`)?.textContent?.trim();

describe('SensitivityPanel in a browser', () => {
	test('starts collapsed and loads no slider', async () => {
		await setup({}, { open: false });
		expect((q('[data-sensitivity] details') as HTMLDetailsElement).open).toBe(false);
		expect(q('[role="slider"]')).toBeNull();
		expect(loadSlider).not.toHaveBeenCalled();
	});

	test('opens on press and shows three levers', async () => {
		await openWithSliders();
		expect((q('[data-sensitivity] details') as HTMLDetailsElement).open).toBe(true);
		for (const l of ['rent', 'rate', 'vacancy']) expect(q(`[data-lever="${l}"]`)).not.toBeNull();
	});

	test('side by side: four rows with Saved and What if and a signed worded difference', async () => {
		await openWithSliders();
		expect(
			[...document.querySelectorAll('[data-sens-row]')].map((r) => r.getAttribute('data-sens-row'))
		).toEqual(['cashFlow', 'capRate', 'coc', 'dscr']);
		for (const r of document.querySelectorAll('[data-sens-row]'))
			expect(r.querySelectorAll('th, td')).toHaveLength(3);
		await nudgeRent(3);
		const diff = diffOf('cashFlow');
		expect(diff).toMatch(/^\+\$\d+ a month$/);
		const twin = q('[data-sens-row="cashFlow"] [data-sens-diff] .sr-only');
		expect(twin?.textContent?.trim()).toMatch(/^up \$\d+ a month$/);
		expect(diffOf('capRate')).toMatch(/^\+\d\.\d points$/);
		expect(diffOf('dscr')).toMatch(/^\+\d\.\d\d higher$/);
		expect(q('[data-sens-table]')?.closest('[aria-live]')).toBeNull();
	});

	test('equal figures read No change', async () => {
		await openWithSliders();
		for (const r of ['cashFlow', 'capRate', 'coc', 'dscr']) expect(diffOf(r)).toBe('No change');
	});

	test('note switches when a lever moves', async () => {
		await openWithSliders();
		expect(txt('[data-sens-note]')).toBe('Move a slider or type a value to see what changes.');
		await nudgeRent();
		await expect
			.poll(() => txt('[data-sens-note]'))
			.toBe('These figures are not saved. Press Apply to deal to keep them.');
	});

	test('Apply writes the form fields and shows the Undo line', async () => {
		const { deal } = await openWithSliders();
		await nudgeRent(3);
		await userEvent.click(applyBtn());
		await expect.poll(() => Number(deal().form.rent.replace(/,/g, ''))).toBe(2060);
		expect(txt('[data-undo-status]')).toBe('Applied to deal: rent $2,060. Undo');
		expect(applyBtn().getAttribute('aria-disabled')).toBe('true');
		expect(diffOf('cashFlow')).toBe('No change');
	});

	test('Undo restores and moves focus to Apply', async () => {
		const { deal } = await openWithSliders();
		const before = deal().form.rent;
		await nudgeRent(3);
		await userEvent.click(applyBtn());
		await expect.poll(() => q('[data-undo-status]')).not.toBeNull();
		await userEvent.click(page.getByRole('button', { name: 'Undo' }));
		await expect.poll(() => deal().form.rent).toBe(before);
		expect(q('[data-undo-status]')).toBeNull();
		expect(document.activeElement).toBe(applyBtn());
	});

	test('Undo announces what it restored', async () => {
		await openWithSliders();
		await nudgeRent(3);
		await userEvent.click(applyBtn());
		await userEvent.click(page.getByRole('button', { name: 'Undo' }));
		await expect.poll(announcerMessage).toBe('Apply undone. Rent $2,000 restored.');
	});

	test('a form change with no input event retires the Undo line', async () => {
		const { deal } = await openWithSliders();
		await nudgeRent(3);
		await userEvent.click(applyBtn());
		await expect.poll(() => q('[data-undo-status]')).not.toBeNull();
		deal().form.rent = '2,500'; // what an autofill does: no input event
		await expect.poll(() => q('[data-undo-status]')).toBeNull();
	});

	test('Undo that restores nothing says so and keeps focus on Apply', async () => {
		const { deal } = await openWithSliders();
		await nudgeRent(3);
		await userEvent.click(applyBtn());
		const undo = page.getByRole('button', { name: 'Undo' }).element() as HTMLElement;
		undo.focus();
		// Pressed in the same tick as the change, before the line is taken away.
		deal().form.rent = '2,500';
		undo.click();
		await expect.poll(announcerMessage).toBe('Nothing to undo: those fields were changed since.');
		expect(deal().form.rent).toBe('2,500');
		expect(q('[data-undo-status]')).toBeNull();
		expect(document.activeElement).toBe(applyBtn());
	});

	test('settle announcement carries only the note of the lever that just changed', async () => {
		await openWithSliders();
		await typeIn('sens-rent', 'abc');
		await expect.poll(announcerMessage, SETTLE).toBe('Not a number, so it stayed at $2,000.');
		// The rent note is still showing; a rate move is announced on its own, not swallowed by it.
		(page.getByRole('slider', { name: 'What-if rate' }).element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect
			.poll(announcerMessage, SETTLE)
			.toMatch(/^What if: monthly cash flow \$\d+, down \$\d+ from the saved deal\.$/);
		expect(txt('[data-lever="rent"] [data-lever-note]')).toBe(
			'Not a number, so it stayed at $2,000.'
		);
		// A pulled-back value is announced with the figures, once, for its own lever.
		await typeIn('sens-vacancy', '99');
		await expect
			.poll(announcerMessage, SETTLE)
			.toMatch(/^Outside the slider range, so it was set to 15%\. What if: monthly cash flow /);
		await typeIn('sens-rent', '2100');
		await expect.poll(announcerMessage, SETTLE).toMatch(/^What if: monthly cash flow /);
	});

	describe('a press inside the settle window keeps its own announcement', () => {
		const pastDebounce = () => new Promise((r) => setTimeout(r, 1500));

		test('Apply', async () => {
			await openWithSliders();
			await nudgeRent(3);
			await userEvent.click(applyBtn());
			await pastDebounce();
			expect(announcerMessage()).toBe('Applied to deal: rent $2,060. Undo is available.');
		});

		test('Reset', async () => {
			await openWithSliders();
			await nudgeRent(3);
			await userEvent.click(resetBtn());
			await pastDebounce();
			expect(announcerMessage()).toBe('Sliders reset. What if matches the saved deal.');
		});

		test('Undo', async () => {
			await openWithSliders();
			await nudgeRent(3);
			await userEvent.click(applyBtn());
			await nudgeRent(1);
			await userEvent.click(page.getByRole('button', { name: 'Undo' }));
			await pastDebounce();
			expect(announcerMessage()).toBe('Apply undone. Rent $2,000 restored.');
		});
	});

	test('Reset returns What if to Saved exactly', async () => {
		await openWithSliders();
		const saved = txt('[data-sens-row="cashFlow"] td');
		await nudgeRent(3);
		await userEvent.click(resetBtn());
		await expect.poll(() => diffOf('cashFlow')).toBe('No change');
		for (const r of ['capRate', 'coc', 'dscr']) expect(diffOf(r)).toBe('No change');
		const whatIf = q('[data-sens-row="cashFlow"] td:last-child span')?.textContent?.trim();
		expect(whatIf).toBe(saved);
		expect(txt('[data-lever="rent"] [data-lever-change]')).toBe('Same as the saved deal');
	});

	test('inactive buttons are aria-disabled and a press does nothing', async () => {
		const { deal } = await openWithSliders();
		const before = deal().form.rent;
		expect(applyBtn().getAttribute('aria-disabled')).toBe('true');
		expect(resetBtn().getAttribute('aria-disabled')).toBe('true');
		const seq = announcementSequence();
		// Playwright refuses to click aria-disabled controls, so press them the way a keyboard or tap would.
		applyBtn().click();
		resetBtn().click();
		expect(deal().form.rent).toBe(before);
		expect(q('[data-undo-status]')).toBeNull();
		expect(announcementSequence()).toBe(seq);
		await nudgeRent();
		await expect.poll(() => applyBtn().getAttribute('aria-disabled')).toBeNull();
	});

	test('break-even readouts follow the levers', async () => {
		await openWithSliders();
		const before = txt('[data-break-even="vacancyCashFlow"]');
		await nudgeRent(5);
		await expect.poll(() => txt('[data-break-even="vacancyCashFlow"]')).not.toBe(before);
		expect(before).toMatch(/^Vacancy for zero cash flow/);
	});

	test('reason shown when no break-even', async () => {
		await openWithSliders({ patch: cash });
		expect(txt('[data-break-even="rateCashFlow"]')).toContain(
			'No loan, so the rate has no effect.'
		);
		expect(txt('[data-break-even="rentDscr"]')).toContain('No loan, so no DSCR.');
	});

	test('DSCR sentence only when both rent readouts have a value', async () => {
		await openWithSliders();
		expect(txt('[data-dscr-note]')).toBe('DSCR is 1.0 at the same rent where cash flow is zero.');
		document.body.innerHTML = '';
		await setup({ patch: cash });
		expect(q('[data-dscr-note]')).toBeNull();
	});

	test('masked deal field: break-evens and the settle announcement show no figures', async () => {
		await setup({
			patch: (f) => {
				f.expenses.find((l) => l.kind === 'tax')!.amount = 'abc';
			}
		});
		for (const k of ['rentCashFlow', 'vacancyCashFlow', 'rateCashFlow', 'rentDscr'])
			expect(txt(`[data-break-even="${k}"] dd`)).toBe(
				'Not available until the marked fields in the deal form are fixed.'
			);
		expect(q('[data-dscr-note]')).toBeNull();
		await typeIn('sens-rent', '2100');
		await expect.poll(announcerMessage, SETTLE).toBe('What if: monthly cash flow not available.');
	});

	test('empty state when rent is blank', async () => {
		await setup({ patch: (f) => (f.rent = '') });
		expect(txt('[data-sens-empty]')).toBe(
			'Enter a purchase price and monthly rent in the deal form to test rent, rate and vacancy.'
		);
		expect(q('[data-sens-table]')).toBeNull();
		expect(q('[data-sens-apply]')).toBeNull();
		expect(q('[data-break-even]')).toBeNull();
	});

	test('slider import is attempted once across toggles', async () => {
		await openWithSliders();
		await openPanel(); // close
		await openPanel(); // open
		await openPanel(); // close
		expect((q('[data-sensitivity] details') as HTMLDetailsElement).open).toBe(false);
		expect(vi.mocked(loadSlider)).toHaveBeenCalledTimes(1);
	});

	test('failed slider import shows the line and number boxes keep working', async () => {
		const rejections: unknown[] = [];
		const onRej = (e: PromiseRejectionEvent) => rejections.push(e.reason);
		window.addEventListener('unhandledrejection', onRej);
		vi.mocked(loadSlider).mockRejectedValueOnce(
			new Error('Failed to fetch dynamically imported module')
		);
		await setup();
		await expect.poll(() => txt('[data-slider-failed]')).toBe(SLIDER_FAILED_TEXT);
		expect(q('[role="slider"]')).toBeNull();
		const box = document.getElementById('sens-rent') as HTMLInputElement;
		await userEvent.fill(box, '2100');
		await userEvent.tab();
		await expect
			.poll(() => txt('[data-lever="rent"] [data-lever-change]'))
			.toBe('+5% from the saved $2,000');
		await new Promise((r) => setTimeout(r, 50));
		window.removeEventListener('unhandledrejection', onRej);
		expect(rejections).toEqual([]);
	});

	describe('axe', () => {
		test('collapsed', async () => {
			const { result } = await setup({}, { open: false });
			expect(await axeViolations(result.container)).toEqual([]);
		});

		test('open at centre', async () => {
			const { result } = await openWithSliders();
			expect(await axeViolations(result.container)).toEqual([]);
		});

		test('open with a slider focused', async () => {
			const { result } = await openWithSliders();
			rentThumb().focus();
			expect(await axeViolations(result.container)).toEqual([]);
		});

		test('a lever disabled', async () => {
			const { result } = await openWithSliders({ patch: cash });
			expect(await axeViolations(result.container)).toEqual([]);
		});

		test('Undo line showing', async () => {
			const { result } = await openWithSliders();
			await nudgeRent(2);
			await userEvent.click(applyBtn());
			await expect.poll(() => q('[data-undo-status]')).not.toBeNull();
			expect(await axeViolations(result.container)).toEqual([]);
		});

		test('empty state', async () => {
			const { result } = await setup({ patch: (f) => (f.rent = '') });
			expect(await axeViolations(result.container)).toEqual([]);
		});
	});

	describe('narrow column with a five-digit cash flow', () => {
		const deals: [string, (f: AnalyzerForm) => void][] = [
			[
				'positive',
				(f) => {
					f.price = '100000';
					f.rent = '20000';
				}
			],
			[
				'negative',
				(f) => {
					f.price = '5000000';
					f.rent = '2000';
				}
			]
		];
		for (const [name, patch] of deals) {
			test(`no horizontal scroll, ${name}`, async () => {
				await openWithSliders({ patch, width: 295 });
				const cell = txt('[data-sens-row="cashFlow"] td') ?? '';
				expect(cell.replace(/[^0-9]/g, '').length).toBeGreaterThanOrEqual(5);
				const box = q('[data-harness-box]') as HTMLElement;
				expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
				expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
					document.documentElement.clientWidth
				);
			});
		}
	});
});

const SLIDER_FAILED_TEXT = 'The sliders could not load. The number boxes still work.';
