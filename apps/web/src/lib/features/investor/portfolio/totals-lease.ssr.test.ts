// SSR checks for the two read-only portfolio panels: the six totals cells, the coverage line, and
// the lease rows with their empty messages. Figures are built through the real core math.
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import {
	defaultExpenseLines,
	leaseEnds,
	portfolioTotals,
	type OwnedMath,
	type OwnedUnitMath
} from '@tran/core/finance';
import LeaseEnds from './LeaseEnds.svelte';
import TotalsStrip from './TotalsStrip.svelte';

function html<P extends object>(component: Component<P>, props: P): string {
	return render(component, { props } as never).body.replace(/<!--[\s\S]*?-->/g, '');
}

const unit = (id: string, over: Partial<OwnedUnitMath> = {}): OwnedUnitMath => ({
	id,
	label: `Unit ${id}`,
	rentCents: 100_000,
	occupied: true,
	leaseEnd: null,
	...over
});

const expenses = defaultExpenseLines().filter((l) => l.kind !== 'vacancy');

const property = (over: Partial<OwnedMath> = {}): OwnedMath => ({
	units: [unit('1')],
	expenses,
	paymentCents: null,
	loanBalance: null,
	valueEstimate: null,
	...over
});

const strip = (items: OwnedMath[], sample = false) =>
	html(TotalsStrip, { totals: portfolioTotals(items), sample });

const cell = (out: string, key: string): string =>
	new RegExp(`<div[^>]*data-total="${key}"[^>]*>([\\s\\S]*?)</div>`).exec(out)?.[1] ?? '';

const text = (s: string) =>
	s
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

describe('TotalsStrip', () => {
	test('renders the six cells with their hooks', () => {
		const out = strip([property()]);
		for (const key of ['rent', 'expenses', 'cashFlow', 'occupancy', 'debt', 'equity']) {
			expect(out).toContain(`data-total="${key}"`);
		}
		expect(out).toContain('data-portfolio-totals');
		expect(out).toContain('Occupied units only');
		expect(out).toContain('After loan payments entered');
	});

	test('occupancy reads 7 of 8 units occupied (88%)', () => {
		const units = Array.from({ length: 8 }, (_, i) => unit(String(i + 1), { occupied: i < 7 }));
		expect(text(cell(strip([property({ units })]), 'occupancy'))).toBe(
			'Occupancy 7 of 8 units occupied (88%)'
		);
	});

	test('no loan balance and no value estimate show a dash, the sr-only words and the reason', () => {
		const out = strip([property()]);
		expect(text(cell(out, 'debt'))).toBe('Total debt — Not available No loan balances entered');
		expect(text(cell(out, 'equity'))).toBe('Equity — Not available No value estimates entered');
		expect(out).toContain('Equity covers 0 of 1 property; 1 has no value entered');
	});

	test('entered balances and values are summed and the coverage line counts them', () => {
		const out = strip([
			property({ loanBalance: { cents: 10_000_000 }, valueEstimate: { cents: 30_000_000 } }),
			property()
		]);
		expect(text(cell(out, 'debt'))).toContain('$100,000');
		expect(text(cell(out, 'equity'))).toContain('$200,000');
		expect(out).toContain('data-equity-coverage');
		expect(out).toContain('Equity covers 1 of 2 properties; 1 has no value entered');
	});

	test('a negative cash flow uses the true minus sign', () => {
		const out = strip([property({ paymentCents: 900_000 })]);
		expect(text(cell(out, 'cashFlow'))).toMatch(/Monthly cash flow −\$/);
		expect(out).not.toMatch(/data-total="cashFlow"[\s\S]*?-\$/);
	});

	test('the sample flag swaps the note', () => {
		expect(strip([property()], true)).toContain('Sample figures. These come from three invented');
		expect(strip([property()], false)).toContain('Totals come from the rents');
	});
});

const TODAY = '2026-12-16';
const leaseProps = (units: OwnedUnitMath[]) => [{ id: 'p1', name: 'Cedar Court', units }];

describe('LeaseEnds', () => {
	test('an ended row shows the words Ended and ended N days ago, with an aria-hidden icon', () => {
		const items = leaseEnds(leaseProps([unit('1', { leaseEnd: '2026-12-04' })]), TODAY);
		const out = html(LeaseEnds, { items, anyDatesEntered: true });
		expect(out).toContain('data-lease-row');
		expect(out).toContain('data-ended="true"');
		const t = text(out);
		expect(t).toContain('Ended');
		expect(t).toContain('4 Dec 2026 · ended 12 days ago');
		expect(out).toMatch(/<svg[^>]*aria-hidden="true"/);
	});

	test('a future row is not marked ended and has no badge', () => {
		const items = leaseEnds(leaseProps([unit('1', { leaseEnd: '2027-01-30' })]), TODAY);
		const out = html(LeaseEnds, { items, anyDatesEntered: true });
		expect(out).toContain('data-ended="false"');
		expect(out).toContain('30 Jan 2027 · ends in 45 days');
		expect(out).not.toContain('Ended');
	});

	test('rows keep the soonest-first order the core gives them', () => {
		const items = leaseEnds(
			leaseProps([
				unit('late', { leaseEnd: '2027-02-01' }),
				unit('soon', { leaseEnd: '2027-01-02' })
			]),
			TODAY
		);
		const out = html(LeaseEnds, { items, anyDatesEntered: true });
		expect(out.indexOf('Unit soon')).toBeLessThan(out.indexOf('Unit late'));
	});

	test('no dates entered at all shows the add-them message', () => {
		const out = html(LeaseEnds, { items: [], anyDatesEntered: false });
		expect(out).toContain('No lease end dates entered yet. Add them when you edit a property.');
		expect(out).not.toContain('data-lease-list');
	});

	test('dates entered but none in the window shows the none-in-window message', () => {
		const items = leaseEnds(leaseProps([unit('1', { leaseEnd: '2027-06-01' })]), TODAY);
		expect(items).toEqual([]);
		const out = html(LeaseEnds, { items, anyDatesEntered: true });
		expect(out).toContain('No lease ends in the next 90 days.');
	});
});
