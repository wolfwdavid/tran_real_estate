// Real-browser checks for one what-if lever: the paired slider and number box, commit on blur or Enter,
// the pull-back and not-a-number notes, the disabled and failed-slider states, and axe.
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { LeverName } from '@tran/core/finance';
import { axeViolations } from '#lib/testing/axe.ts';
import type { AnalyzerForm } from './form-model';
import Harness from './testing/SensitivityLeverHarness.svelte';

async function setup(
	lever: LeverName = 'rent',
	extra: { loadSlider?: boolean; patch?: (f: AnalyzerForm) => void } = {}
) {
	const result = await render(Harness, { props: { lever, ...extra } });
	if (extra.loadSlider !== false && !extra.patch) {
		await expect
			.element(page.getByRole('slider', { name: `What-if ${lever}` }))
			.toBeInTheDocument();
	}
	const box = () => document.getElementById(`sens-${lever}`) as HTMLInputElement;
	const q = (sel: string) => document.querySelector(sel);
	return { container: result.container, box, q };
}

describe('SensitivityLever in a browser', () => {
	test('number box shows the actual value and the change label', async () => {
		const { box, q } = await setup();
		const thumb = page.getByRole('slider', { name: 'What-if rent' });
		thumb.element().focus();
		for (let i = 0; i < 3; i++) await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => box().value).toBe('2,060');
		expect(q('[data-lever-change]')?.textContent?.trim()).toBe('+3% from the saved $2,000');
		await expect
			.element(thumb)
			.toHaveAttribute('aria-valuetext', '$2,060 a month, 3% above the saved rent');
	});

	test('typed value is used exactly on blur', async () => {
		const { box } = await setup();
		await userEvent.fill(box(), '1950.37');
		await userEvent.tab();
		await expect.poll(() => box().value).toBe('1,950.37');
		await expect
			.element(page.getByRole('slider', { name: 'What-if rent' }))
			.toHaveAttribute('aria-valuenow', '-2');
	});

	test('Enter commits and keeps focus in the box', async () => {
		const { box, q } = await setup();
		await userEvent.fill(box(), '1,980');
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => q('[data-lever-change]')?.textContent?.trim())
			.toBe('−1% from the saved $2,000');
		expect(document.activeElement).toBe(box());
		expect(box().value).toBe('1,980');
	});

	test('typed exact value survives the slider syncing the same index', async () => {
		const { box } = await setup();
		await userEvent.fill(box(), '1950.37');
		await userEvent.tab();
		await expect.poll(() => box().value).toBe('1,950.37');
		const thumb = page.getByRole('slider', { name: 'What-if rent' }).element() as HTMLElement;
		thumb.focus();
		await userEvent.tab();
		expect(box().value).toBe('1,950.37');
	});

	test('out of range is pulled back with the note', async () => {
		const { box, q } = await setup();
		await userEvent.fill(box(), '99999');
		await userEvent.tab();
		await expect.poll(() => box().value).toBe('2,400');
		expect(q('[data-lever-note]')?.textContent?.trim()).toBe(
			'Outside the slider range, so it was set to $2,400.'
		);
	});

	test('unusable entry keeps the value and shows the not-a-number note', async () => {
		const { box, q } = await setup();
		await userEvent.fill(box(), 'abc');
		await userEvent.tab();
		await expect.poll(() => box().value).toBe('2,000');
		expect(q('[data-lever-note]')?.textContent?.trim()).toBe(
			'Not a number, so it stayed at $2,000.'
		);
	});

	test('disabled rate on a cash deal shows the reason and a disabled slider', async () => {
		const { q } = await setup('rate', {
			patch: (f) => {
				f.financing = 'cash';
			}
		});
		await expect.element(page.getByRole('slider', { name: 'What-if rate' })).toBeInTheDocument();
		expect(q('[data-lever-reason]')?.textContent?.trim()).toBe(
			'All-cash deal, so there is no rate to test.'
		);
		expect(document.getElementById('sens-rate')).toBeNull();
		expect(q('[data-lever-change]')).toBeNull();
		const thumb = page.getByRole('slider', { name: 'What-if rate' });
		await expect.element(thumb).toHaveAttribute('aria-valuetext', 'Not available');
		await expect.element(thumb).toHaveAttribute('aria-describedby', 'sens-rate-reason');
		expect((thumb.element() as HTMLElement).tabIndex).toBe(-1);
	});

	test('an invalid vacancy field disables the vacancy lever with a reason', async () => {
		const { q } = await setup('vacancy', {
			patch: (f) => {
				f.expenses.find((l) => l.kind === 'vacancy')!.amount = 'abc';
			}
		});
		const thumb = page.getByRole('slider', { name: 'What-if vacancy' });
		await expect.element(thumb).toHaveAttribute('aria-valuetext', 'Not available');
		expect(q('[data-lever-reason]')?.textContent?.trim()).toBe(
			'Not available until the marked fields in the deal form are fixed.'
		);
		expect(document.getElementById('sens-vacancy')).toBeNull();
	});

	test('failed slider leaves the number box working', async () => {
		const { box, q } = await setup('rent', { loadSlider: false });
		await expect.poll(() => q('[role="slider"]')).toBeNull();
		expect(q('#sens-rent-help')?.textContent?.startsWith('Range:')).toBe(true);
		await userEvent.fill(box(), '2100');
		await userEvent.tab();
		await expect
			.poll(() => q('[data-lever-change]')?.textContent?.trim())
			.toBe('+5% from the saved $2,000');
	});

	test('axe clean with the slider focused and with a disabled lever', async () => {
		const first = await setup();
		(page.getByRole('slider', { name: 'What-if rent' }).element() as HTMLElement).focus();
		expect(await axeViolations(first.container)).toEqual([]);
		const second = await setup('rate', {
			patch: (f) => {
				f.financing = 'cash';
			}
		});
		await expect.element(page.getByRole('slider', { name: 'What-if rate' })).toBeInTheDocument();
		expect(await axeViolations(second.container)).toEqual([]);
	});
});
