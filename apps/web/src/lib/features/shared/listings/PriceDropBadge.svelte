<script lang="ts">
	// 23-UI-SPEC Surface 1: a neutral chip plus one dated detail line. Rendered only when the core
	// rule found a drop; the host decides that and passes plain props. Never rates the price.
	import TrendingDown from '@lucide/svelte/icons/trending-down';
	import { formatMonthDay, formatRent } from '@tran/core/renter/format';
	import { showAsOf, type PriceDrop } from '@tran/core/renter/price-badge';

	interface Props {
		drop: PriceDrop;
		provenance: { source: 'rentcast' | 'sample'; fetchedAt: number };
	}

	let { drop, provenance }: Props = $props();

	const asOfIso = $derived(new Date(provenance.fetchedAt).toISOString());
	const LEAD = 'Down ';
	const SP = ' ';
</script>

<div data-price-drop class="flex flex-col items-start gap-1">
	<span
		class="inline-flex items-center gap-1 rounded-full border border-transparent bg-secondary-surface px-2 py-1 text-label font-semibold whitespace-nowrap text-foreground"
	>
		<TrendingDown class="size-3.5 shrink-0" aria-hidden="true" />
		Price dropped
	</span>
	<p class="text-label text-foreground tabular-nums">
		{LEAD}{formatRent(drop.amount)} ({drop.percent}%) on{SP}<time datetime={drop.on}>
			{formatMonthDay(drop.on)}
		</time>{#if showAsOf(provenance.source)}{SP}(as of
			<time datetime={asOfIso}>{formatMonthDay(asOfIso)}</time>){/if}.
	</p>
</div>
