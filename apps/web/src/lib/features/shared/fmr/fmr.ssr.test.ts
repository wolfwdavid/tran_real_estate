// SSR structure and wording of the HUD Fair Market Rent view (26-08, DATA-06/07). svelte/server
// renders FmrView from a plain state object: no loader, no network. The no-comparison and
// provenance rules are asserted on the [data-fmr] subtree of every state.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import FmrView, { type FmrViewState } from './FmrView.svelte';

const JUDGMENT = /\b(overpriced|underpriced|deal|appraisal|value)\b/i;
const COMPARISON = /%|\b(above|below|higher|lower|more than|less than)\b/i;
const COLOUR =
	/\b(?:text|bg|border)-(?:red|green|amber|yellow|orange|emerald|rose|lime|destructive|success|warning)\b/;

const html = (state: FmrViewState, props: { heading?: 'h3' | 'text'; class?: string } = {}) =>
	render(FmrView, { props: { state, ...props } }).body.replace(/<!--[\s\S]*?-->/g, '');
const text = (h: string) =>
	h
		.replace(/<[^>]+>/g, ' ')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();

const HUD_FIGURE: FmrViewState = {
	kind: 'figure',
	source: 'real',
	fiscalYear: 2027,
	areaName: 'Tulsa, OK HUD Metro FMR Area',
	column: 2,
	rentDollars: 1217
};
const SAMPLE_FIGURE: FmrViewState = {
	kind: 'figure',
	source: 'sample',
	fiscalYear: 2027,
	areaName: 'Harlow Springs, OK Sample Area',
	column: 1,
	rentDollars: 1100
};
const SAFMR_FIGURE: FmrViewState = {
	kind: 'figure',
	source: 'real',
	variant: 'safmr',
	fiscalYear: 2027,
	zip: '74101',
	column: 2,
	rentDollars: 1300,
	metro: { areaName: 'Tulsa, OK HUD Metro FMR Area', rentDollars: 1217 }
};
const FALLBACK_FIGURE: FmrViewState = { ...HUD_FIGURE, variant: 'metro-fallback' } as FmrViewState;
const SMALL_LOADING: FmrViewState = {
	kind: 'small-loading',
	fiscalYear: 2027,
	column: 2,
	metro: { areaName: 'Tulsa, OK HUD Metro FMR Area', rentDollars: 1217 }
};
const ALL: [string, FmrViewState][] = [
	['figure real', HUD_FIGURE],
	['figure sample', SAMPLE_FIGURE],
	['loading real', { kind: 'loading', source: 'real' }],
	['loading sample', { kind: 'loading', source: 'sample' }],
	['over real', { kind: 'over', source: 'real' }],
	['over sample', { kind: 'over', source: 'sample' }],
	['spans', { kind: 'spans' }],
	['unknown', { kind: 'unknown' }],
	['small area', SAFMR_FIGURE],
	['metro fallback', FALLBACK_FIGURE],
	['small loading', SMALL_LOADING],
	['safmr failed', { kind: 'safmr-failed' }]
];

const count = (h: string, needle: string) => h.split(needle).length - 1;

