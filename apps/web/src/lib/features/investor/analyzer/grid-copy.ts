// Every string of the rate and rent grid (28-UI-SPEC "Copywriting Contract"). Numbers only: no word here
// puts one cell above another or calls a figure good or bad. disabledReason() is reused for the
// not-available lead so the reason text is never written twice.
import { usd } from '@tran/core/format';
import { MAX_CENTS, type NullReason } from '@tran/core/finance';

export type GridMetric = 'cashFlow' | 'coc' | 'dscr';

export const GRID_TITLE = 'Rate and rent grid';
export const GRID_INTRO =
	'Each cell works out the saved deal again at that interest rate and monthly rent. Everything else stays as saved. The what-if sliders do not change this grid, and the grid never changes the deal.';
export const PICKER_LEGEND = 'Figure shown';
export const METRIC_LABELS: Record<GridMetric, string> = {
	cashFlow: 'Monthly cash flow',
	coc: 'Cash-on-cash',
	dscr: 'DSCR'
};
export const AXIS_LINE = 'Interest rates run down the side. Monthly rents run across the top.';
export const SCROLL_HINT = 'Swipe or scroll sideways to see every rent.';
export const CORNER_HEADER = 'Rate';
export const SAVED_WORD = 'saved';
export const SAVED_CELL = 'Saved';
export const FLAG_CASH = 'below $0';
export const FLAG_DSCR = 'below 1.0';
export const FOOTNOTE_CASH = `Cells marked "${FLAG_CASH}" have a monthly cash flow under zero at that rate and rent.`;
export const FOOTNOTE_DSCR = `Cells marked "${FLAG_DSCR}" have a DSCR under 1.0 at that rate and rent.`;
export const NOT_ADVICE_LINE =
	'Arithmetic on the inputs you saved. Not investment, legal, or tax advice.';
export const NOT_AVAILABLE_SR = 'Not available';
export const LOADING = 'Loading the grid…';
export const LOAD_FAILED = 'The grid could not load. Reload the page to try again.';
export const GATE_NOTES = {
	'not-saved': 'Save this deal to see the grid. The grid is built from the deal as saved.',
	unsaved: 'This deal has unsaved changes. Save them to see the grid for the deal as saved.',
	'unavailable-lead': 'The grid is not available for this deal.'
} as const;

/** The Results panel's reasons in lower case, for the "{metric} is not available" sentence. */
const REASON: Record<NullReason, string> = {
	'no-loan': 'no loan',
	'no-cash-invested': 'no cash invested',
	'needs-interest-rate': 'needs interest rate',
	'no-rent': 'needs monthly rent',
	'no-price': 'needs purchase price'
};

export const caption = (metric: GridMetric): string =>
	`${METRIC_LABELS[metric]} at each interest rate and monthly rent`;
export const announceMetric = (metric: GridMetric): string =>
	`Grid now shows ${METRIC_LABELS[metric]}.`;
export const metricUnavailable = (metric: GridMetric, reason: NullReason | null): string =>
	`${METRIC_LABELS[metric]} is not available for this deal${reason === null ? '' : `: ${REASON[reason]}`}.`;

/** One sentence per cause, joined by a space. Rent never drops at the low end (the lowest step is 20%). */
export function droppedNote(
	dropped: { rateLow: number; rateHigh: number; rentLow: number; rentHigh: number },
	counts: { rows: number; cols: number }
): string {
	const tail = 'and the saved deal is not in the middle.';
	const out: string[] = [];
	if (dropped.rateLow > 0)
		out.push(`Rates below 0% are left out, so this grid has ${counts.rows} rate rows ${tail}`);
	if (dropped.rateHigh > 0)
		out.push(`Rates above 25% are left out, so this grid has ${counts.rows} rate rows ${tail}`);
	if (dropped.rentLow > 0 || dropped.rentHigh > 0)
		out.push(
			`Rents above ${usd(MAX_CENTS)} are left out, so this grid has ${counts.cols} rent columns ${tail}`
		);
	return out.join(' ');
}
