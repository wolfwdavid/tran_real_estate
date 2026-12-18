// FmrBenchmark in real Chromium (26-08, DATA-06/07/08): loading once per visit, the mapping from a
// core lookup to each UI state, the mode matrix (D-12, D-20), failed and stale loads, and axe. All
// data comes from in-memory stub loaders, so no test touches the network.
import { describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { FmrData } from '@tran/core/markets';
import LiveAnnouncer from '#lib/components/a11y/LiveAnnouncer.svelte';
import { announce, announcerMessage } from '#lib/components/a11y/announcer.svelte.ts';
import { findUnbadgedSampleCards } from '#lib/features/shared/data/sample-chip-check.ts';
import { axeViolations } from '#lib/testing/axe.ts';
import FmrBenchmark from './FmrBenchmark.svelte';

const HUD: FmrData = {
	fiscalYear: 2027,
	areas: [{ code: 'A1', name: 'Tulsa, OK HUD Metro FMR Area', rent: [800, 900, 1217, 1500, 1700] }],
	zips: { '74101': 0 },
	spanZips: ['74102']
};
const NOW = new Date('2026-12-17T12:00:00Z'); // federal FY2027
const sampleData = (fy: number): FmrData => ({
	fiscalYear: fy,
	areas: [
		{ code: 'S1', name: 'Harlow Springs, OK Sample Area', rent: [700, 800, 1100, 1300, 1500] }
	],
	zips: { '74201': 0 },
	spanZips: []
});

const deferred = <T>() => {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
	return { promise, resolve, reject };
};

const stubs = () => ({
	load: vi.fn(() => Promise.resolve(HUD)),
	loadSample: vi.fn((fy: number) => Promise.resolve(sampleData(fy))),
	now: NOW
});

const state = (c: Element) => c.querySelector('[data-fmr]')?.getAttribute('data-fmr-state') ?? null;
const lineText = (c: Element) => c.querySelector('[data-fmr-line]')?.textContent?.trim() ?? '';
const settle = (c: Element, want: string) => vi.waitFor(() => expect(state(c)).toBe(want));

describe('FmrBenchmark loading and figure', () => {
	test('loading first (aria-busy), then the HUD figure with the area name verbatim', async () => {
		const d = deferred<FmrData>();
		const s = { ...stubs(), load: vi.fn(() => d.promise) };
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		expect(state(container)).toBe('loading');
		expect(container.querySelector('[data-fmr-line]')?.getAttribute('aria-busy')).toBe('true');
		d.resolve(HUD);
		await settle(container, 'figure');
		expect(lineText(container)).toBe(
			'HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month including utilities'
		);
		expect(container.querySelector('[data-fmr-line]')?.hasAttribute('aria-busy')).toBe(false);
		expect(container.querySelectorAll('[data-hud-tag]')).toHaveLength(1);
		expect(container.querySelectorAll('[data-provenance-chip="live"]')).toHaveLength(0);
	});

	test('one load serves every later lookup, which are synchronous', async () => {
		const s = stubs();
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 0,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		for (const [bedrooms, text] of [
			[1, '1 bedroom: $900'],
			[3, '3 bedrooms: $1,500'],
			[4, '4 bedrooms: $1,700']
		] as const) {
			await rerender({ zip: '74101', bedrooms, sample: false, ...s });
			expect(state(container)).toBe('figure');
			expect(lineText(container)).toContain(text);
		}
		expect(s.load).toHaveBeenCalledTimes(1);
	});

	test('a spanning ZIP shows spans; an absent ZIP shows unknown', async () => {
		const s = stubs();
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		await rerender({ zip: '74102', bedrooms: 2, sample: false, ...s });
		expect(state(container)).toBe('spans');
		expect(container.querySelector('[data-hud-tag]')).toBeNull();
		await rerender({ zip: '74199', bedrooms: 2, sample: false, ...s });
		expect(state(container)).toBe('unknown');
	});

	test('5 or more bedrooms: the over line, and the loader is never called', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 5,
			sample: false,
			...s
		});
		expect(state(container)).toBe('over');
		expect(lineText(container)).toBe('HUD publishes Fair Market Rents up to 4 bedrooms.');
		expect(s.load).not.toHaveBeenCalled();
		expect(s.loadSample).not.toHaveBeenCalled();
	});

	test.each([
		['null bedrooms', '74101', null],
		['a 4-digit ZIP', '7410', 2],
		['a null ZIP', null, 2],
		['a negative bedroom count', '74101', -1],
		['a fractional bedroom count', '74101', 1.5]
	] as const)('%s renders nothing and loads nothing', async (_n, zip, bedrooms) => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip,
			bedrooms,
			sample: false,
			class: 'border-t border-border pt-6',
			...s
		});
		expect(container.querySelector('[data-fmr]')).toBeNull();
		expect(container.innerHTML).not.toContain('border-t');
		expect(s.load).not.toHaveBeenCalled();
		expect(s.loadSample).not.toHaveBeenCalled();
	});
});