describe('FmrView figure (real)', () => {
	const h = html(HUD_FIGURE);

	test('root hooks and group name', () => {
		expect(h).toContain('role="group"');
		expect(h).toContain('aria-labelledby="fmr-heading"');
		expect(h).toContain('data-fmr-state="figure"');
		expect(h).not.toContain('data-provenance=');
	});

	test('exactly one HUD tag reading "HUD benchmark", no live chip', () => {
		expect(count(h, 'data-hud-tag')).toBe(1);
		expect(h).not.toContain('data-provenance-chip');
		expect(text(h.match(/<span data-hud-tag[\s\S]*?<\/span>/)![0])).toBe('HUD benchmark');
	});

	test('the figure line is one paragraph with the amount and "a month" in semibold', () => {
		const line = h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0];
		expect(count(line, '<p')).toBe(1);
		expect(text(line)).toBe(
			'HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month including utilities'
		);
		expect(line).toContain('<span class="font-semibold">$1,217 a month</span>');
		expect(line).toContain('tabular-nums');
		expect(line).toContain('[overflow-wrap:anywhere]');
	});

	test('caveat, then the note with the sr-only summary suffix', () => {
		expect(text(h.match(/<p data-fmr-caveat[\s\S]*?<\/p>/)![0])).toBe(
			'A government benchmark for voucher programs, not a market rent.'
		);
		const summary = h.match(/<summary[\s\S]*?<\/summary>/)![0];
		expect(text(summary)).toBe('What is this? about the Fair Market Rent benchmark');
		expect(summary).toContain('<span class="sr-only"> about the Fair Market Rent benchmark</span>');
		expect(h).toContain('<details data-fmr-note');
		expect(h).not.toMatch(/<details[^>]*\bopen\b/);
	});

	test('note paragraphs in order, link to the HUD page inside [data-fmr-link]', () => {
		const note = text(h.match(/<details[\s\S]*<\/details>/)![0]);
		const at = [
			'HUD generally sets this figure at about the 40th percentile',
			'It includes utilities',
			'your local housing authority',
			"Read more on HUD's Fair Market Rent page"
		].map((s) => note.indexOf(s));
		expect(at.every((i) => i >= 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
		const link = h.match(/<p data-fmr-link[\s\S]*?<\/p>/)![0];
		expect(link).toContain('href="https://www.huduser.gov/portal/datasets/fmr.html"');
		expect(link).toContain('rel="external"');
		expect(link).toContain('(opens external site)');
	});

	test('DOM order: heading, tag, line, caveat, non-endorsement, note', () => {
		const order = [
			'id="fmr-heading"',
			'data-hud-tag',
			'data-fmr-line',
			'data-fmr-caveat',
			'data-fmr-endorsement',
			'data-fmr-note'
		].map((s) => h.indexOf(s));
		expect([...order].sort((a, b) => a - b)).toEqual(order);
		expect(order.every((i) => i >= 0)).toBe(true);
	});

	test('non-endorsement sentence sits after the caveat, outside the closed note', () => {
		const at = h.indexOf('data-fmr-endorsement');
		expect(at).toBeGreaterThan(h.indexOf('data-fmr-caveat'));
		expect(at).toBeLessThan(h.indexOf('<details'));
		expect(text(h.match(/<p data-fmr-endorsement[\s\S]*?<\/p>/)![0])).toBe(
			'This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User.'
		);
		expect(text(h.match(/<details[\s\S]*<\/details>/)![0])).not.toContain('not affiliated with');
	});
});

describe('FmrView figure (sample)', () => {
	const h = html(SAMPLE_FIGURE);

	test('Sample chip, no HUD tag, data-provenance on the root', () => {
		expect(count(h, 'data-provenance-chip="sample"')).toBe(1);
		expect(h).not.toContain('data-hud-tag');
		expect(h).toMatch(/<div[^>]*data-fmr[^>]*data-provenance="sample"/);
	});

	test('the label, line and caveat never say HUD; the note names it on purpose', () => {
		const heading = text(h.match(/<h3[\s\S]*?<\/h3>/)![0]);
		const line = text(h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0]);
		const caveat = text(h.match(/<p data-fmr-caveat[\s\S]*?<\/p>/)![0]);
		expect(line).toBe(
			'Sample Fair Market Rent, FY2027, Harlow Springs, OK Sample Area, 1 bedroom: $1,100 a month including utilities'
		);
		expect(caveat).toBe('An invented figure for a sample area, not a real benchmark.');
		for (const s of [heading, line, caveat]) expect(s).not.toMatch(/HUD/);
		const note = text(h.match(/<details[\s\S]*<\/details>/)![0]);
		expect(note).toContain(
			'These figures are invented for the sample listings. Real HUD Fair Market Rents appear for real ZIP codes.'
		);
		expect(h).not.toContain('data-fmr-link');
		expect(h).not.toContain('<a ');
	});
});

