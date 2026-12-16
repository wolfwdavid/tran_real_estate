<script lang="ts">
	// One owned property (25-UI-SPEC "Property card", D-01, D-10, D-11, D-12, D-24, D-28). Figures,
	// notes and unit rows arrive ready-made from portfolio-view.ts; this card only lays them out.
	// Every state is in words (Vacant, Ended, Sample, "Not entered"), never colour alone. Remove
	// reports the intent before it writes so the page can own focus afterwards (as DealCard does).
	import { tick } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { NOT_AVAILABLE, pct, ratio, usd } from '@tran/core/format';
	import { Badge, Button, ConfirmDialog } from '#lib/features/shared/data/platform-ui.ts';
	import ProvenanceChip from '#lib/features/shared/data/ProvenanceChip.svelte';
	import { formatRelative } from '#lib/features/shared/data/relative-time.ts';
	import * as c from './copy';
	import type { CardView } from './portfolio-view';

	interface Props {
		view: CardView;
		/** Invented figures: no Edit, no Remove, no Updated line. */
		sample: boolean;
		/** Epoch ms for the relative "Updated" line. */
		now?: number;
		onedit?: (id: string) => void;
		onremoving?: (id: string) => void;
		onremove?: (id: string) => Promise<void>;
		ondeletefailed?: (id: string) => void;
	}

	let {
		view,
		sample,
		now = Date.now(),
		onedit,
		onremoving,
		onremove,
		ondeletefailed
	}: Props = $props();

	const property = $derived(view.property);
	const f = $derived(view.figures);
	const id = $derived(property.id);
	const headingId = $derived(`property-${id}-name`);
	const SAMPLE = { source: 'sample', fetchedAt: 0, stale: false } as const;

	const termCls = 'text-label text-muted-foreground';
	const valueCls =
		'font-display text-heading font-semibold text-foreground tabular-nums [overflow-wrap:anywhere]';

	const money = (v: number | null) => (v === null ? null : usd(v));
	const entered = (a: { enteredOn: string } | null) =>
		a ? c.enteredText(a.enteredOn) : c.NOT_ENTERED;

	// value null = the cell shows a dash with the "Not available" words and `line` as the reason.
	const cells = $derived([
		{ key: 'rent', term: c.CARD_TERMS.rent, value: usd(f.rentMonthly), line: null },
		{ key: 'expenses', term: c.CARD_TERMS.expenses, value: usd(f.expensesMonthly), line: null },
		{ key: 'cashFlow', term: c.CARD_TERMS.cashFlow, value: usd(f.cashFlowMonthly), line: null },
		{
			key: 'capRate',
			term: c.CARD_TERMS.capRate,
			value: f.capRatePct === null ? null : pct(f.capRatePct, 1),
			line: f.capRatePct === null ? c.NEEDS_VALUE : c.CARD_LINES.capRate
		},
		// D-12: no payment, no DSCR cell (a card note says why).
		...(f.dscr === null
			? []
			: [{ key: 'dscr', term: c.CARD_TERMS.dscr, value: ratio(f.dscr, 2), line: null }]),
		{
			key: 'value',
			term: c.CARD_TERMS.value,
			value: money(f.valueEstimateCents),
			line: entered(property.valueEstimate)
		},
		{
			key: 'balance',
			term: c.CARD_TERMS.balance,
			value: money(f.loanBalanceCents),
			line: entered(property.loanBalance)
		},
		{
			key: 'equity',
			term: c.CARD_TERMS.equity,
			value: money(f.equityCents),
			line: f.equityCents === null ? c.NEEDS_VALUE : c.CARD_LINES.equity
		}
	]);

	let confirmOpen = $state(false);
	let removeEl = $state<HTMLElement | null>(null);
	let removed = false;

	async function remove(): Promise<void> {
		onremoving?.(id);
		try {
			await onremove?.(id);
		} catch (error) {
			ondeletefailed?.(id);
			throw error;
		}
		removed = true;
	}

	/** bits-ui refocuses the trigger; after a removal the page focuses the next card instead. */
	function restoreFocus(e: Event): void {
		e.preventDefault();
		if (!removed) void tick().then(() => removeEl?.focus());
	}
</script>

<article
	aria-labelledby={headingId}
	data-property-card={id}
	data-provenance={sample ? 'sample' : undefined}
	class="flex h-full flex-col gap-4 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
