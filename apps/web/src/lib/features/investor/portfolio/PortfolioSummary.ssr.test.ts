// SSR checks for the printed summary: row structure, escaping, dash twins, sample row, hidden mode.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { buildSampleProperties } from './fixtures/sample-portfolio';
import LeaseEnds from './LeaseEnds.svelte';
import PortfolioSummary from './PortfolioSummary.svelte';
import type { ViewProperty } from './portfolio-view';

const TODAY = '2026-12-21';

function html<P extends object>(component: Component<P>, props: P): string {
	return render(component, { props } as never).body.replace(/<!--[\s\S]*?-->/g, '');
}

const sampleProps: ViewProperty[] = buildSampleProperties(TODAY);
const summary = (properties: ViewProperty[], sample: boolean) =>
	html(PortfolioSummary, { properties, today: TODAY, sample });

describe('PortfolioSummary', () => {
	test('one row per property with caption, 7 column headers and row headers', () => {
		const out = summary(sampleProps, false);
		expect(out.match(/<tr[^>]*data-summary-row/g)).toHaveLength(3);
		expect(out).toContain('<caption');
		expect(out.match(/<th[^>]*scope="col"/g)).toHaveLength(7);
		expect(out.match(/<th[^>]*scope="row"/g)).toHaveLength(3);
	});

	test('names with angle brackets render escaped', () => {
		const evil: ViewProperty[] = [
			{ ...sampleProps[0]!, address: '<img src=x onerror=alert(1)>', name: 'x' }
		];
		const out = summary(evil, false);
		expect(out).not.toContain('<img');
		expect(out).toContain('&lt;img');
	});

	test('null loan and equity show an aria-hidden dash with a hidden twin', () => {
		const out = summary([sampleProps[1]!], false);
		expect(out).toContain(
			'<span aria-hidden="true">—</span><span class="sr-only">Not entered</span>'
		);
		expect(out).toContain('Needs a value estimate');
	});

	test('sample row is a td in thead for samples only', () => {
		const s = summary(sampleProps, true);
		expect(s.match(/data-summary-sample-row/g)).toHaveLength(1);
		const head = /<thead>([\s\S]*?)<\/thead>/.exec(s)?.[1] ?? '';
		expect(head).toMatch(/<tr[^>]*data-summary-sample-row[^>]*>\s*<td/);
		expect(summary(sampleProps, false)).not.toContain('data-summary-sample-row');
	});

	test('last entered shows for real rows only', () => {
		const real = [{ ...sampleProps[0]!, updatedAt: '2026-12-12T12:00:00' }];
		expect(summary(real, false)).toContain('Last entered 12 Dec 2026');
		expect(summary(sampleProps, true)).not.toContain('Last entered');
	});

	test('hidden mode is off on first render (no name or address removed)', () => {
		const out = summary(sampleProps, false);
		expect(out).toContain('418 Quillon Way');
		const box = /<input\b[^>]*\bid="hide-addresses"[^>]*>/.exec(out)?.[0] ?? '';
		expect(box).toContain('type="checkbox"');
		expect(box).not.toMatch(/\bchecked\b/);
	});

	test('the summary components never use {@html}', () => {
		for (const f of ['PortfolioSummary.svelte', 'LeaseEnds.svelte']) {
			expect(readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8'), f).not.toContain(
				'{@html'
			);
		}
	});
});

describe('LeaseEnds noDatesText', () => {
	test('custom text replaces the default only when passed', () => {
		const custom = html(LeaseEnds, {
			items: [],
			anyDatesEntered: false,
			noDatesText: 'Custom none.'
		});
		expect(custom).toContain('Custom none.');
		const dflt = html(LeaseEnds, { items: [], anyDatesEntered: false });
		expect(dflt).not.toContain('Custom none.');
		expect(dflt).toContain('data-lease-empty');
	});
});
