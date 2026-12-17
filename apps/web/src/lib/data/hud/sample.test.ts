import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { fmrSource, lookupFmr, SAMPLE_ZIP3 } from '@tran/core/markets';
import { loadSampleFmr } from './sample';
import { parseHudFmr } from './load';

describe('loadSampleFmr', () => {
	test('returns three invented areas and six sample ZIPs for the given year, no spanZips', async () => {
		const d = await loadSampleFmr(2027);
		expect(d.fiscalYear).toBe(2027);
		expect(d.areas).toHaveLength(3);
		expect(Object.keys(d.zips).sort()).toEqual([
			'70201',
			'70204',
			'74201',
			'74203',
			'85801',
			'85806'
		]);
		expect(d.spanZips).toEqual([]);
	});

	test('the year is the caller’s, so a later year never looks stale', async () => {
		expect((await loadSampleFmr(2031)).fiscalYear).toBe(2031);
	});

	test('a sample ZIP finds its area; a sample-prefix ZIP not in the fixture and a real ZIP are unknown', async () => {
		const d = await loadSampleFmr(2027);
		expect(lookupFmr(d, '74201', 2)).toMatchObject({ kind: 'area', areaCode: 'fmr-742' });
		expect(lookupFmr(d, '74299', 2)).toEqual({ kind: 'unknown' });
		expect(lookupFmr(d, '74103', 2)).toEqual({ kind: 'unknown' });
	});

	test('no area name claims to be HUD', async () => {
		for (const a of (await loadSampleFmr(2027)).areas) expect(a.name).not.toMatch(/HUD/);
	});

	test('sample and real ZIP sets are disjoint and every sample ZIP routes to sample', async () => {
		const sample = Object.keys((await loadSampleFmr(2027)).zips);
		const real = parseHudFmr(
			JSON.parse(
				readFileSync(resolve(__dirname, '../../../../static/data/hud-fmr/fmr.json'), 'utf8')
			)
		);
		for (const z of sample) {
			expect(SAMPLE_ZIP3).toContain(z.slice(0, 3));
			expect(Object.hasOwn(real.zips, z), z).toBe(false);
			expect(real.spanZips).not.toContain(z);
			expect(fmrSource(z, true)).toBe('sample');
			expect(fmrSource(z, false)).toBe('none');
		}
		for (const z of Object.keys(real.zips)) {
			expect(SAMPLE_ZIP3).not.toContain(z.slice(0, 3));
		}
	});
});
