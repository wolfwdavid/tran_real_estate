<script lang="ts">
	// The checker island (22-UI-SPEC "Page 1"), lazy-imported from the page's onMount (D-17).
	// Everything runs in memory on a button press (D-01): no request, no storage, no URL write, no
	// raw HTML injection. Core modules are imported by path so suite.ts test data stays out of the chunk.
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import Info from '@lucide/svelte/icons/info';
	import OctagonAlert from '@lucide/svelte/icons/octagon-alert';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { checkFairHousing } from '@tran/core/fair-housing/check';
	import { segmentText } from '@tran/core/fair-housing/segment';
	import { CATEGORY_LABELS, STATE_SCOPE_NOTE, type Finding } from '@tran/core/fair-housing/types';
	import { EXAMPLE_AD } from '@tran/core/fair-housing/example';
	import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from '@tran/core/fair-housing/version';
	import {
		CHECKER as C,
		SEVERITY_LABEL,
		SEVERITY_PREFIX,
		STATUS,
		checkedAgainst,
		zeroBody
	} from '#lib/content/tools/fair-housing-checker.ts';

	const MAX_CHARS = 5000;

	let text = $state('');
	let checkedText = $state('');
	let findings = $state<Finding[] | null>(null);
	let message = $state('');
	let isError = $state(false);
	let textarea = $state<HTMLTextAreaElement>();
	let resultsHeading = $state<HTMLElement>();

	const segments = $derived(findings ? segmentText(checkedText, findings) : []);

	// Class strings copied from lib/ai/ui/FairHousingText.svelte (marks here are not interactive).
	const MARK = {
		block:
			'bg-accent-surface text-foreground underline decoration-2 decoration-solid decoration-destructive underline-offset-[3px] [box-decoration-break:clone]',
		warn: 'bg-surface text-foreground underline decoration-2 decoration-dashed decoration-foreground underline-offset-[3px] [box-decoration-break:clone]'
	} as const;
	const ICON = {
		block: 'mr-0.5 inline-block align-[-0.125em] text-destructive',
		warn: 'mr-0.5 inline-block align-[-0.125em] text-foreground'
	} as const;

	const btn =
		'inline-flex min-h-12 w-full cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-md px-6 text-body font-semibold transition-colors duration-150 ease-out motion-safe:active:translate-y-px sm:w-auto';

	// Clear then set on the next tick so an unchanged result is announced again.
	async function announce(msg: string, error: boolean) {
		message = '';
		await tick();
		isError = error;
		message = msg;
	}

	async function check() {
		if (!text.trim()) {
			findings = null;
			await announce(STATUS.empty, true);
			textarea?.focus();
			return;
		}
		const found = checkFairHousing(text);
		checkedText = text;
		findings = found;
		await announce(
			found.length === 0
				? STATUS.none
				: found.length === 1
					? STATUS.one
					: STATUS.many(found.length),
			false
		);
		await tick();
		resultsHeading?.scrollIntoView({ block: 'nearest' });
	}

	async function fillExample() {
		text = EXAMPLE_AD;
		findings = null;
		message = '';
		isError = false;
		// Writing the value moves the caret to the end, so place it after the DOM has the new text.
		await tick();
		textarea?.focus();
		textarea?.setSelectionRange(0, 0);
	}

	function onInput() {
		findings = null;
		message = '';
		isError = false;
	}
</script>

