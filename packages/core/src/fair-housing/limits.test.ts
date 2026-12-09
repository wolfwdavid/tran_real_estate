import { describe, expect, it } from 'vitest';
import { checkFairHousing } from './check.js';
import { LEXICON } from './lexicon.js';

// ReDoS guard for the checker page's 5,000-character input cap (T-22-01).
const fill = (unit: string) => unit.repeat(Math.ceil(5000 / unit.length)).slice(0, 5000);
const inputs: [string, string][] = [
	['repeated lexicon prefix', fill('no kid')],
	['repeated example phrase', fill('no kids ')],
	['one repeated character', fill('a')],
	['all whitespace', fill(' ')],
	['repeated no-space tokens', fill('x-')],
	['repeated first-example prefixes', fill(LEXICON[0].examples[0].slice(0, -1))]
];

describe('checkFairHousing on 5,000-character adversarial input', () => {
	it.each(inputs)('finishes under 1,000 ms: %s', (_name, text) => {
		expect(text).toHaveLength(5000);
		const t0 = performance.now();
		checkFairHousing(text);
		expect(performance.now() - t0).toBeLessThan(1000);
	});
});
