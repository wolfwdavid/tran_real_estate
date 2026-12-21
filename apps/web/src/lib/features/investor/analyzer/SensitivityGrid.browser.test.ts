// Real-browser checks for the rate and rent grid (28-UI-SPEC "Surface 1", INV-15/16): a static table,
// headers with real values, the saved row/column/cell by identity, flags as icon plus words, the metric
// picker, dropped rows and the metric-not-available note. No CSS is loaded, so only structure is asserted.
import { describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { announcementSequence, announcerMessage } from '#lib/components/a11y/announcer.svelte.js';
import { analyze, REFERENCE_CASES, type DealInputs } from '@tran/core/finance';
import { usd } from '@tran/core/format';
import SensitivityGrid from './SensitivityGrid.svelte';

const ref = (id: string) => REFERENCE_CASES.find((c) => c.id === id)!.inputs;
const A = ref('A');
const NEGATIVE = ref('D');
const withRate = (d: DealInputs, annualRatePct: number): DealInputs => ({
	...d,
	financing: { kind: 'mortgage', downBps: 2000, termYears: 30, annualRatePct }
});
// Nothing down, nothing at closing: cash invested is $0, so cash-on-cash has no figure.
const NO_CASH: DealInputs = {
	...A,
	closing: { unit: 'usd', cents: 0 },
	financing: { kind: 'mortgage', downBps: 0, termYears: 30, annualRatePct: 6.5 }
};

const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const radio = (value: string) => q(`input[name="grid-metric"][value="${value}"]`)!;

async function show(inputs: DealInputs) {
	await render(SensitivityGrid, { props: { inputs } });
}

describe('structure', () => {
	test('9 by 9 table with a caption, scoped headers and a three-option picker', async () => {
		await show(A);
		expect(text(q('caption'))).toBe('Monthly cash flow at each interest rate and monthly rent');
		const cols = all('thead th[scope="col"]');
		expect(cols).toHaveLength(10); // corner plus 9 rents
		expect(text(cols[0])).toBe('Rate');
		expect(all('tbody th[scope="row"]')).toHaveLength(9);
		expect(all('tbody td')).toHaveLength(81);
		const radios = all('input[name="grid-metric"]') as HTMLInputElement[];
		expect(radios.map((r) => r.value)).toEqual(['cashFlow', 'coc', 'dscr']);
		expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
		expect(text(q('[data-grid-metric]'))).not.toMatch(/cap rate/i);
	});

	test('the saved row, column and cell are marked and the cell matches the Results figure', async () => {
		await show(A);
		expect(text(q('[data-grid-saved-row] th'))).toContain('saved');
		expect(text(q('[data-grid-saved-col]'))).toContain('saved');
		const cell = q('[data-grid-saved-cell]')!;
		expect(text(cell)).toContain('Saved');
		expect(text(cell.querySelector('[data-grid-figure]'))).toBe(usd(analyze(A).cashFlowMonthly!));
		// Marked rows and columns carry the word once, nobody else does.
		expect(all('thead th').filter((h) => /saved/.test(text(h)))).toHaveLength(1);
	});
});

describe('picker', () => {
	test('changing the figure changes the caption and figures and announces once', async () => {
		await show(A);
		const before = text(q('[data-grid-saved-cell]'));
		const seq = announcementSequence();
		await userEvent.click(radio('dscr'));
		expect(text(q('caption'))).toBe('DSCR at each interest rate and monthly rent');
		expect(text(q('[data-grid-saved-cell]'))).not.toBe(before);
		expect(announcementSequence()).toBe(seq + 1);
		await expect.poll(announcerMessage).toBe('Grid now shows DSCR.');
		await userEvent.click(radio('coc'));
		expect(text(q('caption'))).toBe('Cash-on-cash at each interest rate and monthly rent');
		expect(text(q('[data-grid-saved-cell] [data-grid-figure]'))).toMatch(/%$/);
		expect(all('tbody td')).toHaveLength(81);
	});

	test('the scroll region is the only tab stop inside the table', async () => {
		await show(A);
		expect(all('[data-grid-table] [tabindex]')).toHaveLength(0);
		expect(all('[data-grid-region]')).toHaveLength(1);
		expect(q('[data-grid-region]')!.getAttribute('tabindex')).toBe('0');
	});
});

describe('static table', () => {
	test('no grid role, no cell tabindex, clicking a cell changes nothing', async () => {
		await show(A);
		expect(q('[role="grid"]')).toBeNull();
		expect(all('td[tabindex], th[tabindex]')).toHaveLength(0);
		const before = document.body.innerHTML;
		await userEvent.click(all('tbody td')[10]);
		expect(document.body.innerHTML).toBe(before);
	});
});

describe('flags', () => {
	test('a cash flow below zero shows an icon and the words; cash-on-cash shows none', async () => {
		await show(NEGATIVE);
		const flags = all('[data-grid-flag]');
		expect(flags.length).toBeGreaterThan(0);
		for (const f of flags) {
			expect(text(f)).toBe('below $0');
			expect(f.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		}
		expect(text(q('[data-grid-footnote]'))).toContain('"below $0"');
		await userEvent.click(radio('coc'));
		expect(all('[data-grid-flag]')).toHaveLength(0);
		expect(q('[data-grid-footnote]')).toBeNull();
		await userEvent.click(radio('dscr'));
		expect(all('[data-grid-flag]').every((f) => text(f) === 'below 1.0')).toBe(true);
	});
});

describe('dropped rows', () => {
	test('a 1.0 percent rate drops rows, says why, and the saved row is found by identity', async () => {
		await show(withRate(A, 1));
		expect(text(q('[data-grid-dropped]'))).toBe(
			'Rates below 0% are left out, so this grid has 7 rate rows and the saved deal is not in the middle.'
		);
		const rows = all('tbody tr');
		expect(rows).toHaveLength(7);
		const savedIndex = rows.findIndex((r) => r.hasAttribute('data-grid-saved-row'));
		expect(savedIndex).toBe(2);
		expect(text(rows[savedIndex].querySelector('th'))).toContain('1%');
		expect(all('[data-grid-saved-cell]')).toHaveLength(1);
	});

	test('a full grid has no dropped note', async () => {
		await show(A);
		expect(q('[data-grid-dropped]')).toBeNull();
	});
});

describe('metric not available', () => {
	test('replaces the table, keeps the picker', async () => {
		await show(NO_CASH);
		await userEvent.click(radio('coc'));
		expect(text(q('[data-grid-metric-unavailable]'))).toBe(
			'Cash-on-cash is not available for this deal: no cash invested.'
		);
		expect(q('[data-grid-table]')).toBeNull();
		expect(q('[data-grid-metric]')).not.toBeNull();
		await userEvent.click(radio('cashFlow'));
		expect(q('[data-grid-table]')).not.toBeNull();
	});
});

describe('unavailable deal', () => {
	test('an all-cash deal shows the not-available note and no picker', async () => {
		await show(ref('B'));
		expect(text(q('[data-grid-gate="unavailable"]'))).toBe(
			'The grid is not available for this deal. All-cash deal, so there is no rate to test.'
		);
		expect(q('[data-grid-table]')).toBeNull();
	});
});

describe('wording', () => {
	test.each([
		['A', A],
		['D', NEGATIVE]
	] as const)('no ranking words in deal %s on any figure', async (_id, deal) => {
		await show(deal);
		for (const m of ['cashFlow', 'coc', 'dscr']) {
			await userEvent.click(radio(m));
			expect(document.body.textContent).not.toMatch(/best|worst|rank|highest|lowest/i);
		}
	});
});
