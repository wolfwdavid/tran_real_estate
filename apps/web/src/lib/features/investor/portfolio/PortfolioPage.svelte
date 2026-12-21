<script lang="ts">
	// /investor/portfolio/ page body (INV-10..13). Reads Dexie through a liveQuery, picks real versus
	// sample rows with pickVisible (D-23: samples are never written), and wires add, edit, Mark as
	// owned (?from=<dealId>, read in onMount, D-13), remove with inline Undo (D-28). Zero network
	// calls (D-18): no network access of any kind.
	import { onMount, tick } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Printer from '@lucide/svelte/icons/printer';
	import { buttonVariants } from '#lib/components/ui/button/index.js';
	import { useModeSource } from '../data/investor-port';
	import { announce, Button } from '#lib/features/shared/data/platform-ui.ts';
	import { getDeal } from '../deals/dealsRepo';
	import SensitivityUndo from '../analyzer/SensitivityUndo.svelte';
	import * as c from './copy';
	import { localToday } from './dates';
	import { ownedDealIds } from './owned';
	import {
		emptyPropertyForm,
		formFromDeal,
		formFromRecord,
		type DealNotices,
		type PortfolioCreateInput,
		type PropertyForm
	} from './portfolio-form';
	import { pickVisible } from './portfolio-view';
	import PortfolioView from './PortfolioView.svelte';
	import {
		createProperty,
		listProperties,
		portfolioLive,
		removeProperty,
		restoreProperty,
		updateProperty
	} from './portfolioRepo';
	import PropertyDialog from './PropertyDialog.svelte';
	import type { PortfolioRecord } from './schema';

	const modeSource = useModeSource();
	const live = portfolioLive();

	// Null until onMount (SSR and prerender show only the loading line, no empty-state flash), then
	// refreshed when the tab turns visible again and when a dialog opens, so a tab left open past
	// midnight does not keep yesterday's lease view or entered-on chip. No timers.
	let today = $state<string | null>(null);
	const refreshToday = (): void => {
		today = localToday();
	};
	const visible = $derived(
		today === null
			? ({ state: 'loading' } as const)
			: pickVisible({
					real: live.current,
					modeSource: modeSource(),
					today
				})
	);

	const newId = () => crypto.randomUUID();

	type Session = {
		mode: 'add' | 'edit' | 'mark';
		editId?: string;
		opener: 'add' | 'card' | 'page';
	};
	let session = $state<Session | null>(null);
	let open = $state(false);
	let initial = $state<PropertyForm>(emptyPropertyForm(newId));
	let notices = $state<(DealNotices & { dealName: string }) | undefined>();
	let duplicateName = $state<string | undefined>();
	let previous = $state<
		| {
				valueEstimate: PortfolioRecord['valueEstimate'];
				loanBalance: PortfolioRecord['loanBalance'];
		  }
		| undefined
	>();
	let fromMissing = $state(false);
	let h1El = $state<HTMLElement | null>(null);
	let addBtnEl = $state<HTMLElement | null>(null);
	let emptyHeadingEl = $state<HTMLElement | null>(null);
	// `prior` sits in $state, so Undo passes a snapshot: IndexedDB cannot clone a Svelte proxy.
	let undo = $state<{
		prior: PortfolioRecord;
		name: string;
		message: string;
		restorable: boolean;
	} | null>(null);

	const heading = (id: string) => document.getElementById(`property-${id}-name`);

	// Focus after a change that adds or removes a card (the DealsList pending-focus pattern): wait
	// until the live list shows the change and the DOM has settled, so the dialog teardown or the
	// card's own unmount cannot take focus back.
	let pending = $state<{
		ready: (list: readonly PortfolioRecord[]) => boolean;
		target: () => HTMLElement | null;
	} | null>(null);

	$effect(() => {
		const list = live.current;
		const p = pending;
		if (!p || list === undefined || !p.ready(list)) return;
		pending = null;
		void tick().then(() => p.target()?.focus());
	});

	const undoLine = () => document.getElementById('portfolio-undo');

	function openAdd(): void {
		refreshToday();
		initial = emptyPropertyForm(newId);
		notices = duplicateName = previous = undefined;
		session = { mode: 'add', opener: 'add' };
		open = true;
	}

	function openEdit(id: string): void {
		const r = live.current?.find((p) => p.id === id);
		if (!r) return;
		refreshToday();
		initial = formFromRecord(r);
		notices = duplicateName = undefined;
		previous = { valueEstimate: r.valueEstimate, loanBalance: r.loanBalance };
		session = { mode: 'edit', editId: id, opener: 'card' };
		open = true;
	}

	/** Strip ?from= once its dialog is done, through the router (never raw history). */
	function stripFrom(): void {
		if (new URLSearchParams(location.search).has('from')) {
			replaceState(resolve('investor/portfolio/'), {});
		}
	}

	/** Dialog finished without a save (Escape, close button, Discard changes). */
	async function onclose(): Promise<void> {
		const s = session;
		if (!s) return;
		session = null;
		stripFrom();
		await tick();
		if (s.opener === 'add') addBtnEl?.focus();
		else if (s.opener === 'card' && s.editId) heading(s.editId)?.focus();
		else h1El?.focus();
	}

	async function onsave(input: PortfolioCreateInput): Promise<void> {
		const s = session;
		if (!s) return;
		const rec =
			s.mode === 'edit' && s.editId
				? await updateProperty(s.editId, input)
				: await createProperty(input);
		session = null;
		undo = null;
		open = false;
		stripFrom();
		pending = { ready: (list) => list.some((p) => p.id === rec.id), target: () => heading(rec.id) };
		announce(
			s.mode === 'edit'
				? c.savedChanges(rec.name)
				: s.mode === 'mark'
					? c.addedFromDeal(rec.name)
					: c.addedName(rec.name)
		);
	}

	async function onremove(id: string): Promise<void> {
		const prior = await removeProperty(id);
		if (!prior) return;
		undo = { prior, name: prior.name, message: c.removedLine(prior.name), restorable: true };
		announce(c.removedLine(prior.name));
		pending = { ready: (list) => !list.some((p) => p.id === id), target: undoLine };
	}

	async function onundo(): Promise<void> {
		const u = undo;
		if (!u) return;
		try {
			const rec = await restoreProperty($state.snapshot(u.prior));
			undo = { ...u, message: c.restoredLine(u.name), restorable: false };
			announce(c.restoredLine(u.name));
			pending = {
				ready: (list) => list.some((p) => p.id === rec.id),
				target: () => heading(rec.id)
			};
		} catch {
			undo = { ...u, message: c.restoreFailed(u.name), restorable: false };
			announce(c.restoreFailed(u.name));
		}
	}

	function removeFailed(): void {
		announce(c.REMOVE_FAILED);
	}

	onMount(() => {
		refreshToday();
		const from = new URLSearchParams(location.search).get('from');
		if (!from) return;
		void (async () => {
			const deal = await getDeal(from).catch(() => null);
			if (!deal) {
				fromMissing = true;
				stripFrom();
				return;
			}
			const made = formFromDeal(deal, newId);
			initial = made.form;
			notices = { ...made.notices, dealName: deal.name };
			previous = undefined;
			const rows = await listProperties();
			duplicateName = ownedDealIds(rows).has(from)
				? rows.find((p) => p.sourceDealId === from)?.name
				: undefined;
			session = { mode: 'mark', opener: 'page' };
			refreshToday();
			open = true;
		})();
	});
