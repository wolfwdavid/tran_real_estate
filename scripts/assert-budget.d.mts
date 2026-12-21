// Types for assert-budget.mjs, so typed consumers can import the oracle. Keep in step with its exports.
export const BUDGET_BYTES: number;
export const HEADROOM_BYTES: number;
export const TRACKER_MAX_GZ: number;
export const HARD: RegExp[];
export const REPORT: RegExp[];
export interface Row {
	route: string;
	jsGz: number;
	cssGz: number;
	budget: number | null;
	result: 'PASS' | 'FAIL' | 'REPORT';
}
export function initialJs(dir: string, page: string): number;
export function initialCss(dir: string, page: string): number;
export function trackerChunkNames(dir: string): string[];
export function findTrackerGz(dir: string): number | null;
export function routeLimitErrors(
	route: string,
	jsGz: number,
	trackerGz: number,
	limit?: number
): string[];
export function checkBudget(
	dir: string,
	opts?: { limit?: number; expectTracker?: boolean }
): { rows: Row[]; errors: string[] };
export const CROSS_CHECK_ROUTES: string[];
export const CROSS_CHECK_EXEMPT: string[];
export function routeSetErrors(rows: Row[]): string[];
export function payloadChunkErrors(root: string): string[];
export function formatRows(rows: Row[]): string;
