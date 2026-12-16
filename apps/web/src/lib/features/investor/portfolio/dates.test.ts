import { describe, expect, it } from 'vitest';
import { formatDayMonthYear, localToday } from './dates';

describe('localToday', () => {
	it('uses local getters at the end of the local day', () => {
		expect(localToday(new Date(2026, 11, 12, 23, 59))).toBe('2026-12-12');
	});
	it('zero-pads month and day', () => {
		expect(localToday(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
	});
});

describe('formatDayMonthYear', () => {
	it('prints day, short month, year', () => {
		expect(formatDayMonthYear('2026-12-12')).toBe('12 Dec 2026');
	});
	it('has no leading zero and never "Sept"', () => {
		expect(formatDayMonthYear('2026-09-03')).toBe('3 Sep 2026');
	});
	it('returns invalid input unchanged', () => {
		expect(formatDayMonthYear('soon')).toBe('soon');
		expect(formatDayMonthYear('2026-13-01')).toBe('2026-13-01');
		expect(formatDayMonthYear('')).toBe('');
	});
});
