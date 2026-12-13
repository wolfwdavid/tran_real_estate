import { describe, expect, it } from 'vitest';
import type { BreakEven, BreakEvenReason } from '@tran/core/finance';
import {
	announceApplied,
	announceWhatIf,
	appliedMessage,
	breakEvenLabel,
	breakEvenText,
	changeLabel,
	diffSrText,
	diffText,
	disabledReason,
	noteText,
	NOTHING_TO_UNDO,
	rangeHelper,
	undoneMessage,
	valueText,
	type BreakEvenKey,
	type DisabledReason,
	type Metric
} from './sensitivity-format';

const BANNED = /positive|negative|profit|loss|safe|risk|should|enough/i;
const clean = (s: string | null) => {
	if (s !== null) expect(s).not.toMatch(BANNED);
};

describe('change label', () => {
	it('words the move with sign, size and the saved value', () => {
		expect(changeLabel('rent', 185000, 194250)).toBe('+5% from the saved $1,850');
		expect(changeLabel('rent', 185000, 175750)).toBe('−5% from the saved $1,850');
		expect(changeLabel('rate', 6000, 6750)).toBe('+0.75 points from the saved 6%');
		expect(changeLabel('rate', 6000, 7000)).toBe('+1 point from the saved 6%');
		expect(changeLabel('vacancy', 500, 700)).toBe('+2 points from the saved 5%');
		expect(changeLabel('vacancy', 500, 300)).toBe('−2 points from the saved 5%');
	});
	it('reads the centre as the saved deal and never shows under 0.1%', () => {
		expect(changeLabel('rent', 185000, 185000)).toBe('Same as the saved deal');
		expect(changeLabel('rent', 185000, 185001)).toBe('+0.1% from the saved $1,850');
		expect(changeLabel('rent', 200000, 202500)).toBe('+1.3% from the saved $2,000');
	});
});

describe('aria-valuetext', () => {
	it('matches the contract table', () => {
		expect(valueText('rent', 185000, 195000)).toBe('$1,950 a month, 5.4% above the saved rent');
		expect(valueText('rent', 185000, 194250)).toBe('$1,943 a month, 5% above the saved rent');
		expect(valueText('rent', 185000, 175800)).toBe('$1,758 a month, 5% below the saved rent');
		expect(valueText('rent', 185000, 185000)).toBe('$1,850 a month, the saved rent');
		expect(valueText('rate', 6000, 6750)).toBe('6.75%, 0.75 points above the saved rate');
		expect(valueText('rate', 6000, 6000)).toBe('6%, the saved rate');
		expect(valueText('vacancy', 500, 700)).toBe('7%, 2 points above the saved vacancy');
		expect(valueText('vacancy', 500, 300)).toBe('3%, 2 points below the saved vacancy');
		expect(valueText('rate', null, null)).toBe('Not available');
	});
});

describe('range helper and notes', () => {
	it('names the range, dropping "Slider" when the slider failed', () => {
		expect(rangeHelper('rent', 148000, 222000, true)).toBe('Slider range: $1,480 to $2,220.');
		expect(rangeHelper('rent', 148000, 222000, false)).toBe('Range: $1,480 to $2,220.');
		expect(rangeHelper('rate', 3000, 9000, true)).toBe('Slider range: 3% to 9%.');
		expect(rangeHelper('vacancy', 0, 1500, true)).toBe('Slider range: 0% to 15%.');
	});
	it('words the two notes', () => {
		expect(noteText('rent', { kind: 'clamped', value: 222000 })).toBe(
			'Outside the slider range, so it was set to $2,220.'
		);
		expect(noteText('rate', { kind: 'invalid', value: 6750 })).toBe(
			'Not a number, so it stayed at 6.75%.'
		);
	});
});

describe('difference is taken from the displayed figures', () => {
	it('words each metric with sign and unit', () => {
		expect(diffText('cashFlowMonthly', 21200, 25700)).toBe('+$45 a month');
		expect(diffText('cashFlowMonthly', 25700, 21200)).toBe('−$45 a month');
		expect(diffText('capRatePct', 6.0, 6.4)).toBe('+0.4 points');
		expect(diffText('cocPct', 2.0, 0.8)).toBe('−1.2 points');
		expect(diffText('dscr', 1.0, 1.05)).toBe('+0.05 higher');
		expect(diffText('dscr', 1.05, 1.0)).toBe('−0.05 lower');
		expect(diffSrText('cashFlowMonthly', 21200, 25700)).toBe('up $45 a month');
		expect(diffSrText('capRatePct', 6.4, 6.0)).toBe('down 0.4 points');
		expect(diffSrText('dscr', 1.0, 1.05)).toBe('up 0.05');
	});
	it('says No change when the shown figures are equal, and null when a side is missing', () => {
		// 1,841.2 and 1,841.4 cents both show $18: the displayed figures agree.
		expect(diffText('cashFlowMonthly', 1841, 1849)).toBe('No change');
		expect(diffText('capRatePct', 6.01, 6.04)).toBe('No change');
		expect(diffSrText('dscr', 1.2, 1.2)).toBe('No change');
		expect(diffText('dscr', null, 1.2)).toBeNull();
		expect(diffSrText('capRatePct', 1, null)).toBeNull();
	});
});

const REASONS: BreakEvenReason[] = [
	'rent-ok-at-zero',
	'rent-never',
	'vacancy-below-at-zero',
	'vacancy-ok-at-full',
	'rate-ok-at-max',
	'rate-below-at-zero',
	'no-loan-rate',
	'no-loan-dscr',
	'needs-rate',
	'vacancy-dollar',
	'no-vacancy-line',
	'dscr-ok-at-zero',
	'dscr-never',
	'no-solution',
	'unavailable'
];
const KEYS: BreakEvenKey[] = ['rentCashFlow', 'vacancyCashFlow', 'rateCashFlow', 'rentDscr'];

