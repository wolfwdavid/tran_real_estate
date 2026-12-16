// Owned-property form model (INV-10, INV-12): strings in, a validated PortfolioCreateInput or
// per-field errors out, plus the Mark-as-owned prefill from a saved deal. Pure TypeScript: no
// Svelte, no DOM, no storage. The form never holds a tenant, contact, income, price or date of
// acquisition (D-02, D-03, D-25, D-26); a marked deal's price lives only in the frozen atPurchase.
import { isIsoDate } from '@tran/core/crm';
import {
	MAX_CENTS,
	MAX_OWNED_UNITS,
	MAX_UNIT_RENT_CENTS,
	analyze,
	defaultExpenseLines,
	ownedInputs,
	parseMoneyInput,
	parsePercentInput,
	stampEntered,
	type DealAnalysis,
	type DealInputs
} from '@tran/core/finance';
import {
	centsToText,
	lineFromForm,
	lineToForm,
	type ExpenseLineForm,
	type FieldError,
	type FieldKey
} from '../analyzer/form-model';
import type { DealRecord, PropertyType } from '../deals/schema';
import * as c from './copy';
import type { PortfolioCreateInput } from './portfolioRepo';
import {
	MAX_ADDRESS,
	MAX_NAME,
	MAX_NOTES,
	MAX_UNIT_LABEL,
	type EnteredAmount,
	type OwnedExpenseLine,
	type PortfolioRecord
} from './schema';

/** The dialog hands this to the page; re-exported so components never import the repo. */
export type { PortfolioCreateInput };

export interface UnitForm {
	id: string;
	label: string;
	rent: string;
	occupied: boolean;
	/** YYYY-MM-DD or ''. Kept while the unit is vacant; cleared on a valid Save. */
	leaseEnd: string;
}

export interface PropertyForm {
	name: string;
	address: string;
	/** Carried silently from a saved deal; never shown (UI-SPEC A7). */
	propertyType: PropertyType | null;
	units: UnitForm[];
	expenses: ExpenseLineForm[];
	payment: string;
	balance: string;
	value: string;
	notes: string;
	sourceDealId?: string;
	atPurchase?: DealInputs;
}

export interface DealNotices {
	priceCents: number;
	otherIncomeCents: number;
}

export interface FormValidation {
	/** Element id -> message for every field except expense amounts. */
	errors: Record<string, string>;
	/** Expense amount errors in the analyzer's own codes, for ExpenseLines. */
	expenseErrors: Partial<Record<FieldKey, FieldError>>;
	/** Element id of the first invalid field in document order, or null. */
	firstInvalid: string | null;
	/** Number of invalid fields (the summary line). */
	count: number;
	input: PortfolioCreateInput | null;
}

export const EXPENSE_ID_PREFIX = 'property-expense';

const withoutVacancy = (lines: ExpenseLineForm[]): ExpenseLineForm[] =>
	lines.filter((l) => l.kind !== 'vacancy');

function newUnit(newId: () => string, n: number): UnitForm {
	return { id: newId(), label: c.defaultUnitLabel(n), rent: '', occupied: true, leaseEnd: '' };
}

/** The lowest "Unit N" not already used by a trimmed label, so Add never duplicates a unit name. */
export function nextUnitLabel(units: readonly Pick<UnitForm, 'label'>[]): string {
	const used = new Set(units.map((u) => u.label.trim()));
	let n = 1;
	while (used.has(c.defaultUnitLabel(n))) n += 1;
	return c.defaultUnitLabel(n);
}

/** A blank add form: one occupied "Unit 1" and the analyzer's default lines minus vacancy. */
export function emptyPropertyForm(newId: () => string): PropertyForm {
	return {
		name: '',
		address: '',
		propertyType: null,
		units: [newUnit(newId, 1)],
		expenses: withoutVacancy(defaultExpenseLines().map(lineToForm)),
		payment: '',
		balance: '',
		value: '',
		notes: ''
	};
}

