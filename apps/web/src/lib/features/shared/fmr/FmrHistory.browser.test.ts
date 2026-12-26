// FmrHistory in real Chromium (30-02, DATA-12): the four panel states from injected loaders.
// The real stylesheet, so axe target-size measures the classes the app ships (min-h-11).
import '../../../../app.css';
import { describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { HistoryData } from '@tran/core/markets';
import { axeViolations } from '#lib/testing/axe.ts';
import FmrHistory from './FmrHistory.svelte';

// One area A1, FY2023..FY2027; FY2024 is a gap (all-zero tuple).
const HIST: HistoryData = {
	fiscalYear: 2027,
	years: [2023, 2024, 2025, 2026, 2027],
	codes: ['A1'],
	rents: [
		700, 800, 1000, 1300, 1500, 0, 0, 0, 0, 0, 750, 850, 1050, 1350, 1550, 800, 900, 1100, 1400,
		1600, 850, 950, 1217, 1450, 1650
	]
};
const base = { areaCode: 'A1', areaName: 'Tulsa, OK HUD Metro FMR Area', fiscalYear: 2027 };
const state = (c: Element) =>
	c.querySelector('[data-fmr-history-state]')?.getAttribute('data-fmr-history-state') ?? null;
const settle = (c: Element, want: string) => vi.waitFor(() => expect(state(c)).toBe(want));
const loader = (d: HistoryData | null) => vi.fn(() => Promise.resolve(d));

describe('FmrHistory', () => {
	test('table: caption, headers, newest first, dollar cells', async () => {
		const { container } = await render(FmrHistory, { ...base, column: 2, load: loader(HIST) });
		await settle(container, 'table');
		const cap = container.querySelector('caption')!.textContent!;
		expect(cap).toContain('Tulsa, OK HUD Metro FMR Area');
		expect(cap).toContain('area-wide');
		const heads = [...container.querySelectorAll('thead th')].map((h) =>
			h.textContent!.replace(' (selected size)', '').trim()
		);
		expect(heads).toEqual([
			'Fiscal year',
			'Studio',
			'1 bedroom',
			'2 bedrooms',
			'3 bedrooms',
			'4 bedrooms'
		]);
		const rows = [...container.querySelectorAll('tbody tr')];
		expect(rows.map((r) => r.querySelector('th')!.textContent!.trim())).toEqual([
			'FY2027',
			'FY2026',
			'FY2025',
			'FY2024',
			'FY2023'
		]);
		expect(rows[0]!.textContent).toContain('$1,217');
		expect(container.querySelector('[data-fmr-history-state]')?.getAttribute('role')).toBe(
			'region'
		);
	});

	test('a gap year keeps its row as one Not comparable cell, and the note shows once', async () => {
		const { container } = await render(FmrHistory, { ...base, column: 2, load: loader(HIST) });
		await settle(container, 'table');
		const cells = container.querySelectorAll('td[colspan="5"]');
		expect(cells).toHaveLength(1);
		expect(cells[0]!.textContent!.trim()).toBe('Not comparable');
		expect(container.querySelectorAll('[data-fmr-history-gap]')).toHaveLength(1);
		expect(container.textContent).not.toMatch(/\$0\b/);
	});

	test('no gap, no note', async () => {
		const nogap = { ...HIST, years: [2027], rents: [850, 950, 1217, 1450, 1650] };
		const { container } = await render(FmrHistory, { ...base, column: 2, load: loader(nogap) });
		await settle(container, 'table');
		expect(container.querySelector('[data-fmr-history-gap]')).toBeNull();
	});

	test('the selected column is marked beyond colour; null marks none', async () => {
		const { container } = await render(FmrHistory, { ...base, column: 2, load: loader(HIST) });
		await settle(container, 'table');
		const heads = [...container.querySelectorAll('thead th')];
		expect(heads[3]!.querySelector('.sr-only')?.textContent).toBe(' (selected size)');
		expect(heads[3]!.className).toContain('border-foreground');
		expect(heads[3]!.className).toContain('font-semibold');
		const sel = container.querySelectorAll('tbody tr:first-child td')[2]!;
		expect(sel.className).toContain('bg-surface');

		const none = await render(FmrHistory, { ...base, column: null, load: loader(HIST) });
		await settle(none.container, 'table');
		expect(none.container.querySelector('.sr-only')).toBeNull();
		expect(none.container.querySelector('thead .border-foreground')).toBeNull();
	});

	test('a failed load shows the failed line; Try again reloads and returns to loading', async () => {
		let resolveSecond!: (d: HistoryData | null) => void;
		const load = vi
			.fn<() => Promise<HistoryData | null>>()
			.mockResolvedValueOnce(null)
			.mockReturnValueOnce(new Promise((r) => (resolveSecond = r)));
		const { container } = await render(FmrHistory, { ...base, column: 2, load });
		await settle(container, 'failed');
		expect(container.textContent).toContain('The past years could not be loaded.');
		const retry = [...container.querySelectorAll('button')].find(
			(b) => b.textContent!.trim() === 'Try again'
		)!;
		retry.click();
		await settle(container, 'loading');
		expect(load).toHaveBeenCalledTimes(2);
		expect(document.activeElement).toBe(container.querySelector('[data-fmr-history-state]'));
		resolveSecond(HIST);
		await settle(container, 'table');
	});

	test.each([
		['another fiscal year', { ...HIST, fiscalYear: 2026, years: [2026] }, 'A1'],
		['an unknown area', HIST, 'ZZ']
	] as const)('%s gives the empty line, never a table', async (_n, data, code) => {
		const { container } = await render(FmrHistory, {
			...base,
			areaCode: code,
			column: 2,
			load: loader({ ...data, rents: data === HIST ? HIST.rents : [1, 2, 3, 4, 5] })
		});
		await settle(container, 'empty');
		expect(container.querySelector('table')).toBeNull();
		expect(container.textContent).toContain('No past years on file for this area.');
	});

	test('panel text has no comparison, judgment or trend wording; axe clean', async () => {
		const { container } = await render(FmrHistory, { ...base, column: 2, load: loader(HIST) });
		await settle(container, 'table');
		const text = container.textContent!;
		expect(text).not.toMatch(/%|\b(above|below|higher|lower|more than|less than)\b/i);
		expect(text).not.toMatch(/\b(overpriced|underpriced|deal|appraisal|value|bargain)\b/i);
		expect(text).not.toMatch(/trend|forecast|change|growth|rise|fall|increase|decrease|chart/i);
		expect(await axeViolations(container)).toEqual([]);
	});
});