>
	<header class="flex flex-col gap-1">
		<h3
			id={headingId}
			tabindex="-1"
			class="text-base leading-[1.6] font-semibold [overflow-wrap:anywhere] text-foreground focus:outline-none"
		>
			{property.name}
		</h3>
		{#if property.address}
			<p class="text-base leading-[1.6] [overflow-wrap:anywhere] text-muted-foreground">
				{property.address}
			</p>
		{/if}
		{#if sample}
			<span class="flex flex-wrap gap-2"><ProvenanceChip provenance={SAMPLE} now={0} /></span>
			<p class={termCls}>{c.SAMPLE_CARD_LINE}</p>
		{/if}
	</header>

	<p data-occupancy class="text-label text-foreground tabular-nums">
		{c.occupancyLine(f.unitsOccupied, f.unitsTotal, view.occupancyPct)}
	</p>

	<dl class="grid grid-cols-2 gap-4">
		{#each cells as cell (cell.key)}
			<div class="min-w-0" data-metric={cell.key}>
				<dt class={termCls}>{cell.term}</dt>
				<dd class={valueCls}>
					{#if cell.value === null}{NOT_AVAILABLE}<span class="sr-only">
							{c.NOT_AVAILABLE_SR}
						</span>{:else}{cell.value}{/if}
				</dd>
				{#if cell.line}<dd class={termCls}>{cell.line}</dd>{/if}
			</div>
		{/each}
	</dl>

	{#each view.notes as key (key)}
		<p data-card-note={key} class={termCls}>{c.CARD_NOTES[key]}</p>
	{/each}

	<details data-units class="group">
		<summary
			class="flex min-h-11 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-md text-base leading-[1.6] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
		>
			{c.unitsSummary(view.units.length)}
			<ChevronDown
				class="size-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
				aria-hidden="true"
			/>
		</summary>
		<ul class="grid">
			{#each view.units as u (u.id)}
				<li
					data-unit-status={u.status}
					class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border py-2 last:border-b-0"
				>
					<span class="min-w-0 text-base font-semibold [overflow-wrap:anywhere] text-foreground">
						{u.label}
					</span>
					<span class="flex flex-wrap items-center gap-2 text-label text-foreground tabular-nums">
						{#if u.status === 'vacant'}
							<Badge variant="neutral">{c.VACANT}</Badge>
						{:else if u.status === 'ended'}
							<Badge variant="attention">
								<CircleAlert size={16} aria-hidden="true" />{c.ENDED}
							</Badge>
						{/if}
						{u.rentText}
					</span>
					{#if u.statusText}
						<span class="basis-full text-label text-foreground">{u.statusText}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</details>

	{#if property.notes}
		<details data-notes class="group">
			<summary
				class="flex min-h-11 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-md text-base leading-[1.6] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
			>
				{c.NOTES_SUMMARY}
				<ChevronDown
					class="size-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
					aria-hidden="true"
				/>
			</summary>
			<p class="text-label [overflow-wrap:anywhere] whitespace-pre-line text-foreground">
				{property.notes}
			</p>
		</details>
	{/if}

	{#if !sample}
		{#if property.updatedAt}
			<p class={termCls}>
				{c.updatedLine(formatRelative(Date.parse(property.updatedAt), now))}
			</p>
		{/if}
		<div class="mt-auto flex flex-wrap gap-2">
			<Button variant="outline" onclick={() => onedit?.(id)}>
				{c.EDIT_PROPERTY}<span class="sr-only"> {property.name}</span>
			</Button>
			<ConfirmDialog
				bind:open={confirmOpen}
				title={c.removeTitle(property.name)}
				body={[c.REMOVE_BODY]}
				confirmLabel={c.REMOVE_CONFIRM}
				confirmBusyLabel={c.REMOVE_BUSY}
				cancelLabel={c.REMOVE_CANCEL}
				onConfirm={remove}
				onCloseAutoFocus={restoreFocus}
			>
				{#snippet trigger({ props })}
					<Button {...props} bind:ref={removeEl} variant="destructive-outline">
						<Trash2 size={16} aria-hidden="true" />
						{c.REMOVE}<span class="sr-only"> {property.name}</span>
					</Button>
				{/snippet}
			</ConfirmDialog>
		</div>
	{/if}
</article>
