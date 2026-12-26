// Market Snapshot print copy (09-UI-SPEC "Report label decision" and Copywriting "Market Snapshot
// print"). Verbatim strings plus the small builders that fill in dates, names and counts from a
// frozen SnapshotRecord. The label never names the banned terms: it says "comparative market
// analysis" and "professional valuation" in full (Phase 2 precedent, no allowlist). Pure and
// DOM-free, ASCII-only source.
import { providerById, type ProviderId } from '@tran/core';
import { formatCount } from '@tran/core/budget';
import { longDate, NOT_AVAILABLE } from '@tran/core/format';
import type { SnapshotFmr, SnapshotRecord } from '#lib/storage/studio/types.ts';

export const SHORT_LABEL =
	'Market information only. Not a comparative market analysis or a professional valuation of any property.';

export const EHO_TITLE = 'Equal Housing Opportunity.';
export const EHO_STATEMENT =
	'We are pledged to the letter and spirit of U.S. policy for the achievement of equal housing opportunity throughout the Nation.';
export const TRAN_FOOTER = 'Prepared with Tran Real Estate Tools.';
export const SAMPLE_FOOTER = 'Sample data, not a real market.';
export const SAMPLE_SENTENCE =
	'Sample data: the ZIP code statistics, listings summary, and agent details in this printout are made up.';
export const NOTES_AI_NOTE = (agentName: string): string =>
	`Drafted with AI assistance from the figures above and reviewed by ${agentName}.`;
export const PRINT_HELP =
	"In the print dialog, choose Save as PDF as the destination. This toolbar won't appear on the page.";

// HUD Fair Market Rent block (Phase 30, AGT-12). Plain factual strings: no judgment, no trend, no
// eligibility wording. The acronym used in the trade for a comparative market analysis is never written.
const fy = (n: number): string => `FY${n}`;
export const SNAPSHOT_FMR_HEADING = 'HUD Fair Market Rent';
export const SNAPSHOT_FMR_CAPTION = (n: number): string =>
	`HUD Fair Market Rent, ${fy(n)}, by bedroom size, in dollars a month including utilities`;
export const SNAPSHOT_FMR_SAMPLE_CAPTION = (n: number): string =>
	`Sample Fair Market Rent, ${fy(n)}, by bedroom size, in dollars a month including utilities`;
export const SNAPSHOT_FMR_ROW_SMALL = (zip: string): string => `Small Area, ZIP ${zip}`;
export const SNAPSHOT_FMR_ROW_AREA = (area: string): string => `Area, ${area}`;
export const SNAPSHOT_FMR_FALLBACK =
	'HUD publishes no Small Area figure for this ZIP, so the area figure is shown.';
export const SNAPSHOT_FMR_SPANS =
	'This ZIP is listed under two or more HUD areas, so no single Fair Market Rent applies.';
export const SNAPSHOT_FMR_NOT_ON_FILE = 'No HUD Fair Market Rent on file for this ZIP.';
export const SNAPSHOT_FMR_UNAVAILABLE =
	'HUD Fair Market Rent figures could not be loaded when this snapshot was made.';
export const SNAPSHOT_FMR_CAVEAT =
	'A government benchmark for voucher programs. It is not a market rent, and it is not a comparative market analysis or a professional valuation.';
export const SNAPSHOT_FMR_ATTRIBUTION = (n: number): string =>
	`Source: U.S. Department of Housing and Urban Development (HUD), Fair Market Rents, ${fy(n)}. This report is not affiliated with or endorsed by HUD.`;
export const SNAPSHOT_FMR_SAMPLE_NOTE =
	'These figures are invented for the sample snapshot. Real HUD Fair Market Rents appear for real ZIP codes.';

const FMR_KEYS = ['fiscalYear', 'zip', 'source', 'kind', 'rents', 'metro'];
const FMR_KINDS = ['safmr', 'metro', 'spans', 'not-on-file', 'unavailable'];
const isObj = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const isRents = (r: unknown): boolean =>
	Array.isArray(r) && r.length === 5 && r.every((n) => Number.isInteger(n));

/**
 * The frozen HUD block when the record prints it, else null. Shape-checks like fmrViolations
 * (storage/studio/tables.ts), kept storage-free here so the report bundle stays small; a drift
 * test in snapshot-components.test.ts keeps the two in step. Never throws on an imported record.
 */
