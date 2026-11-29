// Types for transfer-compare.mjs. Keep in step with its exports.
export const TRANSFER_TOLERANCE_BYTES: number;
export function compareTransfer(args: { oracle: number; measured: number; tolerance?: number }): {
	ok: boolean;
	diff: number;
};
