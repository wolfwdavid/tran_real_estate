import { describe, expect, it } from 'vitest';
import { segmentText } from './segment.js';
import type { Finding } from './types.js';

const fh = (start: number, end: number, phrase: string): Finding => ({
	id: `f${start}`,
	start,
	end,
	severity: 'block',
	phrase,
	members: []
});

describe('segmentText', () => {
	const join = (segs: ReturnType<typeof segmentText>, text: string): string =>
		segs
			.map((s) => (s.kind === 'text' ? s.value : text.slice(s.finding.start, s.finding.end)))
			.join('');

	it('splits around findings and reproduces the input', () => {
		const text = 'a no kids b';
		const f = fh(2, 9, 'no kids');
		const segs = segmentText(text, [f]);
		expect(segs).toEqual([
			{ kind: 'text', value: 'a ' },
			{ kind: 'finding', finding: f },
			{ kind: 'text', value: ' b' }
		]);
		expect(join(segs, text)).toBe(text);
	});

	it('returns one text segment with no findings', () => {
		expect(segmentText('hello', [])).toEqual([{ kind: 'text', value: 'hello' }]);
	});

	it('produces no empty text segments at the edges', () => {
		const text = 'no kids and adults only';
		const a = fh(0, 7, 'no kids');
		const b = fh(12, 23, 'adults only');
		const segs = segmentText(text, [b, a]);
		expect(segs).toEqual([
			{ kind: 'finding', finding: a },
			{ kind: 'text', value: ' and ' },
			{ kind: 'finding', finding: b }
		]);
		expect(segs.every((s) => s.kind !== 'text' || s.value !== '')).toBe(true);
		expect(join(segs, text)).toBe(text);
	});

	it('skips a finding that overlaps the previous one', () => {
		const segs = segmentText('abcdef', [fh(0, 4, 'abcd'), fh(2, 6, 'cdef')]);
		expect(segs.filter((s) => s.kind === 'finding')).toHaveLength(1);
	});
});
