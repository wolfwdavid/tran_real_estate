// Pure builder for the frozen HUD Fair Market Rent block on a snapshot record (Phase 30, AGT-12).
// Data-layer free: no #lib/data import, no network, no Dexie. The caller passes the already loaded
// files. Figures come only from core lookups through smallAreaView (D-20); a missing or failed file
// yields kind 'unavailable' with no figure, never a guess. Current fiscal year only (D-15).
import {
	federalFiscalYear,
	lookupFmr,
	needsSafmr,
	type FmrColumn,
	type FmrData,
	type SafmrData
} from '@tran/core/markets';
import { smallAreaView, type SmallAreaView } from '#lib/features/shared/fmr/smallArea.ts';
import type { SnapshotFmr } from '#lib/storage/studio/types.ts';

const COLUMNS: readonly FmrColumn[] = [0, 1, 2, 3, 4];

export interface BuildFmrBlockArgs {
	fmr: FmrData | null;
	safmr: SafmrData | null;
	safmrFailed: boolean;
	zip: string;
	source: 'hud' | 'sample';
	/** Used only when no fmr file is loaded, so the block still names a year. */
	fiscalYear: number;
}

const none = (
	a: BuildFmrBlockArgs,
	kind: SnapshotFmr['kind'],
	fiscalYear = a.fmr?.fiscalYear ?? a.fiscalYear
): SnapshotFmr => ({ fiscalYear, zip: a.zip, source: a.source, kind, rents: null, metro: null });

/** Sample mode: the invented metro figures only, never a Small Area lookup with a null file. */
function sampleBlock(a: BuildFmrBlockArgs, fmr: FmrData): SnapshotFmr {
	const rows = COLUMNS.map((c) => lookupFmr(fmr, a.zip, c));
	const first = rows[0]!;
	if (first.kind === 'spans') return none(a, 'spans');
	if (rows.some((r) => r.kind !== 'area'))
		return none(a, first.kind === 'area' ? 'unavailable' : 'not-on-file');
	return {
		fiscalYear: fmr.fiscalYear,
		zip: a.zip,
		source: a.source,
		kind: 'metro',
		rents: null,
		metro: {
			areaName: first.kind === 'area' ? first.areaName : '',
			rents: rows.map((r) => (r.kind === 'area' ? r.rentDollars : 0))
		}
	};
}

export function buildFmrBlock(a: BuildFmrBlockArgs): SnapshotFmr {
	const { fmr } = a;
	if (!fmr) return none(a, 'unavailable');
	if (a.source === 'sample') return sampleBlock(a, fmr);
	const views: SmallAreaView[] = COLUMNS.map((column) =>
		smallAreaView({ fmr, safmr: a.safmr, safmrFailed: a.safmrFailed, zip: a.zip, column })
	);
	const first = views[0]!;
	if (first.kind === 'spans') return none(a, 'spans');
	if (first.kind === 'unknown') return none(a, 'not-on-file');
	// safmr-failed, small-loading, or columns that disagree: no figure rather than a mixed one.
	if (first.kind === 'safmr') {
		if (!views.every((v) => v.kind === 'safmr')) return none(a, 'unavailable');
		const safe = views as Extract<SmallAreaView, { kind: 'safmr' }>[];
		const metros = safe.map((v) => v.metro);
		return {
			fiscalYear: first.fiscalYear,
			zip: a.zip,
			source: a.source,
			kind: 'safmr',
			rents: safe.map((v) => v.rentDollars),
			metro: metros.every((m) => m !== null)
				? { areaName: metros[0]!.areaName, rents: metros.map((m) => m!.rentDollars) }
				: null
		};
	}
	if (first.kind === 'metro-fallback') {
		if (!views.every((v) => v.kind === 'metro-fallback')) return none(a, 'unavailable');
		const m = views as Extract<SmallAreaView, { kind: 'metro-fallback' }>[];
		return {
			fiscalYear: first.fiscalYear,
			zip: a.zip,
			source: a.source,
			kind: 'metro',
			rents: null,
			metro: { areaName: first.areaName, rents: m.map((v) => v.rentDollars) }
		};
	}
	return none(a, 'unavailable');
}

/** The data-layer loaders, injected so this file stays free of #lib/data. */
export interface FmrLoaders {
	fmr: () => Promise<FmrData>;
	/** Resolves null on any failure. */
	safmr: () => Promise<SafmrData | null>;
	sample: (fiscalYear: number) => Promise<FmrData>;
}

/**
 * Save-time block (D-13, D-18): loads only the whole files, never history (D-15). Any load failure
 * yields kind 'unavailable' so a save is never blocked; sample mode fetches no HUD file.
 */
export async function buildFmrForSave(
	a: { zip: string; sample: boolean; now: Date },
	loaders: FmrLoaders
): Promise<SnapshotFmr> {
	const fiscalYear = federalFiscalYear(a.now);
	const source = a.sample ? 'sample' : 'hud';
	try {
		const fmr = await (a.sample ? loaders.sample(fiscalYear) : loaders.fmr());
		const wants = !a.sample && needsSafmr(fmr, a.zip);
		const safmr = wants ? await loaders.safmr() : null;
		return buildFmrBlock({
			fmr,
			safmr,
			safmrFailed: wants && safmr === null,
			zip: a.zip,
			source,
			fiscalYear
		});
	} catch {
		return buildFmrBlock({
			fmr: null,
			safmr: null,
			safmrFailed: false,
			zip: a.zip,
			source,
			fiscalYear
		});
	}
}
