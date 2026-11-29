// THE single display formatter for investor figures (INV-01). Every money, percent, ratio and date
// string the investor portal shows, and every figure the AI narration post-check parses back, comes
// from this module. Do not hand-roll another formatter: the post-check parser must round-trip
// exactly these strings.
//
// Rules (07-UI-SPEC Typography):
// - Money is whole dollars; cents are rounded half away from zero, exactly, from integer cents.
// - Negatives use a true minus sign (U+2212), never parentheses and never an ASCII hyphen.
// - A value that rounds to zero is shown unsigned ("$0", "0.0%").
// - Ranges read "$1,700 to $2,000". A missing value is an em dash (NOT_AVAILABLE).
// - Dates are calendar dates formatted in UTC.
//
// The code lives in ./base (money, percent, ratio) and ./more (ranges, rates, dates) so the
// calculator pages ship only what they use.

export * from './base.js';
export * from './more.js';
