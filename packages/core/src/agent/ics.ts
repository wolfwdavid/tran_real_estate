// Hand-written RFC 5545 subset (D-23): all-day events only, pure, no clock, no network.
// The caller injects the export instant; nothing here reads the current time.

import { addDays, isIsoDate } from '../crm/dates.js';

export type IcsTask = { id: string; title: string; dueDate: string };
export type IcsContact = { id: string; name: string; phone: string; email: string };
export type IcsItem = { task: IcsTask; contact: IcsContact };
export type BuildIcsInput = {
	items: readonly IcsItem[];
	includeDetails: boolean;
	exportedAt: string;
	siteUrl: string;
};
export type PreviewEvent = { uid: string; title: string; dueDate: string; notes: string[] };

const encoder = new TextEncoder();

/** Strip line breaks and controls first (escape and fold come after). TAB is kept. */
export function oneLine(s: string): string {
	return (
		s
			.replace(/[\r\n\u0085\u2028\u2029]+/g, ' ')
			// eslint-disable-next-line no-control-regex -- stripping control characters is the point
			.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
	);
}

/** Text-value escaping. A colon is never escaped. */
export function escapeText(s: string): string {
	return s
		.replace(/\\/g, '\\\\')
		.replace(/;/g, '\\;')
		.replace(/,/g, '\\,')
		.replace(/\r\n|\r|\n/g, '\\n');
}

/** Fold to at most 75 octets per physical line, never splitting a code point or an escape pair. */
export function foldLine(line: string): string {
	if (encoder.encode(line).length <= 75) return line;
	const out: string[] = [];
	let cur = '';
	let curBytes = 0;
	for (const ch of line) {
		const n = encoder.encode(ch).length;
		const limit = out.length === 0 ? 75 : 74;
		if (curBytes + n > limit) {
			// An odd run of trailing backslashes is half an escape pair: carry it to the next line.
			const dangling = (/\\+$/.exec(cur)?.[0].length ?? 0) % 2 === 1;
			out.push(dangling ? cur.slice(0, -1) : cur);
			cur = dangling ? '\\' : '';
			curBytes = cur.length;
		}
		cur += ch;
		curBytes += n;
	}
	out.push(cur);
	return out.join('\r\n ');
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function previewEvents(input: BuildIcsInput): PreviewEvent[] {
	const site = oneLine(input.siteUrl).replace(/\/+$/, '');
	return [...input.items]
		.sort(
			(a, b) =>
				cmp(a.task.dueDate, b.task.dueDate) ||
				cmp(a.task.title, b.task.title) ||
				cmp(a.task.id, b.task.id)
		)
		.map(({ task, contact }) => {
			// The day after (DTEND) must be a four-digit-year date too: 9999-12-31 has none.
			if (!isIsoDate(task.dueDate) || !isIsoDate(addDays(task.dueDate, 1)))
				throw new RangeError(`Not a YYYY-MM-DD date: ${task.dueDate}`);
			const safeId = task.id.replace(/[^A-Za-z0-9._-]/g, '');
			if (!safeId) throw new RangeError('Task id has no usable characters');
			const notes = [
				`Open this contact in Tran Real Estate Tools: ${site}/agent/contact/?id=${encodeURIComponent(contact.id)}`,
				'The link opens only in the browser where this contact is saved.'
			];
			if (input.includeDetails) {
				if (contact.phone.trim()) notes.push(`Phone: ${oneLine(contact.phone)}`);
				if (contact.email.trim()) notes.push(`Email: ${oneLine(contact.email)}`);
			}
			return {
				uid: `${safeId}@tran-real-estate`,
				title: `${oneLine(task.title)} (${oneLine(contact.name)})`,
				dueDate: task.dueDate,
				notes
			};
		});
}

const compact = (d: string) => d.replaceAll('-', '');

export function buildIcs(input: BuildIcsInput): string {
	const ms = Date.parse(input.exportedAt);
	if (Number.isNaN(ms)) throw new RangeError(`Not a real instant: ${input.exportedAt}`);
	const stamp = new Date(ms)
		.toISOString()
		.replace(/[-:]/g, '')
		.replace(/\.\d+Z$/, 'Z');
	const seq = String(Math.floor(ms / 60000));
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//Tran Real Estate Tools//Follow-ups//EN',
		'CALSCALE:GREGORIAN'
	];
	for (const e of previewEvents(input)) {
		lines.push(
			'BEGIN:VEVENT',
			`UID:${e.uid}`,
			`DTSTAMP:${stamp}`,
			`LAST-MODIFIED:${stamp}`,
			`SEQUENCE:${seq}`,
			`DTSTART;VALUE=DATE:${compact(e.dueDate)}`,
			`DTEND;VALUE=DATE:${compact(addDays(e.dueDate, 1))}`,
			`SUMMARY:${escapeText(e.title)}`,
			`DESCRIPTION:${escapeText(e.notes.join('\n'))}`,
			'TRANSP:TRANSPARENT',
			'END:VEVENT'
		);
	}
	lines.push('END:VCALENDAR');
	return lines.map(foldLine).join('\r\n') + '\r\n';
}
