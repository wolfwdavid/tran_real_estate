// Summary copy contract (28-UI-SPEC): exact builder outputs and a sweep proving no string reads as
// an appraisal, a market price or advice. Banned fragments live in this test file only.
import { describe, expect, test } from 'vitest';
import { checkAdviceLanguage } from '@tran/core/finance';
import * as copy from './summary-copy';

describe('builders', () => {
	test('exact outputs', () => {
		expect(copy.propertyLabel(3)).toBe('Property 3');
		expect(copy.unitsCell(3, 4)).toBe('3 of 4 occupied');
		expect(copy.lastEntered('2026-12-12')).toBe('Last entered 12 Dec 2026');
		expect(copy.documentTitle('2026-12-21')).toBe('Portfolio summary - 2026-12-21');
	});
	test('subtitle singular and plural', () => {
		expect(copy.subtitle(1, 1)).toBe('1 property · 1 unit');
		expect(copy.subtitle(2, 5)).toBe('2 properties · 5 units');
	});
});

const SAMPLES: Record<string, unknown[][]> = {
	documentTitle: [['2026-12-21']],
	propertyLabel: [[1], [12]],
	unitLabel: [[1], [3]],
	unitsCell: [[3, 4]],
	lastEntered: [['2026-12-12']],
	subtitle: [
		[1, 1],
		[2, 5]
	]
};

function collect(): string[] {
	const out: string[] = [];
	const walk = (v: unknown) => {
		if (typeof v === 'string') out.push(v);
		else if (v && typeof v === 'object') Object.values(v).forEach(walk);
	};
	for (const [name, value] of Object.entries(copy)) {
		if (typeof value === 'function') {
			const calls = SAMPLES[name];
			if (!calls) throw new Error(`copy.${name} has no sample call in summary-copy.test.ts`);
			for (const args of calls) out.push((value as (...a: unknown[]) => string)(...args));
		} else walk(value);
	}
	return out;
}

const BANNED_FRAGMENTS = [
	/market\s+value/i,
	/\bapprais\w*/i,
	/\bvaluation\w*/i,
	/\bworth\b/i,
	/\bshould\b/i,
	/\brisk\w*/i,
	/\bsafe\w*/i,
	/\bprofit\w*/i,
	/\bloss(?:es)?\b/i,
	/\btenants?\b/i,
	/\bguarant\w*/i,
	/good\s+deal/i
];

describe('tone', () => {
	const strings = collect();
	test('the sweep reaches a meaningful number of strings', () => {
		expect(strings.length).toBeGreaterThan(30);
	});
	test.each(BANNED_FRAGMENTS.map((re) => [String(re), re] as const))(
		'no string matches %s',
		(_label, re) => {
			expect(strings.filter((s) => re.test(s))).toEqual([]);
		}
	);
	test('checkAdviceLanguage finds nothing in any string', () => {
		const found = strings.flatMap((s) => checkAdviceLanguage(s).map((f) => `${s} -> ${f.phrase}`));
		expect(found).toEqual([]);
	});
});
