// WR-05: the behavioural half of the loadOnce pin. The source pin (AffordabilityResult.loadonce-pin.test.ts)
// cannot tell a working wiring from a no-op one, so this mounts the real component with the real
// lazy slider chunk and requires the slider to actually appear once a result exists, and not before.
// (The once-only count cannot be observed here: the module loader caches the chunk either way.)
import { affordability } from '@tran/core/renter/affordability';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AffordabilityResult from './AffordabilityResult.svelte';

const result = (income: number) => affordability({ income, period: 'month', debts: 0, savings: 0 });

describe('AffordabilityResult slider wiring (browser)', () => {
	test('the lazy slider mounts once a result exists', async () => {
		await render(AffordabilityResult, { result: result(6000), debts: 0, savings: 0 });
		await expect
			.element(page.getByRole('slider', { name: 'Try a rent amount' }))
			.toBeInTheDocument();
	});

	test('no slider before a result, then it mounts when one arrives', async () => {
		const { rerender } = await render(AffordabilityResult, {
			result: null,
			debts: 0,
			savings: 0
		});
		await new Promise((r) => setTimeout(r, 50));
		expect(page.getByRole('slider', { name: 'Try a rent amount' }).elements()).toHaveLength(0);
		await rerender({ result: result(6000), debts: 0, savings: 0 });
		await expect
			.element(page.getByRole('slider', { name: 'Try a rent amount' }))
			.toBeInTheDocument();
	});
});
