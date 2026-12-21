// The only dynamic import of the grid (D-16). It sits in its own module so a test can count how many
// times the section asks for it; one attempt per page life.
export const loadGrid = () => import('./SensitivityGrid.svelte');
