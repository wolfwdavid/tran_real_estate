// SSR tests for the two renter price badges (23-UI-SPEC surfaces 1 and 2).
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import DelistedBadge from './DelistedBadge.svelte';
import PriceDropBadge from './PriceDropBadge.svelte';

const outputs: string[] = [];
const HEDGE = 'It may have been rented or withdrawn.';
const NOW = new Date('2026-12-10T12:00:00Z');
const FETCHED = Date.UTC(2026, 11, 2, 12);
const RENTCAST = { source: 'rentcast' as const, fetchedAt: FETCHED };
const SAMPLE = { source: 'sample' as const, fetchedAt: FETCHED };
const DROP = { from: 1500, to: 1425, amount: 75, percent: 5, on: '2026-11-28' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function html(component: Component<any>, props: Record<string, unknown>): string {
	const r = render(component, { props });
	const out = r.body + r.head;
	outputs.push(out);
	return out;
}
const text = (h: string) =>
	h
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<\/?time[^>]*>/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

describe('PriceDropBadge', () => {
	test('RentCast row carries the as-of date', () => {
		const h = html(PriceDropBadge, { drop: DROP, provenance: RENTCAST });
		expect(h).toContain('data-price-drop');
		expect(h).toContain('<time datetime="2026-11-28">Nov 28</time>');
		expect(h).toContain('<time datetime="2026-12-02T12:00:00.000Z">Dec 2</time>');
		expect(text(h)).toBe('Price dropped Down $75 (5%) on Nov 28 (as of Dec 2).');
	});
	test('sample row has no as-of', () => {
		expect(text(html(PriceDropBadge, { drop: DROP, provenance: SAMPLE }))).toBe(
			'Price dropped Down $75 (5%) on Nov 28.'
		);
	});
});

describe('DelistedBadge', () => {
	const ev = (on: string | null) => ({ on, basis: 'removed-date' as const });
	const badge = (on: string | null, provenance: typeof SAMPLE | typeof RENTCAST) =>
		html(DelistedBadge, { evidence: ev(on), provenance, now: NOW });

	test('dated, RentCast', () => {
		const h = badge('2026-11-30', RENTCAST);
		expect(h).toContain('data-delisted');
		expect(text(h)).toBe(`No longer listed Delisted Nov 30 (as of Dec 2). ${HEDGE}`);
	});
	test('dated, sample', () => {
		expect(text(badge('2026-11-30', SAMPLE))).toBe(`No longer listed Delisted Nov 30. ${HEDGE}`);
	});
	test('undated, RentCast', () => {
		expect(text(badge(null, RENTCAST))).toBe(
			`No longer listed Marked inactive by RentCast (as of Dec 2). ${HEDGE}`
		);
	});
	test('undated, sample', () => {
		expect(text(badge(null, SAMPLE))).toBe(`No longer listed Marked inactive. ${HEDGE}`);
	});
	test('a date in another year prints the year', () => {
		expect(text(badge('2025-11-30', SAMPLE))).toContain('Delisted Nov 30, 2025.');
		expect(text(badge('2026-11-30', SAMPLE))).toContain('Delisted Nov 30.');
	});
});

describe('wording and structure', () => {
	test('no forbidden words, hedge is the only "rented", no aria-label, link or button', () => {
		expect(outputs.length).toBeGreaterThan(5);
		for (const o of outputs) {
			const t = text(o).replace(HEDGE, '');
			expect(t).not.toMatch(/available|taken|leased|off the market|rented/i);
			expect(o).not.toMatch(/aria-label|<a[\s>]|<button/);
		}
	});
});
