// The grid strings the eager analyzer page needs (section title, gate notes, loading and failure lines).
// Kept apart from grid-copy.ts so the page's shared chunk does not carry the grid's own copy (28-03).
export const GRID_TITLE = 'Rate and rent grid';
export const LOADING = 'Loading the grid…';
export const LOAD_FAILED = 'The grid could not load. Reload the page to try again.';
export const GATE_NOTES = {
	'not-saved': 'Save this deal to see the grid. The grid is built from the deal as saved.',
	unsaved: 'This deal has unsaved changes. Save them to see the grid for the deal as saved.',
	'unavailable-lead': 'The grid is not available for this deal.'
} as const;
