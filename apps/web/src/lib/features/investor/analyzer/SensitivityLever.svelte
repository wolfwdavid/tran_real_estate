<script lang="ts">
	// One what-if lever (24-UI-SPEC "Lever anatomy"): number box with a change label and range helper,
	// then the slider. Typing changes nothing until blur or Enter (D-05); the slider is a component prop
	// so this file never imports it statically (D-16).
	import type { LeverName } from '@tran/core/finance';
	import type { Slider as SliderComponent } from '#lib/components/ui/slider/index.js';
	import { bpsToText, centsToText } from './form-model';
	import MoneyInput from './MoneyInput.svelte';
	import PercentInput from './PercentInput.svelte';
	import {
		changeLabel,
		disabledReason,
		LEVER_LABEL,
		noteText,
		rangeHelper,
		valueText
	} from './sensitivity-format';
	import type { SensitivityState } from './sensitivity-state.svelte';

	interface Props {
		lever: LeverName;
		state: SensitivityState;
		Slider: typeof SliderComponent | null;
		sliderFailed: boolean;
		/** Called after a slider commit or a typed commit, so the panel can debounce its announcement. */
		onsettle: (lever: LeverName) => void;
	}

	let { lever, state: sens, Slider, sliderFailed, onsettle }: Props = $props();

	const id = $derived(`sens-${lever}`);
	const label = $derived(LEVER_LABEL[lever]);
	const base = $derived(
		sens.baseline?.[
			lever === 'rent' ? 'rentCents' : lever === 'rate' ? 'rateMilli' : 'vacancyBps'
		] ?? null
	);
	const value = $derived(sens.shownValue(lever));
	const bounds = $derived(sens.bounds(lever));
	const availability = $derived(sens.availability?.[lever] ?? null);
	const note = $derived(sens.note(lever));

	const shownText = $derived(
		value === null
			? ''
			: lever === 'rent'
				? centsToText(value)
				: lever === 'rate'
					? String(value / 1000)
					: bpsToText(value)
	);
	// null while the box simply mirrors the state; a string only between typing and blur or Enter.
	let text = $state<string | null>(null);

	function commit() {
		const typed = text;
		text = null;
		if (typed === null || typed === shownText) return;
		sens.commitText(lever, typed);
		onsettle(lever);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.target as HTMLElement).id === id) commit();
	}

	const sliderAria = $derived({
		'aria-label': label,
		'aria-describedby': availability?.ok === false ? `${id}-reason` : `${id}-help`,
		'aria-valuetext': valueText(lever, base, availability?.ok === false ? null : value)
	});
</script>

{#snippet change()}
	<span data-lever-change class="text-label text-foreground tabular-nums">
		{base === null || value === null ? '' : changeLabel(lever, base, value)}
	</span>
{/snippet}

{#snippet slider(disabled: boolean)}
	{#if Slider}
		<Slider
			type="single"
			bind:value={() => sens.index(lever), (v: number) => sens.setIndex(lever, v)}
			min={bounds?.minIndex ?? -1}
			max={bounds?.maxIndex ?? 1}
			step={1}
			{disabled}
			onValueCommit={() => onsettle(lever)}
			thumbProps={sliderAria}
		/>
	{:else if !sliderFailed}
		<div class="h-11" aria-hidden="true"></div>
	{/if}
{/snippet}

{#if availability}
	<div data-lever={lever} class="grid gap-2" {onkeydown} role="presentation">
		{#if availability.ok}
			{@const helper = bounds
				? rangeHelper(lever, bounds.min, bounds.max, !sliderFailed)
				: undefined}
			{#if lever === 'rent'}
				<MoneyInput
					{id}
					{label}
					chip={change}
					{helper}
					bind:value={() => text ?? shownText, (v) => (text = v)}
					onvalidate={commit}
				/>
			{:else}
				<PercentInput
					{id}
					{label}
					chip={change}
					{helper}
					bind:value={() => text ?? shownText, (v) => (text = v)}
					onvalidate={commit}
				/>
			{/if}
			{#if note}
				<p data-lever-note class="text-label text-foreground">{noteText(lever, note)}</p>
			{/if}
			{@render slider(false)}
		{:else}
			<p class="text-body font-semibold text-foreground">{label}</p>
			<p id="{id}-reason" data-lever-reason class="text-label text-foreground">
				{disabledReason(availability.reason)}
			</p>
			{@render slider(true)}
		{/if}
	</div>
{/if}
