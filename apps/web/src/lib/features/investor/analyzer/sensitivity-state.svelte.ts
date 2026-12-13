// What-if state for the analyzer (INV-07..09). Runes only, no effects, no data gateway or port import.
// It is a separate class that the page state never references: nothing in the form, draft(),
// dealSnapshot or the autosave can see a lever (D-17). The one crossing into the saved deal is
// apply(), which writes three form strings. Each override remembers the baseline it was made against
// and the page load generation, and counts only while both still match (D-12), so editing a lever's
// own field returns that lever to the new baseline and a load clears everything, without effects.
import {
	analyze,
	applySensitivity,
	breakEvens as solveBreakEvens,
	clampToBounds,
	leverAvailability,
	leverBaselines,
	leverBounds,
	leverIndexOf,
	leverValueAt,
	parseMoneyInput,
	parsePercentInput,
	parseRateInput,
	type Availability,
	type BreakEven,
	type BreakEvens,
	type DealAnalysis,
	type DealInputs,
	type LeverBounds,
	type LeverName,
	type Levers
} from '@tran/core/finance';
import type { DealSources } from '../deals/schema';
import { markEdited } from './autofill';
import { bpsToText, centsToText } from './form-model';
import type { AnalyzerPageState } from './analyzer-page.svelte';

type Tag = { base: number | null; gen: number };
type Override = ({ value: number } & Tag) | null;
export type LeverNote = { kind: 'clamped' | 'invalid'; value: number };
// What Apply changed: the strings before and after, per field, so Undo restores only untouched ones.
interface UndoRecord {
	prev: { rent?: string; rate?: string; vacancy?: string };
	wrote: { rent?: string; rate?: string; vacancy?: string };
	vacancyId: string | null;
	// Apply changes one provenance entry, rent; Undo puts back that entry and no other.
	prevRentSource: DealSources['rent'];
	// The deal as Apply left it: the Undo line shows only while the form still matches.
	snapshot: string;
	gen: number;
}
export type CommitResult = { kind: 'ok' | 'clamped' | 'invalid'; value: number | null };

export class SensitivityState {
	overrides: Record<LeverName, Override> = $state.raw({ rent: null, rate: null, vacancy: null });
	// Tagged like an override, so a load or a new saved value drops the note with no effect.
	notes: Record<LeverName, (LeverNote & Tag) | null> = $state.raw({
		rent: null,
		rate: null,
		vacancy: null
	});

	constructor(readonly page: AnalyzerPageState) {}

