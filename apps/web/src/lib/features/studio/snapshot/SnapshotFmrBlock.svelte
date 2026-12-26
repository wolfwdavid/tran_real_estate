<script lang="ts" module>
	import { usd } from '@tran/core/format';
	import type { SnapshotFmr } from '#lib/storage/studio/types.ts';
	import {
		SNAPSHOT_FMR_ATTRIBUTION,
		SNAPSHOT_FMR_CAPTION,
		SNAPSHOT_FMR_CAVEAT,
		SNAPSHOT_FMR_FALLBACK,
		SNAPSHOT_FMR_HEADING,
		SNAPSHOT_FMR_NOT_ON_FILE,
		SNAPSHOT_FMR_ROW_AREA,
		SNAPSHOT_FMR_ROW_SMALL,
		SNAPSHOT_FMR_SAMPLE_CAPTION,
		SNAPSHOT_FMR_SAMPLE_NOTE,
		SNAPSHOT_FMR_SPANS,
		SNAPSHOT_FMR_UNAVAILABLE
	} from './report-copy';

	export const FMR_COLUMNS = ['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms'];

	/** Table rows for a figure kind (whole dollars a month); empty for every other kind. */
	export function hudFmrRows(f: SnapshotFmr): { label: string; cells: string[] }[] {
		const money = (rents: readonly number[]) => rents.map((n) => usd(n * 100));
		const rows: { label: string; cells: string[] }[] = [];
		if (f.kind === 'safmr' && f.rents)
			rows.push({ label: SNAPSHOT_FMR_ROW_SMALL(f.zip), cells: money(f.rents) });
		if ((f.kind === 'safmr' || f.kind === 'metro') && f.metro)
			rows.push({ label: SNAPSHOT_FMR_ROW_AREA(f.metro.areaName), cells: money(f.metro.rents) });
		return rows;
	}
</script>

<script lang="ts">
	// The HUD Fair Market Rent report block (Phase 30, AGT-12). Reads only the frozen, shape-checked
	// record: no fetch, no data layer. Screen and print share this markup.
	let { fmr }: { fmr: SnapshotFmr } = $props();

	const rows = $derived(hudFmrRows(fmr));
	const sample = $derived(fmr.source === 'sample');
	const caption = $derived(
		sample ? SNAPSHOT_FMR_SAMPLE_CAPTION(fmr.fiscalYear) : SNAPSHOT_FMR_CAPTION(fmr.fiscalYear)
	);
	const line = $derived(
		fmr.kind === 'spans'
			? SNAPSHOT_FMR_SPANS
			: fmr.kind === 'not-on-file'
				? SNAPSHOT_FMR_NOT_ON_FILE
				: SNAPSHOT_FMR_UNAVAILABLE
	);
</script>

<section
	aria-labelledby="snap-hud-fmr"
	class="print-keep"
	data-snap-section="hudFmr"
	data-snapshot-fmr
	data-fmr-kind={fmr.kind}
>
	<h2 id="snap-hud-fmr" class="mb-3 text-base leading-[1.6] font-semibold">
		{SNAPSHOT_FMR_HEADING}
	</h2>
	{#if rows.length > 0}
		<!-- Six columns do not fit 375px: scroll inside a focusable region, as ListingsSummaryTable does. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			role="region"
			tabindex="0"
			aria-label={caption}
			class="overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
		>
			<table class="w-full border-collapse text-base leading-[1.6] text-foreground">
				<caption class="pb-2 text-left text-label text-muted-foreground">{caption}</caption>
				<thead>
					<tr>
						<td class="border-b border-border px-3 py-2 print:py-1"></td>
						{#each FMR_COLUMNS as col (col)}
							<th
								scope="col"
								class="border-b border-border px-3 py-2 text-right font-semibold print:py-1"
							>
								{col}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each rows as row (row.label)}
						<tr class="border-b border-border last:border-b-0">
							<th scope="row" class="px-3 py-2 text-left font-normal print:py-1">{row.label}</th>
							{#each row.cells as cell, i (i)}
								<td class="px-3 py-2 text-right tabular-nums print:py-1">{cell}</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if fmr.kind === 'metro'}
			<p class="mt-2 text-label text-muted-foreground">{SNAPSHOT_FMR_FALLBACK}</p>
		{/if}
	{:else}
		<p class="text-base leading-[1.6] text-foreground">{line}</p>
	{/if}
	{#if fmr.kind !== 'unavailable'}
		<p class="mt-2 text-label text-muted-foreground">{SNAPSHOT_FMR_CAVEAT}</p>
		<p class="text-label text-muted-foreground">
			{sample ? SNAPSHOT_FMR_SAMPLE_NOTE : SNAPSHOT_FMR_ATTRIBUTION(fmr.fiscalYear)}
		</p>
	{/if}
</section>
