// Portfolio summary model: pure rows for the printed table, built from buildPortfolioView so no
// figure is derived here (D-12). One label map feeds the table and the lease list (D-14), and
// free-text fields beyond the label are never read.
import type { LeaseEnd, PortfolioTotals } from '@tran/core/finance';
import { buildPortfolioView, type ViewProperty } from './portfolio-view';
import { localToday } from './dates';
import * as c from './summary-copy';

export interface SummaryRow {
	id: string;
	label: string;
	units: string;
	rentMonthly: number;
	expensesMonthly: number;
	cashFlowMonthly: number;
	/** null when no loan balance was entered. */
	loanBalanceCents: number | null;
	/** null when no value estimate was entered. */
	equityCents: number | null;
	/** 'Last entered 12 Dec 2026'; null for sample rows (never stored). */
	lastEntered: string | null;
}

export interface SummaryModel {
	rows: SummaryRow[];
	totals: PortfolioTotals;
	leaseItems: LeaseEnd[];
	subtitle: string;
	anyDatesEntered: boolean;
}

/** "3 properties · 12 units" for the sheet header; counts do not depend on the hide choice. */
export const summarySubtitle = (properties: readonly ViewProperty[], today: string): string =>
	buildSummary(properties, today, false).subtitle;

export function buildSummary(
	properties: readonly ViewProperty[],
	today: string,
	hide: boolean
): SummaryModel {
	const view = buildPortfolioView(properties, today);
	const labels = new Map(
		view.cards.map(({ property: p }, i) => [
			p.id,
			hide ? c.propertyLabel(i + 1) : p.address.trim() || p.name
		])
	);
	const rows = view.cards.map(({ property: p, figures: f }): SummaryRow => ({
		id: p.id,
		label: labels.get(p.id) ?? '',
		units: c.unitsCell(f.unitsOccupied, f.unitsTotal),
		rentMonthly: f.rentMonthly,
		expensesMonthly: f.expensesMonthly,
		cashFlowMonthly: f.cashFlowMonthly,
		loanBalanceCents: f.loanBalanceCents,
		equityCents: f.equityCents,
		lastEntered: p.updatedAt ? c.lastEntered(localToday(new Date(p.updatedAt))) : null
	}));
	return {
		rows,
		totals: view.totals,
		leaseItems: view.leaseEnds.map((l) => ({ ...l, propertyName: labels.get(l.propertyId) ?? '' })),
		subtitle: c.subtitle(view.totals.propertyCount, view.totals.unitsTotal),
		anyDatesEntered: view.anyDatesEntered
	};
}
