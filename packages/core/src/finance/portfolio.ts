// Owned-portfolio math (INV-10..INV-13): pure, DOM-free, integer cents, `today` injected.
//
// Per-property figures come from the unchanged analyze() fed an all-cash shell: price = the
// investor's value estimate, rent = occupied units only, no vacancy line (the typed rent is what
// is actually collected). Only cash flow, DSCR and equity are derived here, by one subtraction or
// one float division of finished integers. validateDealInputs is deliberately not called.

import { isIsoDate } from '../crm/dates.js';
import { analyze } from './analyze.js';
import { divRoundHalfAway } from './cents.js';
import type { DealInputs, ExpenseLine, MissingInput } from './types.js';

export const LEASE_WINDOW_DAYS = 90;
/** With the rent cap, occupied rent stays <= 5e9 <= MAX_CENTS. */
export const MAX_OWNED_UNITS = 50;
export const MAX_UNIT_RENT_CENTS = 100_000_000;

export interface OwnedUnitMath {
	id: string;
	label: string;
	rentCents: number;
	occupied: boolean;
	leaseEnd: string | null;
}

export interface EnteredFigure {
	cents: number;
	enteredOn: string;
}

export interface OwnedMath {
	units: readonly OwnedUnitMath[];
	expenses: readonly ExpenseLine[];
	paymentCents: number | null;
	loanBalance: { cents: number } | null;
	valueEstimate: { cents: number } | null;
}

export interface OwnedFigures {
	rentMonthly: number;
	expensesMonthly: number;
	noiMonthly: number;
	noiAnnual: number;
	cashFlowMonthly: number;
	cashFlowAnnual: number;
	capRatePct: number | null;
	dscr: number | null;
	paymentCents: number | null;
	loanBalanceCents: number | null;
	valueEstimateCents: number | null;
	equityCents: number | null;
	unitsTotal: number;
	unitsOccupied: number;
	anyOccupied: boolean;
	missing: MissingInput[];
}

export interface PortfolioTotals {
	rentMonthly: number;
	expensesMonthly: number;
	noiMonthly: number;
	paymentCents: number;
	cashFlowMonthly: number;
	unitsTotal: number;
	unitsOccupied: number;
	occupancyPct: number | null;
	debtCents: number | null;
	debtCount: number;
	equityCents: number | null;
	equityCovered: number;
	propertyCount: number;
}

export interface LeaseEnd {
	propertyId: string;
	propertyName: string;
	unitId: string;
	label: string;
	leaseEnd: string;
	daysFromToday: number;
	ended: boolean;
}

export function ownedInputs(p: OwnedMath): DealInputs {
	let rentCents = 0;
	for (const u of p.units) if (u.occupied) rentCents += u.rentCents;
	return {
		priceCents: p.valueEstimate?.cents ?? 0,
		closing: { unit: 'usd', cents: 0 },
		repairsCents: 0,
		financing: { kind: 'cash' },
		rentCents,
		otherIncomeCents: 0,
		// Defence in depth: no vacancy line ever reaches analyze() (D-02).
		expenses: p.expenses.filter((l) => l.kind !== 'vacancy')
	};
}

export function ownedFigures(p: OwnedMath): OwnedFigures {
	const a = analyze(ownedInputs(p));
	const payment = p.paymentCents ?? 0;
	const cashFlowMonthly = a.noiMonthly - payment;
	const unitsOccupied = p.units.filter((u) => u.occupied).length;
	return {
		rentMonthly: a.gsiMonthly,
		expensesMonthly: a.opexMonthly,
		noiMonthly: a.noiMonthly,
		noiAnnual: a.noiAnnual,
		cashFlowMonthly,
		cashFlowAnnual: cashFlowMonthly * 12,
		capRatePct: a.capRatePct,
		dscr: payment > 0 ? a.noiAnnual / (payment * 12) : null,
		paymentCents: p.paymentCents,
		loanBalanceCents: p.loanBalance?.cents ?? null,
		valueEstimateCents: p.valueEstimate?.cents ?? null,
		equityCents: p.valueEstimate ? p.valueEstimate.cents - (p.loanBalance?.cents ?? 0) : null,
		unitsTotal: p.units.length,
		unitsOccupied,
		anyOccupied: unitsOccupied > 0,
		missing: a.missing
	};
}

export function portfolioTotals(items: readonly OwnedMath[]): PortfolioTotals {
	const t: PortfolioTotals = {
		rentMonthly: 0,
		expensesMonthly: 0,
		noiMonthly: 0,
		paymentCents: 0,
		cashFlowMonthly: 0,
		unitsTotal: 0,
		unitsOccupied: 0,
		occupancyPct: null,
		debtCents: null,
		debtCount: 0,
		equityCents: null,
		equityCovered: 0,
		propertyCount: items.length
	};
	for (const p of items) {
		const f = ownedFigures(p);
		t.rentMonthly += f.rentMonthly;
		t.expensesMonthly += f.expensesMonthly;
		t.noiMonthly += f.noiMonthly;
		t.paymentCents += f.paymentCents ?? 0;
		t.cashFlowMonthly += f.cashFlowMonthly;
		t.unitsTotal += f.unitsTotal;
		t.unitsOccupied += f.unitsOccupied;
		if (f.loanBalanceCents !== null) {
			t.debtCents = (t.debtCents ?? 0) + f.loanBalanceCents;
			t.debtCount += 1;
		}
		if (f.equityCents !== null) {
			t.equityCents = (t.equityCents ?? 0) + f.equityCents;
			t.equityCovered += 1;
		}
	}
	if (t.unitsTotal > 0) t.occupancyPct = divRoundHalfAway(t.unitsOccupied * 100, t.unitsTotal);
	return t;
}

const DAY_MS = 86_400_000;

function dayNumber(ymd: string): number {
	const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
	return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** Whole calendar days from one YYYY-MM-DD date to another (negative when `to` is earlier). */
export function daysBetween(fromYmd: string, toYmd: string): number {
	return dayNumber(toYmd) - dayNumber(fromYmd);
}

export function leaseEnds(
	props: readonly { id: string; name: string; units: readonly OwnedUnitMath[] }[],
	today: string,
	windowDays: number = LEASE_WINDOW_DAYS
): LeaseEnd[] {
	const out: LeaseEnd[] = [];
	for (const p of props) {
		for (const u of p.units) {
			if (!u.occupied || u.leaseEnd === null || !isIsoDate(u.leaseEnd)) continue;
			const daysFromToday = daysBetween(today, u.leaseEnd);
			if (daysFromToday > windowDays) continue;
			out.push({
				propertyId: p.id,
				propertyName: p.name,
				unitId: u.id,
				label: u.label,
				leaseEnd: u.leaseEnd,
				daysFromToday,
				ended: daysFromToday < 0
			});
		}
	}
	const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
	return out.sort(
		(a, b) =>
			Number(b.ended) - Number(a.ended) ||
			a.daysFromToday - b.daysFromToday ||
			cmp(a.propertyName, b.propertyName) ||
			cmp(a.label, b.label) ||
			cmp(a.propertyId, b.propertyId) ||
			cmp(a.unitId, b.unitId)
	);
}

/** Re-stamp the entered date only when the cents change (D-11). */
export function stampEntered(
	prev: EnteredFigure | null,
	nextCents: number | null,
	today: string
): EnteredFigure | null {
	if (nextCents === null) return null;
	if (prev !== null && prev.cents === nextCents) return prev;
	return { cents: nextCents, enteredOn: today };
}
