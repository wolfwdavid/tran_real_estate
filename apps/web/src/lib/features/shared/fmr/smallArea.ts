// Pure view-state mapping for the Small Area line, shared by FmrBenchmark and the snapshot builder.
// Imports only core, never a loader, so no data-loading code rides along with it (D-20).
import {
	lookupFmr,
	lookupSmallArea,
	needsSafmr,
	type FmrColumn,
	type FmrData,
	type SafmrData
} from '@tran/core/markets';

export type MetroFigure = { areaCode: string; areaName: string; rentDollars: number };

export type SmallAreaView =
	| {
			kind: 'safmr';
			fiscalYear: number;
			column: FmrColumn;
			rentDollars: number;
			metro: MetroFigure | null;
	  }
	| {
			kind: 'metro-fallback';
			fiscalYear: number;
			column: FmrColumn;
			areaCode: string;
			areaName: string;
			rentDollars: number;
	  }
	| {
			kind: 'small-loading';
			fiscalYear: number | null;
			column: FmrColumn;
			metro: MetroFigure | null;
	  }
	| { kind: 'safmr-failed' }
	| { kind: 'spans' }
	| { kind: 'unknown' };

export function smallAreaView(a: {
	fmr: FmrData;
	safmr: SafmrData | null;
	safmrFailed: boolean;
	zip: string;
	column: FmrColumn;
}): SmallAreaView {
	const { fmr, safmr, safmrFailed, zip, column } = a;
	// A missing file is never an answer: a failed load must not reach lookupSmallArea (D-07).
	if (safmr === null && needsSafmr(fmr, zip)) {
		if (safmrFailed) return { kind: 'safmr-failed' };
		const m = lookupFmr(fmr, zip, column);
		return {
			kind: 'small-loading',
			fiscalYear: m.kind === 'area' ? m.fiscalYear : null,
			column,
			metro:
				m.kind === 'area'
					? { areaCode: m.areaCode, areaName: m.areaName, rentDollars: m.rentDollars }
					: null
		};
	}
	const found = lookupSmallArea(fmr, safmr, zip, column);
	switch (found.kind) {
		case 'safmr':
			return {
				kind: 'safmr',
				fiscalYear: found.fiscalYear,
				column,
				rentDollars: found.rentDollars,
				metro: found.metro
			};
		case 'metro-fmr-only':
			return {
				kind: 'metro-fallback',
				fiscalYear: found.fiscalYear,
				column,
				areaCode: found.areaCode,
				areaName: found.areaName,
				rentDollars: found.rentDollars
			};
		case 'spans':
			return { kind: 'spans' };
		default:
			return { kind: 'unknown' };
	}
}
