import type { Severity } from './types.js';

/** Invented sample listing text for the public checker page. No real address, name or brand. */
export const EXAMPLE_AD =
	'Sunny two-bedroom with a renovated kitchen, perfect for singles. Quiet street near great schools with low crime and an easy commute.';

/** The phrases the checker must flag in EXAMPLE_AD, in order (example.test.ts proves it). */
export const EXAMPLE_PHRASES: readonly { phrase: string; entryId: string; severity: Severity }[] = [
	{ phrase: 'perfect for singles', entryId: 'familial.singles', severity: 'block' },
	{ phrase: 'great schools', entryId: 'race.schools', severity: 'warn' },
	{ phrase: 'low crime', entryId: 'race.crime', severity: 'warn' }
];
