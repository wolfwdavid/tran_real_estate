import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { historyEvents, type RawHistory } from './history.js';
import {
	ASOF_ON_SAMPLE_ROWS,
	countsSince,
	delistedEvidence,
	latestEpisodeDrop,
	priceBadgeState,
	priceDrop,
	showAsOf,
	type StatusRow
} from './price-badge.js';

const now = new Date('2026-12-10T12:00:00Z');
const ev = (h: RawHistory) => historyEvents(h);
const active: StatusRow = { status: 'Active', lastSeenDate: '2026-12-09' };

/** Listed 2026-10-01 at `from`, one change to `to` on `on`. */
const oneChange = (from: number, to: number, on: string) =>
	ev({ '2026-10-01': { price: from }, [on]: { price: to } });

describe('priceDrop', () => {
	it('shows a drop of exactly 1%', () => {
		const d = priceDrop(oneChange(2000, 1980, '2026-12-05'), now);
		expect(d).toEqual({ from: 2000, to: 1980, amount: 20, percent: 1, on: '2026-12-05' });
	});
	it('hides a 0.95% drop', () => {
		expect(priceDrop(oneChange(2000, 1981, '2026-12-05'), now)).toBeNull();
	});
	it('includes day 30', () => {
		expect(priceDrop(oneChange(2000, 1900, '2026-11-10'), now)).not.toBeNull();
	});
	it('excludes day 31', () => {
		expect(priceDrop(oneChange(2000, 1900, '2026-11-09'), now)).toBeNull();
	});
	it('hides a future-dated drop', () => {
		expect(priceDrop(oneChange(2000, 1900, '2026-12-11'), now)).toBeNull();
	});
	it('is cancelled by a later rise', () => {
		const e = ev({
			'2026-10-01': { price: 2000 },
			'2026-12-01': { price: 1900 },
			'2026-12-05': { price: 1950 }
		});
		expect(priceDrop(e, now)).toBeNull();
	});
	it('does not treat a relist at a lower rent as a drop', () => {
		const e = ev({
			'2026-10-01': { price: 2000, removedDate: '2026-11-01' },
			'2026-12-05': { price: 1700 }
		});
		expect(priceDrop(e, now)).toBeNull();
	});
	it('keeps a drop made after a relist', () => {
		const e = ev({
			'2026-10-01': { price: 2000, removedDate: '2026-10-10' },
			'2026-11-20': { price: 1900 },
			'2026-12-05': { price: 1800 }
		});
		expect(priceDrop(e, now)?.from).toBe(1900);
	});
	it('returns null for a delisted episode', () => {
		const e = ev({
			'2026-10-01': { price: 2000 },
			'2026-12-01': { price: 1900, removedDate: '2026-12-05' }
		});
		expect(priceDrop(e, now)).toBeNull();
		expect(latestEpisodeDrop(e)).toBeNull();
	});
	it('reports the later of two drops with its own previous rent', () => {
		const e = ev({
			'2026-10-01': { price: 2000 },
			'2026-11-20': { price: 1900 },
			'2026-12-05': { price: 1800 }
		});
		expect(priceDrop(e, now)).toMatchObject({ from: 1900, to: 1800, on: '2026-12-05' });
	});
	it('shows no drop to a recorded rent of 0 or below, and counts none', () => {
		for (const to of [0, -100]) {
			const e = oneChange(2000, to, '2026-12-05');
			expect(priceDrop(e, now), String(to)).toBeNull();
			expect(latestEpisodeDrop(e), String(to)).toBeNull();
			const counted = countsSince(
				[{ row: active, events: e, countDelisted: true }],
				Date.parse('2026-12-01T00:00:00Z'),
				now
			);
			expect(counted.drops, String(to)).toBe(0);
		}
	});
	it('shows no drop when either side of the change is not a positive finite rent', () => {
		const change = (rent: number, by: number) =>
			priceDrop([{ date: '2026-12-05', kind: 'rent-changed', rent, change: by }], now);
		expect(change(1900, -100)).not.toBeNull();
		expect(change(0, -100)).toBeNull();
		expect(change(Infinity, -100)).toBeNull();
		expect(change(NaN, -100)).toBeNull();
		expect(change(1900, -Infinity)).toBeNull();
		expect(change(1900, NaN)).toBeNull();
	});
	it('handles empty events and null rents', () => {
		expect(priceDrop([], now)).toBeNull();
		expect(
			priceDrop([{ date: '2026-12-05', kind: 'rent-changed', rent: null, change: -50 }], now)
		).toBeNull();
		expect(
			priceDrop([{ date: '2026-12-05', kind: 'rent-changed', rent: 1900, change: null }], now)
		).toBeNull();
	});
});

