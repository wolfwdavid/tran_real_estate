<script lang="ts">
	// Presentational portfolio body (25-UI-SPEC "Page anatomy", "States", D-05, D-08, D-23): empty
	// state, sample banner, totals, lease ends and the card grid, all from props. The page wires the
	// data and the handlers; it passes ONE set of properties (real or sample, never both).
	import { resolve } from '$app/paths';
	import { Badge, Button, buttonVariants } from '#lib/features/shared/data/platform-ui.ts';
	import * as c from './copy';
	import LeaseEnds from './LeaseEnds.svelte';
	import PropertyCard from './PropertyCard.svelte';
	import { buildPortfolioView, type ViewProperty } from './portfolio-view';
	import TotalsStrip from './TotalsStrip.svelte';

	interface Props {
		properties: readonly ViewProperty[];
		/** The properties are the invented samples. */
		sample: boolean;
		/** Local calendar date, 'YYYY-MM-DD'. */
		today: string;
		onadd: () => void;
		onedit: (id: string) => void;
		onremoving: (id: string) => void;
		onremove: (id: string) => Promise<void>;
		ondeletefailed: (id: string) => void;
		/** The empty-state heading, for the page's focus handshake after the last removal. */
		emptyHeadingEl?: HTMLElement | null;
	}

	let {
		properties,
		sample,
		today,
		onadd,
		onedit,
		onremoving,
		onremove,
		ondeletefailed,
		emptyHeadingEl = $bindable(null)
	}: Props = $props();

	const model = $derived(buildPortfolioView(properties, today));
	const empty = $derived(!sample && properties.length === 0);
</script>

{#if empty}
	<section
		aria-labelledby="portfolio-empty-heading"
		data-portfolio-empty
		class="mt-8 max-w-reading rounded-lg border border-border bg-card p-4 sm:p-6"
	>
		<h2
			id="portfolio-empty-heading"
			bind:this={emptyHeadingEl}
			tabindex="-1"
			class="font-display text-heading font-semibold text-foreground focus:outline-none"
		>
			{c.EMPTY_HEADING}
		</h2>
		<p class="mt-2 text-base leading-[1.6] text-foreground">{c.EMPTY_BODY}</p>
		<div class="mt-4 flex flex-wrap gap-2">
			<Button onclick={onadd}>{c.ADD_PROPERTY}</Button>
			<a href={resolve('investor/deals/')} class={buttonVariants({ variant: 'outline' })}>
				{c.GO_TO_DEALS}
			</a>
		</div>
	</section>
{:else}
	{#if sample}
		<p data-sample-banner class="mt-6 flex items-start gap-2 text-label text-foreground">
			<Badge variant="neutral">{c.SAMPLE_BADGE}</Badge>
			<span>{c.SAMPLE_BANNER}</span>
		</p>
	{/if}
	<div class="mt-8">
		<TotalsStrip totals={model.totals} {sample} />
	</div>
	<div class="mt-8">
		<LeaseEnds items={model.leaseEnds} anyDatesEntered={model.anyDatesEntered} />
	</div>
	<h2 class="sr-only">{c.CARDS_HEADING}</h2>
	<ul class="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-portfolio-list>
		{#each model.cards as view (view.property.id)}
			<li class="min-w-0">
				<PropertyCard {view} {sample} {onedit} {onremoving} {onremove} {ondeletefailed} />
			</li>
		{/each}
	</ul>
	<p class="mt-8 text-label text-muted-foreground">{c.DISCLAIMER}</p>
{/if}