describe('FmrBenchmark failed and stale loads', () => {
	test('a rejecting load shows the unknown line, then a later change retries', async () => {
		const load = vi
			.fn<() => Promise<FmrData>>()
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValue(HUD);
		const s = { ...stubs(), load };
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'unknown');
		expect(lineText(container)).toBe('No HUD Fair Market Rent on file for this ZIP.');
		expect(container.textContent).not.toMatch(/offline|error/i);
		await rerender({ zip: '74101', bedrooms: 3, sample: false, ...s });
		await settle(container, 'figure');
		expect(load).toHaveBeenCalledTimes(2);
	});

	test('a retry after a failed load shows loading, not the unknown line, until it settles', async () => {
		const d = deferred<FmrData>();
		const load = vi
			.fn<() => Promise<FmrData>>()
			.mockRejectedValueOnce(new Error('offline'))
			.mockReturnValue(d.promise);
		const s = { ...stubs(), load };
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'unknown');
		await rerender({ zip: '74101', bedrooms: 3, sample: false, ...s });
		await settle(container, 'loading');
		d.resolve(HUD);
		await settle(container, 'figure');
	});

	test('a ZIP change while the first load is pending never shows the earlier ZIP figure', async () => {
		const d = deferred<FmrData>();
		const s = { ...stubs(), load: vi.fn(() => d.promise) };
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await rerender({ zip: '74102', bedrooms: 2, sample: false, ...s });
		expect(state(container)).toBe('loading');
		d.resolve(HUD);
		await settle(container, 'spans');
		expect(container.textContent).not.toContain('$1,217');
		expect(s.load).toHaveBeenCalledTimes(1);
	});
});

