// Sample owned properties for the keyless portfolio demo (D-08, D-22). Hand-authored and fully
// synthetic: invented street names in the three fictional metros, ZIPs in the sample prefixes, no
// emails, phone numbers or people names (the real-data guard scans this fixtures/ path).
//
// Ids are stable strings ('sample-1'), not stored uuids: this module imports nothing from the repo
// layer, so rendering it can never write. Lease dates are derived from the caller's `today`
// (local YYYY-MM-DD) so the demo always shows one lease ended, one ending soon and one later.
import { addDays } from '@tran/core/crm';
import { defaultExpenseLines } from '@tran/core/finance';
import type { OwnedExpenseLine, PortfolioData } from '../schema';

export type SampleProperty = PortfolioData & { id: string };

/** Default lines without vacancy (never modelled for an owned property), tax and insurance filled in. */
function expenses(taxCents: number, insuranceCents: number): OwnedExpenseLine[] {
	return defaultExpenseLines()
		.filter((l): l is OwnedExpenseLine => l.kind !== 'vacancy')
		.map((l) => {
			if (l.kind === 'tax' && l.unit === 'usd') return { ...l, cents: taxCents };
			if (l.kind === 'insurance' && l.unit === 'usd') return { ...l, cents: insuranceCents };
			return l;
		});
}

const unitId = (n: number): string => `5a3b1e00-0000-4000-8500-${String(n).padStart(12, '0')}`;

export function buildSampleProperties(today: string): SampleProperty[] {
	const entered = addDays(today, -30);
	return [
		{
			// Several units, one vacant, one lease ending within 90 days.
			id: 'sample-1',
			name: 'Cedar Court Fourplex',
			address: '418 Quillon Way, Harlow Springs, OK 74201',
			propertyType: 'multi-family',
			units: [
				{
					id: unitId(1),
					label: 'Unit 1',
					rentCents: 95_000,
					occupied: true,
					leaseEnd: addDays(today, 45)
				},
				{
					id: unitId(2),
					label: 'Unit 2',
					rentCents: 98_000,
					occupied: true,
					leaseEnd: addDays(today, 210)
				},
				{ id: unitId(3), label: 'Unit 3', rentCents: 92_000, occupied: false, leaseEnd: null }
			],
			expenses: expenses(31_000, 14_000),
			paymentCents: 148_000,
			loanBalance: { cents: 21_500_000, enteredOn: entered },
			valueEstimate: { cents: 34_000_000, enteredOn: entered },
			notes: 'Sample property. Roof replaced in the sample timeline.'
		},
		{
			// A lease already ended on an occupied unit; no value estimate, no loan.
			id: 'sample-2',
			name: 'Marrow Street Bungalow',
			address: '77 Tallow Row, Bayou Verde, LA 70201',
			propertyType: 'single-family',
			units: [
				{
					id: unitId(4),
					label: 'Main house',
					rentCents: 135_000,
					occupied: true,
					leaseEnd: addDays(today, -20)
				}
			],
			expenses: expenses(18_000, 9_000),
			paymentCents: null,
			loanBalance: null,
			valueEstimate: null,
			notes: ''
		},
		{
			// A payment but no loan balance; one lease well past the 90-day window.
			id: 'sample-3',
			name: 'Juniper Flats Condo',
			address: '5 Ocotillo Terrace, Juniper Mesa, AZ 85801',
			propertyType: 'condo',
			units: [
				{
					id: unitId(5),
					label: 'Unit 5B',
					rentCents: 160_000,
					occupied: true,
					leaseEnd: addDays(today, 300)
				}
			],
			expenses: expenses(22_000, 7_000),
			paymentCents: 99_000,
			loanBalance: null,
			valueEstimate: { cents: 27_500_000, enteredOn: entered },
			notes: ''
		}
	];
}
