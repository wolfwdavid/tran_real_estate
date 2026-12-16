// Owned-property form model: deal prefill (D-09, D-13, D-15, D-25, D-26), validation copy,
// first-invalid order and the entered-date chip (D-11).
import { describe, expect, it } from 'vitest';
import { analyze, defaultExpenseLines, type DealInputs } from '@tran/core/finance';
import type { DealRecord } from '../deals/schema';
import * as c from './copy';
import {
	emptyPropertyForm,
	enteredChip,
	formFromDeal,
	formFromRecord,
	nextUnitLabel,
	validatePropertyForm,
	type PropertyForm
} from './portfolio-form';
import { portfolioDataSchema, type PortfolioRecord } from './schema';

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

const financed: DealInputs = {
	priceCents: 28_500_000,
	closing: { unit: 'pct', bps: 300 },
	repairsCents: 0,
	financing: { kind: 'mortgage', downBps: 2000, annualRatePct: 6.5, termYears: 30 },
	rentCents: 240_000,
	otherIncomeCents: 15_000,
	expenses: defaultExpenseLines()
};
const cash: DealInputs = { ...financed, financing: { kind: 'cash' }, otherIncomeCents: 0 };

const deal = (inputs: DealInputs): DealRecord =>
	({
		id: '11111111-1111-4111-8111-111111111111',
		name: 'Maple Court',
		address: '12 Maple Ct',
		propertyType: 'multi-family',
		bedrooms: null,
		bathrooms: null,
		squareFeet: null,
		inputs,
		sources: {}
	}) as unknown as DealRecord;

/** A valid blank form with a rent typed in. */
const valid = (patch: Partial<PropertyForm> = {}): PropertyForm => {
	const f = emptyPropertyForm(newId);
	f.units[0].rent = '1,200';
	return { ...f, ...patch };
};

describe('emptyPropertyForm', () => {
	it('has one occupied Unit 1 and no vacancy line', () => {
		const f = emptyPropertyForm(newId);
		expect(f.units).toHaveLength(1);
		expect(f.units[0]).toMatchObject({ label: 'Unit 1', occupied: true, leaseEnd: '' });
		expect(f.expenses.some((l) => l.kind === 'vacancy')).toBe(false);
		expect(f.expenses.length).toBe(defaultExpenseLines().length - 1);
	});
});

describe('formFromDeal', () => {
	it('copies name and address and builds one Unit 1 with the deal rent', () => {
		const { form } = formFromDeal(deal(financed), newId);
		expect(form.name).toBe('Maple Court');
		expect(form.address).toBe('12 Maple Ct');
		expect(form.units).toHaveLength(1);
		expect(form.units[0]).toMatchObject({ label: 'Unit 1', rent: '2,400', occupied: true });
		expect(form.units[0].leaseEnd).toBe('');
	});

	it('price is not copied into the value estimate and is kept only in atPurchase', () => {
		const { form, notices } = formFromDeal(deal(financed), newId);
		expect(form.value).toBe('');
		expect(form.balance).toBe('');
		expect(notices.priceCents).toBe(28_500_000);
		expect(form.atPurchase?.priceCents).toBe(28_500_000);
		expect(form.sourceDealId).toBe('11111111-1111-4111-8111-111111111111');
		// a frozen copy, not the deal's own object
		expect(form.atPurchase).not.toBe(financed);
	});

	it('other income is a notice value and never a field', () => {
		const { form, notices } = formFromDeal(deal(financed), newId);
		expect(notices.otherIncomeCents).toBe(15_000);
		expect(JSON.stringify(form.units)).not.toContain('15,000');
		expect('otherIncome' in form).toBe(false);
	});

	it('drops the vacancy line from the expense lines', () => {
		const { form } = formFromDeal(deal(financed), newId);
		expect(form.expenses.some((l) => l.kind === 'vacancy')).toBe(false);
		expect(form.expenses.map((l) => l.id)).toEqual(
			defaultExpenseLines()
				.filter((l) => l.kind !== 'vacancy')
				.map((l) => l.id)
		);
	});

	it('fills the payment only when the calculated payment is above 0 (financed)', () => {
		const payment = analyze(financed).paymentMonthly;
		expect(payment).toBeGreaterThan(0);
		const { form } = formFromDeal(deal(financed), newId);
		expect(form.payment).not.toBe('');
		expect(
			validatePropertyForm({ ...form, units: [{ ...form.units[0] }] }).input?.paymentCents
		).toBe(payment);
	});

	it('leaves the payment blank for a cash deal and for a missing rate', () => {
		expect(formFromDeal(deal(cash), newId).form.payment).toBe('');
		const noRate: DealInputs = {
			...financed,
			financing: { kind: 'mortgage', downBps: 2000, annualRatePct: null, termYears: 30 }
		};
		expect(formFromDeal(deal(noRate), newId).form.payment).toBe('');
	});

	it('a prefilled deal validates to a schema-valid input', () => {
		const { form } = formFromDeal(deal(financed), newId);
		const v = validatePropertyForm(form);
		expect(v.count).toBe(0);
		expect(v.input?.sourceDealId).toBe(form.sourceDealId);
		const { valueEstimateCents, loanBalanceCents, ...rest } = v.input!;
		expect(valueEstimateCents).toBeNull();
		expect(loanBalanceCents).toBeNull();
		expect(
			portfolioDataSchema.safeParse({ ...rest, valueEstimate: null, loanBalance: null }).success
		).toBe(true);
	});
});

