// Reuse spike (25-04): can the analyzer's ExpenseLines serve the owned-property form unchanged?
// The analyzer harness is reused; its form is set up so analyze() sees the same inputs that
// ownedInputs() builds (cash, price = value estimate, no closing or repairs, no vacancy line).
import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { analyze, defaultExpenseLines, ownedInputs } from '@tran/core/finance';
import { usd } from '@tran/core/format';
import { defaultForm, type AnalyzerForm } from '../analyzer/form-model';
import ExpenseLinesHarness from '../analyzer/testing/ExpenseLinesHarness.svelte';

const RENT_CENTS = 300_000;

function ownedForm(): AnalyzerForm {
	const base = defaultForm();
	return {
		...base,
		price: '250,000',
		financing: 'cash',
		closingUnit: 'usd',
		closingAmount: '0',
		repairs: '0',
		rent: '3,000',
		expenses: base.expenses.filter((l) => l.kind !== 'vacancy')
	};
}

const expected = () =>
	analyze(
		ownedInputs({
			units: [{ id: 'u1', label: 'Unit 1', rentCents: RENT_CENTS, occupied: true, leaseEnd: null }],
			expenses: defaultExpenseLines(),
			paymentCents: null,
			loanBalance: null,
			valueEstimate: { cents: 25_000_000 }
		})
	);

async function setup() {
	const announce = vi.fn();
	const onvalidate = vi.fn();
	const { container } = await render(ExpenseLinesHarness, {
		props: { initial: ownedForm(), announce, onvalidate }
	});
	return { container, announce, onvalidate };
}

describe('ExpenseLines reused for an owned property', () => {
	test('no row is labelled vacancy', async () => {
		const { container } = await setup();
		expect(container.textContent?.toLowerCase()).not.toContain('vacancy');
		expect(container.querySelectorAll('[role="group"]')).toHaveLength(7);
	});

	test('the footer equals the owned analysis expenses (no vacancy line)', async () => {
		const { container } = await setup();
		const a = expected();
		expect(a.expensesInclVacancyMonthly).toBe(a.opexMonthly);
		expect(container.textContent).toContain(`Operating expenses: ${usd(a.opexMonthly)} a month`);
	});

	test('static copy that mentions assumptions, price, purchase, estimate or vacancy', async () => {
		const { container } = await setup();
		const statics = [...container.querySelectorAll('p')]
			.map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
			.filter((t) => /starting assumptions|price|purchase|estimate|vacan/i.test(t));
		expect(statics).toEqual([
			"Percent lines are starting assumptions. Change any of them to match the property. Tax and insurance stay blank until you enter them, because Tran won't guess them."
		]);
	});

	test('percent rows read "% of rent" and work from the rent passed in', async () => {
		const { container } = await setup();
		expect(container.textContent).toContain('% of rent');
		// management default is 8% of rent: 8% of $3,000 is $240.
		expect(container.textContent).toContain('= $240 a month');
	});

	test('add, remove and the unit toggle work on the bound form', async () => {
		const { container, announce } = await setup();
		document.getElementById('x-add')!.click();
		await vi.waitFor(() => expect(document.activeElement?.id).toBe('x-custom-1-name'));
		expect(container.querySelectorAll('[role="group"]')).toHaveLength(8);
		(
			document.querySelector('button[aria-label="Remove this expense line"]') as HTMLElement
		).click();
		await vi.waitFor(() => expect(container.querySelectorAll('[role="group"]')).toHaveLength(7));
		const usdRadio = document.querySelector<HTMLInputElement>(
			'input[name="x-management-unit"][value="usd"]'
		)!;
		await userEvent.click(usdRadio);
		await vi.waitFor(() => expect(usdRadio.checked).toBe(true));
		expect(announce).toHaveBeenCalledWith(expect.stringContaining('changed to $ per month.'));
	});
});
