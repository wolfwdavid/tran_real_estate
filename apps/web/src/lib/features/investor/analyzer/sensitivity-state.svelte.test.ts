// What-if state: tagging, isolation from the saved deal, typed commits, Apply and Undo. Effects do not
// run in the node project, so everything here is driven by assigning form strings, as the page does.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leverValueAt } from '@tran/core/finance';
import { AnalyzerPageState } from './analyzer-page.svelte';
import { sampleDealCopy } from './sample-deal';
import { SensitivityState } from './sensitivity-state.svelte';

function setup() {
	const page = new AnalyzerPageState();
	const { form, sources } = sampleDealCopy();
	page.load(form, sources);
	return { page, s: new SensitivityState(page) };
}

const vacancyLine = (page: AnalyzerPageState) =>
	page.form.expenses.find((l) => l.kind === 'vacancy')!;
const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');

describe('SensitivityState levers', () => {
	it('starts at the centre: nothing moved and What if equals the saved analysis', () => {
		const { page, s } = setup();
		expect(s.effective).toEqual({ rentCents: null, rateMilli: null, vacancyBps: null });
		expect(s.moved).toBe(false);
		expect(s.whatIf).toEqual(page.analysis);
		for (const l of ['rent', 'rate', 'vacancy'] as const) expect(s.index(l)).toBe(0);
	});

	it('moving levers leaves the saved deal identical', () => {
		const { page, s } = setup();
		const before = {
			analysis: structuredClone(page.analysis),
			snapshot: page.snapshot,
			draft: JSON.stringify(page.draft()),
			unsaved: page.unsaved
		};
		s.setIndex('rent', 5);
		s.setIndex('rate', -3);
		s.commitText('vacancy', '7');
		expect(s.moved).toBe(true);
		expect(s.shownValue('rent')).toBe(leverValueAt('rent', 200_000, 5));
		expect(s.whatIf).not.toEqual(page.analysis);
		expect(page.analysis).toEqual(before.analysis);
		expect(page.snapshot).toBe(before.snapshot);
		expect(JSON.stringify(page.draft())).toBe(before.draft);
		expect(page.unsaved).toBe(before.unsaved);
	});

	it('index 0 and the baseline text return a lever to not moved', () => {
		const { s } = setup();
		s.setIndex('rent', 4);
		expect(s.moved).toBe(true);
		s.setIndex('rent', 0);
		expect(s.moved).toBe(false);
		s.commitText('rate', '8');
		expect(s.effective.rateMilli).toBe(8000);
		s.commitText('rate', '7');
		expect(s.effective.rateMilli).toBeNull();
	});

	it('typed value kept exactly, with the nearest step as the thumb index', () => {
		const { s } = setup();
		expect(s.commitText('rent', '1,950.37')).toEqual({ kind: 'ok', value: 195_037 });
		expect(s.effective.rentCents).toBe(195_037);
		expect(s.index('rent')).toBe(-2);
		expect(s.commitText('rate', '6.125')).toEqual({ kind: 'ok', value: 6125 });
		expect(s.commitText('vacancy', '7').value).toBe(700);
		expect(s.note('rent')).toBeNull();
	});

	it('typed value pulled back to the limit and flagged', () => {
		const { s } = setup();
		const r = s.commitText('rent', '999,999');
		expect(r.kind).toBe('clamped');
		expect(r.value).toBe(s.bounds('rent')!.max);
		expect(s.note('rent')).toEqual({ kind: 'clamped', value: r.value });
		s.setIndex('rent', 1);
		expect(s.note('rent')).toBeNull();
	});

	it('invalid text leaves the lever unchanged and sets an invalid note', () => {
		const { s } = setup();
		s.setIndex('rent', 3);
		const v = s.effective.rentCents;
		expect(s.commitText('rent', 'abc')).toEqual({ kind: 'invalid', value: null });
		expect(s.effective.rentCents).toBe(v);
		expect(s.note('rent')?.kind).toBe('invalid');
		expect(s.commitText('rate', '-1').kind).toBe('invalid');
		expect(s.commitText('vacancy', '').kind).toBe('invalid');
	});

	it('same-index setIndex keeps the typed value', () => {
		const { s } = setup();
		s.commitText('rent', '1,950.37');
		s.setIndex('rent', s.index('rent'));
		expect(s.shownValue('rent')).toBe(195_037);
		s.setIndex('rent', s.index('rent') + 1);
		expect(s.shownValue('rent')).toBe(leverValueAt('rent', 200_000, -1));
	});

	it('disabled lever ignores setIndex and commitText', () => {
		const { page, s } = setup();
		page.form.financing = 'cash';
		expect(s.availability!.rate).toEqual({ ok: false, reason: 'cash' });
		s.setIndex('rate', 3);
		expect(s.commitText('rate', '8').kind).toBe('invalid');
		expect(s.moved).toBe(false);
		expect(s.note('rate')).toBeNull();
	});

	it('edits to other fields keep the what-if', () => {
		const { page, s } = setup();
		s.setIndex('rent', 5);
		s.commitText('vacancy', '7');
		const tax = page.form.expenses.find((l) => l.kind === 'tax')!;
		tax.amount = '250';
		page.form.name = 'renamed';
		page.form.price = '210,000';
		expect(s.effective.rentCents).toBe(leverValueAt('rent', 200_000, 5));
		expect(s.effective.vacancyBps).toBe(700);
		expect(s.moved).toBe(true);
		expect(s.whatIf!.cashFlowMonthly).not.toBe(page.analysis!.cashFlowMonthly);
	});

	it('editing rent returns only the rent lever', () => {
		const { page, s } = setup();
		s.setIndex('rent', 5);
		s.commitText('vacancy', '7');
		page.form.rent = '2,100';
		expect(s.effective.rentCents).toBeNull();
		expect(s.effective.vacancyBps).toBe(700);
		expect(s.whatIf).not.toEqual(page.analysis);
	});

	it('editing rate or the vacancy line returns only that lever', () => {
		const { page, s } = setup();
		s.setIndex('rent', 2);
		s.commitText('rate', '8');
		s.commitText('vacancy', '7');
		page.form.rate = '7.5';
		expect([s.effective.rateMilli, s.effective.vacancyBps]).toEqual([null, 700]);
		vacancyLine(page).amount = '6';
		expect(s.effective.vacancyBps).toBeNull();
		expect(s.effective.rentCents).not.toBeNull();
	});

	it('edit and edit back does not revive an old override', () => {
		const { page, s } = setup();
		const old = page.form.rent;
		s.setIndex('rent', 5);
		page.form.rent = '2100';
		s.clearFor('rent');
		page.form.rent = old;
		s.clearFor('rent');
		expect(s.effective.rentCents).toBeNull();
		s.commitText('vacancy', '7');
		s.clearFor('expense-vacancy-amount');
		s.clearFor('price');
		expect(s.effective.vacancyBps).toBeNull();
	});

	it('load clears every lever', () => {
		const { page, s } = setup();
		s.setIndex('rent', 5);
		s.setIndex('rate', 2);
		s.commitText('vacancy', '7');
		const { form, sources } = sampleDealCopy();
		page.load(form, sources);
		expect(s.moved).toBe(false);
		expect(s.effective).toEqual({ rentCents: null, rateMilli: null, vacancyBps: null });
	});

	it('reset sets every lever to centre so What if equals Saved', () => {
		const { page, s } = setup();
		s.setIndex('rent', 5);
		s.commitText('rent', '999,999');
		s.reset();
		expect(s.moved).toBe(false);
		expect(s.note('rent')).toBeNull();
		expect(s.whatIf).toEqual(page.analysis);
	});

	it('break-evens come from the what-if inputs and are null when not ready', () => {
		const { page, s } = setup();
		const base = s.breakEvens!.vacancyCashFlow.value;
		s.setIndex('rent', 5);
		expect(s.breakEvens!.vacancyCashFlow.value).not.toBe(base);
		page.form.price = '';
		expect(s.ready).toBe(false);
		expect(s.breakEvens).toBeNull();
		expect(s.whatIf).toBeNull();
		expect(s.adjusted).toBeNull();
	});
});

describe('isolation structure', () => {
	it('the page, deal data and draft modules never mention the what-if module', () => {
		for (const f of ['analyzer-page.svelte.ts', 'deal-data.ts', 'draftRepo.ts']) {
			expect(read(f), f).not.toMatch(/sensitivity/i);
		}
		const page = read('analyzer-page.svelte.ts');
		const draft = page.slice(page.indexOf('draft(): DraftInput'), page.indexOf('startAutosave'));
		expect(draft).not.toContain('generation');
	});

	it('the what-if module has no effect, timer, data or agent import', () => {
		const src = read('sensitivity-state.svelte.ts');
		expect(src).not.toMatch(/\$effect|setTimeout|setInterval/);
		expect(src).not.toMatch(/#lib\/data|investor-port|features\/agent/);
	});
});
