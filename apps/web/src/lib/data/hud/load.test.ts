import { afterEach, describe, expect, test, vi } from 'vitest';
import { lookupFmr } from '@tran/core/markets';
import { loadHudFmr, parseHudFmr, resetHudFmrMemo } from './load';

// Fake fetch only: these tests never touch the network. Invented figures, not HUD's.
const good = () => ({
	schema: 'tran-hud-fmr',
	version: 2,
	fiscalYear: 2027,
	effective: '2026-10-01',
	source: {},
	notice: 'x',
	areas: [['A1', 'Sample Area', 700, 800, 900, 1000, 1100] as (string | number)[]],
	zips: [74201],
	zipArea: [0],
	spanZips: [74202],
	noSmall: [0]
});

function fakeFetch(body: unknown, status = 200) {
	return vi.fn<(...args: [string | URL | Request, RequestInit?]) => Promise<Response>>(
		async () => new Response(JSON.stringify(body), { status })
	);
}
const asFetch = (f: unknown) => f as typeof fetch;

afterEach(() => resetHudFmrMemo());

describe('loadHudFmr', () => {
	test('requests exactly the static same-origin file', async () => {
		const f = fakeFetch(good());
		const data = await loadHudFmr(asFetch(f));
		expect(f).toHaveBeenCalledTimes(1);
		expect(f.mock.calls[0]![0]).toBe('/data/hud-fmr/fmr.json');
		expect(data.fiscalYear).toBe(2027);
		expect(data.areas).toHaveLength(1);
		expect(data.zips).toEqual({ '74201': 0 });
		expect(data.spanZips).toEqual(['74202']);
		expect(data.noSmall).toEqual([0]);
		expect(data.areas[0]).toEqual({
			code: 'A1',
			name: 'Sample Area',
			rent: [700, 800, 900, 1000, 1100]
		});
	});

	test('two loads make one fetch call (M15)', async () => {
		const f = fakeFetch(good());
		const [a, b] = [await loadHudFmr(asFetch(f)), await loadHudFmr(asFetch(f))];
		expect(f).toHaveBeenCalledTimes(1);
		expect(a).toBe(b);
	});

	test('a failed load does not stick: the next call fetches again (M14)', async () => {
		const bad = vi.fn(async () => {
			throw new Error('offline');
		});
		await expect(loadHudFmr(asFetch(bad))).rejects.toThrow('offline');
		const f = fakeFetch(good());
		const data = await loadHudFmr(asFetch(f));
		expect(f).toHaveBeenCalledTimes(1);
		expect(data.fiscalYear).toBe(2027);
	});

	test('a non-OK status rejects and does not stick', async () => {
		await expect(loadHudFmr(asFetch(fakeFetch({}, 404)))).rejects.toThrow('HTTP 404');
		const f = fakeFetch(good());
		await loadHudFmr(asFetch(f));
		expect(f).toHaveBeenCalledTimes(1);
	});

	test('a malformed file rejects and does not stick (M16)', async () => {
		const broken = { ...good(), version: 1 };
		await expect(loadHudFmr(asFetch(fakeFetch(broken)))).rejects.toThrow();
		const f = fakeFetch(good());
		await loadHudFmr(asFetch(f));
		expect(f).toHaveBeenCalledTimes(1);
	});

	test('importing the module and resetting the memo call no fetch', () => {
		const spy = vi.spyOn(globalThis, 'fetch');
		resetHudFmrMemo();
		expect(spy).not.toHaveBeenCalled();
		spy.mockRestore();
	});
});

describe('parseHudFmr schema (M16)', () => {
	const mutate = (fn: (d: ReturnType<typeof good>) => void) => {
		const d = good();
		fn(d);
		return d;
	};
	const rent = (d: ReturnType<typeof good>, r: number[]) =>
		(d.areas[0] = ['A1', 'Sample Area', ...r]);
	const cases: [string, (d: ReturnType<typeof good>) => void][] = [
		['rent array of length 4', (d) => rent(d, [1, 2, 3, 4])],
		['rent array of length 6', (d) => rent(d, [1, 2, 3, 4, 5, 6])],
		['a zero rent', (d) => rent(d, [700, 0, 900, 1000, 1100])],
		['a negative rent', (d) => rent(d, [700, -1, 900, 1000, 1100])],
		['a fractional rent', (d) => rent(d, [700, 800.5, 900, 1000, 1100])],
		['a zipArea value past areas.length', (d) => (d.zipArea = [1])],
		['a negative zipArea value', (d) => (d.zipArea = [-1])],
		['zips and zipArea of different length', (d) => (d.zipArea = [0, 0])],
		['a zero delta after the first', (d) => ((d.zips = [74201, 0]), (d.zipArea = [0, 0]))],
		['a negative first ZIP', (d) => (d.zips = [-1])],
		['a fractional delta', (d) => (d.spanZips = [74202.5])],
		['a ZIP past 99999', (d) => (d.zips = [100000])],
		['a noSmall index past areas', (d) => (d.noSmall = [1])],
		['a missing noSmall', (d) => delete (d as Partial<typeof d>).noSmall],
		['a missing fiscalYear', (d) => delete (d as Partial<typeof d>).fiscalYear],
		['a wrong schema name', (d) => ((d as { schema: string }).schema = 'other')],
		['version 1', (d) => ((d as { version: number }).version = 1)],
		['version 3', (d) => ((d as { version: number }).version = 3)],
		['a missing areas list', (d) => delete (d as Partial<typeof d>).areas]
	];
	test.each(cases)('rejects %s', (_name, fn) => {
		expect(() => parseHudFmr(mutate(fn))).toThrow();
	});

	test('rejects non-objects', () => {
		expect(() => parseHudFmr(null)).toThrow();
		expect(() => parseHudFmr('x')).toThrow();
	});

	test('accepts a valid file and lookupFmr reads it', () => {
		const data = parseHudFmr(good());
		const r = lookupFmr(data, '74201', 2);
		expect(r).toMatchObject({ kind: 'area', rentDollars: 900, areaCode: 'A1' });
	});
});
