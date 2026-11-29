// Tests for scripts/lib/transfer-compare.mjs: the oracle must match a measured transfer within 1 KB.
import { describe, expect, test } from 'vitest';
import { TRANSFER_TOLERANCE_BYTES, compareTransfer } from './lib/transfer-compare.mjs';

describe('compareTransfer', () => {
	test('tolerance is 1024 bytes', () => {
		expect(TRANSFER_TOLERANCE_BYTES).toBe(1024);
	});

	test('rejects an oracle that undercounts by 3,070 B', () => {
		expect(compareTransfer({ oracle: 59780, measured: 62850, tolerance: 1024 })).toEqual({
			ok: false,
			diff: 3070
		});
	});

	test('accepts an exact match', () => {
		expect(compareTransfer({ oracle: 62850, measured: 62850, tolerance: 1024 })).toEqual({
			ok: true,
			diff: 0
		});
	});

	test('accepts a 900 B skew', () => {
		expect(compareTransfer({ oracle: 61950, measured: 62850, tolerance: 1024 }).ok).toBe(true);
	});

	test('rejects an overcount beyond tolerance too', () => {
		const r = compareTransfer({ oracle: 64000, measured: 62850 });
		expect(r).toEqual({ ok: false, diff: -1150 });
	});

	test('non-finite input is a TypeError', () => {
		expect(() => compareTransfer({ oracle: NaN, measured: 1 })).toThrow(TypeError);
	});
});
