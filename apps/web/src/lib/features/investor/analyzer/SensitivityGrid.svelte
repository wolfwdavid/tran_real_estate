<script lang="ts">
	// Rate and rent grid (28-UI-SPEC "Surface 1", INV-15/16). Loaded lazily through load-grid.ts. Takes only
	// the saved deal's inputs (never the what-if sliders) and writes nothing. A static table by design:
	// no role grid, no cell focus, no click; the scroll region is the only tab stop (D-05, D-10). Figures
	// come from the unchanged analyzer through sensitivityGrid(), formatted by the shared formatters.
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import type { DealAnalysis, DealInputs } from '@tran/core/finance';
	// The module path, not the barrel: the barrel is in the page's eager graph and would pull this code with it (28-03).
	import { sensitivityGrid } from '@tran/core/finance/sensitivity-grid';
	import { NOT_AVAILABLE, pct, rateLabel, ratio, usd } from '@tran/core/format';
	import { announce } from '#lib/components/a11y/announcer.svelte.js';
	import {
		AXIS_LINE,
		CORNER_HEADER,
		FLAG_CASH,
		FLAG_DSCR,
		FOOTNOTE_CASH,
		FOOTNOTE_DSCR,
		GATE_NOTES,
		GRID_INTRO,
		METRIC_LABELS,
		NOT_ADVICE_LINE,
		NOT_AVAILABLE_SR,
		PICKER_LEGEND,
		SAVED_CELL,
		SAVED_WORD,
		SCROLL_HINT,
		announceMetric,
		caption,
		droppedNote,
		metricUnavailable,
		type GridMetric
	} from './grid-copy';
	import { disabledReason } from './sensitivity-format';

	let { inputs }: { inputs: DealInputs } = $props();

	const METRICS = Object.keys(METRIC_LABELS) as GridMetric[];
	const FIELD: Record<GridMetric, (a: DealAnalysis) => number | null> = {
		cashFlow: (a) => a.cashFlowMonthly,
		coc: (a) => a.cocPct,
		dscr: (a) => a.dscr
	};
	const FORMAT: Record<GridMetric, (v: number) => string> = {
		cashFlow: usd,
		coc: (v) => pct(v, 1),
		dscr: (v) => ratio(v, 2)
	};

	const HEAD =
		'border-b border-border px-2 py-2 align-bottom text-label font-semibold whitespace-nowrap text-foreground tabular-nums';
	const PINNED = 'sticky left-0 z-10 min-w-20 border-r border-border bg-card text-left';
	const CELL =
		'min-w-24 px-2 py-2 text-right align-top text-body whitespace-nowrap text-foreground tabular-nums';

	const SAVED_RING = 'outline-2 -outline-offset-2 outline-foreground';

	let metric = $state<GridMetric>('cashFlow');
	const grid = $derived(sensitivityGrid(inputs));
	const saved = $derived.by(() => {
		if (!grid.ok) return null;
		const r = grid.rows.findIndex((x) => x.saved);
		const c = grid.cols.findIndex((x) => x.saved);
		return grid.cells[r][c].analysis;
	});
	const savedValue = $derived(saved === null ? null : FIELD[metric](saved));

	function pick(m: GridMetric) {
		if (m === metric) return;
		metric = m;
		announce(announceMetric(m));
	}

	// Centre the saved column in the visible area right of the pinned column, once per table element
	// (the table is re-created when the metric has no figure and back), without animation.
	let region = $state<HTMLElement | null>(null);
	let centredFor: HTMLElement | null = null;
	$effect(() => {
		if (!region || centredFor === region) return;
		centredFor = region;
		const col = region.querySelector<HTMLElement>('[data-grid-saved-col]');
		const pinned = region.querySelector<HTMLElement>('thead th');
		if (!col || !pinned) return;
		region.scrollLeft =
			col.offsetLeft -
			pinned.offsetWidth -
			(region.clientWidth - pinned.offsetWidth - col.offsetWidth) / 2;
	});
</script>