	// Per-lever PRIMITIVE baselines (D-12): a $derived only notifies when its value changes, so editing
	// an unrelated field leaves these, and every override tag, untouched.
	readonly #rentBase: number | null = $derived.by(() => this.page.parsed.inputs?.rentCents ?? null);
	readonly #rateBase: number | null = $derived.by(() =>
		this.page.parsed.inputs ? leverBaselines(this.page.parsed.inputs).rateMilli : null
	);
	readonly #vacBase: number | null = $derived.by(() =>
		this.page.parsed.inputs ? leverBaselines(this.page.parsed.inputs).vacancyBps : null
	);

	readonly ready: boolean = $derived.by(
		() => this.page.parsed.ready && this.page.parsed.inputs !== null
	);

	readonly baseline = $derived.by(() =>
		this.#rentBase === null
			? null
			: { rentCents: this.#rentBase, rateMilli: this.#rateBase, vacancyBps: this.#vacBase }
	);

	readonly availability: Record<LeverName, Availability> | null = $derived.by(() => {
		const { inputs, errors } = this.page.parsed;
		if (!inputs) return null;
		const a = leverAvailability(inputs);
		// An invalid vacancy field parses to no amount, which is not a saved 0%: nothing to test until
		// it is fixed. (An invalid rent means not ready; an invalid rate already reads as a blank one.)
		const vac = this.page.form.expenses.find((l) => l.kind === 'vacancy');
		return a.vacancy.ok && vac && errors[`expense:${vac.id}`]
			? { ...a, vacancy: { ok: false, reason: 'field-error' } }
			: a;
	});

	#base(lever: LeverName): number | null {
		return lever === 'rent' ? this.#rentBase : lever === 'rate' ? this.#rateBase : this.#vacBase;
	}

	#effectiveOf(lever: LeverName): number | null {
		const o = this.overrides[lever];
		if (!o) return null;
		return o.base === this.#base(lever) && o.gen === this.page.generation ? o.value : null;
	}

	readonly effective = $derived.by(() => ({
		rentCents: this.#effectiveOf('rent'),
		rateMilli: this.#effectiveOf('rate'),
		vacancyBps: this.#effectiveOf('vacancy')
	}));

	readonly moved: boolean = $derived.by(
		() =>
			this.effective.rentCents !== null ||
			this.effective.rateMilli !== null ||
			this.effective.vacancyBps !== null
	);

	readonly adjusted: DealInputs | null = $derived.by(() =>
		this.ready && this.page.parsed.inputs
			? applySensitivity(this.page.parsed.inputs, this.effective)
			: null
	);

	readonly whatIf: DealAnalysis | null = $derived.by(() =>
		this.adjusted ? analyze(this.adjusted) : null
	);

	// Lazy: Svelte only evaluates this when the panel reads it. A readout whose figure is masked by an
	// invalid deal field is not available: the solver would count that field as its substitute (0).
	readonly breakEvens: BreakEvens | null = $derived.by(() => {
		if (!this.adjusted) return null;
		const be = solveBreakEvens(this.adjusted);
		const m = this.page.parsed.masked;
		const na: BreakEven = { value: null, reason: 'unavailable' };
		return {
			rentCashFlow: m.cashFlow ? na : be.rentCashFlow,
			vacancyCashFlow: m.cashFlow ? na : be.vacancyCashFlow,
			rateCashFlow: m.cashFlow ? na : be.rateCashFlow,
			rentDscr: m.dscr ? na : be.rentDscr
		};
	});

	#usable(lever: LeverName): boolean {
		return this.availability?.[lever].ok === true && this.#base(lever) !== null;
	}

	bounds(lever: LeverName): LeverBounds | null {
		const b = this.#base(lever);
		return b === null ? null : leverBounds(lever, b);
	}

	shownValue(lever: LeverName): number | null {
		return this.#effectiveOf(lever) ?? this.#base(lever);
	}

	/** Thumb index, 0 at the centre. */
	index(lever: LeverName): number {
		const b = this.#base(lever);
		const v = this.#effectiveOf(lever);
		return b === null || v === null ? 0 : leverIndexOf(lever, b, v);
	}

	note(lever: LeverName): LeverNote | null {
		const n = this.notes[lever];
		return n && n.base === this.#base(lever) && n.gen === this.page.generation
			? { kind: n.kind, value: n.value }
			: null;
	}

	#setNote(lever: LeverName, n: LeverNote | null): void {
		const tag = { base: this.#base(lever), gen: this.page.generation };
		this.notes = { ...this.notes, [lever]: n && { ...n, ...tag } };
	}

	/** Store a value; one equal to the baseline is stored as null (not moved). */
	#store(lever: LeverName, value: number): void {
		const base = this.#base(lever);
		this.overrides = {
			...this.overrides,
			[lever]: value === base ? null : { value, base, gen: this.page.generation }
		};
	}

	setIndex(lever: LeverName, i: number): void {
		const base = this.#base(lever);
		if (base === null || !this.#usable(lever)) return;
		// A slider syncing the index it already shows must not replace an exact typed value (D-05).
		if (i === this.index(lever)) return;
		const { minIndex, maxIndex } = leverBounds(lever, base);
		this.#store(lever, leverValueAt(lever, base, Math.min(maxIndex, Math.max(minIndex, i))));
		this.#setNote(lever, null);
	}

	commitText(lever: LeverName, text: string): CommitResult {
		const base = this.#base(lever);
		if (base === null || !this.#usable(lever)) return { kind: 'invalid', value: null };
		const r =
			lever === 'rent'
				? parseMoneyInput(text)
				: lever === 'rate'
					? parseRateInput(text)
					: parsePercentInput(text);
		// A number above the parser's own limit is still a number: it is pulled back like any other
		// out-of-range value (D-05), so the clamp below must see it.
		const parsed = r.ok
			? r.value === null || lever !== 'rate'
				? r.value
				: Math.round(r.value * 1000)
			: r.error === 'too-large' || r.error === 'out-of-range'
				? Number.POSITIVE_INFINITY
				: null;
		if (parsed === null) {
			this.#setNote(lever, { kind: 'invalid', value: this.shownValue(lever) ?? base });
			return { kind: 'invalid', value: null };
		}
		const { value, clamped } = clampToBounds(lever, base, parsed);
		this.#store(lever, value);
		this.#setNote(lever, clamped ? { kind: 'clamped', value } : null);
		return { kind: clamped ? 'clamped' : 'ok', value };
	}

	reset(): void {
		this.overrides = { rent: null, rate: null, vacancy: null };
		this.notes = { rent: null, rate: null, vacancy: null };
	}

	/**
	 * Form oninput for a lever's own field (by id), or for the radio group that switches the lever off
	 * (by name): drops that lever's override, so it cannot come back when the old saved value returns
	 * (D-12 edit-and-edit-back, unit or financing switched away and back).
	 */
	clearFor(field: string): void {
		const lever: LeverName | null =
			field === 'rent'
				? 'rent'
				: field === 'rate' || field === 'financing'
					? 'rate'
					: field === 'expense-vacancy-amount' || field === 'expense-vacancy-unit'
						? 'vacancy'
						: null;
		if (!lever) return;
		this.overrides = { ...this.overrides, [lever]: null };
		this.#setNote(lever, null);
	}

	// Undo record: no timer (D-21); it lives until clearUndo(), the next apply() or a load. The line is
	// also gone after any other change to the deal, including ones that fire no input event (autofill).
	#undo: UndoRecord | null = $state.raw(null);
	lastApplied: Levers | null = $state.raw(null);
	readonly undoAvailable: boolean = $derived.by(
		() =>
			this.#undo !== null &&
			this.#undo.gen === this.page.generation &&
			this.#undo.snapshot === this.page.snapshot
	);

	/** Write every moved lever into the deal form (D-10, D-11); null and no write when none moved. */
	apply(): { applied: Levers } | null {
		const eff = this.effective;
		const form = this.page.form;
		const vac = form.expenses.find((l) => l.kind === 'vacancy');
		const rentOn = eff.rentCents !== null && this.availability?.rent.ok === true;
		const rateOn = eff.rateMilli !== null && this.availability?.rate.ok === true;
		const vacOn =
			eff.vacancyBps !== null && vac !== undefined && this.availability?.vacancy.ok === true;
		if (!rentOn && !rateOn && !vacOn) return null;

		const prev: UndoRecord['prev'] = {};
		const wrote: UndoRecord['wrote'] = {};
		const applied: Levers = {};
		const prevRentSource = $state.snapshot(this.page.sources.rent) as DealSources['rent'];
		if (rentOn) {
			prev.rent = form.rent;
			form.rent = wrote.rent = centsToText(eff.rentCents!);
			this.page.sources = markEdited(this.page.sources, 'rent');
			applied.rentCents = eff.rentCents;
		}
		if (rateOn) {
			prev.rate = form.rate;
			form.rate = wrote.rate = String(eff.rateMilli! / 1000);
			applied.rateMilli = eff.rateMilli;
		}
		if (vacOn) {
			prev.vacancy = vac.amount;
			vac.amount = wrote.vacancy = bpsToText(eff.vacancyBps!);
			applied.vacancyBps = eff.vacancyBps;
		}
		this.#undo = {
			prev,
			wrote,
			vacancyId: vacOn ? vac.id : null,
			prevRentSource,
			snapshot: this.page.snapshot,
			gen: this.page.generation
		};
		this.lastApplied = applied;
		this.reset();
		return { applied };
	}

	/**
	 * Put back each field that still holds what Apply wrote; later edits are left alone (D-21).
	 * Returns the saved values it put back (empty when every field had changed), null with no record.
	 */
	undo(): Levers | null {
		const u = this.#undo;
		if (!u || u.gen !== this.page.generation) return null;
		const form = this.page.form;
		const back: LeverName[] = [];
		if (u.wrote.rent !== undefined && form.rent === u.wrote.rent) {
			form.rent = u.prev.rent!;
			const next = { ...this.page.sources };
			if (u.prevRentSource === undefined) delete next.rent;
			else next.rent = u.prevRentSource;
			this.page.sources = next;
			back.push('rent');
		}
		if (u.wrote.rate !== undefined && form.rate === u.wrote.rate) {
			form.rate = u.prev.rate!;
			back.push('rate');
		}
		const vac = u.vacancyId === null ? undefined : form.expenses.find((l) => l.id === u.vacancyId);
		if (vac && u.wrote.vacancy !== undefined && vac.amount === u.wrote.vacancy) {
			vac.amount = u.prev.vacancy!;
			back.push('vacancy');
		}
		this.#undo = null;
		// Read after the writes: each baseline is now the value that was put back.
		const restored: Levers = {};
		if (back.includes('rent')) restored.rentCents = this.#rentBase;
		if (back.includes('rate')) restored.rateMilli = this.#rateBase;
		if (back.includes('vacancy')) restored.vacancyBps = this.#vacBase;
		return restored;
	}

	clearUndo(): void {
		this.#undo = null;
	}
}