describe('FmrView other states', () => {
	test('over (real): line, HUD tag, HUD note', () => {
		const h = html({ kind: 'over', source: 'real' });
		expect(text(h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0])).toBe(
			'HUD publishes Fair Market Rents up to 4 bedrooms.'
		);
		expect(count(h, 'data-hud-tag')).toBe(1);
		expect(h).toContain('data-fmr-link');
	});

	test('over (sample): line, Sample chip, data-provenance, sample note', () => {
		const h = html({ kind: 'over', source: 'sample' });
		expect(text(h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0])).toBe(
			'Sample Fair Market Rents go up to 4 bedrooms.'
		);
		expect(h).not.toContain('data-hud-tag');
		expect(count(h, 'data-provenance-chip="sample"')).toBe(1);
		expect(h).toContain('data-provenance="sample"');
		expect(h).not.toContain('data-fmr-link');
	});

	test.each([
		['spans', 'No single HUD Fair Market Rent for this ZIP: it spans two or more HUD areas.'],
		['unknown', 'No HUD Fair Market Rent on file for this ZIP.']
	] as const)('%s: its line, caveat and HUD note, no tag', (kind, line) => {
		const h = html({ kind });
		expect(h).toContain(`data-fmr-state="${kind}"`);
		expect(text(h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0])).toBe(line);
		expect(h).not.toContain('data-hud-tag');
		expect(h).not.toContain('data-provenance');
		expect(h).toContain('data-fmr-caveat');
		expect(h).toContain('data-fmr-link');
	});

	test('loading: aria-busy, the reserve classes, the text, caveat and note', () => {
		const h = html({ kind: 'loading', source: 'real' });
		expect(h).toMatch(/data-fmr-line="" aria-busy="true" class="min-h-28 sm:min-h-14"/);
		expect(text(h.match(/<div data-fmr-line[\s\S]*?<\/div>/)![0])).toBe(
			'Checking Fair Market Rent…'
		);
		expect(h).not.toContain('data-hud-tag');
		expect(h).toContain('data-fmr-caveat');
		expect(h).toContain('data-fmr-note');
	});

	test('a resolved state is not busy and has no reserve', () => {
		const h = html(HUD_FIGURE);
		expect(h).not.toContain('aria-busy');
		expect(h).not.toContain('min-h-28');
	});

	test('none renders nothing at all and applies no class', () => {
		const h = html({ kind: 'none' }, { class: 'border-t border-border pt-6' });
		expect(h).toBe('');
		expect(h).not.toContain('border-t');
	});

	test('class is applied to the root when the state is not none', () => {
		expect(html(HUD_FIGURE, { class: 'border-t border-border pt-6' })).toMatch(
			/data-fmr-state="figure"[^>]*class="grid grid-cols-1 gap-2 border-t border-border pt-6"/
		);
	});
});

