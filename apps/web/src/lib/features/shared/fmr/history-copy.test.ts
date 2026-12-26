import { describe, expect, test } from 'vitest';
import * as copy from './history-copy';

const COMPARISON = /%|\b(above|below|higher|lower|more than|less than)\b/i;
const JUDGMENT = /\b(overpriced|underpriced|deal|appraisal|value|bargain|should|recommend)\b/i;
const TREND = /trend|forecast|change|growth|rise|fall|increase|decrease|percent|arrow|chart/i;

const all = [
	...(Object.values(copy).filter((v) => typeof v === 'string') as string[]),
	...copy.FMR_HISTORY_COLUMNS,
	copy.fmrHistoryCaption('Tulsa, OK HUD Metro FMR Area')
];

describe('history copy', () => {
	test('exact strings', () => {
		expect(copy.FMR_HISTORY_LOADING).toBe('Loading past years…');
		expect(copy.FMR_HISTORY_FAILED).toBe('The past years could not be loaded.');
		expect(copy.FMR_HISTORY_EMPTY).toBe('No past years on file for this area.');
		expect(copy.FMR_HISTORY_GAP).toBe('Not comparable');
		expect(copy.FMR_HISTORY_GAP_NOTE).toBe(
			'Not comparable: HUD defined this area differently that year.'
		);
		expect(copy.fmrHistoryCaption('X Area')).toBe(
			"HUD Fair Market Rent by fiscal year, X Area. These are area-wide figures, not this ZIP's Small Area figure."
		);
	});

	test('the Show/Hide labels are not defined here', () => {
		expect(copy).not.toHaveProperty('FMR_HISTORY_SHOW');
		expect(copy).not.toHaveProperty('FMR_HISTORY_HIDE');
	});

	test.each(all.map((s) => [s]))('no comparison, judgment or trend wording in %j', (s) => {
		expect(s).not.toMatch(COMPARISON);
		expect(s).not.toMatch(JUDGMENT);
		expect(s).not.toMatch(TREND);
	});
});
