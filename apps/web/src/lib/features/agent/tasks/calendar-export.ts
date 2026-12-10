// Follow-up calendar export (AGT-08, AGT-09). Decides which tasks go into the file, names it,
// and returns the preview events and the file text from ONE shared input so they cannot drift.
// The clock is never read here: `today` and `exportedAt` come from the caller.
import { isLive, type Contact, type Task } from '@tran/core/agent';
import { buildIcs, previewEvents, type IcsItem, type PreviewEvent } from '@tran/core/agent/ics';
import { isIsoDate } from '@tran/core/crm';
import { listContacts } from '#lib/storage/agent/contacts-repo.ts';
import { listOpenTasks } from '#lib/storage/agent/tasks-repo.ts';

export interface CalendarExportOptions {
	/** Local calendar date, YYYY-MM-DD, used in the file name. */
	today: string;
	includeDetails: boolean;
	/** The export instant (ISO), supplied by the caller. */
	exportedAt: string;
	siteUrl: string;
	/** Narrow the export to one task (per-task export). */
	onlyTaskId?: string;
}

export interface CalendarExport {
	/** tran-followups-YYYY-MM-DD.ics */
	filename: string;
	text: string;
	count: number;
	events: PreviewEvent[];
}

/** Open, live, non-sample tasks with a valid due date whose contact is live and non-sample. */
export function eligibleItems(tasks: readonly Task[], contacts: readonly Contact[]): IcsItem[] {
	const byId = new Map(contacts.map((c) => [c.id, c]));
	const items: IcsItem[] = [];
	for (const task of tasks) {
		if (task.status !== 'open' || !isLive(task) || task.sample || !isIsoDate(task.dueDate))
			continue;
		const contact = byId.get(task.contactId);
		if (!contact || !isLive(contact) || contact.sample) continue;
		// Explicit allow-list: notes, stage and consent fields never reach the file.
		items.push({
			task: { id: task.id, title: task.title, dueDate: task.dueDate },
			contact: { id: contact.id, name: contact.name, phone: contact.phone, email: contact.email }
		});
	}
	return items;
}

/** The export, or null when nothing is eligible (or the requested task is not). */
export function buildCalendarExport(
	tasks: readonly Task[],
	contacts: readonly Contact[],
	opts: CalendarExportOptions
): CalendarExport | null {
	let items = eligibleItems(tasks, contacts);
	if (opts.onlyTaskId !== undefined) items = items.filter((i) => i.task.id === opts.onlyTaskId);
	if (items.length === 0) return null;
	const input = {
		items,
		includeDetails: opts.includeDetails,
		exportedAt: opts.exportedAt,
		siteUrl: opts.siteUrl
	};
	return {
		filename: `tran-followups-${opts.today}.ics`,
		text: buildIcs(input),
		count: items.length,
		events: previewEvents(input)
	};
}

export function loadExportRows(): Promise<{ tasks: Task[]; contacts: Contact[] }> {
	return Promise.all([listOpenTasks(), listContacts()]).then(([tasks, contacts]) => ({
		tasks,
		contacts
	}));
}
