import { describe, expect, it } from 'vitest';
import { checkFairHousing } from './check.js';
import { EXAMPLE_AD, EXAMPLE_PHRASES } from './example.js';
import { LEXICON } from './lexicon.js';

describe('EXAMPLE_AD', () => {
	const findings = checkFairHousing(EXAMPLE_AD);

	it('is short', () => expect(EXAMPLE_AD.length).toBeLessThan(300));

	it('has exactly the 3 expected findings, in order', () => {
		expect(findings.map((f) => f.phrase)).toEqual(EXAMPLE_PHRASES.map((e) => e.phrase));
		expect(findings.map((f) => f.members.map((m) => m.entryId))).toEqual(
			EXAMPLE_PHRASES.map((e) => [e.entryId])
		);
		expect(findings.map((f) => f.severity)).toEqual(EXAMPLE_PHRASES.map((e) => e.severity));
	});

	it('shows both severities', () => {
		const sev = new Set(findings.map((f) => f.severity));
		expect(sev).toEqual(new Set(['block', 'warn']));
	});

	it('uses phrases that are lexicon examples', () => {
		for (const { phrase, entryId } of EXAMPLE_PHRASES) {
			expect(LEXICON.find((e) => e.id === entryId)?.examples).toContain(phrase);
		}
	});

	it('avoids verdict words', () => {
		expect(EXAMPLE_AD).not.toMatch(/\b(pass|passes|compliant|clear|safe)\b/i);
	});
});
