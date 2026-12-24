import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadHudSafmr, parseHudSafmr, resetHudSafmrMemo } from './loadSafmr';

// Invented stub: two ZIPs (74201, 74205), differences per bedroom, the second ZIP under two areas.
const good = () => ({
	schema: 'tran-hud-safmr',
	version: 1,
	fiscalYear: 2027,
	effective: '2026-10-01',
	source: {},
	notice: 'x',
	zips: [74201, 4],
	rents: [700, 100, 100, 100, 100, 650, 50, 60, 70, 80],
	multi: [1]
});

function fakeFetch(body: unknown, status = 200) {
	return vi.fn<(...args: [string | URL | Request, RequestInit?]) => Promise<Response>>(
		async () => new Response(JSON.stringify(body), { status })
	);
}
const asFetch = (f: unknown) => f as typeof fetch;

afterEach(() => resetHudSafmrMemo());

describe('parseHudSafmr', () => {
	test('decodes deltas to absolute figures', () => {
		expect(parseHudSafmr(good())).toEqual({
			fiscalYear: 2027,
			zips: { '74201': 0, '74205': 1 },
			rents: [700, 800, 900, 1000, 1100, 650, 700, 760, 830, 910],
			multi: ['74205']
		});
	});

	const cases: [string, (d: ReturnType<typeof good>) => void][] = [
		['version 2', (d) => ((d as { version: number }).version = 2)],
		['a wrong schema', (d) => ((d as { schema: string }).schema = 'x')],
		['rents of the wrong length', (d) => d.rents.pop()],
		['a zero first rent', (d) => (d.rents[0] = 0)],
		['a negative step', (d) => (d.rents[1] = -1)],
		['a zero ZIP delta', (d) => (d.zips = [74201, 0])],
		['a multi row past the ZIPs', (d) => (d.multi = [2])],
		['a fractional rent', (d) => (d.rents[2] = 1.5)]
	];
	test.each(cases)('rejects %s', (_n, fn) => {
		const d = good();
		fn(d);
		expect(() => parseHudSafmr(d)).toThrow();
	});
});

describe('loadHudSafmr', () => {
	test('requests exactly the fixed same-origin URL, once', async () => {
		const f = fakeFetch(good());
		const [a, b] = [await loadHudSafmr(asFetch(f)), await loadHudSafmr(asFetch(f))];
		expect(f).toHaveBeenCalledTimes(1);
		expect(f.mock.calls[0]![0]).toBe('/data/hud-fmr/safmr.json');
		expect(a).toBe(b);
		expect(a?.fiscalYear).toBe(2027);
	});

	test('a 404 resolves null and the next call refetches', async () => {
		expect(await loadHudSafmr(asFetch(fakeFetch({}, 404)))).toBeNull();
		const f = fakeFetch(good());
		expect(await loadHudSafmr(asFetch(f))).not.toBeNull();
		expect(f).toHaveBeenCalledTimes(1);
	});

	test('a malformed body resolves null', async () => {
		expect(await loadHudSafmr(asFetch(fakeFetch({ ...good(), version: 2 })))).toBeNull();
	});

	test('a thrown fetch, sync or async, resolves null and does not stick', async () => {
		const sync = vi.fn(() => {
			throw new Error('offline');
		});
		expect(await loadHudSafmr(asFetch(sync))).toBeNull();
		const async_ = vi.fn(async () => {
			throw new Error('offline');
		});
		expect(await loadHudSafmr(asFetch(async_))).toBeNull();
		const f = fakeFetch(good());
		expect(await loadHudSafmr(asFetch(f))).not.toBeNull();
	});

	test('resetting the memo calls no fetch', () => {
		const spy = vi.spyOn(globalThis, 'fetch');
		resetHudSafmrMemo();
		expect(spy).not.toHaveBeenCalled();
		spy.mockRestore();
	});
});
