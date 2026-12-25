import { afterEach, describe, expect, test, vi } from 'vitest';
import { historyRows } from '@tran/core/markets';
import { loadHudHistory, parseHudHistory, resetHudHistoryMemo } from './loadHistory';

// Invented stub: two areas, two years; the second area has a gap for the first year.
const good = () => ({
	schema: 'tran-hud-history',
	version: 1,
	fiscalYear: 2027,
	effective: '2026-10-01',
	notice: 'x',
	years: [2026, 2027],
	codes: ['A1', 'A2'],
	rents: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 0, 0, 0, 0, 11, 12, 13, 14, 15]
});

function fakeFetch(body: unknown, status = 200) {
	return vi.fn<(...args: [string | URL | Request, RequestInit?]) => Promise<Response>>(
		async () => new Response(JSON.stringify(body), { status })
	);
}
const asFetch = (f: unknown) => f as typeof fetch;

afterEach(() => resetHudHistoryMemo());

describe('parseHudHistory', () => {
	test('accepts a valid file and historyRows reads it, gaps as null', () => {
		const h = parseHudHistory(good());
		expect(historyRows(h, 'A1', 2027)[1]!.rent).toEqual([6, 7, 8, 9, 10]);
		expect(historyRows(h, 'A2', 2027)[0]!.rent).toBeNull();
	});

	const cases: [string, (d: ReturnType<typeof good>) => void][] = [
		['version 2', (d) => ((d as { version: number }).version = 2)],
		['years not ending at fiscalYear', (d) => (d.years = [2025, 2026])],
		['years not ascending', (d) => (d.years = [2027, 2026])],
		['a duplicate code', (d) => (d.codes = ['A1', 'A1'])],
		['rents of the wrong length', (d) => d.rents.pop()],
		['a half-gap tuple', (d) => (d.rents[10] = 5)],
		['a negative rent', (d) => (d.rents[0] = -1)]
	];
	test.each(cases)('rejects %s', (_n, fn) => {
		const d = good();
		fn(d);
		expect(() => parseHudHistory(d)).toThrow();
	});
});

describe('loadHudHistory', () => {
	test('requests exactly the fixed same-origin URL, once', async () => {
		const f = fakeFetch(good());
		const [a, b] = [await loadHudHistory(asFetch(f)), await loadHudHistory(asFetch(f))];
		expect(f).toHaveBeenCalledTimes(1);
		expect(f.mock.calls[0]![0]).toBe('/data/hud-fmr/history.json');
		expect(a).toBe(b);
	});

	test('a 404 resolves null and the next call refetches', async () => {
		expect(await loadHudHistory(asFetch(fakeFetch({}, 404)))).toBeNull();
		const f = fakeFetch(good());
		expect(await loadHudHistory(asFetch(f))).not.toBeNull();
		expect(f).toHaveBeenCalledTimes(1);
	});

	test('a malformed body resolves null', async () => {
		expect(await loadHudHistory(asFetch(fakeFetch({ ...good(), years: [] })))).toBeNull();
	});

	test('a thrown fetch resolves null and does not stick', async () => {
		const sync = vi.fn(() => {
			throw new Error('offline');
		});
		expect(await loadHudHistory(asFetch(sync))).toBeNull();
		expect(await loadHudHistory(asFetch(fakeFetch(good())))).not.toBeNull();
	});

	test('resetting the memo calls no fetch', () => {
		const spy = vi.spyOn(globalThis, 'fetch');
		resetHudHistoryMemo();
		expect(spy).not.toHaveBeenCalled();
		spy.mockRestore();
	});
});
