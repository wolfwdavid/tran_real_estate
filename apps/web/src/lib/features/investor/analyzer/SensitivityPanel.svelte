<script lang="ts">
	// What-if panel (24-UI-SPEC, INV-07..09): a collapsed disclosure holding three levers, the saved vs
	// what-if table, Apply and Reset, the inline Undo line and the break-even readouts. NOT a live region:
	// the table, break-evens and results carry no aria-live; every announcement goes through announce(),
	// once, a second after the last change. It writes to the deal only through SensitivityState.apply()
	// and mounts outside <form id="analyzer-form"> (plan 06), so typing here never marks a field edited.
	import { tick } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import type { DealAnalysis, LeverName, NullReason } from '@tran/core/finance';
	import { NOT_AVAILABLE, pct, ratio, usd } from '@tran/core/format';
	import { announce } from '#lib/components/a11y/announcer.svelte.js';
	import type { Slider as SliderComponent } from '#lib/components/ui/slider/index.js';
	import { Button } from '#lib/features/shared/data/platform-ui.ts';
	import { fieldName, type ParsedForm } from './form-model';
	import { loadSlider } from './load-slider';
	import SensitivityLever from './SensitivityLever.svelte';
	import {
		announceApplied,
		announceWhatIf,
		breakEvenLabel,
		breakEvenText,
		diffSrText,
		diffText,
		noteText,
		NO_CHANGE,
		NOTHING_TO_UNDO,
		SLIDER_FAILED,
		SLIDERS_RESET,
		undoneMessage,
		appliedMessage,
		type BreakEvenKey,
		type Metric
	} from './sensitivity-format';
	import type { SensitivityState } from './sensitivity-state.svelte';
	import SensitivityUndo from './SensitivityUndo.svelte';

	interface Props {
		state: SensitivityState;
		saved: DealAnalysis | null;
	}

	let { state: sens, saved }: Props = $props();

	const LEVERS: LeverName[] = ['rent', 'rate', 'vacancy'];
	const REASON: Record<NullReason, string> = {
		'no-loan': 'No loan',
		'no-cash-invested': 'No cash invested',
		'needs-interest-rate': 'Needs interest rate',
		'no-rent': 'Needs monthly rent',
		'no-price': 'Needs purchase price'
	};
	type Masked = keyof ParsedForm['masked'];
	const ROWS: {
		id: string;
		label: string;
		metric: Metric;
		masked: Masked;
		reason: 'cashFlow' | 'capRate' | 'coc' | 'dscr';
		fmt: (v: number) => string;
	}[] = [
		{
			id: 'cashFlow',
			label: 'Monthly cash flow',
			metric: 'cashFlowMonthly',
			masked: 'cashFlow',
			reason: 'cashFlow',
			fmt: usd
		},
		{
			id: 'capRate',
			label: 'Cap rate',
			metric: 'capRatePct',
			masked: 'capRate',
			reason: 'capRate',
			fmt: (v) => pct(v, 1)
		},
		{
			id: 'coc',
			label: 'Cash-on-cash',
			metric: 'cocPct',
			masked: 'coc',
			reason: 'coc',
			fmt: (v) => pct(v, 1)
		},
		{
			id: 'dscr',
			label: 'DSCR',
			metric: 'dscr',
			masked: 'dscr',
			reason: 'dscr',
			fmt: (v) => ratio(v, 2)
		}
	];
	const BREAK_EVENS: BreakEvenKey[] = [
		'rentCashFlow',
		'vacancyCashFlow',
		'rateCashFlow',
		'rentDscr'
	];

	let section = $state<HTMLElement | null>(null);
	let open = $state(false);
	let Slider = $state<typeof SliderComponent | null>(null);
	let sliderFailed = $state(false);
	let loadRequested = false; // plain on purpose: one import attempt per page life (D-16)

	function ontoggle(e: Event & { currentTarget: HTMLDetailsElement }) {
		open = e.currentTarget.open;
		if (!open) return;
		// After the render: the pinned (sticky) class must be gone first or there is nothing to scroll to.
		void tick().then(() => section?.scrollIntoView({ block: 'nearest' }));
		if (loadRequested) return;
		loadRequested = true;
		loadSlider()
			.then((m) => (Slider = m.Slider))
			.catch(() => {
				sliderFailed = true;
				announce(SLIDER_FAILED);
			});
	}

	// A figure for one side of the table: a formatted value or the reason it is not available.
	type Cell = { value: string; na?: undefined } | { value?: undefined; na: string };
	function cellOf(a: DealAnalysis | null, row: (typeof ROWS)[number]): Cell {
		const v = a?.[row.metric] ?? null;
		const key = sens.page.parsed.masked[row.masked];
		if (key) return { na: `Needs ${fieldName(sens.page.form, key)}` };
		if (v === null) return { na: REASON[a?.reasons[row.reason] ?? 'no-price'] };
		return { value: row.fmt(v) };
	}
	const numeric = (a: DealAnalysis | null, row: (typeof ROWS)[number]): number | null =>
		sens.page.parsed.masked[row.masked] ? null : (a?.[row.metric] ?? null);

	// One announcement, a second after the last settle. Only the counter is tracked: the message is built
	// when the timer fires, so a later form edit never re-announces. It carries the note of the lever that
	// settled and no other: an older note on another lever is neither repeated nor allowed to drop the figures.
	let settled = $state(0);
	let settledLever: LeverName | null = null; // plain on purpose: read only when the timer fires
	let settleTimer: ReturnType<typeof setTimeout> | undefined; // plain: nothing renders from it
	// Apply, Undo and Reset announce their own result; a settle message still waiting would replace it.
	const cancelSettle = () => clearTimeout(settleTimer);
	$effect(() => {
		if (settled === 0) return;
		settleTimer = setTimeout(() => {
			const n = settledLever ? sens.note(settledLever) : null;
			const parts = settledLever && n ? [noteText(settledLever, n)] : [];
			// Masked figures, as the table shows them: never a number worked out from an invalid field.
			if (n?.kind !== 'invalid')
				parts.push(announceWhatIf(numeric(saved, ROWS[0]), numeric(sens.whatIf, ROWS[0])));
			announce(parts.join(' '));
		}, 1000);
		return cancelSettle; // also on unmount
	});
	const onsettle = (lever: LeverName) => {
		settledLever = lever;
		settled++;
	};

	function focusApply() {
		section?.querySelector<HTMLElement>('[data-sens-apply]')?.focus();
	}

	function apply() {
		if (!sens.moved) return;
		const r = sens.apply();
		if (!r) return;
		cancelSettle();
		announce(announceApplied(r.applied));
	}

	function undo() {
		// Names only what was put back; the Undo button is removed either way, so focus always moves.
		const restored = sens.undo();
		if (restored) {
			cancelSettle();
			announce(Object.keys(restored).length > 0 ? undoneMessage(restored) : NOTHING_TO_UNDO);
		}
		focusApply();
	}

	function reset() {
		if (!sens.moved) return;
		sens.reset();
		cancelSettle();
		announce(SLIDERS_RESET);
	}

	const inactive =
		'aria-disabled:border aria-disabled:border-border aria-disabled:bg-surface aria-disabled:text-muted-foreground aria-disabled:hover:bg-surface';

	// The same rent solves both rent readouts only when each shows a plain value.
	const dscrNote = $derived(
		sens.breakEvens !== null &&
			sens.breakEvens.rentCashFlow.value !== null &&
			sens.breakEvens.rentCashFlow.reason === null &&
			sens.breakEvens.rentDscr.value !== null &&
			sens.breakEvens.rentDscr.reason === null
	);
