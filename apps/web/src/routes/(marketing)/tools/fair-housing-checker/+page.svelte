<script lang="ts">
	// Prerendered shell for the Fair Housing copy checker (22-UI-SPEC "Page 1"). The checker itself
	// is a lazy island imported once from onMount (D-17); the version and count come from the tiny
	// version module so this page never pulls the lexicon.
	import { onMount, type Component } from 'svelte';
	import { resolve } from '$app/paths';
	import Breadcrumb from '#lib/components/tools/Breadcrumb.svelte';
	import ToolIcon from '#lib/components/tools/ToolIcon.svelte';
	import SeoHead from '#lib/seo/SeoHead.svelte';
	import { faqPage, webApplication } from '#lib/seo/jsonld.ts';
	import { SITE_URL } from '#lib/site.ts';
	import { SHARED_TOOL_COPY as S } from '#lib/content/tools/shared.ts';
	import {
		CHECKER as C,
		STATUS,
		checkerFaq,
		scopeParagraphs
	} from '#lib/content/tools/fair-housing-checker.ts';
	import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from '@tran/core/fair-housing/version';

	const faq = checkerFaq(LEXICON_ENTRY_COUNT);
	const paragraphs = scopeParagraphs(LEXICON_ENTRY_COUNT);

	let Island = $state<Component | null>(null);
	let failed = $state(false);

	onMount(() => {
		import('#lib/components/tools/FairHousingChecker.svelte')
			.then((m) => (Island = m.default))
			.catch(() => (failed = true));
	});
</script>

<SeoHead
	title={C.docTitle}
	description={C.description}
	ogImage="default"
	ogAlt={C.ogAlt}
	jsonLd={[
		webApplication({
			name: C.h1,
			description: C.description,
			url: SITE_URL + '/tools/fair-housing-checker/'
		}),
		faqPage(faq)
	]}
/>

<div class="mx-auto max-w-page space-y-12 px-6 md:space-y-16 md:px-8">
	<Breadcrumb current={C.name} />

	<header class="space-y-4">
		<p class="text-label font-semibold tracking-[0.06em] text-secondary uppercase">
			{S.eyebrow}
		</p>
		<h1 class="font-display text-display font-semibold [text-wrap:balance]">{C.h1}</h1>
		<p class="max-w-reading text-body">{C.lead}</p>
		<p class="flex gap-1 text-label text-muted-foreground">
			<ToolIcon name="server-off" size={16} class="mt-0.5 shrink-0" />
			<span>{C.privacy}</span>
		</p>
	</header>

	{#if Island}
		<Island />
	{:else if failed}
		<div
			role="alert"
			class="space-y-2 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
		>
			<p class="text-body font-semibold text-destructive">{STATUS.failedTitle}</p>
			<p class="text-body">{STATUS.failedBody}</p>
		</div>
	{:else}
		<section
			aria-labelledby="checker-heading"
			class="min-h-[28rem] space-y-4 rounded-lg border border-border bg-card p-4 shadow-card sm:p-6"
		>
			<h2 id="checker-heading" class="font-display text-heading font-semibold">{C.cardHeading}</h2>
			<p class="text-body text-muted-foreground">{STATUS.loading}</p>
			<noscript><p class="text-body">{STATUS.noscript}</p></noscript>
		</section>
	{/if}

	<section aria-labelledby="scope-heading" class="max-w-reading space-y-4">
		<h2 id="scope-heading" class="font-display text-heading font-semibold">{C.scopeHeading}</h2>
		{#each paragraphs as p (p)}
			<p class="text-body">{p}</p>
		{/each}
		<dl class="space-y-2">
			<div>
				<dt class="text-label font-semibold">{C.versionTerm}</dt>
				<dd class="text-body">{LEXICON_VERSION}</dd>
			</div>
			<div>
				<dt class="text-label font-semibold">{C.countTerm}</dt>
				<dd class="text-body">{LEXICON_ENTRY_COUNT}</dd>
			</div>
		</dl>
	</section>

	<aside
		aria-labelledby="disclaimer-title"
		class="flex max-w-reading gap-3 rounded-lg border-l-4 border-secondary bg-secondary-surface p-4 sm:p-6"
	>
		<ToolIcon name="info" size={20} class="mt-0.5 shrink-0 text-secondary" />
		<div class="space-y-1">
			<p id="disclaimer-title" class="font-semibold">{C.disclaimerTitle}</p>
			<p>{C.disclaimerBody}</p>
			<p>
				<a
					href={resolve('legal/fair-housing/')}
					class="inline-flex min-h-11 items-center text-primary underline"
				>
					{C.disclaimerLink}
				</a>
			</p>
		</div>
	</aside>

	<section
		id="questions"
		aria-labelledby="questions-heading"
		class="max-w-reading space-y-6 pb-12 md:pb-16"
	>
		<h2 id="questions-heading" class="font-display text-heading font-semibold">
			{C.questionsHeading}
		</h2>
		{#each faq as item, i (item.q)}
			<div class="space-y-2">
				<h3 class="text-body font-semibold">{item.q}</h3>
				<p>
					{item.a}
					{#if i === 1}
						<a href={resolve('trust/')} class="text-primary underline underline-offset-4">
							What Tran never does
						</a>
					{/if}
				</p>
			</div>
		{/each}
	</section>
</div>
