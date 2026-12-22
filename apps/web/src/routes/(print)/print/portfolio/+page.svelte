<script lang="ts">
	// /print/portfolio/ (INV-17, INV-18): the chrome-free, dated portfolio summary. The page is a
	// prerendered shell; nothing is read before onMount. The only URL flag is ?sample=1 (sample rows
	// built in memory, never stored); the hide-addresses choice lives inside PortfolioSummary and is
	// never in the URL or the title. Printing starts only from the toolbar button, after fonts load.
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import NotFoundPanel from '#lib/features/shared/NotFoundPanel.svelte';
	import PrintReport from '#lib/features/shared/print/PrintReport.svelte';
	import { localToday } from '#lib/features/investor/portfolio/dates.ts';
	import { buildSampleProperties } from '#lib/features/investor/portfolio/fixtures/sample-portfolio.ts';
	import PortfolioSummary from '#lib/features/investor/portfolio/PortfolioSummary.svelte';
	import { listProperties } from '#lib/features/investor/portfolio/portfolioRepo.ts';
	import type { ViewProperty } from '#lib/features/investor/portfolio/portfolio-view.ts';
	import * as c from '#lib/features/investor/portfolio/summary-copy.ts';
	import { summarySubtitle } from '#lib/features/investor/portfolio/summary-model.ts';

	type View = 'hydrating' | 'not-found' | 'error' | 'ready';

	let view = $state<View>('hydrating');
	let properties = $state<ViewProperty[]>([]);
	let sample = $state(false);
	// The header date is printed in UTC by PrintReport, so it gets the local day as a UTC date: the sheet,
	// the title and the lease-date maths then all show the reader's own calendar day.
	let today = $state('');
	const backHref = resolve('investor/portfolio/');

	async function printNow(): Promise<void> {
		await document.fonts.ready;
		window.print();
	}

	onMount(() => {
		let disposed = false;
		const isSample = new URL(location.href).searchParams.get('sample') === '1';
		void (async () => {
			const now = localToday();
			try {
				const rows = isSample ? buildSampleProperties(now) : await listProperties();
				if (disposed) return;
				today = now;
				if (rows.length === 0) {
					view = 'not-found';
					return;
				}
				properties = rows;
				sample = isSample;
				document.title = c.documentTitle(now);
				view = 'ready';
				await tick();
				document.querySelector<HTMLButtonElement>('[data-print-button]')?.focus();
			} catch {
				if (!disposed) view = 'error';
			}
		})();
		return () => {
			disposed = true;
		};
	});
</script>

<svelte:head>
	<title>{c.ROUTE_TITLE}</title>
	<meta name="description" content={c.ROUTE_DESCRIPTION} />
</svelte:head>

{#if view === 'ready'}
	<div data-ready>
		<PrintReport
			title={c.SHEET_TITLE}
			subtitle={summarySubtitle(properties, today)}
			preparedAt={new Date(today)}
			{sample}
			sampleSentence={c.SAMPLE_SENTENCE}
			provenance={sample ? c.PROVENANCE_SAMPLE : c.PROVENANCE}
			disclaimer={c.DISCLAIMER_SHORT}
			disclaimerFull={c.DISCLAIMER_FULL}
			{backHref}
			backLabel={c.BACK_LABEL}
			onprint={printNow}
		>
			<PortfolioSummary {properties} {today} {sample} />
		</PrintReport>
	</div>
{:else}
	<div data-print-hidden class="border-b border-border print:hidden">
		<div class="mx-auto max-w-page px-6 py-4">
			<!-- eslint-disable svelte/no-navigation-without-resolve -- backHref is built from resolve() -->
			<a href={backHref} class={buttonVariants({ variant: 'outline' })}>{c.BACK_LABEL}</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	</div>
	<div class="mx-auto max-w-page px-6 py-6">
		<h1 class="font-display text-heading font-semibold">{c.SHEET_TITLE}</h1>
		{#if view === 'hydrating'}
			<p class="mt-4 text-label text-muted-foreground">{c.HYDRATING}</p>
		{:else if view === 'not-found'}
			<div class="mt-6">
				<NotFoundPanel
					title={c.EMPTY_HEADING}
					body={c.EMPTY_BODY}
					href={backHref}
					linkLabel={c.BACK_LABEL}
				/>
			</div>
		{:else}
			<div class="mt-6 flex gap-3 rounded-md bg-surface p-4" data-summary-error>
				<CircleAlert class="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
				<div>
					<h2 class="text-base leading-[1.6] font-semibold text-foreground">{c.ERROR_HEADING}</h2>
					<p class="mt-1 text-base leading-[1.6] text-foreground">{c.ERROR_BODY}</p>
				</div>
			</div>
		{/if}
	</div>
{/if}
