<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { FmrColumn } from '@tran/core/markets';

	type Source = 'real' | 'sample';
	type Metro = { areaName: string; rentDollars: number };
	/** Plain, already-resolved state: FmrView holds no async code (D-13). */
	export type FmrViewState =
		| { kind: 'none' }
		| { kind: 'loading'; source: Source }
		| {
				kind: 'figure';
				source: Source;
				/** Absent: the plain area figure. 'metro-fallback': HUD has no Small Area figure for the ZIP. */
				variant?: 'metro-fallback';
				fiscalYear: number;
				areaName: string;
				column: FmrColumn;
				rentDollars: number;
		  }
		| {
				kind: 'figure';
				source: 'real';
				variant: 'safmr';
				fiscalYear: number;
				zip: string;
				column: FmrColumn;
				rentDollars: number;
				metro: Metro | null;
		  }
		| {
				kind: 'small-loading';
				fiscalYear: number | null;
				column: FmrColumn;
				metro: Metro | null;
		  }
		| { kind: 'safmr-failed' }
		| { kind: 'over'; source: Source }
		| { kind: 'spans' }
		| { kind: 'unknown' };
	/** Past-years control: the parent owns open state and the lazy panel (no async code here). */
	export type FmrHistoryControl = { open: boolean; onToggle: () => void; panel: Snippet };
</script>

<script lang="ts">
	// 26-UI-SPEC: heading, source tag, one figure line, one caveat, a native details note. The block
	// shows a source and a caveat, never a verdict: no difference, colour, arrow or ordering.
	import Landmark from '@lucide/svelte/icons/landmark';
	import { usd } from '@tran/core/format';
	import { Button } from '#lib/features/shared/data/platform-ui.ts';
	import { announce } from '#lib/components/a11y/announcer.svelte.ts';
	import ExternalLink from '#lib/components/legal/ExternalLink.svelte';
	import ProvenanceChip from '#lib/features/shared/data/ProvenanceChip.svelte';
	import {
		FMR_CAVEAT,
		FMR_CAVEAT_SAMPLE,
		FMR_FALLBACK_NOTE,
		FMR_HEADING,
		FMR_HISTORY_HIDE,
		FMR_HISTORY_SHOW,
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
		FMR_RETRY,
		FMR_SMALL_FAILED,
		FMR_SMALL_LOADING,
		FMR_SPANS,
		FMR_TAG_HUD,
		FMR_UNKNOWN,
		fmrAreaLine,
		fmrLineHud,
		fmrLineSafmr,
		fmrLineSample
	} from './copy';
	import { PROVENANCE_BASE } from '../data/provenance-base';

	let {
		state: view,
		heading = 'h3',
		class: cls = '',
		onretry,
		history
	}: {
		state: FmrViewState;
		heading?: 'h3' | 'text';
		class?: string;
		/** Try again on a failed Small Area load; focus moves to the line first (D-07). */
		onretry?: () => void;
		/** Present only where the past-years control is offered (live Small Area or metro-fallback line). */
		history?: FmrHistoryControl;
	} = $props();
	let lineEl: HTMLDivElement | undefined = $state();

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
	const showHudTag = $derived(
		(view.kind === 'figure' || view.kind === 'over' || view.kind === 'small-loading') && !sample
	);
	const figureVariant = $derived(view.kind === 'figure' ? (view.variant ?? null) : null);

	/** The figure line split around the bold "{amount} a month" run; text only, never markup. */
	const figure = $derived.by(() => {
		if (view.kind !== 'figure') return null;
		const amount = usd(view.rentDollars * 100);
		let full: string;
		if (view.variant === 'safmr') {
			full = fmrLineSafmr({ fy: view.fiscalYear, zip: view.zip, column: view.column, amount });
		} else {
			const parts = { fy: view.fiscalYear, area: view.areaName, column: view.column, amount };
			full = sample ? fmrLineSample(parts) : fmrLineHud(parts);
		}
		const bold = `${amount} a month`;
		const at = full.lastIndexOf(bold);
		return { before: full.slice(0, at), bold, after: full.slice(at + bold.length) };
	});

	/** The metro figure on its own smaller line; never ordered or compared against the main line. */
	const areaLine = $derived.by(() => {
		if (view.kind === 'small-loading' || (view.kind === 'figure' && view.variant === 'safmr')) {
			if (!view.metro) return '';
			return fmrAreaLine({
				area: view.metro.areaName,
				column: view.column,
				amount: usd(view.metro.rentDollars * 100)
			});
		}
		return '';
	});

	const stateLine = $derived(
		view.kind === 'loading'
			? FMR_LOADING
			: view.kind === 'small-loading'
				? FMR_SMALL_LOADING
				: view.kind === 'safmr-failed'
					? FMR_SMALL_FAILED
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
		figure
			? figure.before + figure.bold + figure.after
			: view.kind === 'loading' || view.kind === 'small-loading'
				? ''
				: stateLine
	);

	function retry() {
		lineEl?.focus(); // the Try again button unmounts, so focus must land somewhere stable first
		onretry?.();
	}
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
		data-fmr-kind={figureVariant ?? undefined}
		data-provenance={showSampleChip ? 'sample' : undefined}
		class="grid grid-cols-1 gap-2 {cls}"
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
			bind:this={lineEl}
			data-fmr-line
			aria-busy={view.kind === 'loading' || view.kind === 'small-loading' ? 'true' : undefined}
			class={view.kind === 'loading'
				? 'min-h-28 sm:min-h-14'
				: view.kind === 'small-loading'
					? 'min-h-14'
					: ''}
			tabindex="-1"
		>
			{#if figure}
				<p class="{LINE} tabular-nums">
					{figure.before}<span class="font-semibold">{figure.bold}</span>{figure.after}
				</p>
			{:else if view.kind === 'safmr-failed'}
				<p data-fmr-failed class={LINE}>{stateLine}</p>
			{:else}
				<p
					class={view.kind === 'loading' || view.kind === 'small-loading'
						? 'text-label text-muted-foreground'
						: LINE}
				>
					{stateLine}
				</p>
			{/if}
		</div>
		{#if areaLine}
			<p
				data-fmr-area-line
				class="text-label [overflow-wrap:anywhere] text-muted-foreground tabular-nums"
			>
				{areaLine}
			</p>
		{/if}
		{#if figureVariant === 'metro-fallback'}
			<p data-fmr-fallback class="text-label text-muted-foreground">{FMR_FALLBACK_NOTE}</p>
		{/if}
		{#if view.kind === 'safmr-failed'}
			<div>
				<Button type="button" variant="outline" class="min-h-11" onclick={retry}>
					{FMR_RETRY}
				</Button>
			</div>
		{/if}
		<p data-fmr-caveat class="text-label text-muted-foreground">
			{sample ? FMR_CAVEAT_SAMPLE : FMR_CAVEAT}
		</p>
		{#if !sample}
			<p data-fmr-endorsement class="text-label text-muted-foreground">{FMR_NOTE_5}</p>
		{/if}
		{#if history}
			<div>
				<button
					type="button"
					data-fmr-history-toggle
					aria-expanded={history.open}
					aria-controls="fmr-history"
					class={SUMMARY}
					style="min-height: 2.75rem"
					onclick={history.onToggle}
				>
					{history.open ? FMR_HISTORY_HIDE : FMR_HISTORY_SHOW}
				</button>
			</div>
			<!-- Always in the DOM while the control is, so aria-controls names a real element. -->
			<div id="fmr-history" hidden={!history.open}>
				{@render history.panel()}
			</div>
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