const enteredText = (e: EnteredAmount | null): string => (e ? centsToText(e.cents) : '');

export function formFromRecord(r: PortfolioRecord): PropertyForm {
	return {
		name: r.name,
		address: r.address,
		propertyType: r.propertyType,
		units: r.units.map((u) => ({
			id: u.id,
			label: u.label,
			rent: centsToText(u.rentCents),
			occupied: u.occupied,
			leaseEnd: u.leaseEnd ?? ''
		})),
		expenses: r.expenses.map(lineToForm),
		payment: r.paymentCents === null ? '' : centsToText(r.paymentCents),
		balance: enteredText(r.loanBalance),
		value: enteredText(r.valueEstimate),
		notes: r.notes
	};
}

/** Mark as owned: D-09, D-13, D-15, D-25, D-26. Price and other income are notices, not fields. */
export function formFromDeal(
	deal: DealRecord,
	newId: () => string
): { form: PropertyForm; notices: DealNotices } {
	const { inputs } = deal;
	const payment = analyze(inputs).paymentMonthly;
	const unit: UnitForm = { ...newUnit(newId, 1), rent: centsToText(inputs.rentCents) };
	return {
		form: {
			name: deal.name,
			address: deal.address,
			propertyType: deal.propertyType,
			units: [unit],
			expenses: withoutVacancy(inputs.expenses.map(lineToForm)),
			payment: payment !== null && payment > 0 ? centsToText(payment) : '',
			balance: '',
			value: '',
			notes: '',
			sourceDealId: deal.id,
			atPurchase: structuredClone(inputs)
		},
		notices: { priceCents: inputs.priceCents, otherIncomeCents: inputs.otherIncomeCents }
	};
}

/** The date shown beside a value or balance: the saved date unless the figure changed (D-11). */
export function enteredChip(
	prev: EnteredAmount | null,
	text: string,
	today: string
): string | null {
	const r = parseMoneyInput(text);
	if (!r.ok) return null;
	return stampEntered(prev, r.value, today)?.enteredOn ?? null;
}

// ---------------------------------------------------------------------------------------------
// Validation

type Money = { ok: true; cents: number | null } | { ok: false; error: string };

/** Blank is fine (null). Anything unparseable or above the cap carries `rangeText`. */
function money(text: string, max: number, rangeText: string): Money {
	const r = parseMoneyInput(text);
	if (!r.ok) {
		const range = r.error === 'negative' || r.error === 'too-large';
		return { ok: false, error: range ? rangeText : c.ERR_NOT_NUMBER };
	}
	if (r.value !== null && r.value > max) return { ok: false, error: rangeText };
	return { ok: true, cents: r.value };
}

function expenseError(line: ExpenseLineForm): FieldError | null {
	if (line.unit === 'pct') {
		const r = parsePercentInput(line.amount);
		if (r.ok) return null;
		return r.error === 'negative'
			? 'negative'
			: r.error === 'out-of-range'
				? 'pct-range'
				: 'not-a-number';
	}
	const r = parseMoneyInput(line.amount);
	if (r.ok) return null;
	return r.error === 'negative' ? 'negative' : 'not-a-number';
}

const isOwnedLine = (l: ReturnType<typeof lineFromForm>): l is OwnedExpenseLine =>
	l !== null && l.kind !== 'vacancy';

