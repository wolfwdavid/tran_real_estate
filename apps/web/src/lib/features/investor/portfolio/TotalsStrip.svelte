<script lang="ts">
	// Portfolio totals (25-UI-SPEC "Totals strip", D-04, D-05, D-10, D-11, D-21): six figures that
	// are sums of the investor's own entries, plus the equity coverage line. Words carry every state
	// (an em dash always comes with "Not available" and a reason), never colour alone.
	import { NOT_AVAILABLE, usd } from '@tran/core/format';
	import type { PortfolioTotals } from '@tran/core/finance';
	import * as c from './copy';

	interface Props {
		totals: PortfolioTotals;
		/** Sample properties are on screen: swap in the sample note. */
		sample: boolean;
	}

	let { totals, sample }: Props = $props();

	const termCls = 'text-label text-muted-foreground';
	const valueCls =
		'font-display text-heading font-semibold text-foreground tabular-nums [overflow-wrap:anywhere]';
</script>

<section
	aria-labelledby="totals-title"
	data-portfolio-totals
	class="rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
>
	<h2 id="totals-title" class="text-base leading-[1.6] font-semibold text-foreground">
		{c.TOTALS_HEADING}
	</h2>
	<p class="mt-1 text-label text-muted-foreground">
		{sample ? c.TOTALS_NOTE_SAMPLE : c.TOTALS_NOTE}
	</p>
	<dl class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
		<div class="min-w-0" data-total="rent">
			<dt class={termCls}>{c.TOTAL_TERMS.rent}</dt>
			<dd class={valueCls}>{usd(totals.rentMonthly)}</dd>
			<dd class={termCls}>{c.TOTAL_LINES.rent}</dd>
		</div>
		<div class="min-w-0" data-total="expenses">
			<dt class={termCls}>{c.TOTAL_TERMS.expenses}</dt>
			<dd class={valueCls}>{usd(totals.expensesMonthly)}</dd>
		</div>
		<div class="min-w-0" data-total="cashFlow">
			<dt class={termCls}>{c.TOTAL_TERMS.cashFlow}</dt>
			<dd class={valueCls}>{usd(totals.cashFlowMonthly)}</dd>
			<dd class={termCls}>{c.TOTAL_LINES.cashFlow}</dd>
		</div>
		<div class="min-w-0" data-total="occupancy">
			<dt class={termCls}>{c.TOTAL_TERMS.occupancy}</dt>
			<dd class={valueCls}>{c.occupancyValue(totals.unitsOccupied, totals.unitsTotal)}</dd>
			<dd class={termCls}>{c.occupancyRest(totals.occupancyPct ?? 0)}</dd>
		</div>
		<div class="min-w-0" data-total="debt">
			<dt class={termCls}>{c.TOTAL_TERMS.debt}</dt>
			{#if totals.debtCents === null}
				<dd class={valueCls}>{NOT_AVAILABLE}<span class="sr-only">{c.NOT_AVAILABLE_SR}</span></dd>
				<dd class={termCls}>{c.NO_LOANS}</dd>
			{:else}
				<dd class={valueCls}>{usd(totals.debtCents)}</dd>
				<dd class={termCls}>{c.TOTAL_LINES.debt}</dd>
			{/if}
		</div>
		<div class="min-w-0" data-total="equity">
			<dt class={termCls}>{c.TOTAL_TERMS.equity}</dt>
			{#if totals.equityCents === null}
				<dd class={valueCls}>{NOT_AVAILABLE}<span class="sr-only">{c.NOT_AVAILABLE_SR}</span></dd>
				<dd class={termCls}>{c.NO_VALUES}</dd>
			{:else}
				<dd class={valueCls}>{usd(totals.equityCents)}</dd>
				<dd class={termCls}>{c.TOTAL_LINES.equity}</dd>
			{/if}
		</div>
	</dl>
	<p data-equity-coverage class="mt-4 text-label text-muted-foreground">
		{c.coverageLine(totals.equityCovered, totals.propertyCount)}
	</p>
</section>
