// SSR render of the saved-deal card: the Mark as owned link and the derived Owned tag (D-14, D-16).
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import { analyze, REFERENCE_CASES } from '@tran/core/finance';
import DealCard from './DealCard.svelte';
import type { DealRow } from './deals-view';
import type { DealRecord } from './schema';

const inputs = REFERENCE_CASES[0].inputs;
const row: DealRow = {
	record: {
		id: 'deal 1',
		name: 'Maple Duplex',
		address: '1 Maple St',
		updatedAt: '2026-12-01T00:00:00.000Z',
		inputs
	} as unknown as DealRecord,
	analysis: analyze(inputs)
};

function html(owned: boolean): string {
	const props = {
		row,
		now: Date.parse('2026-12-16T00:00:00Z'),
		selected: false,
		atCap: false,
		owned
	};
	return render(DealCard, { props: { ...props, ontoggle: () => {} } } as never).body.replace(
		/<!--[\s\S]*?-->/g,
		''
	);
}

describe('DealCard owned state', () => {
	test('not owned shows Mark as owned', () => {
		const out = html(false);
		expect(out).toMatch(
			/<a [^>]*href="[^"]*investor\/portfolio\/\?from=deal%201"[^>]*data-mark-owned/
		);
		expect(out).toContain('Mark as owned');
		expect(out).not.toContain('data-owned-tag');
		expect(out).toContain('Delete');
	});

	test('owned shows Owned tag and Marked as owned', () => {
		const out = html(true);
		expect(out).toContain('data-owned-tag');
		expect(out).toMatch(/>\s*Owned\s*</);
		expect(out).toMatch(/<a [^>]*href="[^"?]*investor\/portfolio\/"[^>]*data-mark-owned/);
		expect(out).toContain('Marked as owned');
		expect(out).not.toContain('?from=');
		expect(out).toContain('Delete');
	});
});
