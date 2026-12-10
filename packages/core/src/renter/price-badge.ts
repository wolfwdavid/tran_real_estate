// Price-drop badge, delisted evidence and since-last-visit counts (RENT-09, RENT-10, RENT-11).
// Pure and clock-free: callers pass `now`; dates are compared as YYYY-MM-DD strings.

import { utcDayDiff } from './dates.js';
import type { HistoryEvent } from './history.js';
import { listingStatus } from './listing-status.js';

export const DROP_FLOOR_PCT = 1;
export const DROP_WINDOW_DAYS = 30;
// Flipping this to true makes sample rows carry the "as of" stamp (owner confirmation pending, D-28).
export const ASOF_ON_SAMPLE_ROWS = false;

export const showAsOf = (source: 'rentcast' | 'sample'): boolean =>
	source === 'rentcast' || ASOF_ON_SAMPLE_ROWS;

export type PriceDrop = { from: number; to: number; amount: number; percent: number; on: string };
export type DelistedEvidence = {
	on: string | null;
	basis: 'removed-date' | 'delisted-event' | 'inactive-status';
};
export type StatusRow = {
	status: string | null;
	lastSeenDate: string | null;
	removedDate?: string | null;
};

/** Events of the current listing episode, oldest-first (a relist starts a new episode, D-04). */
function currentEpisode(events: readonly HistoryEvent[]): HistoryEvent[] {
	const asc = [...events].reverse();
	let start = 0;
	asc.forEach((e, i) => {
		if (e.kind === 'relisted') start = i + 1;
	});
	return asc.slice(start);
}

export function latestEpisodeDrop(events: readonly HistoryEvent[]): PriceDrop | null {
	const ep = currentEpisode(events);
	if (ep.some((e) => e.kind === 'delisted')) return null;
	const last = [...ep].reverse().find((e) => e.kind === 'rent-changed');
	if (!last || last.rent === null || last.change === null || last.change >= 0) return null;
	const amount = -last.change;
	const from = last.rent + amount;
	// Both sides must be real rents: a recorded 0 (or a broken number) is not a price drop.
	if (!(last.rent > 0) || !Number.isFinite(from)) return null;
	if (!(amount * 100 >= from * DROP_FLOOR_PCT)) return null;
	return {
		from,
		to: last.rent,
		amount,
		percent: Math.round((amount * 100) / from),
		on: last.date
	};
}

export function priceDrop(events: readonly HistoryEvent[], now: Date): PriceDrop | null {
	const drop = latestEpisodeDrop(events);
	if (!drop) return null;
	const days = utcDayDiff(now, drop.on);
	return typeof days === 'number' && days >= 0 && days <= DROP_WINDOW_DAYS ? drop : null;
}

export function delistedEvidence(
	row: StatusRow,
	events: readonly HistoryEvent[],
	now: Date
): DelistedEvidence | null {
	const delistedEvent = [...currentEpisode(events)].reverse().find((e) => e.kind === 'delisted');
	if (listingStatus(row, now).kind !== 'gone' && !delistedEvent) return null;
	const removed = typeof row.removedDate === 'string' ? row.removedDate.slice(0, 10) : '';
	if (/^\d{4}-\d{2}-\d{2}$/.test(removed)) return { on: removed, basis: 'removed-date' };
	if (delistedEvent) return { on: delistedEvent.date, basis: 'delisted-event' };
	return { on: null, basis: 'inactive-status' };
}

export function priceBadgeState(
	row: StatusRow,
	events: readonly HistoryEvent[],
	now: Date
): { drop: PriceDrop | null; evidence: DelistedEvidence | null } {
	const evidence = delistedEvidence(row, events, now);
	return { drop: evidence ? null : priceDrop(events, now), evidence };
}

export function countsSince(
	items: readonly {
		row: StatusRow;
		events: readonly HistoryEvent[];
		countDelisted: boolean;
		/** False leaves this item's drop out (its delisting can still count). Default true. */
		countDrop?: boolean;
	}[],
	lastSeenAt: number | null,
	now: Date
): { drops: number; delisted: number } {
	const out = { drops: 0, delisted: 0 };
	if (lastSeenAt === null) return out;
	const visitDay = new Date(lastSeenAt).toISOString().slice(0, 10);
	// After the visit day and not in the future (the badges hide future dates too). No 30-day limit.
	const today = now.toISOString().slice(0, 10);
	const since = (on: string) => on > visitDay && on <= today;
	for (const { row, events, countDelisted, countDrop = true } of items) {
		const evidence = delistedEvidence(row, events, now);
		if (evidence === null) {
			const drop = countDrop ? latestEpisodeDrop(events) : null;
			if (drop && since(drop.on)) out.drops++;
		} else if (countDelisted && evidence.on !== null && since(evidence.on)) {
			out.delisted++;
		}
	}
	return out;
}
