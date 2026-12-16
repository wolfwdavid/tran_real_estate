<script lang="ts">
	// Add, edit and Mark-as-owned form for one owned property (25-UI-SPEC "Add / edit dialog",
	// D-07, D-09, D-11, D-13, D-25, D-26). Full width and height on a phone, a centred 640px dialog
	// from 640px up, with a sticky footer so Save stays reachable. Nothing here touches storage:
	// the page owns `open`, calls the repo from `onsave`, and closes the dialog after a good save.
	// Fields reset from `initial` each time the dialog opens. An outside click never discards;
	// Escape, the close button and Discard changes do, without a confirm. Validation runs on blur
	// and on Save, never while typing.
	import { tick, untrack } from 'svelte';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Button } from '#lib/features/shared/data/platform-ui.ts';
	import ExpenseLines from '../analyzer/ExpenseLines.svelte';
	import MoneyInput from '../analyzer/MoneyInput.svelte';
	import type { FieldKey } from '../analyzer/form-model';
	import * as c from './copy';
	import {
		EXPENSE_ID_PREFIX,
		enteredChip,
		liveAnalysis,
		type PortfolioCreateInput,
		validatePropertyForm,
		type DealNotices,
		type FormValidation,
		type PropertyForm
	} from './portfolio-form';
	import type { EnteredAmount } from './schema';
	import UnitRows from './UnitRows.svelte';

	interface Props {
		open?: boolean;
		mode: 'add' | 'edit' | 'mark';
		initial: PropertyForm;
		/** Mark-as-owned only: read-only lines about the saved deal. */
		notices?: DealNotices & { dealName: string };
		/** Mark-as-owned only: name of a live property already carrying this deal id. */
		duplicateName?: string;
		/** Saved entered figures, so the date chip changes only when the figure does (D-11). */
		previous?: { valueEstimate: EnteredAmount | null; loanBalance: EnteredAmount | null };
		/** Local calendar day, YYYY-MM-DD. */
		today: string;
		onsave: (input: PortfolioCreateInput) => Promise<void>;
		/** Discard, Escape or the close button. Not called after a successful save. */
		onclose: () => void;
	}

	let {
		open = $bindable(false),
		mode,
		initial,
		notices,
		duplicateName,
		previous,
		today,
		onsave,
		onclose
	}: Props = $props();

	const uid = $props.id();
	const clone = (f: PropertyForm): PropertyForm => structuredClone($state.snapshot(f));

	let form = $state<PropertyForm>(untrack(() => clone(initial)));
	let errors = $state<Record<string, string>>({});
	let expenseErrors = $state<FormValidation['expenseErrors']>({});
	let errorCount = $state(0);
	let saveFailed = $state(false);
	let pending = $state(false);
	let summaryEl = $state<HTMLElement | null>(null);

	// Reset every field each time the dialog opens (the QuickAddDialog pattern).
	$effect(() => {
		if (!open) return;
		untrack(() => {
			form = clone(initial);
			errors = {};
			expenseErrors = {};
			errorCount = 0;
			saveFailed = false;
			pending = false;
		});
	});

	const title = $derived(
		mode === 'add'
			? c.TITLE_ADD
			: mode === 'edit'
				? c.titleEdit(initial.name.trim() || initial.address.trim() || 'property')
				: c.titleMark(notices?.dealName ?? initial.name)
	);
	const description = $derived(
		mode === 'add' ? c.DESC_ADD : mode === 'edit' ? c.DESC_EDIT : c.DESC_MARK
	);

	// Live inputs for the reused ExpenseLines: percent lines and its footer total work from rent on
	// occupied units. Unparseable entries count as $0 or are skipped; Save reports them.
	const analysis = $derived(liveAnalysis(form));

	const balanceChip = $derived(enteredChip(previous?.loanBalance ?? null, form.balance, today));
	const valueChip = $derived(enteredChip(previous?.valueEstimate ?? null, form.value, today));

	function validateOne(id: string) {
		const v = validatePropertyForm($state.snapshot(form));
		const next = { ...errors };
		if (v.errors[id]) next[id] = v.errors[id];
		else delete next[id];
		errors = next;
	}

	function validateExpense(key: FieldKey) {
		const v = validatePropertyForm($state.snapshot(form));
		const next = { ...expenseErrors };
		if (v.expenseErrors[key]) next[key] = v.expenseErrors[key];
		else delete next[key];
		expenseErrors = next;
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (pending) return;
		const v = validatePropertyForm($state.snapshot(form));
		errors = v.errors;
		expenseErrors = v.expenseErrors;
		errorCount = v.count;
		saveFailed = false;
		if (!v.input) {
			await tick();
			(v.firstInvalid ? document.getElementById(v.firstInvalid) : summaryEl)?.focus();
			return;
		}
		pending = true;
		try {
			await onsave(v.input);
		} catch {
			saveFailed = true;
			await tick();
			summaryEl?.focus();
		} finally {
			pending = false;
		}
	}

	function discard() {
		open = false;
		onclose();
	}

	const textInput =
		'h-12 w-full min-w-0 rounded-md border bg-card px-4 text-base leading-[1.6] text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
	const labelCls = 'text-base leading-[1.6] font-semibold text-foreground';
	const headingCls = 'text-base leading-[1.6] font-semibold text-foreground';
	const contentCls =
		'content-start overflow-y-auto scroll-pb-20 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[calc(100dvh-3rem)] sm:max-w-[40rem]';
