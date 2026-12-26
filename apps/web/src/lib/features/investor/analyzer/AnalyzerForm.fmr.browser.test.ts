// The HUD Fair Market Rent block inside the real investor AnalyzerForm (26-10, DATA-06, D-01..D-03).
// The harness (lib/testing) supplies a stub data runtime, so the keyless and keyed cases both run;
// the HUD loader is an in-memory stub except in the one case that proves the default is the real one.
// The real stylesheet, so axe target-size measures the classes the app ships (min-h-11).
import '../../../../app.css';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { FmrData } from '@tran/core/markets';
import { axeViolations } from '#lib/testing/axe.ts';
import AnalyzerFmrHarness from '#lib/testing/AnalyzerFmrHarness.svelte';

const HUD: FmrData = {
	fiscalYear: 2027,
	areas: [{ code: 'A1', name: 'Tulsa, OK HUD Metro FMR Area', rent: [800, 900, 1217, 1500, 1700] }],
	zips: { '74101': 0 },
	spanZips: [],
	// The area has no Small Area figures, so the block shows the metro figure with no safmr.json fetch.
	noSmall: [0]
};
const loader = () => vi.fn(() => Promise.resolve(HUD));

const state = (c: Element) => c.querySelector('[data-fmr]')?.getAttribute('data-fmr-state') ?? null;
const settle = (c: Element, want: string) => vi.waitFor(() => expect(state(c)).toBe(want));
const flat = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const address = () => page.getByLabelText('Address');
const bedrooms = () => page.getByLabelText('Bedrooms');

async function fill(addr: string, beds: string) {
	await address().fill(addr);
	await bedrooms().fill(beds);
}

describe('HUD block in the analyzer income area', () => {
	test('keyless live: a ZIP-tailed address and a bedroom count show the figure, with no autofill button', async () => {
		const fmrLoad = loader();
		const onspend = vi.fn();
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad, onspend });
		expect(state(container)).toBeNull();
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await settle(container, 'figure');
		expect(flat(container.querySelector('[data-fmr-line]'))).toBe(
			'HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month including utilities'
		);
		expect(page.getByRole('button', { name: /autofill/i }).elements()).toHaveLength(0);
		expect(onspend).not.toHaveBeenCalled();
		expect(fmrLoad).toHaveBeenCalledTimes(1);
	});

	test('with a key the block shows too, beside the rent autofill button (outside the source guard)', async () => {
		const { container } = await render(AnalyzerFmrHarness, {
			mode: 'live',
			keyed: true,
			fmrLoad: loader()
		});
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await settle(container, 'figure');
		await expect
			.element(page.getByRole('button', { name: /autofill rent estimate/i }))
			.toBeVisible();
	});

	test('sample mode reads the sample file, never the HUD loader', async () => {
		const fmrLoad = loader();
		const { container } = await render(AnalyzerFmrHarness, { mode: 'sample', fmrLoad });
		await fill('12 Fictional Ln, Harlow Springs, OK 74201', '2');
		await vi.waitFor(() => expect(state(container)).toBe('figure'));
		expect(container.querySelector('[data-fmr]')?.getAttribute('data-provenance')).toBe('sample');
		expect(fmrLoad).not.toHaveBeenCalled();
	});

	test.each([
		['no comma before the ZIP', '12 Fictional Ln Tulsa OK 74101', '2'],
		['a four-digit tail', '12 Fictional Ln, Tulsa, OK 7410', '2'],
		['a ZIP in the middle of the text', '74101 Fictional Ln, Tulsa, OK', '2'],
		['an empty bedrooms field', '12 Fictional Ln, Tulsa, OK 74101', ''],
		['bedrooms above 20', '12 Fictional Ln, Tulsa, OK 74101', '21']
	])('%s: no block, no rule, no gap element', async (_name, addr, beds) => {
		const fmrLoad = loader();
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad });
		await fill(addr, beds);
		expect(container.querySelector('[data-fmr]')).toBeNull();
		expect(container.querySelector('.border-t.pt-6')).toBeNull();
		expect(fmrLoad).not.toHaveBeenCalled();
	});

	test('the block appears while typing and goes away when the ZIP is edited off the end', async () => {
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad: loader() });
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await settle(container, 'figure');
		await address().fill('12 Fictional Ln, Tulsa, OK 7410');
		expect(container.querySelector('[data-fmr]')).toBeNull();
	});

	test('bedrooms 5 shows the over line without calling the loader', async () => {
		const fmrLoad = loader();
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad });
		await fill('12 Fictional Ln, Tulsa, OK 74101', '5');
		await settle(container, 'over');
		expect(fmrLoad).not.toHaveBeenCalled();
	});

	test('typing the address never moves focus, and the block writes no field and offers no button', async () => {
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad: loader() });
		await bedrooms().fill('2');
		const values = () =>
			[...container.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map(
				(el) => [el.id, el.value]
			);
		const before = values();
		await address().click();
		await userEvent.keyboard('12 Fictional Ln, Tulsa, OK 74101');
		await settle(container, 'figure');
		expect(document.activeElement).toBe(container.querySelector('#address'));
		const after = values();
		const changed = after.filter(([id, v], i) => before[i][0] !== id || before[i][1] !== v);
		expect(changed).toEqual([['address', '12 Fictional Ln, Tulsa, OK 74101']]);
		// The past-years toggle (Phase 30) is the block's only control; it writes no field.
		expect(
			container.querySelectorAll(
				'[data-fmr] button:not([data-fmr-history-toggle]), [data-fmr] input'
			)
		).toHaveLength(0);
	});

	test('the heading is a labelled paragraph in a named group, never an h3', async () => {
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad: loader() });
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await settle(container, 'figure');
		const group = container.querySelector('[data-fmr]')!;
		expect(group.getAttribute('role')).toBe('group');
		const heading = group.querySelector('#fmr-heading')!;
		expect(heading.tagName).toBe('P');
		expect(group.querySelector('h3')).toBeNull();
		await expect
			.element(page.getByRole('group', { name: heading.textContent!.trim() }))
			.toBeVisible();
	});

	test('axe is clean for the figure and with the note open', async () => {
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live', fmrLoad: loader() });
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await settle(container, 'figure');
		const group = container.querySelector('[data-fmr]')!;
		expect(await axeViolations(group)).toEqual([]);
		group.querySelector<HTMLDetailsElement>('[data-fmr-note]')!.open = true;
		expect(await axeViolations(group)).toEqual([]);
	});

	test('without fmrLoad the real loader requests the same-origin data file', async () => {
		const fetchSpy = vi.fn(() => Promise.reject(new Error('stub: no network')));
		globalThis.fetch = fetchSpy as unknown as typeof fetch;
		const { container } = await render(AnalyzerFmrHarness, { mode: 'live' });
		await fill('12 Fictional Ln, Tulsa, OK 74101', '2');
		await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
		expect(String((fetchSpy.mock.calls[0] as unknown[])[0])).toMatch(/data\/hud-fmr\/fmr\.json$/);
		await settle(container, 'unknown');
	});
});
