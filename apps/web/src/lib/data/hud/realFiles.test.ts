import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parseHudFmr } from './load';
import { parseHudHistory } from './loadHistory';
import { parseHudSafmr } from './loadSafmr';

// The committed real files, read through the v2 loaders and checked against a plain re-decode of the raw lists.
// Nothing here names a fiscal year or an exact count, so a correct yearly refresh keeps this green.
const cum = (l: number[]) => {
	let a = 0;
	return l.map((d) => (a += d));
};
const zip = (n: number) => String(n).padStart(5, '0');
const read = (name: string) =>
	JSON.parse(
		readFileSync(resolve(__dirname, `../../../../static/data/hud-fmr/${name}.json`), 'utf8')
	) as Record<string, unknown>;
const rawFmr = read('fmr');
const rawSafmr = read('safmr');
const rawHistory = read('history');
const fmr = parseHudFmr(rawFmr);
const safmr = parseHudSafmr(rawSafmr);
const history = parseHudHistory(rawHistory);

describe('the committed real files', () => {
	test('fmr.json: every ZIP and area equals the raw lists', () => {
		const raw = rawFmr as {
			zips: number[];
			zipArea: number[];
			spanZips: number[];
			noSmall: number[];
		};
		expect(fmr.fiscalYear).toBe(rawFmr.fiscalYear);
		expect(fmr.areas.length).toBeGreaterThan(2000);
		const zips = cum(raw.zips).map(zip);
		expect(Object.keys(fmr.zips)).toHaveLength(zips.length);
		zips.forEach((z, i) => expect(fmr.zips[z]).toBe(raw.zipArea[i]));
		expect(fmr.spanZips).toEqual(cum(raw.spanZips).map(zip));
		expect(fmr.noSmall).toEqual(raw.noSmall);
	});

	test('safmr.json: figures and multi flags equal the raw lists', () => {
		const raw = rawSafmr as { zips: number[]; rents: number[]; multi: number[] };
		expect(safmr.fiscalYear).toBe(fmr.fiscalYear);
		const zips = cum(raw.zips).map(zip);
		expect(zips.length).toBeGreaterThan(30000);
		expect(Object.keys(safmr.zips)).toHaveLength(zips.length);
		zips.forEach((z, i) => {
			expect(safmr.zips[z]).toBe(i);
			expect(safmr.rents.slice(i * 5, i * 5 + 5)).toEqual(cum(raw.rents.slice(i * 5, i * 5 + 5)));
		});
		expect(safmr.multi).toEqual(cum(raw.multi).map((i) => zips[i]));
		for (const z of safmr.multi) expect(safmr.zips[z]).toBeDefined();
	});

	test('history.json: at most five years ending at the fmr year, codes equal the fmr area codes in order, last year equals fmr', () => {
		expect(history.years.at(-1)).toBe(fmr.fiscalYear);
		expect(history.years.length).toBeLessThanOrEqual(5);
		expect(history.codes).toEqual(fmr.areas.map((a) => a.code));
		const n = history.years.length;
		fmr.areas.forEach((a, i) => {
			const from = (i * n + n - 1) * 5;
			expect(history.rents.slice(from, from + 5)).toEqual(a.rent);
		});
	});
});
