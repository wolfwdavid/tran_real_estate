import { describe, expect, test } from 'vitest';
import type { FmrData, SafmrData } from '@tran/core/markets';
import { smallAreaView } from './smallArea';

// One fiscal year across both stubs (D-21), plus one deliberately mismatched file.
const FMR: FmrData = {
	fiscalYear: 2027,
	areas: [
		{ code: 'A1', name: 'Tulsa, OK HUD Metro FMR Area', rent: [800, 900, 1217, 1500, 1700] },
		{ code: 'A2', name: 'Plain County, OK', rent: [500, 600, 700, 900, 1000] }
	],
	zips: { '74101': 0, '74103': 0, '73001': 1 },
	spanZips: ['74102'],
	noSmall: [1]
};
const SAFMR: SafmrData = {
	fiscalYear: 2027,
	zips: { '74101': 0, '74103': 1, '74104': 2 },
	rents: [1, 2, 1300, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
	multi: ['74103']
};
const base = { fmr: FMR, safmr: SAFMR, safmrFailed: false, column: 2 as const };

describe('smallAreaView', () => {
	test('safmr figure carries the metro with code, name and rent', () => {
		expect(smallAreaView({ ...base, zip: '74101' })).toEqual({
			kind: 'safmr',
			fiscalYear: 2027,
			column: 2,
			rentDollars: 1300,
			metro: { areaCode: 'A1', areaName: 'Tulsa, OK HUD Metro FMR Area', rentDollars: 1217 }
		});
	});

	test('safmr with no metro row keeps metro null', () => {
		const v = smallAreaView({ ...base, zip: '74104' });
		expect(v).toMatchObject({ kind: 'safmr', metro: null });
	});

	test('noSmall area: metro fallback with code and name, safmr not needed', () => {
		const v = smallAreaView({ ...base, safmr: null, zip: '73001' });
		expect(v).toEqual({
			kind: 'metro-fallback',
			fiscalYear: 2027,
			column: 2,
			areaCode: 'A2',
			areaName: 'Plain County, OK',
			rentDollars: 700
		});
	});

	test('safmr not yet loaded: small-loading with the metro figure', () => {
		const v = smallAreaView({ ...base, safmr: null, zip: '74101' });
		expect(v).toMatchObject({
			kind: 'small-loading',
			metro: { areaCode: 'A1', rentDollars: 1217 }
		});
	});

	test('small-loading without a metro row carries null', () => {
		expect(smallAreaView({ ...base, safmr: null, zip: '99999' })).toMatchObject({
			kind: 'small-loading',
			metro: null
		});
	});

	test('failed load: safmr-failed with no figure fields', () => {
		const v = smallAreaView({ ...base, safmr: null, safmrFailed: true, zip: '74101' });
		expect(v).toEqual({ kind: 'safmr-failed' });
	});

	test('a failed flag does not matter for an area that never needs safmr', () => {
		const v = smallAreaView({ ...base, safmr: null, safmrFailed: true, zip: '73001' });
		expect(v.kind).toBe('metro-fallback');
	});

	test('a ZIP safmr lists under several areas is spans', () => {
		expect(smallAreaView({ ...base, zip: '74103' })).toEqual({ kind: 'spans' });
	});

	test('a ZIP in neither file is unknown', () => {
		expect(smallAreaView({ ...base, zip: '99999' })).toEqual({ kind: 'unknown' });
	});

	test('a safmr from another fiscal year gives no Small Area figure', () => {
		const v = smallAreaView({ ...base, safmr: { ...SAFMR, fiscalYear: 2026 }, zip: '74101' });
		expect(v.kind).toBe('unknown');
		const m = smallAreaView({ ...base, safmr: { ...SAFMR, fiscalYear: 2026 }, zip: '73001' });
		expect(m.kind).toBe('metro-fallback');
	});
});
