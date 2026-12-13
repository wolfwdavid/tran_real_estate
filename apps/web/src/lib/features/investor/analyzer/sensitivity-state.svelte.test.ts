// What-if state: tagging, isolation from the saved deal, typed commits, Apply and Undo. Effects do not
// run in the node project, so everything here is driven by assigning form strings, as the page does.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leverValueAt, REFERENCE_CASES } from '@tran/core/finance';
import { AnalyzerPageState } from './analyzer-page.svelte';
import { centsToText, inputsToForm, parseForm } from './form-model';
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

	it('a number above what the box itself accepts is pulled back, not called not-a-number', () => {
		const { s } = setup();
		for (const [lever, text] of [
			['rate', '30'],
			['vacancy', '150'],
			['rent', '200,000,000'],
			['rent', '9999999999999999']
		] as const) {
			const max = s.bounds(lever)!.max;
			expect(s.commitText(lever, text), `${lever} ${text}`).toEqual({
				kind: 'clamped',
				value: max
			});
			expect(s.note(lever)).toEqual({ kind: 'clamped', value: max });
			expect(s.shownValue(lever)).toBe(max);
		}
		// Not numbers, or more decimals than the box takes: still the not-a-number note.
		for (const [lever, text] of [
			['rate', '3o'],
			['rate', '7.1234'],
			['vacancy', '1e3'],
			['rent', '2,0']
		] as const)
			expect(s.commitText(lever, text).kind, `${lever} ${text}`).toBe('invalid');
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

	it('an invalid vacancy field makes the vacancy lever unavailable, never a saved 0%', () => {
		const { page, s } = setup();
		const line = vacancyLine(page);
		line.amount = 'abc';
		expect(s.availability!.vacancy).toEqual({ ok: false, reason: 'field-error' });
		s.setIndex('vacancy', 3);
		expect(s.commitText('vacancy', '5')).toEqual({ kind: 'invalid', value: null });
		expect(s.moved).toBe(false);

		// Apply for another lever leaves the invalid field as typed, and Undo names only rent.
		s.setIndex('rent', 2);
		expect(s.apply()).toEqual({ applied: { rentCents: 204_000 } });
		expect(line.amount).toBe('abc');
		expect(s.undo()).toEqual({ rentCents: 200_000 });
		expect(line.amount).toBe('abc');

		// A number the field itself rejects is an error too; a blank line is still a saved 0%.
		line.amount = '150';
		expect(s.availability!.vacancy.ok).toBe(false);
		line.amount = '';
		expect(s.availability!.vacancy).toEqual({ ok: true });
		expect(s.baseline!.vacancyBps).toBe(0);
		// A dollar line keeps its own reason.
		line.unit = 'usd';
		line.amount = 'abc';
		expect(s.availability!.vacancy).toEqual({ ok: false, reason: 'vacancy-dollar' });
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

	it('a lever that becomes unavailable loses its what-if value for good', () => {
		const { page, s } = setup();
		s.commitText('vacancy', '9');
		s.commitText('rate', '8');
		const line = vacancyLine(page);
		// The unit radio and the financing radio each fire an input event the page forwards by name.
		s.clearFor('expense-vacancy-unit');
		line.unit = 'usd';
		line.amount = '100';
		expect(s.availability!.vacancy.ok).toBe(false);
		line.unit = 'pct';
		line.amount = '5';
		expect(s.effective.vacancyBps).toBeNull();

		s.clearFor('financing');
		page.form.financing = 'cash';
		page.form.financing = 'mortgage';
		expect(s.effective.rateMilli).toBeNull();
		expect(s.moved).toBe(false);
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

	it('load, sample and clear drop every lever note', () => {
		const { page, s } = setup();
		s.commitText('rent', 'abc');
		s.commitText('vacancy', '99');
		expect(s.note('rent')?.kind).toBe('invalid');
		expect(s.note('vacancy')?.kind).toBe('clamped');
		const { form, sources } = sampleDealCopy();
		form.rent = '3,000';
		page.load(form, sources);
		expect(s.note('rent')).toBeNull();
		expect(s.note('vacancy')).toBeNull();

		s.commitText('rate', 'abc');
		expect(s.note('rate')?.kind).toBe('invalid');
		page.reset();
		expect(s.note('rate')).toBeNull();
	});

	it('a note goes when its lever gets a new saved value by any path', () => {
		const { page, s } = setup();
		s.commitText('rent', 'abc');
		s.commitText('rate', 'abc');
		page.form.rent = '2,500';
		expect(s.note('rent')).toBeNull();
		expect(s.note('rate')?.kind).toBe('invalid');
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

	it('break-evens are not available while a masked deal field feeds them', () => {
		const { page, s } = setup();
		page.form.expenses.find((l) => l.kind === 'tax')!.amount = 'abc';
		expect(page.parsed.masked.cashFlow).toBe('expense:tax');
		const na = { value: null, reason: 'unavailable' };
		expect(s.breakEvens).toEqual({
			rentCashFlow: na,
			vacancyCashFlow: na,
			rateCashFlow: na,
			rentDscr: na
		});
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

describe('apply and undo', () => {
	const dealForm = (inputs: (typeof REFERENCE_CASES)[number]['inputs']) =>
		inputsToForm({
			name: '',
			address: '',
			propertyType: null,
			bedrooms: null,
			bathrooms: null,
			squareFeet: null,
			inputs
		});
	const COMBOS = [
		[3, -2, 4],
		[-7, 5, -3],
		[12, 12, 10],
		[-20, -12, -10],
		[1, 0, 0]
	];

	it('deal ends up equal to the What if column', () => {
		let applied = 0;
		for (const c of REFERENCE_CASES) {
			for (const [ri, ti, vi] of COMBOS) {
				const page = new AnalyzerPageState();
				page.load(dealForm(c.inputs));
				const s = new SensitivityState(page);
				s.setIndex('rent', ri);
				s.setIndex('rate', ti);
				s.setIndex('vacancy', vi);
				const adjusted = structuredClone(s.adjusted);
				const res = s.apply();
				if (!s.ready) continue;
				if (res === null) {
					expect(adjusted).toEqual(page.parsed.inputs);
					continue;
				}
				applied++;
				expect(parseForm(page.form).inputs, `${c.id} ${ri},${ti},${vi}`).toEqual(adjusted);
				expect(s.moved).toBe(false);
				expect(s.whatIf).toEqual(page.analysis);
			}
		}
		expect(applied).toBeGreaterThan(20);
	});

	it('apply writes only moved levers', () => {
		const { page, s } = setup();
		const before = structuredClone($state.snapshot(page.form));
		s.commitText('vacancy', '7.5');
		const res = s.apply();
		expect(res).toEqual({ applied: { vacancyBps: 750 } });
		expect(vacancyLine(page).amount).toBe('7.5');
		expect(page.form.rent).toBe(before.rent);
		expect(page.form.rate).toBe(before.rate);
		expect(s.lastApplied).toEqual({ vacancyBps: 750 });
		s.commitText('rate', '6.125');
		s.apply();
		expect(page.form.rate).toBe('6.125');
	});

	it('apply with nothing moved returns null and writes nothing', () => {
		const { page, s } = setup();
		const before = structuredClone($state.snapshot(page.form));
		expect(s.apply()).toBeNull();
		expect($state.snapshot(page.form)).toEqual(before);
		expect(s.undoAvailable).toBe(false);
	});

	it('rent source becomes edited', () => {
		const { page, s } = setup();
		page.sources = { rent: { source: 'estimate', at: '2026-01-01T00:00:00.000Z' } } as never;
		s.setIndex('rent', 4);
		s.apply();
		expect(page.sources.rent?.source).toBe('edited');
		expect(page.form.rent).toBe(centsToText(leverValueAt('rent', 200_000, 4)));
	});

	it('undo restores only unchanged fields', () => {
		const { page, s } = setup();
		const rent = page.form.rent;
		const rate = page.form.rate;
		const vac = vacancyLine(page).amount;
		s.setIndex('rent', 4);
		s.setIndex('rate', 2);
		s.commitText('vacancy', '9');
		s.apply();
		expect(s.undoAvailable).toBe(true);
		page.form.rent = '3,333';
		expect(s.undo()).toEqual({ rateMilli: 7000, vacancyBps: 500 });
		expect(page.form.rent).toBe('3,333');
		expect(page.form.rate).toBe(rate);
		expect(vacancyLine(page).amount).toBe(vac);
		expect(s.undoAvailable).toBe(false);
		expect(s.undo()).toBeNull();
		expect(s.moved).toBe(false);

		// A full undo also restores the rent source.
		const b = setup();
		b.page.sources = { rent: { source: 'estimate', at: '2026-01-01T00:00:00.000Z' } } as never;
		const sb = structuredClone($state.snapshot(b.page.sources));
		b.s.setIndex('rent', 4);
		b.s.apply();
		expect(b.s.undo()).toEqual({ rentCents: 200_000 });
		expect(b.page.form.rent).toBe(rent);
		expect($state.snapshot(b.page.sources)).toEqual(sb);
	});

	it('undo puts back only the rent source and keeps provenance written after Apply', () => {
		const { page, s } = setup();
		s.setIndex('rent', 4);
		s.apply();
		expect(page.sources.rent?.source).toBe('edited');
		// What a value autofill does after Apply: a new price source, with no input event.
		page.sources = { ...page.sources, price: { source: 'rentcast', fetchedAt: 1 } };
		s.undo();
		expect($state.snapshot(page.sources)).toEqual({
			price: { source: 'rentcast', fetchedAt: 1 },
			rent: { source: 'sample' }
		});
	});

	it('the Undo line goes on any later form change, with or without an input event', () => {
		for (const change of [
			(p: AnalyzerPageState) => (p.form.rent = '2,500'),
			(p: AnalyzerPageState) => (p.form.price = '210,000'),
			// An autofill replaces the whole form object.
			(p: AnalyzerPageState) => (p.form = { ...$state.snapshot(p.form), rent: '2,500' })
		]) {
			const { page, s } = setup();
			s.setIndex('rent', 4);
			s.setIndex('rate', 2);
			s.apply();
			expect(s.undoAvailable).toBe(true);
			change(page);
			expect(s.undoAvailable).toBe(false);
		}
	});

	it('undo reports only the fields it put back, and an empty result when none', () => {
		const { page, s } = setup();
		s.setIndex('rent', 4);
		s.setIndex('rate', 2);
		s.apply();
		page.form.rent = '2,500';
		expect(s.undo()).toEqual({ rateMilli: 7000 });
		expect(page.form.rent).toBe('2,500');

		s.setIndex('rent', 4);
		s.apply();
		page.form.rent = '2,700';
		expect(s.undo()).toEqual({});
		expect(page.form.rent).toBe('2,700');
		expect(s.undo()).toBeNull();
	});

	it('undo record cleared by load, clearUndo and the next apply', () => {
		const { page, s } = setup();
		s.setIndex('rent', 4);
		s.apply();
		const { form, sources } = sampleDealCopy();
		page.load(form, sources);
		expect(s.undoAvailable).toBe(false);
		expect(s.undo()).toBeNull();

		s.setIndex('rent', 4);
		s.apply();
		s.clearUndo();
		expect(s.undoAvailable).toBe(false);

		s.setIndex('rent', 2);
		s.apply();
		const afterFirst = page.form.rent;
		s.setIndex('rent', 3);
		s.apply();
		// Rent was $2,080 after the apply above, then moved two steps.
		expect(s.undo()).toEqual({ rentCents: leverValueAt('rent', 208_000, 2) });
		expect(page.form.rent).toBe(afterFirst);
		expect(s.undoAvailable).toBe(false);
	});
});

describe('isolation structure', () => {
	it('the page, deal data and draft modules never mention the what-if module', () => {
		for (const f of ['analyzer-page.svelte.ts', 'deal-data.ts', 'draftRepo.ts']) {
			expect(read(f), f).not.toMatch(/sensitivity/i);
		}
		const page = read('analyzer-page.svelte.ts');
		const start = page.indexOf('draft(): DraftInput');
		const draft = page.slice(start, page.indexOf('startAutosave(saver', start));
		expect(draft).toContain('estimates');
		expect(draft).not.toContain('generation');
	});

	it('the what-if module has no effect, timer, data or agent import', () => {
		const src = read('sensitivity-state.svelte.ts');
		expect(src).not.toMatch(/\$effect|setTimeout|setInterval/);
		expect(src).not.toMatch(/#lib\/data|investor-port|features\/agent/);
	});
});
