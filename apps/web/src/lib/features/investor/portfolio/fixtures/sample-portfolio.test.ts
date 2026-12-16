import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leaseEnds } from '@tran/core/finance';
// Test-only read of the invented metro list (same precedent as the overview-counts harness imports).
// eslint-disable-next-line no-restricted-imports
import { SAMPLE_METROS } from '#lib/data/fixtures/sample-metros.ts';
import { portfolioDataSchema } from '../schema';
import { buildSampleProperties } from './sample-portfolio';

// Mirrors scripts/lib/real-data-rules.mjs (importing the .mjs fails svelte-check); `pnpm guard`
// is the enforcer, this is a second check on the built objects.
const SAMPLE_ZIP3 = ['742', '702', '858'];
const EMAIL = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
const PHONE = /(?<![\d-])(?:\+?1[\s.-]?)?\(?[2-9]\d{2}\)?[\s.-]?[2-9]\d{2}[\s.-]?\d{4}(?![\d-])/g;

const TODAY = '2026-12-16';
const props = buildSampleProperties(TODAY);

describe('buildSampleProperties', () => {
	it('returns exactly 3 properties with stable non-uuid ids', () => {
		expect(props.map((p) => p.id)).toEqual(['sample-1', 'sample-2', 'sample-3']);
	});

	it('every property validates against the data schema', () => {
		for (const data of props) {
			expect(portfolioDataSchema.safeParse(data).success, data.name).toBe(true);
		}
	});

	it('uses only the invented metros and sample ZIP prefixes', () => {
		const metros = SAMPLE_METROS.map((m) => `${m.city}, ${m.state}`);
		for (const p of props) {
			expect(
				metros.some((m) => p.address.includes(m)),
				p.address
			).toBe(true);
			const zips = p.address.match(/\b\d{5}\b/g) ?? [];
			expect(zips.length).toBeGreaterThan(0);
			for (const z of zips) expect(SAMPLE_ZIP3.some((pre) => z.startsWith(pre))).toBe(true);
		}
	});

	it('contains no email or phone number in any string', () => {
		const text = JSON.stringify(props);
		expect(text.match(EMAIL)).toBeNull();
		expect(text.match(PHONE)).toBeNull();
	});

	it('has one property with several units and a vacant unit', () => {
		expect(props.some((p) => p.units.length > 1 && p.units.some((u) => !u.occupied))).toBe(true);
	});

	it('has a lease ending within 90 days and a lease already ended on an occupied unit', () => {
		const ends = leaseEnds(props, TODAY);
		expect(ends.some((e) => e.ended)).toBe(true);
		expect(ends.some((e) => !e.ended && e.daysFromToday <= 90)).toBe(true);
	});

	it('has a property with no value estimate and one with a payment but no loan balance', () => {
		expect(props.some((p) => p.valueEstimate === null)).toBe(true);
		expect(props.some((p) => p.paymentCents !== null && p.loanBalance === null)).toBe(true);
	});

	it('derives lease dates from today so they do not go stale', () => {
		const later = buildSampleProperties('2027-06-01');
		expect(later[0]!.units[0]!.leaseEnd).not.toBe(props[0]!.units[0]!.leaseEnd);
		expect(leaseEnds(later, '2027-06-01').some((e) => e.ended)).toBe(true);
	});

	it('imports nothing from the repo layer, so rendering it can never write', () => {
		const src = readFileSync(new URL('./sample-portfolio.ts', import.meta.url), 'utf8');
		const imports = src.split('\n').filter((l) => /^import /.test(l));
		expect(imports.length).toBeGreaterThan(0);
		expect(imports.join('\n')).not.toMatch(/portfolioRepo|storage|dexie/i);
	});
});
