// Tests for scripts/lib/transfer-compare.mjs: the oracle must match a measured transfer exactly.
import { describe, expect, test } from 'vitest';
import { TRANSFER_TOLERANCE_BYTES, compareTransfer } from './lib/transfer-compare.mjs';

describe('compareTransfer', () => {
	test('tolerance is 0 bytes', () => {
		expect(TRANSFER_TOLERANCE_BYTES).toBe(0);
	});

	test('rejects an oracle that undercounts by 3,070 B', () => {
		expect(compareTransfer({ oracle: 59780, measured: 62850 })).toEqual({
			ok: false,
			diff: 3070
		});
	});

	test('accepts an exact match', () => {
		expect(compareTransfer({ oracle: 62850, measured: 62850 })).toEqual({ ok: true, diff: 0 });
	});

	test('rejects a 902 B undercount at the default tolerance', () => {
		expect(compareTransfer({ oracle: 1000, measured: 1902 })).toEqual({ ok: false, diff: 902 });
	});

	test('an explicit tolerance still widens the check', () => {
		expect(compareTransfer({ oracle: 61950, measured: 62850, tolerance: 1024 }).ok).toBe(true);
	});

	test('rejects an overcount at the default tolerance', () => {
		const r = compareTransfer({ oracle: 64000, measured: 62850 });
		expect(r).toEqual({ ok: false, diff: -1150 });
	});

	test('non-finite input is a TypeError', () => {
		expect(() => compareTransfer({ oracle: NaN, measured: 1 })).toThrow(TypeError);
	});
});