</script>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible' && today !== null) refreshToday();
	}}
/>

<div class="max-w-reading">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<h1
			bind:this={h1El}
			tabindex="-1"
			class="font-display text-display font-semibold focus:outline-none"
		>
			{c.PAGE_TITLE}
		</h1>
		{#if visible.state !== 'loading'}
			<div class="flex flex-wrap gap-2">
				<Button data-add-property onclick={openAdd} bind:ref={addBtnEl}>{c.ADD_PROPERTY}</Button>
				{#if visible.state === 'real' || visible.state === 'sample'}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- href is built from resolve() -->
					<a
						data-print-summary
						href="{resolve('print/portfolio/')}{visible.state === 'sample' ? '?sample=1' : ''}"
						class={buttonVariants({ variant: 'outline' }) + ' gap-2'}
					>
						<Printer class="size-4" aria-hidden="true" />
						Print summary
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
			</div>
		{/if}
	</div>
	<p class="mt-2 text-base leading-[1.6] text-foreground">{c.PAGE_LEAD}</p>
	{#if fromMissing}
		<p data-from-missing class="mt-4 text-label text-foreground">{c.DEAL_NOT_FOUND}</p>
	{/if}
</div>

{#if undo}
	<div class="mt-4">
		<SensitivityUndo
			id="portfolio-undo"
			message={undo.message}
			onundo={undo.restorable ? onundo : undefined}
		/>
	</div>
{/if}

{#if visible.state === 'loading'}
	<p class="mt-4 text-label text-muted-foreground">{c.PAGE_LOADING}</p>
{:else if today !== null}
	<PortfolioView
		properties={visible.state === 'empty' ? [] : visible.properties}
		sample={visible.state === 'sample'}
		{today}
		onadd={openAdd}
		onedit={openEdit}
		{onremove}
		ondeletefailed={removeFailed}
		bind:emptyHeadingEl
	/>
	<PropertyDialog
		bind:open
		mode={session?.mode ?? 'add'}
		{initial}
		{notices}
		{duplicateName}
		{previous}
		{today}
		{onsave}
		{onclose}
	/>
{/if}
