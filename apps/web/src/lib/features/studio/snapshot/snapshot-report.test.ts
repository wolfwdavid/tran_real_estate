// SSR tests for the Market Snapshot printout (09-18): the report copy, the brand band and the
// whole report body rendered from the frozen sample record. svelte/server runs no onMount and no
// LayerChart plot, so these prove the text, the order and the not-removable parts; the real
// browser print layout is proven by tests/e2e/snapshot-print.spec.ts.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, test } from 'vitest';
import type { SnapshotRecord, SnapshotSectionKey } from '#lib/storage/studio/types.ts';
import { printBlocks, splitRows } from '#lib/features/shared/markets/ChartDataTable.svelte';
import { SAMPLE_SNAPSHOT_RECORD } from '../fixtures/sample-snapshot';
import BrandBand, { bandColors } from './BrandBand.svelte';
import SnapshotReport from './SnapshotReport.svelte';
import * as copy from './report-copy';
import {
	dataSourcesSentence,
	EHO_STATEMENT,
	EHO_TITLE,
	fullLabel,
	NOTES_AI_NOTE,
	preparedLine,
	SAMPLE_FOOTER,
	SAMPLE_SENTENCE,
	SHORT_LABEL,
	snapshotDocumentTitle,
	TRAN_FOOTER
} from './report-copy';

const strip = (h: string) => h.replace(/<!--[\s\S]*?-->/g, '');
const textOf = (h: string) =>
	strip(h)
		.replace(/<[^>]+>/g, ' ')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();

const report = (record: SnapshotRecord, logoUrl: string | null = null) =>
	strip(render(SnapshotReport, { props: { record, logoUrl } }).body);

const withOptions = (o: Partial<SnapshotRecord['options']>): SnapshotRecord => ({
	...SAMPLE_SNAPSHOT_RECORD,
	options: { ...SAMPLE_SNAPSHOT_RECORD.options, ...o }
});

const withAgent = (a: Partial<SnapshotRecord['agent']>): SnapshotRecord['agent'] => ({
	...SAMPLE_SNAPSHOT_RECORD.agent,
	...a
});

const h2s = (html: string) =>
	[...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => textOf(m[1]));

/** Computed font role classes of the element carrying `attr`. */
const classOf = (html: string, attr: string) =>
	new RegExp(`<p[^>]*class="([^"]*)"[^>]*${attr}`).exec(html)?.[1] ??
	new RegExp(`<p[^>]*${attr}[^>]*class="([^"]*)"`).exec(html)?.[1] ??
	'';

describe('report copy', () => {
	test('the short label and the verbatim statements', () => {
		expect(SHORT_LABEL).toBe(
			'Market information only. Not a comparative market analysis or a professional valuation of any property.'
		);
		expect(EHO_STATEMENT).toMatch(/^We are pledged to the letter and spirit of U\.S\. policy/);
		expect(TRAN_FOOTER).toBe('Prepared with Tran Real Estate Tools.');
		expect(SAMPLE_FOOTER).toBe('Sample data, not a real market.');
	});

	test('fullLabel without and with market notes', () => {
		const plain = fullLabel('2026-03-05', null);
		expect(plain).toMatch(
			/^This report summarizes listing-based market statistics from RentCast as of Mar 5, 2026\./
		);
		expect(plain).toContain(
			'It is not a comparative market analysis, a professional valuation of any property, or investment, legal, or tax advice.'
		);
		expect(plain.endsWith('can be wrong.')).toBe(true);
		const notes = fullLabel('2026-03-05', { agentName: 'Avery Sample' });
		expect(notes.endsWith('reviewed by Avery Sample.')).toBe(true);
	});

	test('dataSourcesSentence on the sample record', () => {
		const s = dataSourcesSentence(SAMPLE_SNAPSHOT_RECORD);
		expect(s).toMatch(
			/^Market statistics from RentCast, retrieved Oct 1, 2026, based on listings RentCast saw in ZIP 74201\./
		);
		expect(s).toContain(
			'The active listings summary uses 12 RentCast for-sale listings seen Oct 1, 2026.'
		);
		expect(s).toContain('Market notes are sample output written in advance.');
		expect(s).toContain('All figures and agent details in this sample report are made up.');
	});

	test('dataSourcesSentence names the provider and model of real notes, none without notes', () => {
		const live: SnapshotRecord = {
			...SAMPLE_SNAPSHOT_RECORD,
			sample: false,
			listingsSample: null,
			narrative: {
				text: 'Rents rose.',
				artifactId: 'a1',
				provider: 'anthropic',
				model: 'claude-sonnet-5',
				sampleOutput: false
			}
		};
		const s = dataSourcesSentence(live);
		expect(s).toContain('Market notes drafted with');
		expect(s).toContain('claude-sonnet-5.');
		expect(s).not.toContain('made up');
		expect(s).not.toContain('active listings summary');
		const noNotes = dataSourcesSentence({
			...live,
			options: { ...live.options, sections: ['keyFigures'] }
		});
		expect(noNotes).not.toContain('Market notes');
	});

	test('preparedLine and the document title', () => {
		expect(preparedLine('2026-10-01T12:00:00.000Z', 'Avery Sample', 'Sample Realty')).toBe(
			'Prepared Oct 1, 2026 by Avery Sample, Sample Realty'
		);
		expect(snapshotDocumentTitle(SAMPLE_SNAPSHOT_RECORD)).toBe(
			'Market Snapshot - ZIP 74201 - 2026-10-01'
		);
	});
});

