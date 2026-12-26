// History panel strings (30-UI-SPEC Part 2). Imported only by FmrHistory.svelte so they ship in the
// lazy chunk; the Show/Hide labels live in copy.ts because the eager block needs them.
export const FMR_HISTORY_LOADING = 'Loading past years…';
export const FMR_HISTORY_FAILED = 'The past years could not be loaded.';
export const FMR_HISTORY_EMPTY = 'No past years on file for this area.';
export const FMR_HISTORY_REGION = 'Fair Market Rent by fiscal year';
export const FMR_HISTORY_GAP = 'Not comparable';
export const FMR_HISTORY_GAP_NOTE = 'Not comparable: HUD defined this area differently that year.';
export const FMR_HISTORY_SELECTED_SR = ' (selected size)';
export const FMR_HISTORY_YEAR_HEADER = 'Fiscal year';
export const FMR_HISTORY_COLUMNS = [
	'Studio',
	'1 bedroom',
	'2 bedrooms',
	'3 bedrooms',
	'4 bedrooms'
] as const;

export const fmrHistoryCaption = (area: string): string =>
	`HUD Fair Market Rent by fiscal year, ${area}. These are area-wide figures, not this ZIP's Small Area figure.`;