export function validatePropertyForm(form: PropertyForm): FormValidation {
	const errors: Record<string, string> = {};
	const expenseErrors: FormValidation['expenseErrors'] = {};
	const order: string[] = [];
	const fail = (id: string, message: string) => {
		errors[id] = message;
		order.push(id);
	};

	const typedName = form.name.trim();
	const address = form.address.trim();
	const name = (typedName || address || 'Untitled property').slice(0, MAX_NAME);
	if (typedName.length > MAX_NAME) fail('property-name', c.errTooLong(MAX_NAME));
	if (address.length > MAX_ADDRESS) fail('property-address', c.errTooLong(MAX_ADDRESS));

	const units: PortfolioCreateInput['units'] = [];
	form.units.forEach((u, i) => {
		const label = u.label.trim() || c.defaultUnitLabel(i + 1);
		if (u.label.trim().length > MAX_UNIT_LABEL) {
			fail(`unit-${u.id}-label`, c.errTooLong(MAX_UNIT_LABEL));
		}
		const rent = money(u.rent, MAX_UNIT_RENT_CENTS, c.ERR_UNIT_RENT_RANGE);
		let rentCents = 0;
		if (!rent.ok) fail(`unit-${u.id}-rent`, rent.error);
		else if (rent.cents === null) fail(`unit-${u.id}-rent`, c.errUnitRentBlank(label));
		else rentCents = rent.cents;
		const date = u.leaseEnd.trim();
		// A vacant unit's hidden date cannot be fixed by the user and is dropped on Save.
		if (u.occupied && date !== '' && !isIsoDate(date)) fail(`unit-${u.id}-lease`, c.ERR_DATE);
		units.push({
			id: u.id,
			label,
			rentCents,
			occupied: u.occupied,
			leaseEnd: u.occupied && date !== '' ? date : null
		});
	});
	if (form.units.length > MAX_OWNED_UNITS) fail('property-units', c.UNIT_LIMIT_NOTE);

	const expenses: OwnedExpenseLine[] = [];
	for (const line of form.expenses) {
		const e = expenseError(line);
		if (e) {
			expenseErrors[`expense:${line.id}`] = e;
			order.push(`${EXPENSE_ID_PREFIX}-${line.id}-amount`);
			continue;
		}
		const parsed = lineFromForm(line);
		if (isOwnedLine(parsed)) expenses.push(parsed);
	}

	const payment = money(form.payment, MAX_CENTS, c.ERR_AMOUNT_RANGE);
	if (!payment.ok) fail('property-payment', payment.error);
	const balance = money(form.balance, MAX_CENTS, c.ERR_AMOUNT_RANGE);
	if (!balance.ok) fail('property-balance', balance.error);
	const value = money(form.value, MAX_CENTS, c.ERR_AMOUNT_RANGE);
	if (!value.ok) fail('property-value', value.error);
	if (form.notes.length > MAX_NOTES) fail('property-notes', c.ERR_NOTES_LONG);

	const count = order.length;
	if (count > 0 || !payment.ok || !balance.ok || !value.ok) {
		return { errors, expenseErrors, firstInvalid: order[0] ?? null, count, input: null };
	}

	const input: PortfolioCreateInput = {
		name,
		address,
		propertyType: form.propertyType,
		units,
		expenses,
		paymentCents: payment.cents,
		loanBalanceCents: balance.cents,
		valueEstimateCents: value.cents,
		notes: form.notes.trim(),
		...(form.sourceDealId ? { sourceDealId: form.sourceDealId } : {}),
		...(form.atPurchase ? { atPurchase: form.atPurchase } : {})
	};
	return { errors, expenseErrors, firstInvalid: null, count: 0, input };
}

/**
 * Live analysis behind the dialog's expense lines: occupied rent plus the lines that parse.
 * Entries that do not parse count as $0 or are skipped here; Save reports them.
 */
const moneyOrZero = (text: string): number => {
	const r = parseMoneyInput(text);
	return r.ok ? (r.value ?? 0) : 0;
};

export function liveAnalysis(form: PropertyForm): DealAnalysis {
	return analyze(
		ownedInputs({
			units: form.units.map((u) => ({
				id: u.id,
				label: u.label,
				rentCents: moneyOrZero(u.rent),
				occupied: u.occupied,
				leaseEnd: null
			})),
			expenses: form.expenses.map(lineFromForm).filter(isOwnedLine),
			paymentCents: null,
			loanBalance: null,
			valueEstimate: null
		})
	);
}
