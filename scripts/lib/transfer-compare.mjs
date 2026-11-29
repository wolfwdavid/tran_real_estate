// Compares the JS size oracle (assert-budget) with a measured browser transfer (BUDGET-01).
//
// Scope: both numbers are gzip level 9 of decoded .js bodies, service worker excluded. The 1 KB
// tolerance covers CDN gzip skew (about 0.25 KB) only. The analytics tracker chunk (about 0.84 KB,
// not counted by the oracle) is subtracted by the caller as an explicitly named allowance, never
// absorbed here. The tolerance is smaller than the 2 KB headroom requirement, so an oracle pass at
// 58 KB implies a real transfer under 60 KB.
export const TRANSFER_TOLERANCE_BYTES = 1024;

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