export function fmrPrinted(r: SnapshotRecord): SnapshotFmr | null {
	const f: unknown = r.fmr;
	if (!r.options.sections.includes('hudFmr') || !isObj(f)) return null;
	if (Object.keys(f).some((k) => !FMR_KEYS.includes(k))) return null;
	if (!Number.isInteger(f.fiscalYear) || typeof f.zip !== 'string') return null;
	if (f.source !== 'hud' && f.source !== 'sample') return null;
	if (typeof f.kind !== 'string' || !FMR_KINDS.includes(f.kind)) return null;
	if (f.rents !== null && f.rents !== undefined && !isRents(f.rents)) return null;
	const m = f.metro ?? null;
	if (m !== null) {
		if (!isObj(m) || Object.keys(m).some((k) => k !== 'areaName' && k !== 'rents')) return null;
		if (typeof m.areaName !== 'string' || !isRents(m.rents)) return null;
	}
	return f as unknown as SnapshotFmr;
}

/** "Mon D, YYYY" (UTC) for an ISO timestamp or YYYY-MM-DD date; the em dash when unparseable. */
export function reportDate(iso: string | null | undefined): string {
	if (!iso) return NOT_AVAILABLE;
	const d = new Date(iso);
	return Number.isFinite(d.getTime()) ? longDate(d) : NOT_AVAILABLE;
}

/** The full report label for the Important block. `notes` only when Market notes are printed. */
export function fullLabel(asOf: string, notes: { agentName: string } | null): string {
	const base =
		`This report summarizes listing-based market statistics from RentCast as of ${reportDate(asOf)}. ` +
		'It is market information only. It is not a comparative market analysis, a professional valuation of any property, or investment, legal, or tax advice. ' +
		'Figures are estimates from listings data, may not include every property, and can be wrong.';
	return notes
		? `${base} The market notes were drafted with AI assistance from the figures in this report and reviewed by ${notes.agentName}.`
		: base;
}

/** True when the record prints its Market notes section (enabled and non-empty). */
export function notesPrinted(r: SnapshotRecord): boolean {
	return (
		r.options.sections.includes('marketNotes') &&
		r.narrative !== null &&
		r.narrative.text.trim() !== ''
	);
}

/** "{Provider} {model}" for the notes provenance, or null when the record carries neither. */
function notesModel(r: SnapshotRecord): string | null {
	const n = r.narrative;
	if (!n) return null;
	const provider = n.provider ? (providerById(n.provider as ProviderId)?.label ?? n.provider) : '';
	const label = [provider, n.model ?? ''].filter((s) => s.trim() !== '').join(' ');
	return label === '' ? null : label;
}

/** The Data sources sentence, built only from the frozen record. */
export function dataSourcesSentence(r: SnapshotRecord): string {
	let out = `Market statistics from RentCast, retrieved ${reportDate(r.fetchedAt)}, based on listings RentCast saw in ZIP ${r.zip}.`;
	const s = r.listingsSample;
	if (s) {
		const kind = s.kind === 'sale' ? 'for-sale' : 'rental';
		out += ` The active listings summary uses ${formatCount(s.total)} RentCast ${kind} listings seen ${reportDate(r.listingsFetchedAt ?? s.seenAt)}.`;
	}
	if (notesPrinted(r) && r.narrative) {
		if (r.narrative.sampleOutput) {
			out += ' Market notes are sample output written in advance.';
		} else {
			const model = notesModel(r);
			out += model
				? ` Market notes drafted with ${model}.`
				: ' Market notes drafted with AI assistance.';
		}
	}
	const fmr = fmrPrinted(r);
	if (fmr && fmr.source === 'hud' && (fmr.kind === 'safmr' || fmr.kind === 'metro'))
		out += ` HUD Fair Market Rents, ${fy(fmr.fiscalYear)}.`;
	if (r.sample) out += ' All figures and agent details in this sample report are made up.';
	return out;
}

/** "Prepared {Mon D, YYYY} by {Agent name}, {Brokerage}" (parts that are empty are left out). */
export function preparedLine(createdAt: string, agentName: string, brokerage: string): string {
	const who = [agentName.trim(), brokerage.trim()].filter(Boolean).join(', ');
	const date = reportDate(createdAt);
	return who === '' ? `Prepared ${date}` : `Prepared ${date} by ${who}`;
}

/** The printout's document title (also the browser's PDF file name). */
export function snapshotDocumentTitle(r: SnapshotRecord): string {
	return `Market Snapshot - ZIP ${r.zip} - ${r.createdAt.slice(0, 10)}`;
}