describe('delistedEvidence', () => {
	it('uses the root removedDate on an Inactive row', () => {
		const row = { status: 'Inactive', lastSeenDate: null, removedDate: '2026-12-01T00:00:00Z' };
		expect(delistedEvidence(row, [], now)).toEqual({ on: '2026-12-01', basis: 'removed-date' });
	});
	it('gives on null for Inactive with no date, never borrowing lastSeenDate', () => {
		const row = { status: 'inactive', lastSeenDate: '2026-12-08' };
		expect(delistedEvidence(row, [], now)).toEqual({ on: null, basis: 'inactive-status' });
	});
	it('uses the delisted event date on an Active row', () => {
		const e = ev({ '2026-10-01': { price: 2000, removedDate: '2026-11-15' } });
		expect(delistedEvidence(active, e, now)).toEqual({
			on: '2026-11-15',
			basis: 'delisted-event'
		});
	});
	it('is null for an Active row relisted after a delisting', () => {
		const e = ev({
			'2026-10-01': { price: 2000, removedDate: '2026-11-15' },
			'2026-12-01': { price: 2000 }
		});
		expect(delistedEvidence(active, e, now)).toBeNull();
	});
	it('is null for an Active row with empty events', () => {
		expect(delistedEvidence(active, [], now)).toBeNull();
	});
});

describe('priceBadgeState', () => {
	it('drops the drop whenever there is evidence', () => {
		const e = oneChange(2000, 1900, '2026-12-05');
		expect(priceBadgeState(active, e, now).drop).not.toBeNull();
		const gone = { ...active, status: 'Inactive' };
		const s = priceBadgeState(gone, e, now);
		expect(s.drop).toBeNull();
		expect(s.evidence).not.toBeNull();
	});
});

describe('countsSince', () => {
	const visit = Date.parse('2026-12-01T20:00:00Z');
	const drop = (on: string) => oneChange(2000, 1900, on);
	const item = (events = drop('2026-12-05'), row = active, countDelisted = true) => ({
		row,
		events,
		countDelisted
	});

	it('is zero for a never visited search', () => {
		expect(countsSince([item()], null, now)).toEqual({ drops: 0, delisted: 0 });
	});
	it('counts only events strictly after the visit day', () => {
		expect(countsSince([item(drop('2026-12-01'))], visit, now).drops).toBe(0);
		expect(countsSince([item(drop('2026-12-02'))], visit, now).drops).toBe(1);
	});
	it('does not apply the 30-day window', () => {
		const old = Date.parse('2026-09-01T00:00:00Z');
		expect(countsSince([item(drop('2026-10-05'))], old, now).drops).toBe(1);
	});
	it('does not count delisted when countDelisted false', () => {
		const gone = { status: 'Inactive', lastSeenDate: null, removedDate: '2026-12-05' };
		expect(countsSince([item([], gone, false)], visit, now)).toEqual({ drops: 0, delisted: 0 });
		expect(countsSince([item([], gone, true)], visit, now)).toEqual({ drops: 0, delisted: 1 });
	});
	it('does not count a drop when countDrop is false, and still counts its delisting', () => {
		expect(countsSince([{ ...item(), countDrop: false }], visit, now).drops).toBe(0);
		const gone = { status: 'Inactive', lastSeenDate: null, removedDate: '2026-12-05' };
		expect(countsSince([{ ...item([], gone, true), countDrop: false }], visit, now)).toEqual({
			drops: 0,
			delisted: 1
		});
	});
	it('ignores a future-dated drop, as the badge does, and counts one dated today', () => {
		expect(priceDrop(drop('2026-12-20'), now)).toBeNull();
		expect(countsSince([item(drop('2026-12-20'))], visit, now).drops).toBe(0);
		expect(countsSince([item(drop('2026-12-10'))], visit, now).drops).toBe(1);
	});
	it('ignores a future-dated delisting and counts one dated today', () => {
		const gone = (removedDate: string) => ({ status: 'Inactive', lastSeenDate: null, removedDate });
		expect(countsSince([item([], gone('2026-12-20'), true)], visit, now).delisted).toBe(0);
		expect(countsSince([item([], gone('2026-12-10'), true)], visit, now).delisted).toBe(1);
	});
	it('does not count undated evidence', () => {
		const gone = { status: 'Inactive', lastSeenDate: '2026-12-08' };
		expect(countsSince([item([], gone, true)], visit, now).delisted).toBe(0);
	});
	it('does not count a delisted episode as a drop', () => {
		const gone = { status: 'Inactive', lastSeenDate: null, removedDate: '2026-12-05' };
		expect(countsSince([item(drop('2026-12-05'), gone, false)], visit, now).drops).toBe(0);
	});
	it('does not count drops below the floor', () => {
		expect(countsSince([item(oneChange(2000, 1990, '2026-12-05'))], visit, now).drops).toBe(0);
	});
});

describe('showAsOf', () => {
	it('stamps rentcast rows and gates sample rows on the constant', () => {
		expect(showAsOf('rentcast')).toBe(true);
		expect(showAsOf('sample')).toBe(ASOF_ON_SAMPLE_ROWS);
	});
});

describe('clock-free source', () => {
	it('has no Date.now, new Date() or new Date(string) outside comments', () => {
		const src = readFileSync(new URL('./price-badge.ts', import.meta.url), 'utf8')
			.split('\n')
			.filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
			.join('\n');
		expect(src).not.toContain('Date.now');
		expect(src).not.toContain('new Date()');
		expect(src).not.toContain("new Date('");
	});
});