describe('FmrBenchmark mode matrix (D-12, D-20)', () => {
	test('sample mode and a sample ZIP: loadSample with the year from now, Sample chip, no HUD', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74201',
			bedrooms: 2,
			sample: true,
			...s
		});
		await settle(container, 'figure');
		expect(s.loadSample).toHaveBeenCalledWith(2027);
		expect(s.load).not.toHaveBeenCalled();
		expect(lineText(container)).toBe(
			'Sample Fair Market Rent, FY2027, Harlow Springs, OK Sample Area, 2 bedrooms: $1,100 a month including utilities'
		);
		expect(container.querySelectorAll('[data-provenance-chip="sample"]')).toHaveLength(1);
		expect(container.querySelector('[data-hud-tag]')).toBeNull();
		expect(container.querySelector('[data-fmr]')?.getAttribute('data-provenance')).toBe('sample');
		expect(findUnbadgedSampleCards(container)).toEqual([]);
		expect(lineText(container)).not.toMatch(/HUD/);
	});

	test('the sample year follows the date (October starts the next fiscal year)', async () => {
		const s = { ...stubs(), now: new Date('2026-09-30T12:00:00Z') };
		const { container } = await render(FmrBenchmark, {
			zip: '74201',
			bedrooms: 2,
			sample: true,
			...s
		});
		await settle(container, 'figure');
		expect(s.loadSample).toHaveBeenCalledWith(2026);
		expect(lineText(container)).toContain('FY2026');
	});

	test('sample mode and a real ZIP: the real file and the HUD tag', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: true,
			...s
		});
		await settle(container, 'figure');
		expect(s.load).toHaveBeenCalledTimes(1);
		expect(s.loadSample).not.toHaveBeenCalled();
		expect(container.querySelectorAll('[data-hud-tag]')).toHaveLength(1);
		expect(container.querySelector('[data-provenance-chip]')).toBeNull();
	});

	test('live mode and a sample ZIP: unknown, and neither loader is called', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74201',
			bedrooms: 2,
			sample: false,
			...s
		});
		expect(state(container)).toBe('unknown');
		expect(s.load).not.toHaveBeenCalled();
		expect(s.loadSample).not.toHaveBeenCalled();
	});

	test('sample mode, 5+ bedrooms on a sample ZIP: the sample over line with the chip', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74201',
			bedrooms: 6,
			sample: true,
			...s
		});
		expect(state(container)).toBe('over');
		expect(lineText(container)).toBe('Sample Fair Market Rents go up to 4 bedrooms.');
		expect(container.querySelectorAll('[data-provenance-chip="sample"]')).toHaveLength(1);
		expect(findUnbadgedSampleCards(container)).toEqual([]);
	});
});

describe('FmrBenchmark axe', () => {
	const cases: [string, { zip: string; bedrooms: number; sample: boolean }, string][] = [
		['figure', { zip: '74101', bedrooms: 2, sample: false }, 'figure'],
		['over', { zip: '74101', bedrooms: 5, sample: false }, 'over'],
		['spans', { zip: '74102', bedrooms: 2, sample: false }, 'spans'],
		['unknown', { zip: '74199', bedrooms: 2, sample: false }, 'unknown'],
		['sample figure', { zip: '74201', bedrooms: 2, sample: true }, 'figure']
	];

	test.each(cases)('%s has no axe violation', async (_n, props, want) => {
		const { container } = await render(FmrBenchmark, { ...props, ...stubs() });
		await settle(container, want);
		expect(await axeViolations(container)).toEqual([]);
	});

	test('the note open has no axe violation', async () => {
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...stubs()
		});
		await settle(container, 'figure');
		(container.querySelector('[data-fmr-note]') as HTMLDetailsElement).open = true;
		expect(await axeViolations(container)).toEqual([]);
	});

	test('loading has no axe violation', async () => {
		const d = deferred<FmrData>();
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...stubs(),
			load: () => d.promise
		});
		expect(state(container)).toBe('loading');
		expect(await axeViolations(container)).toEqual([]);
	});
});

// WR-05 / WCAG 4.1.3: settled results go through the shared polite announcer (root layout region).
describe('FmrBenchmark announcement', () => {
	test('empty while loading, then the settled figure text, then the spanning line', async () => {
		announce(''); // the announcer is module state: drop what earlier tests left
		await vi.waitFor(() => expect(announcerMessage()).toBe(''));
		await render(LiveAnnouncer, {});
		const region = document.querySelector('[data-testid="live-announcer"]')!;
		expect(region.getAttribute('role')).toBe('status');
		expect(region.getAttribute('aria-live')).toBe('polite');
		const d = deferred<FmrData>();
		const s = { ...stubs(), load: vi.fn(() => d.promise) };
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		expect(state(container)).toBe('loading');
		await new Promise((r) => setTimeout(r, 100));
		expect(announcerMessage()).toBe('');
		d.resolve(HUD);
		await settle(container, 'figure');
		await vi.waitFor(() => expect(region.textContent?.trim()).toBe(lineText(container)));
		expect(region.textContent).toContain('$1,217 a month');
		await rerender({ zip: '74102', bedrooms: 2, sample: false, ...s });
		await vi.waitFor(() => expect(region.textContent?.trim()).toBe(lineText(container)));
		expect(region.textContent).toMatch(/spans/);
	});
});
