<script lang="ts" module>
	import type { FmrColumn } from '@tran/core/markets';

	type Source = 'real' | 'sample';
	/** Plain, already-resolved state: FmrView holds no async code (D-13). */
	export type FmrViewState =
		| { kind: 'none' }
		| { kind: 'loading'; source: Source }
		| {
				kind: 'figure';
				source: Source;
				fiscalYear: number;
				areaName: string;
				column: FmrColumn;
				rentDollars: number;
		  }
		| { kind: 'over'; source: Source }
		| { kind: 'spans' }
		| { kind: 'unknown' };
</script>

<script lang="ts">
	// 26-UI-SPEC: heading, source tag, one figure line, one caveat, a native details note. The block
	// shows a source and a caveat, never a verdict: no difference, colour, arrow or ordering.
	import Landmark from '@lucide/svelte/icons/landmark';
	import { usd } from '@tran/core/format';
	import { announce } from '#lib/components/a11y/announcer.svelte.ts';
	import ExternalLink from '#lib/components/legal/ExternalLink.svelte';
	import ProvenanceChip from '#lib/features/shared/data/ProvenanceChip.svelte';
	import {
		FMR_CAVEAT,
		FMR_CAVEAT_SAMPLE,
		FMR_HEADING,
		FMR_LOADING,
		FMR_NOTE_1,
		FMR_NOTE_2,
		FMR_NOTE_3,
		FMR_NOTE_5,
		FMR_NOTE_LINK,
		FMR_NOTE_LINK_HREF,
		FMR_NOTE_SAMPLE,
		FMR_NOTE_SUMMARY,
		FMR_NOTE_SUMMARY_SR,
		FMR_OVER_HUD,
		FMR_OVER_SAMPLE,
		FMR_SPANS,
		FMR_TAG_HUD,
		FMR_UNKNOWN,
		fmrLineHud,
		fmrLineSample
	} from './copy';
	import { PROVENANCE_BASE } from '../data/provenance-base';

	let {
		state: view,
		heading = 'h3',
		class: cls = ''
	}: { state: FmrViewState; heading?: 'h3' | 'text'; class?: string } = $props();

	const SAMPLE = { source: 'sample', fetchedAt: 0, stale: false } as const;
	// Copied from ProvenanceChip's private BASE (UI-SPEC): this tag is not a Provenance object.
	const TAG = `${PROVENANCE_BASE} rounded-full whitespace-nowrap border-border-strong bg-surface text-foreground`;
	const HEADING = 'text-base leading-[1.6] font-semibold text-balance text-foreground';
	const LINE = 'text-base leading-[1.6] text-foreground [overflow-wrap:anywhere]';
	const SUMMARY =
		'inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

	const sample = $derived(
		(view.kind === 'loading' || view.kind === 'figure' || view.kind === 'over') &&
			view.source === 'sample'
	);
	// The sample chip shows only once there is something sample to badge.
	const showSampleChip = $derived((view.kind === 'figure' || view.kind === 'over') && sample);
	const showHudTag = $derived((view.kind === 'figure' || view.kind === 'over') && !sample);

	/** The figure line split around the bold "{amount} a month" run; text only, never markup. */
	const figure = $derived.by(() => {
		if (view.kind !== 'figure') return null;
		const amount = usd(view.rentDollars * 100);
		const parts = {
			fy: view.fiscalYear,
			area: view.areaName,
			column: view.column,
			amount
		};
		const full = sample ? fmrLineSample(parts) : fmrLineHud(parts);
		const bold = `${amount} a month`;
		const at = full.lastIndexOf(bold);
		return { before: full.slice(0, at), bold, after: full.slice(at + bold.length) };
	});

	const stateLine = $derived(
		view.kind === 'loading'
			? FMR_LOADING
			: view.kind === 'over'
				? sample
					? FMR_OVER_SAMPLE
					: FMR_OVER_HUD
				: view.kind === 'spans'
					? FMR_SPANS
					: view.kind === 'unknown'
						? FMR_UNKNOWN
						: ''
	);

	// WR-05 / WCAG 4.1.3: the settled line goes through the shared polite announcer (root layout, so
	// the region already exists). Loading and none announce nothing; an unchanged line is not repeated.
	const spoken = $derived(
		figure ? figure.before + figure.bold + figure.after : view.kind === 'loading' ? '' : stateLine
	);
	let lastSpoken = '';
	$effect(() => {
		if (spoken === lastSpoken) return;
		lastSpoken = spoken;
		if (spoken) announce(spoken);
	});
</script>

{#if view.kind !== 'none'}
	<div
		role="group"
		aria-labelledby="fmr-heading"
		data-fmr
		data-fmr-state={view.kind}
		data-provenance={showSampleChip ? 'sample' : undefined}
		class="grid gap-2 {cls}"
	>
		<div class="flex flex-wrap items-center gap-2">
			{#if heading === 'h3'}
				<h3 id="fmr-heading" class={HEADING}>{FMR_HEADING}</h3>
			{:else}
				<p id="fmr-heading" class={HEADING}>{FMR_HEADING}</p>
			{/if}
			{#if showHudTag}
				<span data-hud-tag class={TAG}>
					<Landmark class="size-3.5" aria-hidden="true" />
					{FMR_TAG_HUD}
				</span>
			{:else if showSampleChip}
				<ProvenanceChip provenance={SAMPLE} now={0} />
			{/if}
		</div>
		<div
			data-fmr-line
			aria-busy={view.kind === 'loading' ? 'true' : undefined}
			class={view.kind === 'loading' ? 'min-h-28 sm:min-h-14' : ''}
		>
			{#if figure}
				<p class="{LINE} tabular-nums">
					{figure.before}<span class="font-semibold">{figure.bold}</span>{figure.after}
				</p>
			{:else}
				<p class={view.kind === 'loading' ? 'text-label text-muted-foreground' : LINE}>
					{stateLine}
				</p>
			{/if}
		</div>
		<p data-fmr-caveat class="text-label text-muted-foreground">
			{sample ? FMR_CAVEAT_SAMPLE : FMR_CAVEAT}
		</p>
		{#if !sample}
			<p data-fmr-endorsement class="text-label text-muted-foreground">{FMR_NOTE_5}</p>
		{/if}
		<details data-fmr-note class="min-w-0">
			<summary class={SUMMARY}>
				{FMR_NOTE_SUMMARY}<span class="sr-only">{` ${FMR_NOTE_SUMMARY_SR}`}</span>
			</summary>
			<div class="mt-2 grid gap-2">
				{#if sample}
					<p class={LINE}>{FMR_NOTE_SAMPLE}</p>
				{:else}
					<p class={LINE}>{FMR_NOTE_1}</p>
					<p class={LINE}>{FMR_NOTE_2}</p>
					<p class={LINE}>{FMR_NOTE_3}</p>
					<p
						data-fmr-link
						class="{LINE} inline-flex min-h-11 items-center underline underline-offset-4"
					>
						<ExternalLink href={FMR_NOTE_LINK_HREF}>{FMR_NOTE_LINK}</ExternalLink>
					</p>
				{/if}
			</div>
		</details>
	</div>
{/if}
