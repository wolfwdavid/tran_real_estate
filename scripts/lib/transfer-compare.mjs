// Compares the JS size oracle (assert-budget) with a measured browser transfer (BUDGET-01).
//
// Scope: both numbers are gzip level 9 of the same decoded .js bodies, service worker excluded, so
// the expected skew is 0 and any difference is a real measurement gap. The analytics tracker chunk
// (not counted by the oracle) is subtracted by the caller as an explicitly named allowance, never
// absorbed here.
export const TRANSFER_TOLERANCE_BYTES = 0;

/**
 * @param {{ oracle: number; measured: number; tolerance?: number }} args
 * @returns {{ ok: boolean; diff: number }} diff = measured - oracle
 */
export function compareTransfer({ oracle, measured, tolerance = TRANSFER_TOLERANCE_BYTES }) {
	for (const n of [oracle, measured, tolerance]) {
		if (typeof n !== 'number' || !Number.isFinite(n)) {
			throw new TypeError('compareTransfer needs finite numbers');
		}
	}
	const diff = measured - oracle;
	return { ok: Math.abs(diff) <= tolerance, diff };
}
