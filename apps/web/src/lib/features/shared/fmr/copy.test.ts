import { describe, expect, test } from 'vitest';
import * as copy from './copy';

const JUDGMENT_UNIT = /\b(overpriced|underpriced|deal|appraisal|value)\b/i; // renter fair-rent-ui.test.ts
const JUDGMENT_E2E =
	/\b(value|fair rent|market value|appraisal|appraised|overpriced|underpriced|bargain|good deal|guarantee|should|recommend)\b/i;
const COMPARISON = /%|\b(above|below|higher|lower|more than|less than)\b/i;

const strings = Object.entries(copy).filter(([, v]) => typeof v === 'string') as [string, string][];
const sampleParts = { fy: 2027, area: 'Sampleville Metro', column: 2 as const, amount: '$1,500' };
const hudParts = {
	fy: 2027,
	area: 'Tulsa, OK HUD Metro FMR Area',
	column: 2 as const,
	amount: '$1,217'
};
const safmrParts = { fy: 2027, zip: '74101', column: 2 as const, amount: '$1,300' };
const areaParts = { area: 'Tulsa, OK HUD Metro FMR Area', column: 2 as const, amount: '$1,217' };
const everyString = [
	...strings.map(([, v]) => v),
	copy.fmrLineHud(hudParts),
	copy.fmrLineSample(sampleParts),
	copy.fmrLineSafmr(safmrParts),
	copy.fmrAreaLine(areaParts),
	copy.bedsLabel(0),
	copy.bedsLabel(1),
	copy.bedsLabel(4)
];

describe('fmr copy', () => {
	test('the HUD figure line', () => {
		expect(copy.fmrLineHud(hudParts)).toBe(
			'HUD Fair Market Rent, FY2027, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month including utilities'
		);
	});

	test('the Small Area strings are verbatim', () => {
		expect(copy.fmrLineSafmr(safmrParts)).toBe(
			'HUD Small Area Fair Market Rent, FY2027, ZIP 74101, 2 bedrooms: $1,300 a month including utilities'
		);
		expect(copy.fmrAreaLine(areaParts)).toBe(
			'HUD area Fair Market Rent, Tulsa, OK HUD Metro FMR Area, 2 bedrooms: $1,217 a month'
		);
		expect(copy.FMR_FALLBACK_NOTE).toBe(
			'HUD publishes no Small Area figure for this ZIP, so the area figure is shown.'
		);
		expect(copy.FMR_SMALL_LOADING).toBe('Checking for a ZIP-level figure…');
		expect(copy.FMR_SMALL_FAILED).toBe('The ZIP-level figure could not be loaded.');
		expect(copy.FMR_RETRY).toBe('Try again');
		expect(copy.FMR_SMALL_FAILED).not.toMatch(/not on file/i);
	});

	test.each([
		[0, 'studio'],
		[1, '1 bedroom'],
		[2, '2 bedrooms'],
		[3, '3 bedrooms'],
		[4, '4 bedrooms']
	] as const)('bedsLabel(%i) is %j', (n, label) => {
		expect(copy.bedsLabel(n)).toBe(label);
	});

	test('fyLabel', () => {
		expect(copy.fyLabel(2027)).toBe('FY2027');
	});

	test('the sample line starts "Sample Fair Market Rent, FY" and names no HUD', () => {
		const line = copy.fmrLineSample(sampleParts);
		expect(line.startsWith('Sample Fair Market Rent, FY2027,')).toBe(true);
		expect(line).toBe(
			'Sample Fair Market Rent, FY2027, Sampleville Metro, 2 bedrooms: $1,500 a month including utilities'
		);
	});

	test.each(['FMR_CAVEAT_SAMPLE', 'FMR_OVER_SAMPLE'] as const)('%s never says HUD', (k) => {
		expect(copy[k]).not.toMatch(/HUD/);
	});

	test('the sample note names HUD on purpose', () => {
		expect(copy.FMR_NOTE_SAMPLE).toMatch(/HUD/);
	});

	test('state lines are verbatim', () => {
		expect(copy.FMR_SPANS).toBe(
			'No single HUD Fair Market Rent for this ZIP: it spans two or more HUD areas.'
		);
		expect(copy.FMR_UNKNOWN).toBe('No HUD Fair Market Rent on file for this ZIP.');
		expect(copy.FMR_OVER_HUD).toBe('HUD publishes Fair Market Rents up to 4 bedrooms.');
		expect(copy.FMR_OVER_SAMPLE).toBe('Sample Fair Market Rents go up to 4 bedrooms.');
		expect(copy.FMR_HEADING).toBe('Fair Market Rent benchmark');
		expect(copy.FMR_TAG_HUD).toBe('HUD benchmark');
		expect(copy.FMR_LOADING).toBe('Checking Fair Market Rent…');
	});

	test('the note keeps the D-06 order and the link target', () => {
		expect(copy.FMR_NOTE_1).toMatch(/^HUD generally sets this figure at about the 40th percentile/);
		expect(copy.FMR_NOTE_1).toMatch(/not a market rent, a price limit or an offer\.$/);
		expect(copy.FMR_NOTE_2).toMatch(/utilities/);
		expect(copy.FMR_NOTE_3).toMatch(/housing authority/);
		expect(copy.FMR_NOTE_3).toMatch(/ZIP-level/);
		expect(copy.FMR_NOTE_LINK).toBe("Read more on HUD's Fair Market Rent page");
		expect(copy.FMR_NOTE_LINK_HREF).toBe('https://www.huduser.gov/portal/datasets/fmr.html');
		expect(copy.FMR_NOTE_5).toMatch(/not affiliated with, endorsed by or certified by/);
		expect(copy.FMR_NOTE_SUMMARY).toBe('What is this?');
		expect(copy.FMR_NOTE_SUMMARY_SR).toBe('about the Fair Market Rent benchmark');
	});

	test('the history control labels are verbatim and live in copy.ts', () => {
		expect(copy.FMR_HISTORY_SHOW).toBe('Show past years');
		expect(copy.FMR_HISTORY_HIDE).toBe('Hide past years');
	});

	test('there is a non-trivial number of strings under test', () => {
		expect(strings.length).toBeGreaterThanOrEqual(20);
	});

	test.each(everyString.map((s) => [s]))('no judgment wording in %j', (s) => {
		expect(s).not.toMatch(JUDGMENT_UNIT);
		expect(s).not.toMatch(JUDGMENT_E2E);
	});

	test.each(everyString.map((s) => [s]))('no comparison wording in %j', (s) => {
		expect(s).not.toMatch(COMPARISON);
	});
});
