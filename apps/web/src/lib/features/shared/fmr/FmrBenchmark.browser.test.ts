// FmrBenchmark in real Chromium (26-08, DATA-06/07/08): loading once per visit, the mapping from a
// core lookup to each UI state, the mode matrix (D-12, D-20), failed and stale loads, and axe. All
// data comes from in-memory stub loaders, so no test touches the network.
// The real stylesheet, so axe target-size measures the classes the app ships (min-h-11).
import '../../../../app.css';
import { describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { FmrData, HistoryData, SafmrData } from '@tran/core/markets';
import LiveAnnouncer from '#lib/components/a11y/LiveAnnouncer.svelte';
import { announce, announcerMessage } from '#lib/components/a11y/announcer.svelte.ts';
import { findUnbadgedSampleCards } from '#lib/features/shared/data/sample-chip-check.ts';
import { axeViolations } from '#lib/testing/axe.ts';
import FmrBenchmark from './FmrBenchmark.svelte';

// Area A1 has no Small Area figures (never needs safmr.json); A2 does. One fiscal year throughout (D-21).
const HUD: FmrData = {
	fiscalYear: 2027,
	areas: [
		{ code: 'A1', name: 'Tulsa, OK HUD Metro FMR Area', rent: [800, 900, 1217, 1500, 1700] },
		{ code: 'A2', name: 'Muskogee, OK HUD Metro FMR Area', rent: [500, 600, 700, 900, 1000] }
	],
	zips: { '74101': 0, '74401': 1 },
	spanZips: ['74102'],
	noSmall: [0]
};
const SAFMR: SafmrData = {
	fiscalYear: 2027,
	zips: { '74401': 0, '74102': 1 },
	rents: [510, 610, 710, 910, 1010, 1, 2, 3, 4, 5],
	multi: ['74102']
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

const HIST: HistoryData = {
	fiscalYear: 2027,
	years: [2026, 2027],
	codes: ['A1', 'A2'],
	rents: [
		780, 880, 1200, 1480, 1680, 800, 900, 1217, 1500, 1700, 480, 580, 680, 880, 980, 500, 600, 700,
		900, 1000
	]
};

const deferred = <T>() => {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
	return { promise, resolve, reject };
};

const stubs = () => ({
	load: vi.fn(() => Promise.resolve(HUD)),
	loadSafmr: vi.fn(() => Promise.resolve<SafmrData | null>(SAFMR)),
	loadSample: vi.fn((fy: number) => Promise.resolve(sampleData(fy))),
	loadHistory: vi.fn(() => Promise.resolve<HistoryData | null>(HIST)),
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

	test('a spanning ZIP shows spans; an absent ZIP shows unknown (both via the Small Area file)', async () => {
		const s = stubs();
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		await rerender({ zip: '74102', bedrooms: 2, sample: false, ...s });
		await settle(container, 'spans');
		expect(container.querySelector('[data-hud-tag]')).toBeNull();
		expect(container.querySelector('[data-fmr-area-line]')).toBeNull();
		await rerender({ zip: '74199', bedrooms: 2, sample: false, ...s });
		await settle(container, 'unknown');
		expect(lineText(container)).toBe('No HUD Fair Market Rent on file for this ZIP.');
		expect(container.textContent).not.toMatch(/\$\d/);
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

const small = (c: Element, sel: string) => c.querySelector(sel)?.textContent?.trim() ?? '';
const JUDGMENT =
	/\b(value|fair rent|market value|appraisal|appraised|overpriced|underpriced|bargain|good deal|guarantee|should|recommend)\b/i;
const COMPARISON = /%|\b(above|below|higher|lower|more than|less than)\b/i;

describe('FmrBenchmark Small Area line (DATA-10, DATA-11)', () => {
	const props = { zip: '74401', bedrooms: 2, sample: false } as const;

	test('metro line first with the loading note, then the Small Area line fills in', async () => {
		const d = deferred<SafmrData | null>();
		const s = { ...stubs(), loadSafmr: vi.fn(() => d.promise) };
		const { container } = await render(FmrBenchmark, { ...props, ...s });
		await settle(container, 'small-loading');
		expect(lineText(container)).toBe('Checking for a ZIP-level figure…');
		expect(container.querySelector('[data-fmr-line]')?.getAttribute('aria-busy')).toBe('true');
		expect(small(container, '[data-fmr-area-line]')).toBe(
			'HUD area Fair Market Rent, Muskogee, OK HUD Metro FMR Area, 2 bedrooms: $700 a month'
		);
		d.resolve(SAFMR);
		await settle(container, 'figure');
		expect(container.querySelector('[data-fmr]')?.getAttribute('data-fmr-kind')).toBe('safmr');
		expect(lineText(container)).toBe(
			'HUD Small Area Fair Market Rent, FY2027, ZIP 74401, 2 bedrooms: $710 a month including utilities'
		);
		expect(small(container, '[data-fmr-area-line]')).toContain('$700 a month');
		expect(container.querySelector('[data-fmr-fallback]')).toBeNull();
		expect(s.loadSafmr).toHaveBeenCalledTimes(1);
	});

	test('an area with no Small Area figures: metro line, the one note, and no safmr request', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, { ...props, zip: '74101', ...s });
		await settle(container, 'figure');
		expect(container.querySelector('[data-fmr]')?.getAttribute('data-fmr-kind')).toBe(
			'metro-fallback'
		);
		expect(small(container, '[data-fmr-fallback]')).toBe(
			'HUD publishes no Small Area figure for this ZIP, so the area figure is shown.'
		);
		expect(container.querySelector('[data-fmr-area-line]')).toBeNull();
		expect(s.loadSafmr).not.toHaveBeenCalled();
	});

	test('sample mode on a sample ZIP never requests safmr and shows no area line or note', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74201',
			bedrooms: 2,
			sample: true,
			...s
		});
		await settle(container, 'figure');
		expect(s.loadSafmr).not.toHaveBeenCalled();
		expect(container.querySelector('[data-fmr-area-line]')).toBeNull();
		expect(container.querySelector('[data-fmr-fallback]')).toBeNull();
		expect(container.querySelector('[data-fmr]')?.hasAttribute('data-fmr-kind')).toBe(false);
	});

	test('a failed load shows the failure line and Try again, no figure, never "not on file"', async () => {
		const loadSafmr = vi
			.fn<() => Promise<SafmrData | null>>()
			.mockResolvedValueOnce(null)
			.mockResolvedValue(SAFMR);
		const s = { ...stubs(), loadSafmr };
		const { container } = await render(FmrBenchmark, { ...props, ...s });
		await settle(container, 'safmr-failed');
		const text = container.querySelector('[data-fmr]')!.textContent!;
		expect(lineText(container)).toBe('The ZIP-level figure could not be loaded.');
		expect(text).not.toMatch(/\$\d/);
		expect(text).not.toMatch(/not on file/i);
		expect(container.querySelector('[data-hud-tag]')).toBeNull();
		const retry = [...container.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Try again'
		)!;
		expect(retry).toBeTruthy();
		retry.click();
		expect(document.activeElement).toBe(container.querySelector('[data-fmr-line]'));
		await settle(container, 'figure');
		expect(loadSafmr).toHaveBeenCalledTimes(2);
		expect(lineText(container)).toContain('$710 a month');
	});

	test('a rejecting loader also lands in the failed state', async () => {
		const s = { ...stubs(), loadSafmr: vi.fn(() => Promise.reject(new Error('x'))) };
		const { container } = await render(FmrBenchmark, { ...props, ...s });
		await settle(container, 'safmr-failed');
	});

	test('a Small Area file from another fiscal year yields no Small Area figure', async () => {
		const s = {
			...stubs(),
			loadSafmr: vi.fn(() => Promise.resolve({ ...SAFMR, fiscalYear: 2026 }))
		};
		const { container } = await render(FmrBenchmark, { ...props, ...s });
		await settle(container, 'unknown');
		expect(container.querySelector('[data-fmr]')!.textContent).not.toMatch(/\$\d/);
	});

	test('a late response for an earlier ZIP never shows', async () => {
		const d = deferred<SafmrData | null>();
		const s = { ...stubs(), loadSafmr: vi.fn(() => d.promise) };
		const { container, rerender } = await render(FmrBenchmark, { ...props, ...s });
		await rerender({ zip: '74101', bedrooms: 2, sample: false, ...s });
		await settle(container, 'figure');
		d.resolve(SAFMR);
		await vi.waitFor(() => expect(s.loadSafmr).toHaveBeenCalledTimes(1));
		expect(state(container)).toBe('figure');
		expect(container.textContent).not.toContain('$710');
	});

	test('no state words a judgment or a comparison', async () => {
		const bad = { ...stubs(), loadSafmr: vi.fn(() => Promise.resolve(null)) };
		for (const [zip, s, want] of [
			['74401', stubs(), 'figure'],
			['74101', stubs(), 'figure'],
			['74401', bad, 'safmr-failed'],
			['74102', stubs(), 'spans']
		] as const) {
			const { container } = await render(FmrBenchmark, { zip, bedrooms: 2, sample: false, ...s });
			await settle(container, want);
			const text = container.querySelector('[data-fmr]')!.textContent!;
			expect(text).not.toMatch(JUDGMENT);
			expect(text).not.toMatch(COMPARISON);
		}
	});

	test.each([
		['safmr figure', '74401', 'figure'],
		['fallback', '74101', 'figure']
	] as const)('%s has no axe violation', async (_n, zip, want) => {
		const { container } = await render(FmrBenchmark, { ...props, zip, ...stubs() });
		await settle(container, want);
		expect(await axeViolations(container)).toEqual([]);
	});

	test('failed state has no axe violation', async () => {
		const s = { ...stubs(), loadSafmr: vi.fn(() => Promise.resolve(null)) };
		const { container } = await render(FmrBenchmark, { ...props, ...s });
		await settle(container, 'safmr-failed');
		expect(await axeViolations(container)).toEqual([]);
	});
});

describe('FmrBenchmark past years (D-08, D-10, D-19)', () => {
	const toggle = (c: Element) => c.querySelector<HTMLButtonElement>('[data-fmr-history-toggle]');
	const histState = (c: Element) =>
		c.querySelector('[data-fmr-history-state]')?.getAttribute('data-fmr-history-state');

	test.each([
		['a Small Area line', '74401'],
		['a metro fallback line', '74101']
	])('%s offers the control closed, with nothing fetched before a press', async (_n, zip) => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, { zip, bedrooms: 2, sample: false, ...s });
		await settle(container, 'figure');
		const b = toggle(container)!;
		expect(b.textContent!.trim()).toBe('Show past years');
		expect(b.getAttribute('aria-expanded')).toBe('false');
		expect(b.getAttribute('aria-controls')).toBe('fmr-history');
		expect(s.loadHistory).not.toHaveBeenCalled();
		// aria-controls names an element that exists before the first press: closed and empty.
		const panel = container.querySelector<HTMLElement>('#fmr-history')!;
		expect(panel.hidden).toBe(true);
		expect(panel.childElementCount).toBe(0);
	});

	test('first press loads once and shows the table; hide then show never reloads; focus stays', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74401',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		const b = toggle(container)!;
		b.focus();
		b.click();
		await vi.waitFor(() => expect(histState(container)).toBe('table'));
		expect(b.textContent!.trim()).toBe('Hide past years');
		expect(b.getAttribute('aria-expanded')).toBe('true');
		expect(document.activeElement).toBe(b);
		expect(container.querySelector('caption')!.textContent).toContain('Muskogee');
		b.click();
		await vi.waitFor(() => expect(b.getAttribute('aria-expanded')).toBe('false'));
		expect(container.querySelector<HTMLElement>('#fmr-history')!.hidden).toBe(true);
		b.click();
		await vi.waitFor(() => expect(b.getAttribute('aria-expanded')).toBe('true'));
		expect(s.loadHistory).toHaveBeenCalledTimes(1);
	});

	test('a history chunk that cannot load closes the control again; the next press retries', async () => {
		const loadHistoryView = vi
			.fn<() => Promise<typeof import('./FmrHistory.svelte')>>()
			.mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
			.mockImplementation(() => import('./FmrHistory.svelte'));
		const s = { ...stubs(), loadHistoryView };
		const { container } = await render(FmrBenchmark, {
			zip: '74401',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		const b = toggle(container)!;
		const panel = container.querySelector<HTMLElement>('#fmr-history')!;
		b.click();
		await vi.waitFor(() => expect(loadHistoryView).toHaveBeenCalledTimes(1));
		// Back to closed: never "Hide past years" over an empty panel. An unhandled rejection
		// here would fail the run.
		await vi.waitFor(() => expect(b.getAttribute('aria-expanded')).toBe('false'));
		expect(b.textContent!.trim()).toBe('Show past years');
		expect(panel.hidden).toBe(true);
		expect(panel.childElementCount).toBe(0);
		expect(container.querySelector('#fmr-history')).toBe(panel);
		expect(s.loadHistory).not.toHaveBeenCalled();

		b.click();
		await vi.waitFor(() => expect(histState(container)).toBe('table'));
		expect(loadHistoryView).toHaveBeenCalledTimes(2);
		expect(b.textContent!.trim()).toBe('Hide past years');
		expect(panel.hidden).toBe(false);
	});

	test('a metro fallback shows its own area rows', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: '74101',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		toggle(container)!.click();
		await vi.waitFor(() => expect(histState(container)).toBe('table'));
		expect(container.querySelector('caption')!.textContent).toContain('Tulsa');
		expect(container.querySelector('tbody')!.textContent).toContain('$1,217');
	});

	test('changing ZIP closes the panel', async () => {
		const s = stubs();
		const { container, rerender } = await render(FmrBenchmark, {
			zip: '74401',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		toggle(container)!.click();
		await vi.waitFor(() => expect(histState(container)).toBe('table'));
		await rerender({ zip: '74101', bedrooms: 2, sample: false, ...s });
		await vi.waitFor(() => expect(toggle(container)!.getAttribute('aria-expanded')).toBe('false'));
		expect(container.querySelector<HTMLElement>('#fmr-history')!.hidden).toBe(true);
	});

	test.each([
		['spans', '74102', 2, false],
		['unknown', '74199', 2, false],
		['over', '74401', 5, false],
		['a sample state', '74201', 2, true]
	] as const)('no control for %s', async (_n, zip, bedrooms, sample) => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, { zip, bedrooms, sample, ...s });
		await vi.waitFor(() => expect(state(container)).not.toBe('loading'));
		await vi.waitFor(() => expect(state(container)).not.toBe('small-loading'));
		expect(toggle(container)).toBeNull();
		expect(s.loadHistory).not.toHaveBeenCalled();
	});

	test('no control while loading, while the Small Area file loads, or when it failed', async () => {
		const d = deferred<SafmrData | null>();
		const s = { ...stubs(), loadSafmr: vi.fn(() => d.promise) };
		const { container } = await render(FmrBenchmark, {
			zip: '74401',
			bedrooms: 2,
			sample: false,
			...s
		});
		expect(toggle(container)).toBeNull();
		await settle(container, 'small-loading');
		expect(toggle(container)).toBeNull();
		d.resolve(null);
		await settle(container, 'safmr-failed');
		expect(toggle(container)).toBeNull();
		expect(s.loadHistory).not.toHaveBeenCalled();
	});

	test('no control when the ZIP is only in the Small Area file (no metro, no area code)', async () => {
		const safmr: SafmrData = {
			...SAFMR,
			zips: { ...SAFMR.zips, '74555': 2 },
			rents: [...SAFMR.rents, 11, 12, 13, 14, 15]
		};
		const s = { ...stubs(), loadSafmr: vi.fn(() => Promise.resolve<SafmrData | null>(safmr)) };
		const { container } = await render(FmrBenchmark, {
			zip: '74555',
			bedrooms: 2,
			sample: false,
			...s
		});
		await settle(container, 'figure');
		expect(container.querySelector('[data-fmr-kind="safmr"]')).not.toBeNull();
		expect(toggle(container)).toBeNull();
		expect(s.loadHistory).not.toHaveBeenCalled();
	});

	test('no control for no ZIP', async () => {
		const s = stubs();
		const { container } = await render(FmrBenchmark, {
			zip: null,
			bedrooms: 2,
			sample: false,
			...s
		});
		expect(toggle(container)).toBeNull();
	});
});