{#if !grid.ok}
	<p data-grid-gate="unavailable" class="text-body text-foreground">
		{GATE_NOTES['unavailable-lead']}
		{disabledReason(grid.reason)}
	</p>
{:else}
	<p class="text-label text-muted-foreground">{GRID_INTRO}</p>

	<fieldset data-grid-metric class="m-0 min-w-0 border-0 p-0">
		<legend class="mb-2 text-body font-semibold text-foreground">{PICKER_LEGEND}</legend>
		<div class="flex flex-wrap gap-2">
			{#each METRICS as m (m)}
				<label
					class="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-md border border-input px-4 text-body text-foreground has-[input:checked]:font-semibold has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring"
				>
					<input
						type="radio"
						name="grid-metric"
						value={m}
						checked={metric === m}
						onchange={() => pick(m)}
						class="size-4 accent-foreground"
					/>
					{METRIC_LABELS[m]}
				</label>
			{/each}
		</div>
	</fieldset>

	{#if grid.dropped.rateLow + grid.dropped.rateHigh + grid.dropped.rentLow + grid.dropped.rentHigh > 0}
		<p data-grid-dropped class="text-label text-foreground">
			{droppedNote(grid.dropped, { rows: grid.rows.length, cols: grid.cols.length })}
		</p>
	{/if}

	{#if savedValue === null}
		<p data-grid-metric-unavailable class="text-label text-foreground">
			{metricUnavailable(metric, saved?.reasons[metric] ?? null)}
		</p>
	{:else}
		<p id="grid-axes" class="text-label text-muted-foreground">
			{AXIS_LINE}<span class="xl:hidden"> {SCROLL_HINT}</span>
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			bind:this={region}
			role="region"
			tabindex="0"
			aria-labelledby="grid-title"
			aria-describedby="grid-axes"
			data-grid-region
			class="relative overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
		>
			<table data-grid-table class="w-full border-separate border-spacing-0">
				<caption class="sr-only">{caption(metric)}</caption>
				<thead>
					<tr>
						<th scope="col" class="{HEAD} {PINNED}">{CORNER_HEADER}</th>
						{#each grid.cols as col (col.step)}
							<th
								scope="col"
								class="{HEAD} min-w-24 text-right"
								data-grid-saved-col={col.saved ? '' : undefined}
							>
								{usd(col.rentCents)}<span class="sr-only"> rent</span>
								{#if col.saved}<span class="block text-label font-normal text-muted-foreground">
										{SAVED_WORD}
									</span>{/if}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each grid.rows as row, ri (row.step)}
						{@const rule = ri < grid.rows.length - 1 ? 'border-b border-border' : ''}
						<tr data-grid-saved-row={row.saved ? '' : undefined}>
							<th scope="row" class="{HEAD} {PINNED} {rule} align-top">
								{rateLabel(row.rateMilli / 1000)}<span class="sr-only"> rate</span>
								{#if row.saved}<span class="block text-label font-normal text-muted-foreground">
										{SAVED_WORD}
									</span>{/if}
							</th>
							{#each grid.cols as col, ci (col.step)}
								{@const cell = grid.cells[ri][ci]}
								{@const v = FIELD[metric](cell.analysis)}
								{@const flag =
									metric === 'cashFlow' && cell.cashFlowBelowZero
										? FLAG_CASH
										: metric === 'dscr' && cell.dscrBelowOne
											? FLAG_DSCR
											: null}
								<td
									class="{CELL} {rule} {row.saved && col.saved ? SAVED_RING : ''}"
									data-grid-saved-cell={row.saved && col.saved ? '' : undefined}
								>
									{#if row.saved && col.saved}
										<span class="block text-label font-semibold text-foreground">{SAVED_CELL}</span>
									{/if}
									{#if v === null}
										<span class="block">
											<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">
												{NOT_AVAILABLE_SR}
											</span>
										</span>
									{:else}
										<span class="block" data-grid-figure>{FORMAT[metric](v)}</span>
									{/if}
									{#if flag !== null}
										<span
											data-grid-flag
											class="mt-1 flex items-center justify-end gap-1 text-label text-foreground"
										>
											<CircleAlert
												class="size-4 shrink-0 text-muted-foreground"
												aria-hidden="true"
											/>{flag}
										</span>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if metric !== 'coc'}
			<p data-grid-footnote class="text-label text-muted-foreground">
				{metric === 'cashFlow' ? FOOTNOTE_CASH : FOOTNOTE_DSCR}
			</p>
		{/if}
	{/if}
	<p class="text-label text-muted-foreground">{NOT_ADVICE_LINE}</p>
{/if}
