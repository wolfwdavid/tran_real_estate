// Portfolio copy contract (25-UI-SPEC "Copywriting Contract"): exact builder outputs, and a sweep
// proving no string reads as an appraisal, a market price or advice. The banned fragments live in
// this test file only, which the copy gate does not scan.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { checkAdviceLanguage } from '@tran/core/finance';
import * as copy from './copy';

describe('totals strip builders', () => {
	test('occupancy line and its split cell', () => {
		expect(copy.occupancyLine(7, 8, 88)).toBe('7 of 8 units occupied (88%)');
		expect(copy.occupancyValue(7, 8)).toBe('7 of 8');
		expect(copy.occupancyRest(88)).toBe('units occupied (88%)');
	});

	test('coverage line, partial with one missing', () => {
		expect(copy.coverageLine(3, 4)).toBe('Equity covers 3 of 4 properties; 1 has no value entered');
	});
	test('coverage line, partial with two missing', () => {
		expect(copy.coverageLine(2, 4)).toBe(
			'Equity covers 2 of 4 properties; 2 have no value entered'
		);
	});
	test('coverage line, all covered', () => {
		expect(copy.coverageLine(4, 4)).toBe('Equity covers 4 of 4 properties.');
	});
	test('coverage line, one property', () => {
		expect(copy.coverageLine(1, 1)).toBe('Equity covers 1 of 1 property.');
	});
	test('coverage line, none covered', () => {
		expect(copy.coverageLine(0, 4)).toBe(
			'Equity covers 0 of 4 properties; 4 have no value entered'
		);
	});
});

describe('dates and days', () => {
	test('entered text', () => {
		expect(copy.enteredText('2026-12-12')).toBe('entered 12 Dec 2026');
	});

	test('day text, 45 days ahead', () => expect(copy.dayText(45)).toBe('ends in 45 days'));
	test('day text, 1 day ahead', () => expect(copy.dayText(1)).toBe('ends in 1 day'));
	test('day text, today', () => expect(copy.dayText(0)).toBe('ends today'));
	test('day text, 1 day ago', () => expect(copy.dayText(-1)).toBe('ended 1 day ago'));
	test('day text, 12 days ago', () => expect(copy.dayText(-12)).toBe('ended 12 days ago'));

	test('lease row text', () => {
		expect(copy.leaseRowWhen('2027-01-30', 45)).toBe('30 Jan 2027 · ends in 45 days');
		expect(copy.leaseRowName('Cedar Court', 'Unit 2A')).toBe('Cedar Court, Unit 2A');
	});
});

describe('other builders', () => {
	test('form summary singular and plural', () => {
		expect(copy.formSummary(1)).toBe('1 field needs a fix before this can be saved.');
		expect(copy.formSummary(3)).toBe('3 fields need a fix before this can be saved.');
	});
	test('unit announcements', () => {
		expect(copy.unitAdded(2)).toBe('Unit 2 added. 2 units.');
		expect(copy.unitRemoved('Unit 2', 1)).toBe('Unit 2 removed. 1 unit.');
	});
	test('card unit strings', () => {
		expect(copy.vacantRent(130_000)).toBe('$1,300 listed, earns $0 now');
		expect(copy.occupiedWithLease('2027-01-30')).toBe('Occupied · lease ends 30 Jan 2027');
		expect(copy.leaseEnded('2026-12-12')).toBe('Occupied · lease ended 12 Dec 2026');
	});
	test('expense total and overview count', () => {
		expect(copy.expenseTotal(86_800)).toBe('Monthly expenses: $868');
		expect(copy.expenseTotal(null)).toBe('Monthly expenses: —');
		expect([0, 1, 5].map(copy.overviewCount)).toEqual(['None owned yet', '1 owned', '5 owned']);
	});
	test('dialog and notice lines', () => {
		expect(copy.titleMark('Elm Street')).toBe('Mark as owned: Elm Street');
		expect(copy.priceLine(28_500_000)).toBe('Price on the saved deal: $285,000');
		expect(copy.otherIncomeLine(15_000)).toBe(
			'Other income of $150 on the saved deal is not carried over.'
		);
		expect(copy.removeTitle('Elm')).toBe('Remove Elm from your portfolio?');
	});
});

// One entry per exported builder: the sweep fails when a builder has no sample call.
const SAMPLES: Record<string, unknown[][]> = {
	occupancyValue: [[7, 8]],
	occupancyRest: [[88]],
	occupancyLine: [[7, 8, 88]],
	coverageLine: [
		[3, 4],
		[2, 4],
		[4, 4],
		[1, 1],
		[0, 4]
	],
	dayText: [[45], [1], [0], [-1], [-12]],
	leaseRowName: [['Cedar Court', 'Unit 2A']],
	leaseRowWhen: [['2027-01-30', 45]],
	titleEdit: [['Cedar Court']],
	titleMark: [['Elm Street']],
	duplicateWarning: [['Cedar Court']],
	priceLine: [[28_500_000]],
	otherIncomeLine: [[15_000]],
	removeUnitName: [['Unit 2A']],
	defaultUnitLabel: [[2]],
	expenseTotal: [[86_800], [null]],
	enteredText: [['2026-12-12']],
	errUnitRentBlank: [['Unit 2A']],
	errTooLong: [[60]],
	formSummary: [[1], [3]],
	removeTitle: [['Cedar Court']],
	removedLine: [['Cedar Court']],
	restoredLine: [['Cedar Court']],
	restoreFailed: [['Cedar Court']],
	unitsSummary: [[3]],
	unitRent: [[130_000]],
	vacantRent: [[130_000]],
	occupiedWithLease: [['2027-01-30']],
	leaseEnded: [['2026-12-12']],
	updatedLine: [['3 days ago']],
	unitCountText: [[1], [4]],
	unitAdded: [[2]],
	unitRemoved: [['Unit 2', 1]],
	addedName: [['Cedar Court']],
	addedFromDeal: [['Cedar Court']],
	savedChanges: [['Cedar Court']],
	overviewCount: [[0], [1], [5]]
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
			if (!calls) throw new Error(`copy.${name} has no sample call in copy.test.ts`);
			for (const args of calls) out.push((value as (...a: unknown[]) => string)(...args));
		} else walk(value);
	}
	return out;
}

const BANNED_FRAGMENTS = [
	/market\s+value/i,
	/\bapprais\w*/i,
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
		expect(strings.length).toBeGreaterThan(120);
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

describe('portfolio components', () => {
	const dir = fileURLToPath(new URL('.', import.meta.url));
	const svelte = readdirSync(dir).filter((f) => f.endsWith('.svelte'));

	test('none renders raw html', () => {
		const offenders = svelte.filter((f) => readFileSync(`${dir}/${f}`, 'utf8').includes('{@html'));
		expect(offenders).toEqual([]);
	});
});