<div data-fh-checker class="space-y-12 md:space-y-16">
	<section aria-labelledby="checker-heading" class="space-y-4">
		<div class="space-y-4 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6">
			<h2 id="checker-heading" class="font-display text-heading font-semibold">{C.cardHeading}</h2>
			<div class="space-y-2">
				<label for="fh-text" class="block text-body font-semibold">{C.label}</label>
				<textarea
					id="fh-text"
					bind:this={textarea}
					bind:value={text}
					oninput={onInput}
					maxlength={MAX_CHARS}
					autocomplete="off"
					spellcheck="true"
					placeholder={C.placeholder}
					aria-invalid={isError ? 'true' : undefined}
					aria-describedby={isError ? 'fh-helper fh-status' : 'fh-helper'}
					class="block min-h-40 w-full min-w-0 resize-y rounded-md border border-input bg-card p-4 text-body text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-destructive"
				></textarea>
				<p id="fh-helper" class="text-label text-muted-foreground">{C.helper}</p>
			</div>
			<div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
				<button
					type="button"
					onclick={check}
					class="{btn} bg-primary text-primary-foreground hover:bg-primary-hover"
				>
					{C.check}
				</button>
				<button
					type="button"
					onclick={fillExample}
					class="{btn} border border-border-strong text-foreground hover:bg-surface"
				>
					{C.example}
				</button>
			</div>
		</div>
	</section>

	<section aria-labelledby="results-heading" class="space-y-4">
		<h2
			id="results-heading"
			bind:this={resultsHeading}
			class="font-display text-heading font-semibold"
		>
			{C.resultsHeading}
		</h2>
		<p
			id="fh-status"
			role="status"
			aria-atomic="true"
			class="flex min-h-6 items-center gap-2 text-body font-semibold {isError
				? 'text-destructive'
				: 'text-foreground'}"
		>
			{#if message}
				{#if isError}<TriangleAlert
						size={16}
						aria-hidden="true"
						class="shrink-0"
					/>{:else if findings && findings.length === 0}<Info
						size={16}
						aria-hidden="true"
						class="shrink-0"
					/>{/if}<span>{message}</span>
			{/if}
		</p>

		{#if findings === null}
			<div class="space-y-2 rounded-lg border border-border bg-surface p-6">
				<p class="text-body font-semibold">{C.emptyTitle}</p>
				<p class="text-body text-muted-foreground">{C.emptyBody}</p>
			</div>
		{:else if findings.length === 0}
			<div class="rounded-lg border border-border bg-surface p-6">
				<p class="text-body">
					{zeroBody(LEXICON_ENTRY_COUNT)}
					<a href={resolve('legal/fair-housing/')} class="text-primary underline">
						{C.disclaimerLink}
					</a> for more.
				</p>
			</div>
			<p class="text-label text-muted-foreground">
				{checkedAgainst(LEXICON_ENTRY_COUNT, LEXICON_VERSION)}
			</p>
		{:else}
			<p class="max-w-reading text-body">{C.explainer}</p>
			<div class="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
				<div class="space-y-4 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6">
					<h3 class="text-body font-semibold">{C.markedHeading}</h3>
					<p class="text-body [overflow-wrap:anywhere] whitespace-pre-wrap">
						{#each segments as seg, i (i)}{#if seg.kind === 'text'}{seg.value}{:else}<mark
									class={MARK[seg.finding.severity]}
								>
									{#if seg.finding.severity === 'block'}<OctagonAlert
											size={16}
											aria-hidden="true"
											class={ICON.block}
										/>{:else}<TriangleAlert
											size={16}
											aria-hidden="true"
											class={ICON.warn}
										/>{/if}<span class="sr-only">{SEVERITY_PREFIX[seg.finding.severity]}</span>{seg
										.finding.phrase}
								</mark>{/if}{/each}
					</p>
				</div>
				<div class="space-y-4">
					<h3 class="text-body font-semibold">{C.listHeading}</h3>
					<ol class="grid gap-4">
						{#each findings as f (f.id)}
							<li class="space-y-4 rounded-lg border border-border bg-card p-4">
								<p class="text-body font-semibold [overflow-wrap:anywhere]">“{f.phrase}”</p>
								{#each f.members as m (m.entryId + m.start)}
									<div class="space-y-2">
										<p class="flex items-center gap-1 text-label font-semibold">
											{#if m.severity === 'block'}<OctagonAlert
													size={16}
													aria-hidden="true"
													class="text-destructive"
												/>{:else}<TriangleAlert size={16} aria-hidden="true" />{/if}
											{SEVERITY_LABEL[m.severity]}
										</p>
										<p class="text-label text-muted-foreground">
											{CATEGORY_LABELS[m.category as keyof typeof CATEGORY_LABELS] ??
												m.categoryLabel}
										</p>
										<p class="text-label font-semibold">{C.why}</p>
										<p class="text-body">{m.explanation}</p>
										<p class="text-label font-semibold">{C.suggested}</p>
										<p class="text-body">{m.alternative || C.removePhrase}</p>
										{#if m.scope === 'state'}
											<p class="text-label text-muted-foreground">{STATE_SCOPE_NOTE}</p>
										{/if}
									</div>
								{/each}
							</li>
						{/each}
					</ol>
				</div>
			</div>
			<p class="text-label text-muted-foreground">
				{checkedAgainst(LEXICON_ENTRY_COUNT, LEXICON_VERSION)}
			</p>
		{/if}
	</section>
</div>
