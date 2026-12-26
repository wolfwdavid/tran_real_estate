// Content Studio storage types (Phase 9, STU-01 / STU-04). Dependency-free at runtime (type
// imports, two constant tuples and the pure HUD block guard), so routes, builders and the print
// view can import them without pulling in Dexie.
//
// A SnapshotRecord is FROZEN at save time (09-RESEARCH Pattern 7): the print route renders it with
// zero RentCast calls and never reads the expiring response cache. It holds computed metrics, the
// chart inputs, the aggregate-only listings summary, the reviewed narrative, the options, the
// provenance and a copy of the disclosure fields. It never holds a raw RentCast response, a
// listing address or the logo bytes (the logo is referenced from the agent profile: `hasLogo`).
import type { MarketStatsInput } from '@tran/core/markets';
import type { AggregatedSample, DisclosureProfile, SnapshotMetrics } from '@tran/core/studio';

/** The four studio tools; each autosaves one working form. */
export const STUDIO_TOOLS = ['listing', 'social', 'reel', 'snapshot'] as const;
export type StudioTool = (typeof STUDIO_TOOLS)[number];

/** One tool's autosaved form ("Studio forms" in the backup). `data` is the form's plain value. */
export interface StudioDraftRecord {
	tool: StudioTool;
	data: unknown;
	/** ISO timestamp of the last write. */
	updatedAt: string;
}

/** The report sections a snapshot can include, in report order. */
export const SNAPSHOT_SECTION_KEYS = [
	'keyFigures',
	'rentTrend',
	'priceToRent',
	'rentByBedroom',
	'domInventory',
	'hudFmr',
	'marketNotes'
] as const;
export type SnapshotSectionKey = (typeof SNAPSHOT_SECTION_KEYS)[number];

/** The reviewed market notes as saved. `artifactId` links the Phase 5 AI draft when there is one. */
export interface SnapshotNarrative {
	text: string;
	artifactId: string | null;
	provider: string | null;
	model: string | null;
	sampleOutput: boolean;
}

export interface SnapshotOptions {
	eho: boolean;
	tranFooter: boolean;
	sections: SnapshotSectionKey[];
}

/** The agent at save time: disclosure fields and effective colors. The logo stays in the profile. */
export interface SnapshotAgent {
	disclosure: DisclosureProfile;
	brandPrimary: string;
	brandAccent: string;
	hasLogo: boolean;
}

/** Chart inputs: exactly the `stats` prop of the Phase 7 ZipTrendChart / PriceToRentChart. */
export interface SnapshotSeries {
	rentTrend: MarketStatsInput | null;
	priceToRent: MarketStatsInput | null;
}

/** The HUD Fair Market Rent block frozen at save time (Phase 30, AGT-12). Never read by a prompt builder. */
export interface SnapshotFmr {
	fiscalYear: number;
	zip: string;
	source: 'hud' | 'sample';
	kind: 'safmr' | 'metro' | 'spans' | 'not-on-file' | 'unavailable';
	/** Five integers, studio to 4 bedrooms; null when no figure exists for the ZIP. */
	rents: readonly number[] | null;
	metro: { areaName: string; rents: readonly number[] } | null;
}

const FMR_KEYS = ['fiscalYear', 'zip', 'source', 'kind', 'rents', 'metro'];
const FMR_KINDS = ['safmr', 'metro', 'spans', 'not-on-file', 'unavailable'];
const isObj = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const isRentList = (r: unknown): boolean =>
	Array.isArray(r) && r.length === 5 && r.every((n) => Number.isInteger(n) && n > 0);

/**
 * Shape guard for the frozen HUD block (empty = well formed). The one guard for storage, backup
 * import and the printed report, as strict as the builder: a kind carries exactly the figures it
 * prints. 'safmr' has rents (its metro is optional), 'metro' has a metro and no rents, and the
 * kinds with no figure carry neither. Rents are positive whole dollars.
 */
export function fmrViolations(f: unknown): string[] {
	if (!isObj(f)) return ['fmr:not-object'];
	const out = Object.keys(f)
		.filter((k) => !FMR_KEYS.includes(k))
		.map((k) => `fmr.${k}`);
	if (!Number.isInteger(f.fiscalYear)) out.push('fmr.fiscalYear:not-integer');
	if (typeof f.zip !== 'string') out.push('fmr.zip:not-string');
	if (f.source !== 'hud' && f.source !== 'sample') out.push('fmr.source:invalid');
	if (typeof f.kind !== 'string' || !FMR_KINDS.includes(f.kind)) out.push('fmr.kind:invalid');
	if (f.rents !== null && !isRentList(f.rents)) out.push('fmr.rents:invalid');
	const m = f.metro ?? null;
	if (m !== null) {
		if (!isObj(m)) out.push('fmr.metro:not-object');
		else {
			for (const k of Object.keys(m))
				if (k !== 'areaName' && k !== 'rents') out.push(`fmr.metro.${k}`);
			if (typeof m.areaName !== 'string') out.push('fmr.metro.areaName:not-string');
			if (!isRentList(m.rents)) out.push('fmr.metro.rents:invalid');
		}
	}
	if ((f.kind === 'safmr') !== (f.rents !== null)) out.push('fmr.rents:kind-mismatch');
	if (f.kind === 'metro' && m === null) out.push('fmr.metro:missing');
	if (f.kind !== 'safmr' && f.kind !== 'metro' && m !== null) out.push('fmr.metro:kind-mismatch');
	return out;
}

export interface SnapshotRecord {
	/** uuid for saved records; the 09-14 sample record uses 'sample' and is never stored. */
	id: string;
	zip: string;
	placeName: string | null;
	createdAt: string;
	sample: boolean;
	source: 'rentcast' | 'sample';
	/** When the market statistics were fetched (provenance). */
	fetchedAt: string;
	metrics: SnapshotMetrics;
	series: SnapshotSeries;
	listingsSample: AggregatedSample | null;
	listingsFetchedAt: string | null;
	narrative: SnapshotNarrative | null;
	options: SnapshotOptions;
	agent: SnapshotAgent;
	/** Optional: records saved before v1.4 have none. */
	fmr?: SnapshotFmr;
}