describe('FmrView Small Area states', () => {
	test('Small Area figure: main line, then the smaller area line, no ordering word', () => {
		const h = html(SAFMR_FIGURE);
		expect(h).toContain('data-fmr-kind="safmr"');
		const line = text(h.match(/<div[^>]*data-fmr-line[\s\S]*?<\/div>/)![0]);
		expect(line).toBe(
			'HUD Small Area Fair Market Rent, FY2027, ZIP 74101, 2 bedrooms: $1,300 a month including utilities'
		);
		expect(h).toContain('<span class="font-semibold">$1,300 a month</span>');
		expect(text(h.match(/<p data-fmr-area-line[\s\S]*?<\/p>/)![0])).toBe(
			'HUD area Fair Market Rent, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month'
		);
		expect(h.indexOf('data-fmr-line')).toBeLessThan(h.indexOf('data-fmr-area-line'));
		expect(count(h, 'data-hud-tag')).toBe(1);
		expect(h).not.toContain('data-fmr-fallback');
	});

	test('Small Area figure with no metro row has no area line', () => {
		expect(html({ ...SAFMR_FIGURE, metro: null } as FmrViewState)).not.toContain(
			'data-fmr-area-line'
		);
	});

	test('metro fallback: the plain HUD line plus the one note', () => {
		const h = html(FALLBACK_FIGURE);
		expect(h).toContain('data-fmr-kind="metro-fallback"');
		expect(text(h.match(/<p data-fmr-fallback[\s\S]*?<\/p>/)![0])).toBe(
			'HUD publishes no Small Area figure for this ZIP, so the area figure is shown.'
		);
		expect(text(h.match(/<div[^>]*data-fmr-line[\s\S]*?<\/div>/)![0])).toMatch(
			/^HUD Fair Market Rent, FY2027,/
		);
	});

	test('small-loading: busy, reserve, metro line shown, no Small Area figure', () => {
		const h = html(SMALL_LOADING);
		expect(h).toContain('data-fmr-state="small-loading"');
		expect(h).toMatch(/aria-busy="true" class="min-h-14"/);
		expect(text(h.match(/<div[^>]*data-fmr-line[\s\S]*?<\/div>/)![0])).toBe(
			'Checking for a ZIP-level figure…'
		);
		expect(h).toContain('data-fmr-area-line');
	});

	test('safmr-failed: failure line, Try again, no figure, no tag, never "not on file"', () => {
		const h = html({ kind: 'safmr-failed' });
		expect(h).toContain('data-fmr-state="safmr-failed"');
		expect(text(h.match(/<p data-fmr-failed[\s\S]*?<\/p>/)![0])).toBe(
			'The ZIP-level figure could not be loaded.'
		);
		expect(h).toContain('Try again');
		expect(h).not.toContain('data-hud-tag');
		expect(text(h)).not.toMatch(/\$\d|not on file/i);
	});
});

describe('FmrView heading and escaping', () => {
	test('h3 and label variants share one id and the group name', () => {
		expect(html(HUD_FIGURE, { heading: 'h3' })).toMatch(/<h3 id="fmr-heading"[^>]*>/);
		const p = html(HUD_FIGURE, { heading: 'text' });
		expect(p).toMatch(/<p id="fmr-heading"[^>]*>/);
		expect(p).not.toContain('<h3');
		expect(p).toContain('aria-labelledby="fmr-heading"');
	});

	test('an area name with markup is escaped, never raw', () => {
		const h = html({ ...HUD_FIGURE, areaName: 'A <b>x</b> & "y"' } as FmrViewState);
		expect(h).not.toContain('<b>x</b>');
		expect(h).toContain('A &lt;b>x&lt;/b> &amp; "y"');
	});
});

describe.each(ALL)('FmrView %s: provenance and no verdict', (_name, state) => {
	const h = html(state);
	const t = text(h);

	test('no live chip, no aria-live or status role, no raw html', () => {
		expect(h).not.toContain('data-provenance-chip="live"');
		expect(h).not.toContain('data-provenance-chip="stale"');
		expect(h).not.toMatch(/aria-live|role="status"|role="alert"/);
	});

	test('no comparison, judgment or colour semantics', () => {
		expect(t).not.toMatch(COMPARISON);
		expect(t).not.toMatch(JUDGMENT);
		expect(h).not.toMatch(COLOUR);
		expect(h).not.toMatch(/<svg[^>]*(?:arrow|chevron)/i);
	});

	test('a sample badge is present whenever a sample card is marked', () => {
		if (h.includes('data-provenance="sample"')) {
			expect(h).toContain('data-provenance-chip="sample"');
		}
	});
});

// D-04: both callers already render the shared block, so neither needs an edit for the Small Area line.
describe('FmrBenchmark callers', () => {
	test.each([
		'../../investor/analyzer/AnalyzerForm.svelte',
		'../../renter/fair-rent/FairRentCheck.svelte'
	])('%s renders <FmrBenchmark', (rel) => {
		expect(readFileSync(new URL(rel, import.meta.url), 'utf8')).toContain('<FmrBenchmark');
	});
});
