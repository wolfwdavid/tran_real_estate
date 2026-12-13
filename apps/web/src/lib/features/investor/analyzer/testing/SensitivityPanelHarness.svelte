<script lang="ts">
	// Browser-test harness: the whole what-if panel over a real page state seeded from the sample deal
	// (or a form the test patches), in a fixed-width box so a narrow column can be checked.
	import { untrack } from 'svelte';
	import { AnalyzerPageState } from '../analyzer-page.svelte';
	import type { AnalyzerForm } from '../form-model';
	import { sampleDealCopy } from '../sample-deal';
	import SensitivityPanel from '../SensitivityPanel.svelte';
	import { SensitivityState } from '../sensitivity-state.svelte';

	interface Props {
		patch?: (form: AnalyzerForm) => void;
		/** Hands the page state to the test so it can read the deal form strings. */
		onpage?: (page: AnalyzerPageState) => void;
		width?: number;
	}

	let { patch, onpage, width }: Props = $props();

	const page = new AnalyzerPageState();
	untrack(() => {
		const { form, sources } = sampleDealCopy();
		patch?.(form);
		page.load(form, sources);
		onpage?.(page);
	});
	const sens = new SensitivityState(page);
</script>

<div data-harness-box style={width ? `width: ${width}px` : undefined}>
	<SensitivityPanel state={sens} saved={page.analysis} />
</div>
