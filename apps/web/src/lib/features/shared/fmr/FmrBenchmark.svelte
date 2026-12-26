<script lang="ts">
	// The shared HUD Fair Market Rent block (26-UI-SPEC). It loads the static data file once per
	// visit (lazy, memoised by the loader) and maps a core lookup to FmrView; it spends no RentCast
	// call, reads and writes no form field and never touches the metered data path (D-02, D-07, D-11, D-13).
	// Later lookups are synchronous once the data is in hand, so only the first one shows loading.
	import {
		federalFiscalYear,
		fmrPlan,
		lookupFmr,
		needsSafmr,
		type FmrColumn,
		type FmrData,
		type HistoryData,
		type FmrLookup,
		type SafmrData
	} from '@tran/core/markets';
	import type { Component } from 'svelte';
	import { loadHudFmr, loadHudHistory, loadHudSafmr, loadSampleFmr } from '#lib/data/index.ts';
	import FmrView, { type FmrViewState } from './FmrView.svelte';
	import { smallAreaView } from './smallArea';

	let {
		zip,
		bedrooms,
		sample,
		heading = 'h3',
		class: cls = '',
		load = loadHudFmr,
		loadSafmr = loadHudSafmr,
		loadSample = loadSampleFmr,
		loadHistory = loadHudHistory,
		// Dynamic import only (D-19): the table and its copy never ride in the eager bundle.
		loadHistoryView = () => import('./FmrHistory.svelte'),
		now = new Date()
	}: {
		zip: string | null;
		bedrooms: number | null;
		sample: boolean;
		heading?: 'h3' | 'text';
		class?: string;
		load?: () => Promise<FmrData>;
		/** Resolves null on failure (the loader never rejects). */
		loadSafmr?: () => Promise<SafmrData | null>;
		loadSample?: (fiscalYear: number) => Promise<FmrData>;
		/** Resolves null on failure; called by the lazy history table on the first open only. */
		loadHistory?: () => Promise<HistoryData | null>;
		/** The lazy history table chunk; rejects when the chunk cannot be fetched. */
		loadHistoryView?: () => Promise<{ default: HistoryView }>;
		now?: Date;
	} = $props();

	const plan = $derived(fmrPlan(zip, bedrooms, sample));

	// Data per source once resolved; a failed load leaves the slot empty so the next lookup retries.
	let real = $state<FmrData | null>(null);
	let fake = $state<FmrData | null>(null);
	/** Bumped when a failed load has been reported as unknown, so the line shows unknown, not loading. */
	let failed = $state<'real' | 'sample' | null>(null);

	// The data is not ZIP-specific, so a late response is always safe to keep: the view derives from
	// the CURRENT plan plus the held data, which is what keeps a slow earlier ZIP from showing.
	const inflight = { real: false, sample: false, safmr: false };
	$effect(() => {
		const p = plan;
		if (p.kind !== 'lookup') return;
		const source = p.source;
		if ((source === 'real' ? real : fake) !== null || inflight[source]) return;
		inflight[source] = true;
		failed = null; // a retry shows loading, not the previous failure
		(source === 'real' ? load() : loadSample(federalFiscalYear(now))).then(
			(d) => {
				inflight[source] = false;
				failed = null;
				if (source === 'real') real = d;
				else fake = d;
			},
			() => {
				// Not remembered: the next plan change runs this effect again and retries.
				inflight[source] = false;
				failed = source;
			}
		);
	});

	// Small Area file: fetched only once a real ZIP that needs it is shown (D-03). The loader resolves
	// null on failure and clears its memo, so Try again just clears the flag and this effect re-runs.
	let safmr = $state<SafmrData | null>(null);
	let safmrFailed = $state(false);
	$effect(() => {
		const p = plan;
		if (p.kind !== 'lookup' || p.source !== 'real' || real === null) return;
		if (!needsSafmr(real, p.zip) || safmr !== null || safmrFailed || inflight.safmr) return;
		inflight.safmr = true;
		loadSafmr().then(
			(d) => {
				inflight.safmr = false;
				if (d === null) safmrFailed = true;
				else safmr = d;
			},
			() => {
				inflight.safmr = false;
				safmrFailed = true;
			}
		);
	});

	// Past years (D-08, D-10): offered only for a live Small Area line with a metro, or a metro fallback.
	// Open state is not remembered: a new ZIP or area closes it, so a stale panel never shows.
	const historyArea = $derived.by(() => {
		if (plan.kind !== 'lookup' || plan.source !== 'real' || real === null) return null;
		const v = smallAreaView({ fmr: real, safmr, safmrFailed, zip: plan.zip, column: plan.column });
		if (v.kind === 'safmr' && v.metro)
			return {
				code: v.metro.areaCode,
				name: v.metro.areaName,
				fiscalYear: v.fiscalYear,
				column: plan.column as FmrColumn
			};
		if (v.kind === 'metro-fallback')
			return {
				code: v.areaCode,
				name: v.areaName,
				fiscalYear: v.fiscalYear,
				column: plan.column as FmrColumn
			};
		return null;
	});
	let historyOpen = $state(false);
	type HistoryView = Component<{
		areaCode: string;
		areaName: string;
		fiscalYear: number;
		column: FmrColumn | null;
		load: () => Promise<HistoryData | null>;
	}>;
	let HistoryComp = $state.raw<HistoryView | null>(null);
	let lastKey = '';
	$effect(() => {
		const key = `${zip}|${historyArea?.code ?? ''}`;
		if (key === lastKey) return;
		lastKey = key;
		historyOpen = false;
	});
	async function toggleHistory() {
		historyOpen = !historyOpen;
		if (!historyOpen || HistoryComp) return;
		try {
			HistoryComp = (await loadHistoryView()).default;
		} catch {
			// The chunk could not be fetched (offline, or a tab left open across a deploy): close
			// again so the button never reads "Hide past years" over nothing. The next press retries.
			historyOpen = false;
		}
	}

	const view: FmrViewState = $derived.by((): FmrViewState => {
		if (plan.kind === 'none') return { kind: 'none' };
		if (plan.kind === 'unknown') return { kind: 'unknown' };
		if (plan.kind === 'over') return { kind: 'over', source: plan.source };
		const data = plan.source === 'real' ? real : fake;
		if (data === null) {
			return failed === plan.source
				? { kind: 'unknown' }
				: { kind: 'loading', source: plan.source };
		}
		if (plan.source === 'real') {
			const v = smallAreaView({
				fmr: data,
				safmr,
				safmrFailed,
				zip: plan.zip,
				column: plan.column
			});
			switch (v.kind) {
				case 'safmr':
					return {
						kind: 'figure',
						source: 'real',
						variant: 'safmr',
						fiscalYear: v.fiscalYear,
						zip: plan.zip,
						column: v.column,
						rentDollars: v.rentDollars,
						metro: v.metro
					};
				case 'metro-fallback':
					return {
						kind: 'figure',
						source: 'real',
						variant: 'metro-fallback',
						fiscalYear: v.fiscalYear,
						areaName: v.areaName,
						column: v.column,
						rentDollars: v.rentDollars
					};
				case 'small-loading':
					return {
						kind: 'small-loading',
						fiscalYear: v.fiscalYear,
						column: v.column,
						metro: v.metro
					};
				case 'safmr-failed':
					return { kind: 'safmr-failed' };
				case 'spans':
					return { kind: 'spans' };
				case 'unknown':
					return { kind: 'unknown' };
			}
		}
		const found: FmrLookup = lookupFmr(data, plan.zip, plan.column);
		return found.kind === 'area'
			? {
					kind: 'figure',
					source: plan.source,
					fiscalYear: found.fiscalYear,
					areaName: found.areaName,
					column: found.bedrooms,
					rentDollars: found.rentDollars
				}
			: { kind: found.kind };
	});
</script>

{#snippet historyPanel()}
	<!-- Kept mounted after the first open (FmrView hides it when closed) so reopening never reloads. -->
	{#if HistoryComp && historyArea}
		<HistoryComp
			areaCode={historyArea.code}
			areaName={historyArea.name}
			fiscalYear={historyArea.fiscalYear}
			column={historyArea.column}
			load={loadHistory}
		/>
	{/if}
{/snippet}

<FmrView
	history={historyArea
		? { open: historyOpen, onToggle: toggleHistory, panel: historyPanel }
		: undefined}
	state={view}
	{heading}
	class={cls}
	onretry={() => {
		safmrFailed = false;
	}}
/>