</script>

{#snippet chipFor(date: string)}
	<span class="text-label text-muted-foreground tabular-nums" data-entered>
		{c.enteredText(date)}
	</span>
{/snippet}

{#snippet balanceChipSnippet()}{#if balanceChip}{@render chipFor(balanceChip)}{/if}{/snippet}
{#snippet valueChipSnippet()}{#if valueChip}{@render chipFor(valueChip)}{/if}{/snippet}

{#snippet textError(id: string)}
	{#if errors[id]}
		<p id="{id}-error" class="flex items-center gap-1 text-label text-destructive">
			<CircleAlert class="size-4 shrink-0" aria-hidden="true" />{errors[id]}
		</p>
	{/if}
{/snippet}

<Dialog.Root
	bind:open
	onOpenChange={(v) => {
		if (!v) onclose();
	}}
>
	<Dialog.Content
		class={contentCls}
		onInteractOutside={(e) => e.preventDefault()}
		onCloseAutoFocus={(e) => e.preventDefault()}
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			document.getElementById('property-name')?.focus();
		}}
	>
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
			<Dialog.Description>{description}</Dialog.Description>
		</Dialog.Header>

		<form class="grid gap-6" novalidate onsubmit={submit}>
			{#if mode === 'mark' && notices}
				<div
					data-deal-notice
					class="grid gap-2 rounded-md border border-border bg-surface p-4 text-foreground"
				>
					{#if duplicateName}
						<p class="flex items-start gap-2 text-base leading-[1.6] font-semibold">
							<CircleAlert class="mt-1 size-4 shrink-0" aria-hidden="true" />
							{c.duplicateWarning(duplicateName)}
						</p>
					{/if}
					<p class="text-base leading-[1.6]">{c.priceLine(notices.priceCents)}</p>
					<p class="text-label text-muted-foreground">{c.PRICE_LINE_2}</p>
					{#if notices.otherIncomeCents > 0}
						<p class="text-label text-muted-foreground">
							{c.otherIncomeLine(notices.otherIncomeCents)}
						</p>
					{/if}
				</div>
			{/if}

			{#if errorCount > 0 || saveFailed}
				<p
					bind:this={summaryEl}
					role="alert"
					tabindex="-1"
					data-form-errors
					class="flex items-center gap-2 text-label text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					<CircleAlert class="size-4 shrink-0" aria-hidden="true" />
					{saveFailed ? c.SAVE_FAILED : c.formSummary(errorCount)}
				</p>
			{/if}

			<section aria-labelledby="{uid}-h-property" class="grid gap-4">
				<h3 id="{uid}-h-property" class={headingCls}>{c.PROPERTY_HEADING}</h3>
				<div class="grid gap-2">
					<label for="property-name" class={labelCls}>{c.NAME_LABEL}</label>
					<input
						id="property-name"
						type="text"
						autocomplete="off"
						bind:value={form.name}
						aria-invalid={errors['property-name'] ? 'true' : undefined}
						aria-describedby="property-name-help{errors['property-name']
							? ' property-name-error'
							: ''}"
						onblur={() => validateOne('property-name')}
						class="{textInput} {errors['property-name'] ? 'border-destructive' : 'border-input'}"
					/>
					<p id="property-name-help" class="text-label text-muted-foreground">{c.NAME_HELPER}</p>
					{@render textError('property-name')}
				</div>
				<div class="grid gap-2">
					<label for="property-address" class={labelCls}>{c.ADDRESS_LABEL}</label>
					<input
						id="property-address"
						type="text"
						autocomplete="off"
						bind:value={form.address}
						aria-invalid={errors['property-address'] ? 'true' : undefined}
						aria-describedby={errors['property-address'] ? 'property-address-error' : undefined}
						onblur={() => validateOne('property-address')}
						class="{textInput} {errors['property-address'] ? 'border-destructive' : 'border-input'}"
					/>
					{@render textError('property-address')}
				</div>
			</section>

			<section aria-labelledby="{uid}-h-units" class="grid gap-4">
				<h3 id="{uid}-h-units" class={headingCls}>{c.UNITS_HEADING}</h3>
				<UnitRows bind:units={form.units} {errors} onvalidate={validateOne} />
				{@render textError('property-units')}
			</section>

			<section aria-labelledby="{uid}-h-expenses" class="grid gap-4">
				<h3 id="{uid}-h-expenses" class={headingCls}>{c.EXPENSES_HEADING}</h3>
				<p class="text-label text-muted-foreground">{c.EXPENSES_HELPER}</p>
				<ExpenseLines
					bind:form={form.expenses}
					{analysis}
					rentCents={analysis.gsiMonthly}
					errors={expenseErrors}
					onvalidate={validateExpense}
					idPrefix={EXPENSE_ID_PREFIX}
				/>
			</section>

			<section aria-labelledby="{uid}-h-loan" class="grid gap-4">
				<h3 id="{uid}-h-loan" class={headingCls}>{c.LOAN_HEADING}</h3>
				<MoneyInput
					id="property-payment"
					label={c.PAYMENT_LABEL}
					helper={c.PAYMENT_HELPER}
					bind:value={form.payment}
					error={errors['property-payment'] ?? null}
					onvalidate={() => validateOne('property-payment')}
				/>
				<MoneyInput
					id="property-balance"
					label={c.BALANCE_LABEL}
					helper={c.BALANCE_HELPER}
					bind:value={form.balance}
					error={errors['property-balance'] ?? null}
					chip={balanceChip ? balanceChipSnippet : undefined}
					onvalidate={() => validateOne('property-balance')}
				/>
				<MoneyInput
					id="property-value"
					label={c.VALUE_LABEL}
					helper={c.VALUE_HELPER}
					bind:value={form.value}
					error={errors['property-value'] ?? null}
					chip={valueChip ? valueChipSnippet : undefined}
					onvalidate={() => validateOne('property-value')}
				/>
			</section>

			<section aria-labelledby="{uid}-h-notes" class="grid gap-4">
				<h3 id="{uid}-h-notes" class={headingCls}>{c.NOTES_HEADING}</h3>
				<div class="grid gap-2">
					<label for="property-notes" class={labelCls}>{c.NOTES_LABEL}</label>
					<Textarea
						id="property-notes"
						bind:value={form.notes}
						class="min-h-32"
						aria-invalid={errors['property-notes'] ? 'true' : undefined}
						aria-describedby="property-notes-help{errors['property-notes']
							? ' property-notes-error'
							: ''}"
						onblur={() => validateOne('property-notes')}
					/>
					<p id="property-notes-help" class="text-label text-muted-foreground">
						{c.NOTES_HELPER}
					</p>
					{@render textError('property-notes')}
				</div>
			</section>

			<div
				class="sticky bottom-0 -mx-6 flex flex-wrap justify-end gap-2 border-t border-border bg-popover px-6 py-4"
			>
				<Button type="button" variant="outline" class="h-12" onclick={discard}>
					{c.DISCARD}
				</Button>
				<Button type="submit" class="h-12" aria-disabled={pending ? 'true' : undefined}>
					{pending ? c.SAVING : mode === 'edit' ? c.SAVE_EDIT : c.SAVE_ADD}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
