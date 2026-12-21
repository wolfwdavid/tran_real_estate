<script lang="ts">
	// Printed portfolio summary body (28-UI-SPEC "Surface 2"): the screen-only options box, the
	// Properties table, the totals and the lease list. Everything comes from buildSummary; names and
	// addresses are text interpolation only. The hide choice is local state, never stored or in a URL.
	import { NOT_AVAILABLE, usd } from '@tran/core/format';
	import { announce } from '#lib/features/shared/data/platform-ui.ts';
	import LeaseEnds from './LeaseEnds.svelte';
	import TotalsStrip from './TotalsStrip.svelte';
	import type { ViewProperty } from './portfolio-view';
	import { buildSummary } from './summary-model';
	import * as c from './summary-copy';

	interface Props {
		properties: ViewProperty[];
		today: string;
		sample: boolean;
	}

	let { properties, today, sample }: Props = $props();

	let hide = $state(false);
	const model = $derived(buildSummary(properties, today, hide));

	const TH = 'border-b border-foreground px-2 py-2 text-left text-label font-semibold';
	const TH_NUM = 'border-b border-foreground px-2 py-2 text-right text-label font-semibold';
	const TD = 'border-b border-border px-2 py-2 align-top tabular-nums';
	const TD_NUM =
		'border-b border-border px-2 py-2 text-right align-top whitespace-nowrap tabular-nums';
</script>

<div data-print-hidden data-summary-options class="rounded-md bg-surface p-4 print:hidden">
	<label
		class="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-2 text-body font-semibold text-foreground has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring"
	>
		<input
			id="hide-addresses"
			type="checkbox"
			class="size-5 accent-primary"
			aria-describedby="hide-addresses-help"
			bind:checked={hide}
			onchange={() => announce(hide ? c.ANNOUNCE_HIDDEN : c.ANNOUNCE_SHOWN)}
		/>
		{c.HIDE_LABEL}
	</label>
	<p id="hide-addresses-help" class="mt-1 text-label text-muted-foreground">{c.HIDE_HELPER}</p>
</div>

<section aria-labelledby="summary-properties" data-summary-properties class="mt-6">
	<h2 id="summary-properties" class="text-base leading-[1.6] font-semibold text-foreground">
		{c.TABLE_HEADING}
	</h2>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		role="region"
		tabindex="0"
		aria-labelledby="summary-properties"
		class="relative mt-2 overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:overflow-visible"
	>
		<table data-summary-table class="w-full min-w-[36rem] border-collapse text-label print:min-w-0">
			<caption class="sr-only">{c.TABLE_CAPTION}</caption>
			<thead>
				{#if sample}
					<tr data-summary-sample-row>
						<td
							colspan="7"
							class="border-b border-foreground px-2 py-2 text-left text-label font-semibold"
						>
							{c.SAMPLE_ROW}
						</td>
					</tr>
				{/if}
				<tr>
					<th scope="col" class={TH}>{c.COLUMNS.property}</th>
					<th scope="col" class={TH}>{c.COLUMNS.units}</th>
					<th scope="col" class={TH_NUM}>{c.COLUMNS.rent}</th>
					<th scope="col" class={TH_NUM}>{c.COLUMNS.expenses}</th>
					<th scope="col" class={TH_NUM}>{c.COLUMNS.cashFlow}</th>
					<th scope="col" class={TH_NUM}>{c.COLUMNS.loan}</th>
					<th scope="col" class={TH_NUM}>{c.COLUMNS.equity}</th>
				</tr>
			</thead>
			<tbody>
				{#each model.rows as row (row.id)}
					<tr data-summary-row>
						<th
							scope="row"
							class="border-b border-border px-2 py-2 text-left align-top font-semibold [overflow-wrap:anywhere] text-foreground"
						>
							{row.label}
							{#if row.lastEntered}
								<span class="block font-normal text-muted-foreground">{row.lastEntered}</span>
							{/if}
						</th>
						<td class={TD}>{row.units}</td>
						<td class={TD_NUM}>{usd(row.rentMonthly)}</td>
						<td class={TD_NUM}>{usd(row.expensesMonthly)}</td>
						<td class={TD_NUM}>{usd(row.cashFlowMonthly)}</td>
						<td class={TD_NUM}>
							{#if row.loanBalanceCents === null}
								<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">
									{c.LOAN_MISSING_SR}
								</span>
							{:else}
								{usd(row.loanBalanceCents)}
							{/if}
						</td>
						<td class={TD_NUM}>
							{#if row.equityCents === null}
								<span aria-hidden="true">{NOT_AVAILABLE}</span><span class="sr-only">
									{c.EQUITY_MISSING_SR}
								</span>
							{:else}
								{usd(row.equityCents)}
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p data-summary-footnote class="mt-2 text-label text-muted-foreground">{c.TABLE_FOOTNOTE}</p>
</section>

<div class="summary-totals print-keep mt-6">
	<TotalsStrip totals={model.totals} {sample} />
</div>

<div class="mt-6">
	<LeaseEnds
		items={model.leaseItems}
		anyDatesEntered={model.anyDatesEntered}
		noDatesText={c.NO_LEASE_DATES}
	/>
</div>

<style>
	@media print {
		.summary-totals > :global(section) {
			box-shadow: none;
		}
	}
</style>
