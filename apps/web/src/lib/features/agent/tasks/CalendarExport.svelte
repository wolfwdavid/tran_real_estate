<script lang="ts">
	// Calendar file export (AGT-08, AGT-09; UI-SPEC Surfaces 4 and 5). The bulk button on the full
	// Today queue and the per-task button (through openFor) both open ONE preview dialog first;
	// nothing downloads until "Download file". One derived export feeds the event list, the file
	// text and the download, so what is shown is exactly what is saved. "Include phone and email"
	// starts unticked on every open and is never stored. Reads this browser's IndexedDB at click
	// time; no network. `siteUrl` is a prop so this file never imports the Vite-defined site module.
	import CalendarArrowDown from '@lucide/svelte/icons/calendar-arrow-down';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Download from '@lucide/svelte/icons/download';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button, announce } from '#lib/features/shared/data/platform-ui.ts';
	import { formatMonDayYear, todayLocal } from '../dates';
	import { downloadText } from '../import/csv-export';
	import { buildCalendarExport, loadExportRows } from './calendar-export';

	const EMPTY = 'There are no open tasks of yours to export yet.';
	const ERROR =
		'The calendar file could not be made. Nothing was downloaded. Reload the page and try again.';
	const HELPER =
		"Makes a file of every open task as all-day events. Your calendar app imports it. You see what is in the file before it downloads. Sample tasks aren't included.";

	let { siteUrl }: { siteUrl: string } = $props();

	const uid = $props.id();
	let open = $state(false);
	let includeDetails = $state(false);
	let rows = $state<Awaited<ReturnType<typeof loadExportRows>>>({ tasks: [], contacts: [] });
	let onlyTaskId = $state<string | undefined>(undefined);
	let exportedAt = $state('');
	let today = $state('');
	let pending = $state(false);
	let empty = $state(false);
	let failed = $state(false);
	let titleEl = $state<HTMLElement | null>(null);

	const build = (details: boolean) =>
		buildCalendarExport(rows.tasks, rows.contacts, {
			today,
			includeDetails: details,
			exportedAt,
			siteUrl,
			onlyTaskId
		});

	const result = $derived.by(() => {
		try {
			return build(includeDetails);
		} catch {
			return null;
		}
	});

	// Every open starts from the safe default; nothing about the choice is kept.
	$effect(() => {
		if (open) includeDetails = false;
	});

	async function start(taskId: string | undefined) {
		if (pending) return;
		pending = true;
		empty = false;
		failed = false;
		try {
			rows = await loadExportRows();
			onlyTaskId = taskId;
			exportedAt = new Date().toISOString();
			today = todayLocal();
			if (build(false) === null) {
				empty = true;
				announce(EMPTY);
				return;
			}
			open = true;
		} catch {
			failed = true;
			announce(ERROR);
		} finally {
			pending = false;
		}
	}

	export function openFor(taskId: string) {
		return start(taskId);
	}

	function save() {
		// The closing dialog stays clickable until its animation ends: a second press must do nothing.
		if (!open || !result) return;
		open = false;
		downloadText(result.filename, result.text, 'text/calendar;charset=utf-8');
		announce(`Downloaded ${result.filename}.`);
	}

	function toggleDetails(checked: boolean) {
		includeDetails = checked;
		announce(
			checked ? 'Phone and email added to the file.' : 'Phone and email left out of the file.'
		);
	}
</script>

<div data-calendar-export class="mt-4 flex flex-col gap-1">
	<!-- Not disabled while loading: a disabled button drops focus, and the dialog would then have nothing to return it to. start() ignores a second press. -->
	<Button
		variant="outline"
		class="h-auto min-h-11 self-start py-2 whitespace-normal"
		onclick={() => start(undefined)}
	>
		<CalendarArrowDown size={16} aria-hidden="true" />
		Download a calendar file (.ics)
	</Button>
	<p class="max-w-prose text-label text-muted-foreground">{HELPER}</p>
	{#if empty}
		<p class="text-label text-foreground" data-calendar-export-empty>{EMPTY}</p>
	{/if}
	{#if failed}
		<p class="flex items-center gap-1 text-label text-foreground" data-calendar-export-error>
			<CircleAlert size={16} class="shrink-0" aria-hidden="true" />
			{ERROR}
		</p>
	{/if}
</div>

<Dialog.Root bind:open>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-[calc(100dvh-2rem)] overflow-y-auto"
		data-calendar-preview
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			titleEl?.focus();
		}}
	>
		{#if result}
			<Dialog.Title bind:ref={titleEl} tabindex={-1}>Calendar file preview</Dialog.Title>
			<Dialog.Description class="grid gap-2 text-body">
				<span class="block">
					{result.count === 1
						? 'This file has 1 follow-up task as an all-day event.'
						: `This file has ${result.count} follow-up tasks as all-day events.`}
				</span>
				<span class="block">
					The file contains names: each event title includes the contact's name. Phone numbers and
					email addresses are left out unless you tick the box below.
				</span>
			</Dialog.Description>
			<p class="text-label [overflow-wrap:anywhere] text-muted-foreground">
				File name: {result.filename}
			</p>

			<h3 id="{uid}-events" class="text-body font-semibold text-foreground">Events in this file</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				role="region"
				aria-labelledby="{uid}-events"
				tabindex="0"
				class="max-h-64 overflow-y-auto rounded-md border border-border"
			>
				<ul>
					{#each result.events as ev (ev.uid)}
						<li class="flex flex-col gap-1 border-b border-border px-4 py-2 last:border-b-0">
							<p class="text-body font-semibold [overflow-wrap:anywhere] text-foreground">
								{ev.title}
							</p>
							<p class="text-label text-muted-foreground tabular-nums">
								<time datetime={ev.dueDate}>{formatMonDayYear(ev.dueDate)}</time>, all day
							</p>
							<p class="text-label font-semibold text-foreground">Notes</p>
							<p class="text-label [overflow-wrap:anywhere] whitespace-pre-line text-foreground">
								{ev.notes.join('\n')}
							</p>
						</li>
					{/each}
				</ul>
			</div>

			<div class="grid gap-1">
				<div class="flex min-h-11 items-center gap-3">
					<Checkbox
						id="{uid}-details"
						checked={includeDetails}
						aria-describedby="{uid}-details-help"
						onCheckedChange={toggleDetails}
					/>
					<label for="{uid}-details" class="cursor-pointer text-body text-foreground">
						Include phone and email
					</label>
				</div>
				<p id="{uid}-details-help" class="text-label text-muted-foreground">
					Adds each contact's phone number and email address to the event notes, when they have one.
					This choice is not remembered.
				</p>
			</div>

			<details data-ics-details class="min-w-0">
				<summary
					class="flex list-item min-h-11 cursor-pointer items-center text-body font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				>
					Show file contents
				</summary>
				<p class="text-label text-muted-foreground">This is the exact text of the file.</p>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					role="region"
					aria-label="File contents"
					tabindex="0"
					class="mt-2 max-h-64 overflow-auto rounded-md bg-surface p-4"
				>
					<pre
						data-ics-text
						class="font-mono text-label whitespace-pre text-foreground">{result.text}</pre>
				</div>
			</details>

			<p class="text-label text-muted-foreground">
				Importing the same file again updates these events in most calendar apps. Finishing or
				deleting a task here does not change the copy in your calendar.
			</p>

			<Dialog.Footer>
				<Button variant="outline" class="min-h-11" onclick={() => (open = false)}>Cancel</Button>
				<Button class="min-h-11" onclick={save}>
					<Download size={16} aria-hidden="true" />
					Download file
				</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
