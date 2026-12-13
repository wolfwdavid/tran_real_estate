<script lang="ts">
	// Browser-test harness: one lever over a real SensitivityState seeded from the sample deal (or a
	// caller-supplied form), with the slider either loaded for real or withheld.
	import { onMount, untrack } from 'svelte';
	import type { LeverName } from '@tran/core/finance';
	import type { Slider as SliderComponent } from '#lib/components/ui/slider/index.js';
	import { AnalyzerPageState } from '../analyzer-page.svelte';
	import type { AnalyzerForm } from '../form-model';
	import { sampleDealCopy } from '../sample-deal';
	import SensitivityLever from '../SensitivityLever.svelte';
	import { SensitivityState } from '../sensitivity-state.svelte';

	interface Props {
		lever: LeverName;
		/** Load the real slider chunk; false renders the failed-slider state. */
		loadSlider?: boolean;
		patch?: (form: AnalyzerForm) => void;
		onsettle?: () => void;
	}

	let { lever, loadSlider = true, patch, onsettle = () => {} }: Props = $props();

	const page = new AnalyzerPageState();
	untrack(() => {
		const { form, sources } = sampleDealCopy();
		patch?.(form);
		page.load(form, sources);
	});
	const sens = new SensitivityState(page);

	let Slider = $state<typeof SliderComponent | null>(null);
	let sliderFailed = $state(false);
	onMount(async () => {
		if (!untrack(() => loadSlider)) {
			sliderFailed = true;
			return;
		}
		Slider = (await import('#lib/components/ui/slider/index.js')).Slider;
	});
</script>

<SensitivityLever {lever} state={sens} {Slider} {sliderFailed} {onsettle} />
