// SSR checks for the property card and the portfolio body, built through the real view-model and
// core math. Text is compared after stripping tags and hydration comments.
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { defaultExpenseLines } from '@tran/core/finance';
import PortfolioView from './PortfolioView.svelte';
import PropertyCard from './PropertyCard.svelte';
import { buildPortfolioView, type ViewProperty } from './portfolio-view';
import type { OwnedExpenseLine, OwnedUnit } from './schema';

const TODAY = '2026-12-16';

function html<P extends object>(component: Component<P>, props: P): string {
	return render(component, { props } as never).body.replace(/<!--[\s\S]*?-->/g, '');
}

const text = (s: string) =>
	s
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

const lines = (tax: number | null, insurance: number | null): OwnedExpenseLine[] =>
	defaultExpenseLines()
		.filter((l): l is OwnedExpenseLine => l.kind !== 'vacancy')
		.map((l) => {
			if (l.kind === 'tax' && l.unit === 'usd') return { ...l, cents: tax };
			if (l.kind === 'insurance' && l.unit === 'usd') return { ...l, cents: insurance };
			return l;
		});

const unit = (n: number, over: Partial<OwnedUnit> = {}): OwnedUnit => ({
	id: `u${n}`,
	label: `Unit ${n}`,
	rentCents: 130_000,
	occupied: true,
	leaseEnd: null,
	...over
});

const prop = (over: Partial<ViewProperty> = {}): ViewProperty => ({
	id: 'p1',
	name: 'Test House',
	address: '',
	propertyType: null,
	units: [unit(1)],
	expenses: lines(30_000, 10_000),
	paymentCents: 90_000,
	loanBalance: { cents: 20_000_000, enteredOn: '2026-12-01' },
	valueEstimate: { cents: 30_000_000, enteredOn: '2026-12-12' },
	notes: '',
	...over
});

const card = (p: ViewProperty, sample = false) =>
	html(PropertyCard, { view: buildPortfolioView([p], TODAY).cards[0]!, sample });

const metric = (out: string, key: string): string =>
	new RegExp(`<div[^>]*data-metric="${key}"[^>]*>([\\s\\S]*?)</div>`).exec(out)?.[1] ?? '';

