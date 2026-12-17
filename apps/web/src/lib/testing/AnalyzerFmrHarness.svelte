<script lang="ts">
	// Test-only: the real investor AnalyzerForm over a stub data runtime, for the HUD block tests.
	// It lives here, outside features/investor, because the investor boundary test fails on any value
	// import of #lib/data under that folder (test and harness files included) and features/shared may
	// not import a portal folder. `keyed` gives the runtime a gateway (a saved key); `mode` is the
	// data source the port reports; `fmrLoad` stubs the HUD file loader (undefined keeps the real one).
	import type { FmrData } from '@tran/core/markets';
	import { setDataRuntime, type DataRuntime } from '#lib/data/index.ts';
	import AnalyzerForm from '#lib/features/investor/analyzer/AnalyzerForm.svelte';

	let {
		mode,
		keyed = false,
		fmrLoad,
		onspend
	}: {
		mode: 'sample' | 'live';
		keyed?: boolean;
		fmrLoad?: () => Promise<FmrData>;
		/** Called for every metered request; the block must never cause one. */
		onspend?: () => void;
	} = $props();

	const gateway = {
		source: 'rentcast',
		peek: async () => undefined,
		estimateCost: async () => ({ calls: 1, reason: 'network' as const })
	};
	// svelte-ignore state_referenced_locally
	const runtime = {
		mode: { source: mode === 'live' ? 'rentcast' : 'sample', reason: 'key' },
		gateway: keyed ? gateway : null,
		requestSpend: async () => {
			onspend?.();
			throw new Error('unexpected spend');
		}
	} as unknown as DataRuntime;
	setDataRuntime(runtime);
</script>

<main>
	<AnalyzerForm {fmrLoad} />
</main>