describe('BrandBand', () => {
	test('failing colors fall back to the Tran tokens', () => {
		const agent = withAgent({ brandPrimary: '#FFFF00', brandAccent: '#000000' });
		expect(bandColors(agent)).toEqual({ primary: '#A4452A', accent: '#F6E3D8' });
		const html = strip(render(BrandBand, { props: { agent } }).body);
		expect(html).toContain('--brand-primary-effective: #A4452A');
		expect(html).toContain('--brand-accent-effective: #F6E3D8');
	});

	test('a passing primary is kept; anything not #RRGGBB falls back', () => {
		expect(bandColors(withAgent({ brandPrimary: '#1F4E79', brandAccent: '' })).primary).toBe(
			'#1F4E79'
		);
		for (const bad of ['1F4E79', '#1F4', 'red', '#1F4E79; color: red', 'url(x)']) {
			expect(bandColors(withAgent({ brandPrimary: bad, brandAccent: bad }))).toEqual({
				primary: '#A4452A',
				accent: '#F6E3D8'
			});
		}
	});

	test('brokerage in Heading 24/600 over the agent line in Body 16/600; logo only with a URL', () => {
		const html = strip(render(BrandBand, { props: { agent: SAMPLE_SNAPSHOT_RECORD.agent } }).body);
		expect(classOf(html, 'data-band-brokerage')).toContain('text-heading');
		expect(classOf(html, 'data-band-brokerage')).toContain('font-display');
		expect(textOf(html)).toContain('Sample Realty');
		expect(classOf(html, 'data-band-agent')).toContain('text-base');
		expect(classOf(html, 'data-band-agent')).toContain('font-semibold');
		expect(textOf(html)).toContain('Avery Sample, Licensed Real Estate Salesperson');
		expect(html).not.toContain('<img');

		const withLogo = strip(
			render(BrandBand, {
				props: { agent: SAMPLE_SNAPSHOT_RECORD.agent, logoUrl: 'blob:http://x/1' }
			}).body
		);
		expect(withLogo).toContain('alt="Sample Realty logo"');
		expect(withLogo).toContain('src="blob:http://x/1"');
	});

	test('team variant: "{Team} at {Brokerage}"', () => {
		const agent = withAgent({
			disclosure: { ...SAMPLE_SNAPSHOT_RECORD.agent.disclosure, teamName: 'Harlow Team' }
		});
		const html = strip(render(BrandBand, { props: { agent } }).body);
		expect(textOf(html)).toContain('Harlow Team at Sample Realty');
	});
});

