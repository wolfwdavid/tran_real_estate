<script lang="ts">
	// 06-UI-SPEC "ListingHeader": 96px property mark, the street line as the page's single h1, the
	// place line, then the chips row (Sample chip, or the live ProvenanceRow with Refresh (1 call),
	// and the honest recency chip). The root carries data-provenance for the sample-chip check.
	import type { Listing } from '@tran/core/listings';
	import { historyEvents } from '@tran/core/renter/history';
	import { priceBadgeState } from '@tran/core/renter/price-badge';
	import type { Provenance } from '#lib/data/index.ts';
	import ProvenanceChip from '#lib/features/shared/data/ProvenanceChip.svelte';
	import ProvenanceRow from '#lib/features/shared/data/ProvenanceRow.svelte';
	import DelistedBadge from '#lib/features/shared/listings/DelistedBadge.svelte';
	import ListingStatusChip from '#lib/features/shared/listings/ListingStatusChip.svelte';
	import PriceDropBadge from '#lib/features/shared/listings/PriceDropBadge.svelte';
	import PropertyTypeMark from '#lib/features/shared/listings/PropertyTypeMark.svelte';
	import { placeLine, streetLine } from './address';
	import { toRawHistory } from './history';

	interface Props {
		row: Listing;
		provenance: Provenance;
		now: Date;
		onRefresh?: () => Promise<void>;
		/** Move focus to the h1 on mount (the detail replaced the not-found view after a lookup). */
		focusHeading?: boolean;
	}

	let { row, provenance, now, onRefresh, focusHeading = false }: Props = $props();

	const badge = $derived(priceBadgeState(row, historyEvents(toRawHistory(row.history ?? [])), now));

	let headingEl = $state<HTMLElement | null>(null);
	$effect(() => {
		if (focusHeading) headingEl?.focus();
	});
</script>

<header class="flex flex-col gap-4 sm:flex-row sm:items-start" data-provenance={provenance.source}>
	<PropertyTypeMark type={row.propertyType} size="detail" />
	<div class="grid min-w-0 gap-2">
		<h1
			bind:this={headingEl}
			tabindex="-1"
			class="font-display text-display font-semibold text-balance [overflow-wrap:anywhere] focus:outline-none"
		>
			{streetLine(row)}
		</h1>
		<p class="text-base leading-[1.6] [overflow-wrap:anywhere] text-muted-foreground">
			{placeLine(row)}
		</p>
		<div class="mt-2 flex flex-wrap items-center gap-2">
			{#if provenance.source === 'sample'}
				<ProvenanceChip {provenance} />
			{:else}
				<ProvenanceRow {provenance} {onRefresh} />
			{/if}
			{#if !badge.evidence}<ListingStatusChip {row} {now} context="detail" />{/if}
		</div>
		{#if badge.evidence}
			<DelistedBadge evidence={badge.evidence} {provenance} {now} />
		{/if}
		{#if badge.drop}
			<PriceDropBadge drop={badge.drop} {provenance} />
		{/if}
	</div>
</header>
