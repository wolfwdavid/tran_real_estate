// Pure view-model for the portfolio page (D-05, D-12, D-24). Every figure comes from the core
// portfolio math; this module only decides which note, unit status or order the page shows.
import {
	daysBetween,
	leaseEnds,
	ownedFigures,
	portfolioTotals,
	type LeaseEnd,
	type OwnedFigures,
	type OwnedMath,
	type PortfolioTotals
} from '@tran/core/finance';
import * as c from './copy';
import { buildSampleProperties } from './fixtures/sample-portfolio';
import type { PortfolioData, PortfolioRecord } from './schema';

export type ViewProperty = PortfolioData & { id: string; updatedAt?: string };

export type CardNoteKey = keyof typeof c.CARD_NOTES;

export interface UnitRowView {
	id: string;
	label: string;
	status: 'occupied' | 'ended' | 'vacant';
	/** '$1,300 a month', or '$1,300 listed, earns $0 now' for a vacant unit. */
	rentText: string;
	/** 'Occupied · lease ends 30 Jan 2027'; empty for a vacant unit (its badge says Vacant). */
	statusText: string;
}

export interface CardView {
	property: ViewProperty;
	figures: OwnedFigures;
	/** Whole percent of units occupied, from the core totals. */
	occupancyPct: number;
	notes: CardNoteKey[];
	units: UnitRowView[];
}

export interface PortfolioViewModel {
	cards: CardView[];
	totals: PortfolioTotals;
	leaseEnds: LeaseEnd[];
	/** At least one occupied unit has a lease end date, in or out of the 90-day window. */
	anyDatesEntered: boolean;
}

const toMath = (p: ViewProperty): OwnedMath => ({
	units: p.units,
	expenses: p.expenses,
	paymentCents: p.paymentCents,
	loanBalance: p.loanBalance,
	valueEstimate: p.valueEstimate
});

export function cardNotes(figures: OwnedFigures, property: ViewProperty): CardNoteKey[] {
	const hasPayment = (property.paymentCents ?? 0) > 0;
	const notes: CardNoteKey[] = [];
	if (hasPayment && property.loanBalance === null) notes.push('no-balance');
	if (!hasPayment) notes.push('no-payment');
	if (!figures.anyOccupied) notes.push('none-occupied');
	if (figures.missing.includes('property-tax')) notes.push('no-tax');
	if (figures.missing.includes('insurance')) notes.push('no-insurance');
	return notes;
}

export function unitRows(property: ViewProperty, today: string): UnitRowView[] {
	return property.units.map((u) => {
		if (!u.occupied) {
			return {
				id: u.id,
				label: u.label,
				status: 'vacant',
				rentText: c.vacantRent(u.rentCents),
				statusText: ''
			};
		}
		const ended = u.leaseEnd !== null && daysBetween(today, u.leaseEnd) < 0;
		return {
			id: u.id,
			label: u.label,
			status: ended ? 'ended' : 'occupied',
			rentText: c.unitRent(u.rentCents),
			statusText:
				u.leaseEnd === null
					? c.OCCUPIED_NO_LEASE
					: ended
						? c.leaseEnded(u.leaseEnd)
						: c.occupiedWithLease(u.leaseEnd)
		};
	});
}

export function buildPortfolioView(
	properties: readonly ViewProperty[],
	today: string
): PortfolioViewModel {
	const cards = properties.map((property) => {
		const figures = ownedFigures(toMath(property));
		return {
			property,
			figures,
			occupancyPct: portfolioTotals([toMath(property)]).occupancyPct ?? 0,
			notes: cardNotes(figures, property),
			units: unitRows(property, today)
		};
	});
	return {
		cards,
		totals: portfolioTotals(properties.map(toMath)),
		leaseEnds: leaseEnds(properties, today),
		anyDatesEntered: properties.some((p) => p.units.some((u) => u.occupied && u.leaseEnd !== null))
	};
}

export type Visible =
	| { state: 'loading' }
	| { state: 'empty' }
	| { state: 'real'; properties: ViewProperty[] }
	| { state: 'sample'; properties: ViewProperty[] };

/** D-23: samples show only in sample mode with zero real rows, and are never stored. */
export function pickVisible(i: {
	real: readonly PortfolioRecord[] | undefined;
	modeSource: string | null;
	today: string;
}): Visible {
	if (i.real === undefined || i.modeSource === null) return { state: 'loading' };
	if (i.real.length > 0) return { state: 'real', properties: [...i.real] };
	if (i.modeSource === 'sample') {
		return { state: 'sample', properties: buildSampleProperties(i.today) };
	}
	return { state: 'empty' };
}
