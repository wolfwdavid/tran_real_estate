import { describe, expect, it } from 'vitest';
import { MAX_CENTS } from '@tran/core/finance';
import { portfolioRecordSchema, type PortfolioRecord } from './schema';

const U1 = '5eed0000-0000-4000-8000-0000000000a1';
const ID = '5eed0000-0000-4000-8000-0000000000b1';
const NOW = '2026-12-16T10:00:00.000Z';

const base = (): PortfolioRecord => ({
	id: ID,
	ownerId: 'local',
	createdAt: NOW,
	updatedAt: NOW,
	schemaVersion: 1,
	analyzerVersion: 1,
	name: 'Fictional duplex',
	address: '12 Maple Ct',
	propertyType: 'multi-family',
	units: [{ id: U1, label: 'Unit 1', rentCents: 130_000, occupied: true, leaseEnd: '2027-03-31' }],
	expenses: [{ id: 'tax', kind: 'tax', name: 'Tax', unit: 'usd', cents: 30_000 }],
	paymentCents: null,
	loanBalance: null,
	valueEstimate: null,
	notes: ''
});

const ok = (r: unknown) => portfolioRecordSchema.safeParse(r).success;
const mod = (patch: Record<string, unknown>) => ({ ...base(), ...patch });

describe('portfolioRecordSchema', () => {
	it('accepts a valid record with one unit, no loan and no value', () => {
		expect(ok(base())).toBe(true);
	});

	it('accepts sourceDealId, atPurchase and a tombstone deletedAt', () => {
		const atPurchase = {
			priceCents: 25_000_000,
			closing: { unit: 'pct', bps: 300 },
			repairsCents: 0,
			financing: { kind: 'cash' },
			rentCents: 130_000,
			otherIncomeCents: 0,
			expenses: []
		};
		expect(ok(mod({ sourceDealId: ID, atPurchase, deletedAt: NOW }))).toBe(true);
	});

	it('accepts entered loan and value with a calendar date', () => {
		const e = { cents: 20_000_000, enteredOn: '2026-12-16' };
		expect(ok(mod({ loanBalance: e, valueEstimate: e, paymentCents: 90_000 }))).toBe(true);
	});

	it('rejects a vacancy-kind expense line', () => {
		const line = { id: 'v', kind: 'vacancy', name: 'Vacancy', unit: 'pct', bps: 500 };
		expect(ok(mod({ expenses: [line] }))).toBe(false);
	});

	it('rejects negative cents', () => {
		const line = { id: 't', kind: 'tax', name: 'Tax', unit: 'usd', cents: -1 };
		expect(ok(mod({ expenses: [line] }))).toBe(false);
		expect(ok(mod({ paymentCents: -1 }))).toBe(false);
	});

	it('rejects cents above MAX_CENTS and non-integer cents', () => {
		expect(ok(mod({ paymentCents: MAX_CENTS + 1 }))).toBe(false);
		expect(ok(mod({ paymentCents: 10.5 }))).toBe(false);
	});

	it('rejects a unit rent above 100_000_000', () => {
		const unit = { ...base().units[0], rentCents: 100_000_001 };
		expect(ok(mod({ units: [unit] }))).toBe(false);
	});

	it('rejects 0 units and 51 units', () => {
		const unit = base().units[0];
		expect(ok(mod({ units: [] }))).toBe(false);
		expect(ok(mod({ units: Array.from({ length: 50 }, () => unit) }))).toBe(true);
		expect(ok(mod({ units: Array.from({ length: 51 }, () => unit) }))).toBe(false);
	});

	it('rejects an impossible or timestamp leaseEnd', () => {
		const unit = base().units[0];
		expect(ok(mod({ units: [{ ...unit, leaseEnd: '2026-02-30' }] }))).toBe(false);
		expect(ok(mod({ units: [{ ...unit, leaseEnd: '2027-03-31T00:00:00.000Z' }] }))).toBe(false);
	});

	it('rejects a bad enteredOn date', () => {
		const bad = { cents: 100, enteredOn: '2026-13-01' };
		expect(ok(mod({ loanBalance: bad }))).toBe(false);
		expect(ok(mod({ valueEstimate: { cents: 100, enteredOn: NOW } }))).toBe(false);
	});

	it('rejects a name over 200, a blank name and notes over 2000', () => {
		expect(ok(mod({ name: 'x'.repeat(201) }))).toBe(false);
		expect(ok(mod({ name: '   ' }))).toBe(false);
		expect(ok(mod({ notes: 'x'.repeat(2001) }))).toBe(false);
		expect(ok(mod({ notes: 'x'.repeat(2000) }))).toBe(true);
	});

	it('rejects deletedAt null (omit it on live rows)', () => {
		expect(ok(mod({ deletedAt: null }))).toBe(false);
	});
});
