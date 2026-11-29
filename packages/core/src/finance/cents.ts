// Exact integer-cents money primitives for the investor finance core (INV-01).
//
// Every money amount is an integer number of cents. Percentages that feed money math are integer
// basis points (1 bp = 0.01%). Rounding is half away from zero everywhere, and is applied once,
// at the point a fractional cent would otherwise appear. Display rounding lives in
// `@tran/core/format`, never here. User-typed input parsing lives in ./parse (the calculator pages
// ship this module without it); both are re-exported from ./money.

/** An integer number of US cents. */
export type Cents = number;

/** $100,000,000. Keeps `cents * bps` (bps <= 10,000) below 2^53, so the product is exact. */
export const MAX_CENTS = 10_000_000_000;

/** Turns -0 into 0 so results compare cleanly with `Object.is` and `toEqual`. */
const noNegZero = (n: number): number => n + 0;

/** Rounds a float half away from zero: 2.5 -> 3, -2.5 -> -3. */
export function roundHalfAway(x: number): number {
	return noNegZero(Math.sign(x) * Math.round(Math.abs(x)));
}

/**
 * Exact integer division rounded half away from zero. `num` must be a safe integer and `den` a
 * positive safe integer. The quotient comes from a truncating float division (exact enough at
 * these magnitudes) and the remainder is recomputed with integer arithmetic.
 */
export function divRoundHalfAway(num: number, den: number): number {
	const q = Math.trunc(num / den);
	const r = num - q * den;
	return noNegZero(Math.abs(r) * 2 >= den ? q + Math.sign(r) : q);
}

/**
 * `c * bps / 10000`, exact, rounded half away from zero.
 *
 * Why not the obvious float expression: the division by 10000 is inexact in binary floating point,
 * so a product that should land exactly on .5 can come out as .49999 or .50001 and round the
 * wrong way (see the banned form below). Math.round also rounds -2.5 to -2, toward +infinity,
 * not away from zero.
 * The product `c * bps` itself is an exact integer while |c| <= MAX_CENTS.
 */
// Banned form, kept only as a warning: Math.round(c * bps / 10000)
export function mulBps(c: Cents, bps: number): Cents {
	const n = c * bps;
	const q = Math.trunc(n / 10000);
	const r = n - q * 10000;
	return noNegZero(Math.abs(r) >= 5000 ? q + Math.sign(r) : q);
}
