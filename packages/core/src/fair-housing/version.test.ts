import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ALLOW_PHRASES } from './allow.js';
import { LEXICON } from './lexicon.js';
import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from './version.js';

const digest = (lexicon: unknown, allow: unknown) =>
	createHash('sha256')
		.update(JSON.stringify([lexicon, allow]))
		.digest('hex');

// Editing LEXICON or ALLOW_PHRASES changes the digest: bump LEXICON_VERSION and re-pin.
const PINNED = '2026-12-09.1:b4c045a73ed658b6002e1c1221bbfda603fc9ce21ca062c2fd8b1cece6afe0f7';

describe('lexicon version', () => {
	it('entry count matches the lexicon', () => {
		expect(LEXICON_ENTRY_COUNT).toBe(LEXICON.length);
	});

	it('pins version and content digest together', () => {
		expect(`${LEXICON_VERSION}:${digest(LEXICON, ALLOW_PHRASES)}`).toBe(PINNED);
	});

	it('digest changes when a pattern changes (the pin is not vacuous)', () => {
		const mutated = LEXICON.map((e, i) => (i === 0 ? { ...e, pattern: e.pattern + 'x' } : e));
		expect(digest(mutated, ALLOW_PHRASES)).not.toBe(digest(LEXICON, ALLOW_PHRASES));
	});

	it('digest changes when an allow phrase changes', () => {
		expect(digest(LEXICON, [...ALLOW_PHRASES, 'x'])).not.toBe(digest(LEXICON, ALLOW_PHRASES));
	});
});
