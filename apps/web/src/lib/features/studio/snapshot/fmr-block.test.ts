// buildFmrBlock: every case returns a figure or a reason, never a guess (D-13, D-14, D-20).
import { describe, expect, it } from 'vitest';
import { sampleFmrData, type FmrData, type SafmrData } from '@tran/core/markets';
import { buildFmrBlock } from './fmr-block';

// Invented data. Areas: 0 has Small Area figures, 1 is noSmall.
const FMR: FmrData = {
	fiscalYear: 2027,
	areas: [
		{ code: 'A', name: 'Alpha Metro, ZZ', rent: [800, 900, 1100, 1400, 1600] },
		{ code: 'B', name: 'Beta County, ZZ', rent: [700, 750, 900, 1200, 1300] }
	],
	zips: { '11111': 0, '22222': 1, '33333': 0 },
	spanZips: ['44444'],
	noSmall: [1]
};
const SAFMR: SafmrData = {
	fiscalYear: 2027,
	zips: { '11111': 0, '44444': 1 },
	rents: [900, 1000, 1200, 1500, 1700, 500, 600, 700, 800, 900],
	multi: ['44444']
};
const base = {
	fmr: FMR,
	safmr: SAFMR,
	safmrFailed: false,
	source: 'hud' as const,
	fiscalYear: 2027
};

describe('buildFmrBlock (real files)', () => {
	it('a ZIP with a Small Area figure is kind safmr with the metro figures alongside', () => {
		expect(buildFmrBlock({ ...base, zip: '11111' })).toEqual({
			fiscalYear: 2027,
			zip: '11111',
			source: 'hud',
			kind: 'safmr',
			rents: [900, 1000, 1200, 1500, 1700],
			metro: { areaName: 'Alpha Metro, ZZ', rents: [800, 900, 1100, 1400, 1600] }
		});
	});

	it('a noSmall ZIP is kind metro with no Small Area figure', () => {
		const b = buildFmrBlock({ ...base, safmr: null, zip: '22222' });
		expect(b.kind).toBe('metro');
		expect(b.rents).toBeNull();
		expect(b.metro).toEqual({ areaName: 'Beta County, ZZ', rents: [700, 750, 900, 1200, 1300] });
	});

	it('a spanning ZIP and an unknown ZIP carry no figure', () => {
		for (const [zip, kind] of [
			['44444', 'spans'],
			['99999', 'not-on-file']
		] as const) {
			expect(buildFmrBlock({ ...base, zip })).toEqual({
				fiscalYear: 2027,
				zip,
				source: 'hud',
				kind,
				rents: null,
				metro: null
			});
		}
	});

	it('a missing fmr file is unavailable with the supplied year, never a figure', () => {
		const b = buildFmrBlock({ ...base, fmr: null, zip: '11111', fiscalYear: 2026 });
		expect(b).toEqual({
			fiscalYear: 2026,
			zip: '11111',
			source: 'hud',
			kind: 'unavailable',
			rents: null,
			metro: null
		});
	});

	it('a failed or still-null Small Area file for a ZIP that needs it is unavailable', () => {
		for (const safmrFailed of [true, false]) {
			const b = buildFmrBlock({ ...base, safmr: null, safmrFailed, zip: '11111' });
			expect(b.kind).toBe('unavailable');
			expect(b.rents).toBeNull();
			expect(b.metro).toBeNull();
		}
	});

	it('a ZIP only in the metro file, with the Small Area file loaded, falls back to the metro figure', () => {
		const b = buildFmrBlock({ ...base, zip: '33333' });
		expect(b.kind).toBe('metro');
		expect(b.metro?.rents).toEqual([800, 900, 1100, 1400, 1600]);
	});

	it('always stores exactly five integer bedroom sizes and only the allowed keys', () => {
		const b = buildFmrBlock({ ...base, zip: '11111' });
		expect(b.rents).toHaveLength(5);
		expect(Object.keys(b).sort()).toEqual([
			'fiscalYear',
			'kind',
			'metro',
			'rents',
			'source',
			'zip'
		]);
	});
});

describe('buildFmrBlock (sample source)', () => {
	const sample = sampleFmrData(
		{
			areas: [
				{
					id: 's1',
					name: 'Sample Metro',
					zipCodes: ['74201'],
					rent: [1, 2, 3, 4, 5].map((n) => n * 100)
				}
			]
		},
		2027
	);
	it('uses the metro-only path and labels the source sample', () => {
		const b = buildFmrBlock({
			fmr: sample,
			safmr: null,
			safmrFailed: false,
			zip: '74201',
			source: 'sample',
			fiscalYear: 2027
		});
		expect(b).toEqual({
			fiscalYear: 2027,
			zip: '74201',
			source: 'sample',
			kind: 'metro',
			rents: null,
			metro: { areaName: 'Sample Metro', rents: [100, 200, 300, 400, 500] }
		});
	});
	it('an unlisted sample ZIP is not-on-file', () => {
		const b = buildFmrBlock({
			fmr: sample,
			safmr: null,
			safmrFailed: false,
			zip: '74299',
			source: 'sample',
			fiscalYear: 2027
		});
		expect(b.kind).toBe('not-on-file');
		expect(b.rents).toBeNull();
	});
});