describe('break-even reasons', () => {
	it('labels and values', () => {
		expect(KEYS.map(breakEvenLabel)).toEqual([
			'Rent for zero cash flow',
			'Vacancy for zero cash flow',
			'Interest rate for zero cash flow',
			'Rent for a DSCR of 1.0'
		]);
		const found = (value: number): BreakEven => ({ value, reason: null });
		expect(breakEvenText('rentCashFlow', found(121000))).toEqual({
			value: '$1,210 a month',
			reason: null
		});
		expect(breakEvenText('vacancyCashFlow', found(1234)).value).toBe('12.34%');
		expect(breakEvenText('rateCashFlow', found(8125)).value).toBe('8.125%');
		expect(breakEvenText('rentDscr', found(121000)).value).toBe('$1,210 a month');
	});
	it('has words for every code, and the at-zero cases keep $0', () => {
		for (const reason of REASONS) {
			const t = breakEvenText('rentCashFlow', { value: null, reason });
			expect(t.value).toBeNull();
			expect(t.reason).toBeTruthy();
			clean(t.reason);
		}
		expect(breakEvenText('rentCashFlow', { value: 0, reason: 'rent-ok-at-zero' })).toEqual({
			value: '$0 a month',
			reason: 'Cash flow is at or above zero even at $0 rent.'
		});
		expect(breakEvenText('rentDscr', { value: 0, reason: 'dscr-ok-at-zero' })).toEqual({
			value: '$0 a month',
			reason: 'DSCR is at or above 1.0 even at $0 rent.'
		});
		expect(breakEvenText('rentCashFlow', { value: null, reason: 'unavailable' }).reason).toBe(
			'Not available until the marked fields in the deal form are fixed.'
		);
		expect(breakEvenText('rateCashFlow', { value: null, reason: 'needs-rate' }).reason).toBe(
			'Needs interest rate'
		);
	});
});

describe('apply and announcements', () => {
	it('undo names only what was restored', () => {
		expect(undoneMessage({ rateMilli: 6000 })).toBe('Apply undone. Rate 6% restored.');
		expect(undoneMessage({ rentCents: null })).toBe('Apply undone.');
		clean(NOTHING_TO_UNDO);
	});
	it('lists only moved levers in order', () => {
		expect(appliedMessage({ rentCents: 195000, rateMilli: 6750 })).toBe(
			'Applied to deal: rent $1,950, rate 6.75%.'
		);
		expect(appliedMessage({ vacancyBps: 700, rentCents: 195000 })).toBe(
			'Applied to deal: rent $1,950, vacancy 7%.'
		);
		expect(announceApplied({ vacancyBps: 700 })).toBe(
			'Applied to deal: vacancy 7%. Undo is available.'
		);
		expect(undoneMessage({ rentCents: 185000, rateMilli: 6000 })).toBe(
			'Apply undone. Rent $1,850, rate 6% restored.'
		);
	});
	it('announces the what-if cash flow', () => {
		expect(announceWhatIf(21200, 25700)).toBe(
			'What if: monthly cash flow $257, up $45 from the saved deal.'
		);
		expect(announceWhatIf(25700, 21200)).toBe(
			'What if: monthly cash flow $212, down $45 from the saved deal.'
		);
		expect(announceWhatIf(21200, 21200)).toBe(
			'What if: monthly cash flow $212, same as the saved deal.'
		);
		expect(announceWhatIf(21200, null)).toBe('What if: monthly cash flow not available.');
	});
});

describe('no verdict wording', () => {
	it('keeps every produced string free of advice words', () => {
		const out: (string | null)[] = [];
		const reasons: DisabledReason[] = [
			'cash',
			'blank-rate',
			'zero-loan',
			'vacancy-dollar',
			'no-vacancy-line',
			'zero-rent',
			'field-error'
		];
		expect(disabledReason('field-error')).toBe(
			'Not available until the marked fields in the deal form are fixed.'
		);
		for (const r of reasons) out.push(disabledReason(r));
		for (const [b, v] of [
			[185000, 194250],
			[185000, 175750],
			[185000, 185000]
		] as const) {
			out.push(changeLabel('rent', b, v), valueText('rent', b, v));
		}
		for (const l of ['rate', 'vacancy'] as const) {
			out.push(changeLabel(l, 600, 900), changeLabel(l, 600, 300), valueText(l, 600, 900));
			out.push(rangeHelper(l, 0, 900, true), noteText(l, { kind: 'clamped', value: 900 }));
			out.push(noteText(l, { kind: 'invalid', value: 600 }));
		}
		const metrics: Metric[] = ['cashFlowMonthly', 'capRatePct', 'cocPct', 'dscr'];
		for (const m of metrics) {
			for (const [a, b] of [
				[1, 2],
				[2, 1],
				[1, 1],
				[null, 1]
			] as const) {
				out.push(diffText(m, a, b), diffSrText(m, a, b));
			}
		}
		for (const key of KEYS) {
			out.push(breakEvenLabel(key));
			for (const reason of REASONS) out.push(breakEvenText(key, { value: 100, reason }).reason);
		}
		out.push(appliedMessage({ rentCents: 1, rateMilli: 2, vacancyBps: 3 }));
		out.push(announceApplied({ rentCents: 1 }), undoneMessage({ rentCents: 1 }));
		out.push(
			announceWhatIf(1, 2),
			announceWhatIf(2, 1),
			announceWhatIf(1, 1),
			announceWhatIf(1, null)
		);
		expect(out.filter((s) => s !== null).length).toBeGreaterThan(100);
		for (const s of out) clean(s);
	});
});