describe('formFromRecord', () => {
	it('round-trips a stored record through the form', () => {
		const rec = {
			id: 'x',
			name: 'Elm',
			address: '',
			propertyType: null,
			units: [
				{ id: 'u1', label: 'A', rentCents: 123_456, occupied: true, leaseEnd: '2027-01-30' },
				{ id: 'u2', label: 'B', rentCents: 90_000, occupied: false, leaseEnd: null }
			],
			expenses: defaultExpenseLines().filter((l) => l.kind !== 'vacancy'),
			paymentCents: 80_000,
			loanBalance: { cents: 15_000_000, enteredOn: '2026-11-01' },
			valueEstimate: null,
			notes: 'n'
		} as unknown as PortfolioRecord;
		const f = formFromRecord(rec);
		expect(f.units[0]).toMatchObject({ rent: '1,234.56', leaseEnd: '2027-01-30' });
		expect(f.units[1].leaseEnd).toBe('');
		expect(f.payment).toBe('800');
		expect(f.balance).toBe('150,000');
		expect(f.value).toBe('');
		const v = validatePropertyForm(f);
		expect(v.input?.units.map((u) => u.rentCents)).toEqual([123_456, 90_000]);
		expect(v.input?.loanBalanceCents).toBe(15_000_000);
	});
});