describe('SnapshotReport (sample record)', () => {
	const html = report(SAMPLE_SNAPSHOT_RECORD);
	const text = textOf(html);

	test('labels, title, prepared line and sample marking', () => {
		expect(text).toContain(SHORT_LABEL);
		expect(text).toContain('Market Snapshot: ZIP 74201');
		expect(text).toContain('Harlow Springs, OK');
		expect(text).toContain('Prepared Oct 1, 2026 by Avery Sample, Sample Realty');
		expect(text).toContain(SAMPLE_SENTENCE);
		expect(text).not.toContain('the property, the estimates');
		expect(text).toContain(SAMPLE_FOOTER);
		expect(text).toContain(TRAN_FOOTER);
		expect(text).toContain(EHO_TITLE);
		expect(text).toContain(EHO_STATEMENT);
		expect(text).toContain(NOTES_AI_NOTE('Avery Sample'));
		expect(text).toContain(
			'This report summarizes listing-based market statistics from RentCast as of Oct 1, 2026.'
		);
		expect(text).toContain('reviewed by Avery Sample.');
	});

	test('section h2s in report order', () => {
		expect(h2s(html)).toEqual([
			'Key figures',
			'Rent trend by bedroom count',
			'Price-to-rent ratio',
			'Rent by bedroom',
			'Days on market and inventory',
			'HUD Fair Market Rent',
			'Active listings summary',
			'Market notes',
			'Prepared by',
			'Data sources',
			'Important'
		]);
	});

	test('Prepared by: composeDisclosure print lines, brokerage first, license line', () => {
		const block = /<section[^>]*data-prepared-by[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
		const t = textOf(block);
		expect(t).toMatch(
			/^Prepared by Sample Realty Avery Sample, Licensed Real Estate Salesperson License #SAMPLE-0001 \(TX\)/
		);
		expect(t).toContain('Office (555) 555-0100');
		expect(t).toContain('Mobile (555) 555-0199');
		expect(t).toContain('avery@example.com');
		expect(classOf(block, 'data-prepared-brokerage')).toContain('font-semibold');
		expect(classOf(block, 'data-prepared-agent')).not.toContain('font-semibold');
		expect(classOf(block, 'data-prepared-license')).toContain('text-label');
		expect(block).toContain('print-keep');
	});

	test('tables: Rent by bedroom and Days on market and inventory', () => {
		for (const h of [
			'Bedrooms',
			'Median rent',
			'Listings counted',
			'Median days on market',
			'Active listings',
			'New listings'
		]) {
			expect(html).toMatch(new RegExp(`<th scope="col"[^>]*>${h}</th>`));
		}
		expect(html).toMatch(/<th scope="row"[^>]*>Homes for sale<\/th>/);
		expect(html).toMatch(/<th scope="row"[^>]*>Rentals<\/th>/);
		expect(html).toMatch(/<th scope="row"[^>]*>Studio<\/th>/);
		expect(html).toMatch(/<th scope="row"[^>]*>4\+ bedrooms<\/th>/);
		expect(text).toContain('$1,100');
	});

	test('the agent brand reaches only the custom properties, charts render in print', () => {
		expect(html).toContain('--brand-primary-effective: #A4452A');
		expect(html).toContain('--brand-accent-effective: #F6E3D8');
		expect(html).toContain('data-print-plot');
		expect(html).not.toContain('<details');
		// Both sample charts have data to draw (the rent trend needs per-month bedroom rows).
		expect(html.match(/data-print-plot/g)).toHaveLength(2);
		expect(text).not.toContain('Not enough monthly data');
	});
});

describe('SnapshotReport options', () => {
	test('EHO and Tran footer off: both absent; the not-removable parts stay', () => {
		const text = textOf(report(withOptions({ eho: false, tranFooter: false })));
		expect(text).not.toContain(EHO_TITLE);
		expect(text).not.toContain(TRAN_FOOTER);
		expect(text).toContain(SHORT_LABEL);
		expect(text).toContain('Prepared by');
		expect(text).toContain('Data sources');
		expect(text).toContain('as of Oct 1, 2026');
		expect(text).toContain(SAMPLE_FOOTER);
	});

	test('a non-sample record without the Tran footer has no footer note at all', () => {
		const html = report({
			...SAMPLE_SNAPSHOT_RECORD,
			sample: false,
			options: { ...SAMPLE_SNAPSHOT_RECORD.options, tranFooter: false }
		});
		expect(html).not.toContain('data-sample-footer');
		expect(html).not.toContain('data-tran-footer');
		expect(html).not.toContain('data-provenance-chip="sample"');
	});

	test('key figures only: no chart, no notes', () => {
		const html = report(withOptions({ sections: ['keyFigures'] as SnapshotSectionKey[] }));
		const heads = h2s(html);
		expect(heads).not.toContain('Rent trend by bedroom count');
		expect(heads).not.toContain('Market notes');
		expect(heads).toContain('Key figures');
		expect(heads).toContain('Prepared by');
		expect(textOf(html)).not.toContain('reviewed by Avery Sample');
	});
});

describe('chart data tables in print', () => {
	test('narrow tables split into side-by-side blocks, every month exactly once', () => {
		expect([2, 3, 4, 5, 6].map(printBlocks)).toEqual([3, 2, 2, 1, 1]);
		const months = Array.from({ length: 24 }, (_, i) => i);
		for (const n of [1, 2, 3]) {
			const blocks = splitRows(months, n);
			expect(blocks).toHaveLength(n);
			expect(blocks.flat()).toEqual(months);
		}
		expect(splitRows([1, 2, 3, 4, 5], 3)).toEqual([[1, 2], [3, 4], [5]]);
		expect(splitRows([], 3)).toEqual([[]]);
	});

	test('the sample printout: price-to-rent 3-up, rent trend one block, no scroll-only table', () => {
		const html = report(SAMPLE_SNAPSHOT_RECORD);
		const p2r =
			/<section[^>]*data-snap-section="priceToRent"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
		expect(p2r.match(/<table/g)).toHaveLength(3);
		expect(p2r).toContain('(part 3 of 3)');
		const trend =
			/<section[^>]*data-snap-section="rentTrend"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
		expect(trend.match(/<table/g)).toHaveLength(1);
		expect(trend).not.toContain('whitespace-nowrap tabular-nums');
	});
});

describe('HUD copy', () => {
	test('strings match the UI-SPEC, ASCII only, no CMA acronym', () => {
		expect(copy.SNAPSHOT_FMR_CAPTION(2027)).toBe(
			'HUD Fair Market Rent, FY2027, by bedroom size, in dollars a month including utilities'
		);
		expect(copy.SNAPSHOT_FMR_SAMPLE_CAPTION(2027)).not.toMatch(/HUD/);
		expect(copy.SNAPSHOT_FMR_ROW_SMALL('74201')).toBe('Small Area, ZIP 74201');
		expect(copy.SNAPSHOT_FMR_ROW_AREA('X')).toBe('Area, X');
		expect(copy.SNAPSHOT_FMR_CAVEAT).toContain(
			'comparative market analysis or a professional valuation'
		);
		for (const [k, v] of Object.entries(copy)) {
			if (!k.startsWith('SNAPSHOT_FMR_')) continue;
			const s = typeof v === 'function' ? String((v as (a: unknown) => string)(2027)) : String(v);
			expect(s).not.toMatch(/\bCMA\b/);
		}
	});

	test('report-copy.ts source is ASCII only', () => {
		const src = readFileSync(new URL('./report-copy.ts', import.meta.url), 'utf8');
		expect([...src].every((c) => c.charCodeAt(0) < 128)).toBe(true);
	});

	test('dataSourcesSentence adds the HUD clause only for a real figure', () => {
		const base = dataSourcesSentence(SAMPLE_SNAPSHOT_RECORD);
		expect(base).not.toContain('HUD');
		const hud = (
			kind: 'safmr' | 'unavailable',
			sections = SAMPLE_SNAPSHOT_RECORD.options.sections
		) =>
			({
				...SAMPLE_SNAPSHOT_RECORD,
				options: { ...SAMPLE_SNAPSHOT_RECORD.options, sections },
				// Each kind with the figures it really carries (the guard refuses any other pairing).
				fmr: {
					...SAMPLE_SNAPSHOT_RECORD.fmr!,
					source: 'hud',
					kind,
					rents: kind === 'safmr' ? [900, 1000, 1200, 1500, 1800] : null,
					metro: kind === 'safmr' ? SAMPLE_SNAPSHOT_RECORD.fmr!.metro : null
				}
			}) as SnapshotRecord;
		expect(dataSourcesSentence(hud('safmr'))).toContain('HUD Fair Market Rents, FY2027');
		expect(dataSourcesSentence(hud('unavailable'))).not.toContain('HUD');
		expect(dataSourcesSentence(hud('safmr', ['keyFigures']))).not.toContain('HUD');
	});

	test('the sample record carries an invented sample block', () => {
		expect(SAMPLE_SNAPSHOT_RECORD.fmr?.source).toBe('sample');
		expect(SAMPLE_SNAPSHOT_RECORD.options.sections).toContain('hudFmr');
	});
});

describe('HUD Fair Market Rent block', () => {
	const RENTS = [900, 1000, 1200, 1500, 1800];
	const METRO = { areaName: 'Harlow Area', rents: [800, 900, 1100, 1400, 1700] };
	const withFmr = (f: Partial<NonNullable<SnapshotRecord['fmr']>> | unknown): SnapshotRecord =>
		({
			...SAMPLE_SNAPSHOT_RECORD,
			fmr: {
				fiscalYear: 2027,
				zip: '74201',
				source: 'hud',
				kind: 'safmr',
				rents: RENTS,
				metro: METRO,
				...(f as object)
			}
		}) as SnapshotRecord;
	const block = (r: SnapshotRecord) =>
		/<section[^>]*data-snapshot-fmr[\s\S]*?<\/section>/.exec(report(r))?.[0] ?? '';
	const noHudFmr = SAMPLE_SNAPSHOT_RECORD.options.sections.filter((s) => s !== 'hudFmr');

	test('safmr: caption, five headers, Small Area then Area row, caveat and attribution', () => {
		const b = block(withFmr({}));
		const t = textOf(b);
		expect(b).toContain('data-fmr-kind="safmr"');
		expect(b).toContain('print-keep');
		expect(t).toContain(
			'HUD Fair Market Rent, FY2027, by bedroom size, in dollars a month including utilities'
		);
		expect(
			[...b.matchAll(/<th[^>]*scope="col"[^>]*>([\s\S]*?)<\/th>/g)].map((m) => textOf(m[1]))
		).toEqual(['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms']);
		expect(t.indexOf('Small Area, ZIP 74201')).toBeGreaterThan(-1);
		expect(t.indexOf('Area, Harlow Area')).toBeGreaterThan(t.indexOf('Small Area, ZIP 74201'));
		expect(t).toContain('$900');
		expect(t).toContain('$1,800');
		expect(t).toContain('comparative market analysis or a professional valuation');
		expect(t).toContain(
			'Fair Market Rents, FY2027. This report is not affiliated with or endorsed by HUD.'
		);
		expect(b.match(/<table/g)).toHaveLength(1);
	});

	test('safmr without a metro prints only the Small Area row; metro adds the fallback', () => {
		const t = textOf(block(withFmr({ metro: null })));
		expect(t).toContain('Small Area, ZIP 74201');
		expect(t).not.toContain('Area, Harlow');
		const m = textOf(block(withFmr({ kind: 'metro', rents: null })));
		expect(m).toContain('Area, Harlow Area');
		expect(m).not.toContain('Small Area, ZIP');
		expect(m).toContain('HUD publishes no Small Area figure for this ZIP');
	});

	test('spans and not-on-file print one line and no table; unavailable has no caveat', () => {
		for (const kind of ['spans', 'not-on-file']) {
			const b = block(withFmr({ kind, rents: null, metro: null }));
			expect(b).not.toContain('<table');
			expect(textOf(b)).toContain('comparative market analysis');
		}
		expect(textOf(block(withFmr({ kind: 'spans', rents: null, metro: null })))).toContain(
			'two or more HUD areas'
		);
		const u = block(withFmr({ kind: 'unavailable', rents: null, metro: null }));
		expect(textOf(u)).toContain('could not be loaded when this snapshot was made');
		expect(u).not.toContain('<table');
		expect(textOf(u)).not.toContain('government benchmark');
		expect(textOf(u)).not.toContain('Source:');
	});

	test('the sample block says sample, never HUD, in the caption and rows', () => {
		const b = block(SAMPLE_SNAPSHOT_RECORD);
		const t = textOf(b);
		expect(t).toContain('Sample Fair Market Rent, FY2027');
		expect(t).toContain('These figures are invented for the sample snapshot.');
		expect(t).not.toContain('Source:');
		expect(textOf(/<caption[\s\S]*?<\/caption>/.exec(b)?.[0] ?? '')).not.toContain('HUD');
	});

	test('old, unticked and malformed records omit the block and render as before', () => {
		const plain = { ...SAMPLE_SNAPSHOT_RECORD, fmr: undefined } as SnapshotRecord;
		const before = report(withOptions({ sections: noHudFmr }));
		// A record with no fmr at all (pre-v1.4), hudFmr ticked or not, is the same page.
		expect(report({ ...plain, options: { ...plain.options, sections: noHudFmr } })).toBe(before);
		expect(report(plain)).toBe(before);
		expect(before).not.toContain('data-snapshot-fmr');
		for (const bad of [{ rents: [1, 2, 3] }, { kind: 'zzz' }, { extra: 1 }]) {
			expect(report(withFmr(bad))).toBe(before);
		}
		expect(report({ ...SAMPLE_SNAPSHOT_RECORD, fmr: 'oops' } as unknown as SnapshotRecord)).toBe(
			before
		);
	});

	test('block text carries no judgment, trend or eligibility wording', () => {
		for (const r of [
			withFmr({}),
			withFmr({ kind: 'metro', rents: null }),
			SAMPLE_SNAPSHOT_RECORD
		]) {
			expect(textOf(block(r))).not.toMatch(/\bCMA\b|trend|forecast|eligib|fair rent|market value/i);
		}
	});

	test('the report never imports the data layer', () => {
		const src = readFileSync(new URL('./SnapshotFmrBlock.svelte', import.meta.url), 'utf8');
		expect(src).not.toContain('#lib/data');
	});
});
