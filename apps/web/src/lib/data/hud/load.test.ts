import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { lookupFmr } from '@tran/core/markets';
import { loadHudFmr, parseHudFmr, resetHudFmrMemo } from './load';

// Fake fetch only: these tests never touch the network. Invented figures, not HUD's.
const good = () => ({
	schema: 'tran-hud-fmr',
	version: 1,
	fiscalYear: 2027,
	effective: '2026-10-01',
	source: {},
	notice: 'x',
	areas: [{ code: 'A1', name: 'Sample Area', rent: [700, 800, 900, 1000, 1100] }],
	zips: { '74201': 0 },
	spanZips: ['74202']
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
		const broken = { ...good(), version: 2 };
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
	const cases: [string, (d: ReturnType<typeof good>) => void][] = [
		['rent array of length 4', (d) => (d.areas[0]!.rent = [1, 2, 3, 4])],
		['rent array of length 6', (d) => (d.areas[0]!.rent = [1, 2, 3, 4, 5, 6])],
		['a zero rent', (d) => (d.areas[0]!.rent = [700, 0, 900, 1000, 1100])],
		['a negative rent', (d) => (d.areas[0]!.rent = [700, -1, 900, 1000, 1100])],
		['a fractional rent', (d) => (d.areas[0]!.rent = [700, 800.5, 900, 1000, 1100])],
		['a zips value past areas.length', (d) => (d.zips['74201'] = 1)],
		['a negative zips value', (d) => (d.zips['74201'] = -1)],
		['a ZIP key that is not 5 digits', (d) => ((d.zips as Record<string, number>)['7420'] = 0)],
		['a spanZips entry that is not 5 digits', (d) => (d.spanZips = ['7420'])],
		['a missing fiscalYear', (d) => delete (d as Partial<typeof d>).fiscalYear],
		['a wrong schema name', (d) => ((d as { schema: string }).schema = 'other')],
		['a wrong version', (d) => ((d as { version: number }).version = 2)],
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

describe('the committed file', () => {
	test('parses and answers a lookup', () => {
		const raw = JSON.parse(
			readFileSync(resolve(__dirname, '../../../../static/data/hud-fmr/fmr.json'), 'utf8')
		) as unknown;
		const data = parseHudFmr(raw);
		expect(data.fiscalYear).toBe(2027);
		expect(data.areas.length).toBeGreaterThan(2000);
		expect(Object.keys(data.zips).length).toBeGreaterThan(20000);
	});
});