describe('validatePropertyForm', () => {
	it('blank name falls back to the address, then to Untitled property', () => {
		expect(validatePropertyForm(valid({ address: '9 Oak St' })).input?.name).toBe('9 Oak St');
		expect(validatePropertyForm(valid()).input?.name).toBe('Untitled property');
		expect(validatePropertyForm(valid({ name: ' Elm ' })).input?.name).toBe('Elm');
	});

	it('blank payment, balance and value are null, not 0; cents are integers', () => {
		const i = validatePropertyForm(valid()).input!;
		expect(i.paymentCents).toBeNull();
		expect(i.loanBalanceCents).toBeNull();
		expect(i.valueEstimateCents).toBeNull();
		const j = validatePropertyForm(
			valid({ payment: '$1,234.56', balance: '0', value: '250000' })
		).input!;
		expect(j.paymentCents).toBe(123_456);
		expect(j.loanBalanceCents).toBe(0);
		expect(j.valueEstimateCents).toBe(25_000_000);
		expect(j.units[0].rentCents).toBe(120_000);
	});

	it('unit rent blank: names the unit', () => {
		const f = valid();
		f.units[0].rent = '';
		const v = validatePropertyForm(f);
		expect(v.errors[`unit-${f.units[0].id}-rent`]).toBe(c.errUnitRentBlank('Unit 1'));
		expect(v.input).toBeNull();
		expect(v.count).toBe(1);
	});

	it('unit rent above $1,000,000 and not-a-number', () => {
		const f = valid();
		const id = `unit-${f.units[0].id}-rent`;
		f.units[0].rent = '1,000,000.01';
		expect(validatePropertyForm(f).errors[id]).toBe(c.ERR_UNIT_RENT_RANGE);
		f.units[0].rent = '1,000,000';
		expect(validatePropertyForm(f).count).toBe(0);
		f.units[0].rent = 'abc';
		expect(validatePropertyForm(f).errors[id]).toBe(c.ERR_NOT_NUMBER);
	});

	it('other money above $100,000,000 errors; at the cap is fine', () => {
		const v = validatePropertyForm(
			valid({ payment: '100,000,000.01', balance: '1e', value: '-5' })
		);
		expect(v.errors['property-payment']).toBe(c.ERR_AMOUNT_RANGE);
		expect(v.errors['property-balance']).toBe(c.ERR_NOT_NUMBER);
		expect(v.errors['property-value']).toBe(c.ERR_AMOUNT_RANGE);
		expect(validatePropertyForm(valid({ value: '100,000,000' })).count).toBe(0);
	});

	it('a percent above 100 errors on the expense line', () => {
		const f = valid();
		f.expenses[0] = { ...f.expenses[0], unit: 'pct', amount: '101' };
		const v = validatePropertyForm(f);
		expect(v.expenseErrors[`expense:${f.expenses[0].id}`]).toBe('pct-range');
		expect(v.firstInvalid).toBe(`property-expense-${f.expenses[0].id}-amount`);
		expect(v.input).toBeNull();
	});

	it('a date like 2026-02-30 errors', () => {
		const f = valid();
		f.units[0].leaseEnd = '2026-02-30';
		expect(validatePropertyForm(f).errors[`unit-${f.units[0].id}-lease`]).toBe(c.ERR_DATE);
	});

	it('length limits use the spec text', () => {
		const f = valid({ name: 'x'.repeat(201), address: 'y'.repeat(301), notes: 'z'.repeat(2001) });
		f.units[0].label = 'l'.repeat(61);
		const v = validatePropertyForm(f);
		expect(v.errors['property-name']).toBe(c.errTooLong(200));
		expect(v.errors['property-address']).toBe(c.errTooLong(300));
		expect(v.errors[`unit-${f.units[0].id}-label`]).toBe(c.errTooLong(60));
		expect(v.errors['property-notes']).toBe(c.ERR_NOTES_LONG);
	});

	it('more than 50 units is rejected', () => {
		const f = valid();
		f.units = Array.from({ length: 51 }, (_, i) => ({
			id: newId(),
			label: `U${i}`,
			rent: '1',
			occupied: true,
			leaseEnd: ''
		}));
		expect(validatePropertyForm(f).errors['property-units']).toBe(c.UNIT_LIMIT_NOTE);
	});

	it('a vacant unit clears its lease end; an occupied one keeps it', () => {
		const f = valid();
		f.units.push({ id: newId(), label: 'B', rent: '500', occupied: false, leaseEnd: '2027-03-01' });
		f.units[0].leaseEnd = '2027-02-01';
		const i = validatePropertyForm(f).input!;
		expect(i.units[0].leaseEnd).toBe('2027-02-01');
		expect(i.units[1].leaseEnd).toBeNull();
	});

	it('a bad date on a vacant unit is ignored (it is hidden and cleared)', () => {
		const f = valid();
		f.units[0].occupied = false;
		f.units[0].leaseEnd = '2026-02-30';
		expect(validatePropertyForm(f).count).toBe(0);
	});

	it('firstInvalid follows document order: name, address, units, expenses, payment, balance, value, notes', () => {
		const f = valid({
			name: 'x'.repeat(201),
			address: 'y'.repeat(301),
			payment: 'q',
			balance: 'q',
			value: 'q',
			notes: 'z'.repeat(2001)
		});
		f.units.push({ id: newId(), label: 'B', rent: '', occupied: true, leaseEnd: '' });
		f.expenses[0] = { ...f.expenses[0], amount: 'x' };
		expect(validatePropertyForm(f).firstInvalid).toBe('property-name');
		f.name = '';
		expect(validatePropertyForm(f).firstInvalid).toBe('property-address');
		f.address = '';
		expect(validatePropertyForm(f).firstInvalid).toBe(`unit-${f.units[1].id}-rent`);
		f.units[1].rent = '1';
		expect(validatePropertyForm(f).firstInvalid).toBe(
			`property-expense-${f.expenses[0].id}-amount`
		);
		f.expenses[0].amount = '1';
		expect(validatePropertyForm(f).firstInvalid).toBe('property-payment');
		f.payment = '';
		expect(validatePropertyForm(f).firstInvalid).toBe('property-balance');
		f.balance = '';
		expect(validatePropertyForm(f).firstInvalid).toBe('property-value');
		f.value = '';
		expect(validatePropertyForm(f).firstInvalid).toBe('property-notes');
	});

	it('the count matches the summary line input', () => {
		const f = valid({ payment: 'q', balance: 'q' });
		const v = validatePropertyForm(f);
		expect(v.count).toBe(2);
		expect(c.formSummary(v.count)).toBe('2 fields need a fix before this can be saved.');
	});
});

describe('enteredChip', () => {
	const prev = { cents: 25_000_000, enteredOn: '2026-11-01' };
	const today = '2026-12-16';

	it('unchanged shows the saved date', () => {
		expect(enteredChip(prev, '250,000', today)).toBe('2026-11-01');
	});
	it('changed shows today', () => {
		expect(enteredChip(prev, '260,000', today)).toBe(today);
	});
	it('a new figure with no previous one shows today', () => {
		expect(enteredChip(null, '1', today)).toBe(today);
	});
	it('cleared hides the chip', () => {
		expect(enteredChip(prev, '', today)).toBeNull();
	});
	it('reverting to the saved figure restores the saved date', () => {
		expect(enteredChip(prev, '260,000', today)).toBe(today);
		expect(enteredChip(prev, '250000', today)).toBe('2026-11-01');
	});
	it('unparseable text hides the chip', () => {
		expect(enteredChip(prev, 'abc', today)).toBeNull();
	});
});

describe('nextUnitLabel', () => {
	const labels = (...l: string[]) => l.map((label) => ({ label }));
	it('continues the sequence', () => {
		expect(nextUnitLabel(labels('Unit 1', 'Unit 2'))).toBe('Unit 3');
	});
	it('after removing Unit 1 from three, reuses the gap instead of duplicating Unit 3', () => {
		expect(nextUnitLabel(labels('Unit 2', 'Unit 3'))).toBe('Unit 1');
	});
	it('compares trimmed labels and ignores custom names', () => {
		expect(nextUnitLabel(labels(' Unit 1 ', 'Garage'))).toBe('Unit 2');
	});
});
