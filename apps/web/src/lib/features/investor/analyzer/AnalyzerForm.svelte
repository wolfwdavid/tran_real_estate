<script lang="ts">
	// The analyzer with autofill (07-15): 07-12's AnalyzerPage (five fieldsets, results, autosave,
	// save) plus the two AutofillButtons in its slots, value estimate at the end of Purchase and rent
	// estimate at the end of Income. The investor port is created here at component setup; the
	// buttons spend only from their click handlers. open() forwards the route's URL params.
	//
	// 07-21: each AutofillButton reads its free cost label on mount, so it renders once the data
	// runtime has a gateway (port.source()) and is re-keyed when the gateway is rebuilt (a source
	// or key change).
	// Without this a runtime that starts after the analyzer left the label empty until the pointer
	// or focus reached the button (the 07-13 WatchZipForm / 07-20 BuyBoxForm rule). The shown
	// estimate and any Deep analyze error live on the page state, so a remount loses nothing.
	//
	// 26-10: the shared HUD Fair Market Rent block follows the autofill in the Income fieldset, outside
	// the source() guard so a keyless visitor sees it. Its ZIP and bedroom count come from the typed
	// address and bedrooms strings; it reads them and writes nothing back (D-02, D-03).
	import { parseBedrooms, zipFromAddress, type FmrData } from '@tran/core/markets';
	import FmrBenchmark from '#lib/features/shared/fmr/FmrBenchmark.svelte';
	import { useInvestorPort } from '../data/investor-port';
	import AnalyzerPage from './AnalyzerPage.svelte';
	import AutofillButton from './AutofillButton.svelte';

	/** Test seam: stubs the HUD file loader; undefined keeps FmrBenchmark's real loader. */
	let { fmrLoad }: { fmrLoad?: () => Promise<FmrData> } = $props();

	const port = useInvestorPort();
	let page = $state<AnalyzerPage | null>(null);

	/** Restore from the URL (?id= / ?sample=1 / working draft); see AnalyzerPage.open. */
	export async function open(params: URLSearchParams): Promise<void> {
		await page?.open(params);
	}
</script>

<AnalyzerPage bind:this={page}>
	{#snippet purchaseAutofill(s, ctx)}
		{#if port.source()}
			{#key port.source()}
				<AutofillButton {port} {s} target="value" onaddressmissing={ctx.addressMissing} />
			{/key}
		{/if}
	{/snippet}
	{#snippet incomeAutofill(s, ctx)}
		{#if port.source()}
			{#key port.source()}
				<AutofillButton {port} {s} target="rent" onaddressmissing={ctx.addressMissing} />
			{/key}
		{/if}
		<FmrBenchmark
			zip={zipFromAddress(s.form.address)}
			bedrooms={parseBedrooms(s.form.bedrooms)}
			sample={port.mode() === 'sample'}
			heading="label"
			class="mt-6 border-t border-border pt-6"
			load={fmrLoad}
		/>
	{/snippet}
</AnalyzerPage>
