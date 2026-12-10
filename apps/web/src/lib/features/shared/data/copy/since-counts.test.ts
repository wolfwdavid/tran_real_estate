// Saved-search count line (23-UI-SPEC Surface 3, RENT-11) and where SavedSearchRow shows it.
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import SavedSearchRow from '../../listings/SavedSearchRow.svelte';
import { sinceCountsText } from './provenance';

describe('sinceCountsText', () => {
	test.each([
		[0, 0, null],
		[1, 0, 'Since your last visit: 1 price drop'],
		[3, 0, 'Since your last visit: 3 price drops'],
		[0, 1, 'Since your last visit: 1 shortlisted listing no longer listed'],
		[2, 1, 'Since your last visit: 2 price drops, 1 shortlisted listing no longer listed'],
		[1, 4, 'Since your last visit: 1 price drop, 4 shortlisted listings no longer listed'],
		[1200, 0, 'Since your last visit: 1,200 price drops']
	])('(%i, %i)', (drops, delisted, expected) => {
		expect(sinceCountsText(drops, delisted)).toBe(expected);
	});
});

describe('SavedSearchRow count line', () => {
	const props = {
		headingId: 'h',
		name: 'N',
		summary: 'S',
		newCount: 0,
		checkedAt: 1,
		source: 'rentcast' as 'rentcast' | 'sample',
		waiting: false,
		href: '/x',
		onRename: () => {},
		onDelete: async () => {}
	};
	const html = (p: Partial<typeof props> & { dropCount: number; delistedCount: number }) =>
		render(SavedSearchRow, { props: { ...props, ...p } }).body;

	test('renders the line for non-zero counts', () => {
		const h = html({ source: 'rentcast', dropCount: 2, delistedCount: 0 });
		expect(h).toContain('data-since-counts');
		expect(h).toContain('Since your last visit: 2 price drops');
	});
	test('renders nothing when both counts are zero', () => {
		expect(html({ source: 'rentcast', dropCount: 0, delistedCount: 0 })).not.toContain(
			'data-since-counts'
		);
	});
	test('renders nothing for sample searches even with counts', () => {
		expect(html({ source: 'sample', dropCount: 2, delistedCount: 1 })).not.toContain(
			'data-since-counts'
		);
	});
});
