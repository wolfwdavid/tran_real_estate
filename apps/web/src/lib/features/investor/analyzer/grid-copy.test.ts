// Grid copy contract (28-UI-SPEC "Copywriting Contract"): exact builder outputs plus a sweep proving no
// string ranks a cell, judges a figure or reads as advice. The banned fragments live in this test file only.
import { describe, expect, test } from 'vitest';
import { checkAdviceLanguage } from '@tran/core/finance';
import * as copy from './grid-copy';

describe('builders', () => {
	test('caption, announcement and unavailable note', () => {
		expect(copy.caption('dscr')).toBe('DSCR at each interest rate and monthly rent');
		expect(copy.announceMetric('coc')).toBe('Grid now shows Cash-on-cash.');
		expect(copy.metricUnavailable('coc', 'no-cash-invested')).toBe(
			'Cash-on-cash is not available for this deal: no cash invested.'
		);
	});
	test('dropped note: one sentence per cause, joined by a space', () => {
		const none = { rateLow: 0, rateHigh: 0, rentLow: 0, rentHigh: 0 };
		expect(copy.droppedNote(none, { rows: 9, cols: 9 })).toBe('');
		expect(copy.droppedNote({ ...none, rateLow: 2 }, { rows: 7, cols: 9 })).toBe(
			'Rates below 0% are left out, so this grid has 7 rate rows and the saved deal is not in the middle.'
		);
		const both = copy.droppedNote({ ...none, rateHigh: 1, rentHigh: 1 }, { rows: 8, cols: 8 });
		expect(both).toBe(
			'Rates above 25% are left out, so this grid has 8 rate rows and the saved deal is not in the middle. Rents above $100,000,000 are left out, so this grid has 8 rent columns and the saved deal is not in the middle.'
		);
	});
});

// One entry per exported builder: the sweep fails when a builder has no sample call.
const SAMPLES: Record<string, unknown[][]> = {
	caption: [['cashFlow'], ['coc'], ['dscr']],
	announceMetric: [['cashFlow'], ['coc'], ['dscr']],
	metricUnavailable: [
		['coc', 'no-cash-invested'],
		['dscr', 'no-loan'],
		['dscr', 'needs-interest-rate'],
		['cashFlow', 'no-rent'],
		['cashFlow', 'no-price'],
		['cashFlow', null]
	],
	droppedNote: [
		[
			{ rateLow: 2, rateHigh: 0, rentLow: 0, rentHigh: 0 },
			{ rows: 7, cols: 9 }
		],
		[
			{ rateLow: 0, rateHigh: 3, rentLow: 0, rentHigh: 1 },
			{ rows: 6, cols: 8 }
		]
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
			if (!calls) throw new Error(`copy.${name} has no sample call in grid-copy.test.ts`);
			for (const args of calls) out.push((value as (...a: unknown[]) => string)(...args));
		} else walk(value);
	}
	return out;
}

const BANNED_FRAGMENTS = [
	/\bbest\b/i,
	/\bworst\b/i,
	/\brank\w*/i,
	/\brisk\w*/i,
	/\bsafe\w*/i,
	/\bprofit\w*/i,
	/\bloss(?:es)?\b/i,
	/\bshould\b/i,
	/\bforecast\w*/i,
	/\bprojection\w*/i,
	/\breturns?\b/i,
	/\btenants?\b/i,
	/\bworth\b/i,
	/\bvaluation\w*/i,
	/market\s+value/i,
	/\bguarant\w*/i,
	/\bverdict\w*/i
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
