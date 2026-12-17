<script lang="ts">
	// Test-only: provides a data runtime through context (as the (app) layout does) around the
	// fair-rent card. `fmrLoad` stubs the HUD file loader so no test reaches the network; the default
	// is a small in-memory file.
	import type { Listing } from '@tran/core/listings';
	import {
		setDataRuntime,
		type DataRuntime,
		type HudFmr,
		type Provenance
	} from '#lib/data/index.ts';
	import FairRentCheck from '../FairRentCheck.svelte';

	const FMR: HudFmr = {
		fiscalYear: 2027,
		areas: [
			{ code: 'A1', name: 'Tulsa, OK HUD Metro FMR Area', rent: [800, 900, 1217, 1500, 1700] }
		],
		zips: { '74101': 0 },
		spanZips: []
	};

	let {
		runtime,
		row,
		provenance,
		fmrLoad = () => Promise.resolve(FMR)
	}: {
		runtime: DataRuntime;
		row: Listing;
		provenance: Provenance;
		fmrLoad?: () => Promise<HudFmr>;
	} = $props();

	// svelte-ignore state_referenced_locally
	setDataRuntime(runtime);
</script>

<main>
	<FairRentCheck {row} {provenance} {fmrLoad} />
</main>
