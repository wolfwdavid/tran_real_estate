<script lang="ts">
	// Lazy past-years table (30-UI-SPEC Part 2). Loaded by dynamic import from FmrBenchmark on the first
	// press, so it and history-copy.ts stay out of the eager bundle. Figures only: no direction cue.
	import { onMount } from 'svelte';
	import { historyRows, type FmrColumn, type HistoryData } from '@tran/core/markets';
	import { usd } from '@tran/core/format';
	import { Button } from '#lib/features/shared/data/platform-ui.ts';
	import { announce } from '#lib/components/a11y/announcer.svelte.ts';
	import { loadHudHistory } from '#lib/data/index.ts';
	import { FMR_RETRY, fyLabel } from './copy';
	import {
		FMR_HISTORY_COLUMNS,
		FMR_HISTORY_EMPTY,
		FMR_HISTORY_FAILED,
		FMR_HISTORY_GAP,
		FMR_HISTORY_GAP_NOTE,
		FMR_HISTORY_LOADING,
		FMR_HISTORY_REGION,
		FMR_HISTORY_SELECTED_SR,
		FMR_HISTORY_YEAR_HEADER,
		fmrHistoryCaption
	} from './history-copy';

	let {
		areaCode,
		areaName,
		fiscalYear,
		column,
		load = loadHudHistory
	}: {
		areaCode: string;
		areaName: string;
		fiscalYear: number;
		column: FmrColumn | null;
		/** Resolves null on failure (the loader never rejects). */
		load?: () => Promise<HistoryData | null>;
	} = $props();

	let history = $state<HistoryData | null>(null);
	let status = $state<'loading' | 'failed' | 'ready'>('loading');
	let panelEl: HTMLDivElement | undefined = $state();

	function run() {
		status = 'loading';
		load().then(
			(d) => {
				history = d;
				status = d === null ? 'failed' : 'ready';
			},
			() => (status = 'failed')
		);
	}
	onMount(run);

	function retry() {
		panelEl?.focus(); // the Try again button unmounts, so focus must land somewhere stable first
		run();
	}

	const rows = $derived(
		status === 'ready' ? historyRows(history, areaCode, fiscalYear).toReversed() : []
	);
	const panel = $derived(
		status !== 'ready' ? status : rows.length ? ('table' as const) : ('empty' as const)
	);
	const hasGap = $derived(rows.some((r) => r.rent === null));

	let lastPanel = '';
	$effect(() => {
		if (panel === lastPanel) return;
		lastPanel = panel;
		if (panel === 'failed') announce(FMR_HISTORY_FAILED);
		else if (panel === 'empty') announce(FMR_HISTORY_EMPTY);
	});

	const LINE = 'text-label text-muted-foreground';
</script>

<!-- A named, focusable scroll region (WCAG 2.1.1) so keyboard users can scroll the table. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={panelEl}
	id="fmr-history"
	data-fmr-history-state={panel}
	aria-busy={panel === 'loading' ? 'true' : undefined}
	role={panel === 'table' ? 'region' : undefined}
	aria-label={panel === 'table' ? FMR_HISTORY_REGION : undefined}
	tabindex={panel === 'table' ? 0 : -1}
	class={panel === 'table' ? 'relative overflow-x-auto' : panel === 'loading' ? 'min-h-14' : ''}
>
	{#if panel === 'loading'}
		<p class={LINE}>{FMR_HISTORY_LOADING}</p>
	{:else if panel === 'failed'}
		<p class="text-base leading-[1.6] text-foreground">{FMR_HISTORY_FAILED}</p>
		<Button type="button" variant="outline" class="mt-2 min-h-11" onclick={retry}>
			{FMR_RETRY}
		</Button>
	{:else if panel === 'empty'}
		<p class="text-base leading-[1.6] text-foreground">{FMR_HISTORY_EMPTY}</p>
	{:else}
		<table class="w-full min-w-[30rem] border-collapse text-label tabular-nums">
			<caption class="pb-2 text-left text-label text-muted-foreground">
				{fmrHistoryCaption(areaName)}
			</caption>
			<thead>
				<tr>
					<th scope="col" class="border-b border-border px-2 py-2 text-left font-semibold">
						{FMR_HISTORY_YEAR_HEADER}
					</th>
					{#each FMR_HISTORY_COLUMNS as name, i (name)}
						<th
							scope="col"
							class="px-2 py-2 text-right {i === column
								? 'border-b-2 border-foreground font-semibold'
								: 'border-b border-border font-semibold'}"
						>
							{name}{#if i === column}<span class="sr-only">{FMR_HISTORY_SELECTED_SR}</span>{/if}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.fiscalYear)}
					<tr>
						<th scope="row" class="border-b border-border px-2 py-2 text-left font-semibold">
							{fyLabel(row.fiscalYear)}
						</th>
						{#if row.rent === null}
							<td
								colspan="5"
								class="border-b border-border px-2 py-2 text-left text-muted-foreground"
							>
								{FMR_HISTORY_GAP}
							</td>
						{:else}
							{#each row.rent as amount, i (i)}
								<td
									class="border-b border-border px-2 py-2 text-right {i === column
										? 'bg-surface font-semibold'
										: ''}"
								>
									{usd(amount * 100)}
								</td>
							{/each}
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</div>
{#if hasGap}
	<p data-fmr-history-gap class="mt-2 {LINE}">{FMR_HISTORY_GAP_NOTE}</p>
{/if}
