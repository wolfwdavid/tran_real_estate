<script lang="ts">
	import { asset } from '$app/paths';
	import { EXTENSION_VERSION } from '#lib/build-info.ts';
	import LegalPage from '#lib/components/legal/LegalPage.svelte';
	import ToolIcon from '#lib/components/tools/ToolIcon.svelte';
	import {
		BEHAVIOUR,
		checksumCommands,
		NOT_AFFILIATED,
		PAGE,
		PERMISSIONS,
		RELEASES_URL,
		SHOTS,
		STEPS,
		SUMS_NAME,
		UPDATING_STEPS,
		zipName
	} from '#lib/content/extension/install.ts';

	const cta =
		'inline-flex min-h-12 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-md px-6 text-body font-semibold transition-colors duration-150 ease-out motion-safe:active:translate-y-px bg-primary text-primary-foreground hover:bg-primary-hover';
	const commands = checksumCommands(EXTENSION_VERSION);
	const browsers = [
		{ id: 'chrome', heading: PAGE.jumpChrome },
		{ id: 'edge', heading: PAGE.jumpEdge }
	] as const;
</script>

<LegalPage
	title={PAGE.h1}
	docTitle={PAGE.docTitle}
	description={PAGE.description}
	updated="9 December 2026"
>
	<p>{PAGE.lead}</p>
	<p class="text-label font-semibold text-muted-foreground">Version {EXTENSION_VERSION}</p>
	<p class="mt-1! text-label text-muted-foreground">{NOT_AFFILIATED}</p>
	<p>
		<a href="#chrome" class="inline-flex min-h-11 items-center">{PAGE.jumpChrome}</a>
		<a href="#edge" class="ml-4 inline-flex min-h-11 items-center">{PAGE.jumpEdge}</a>
	</p>

	<h2>{PAGE.downloadHeading}</h2>
	<p>
		Open the releases page and download two files from the newest release listed there: the zip,
		named like {zipName(EXTENSION_VERSION)}, and {SUMS_NAME}. The same zip works in Chrome and Edge.
	</p>
	<p>
		This page was built from version {EXTENSION_VERSION} of the extension. If the newest release on the
		list has a different version number, use its file name in the commands below.
	</p>
	<p>
		<a href={RELEASES_URL} rel="external" class={cta}>
			{PAGE.cta}<ToolIcon name="arrow-right" size={16} />
		</a>
	</p>

	<h2>{PAGE.checkHeading}</h2>
	<p>{PAGE.checkBody} {SUMS_NAME}.</p>
	{#each commands as c (c.label)}
		<p class="text-label font-semibold">{c.label}</p>
		<code
			class="mt-2 block rounded-md bg-surface p-3 font-mono text-label [overflow-wrap:anywhere] whitespace-pre-wrap"
		>
			{c.command}
		</code>
	{/each}
	<p>{PAGE.checkMismatch}</p>

	{#each browsers as b (b.id)}
		<h2 id={b.id}>{b.heading}</h2>
		<ol>
			{#each STEPS[b.id] as step (step.text)}
				<li>
					{step.text}
					{#if step.code}<code class="font-mono text-label">{step.code}</code> {step.after}{/if}
					{#if step.shot !== undefined}
						{@const shot = SHOTS[b.id][step.shot]}
						<figure class="mt-4">
							<img
								src={asset(`extension-install/${shot.file}`)}
								alt={shot.alt}
								width={shot.width}
								height={shot.height}
								class="h-auto w-full rounded-md border border-border"
								style:max-width="{shot.width}px"
								loading="lazy"
								decoding="async"
							/>
							<figcaption class="mt-2 text-label text-muted-foreground">{shot.caption}</figcaption>
						</figure>
					{/if}
				</li>
			{/each}
		</ol>
	{/each}
	<p>{PAGE.managed}</p>

	<h2>{PAGE.updatingHeading}</h2>
	<p>{PAGE.updatingLead}</p>
	<ol>
		{#each UPDATING_STEPS as s (s)}
			<li>{s}</li>
		{/each}
	</ol>

	<h2>{PAGE.needsHeading}</h2>
	<ul>
		{#each BEHAVIOUR as b (b)}
			<li>{b}</li>
		{/each}
	</ul>
	<h3>{PAGE.permissionsHeading}</h3>
	<ul>
		{#each PERMISSIONS as p (p.name)}
			<li><code class="font-mono text-label">{p.name}</code>: {p.text}</li>
		{/each}
	</ul>
	<p>{PAGE.network}</p>
	<aside
		class="mt-8 flex gap-3 rounded-lg border-l-4 border-secondary bg-secondary-surface p-4 sm:p-6"
	>
		<ToolIcon name="info" size={20} class="mt-0.5 shrink-0 text-secondary" />
		<p class="mt-0! font-semibold">{NOT_AFFILIATED}</p>
	</aside>
</LegalPage>
