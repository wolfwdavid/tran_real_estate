// Every string of the HUD Fair Market Rent block lives here, verbatim from 26-UI-SPEC "Copywriting
// Contract", so the banned-terms scope reads one file. Area names are data and are never edited.
// The sample line, sample caveat and sample over-line never say "HUD"; the sample note names it
// on purpose. The sample tag is the existing CHIP_SAMPLE chip, not a string here.
import type { FmrColumn } from '@tran/core/markets';

export const FMR_HEADING = 'Fair Market Rent benchmark';
export const FMR_TAG_HUD = 'HUD benchmark';
export const FMR_LOADING = 'Checking Fair Market Rent…';

export const FMR_BEDS_STUDIO = 'studio';
export const FMR_BEDS_ONE = '1 bedroom';

export const FMR_OVER_HUD = 'HUD publishes Fair Market Rents up to 4 bedrooms.';
export const FMR_OVER_SAMPLE = 'Sample Fair Market Rents go up to 4 bedrooms.';
export const FMR_SPANS =
	'No single HUD Fair Market Rent for this ZIP: it spans two or more HUD areas.';
export const FMR_UNKNOWN = 'No HUD Fair Market Rent on file for this ZIP.';

export const FMR_CAVEAT = 'A government benchmark for voucher programs, not a market rent.';
export const FMR_CAVEAT_SAMPLE = 'An invented figure for a sample area, not a real benchmark.';

export const FMR_NOTE_SUMMARY = 'What is this?';
/** `sr-only` suffix after the visible summary text (rendered with a leading space). */
export const FMR_NOTE_SUMMARY_SR = 'about the Fair Market Rent benchmark';
export const FMR_NOTE_1 =
	'HUD generally sets this figure at about the 40th percentile of gross rents in the area, for voucher programs. It is not a market rent, a price limit or an offer.';
export const FMR_NOTE_2 = 'It includes utilities, while an asking rent usually does not.';
export const FMR_NOTE_3 =
	'If you use a housing voucher, your local housing authority sets the payment standard and decides what qualifies. Some areas use ZIP-level figures instead.';
export const FMR_NOTE_LINK = "Read more on HUD's Fair Market Rent page";
export const FMR_NOTE_LINK_HREF = 'https://www.huduser.gov/portal/datasets/fmr.html';
export const FMR_NOTE_5 =
	'This site is not affiliated with, endorsed by or certified by the U.S. Department of Housing and Urban Development or HUD User.';
export const FMR_NOTE_SAMPLE =
	'These figures are invented for the sample listings. Real HUD Fair Market Rents appear for real ZIP codes.';

/** 'FY' plus the four-digit federal fiscal year. */
export const fyLabel = (fy: number): string => `FY${fy}`;

/** 0 is 'studio', 1 is '1 bedroom', 2 to 4 are '{n} bedrooms'. */
export const bedsLabel = (column: FmrColumn): string =>
	column === 0 ? FMR_BEDS_STUDIO : column === 1 ? FMR_BEDS_ONE : `${column} bedrooms`;

export type FmrLineParts = { fy: number; area: string; column: FmrColumn; amount: string };

const tail = (p: FmrLineParts) =>
	`${fyLabel(p.fy)}, ${p.area}, ${bedsLabel(p.column)}: ${p.amount} a month including utilities`;

export const fmrLineHud = (p: FmrLineParts): string => `HUD Fair Market Rent, ${tail(p)}`;
export const fmrLineSample = (p: FmrLineParts): string => `Sample Fair Market Rent, ${tail(p)}`;

// Phase 30 (30-UI-SPEC Part 1): the Small Area line, the metro line beside it, and the new states.
export const FMR_FALLBACK_NOTE =
	'HUD publishes no Small Area figure for this ZIP, so the area figure is shown.';
export const FMR_SMALL_LOADING = 'Checking for a ZIP-level figure…';
export const FMR_SMALL_FAILED = 'The ZIP-level figure could not be loaded.';
export const FMR_RETRY = 'Try again';

export type FmrSafmrParts = { fy: number; zip: string; column: FmrColumn; amount: string };

export const fmrLineSafmr = (p: FmrSafmrParts): string =>
	`HUD Small Area Fair Market Rent, ${fyLabel(p.fy)}, ZIP ${p.zip}, ${bedsLabel(p.column)}: ${p.amount} a month including utilities`;

export type FmrAreaLineParts = { area: string; column: FmrColumn; amount: string };

export const fmrAreaLine = (p: FmrAreaLineParts): string =>
	`HUD area Fair Market Rent, ${p.area}, ${bedsLabel(p.column)}: ${p.amount} a month`;

// Phase 30 (30-UI-SPEC Part 2): the history control label. The rest of the history copy lives in
// history-copy.ts so it ships only with the lazy FmrHistory chunk.
export const FMR_HISTORY_SHOW = 'Show past years';
export const FMR_HISTORY_HIDE = 'Hide past years';
