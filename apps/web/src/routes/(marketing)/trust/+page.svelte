<script lang="ts">
	// /trust/: statements backed by repo files, and every place the browser sends data.
	import { resolve } from '$app/paths';
	import ExternalLink from '#lib/components/legal/ExternalLink.svelte';
	import SeoHead from '#lib/seo/SeoHead.svelte';
	import { ANALYTICS } from '#lib/site.ts';
	import {
		ANALYTICS_ROW,
		CLAIMS,
		DESTINATIONS,
		HUD_FILE_ROW,
		REPO_BLOB
	} from '#lib/content/trust/claims.ts';

	const base = [...DESTINATIONS, HUD_FILE_ROW];
	const rows = ANALYTICS.host ? [...base, ANALYTICS_ROW(ANALYTICS.host)] : base;
	const th = 'p-4 text-left text-label font-semibold';
	const td = 'border-t border-border p-4 align-top text-body';
</script>

<SeoHead
	title="What Tran never does: Tran Real Estate Tools"
	description="What Tran never does, how each statement is checked, and exactly what leaves your browser, with steps to see it yourself."
	ogImage="default"
/>

<article class="trust mx-auto max-w-page px-6 py-12 md:px-8 md:py-16">
	<div class="max-w-reading">
		<h1 class="font-display text-display font-semibold">What Tran never does</h1>
		<p class="mt-4 text-label font-semibold text-muted-foreground">Last updated: 9 December 2026</p>
		<p class="mt-4 text-muted-foreground">
			This page explains, in plain language, how Tran Real Estate Tools works. It is not legal
			advice.
		</p>
		<p>
			Each statement below is backed by a test or an automated check in the public repository.
			Follow a link under a statement to read a file that checks it. If one of those files stops
			existing, a test fails in CI.
		</p>

		<h2>What we do not do, and how that is checked</h2>
	</div>
	<ul class="mt-4 grid max-w-reading gap-4">
		{#each CLAIMS as c (c.statement)}
			<li class="rounded-lg border border-border bg-card p-4 sm:p-6">
				<p class="font-semibold">{c.statement}</p>
				<p>{c.context}</p>
				{#each c.evidence as path (path)}
					<p class="inline-flex min-h-11 items-center">
						<span>How this is checked:&nbsp;</span>
						<ExternalLink href={REPO_BLOB + path}>{path}</ExternalLink>
					</p>
				{/each}
			</li>
		{/each}
	</ul>

	<div class="max-w-reading">
		<h2>What leaves your browser</h2>
		<p>
			Tran Real Estate Tools has no server of its own for your searches or drafts. Your browser
			loads the pages and their files from this site's own address. Apart from that, the hosts below
			are the only ones the pages' content security policy lets your browser contact, and a test
			compares this table with that list. Each row says what triggers the request.
		</p>
	</div>

	<table class="mt-4 hidden w-full border-collapse md:table">
		<caption class="sr-only">
			Destinations your browser can contact, what is sent, and when
		</caption>
		<thead class="bg-surface">
			<tr>
				<th scope="col" class={th}>Destination</th>
				<th scope="col" class={th}>What is sent</th>
				<th scope="col" class={th}>When</th>
				<th scope="col" class={th}>See it yourself</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as r (r.host)}
				<tr>
					<th scope="row" class="{td} text-left font-semibold [overflow-wrap:anywhere]">
						{r.host}<br /><span class="font-normal">{r.who}</span>
					</th>
					<td class={td}>{r.sent}</td>
					<td class={td}>{r.when}</td>
					<td class={td}>{r.seeIt}</td>
				</tr>
			{/each}
		</tbody>
	</table>

	<ul class="mt-4 grid max-w-reading gap-4 md:hidden">
		{#each rows as r (r.host)}
			<li class="rounded-lg border border-border bg-card p-4">
				<p class="font-semibold [overflow-wrap:anywhere]">{r.host} ({r.who})</p>
				<dl class="mt-2 grid gap-2">
					<div>
						<dt class="text-label font-semibold text-muted-foreground">What is sent</dt>
						<dd>{r.sent}</dd>
					</div>
					<div>
						<dt class="text-label font-semibold text-muted-foreground">When</dt>
						<dd>{r.when}</dd>
					</div>
					<div>
						<dt class="text-label font-semibold text-muted-foreground">See it yourself</dt>
						<dd>{r.seeIt}</dd>
					</div>
				</dl>
			</li>
		{/each}
	</ul>

	<div class="max-w-reading">
		{#if !ANALYTICS.host}
			<p>This site has no analytics switched on at the moment.</p>
		{/if}
		<p>
			Links you click, such as GitHub, open that site in a new page load. They are not requests Tran
			sends.
		</p>

		<h2>How to check this yourself</h2>
		<ol>
			<li>
				Open your browser's developer tools (F12, or Ctrl+Shift+I; on a Mac, Cmd+Option+I) and
				choose the Network tab.
			</li>
			<li>
				Reload the page, then do the action you want to check, such as pressing Check copy on the
				Fair Housing checker.
			</li>
			<li>
				Each request lists the address it went to. Compare it with the table above. The checker page
				should show no new request after the page has loaded.
			</li>
			<li>
				To read the checks behind each statement, follow its "How this is checked" link. The
				repository is public.
			</li>
		</ol>
		<p>
			Read the <a href={resolve('legal/privacy/')}>privacy policy</a>, the
			<a href={resolve('legal/fair-housing/')}>Fair Housing statement</a> or the
			<a href={resolve('extension/')}>extension install page</a>.
		</p>
	</div>
</article>

<style>
	.trust :global(h2) {
		margin-top: 48px;
		font-family: var(--font-display);
		font-size: 1.5rem;
		line-height: 1.25;
		font-weight: 600;
		letter-spacing: -0.005em;
	}
	.trust :global(p),
	.trust :global(ol) {
		margin-top: 16px;
	}
	.trust :global(ol) {
		list-style: decimal;
		padding-left: 24px;
	}
	.trust :global(ol li + li) {
		margin-top: 12px;
	}
	.trust :global(a) {
		color: var(--color-primary);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 3px;
		overflow-wrap: anywhere;
	}
	@media (hover: hover) {
		.trust :global(a:hover) {
			color: var(--color-primary-hover);
			text-decoration-thickness: 2px;
		}
	}
</style>
