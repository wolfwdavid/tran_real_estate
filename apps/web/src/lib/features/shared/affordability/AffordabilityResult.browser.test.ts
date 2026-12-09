// WR-06: when the lazy slider import fails, the rejection is caught (no unhandled rejection, also
// across later result changes) and the result and the paired number input still render. The
// mocker caches a failed module, so the once-per-lifetime guard itself cannot be counted here.
import { affordability } from '@tran/core/renter/affordability';
import { describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AffordabilityResult from './AffordabilityResult.svelte';

vi.mock('#lib/components/ui/slider/index.js', () => {
	throw new Error('Failed to fetch dynamically imported module');
});

const result = (income: number) => affordability({ income, period: 'month', debts: 0, savings: 0 });

describe('AffordabilityResult slider import failure (browser)', () => {
	test('a failed slider import is caught and the result still renders', async () => {
		const rejections: unknown[] = [];
		const onRejection = (e: PromiseRejectionEvent) => rejections.push(e.reason);
		window.addEventListener('unhandledrejection', onRejection);

		const { rerender } = await render(AffordabilityResult, {
			result: result(6000),
			debts: 0,
			savings: 0
		});
		await expect.element(page.getByRole('heading', { name: /^Rent that fits/ })).toBeVisible();
		for (const income of [6500, 7000, 7500]) {
			await rerender({ result: result(income), debts: 0, savings: 0 });
		}
		await expect
			.element(page.getByRole('spinbutton', { name: 'Try a rent amount a month' }))
			.toBeVisible();
		// Let any queued rejection event fire before asserting.
		await new Promise((r) => setTimeout(r, 50));
		window.removeEventListener('unhandledrejection', onRejection);

		expect(rejections).toEqual([]);
		expect(page.getByRole('slider').elements()).toHaveLength(0);
	});
});
