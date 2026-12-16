<script lang="ts">
	// Units editor for the owned-property dialog (25-UI-SPEC "Units editor anatomy", D-02, D-03).
	// One fieldset per unit: label, rent, occupied, lease end (occupied only), Remove (2+ units).
	// Add appends "Unit N" and focuses its label; Remove focuses the next row's label, else the
	// previous. Enter inside a unit row never submits the form (A5), so a stray Enter while typing a
	// rent cannot save half a unit list. Nothing here touches storage; the dialog owns the list.
	import { tick } from 'svelte';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { MAX_OWNED_UNITS } from '@tran/core/finance';
	import { Button, announce as defaultAnnounce } from '#lib/features/shared/data/platform-ui.ts';
	import MoneyInput from '../analyzer/MoneyInput.svelte';
	import * as c from './copy';
	import type { UnitForm } from './portfolio-form';

	interface Props {
		units: UnitForm[];
		/** Element id -> message (from validatePropertyForm). */
		errors: Record<string, string>;
		/** A field was left (blur): the dialog re-validates just that id. */
		onvalidate?: (id: string) => void;
		announce?: (message: string) => void;
		newId?: () => string;
	}

	let {
		units = $bindable(),
		errors,
		onvalidate,
		announce = defaultAnnounce,
		newId = () => crypto.randomUUID()
	}: Props = $props();

	const atLimit = $derived(units.length >= MAX_OWNED_UNITS);
	const idOf = (u: UnitForm, f: 'label' | 'rent' | 'occupied' | 'lease') => `unit-${u.id}-${f}`;
	const focusLabel = (u: UnitForm | undefined) =>
		u && document.getElementById(idOf(u, 'label'))?.focus();

	const textInput =
		'h-12 w-full min-w-0 rounded-md border bg-card px-4 text-base leading-[1.6] text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
	const labelCls = 'text-base leading-[1.6] font-semibold text-foreground';
	const limitCls =
		'aria-disabled:border aria-disabled:border-border aria-disabled:bg-surface aria-disabled:text-muted-foreground aria-disabled:hover:bg-surface';

	async function add() {
		if (atLimit) return;
		const unit: UnitForm = {
			id: newId(),
			label: c.defaultUnitLabel(units.length + 1),
			rent: '',
			occupied: true,
			leaseEnd: ''
		};
		units = [...units, unit];
		announce(c.unitAdded(units.length));
		await tick();
		focusLabel(unit);
	}

	async function remove(index: number) {
		const gone = units[index];
		units = units.filter((_, i) => i !== index);
		announce(c.unitRemoved(gone.label.trim() || c.defaultUnitLabel(index + 1), units.length));
		await tick();
		focusLabel(units[index] ?? units[index - 1]);
	}

	// Enter in a text or date field of a unit row must not submit the dialog form. An attachment, not
	// an onkeydown prop, because the list is not itself interactive.
	function keepEnterLocal(list: HTMLElement) {
		const swallow = (e: KeyboardEvent) => {
			if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
		};
		list.addEventListener('keydown', swallow);
		return () => list.removeEventListener('keydown', swallow);
	}
</script>

<div data-units-editor class="grid gap-4">
	<p class="text-label text-muted-foreground">{c.UNITS_HELPER}</p>
	<ul class="grid gap-4" {@attach keepEnterLocal}>
		{#each units as u, i (u.id)}
			{@const labelError = errors[idOf(u, 'label')]}
			{@const rentError = errors[idOf(u, 'rent')]}
			{@const leaseError = errors[idOf(u, 'lease')]}
			{@const name = u.label.trim() || c.defaultUnitLabel(i + 1)}
			<li data-unit-row={u.id}>
				<fieldset class="grid gap-4 rounded-md border border-border p-4 sm:grid-cols-2">
					<legend class="px-1 {labelCls}">{name}</legend>

					<div class="grid min-w-0 gap-2">
						<label for={idOf(u, 'label')} class={labelCls}>{c.UNIT_LABEL}</label>
						<input
							id={idOf(u, 'label')}
							type="text"
							autocomplete="off"
							bind:value={u.label}
							aria-invalid={labelError ? 'true' : undefined}
							aria-describedby="{idOf(u, 'label')}-help{labelError
								? ` ${idOf(u, 'label')}-error`
								: ''}"
							onblur={() => onvalidate?.(idOf(u, 'label'))}
							class="{textInput} {labelError ? 'border-destructive' : 'border-input'}"
						/>
						<p id="{idOf(u, 'label')}-help" class="text-label text-muted-foreground">
							{c.UNIT_LABEL_HELPER}
						</p>
						{#if labelError}
							<p
								id="{idOf(u, 'label')}-error"
								class="flex items-center gap-1 text-label text-destructive"
							>
								<CircleAlert class="size-4 shrink-0" aria-hidden="true" />{labelError}
							</p>
						{/if}
					</div>

					<MoneyInput
						id={idOf(u, 'rent')}
						label={c.UNIT_RENT}
						bind:value={u.rent}
						error={rentError ?? null}
						onvalidate={() => onvalidate?.(idOf(u, 'rent'))}
					/>

					<label
						for={idOf(u, 'occupied')}
						class="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-2 self-start text-base leading-[1.6] text-foreground has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring"
					>
						<input
							id={idOf(u, 'occupied')}
							type="checkbox"
							class="size-5 accent-primary"
							bind:checked={u.occupied}
						/>
						<span>{c.UNIT_OCCUPIED}</span>
					</label>

					{#if u.occupied}
						<div class="grid min-w-0 gap-2">
							<label for={idOf(u, 'lease')} class={labelCls}>{c.UNIT_LEASE}</label>
							<input
								id={idOf(u, 'lease')}
								type="date"
								bind:value={u.leaseEnd}
								aria-invalid={leaseError ? 'true' : undefined}
								aria-describedby="{idOf(u, 'lease')}-help{leaseError
									? ` ${idOf(u, 'lease')}-error`
									: ''}"
								onblur={() => onvalidate?.(idOf(u, 'lease'))}
								class="{textInput} {leaseError ? 'border-destructive' : 'border-input'}"
							/>
							<p id="{idOf(u, 'lease')}-help" class="text-label text-muted-foreground">
								{c.UNIT_LEASE_HELPER}
							</p>
							{#if leaseError}
								<p
									id="{idOf(u, 'lease')}-error"
									class="flex items-center gap-1 text-label text-destructive"
								>
									<CircleAlert class="size-4 shrink-0" aria-hidden="true" />{leaseError}
								</p>
							{/if}
						</div>
					{/if}

					{#if units.length > 1}
						<Button
							type="button"
							variant="ghost"
							class="min-h-11 justify-self-start sm:col-span-2"
							aria-label={c.removeUnitName(name)}
							onclick={() => remove(i)}
						>
							<Trash2 class="size-4" aria-hidden="true" />{c.REMOVE_UNIT}
						</Button>
					{/if}
				</fieldset>
			</li>
		{/each}
	</ul>

	<Button
		type="button"
		variant="outline"
		data-add-unit
		aria-disabled={atLimit ? 'true' : undefined}
		class="min-h-11 w-fit {limitCls}"
		onclick={add}
	>
		<Plus class="size-4" aria-hidden="true" />{c.ADD_UNIT}
	</Button>
	{#if atLimit}<p class="text-label text-muted-foreground">{c.UNIT_LIMIT_NOTE}</p>{/if}
</div>