</script>

{#snippet notAvailable(reason: string)}
	<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">Not available</span>
	<span class="block text-label font-normal text-muted-foreground">{reason}</span>
{/snippet}

<section
	bind:this={section}
	data-sensitivity
	aria-labelledby="sens-title"
	class="sens rounded-lg border border-border bg-card"
	class:pinned={!open}
>
	<details class="group" {ontoggle}>
		<summary
			class="flex min-h-11 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-lg px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-6"
		>
			<h2 id="sens-title" class="text-body font-semibold text-foreground">
				Test rent, rate and vacancy
			</h2>
			<ChevronDown
				class="size-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
				aria-hidden="true"
			/>
		</summary>

		<div class="grid gap-6 px-4 pb-4 sm:px-6 sm:pb-6">
			{#if !sens.ready}
				<p data-sens-empty class="text-body text-foreground">
					Enter a purchase price and monthly rent in the deal form to test rent, rate and vacancy.
				</p>
			{:else}
				{#if sliderFailed}
					<p data-slider-failed class="flex items-start gap-2 text-label text-foreground">
						<CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
						<span>{SLIDER_FAILED}</span>
					</p>
				{/if}

				<div class="grid gap-4">
					{#each LEVERS as lever (lever)}
						<SensitivityLever {lever} state={sens} {Slider} {sliderFailed} {onsettle} />
					{/each}
				</div>

				<table data-sens-table class="w-full border-collapse">
					<caption class="sr-only">Saved deal compared with what-if figures</caption>
					<thead>
						<tr>
							<th scope="col" class="pb-2 text-left text-label font-semibold text-foreground">
								<span class="sr-only">Figure</span>
							</th>
							<th scope="col" class="pb-2 text-right text-label font-semibold text-foreground">
								Saved deal
							</th>
							<th scope="col" class="pb-2 text-right text-label font-semibold text-foreground">
								What if
							</th>
						</tr>
					</thead>
					<tbody>
						{#each ROWS as row (row.id)}
							{@const s = cellOf(saved, row)}
							{@const w = cellOf(sens.whatIf, row)}
							{@const sv = numeric(saved, row)}
							{@const wv = numeric(sens.whatIf, row)}
							{@const diff = diffText(row.metric, sv, wv)}
							<tr data-sens-row={row.id} class="border-b border-border last:border-b-0">
								<th
									scope="row"
									class="py-2 pr-2 text-left align-top text-label font-semibold text-foreground"
								>
									{row.label}
								</th>
								<td
									class="px-2 py-2 text-right align-top text-body whitespace-nowrap text-foreground tabular-nums"
								>
									{#if s.na !== undefined}{@render notAvailable(s.na)}{:else}{s.value}{/if}
								</td>
								<td class="py-2 pl-2 text-right align-top tabular-nums">
									<span class="block text-body font-semibold whitespace-nowrap text-foreground">
										{#if w.na !== undefined}{@render notAvailable(w.na)}{:else}{w.value}{/if}
									</span>
									{#if diff !== null}
										<span
											data-sens-diff
											class="block text-label {diff === NO_CHANGE
												? 'text-muted-foreground'
												: 'text-foreground'}"
										>
											<span aria-hidden="true">{diff}</span>
											<span class="sr-only">{diffSrText(row.metric, sv, wv)}</span>
										</span>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>

				<p data-sens-note class="text-label text-foreground">
					{sens.moved
						? 'These figures are not saved. Press Apply to deal to keep them.'
						: 'Move a slider or type a value to see what changes.'}
				</p>

				<div class="grid gap-2">
					<div class="flex flex-wrap gap-2">
						<Button
							type="button"
							data-sens-apply
							aria-disabled={sens.moved ? undefined : 'true'}
							class={sens.moved ? '' : inactive}
							onclick={apply}
						>
							Apply to deal
						</Button>
						<Button
							type="button"
							variant="outline"
							data-sens-reset
							aria-disabled={sens.moved ? undefined : 'true'}
							class={sens.moved ? '' : inactive}
							onclick={reset}
						>
							Reset sliders
						</Button>
					</div>
					<SensitivityUndo
						message={sens.undoAvailable && sens.lastApplied
							? appliedMessage(sens.lastApplied)
							: null}
						onundo={undo}
					/>
				</div>

				{#if sens.breakEvens}
					{@const be = sens.breakEvens}
					<div class="grid gap-2">
						<h3 class="text-body font-semibold text-foreground">Break-even points</h3>
						<p class="text-label text-muted-foreground">
							Each line keeps the other two values as set in What if.
						</p>
						<dl class="grid">
							{#each BREAK_EVENS as key (key)}
								{@const t = breakEvenText(key, be[key])}
								<div
									data-break-even={key}
									class="flex flex-wrap justify-between gap-x-4 border-b border-border py-2 last:border-b-0"
								>
									<dt class="text-body text-foreground">{breakEvenLabel(key)}</dt>
									<dd class="m-0 text-right tabular-nums">
										{#if t.value !== null}
											<span class="block text-body font-semibold text-foreground">{t.value}</span>
										{/if}
										{#if t.reason !== null}
											<span class="block text-label text-muted-foreground">{t.reason}</span>
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
						{#if dscrNote}
							<p data-dscr-note class="text-label text-muted-foreground">
								DSCR is 1.0 at the same rent where cash flow is zero.
							</p>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</details>
</section>

<style>
	/* Collapsed row stays at the bottom of the sticky results column (UI-SPEC "Collapsed row stays in view"). */
	@media (min-width: 1024px) and (min-height: 800px) {
		.sens.pinned {
			position: sticky;
			bottom: 0;
		}
	}
</style>
