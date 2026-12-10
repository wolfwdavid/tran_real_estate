<script lang="ts">
	// 23-UI-SPEC Surface 2: "No longer listed" with dated evidence and one fixed hedge sentence.
	// Shown only on stored evidence; the host never mounts it on search cards.
	import CircleSlash from '@lucide/svelte/icons/circle-slash';
	import { formatMonthDay, formatMonthDayYear } from '@tran/core/renter/format';
	import { showAsOf, type DelistedEvidence } from '@tran/core/renter/price-badge';

	interface Props {
		evidence: DelistedEvidence;
		provenance: { source: 'rentcast' | 'sample'; fetchedAt: number };
		now: Date;
	}

	let { evidence, provenance, now }: Props = $props();

	const SP = ' ';
	const HEDGE = 'It may have been rented or withdrawn.';
	const asOfIso = $derived(new Date(provenance.fetchedAt).toISOString());
	const withAsOf = $derived(showAsOf(provenance.source));

	/** Year is printed when the date is not in the current UTC year (A3). */
	const fmt = (iso: string): string | null =>
		iso.slice(0, 4) === String(now.getUTCFullYear())
			? formatMonthDay(iso)
			: formatMonthDayYear(iso);
</script>

<div data-delisted class="flex flex-col items-start gap-1">
	<span
		class="inline-flex items-center gap-1 rounded-full border border-transparent bg-surface px-2 py-1 text-label font-semibold whitespace-nowrap text-foreground"
	>
		<CircleSlash class="size-3.5 shrink-0" aria-hidden="true" />
		No longer listed
	</span>
	<p class="text-label text-foreground tabular-nums">
		{#if evidence.on}Delisted{SP}<time datetime={evidence.on}>
				{fmt(evidence.on)}
			</time>{:else if provenance.source === 'rentcast'}Marked inactive by RentCast{:else}Marked
			inactive{/if}{#if withAsOf}{SP}(as of
			<time datetime={asOfIso}>{fmt(asOfIso)}</time>){/if}.{SP}{HEDGE}
	</p>
</div>
