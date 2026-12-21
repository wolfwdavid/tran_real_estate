<script lang="ts">
	// Upcoming lease ends (25-UI-SPEC "Lease ends", D-06): the next 90 days, soonest first, ended
	// leases on occupied units on top. Read-only text rows: not links, not tab stops, not live.
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import type { LeaseEnd } from '@tran/core/finance';
	import { Badge } from '#lib/features/shared/data/platform-ui.ts';
	import * as c from './copy';

	interface Props {
		items: readonly LeaseEnd[];
		/** At least one occupied unit has a lease end date, in or out of the window. */
		anyDatesEntered: boolean;
		/** Replaces the no-dates sentence (the print summary words it for paper). */
		noDatesText?: string;
	}

	let { items, anyDatesEntered, noDatesText = c.LEASE_EMPTY_NO_DATES }: Props = $props();
</script>

<section
	aria-labelledby="lease-title"
	data-lease-ends
	class="rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
>
	<h2 id="lease-title" class="text-base leading-[1.6] font-semibold text-foreground">
		{c.LEASE_HEADING}
	</h2>
	<p class="mt-1 text-label text-muted-foreground">{c.LEASE_NOTE}</p>
	{#if items.length === 0}
		<p data-lease-empty class="mt-4 text-base leading-[1.6] text-foreground">
			{anyDatesEntered ? c.LEASE_EMPTY_NONE : noDatesText}
		</p>
	{:else}
		<ul data-lease-list class="mt-4 grid">
			{#each items as item (`${item.propertyId}:${item.unitId}`)}
				<li
					data-lease-row
					data-ended={item.ended ? 'true' : 'false'}
					class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border py-2 last:border-b-0"
				>
					<span
						class="min-w-0 text-base leading-[1.6] font-semibold [overflow-wrap:anywhere] text-foreground"
					>
						{c.leaseRowName(item.propertyName, item.label)}
					</span>
					<span class="flex flex-wrap items-center gap-2 text-label text-foreground tabular-nums">
						{#if item.ended}
							<Badge variant="attention">
								<CircleAlert size={16} aria-hidden="true" />{c.ENDED}
							</Badge>
						{/if}
						{c.leaseRowWhen(item.leaseEnd, item.daysFromToday)}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>