describe('PropertyCard', () => {
	test('hooks, heading and the eight metrics in order', () => {
		const out = card(prop());
		expect(out).toContain('data-property-card="p1"');
		expect(out).toContain('aria-labelledby="property-p1-name"');
		expect(out).toMatch(/<h3 id="property-p1-name" tabindex="-1"/);
		const keys = [...out.matchAll(/data-metric="(\w+)"/g)].map((m) => m[1]);
		expect(keys).toEqual([
			'rent',
			'expenses',
			'cashFlow',
			'capRate',
			'dscr',
			'value',
			'balance',
			'equity'
		]);
	});

	test('never shows cash-on-cash', () => {
		expect(card(prop()).toLowerCase()).not.toContain('cash-on-cash');
	});

	test('occupancy line reads 7 of 8 units occupied (88%)', () => {
		const units = Array.from({ length: 8 }, (_, i) => unit(i + 1, { occupied: i < 7 }));
		expect(
			text(/<p[^>]*data-occupancy[^>]*>[\s\S]*?<\/p>/.exec(card(prop({ units })))?.[0] ?? '')
		).toBe('7 of 8 units occupied (88%)');
	});

	test('value and balance show their entered dates', () => {
		const out = card(prop());
		expect(text(metric(out, 'value'))).toBe('Your value estimate $300,000 entered 12 Dec 2026');
		expect(text(metric(out, 'balance'))).toContain('entered 1 Dec 2026');
	});

	test('no value estimate: cap rate and equity say what they need, value says Not entered', () => {
		const out = card(prop({ valueEstimate: null }));
		expect(text(metric(out, 'capRate'))).toBe('Cap rate — Not available Needs a value estimate');
		expect(text(metric(out, 'equity'))).toBe('Equity — Not available Needs a value estimate');
		expect(text(metric(out, 'value'))).toBe('Your value estimate — Not available Not entered');
	});

	test('no loan balance: balance is Not entered, equity equals the value, and the note shows', () => {
		const out = card(prop({ loanBalance: null }));
		expect(text(metric(out, 'balance'))).toContain('Not entered');
		expect(text(metric(out, 'equity'))).toContain('$300,000');
		expect(out).toContain('data-card-note="no-balance"');
		expect(out).toContain('No loan balance entered');
	});

	test('no payment: the DSCR cell is omitted and a note says why', () => {
		const out = card(prop({ paymentCents: null }));
		expect(out).not.toContain('data-metric="dscr"');
		expect(out).toContain('data-card-note="no-payment"');
	});

	test('units details is collapsed and counts the units; vacant and ended rows say so in words', () => {
		const out = card(
			prop({
				units: [unit(1), unit(2, { occupied: false }), unit(3, { leaseEnd: '2026-12-12' })]
			})
		);
		const details = /<details[^>]*data-units[^>]*>/.exec(out)?.[0] ?? '';
		expect(details).not.toContain(' open');
		expect(out).toContain('Units (3)');
		expect(out).toMatch(/Vacant/);
		expect(out).toMatch(/Ended/);
		expect(out).toContain('$1,300 listed, earns $0 now');
		expect(out).toContain('Occupied · lease ended 12 Dec 2026');
		expect(out).toContain('Occupied · no lease end entered');
	});

	test('sample card: sample hooks and sentence, no Edit and no Remove', () => {
		const out = card(prop(), true);
		expect(out).toContain('data-provenance="sample"');
		expect(out).toContain('Sample property with invented figures. Not saved.');
		expect(out).not.toContain('Edit property');
		expect(out).not.toContain('Remove');
		expect(out).not.toContain('Updated');
	});

	test('real card: Edit property and Remove with the property name for screen readers', () => {
		const out = card(prop({ updatedAt: '2026-12-15T10:00:00.000Z' }));
		expect(out).not.toContain('data-provenance="sample"');
		expect(out).toContain('Edit property');
		expect(text(out)).toContain('Remove Test House');
		expect(out).toContain('Updated');
	});

	test('the remove dialog body does not say it cannot be undone', () => {
		expect(card(prop()).toLowerCase()).not.toMatch(/can(no|')t be undone/);
	});

	test('notes details appears only when notes exist, and the text is escaped', () => {
		expect(card(prop())).not.toContain('data-notes');
		const out = card(prop({ notes: 'roof <b>x</b> done' }));
		expect(out).toContain('data-notes');
		expect(out).toContain('roof &lt;b>x&lt;/b> done');
		expect(out).not.toContain('<b>x</b>');
	});

	test('names and addresses are escaped', () => {
		const out = card(prop({ name: '<i>n</i>', address: '<u>a</u>' }));
		expect(out).not.toContain('<i>n</i>');
		expect(out).not.toContain('<u>a</u>');
	});
});

describe('PortfolioView', () => {
	const noop = async () => {};
	const props = (properties: ViewProperty[], sample: boolean) => ({
		properties,
		sample,
		today: TODAY,
		onadd: () => {},
		onedit: () => {},
		onremoving: () => {},
		onremove: noop,
		ondeletefailed: () => {}
	});
	const three = [prop({ id: 'a' }), prop({ id: 'b' }), prop({ id: 'c' })];

	test('empty state', () => {
		const out = html(PortfolioView, props([], false));
		expect(out).toContain('data-portfolio-empty');
		expect(text(out)).toContain('No properties yet');
		expect(out).toContain('Add property');
		expect(text(out)).toContain('Go to saved deals');
		expect(out).not.toContain('data-portfolio-totals');
		expect(out).not.toContain('data-lease-ends');
		expect(out).not.toContain('data-property-card');
	});

	test('sample state', () => {
		const out = html(PortfolioView, props(three, true));
		expect(out).toContain('data-sample-banner');
		expect(text(out)).toContain('These are three invented properties');
		expect(out).toContain('Sample figures. These come from three invented properties');
		expect(out).toContain('data-portfolio-totals');
		expect(out).toContain('data-lease-ends');
		expect(out.match(/data-property-card=/g)).toHaveLength(3);
		expect(out).toContain('<h2 class="sr-only">Your properties</h2>');
		expect(out).not.toContain('Edit property');
		expect(out).not.toMatch(/>\s*Remove\b/);
	});

	test('real state', () => {
		const out = html(PortfolioView, props(three, false));
		expect(out).not.toContain('data-sample-banner');
		expect(out).toContain('data-portfolio-totals');
		expect(out).toContain('data-lease-ends');
		expect(out).toContain('<h2 class="sr-only">Your properties</h2>');
		expect(out).toContain('data-portfolio-list');
		expect(out.match(/<li class="min-w-0">/g)).toHaveLength(3);
		expect([...out.matchAll(/data-property-card="(\w+)"/g)].map((m) => m[1])).toEqual([
			'a',
			'b',
			'c'
		]);
		expect(out.match(/Edit property/g)).toHaveLength(3);
		expect(out.match(/data-alert-dialog-trigger/g)).toHaveLength(3);
		expect(out).toContain('Not investment, legal, or tax advice');
	});
});
