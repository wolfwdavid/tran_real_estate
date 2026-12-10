import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Contact, Task } from '@tran/core/agent';
import { buildIcs, previewEvents } from '@tran/core/agent/ics';
import { downloadText } from '../import/csv-export';
import { buildCalendarExport, eligibleItems } from './calendar-export';

const OPTS = {
	today: '2026-12-10',
	includeDetails: false,
	exportedAt: '2026-12-10T14:03:22.123Z',
	siteUrl: 'https://example.test/app'
};
const PHONE = '(555) 555-0142';
const EMAIL = 'planted.person@example.com';

const contact = (over: Partial<Contact> = {}): Contact => ({
	id: 'c1',
	ownerId: 'local',
	createdAt: '2026-09-20T12:00:00.000Z',
	updatedAt: '2026-09-20T12:00:00.000Z',
	schemaVersion: 1,
	name: 'Jordan Real',
	email: EMAIL,
	phone: PHONE,
	stage: 'new',
	stageChangedAt: '2026-09-20T12:00:00.000Z',
	source: 'manual',
	propertyOfInterest: '',
	notes: 'PRIVATE NOTE',
	consentSource: 'unknown',
	emailOptOutAt: null,
	lastContactedAt: null,
	sample: false,
	...over
});

const task = (over: Partial<Task> = {}): Task => ({
	id: 't1',
	ownerId: 'local',
	createdAt: '2026-09-20T12:00:00.000Z',
	updatedAt: '2026-09-20T12:00:00.000Z',
	schemaVersion: 1,
	contactId: 'c1',
	title: 'Call back',
	dueDate: '2026-12-12',
	status: 'open',
	doneAt: null,
	sample: false,
	...over
});

const ids = (tasks: Task[], contacts: Contact[] = [contact()]) =>
	eligibleItems(tasks, contacts).map((i) => i.task.id);

describe('eligibleItems', () => {
	test('keeps an open live task with a live contact', () => {
		expect(ids([task()])).toEqual(['t1']);
	});
	test('done task is excluded', () => {
		expect(ids([task({ status: 'done', doneAt: '2026-12-09T10:00:00.000Z' })])).toEqual([]);
	});
	test('tombstoned task is excluded', () => {
		expect(ids([task({ deletedAt: '2026-12-09T10:00:00.000Z' })])).toEqual([]);
	});
	test('sample task is excluded', () => {
		expect(ids([task({ sample: true })])).toEqual([]);
	});
	test('sample contact is excluded', () => {
		expect(ids([task()], [contact({ sample: true })])).toEqual([]);
	});
	test('tombstoned contact is excluded', () => {
		expect(ids([task()], [contact({ deletedAt: '2026-12-09T10:00:00.000Z' })])).toEqual([]);
	});
	test('orphan task (contact missing) is excluded', () => {
		expect(ids([task({ contactId: 'gone' })])).toEqual([]);
	});
	test('invalid due date is excluded, never written malformed', () => {
		expect(ids([task({ dueDate: '2026-02-30' })])).toEqual([]);
	});
	test('only the allow-listed fields are copied', () => {
		const [item] = eligibleItems([task()], [contact()]);
		expect(item).toEqual({
			task: { id: 't1', title: 'Call back', dueDate: '2026-12-12' },
			contact: { id: 'c1', name: 'Jordan Real', phone: PHONE, email: EMAIL }
		});
	});
});

describe('buildCalendarExport', () => {
	test('preview equals file: text and events come from the same items', () => {
		const out = buildCalendarExport([task()], [contact()], OPTS)!;
		const items = eligibleItems([task()], [contact()]);
		const input = {
			items,
			includeDetails: false,
			exportedAt: OPTS.exportedAt,
			siteUrl: OPTS.siteUrl
		};
		expect(out.filename).toBe('tran-followups-2026-12-10.ics');
		expect(out.text).toBe(buildIcs(input));
		expect(out.events).toEqual(previewEvents(input));
		expect(out.count).toBe(out.events.length);
	});
	test('overdue task exports on its stored date', () => {
		const out = buildCalendarExport([task({ dueDate: '2026-11-01' })], [contact()], OPTS)!;
		expect(out.events[0]!.dueDate).toBe('2026-11-01');
		expect(out.text).toContain('20261101');
	});
	test('all 40 eligible tasks are exported (no queue cap)', () => {
		const tasks = Array.from({ length: 40 }, (_, i) => task({ id: `t${i}` }));
		const out = buildCalendarExport(tasks, [contact()], OPTS)!;
		expect(out.count).toBe(40);
		expect(out.events).toHaveLength(40);
	});
	test('onlyTaskId exports exactly that task', () => {
		const tasks = [task({ id: 'a' }), task({ id: 'b' })];
		const out = buildCalendarExport(tasks, [contact()], { ...OPTS, onlyTaskId: 'b' })!;
		expect(out.count).toBe(1);
		expect(out.events).toHaveLength(1);
	});
	test('onlyTaskId for a non-eligible task is null', () => {
		const tasks = [task({ id: 'a' }), task({ id: 'b', sample: true })];
		expect(buildCalendarExport(tasks, [contact()], { ...OPTS, onlyTaskId: 'b' })).toBeNull();
		expect(buildCalendarExport(tasks, [contact()], { ...OPTS, onlyTaskId: 'zzz' })).toBeNull();
	});
	test('no eligible task is null', () => {
		expect(buildCalendarExport([], [contact()], OPTS)).toBeNull();
	});
	test('includeDetails false keeps phone and email out of text and notes', () => {
		const out = buildCalendarExport([task()], [contact()], OPTS)!;
		expect(out.text).not.toContain('555');
		expect(out.text).not.toContain(EMAIL);
		expect(out.text).not.toContain('PRIVATE NOTE');
		expect(JSON.stringify(out.events)).not.toContain('555');
		expect(JSON.stringify(out.events)).not.toContain(EMAIL);
	});
	test('includeDetails true adds phone and email', () => {
		const out = buildCalendarExport([task()], [contact()], { ...OPTS, includeDetails: true })!;
		const unfolded = out.text.split(String.fromCharCode(13, 10) + ' ').join('');
		expect(unfolded).toContain(PHONE);
		expect(unfolded).toContain(EMAIL);
		expect(out.events[0]!.notes.join('\n')).toContain(PHONE);
	});
});

describe('downloadText', () => {
	afterEach(() => vi.unstubAllGlobals());

	function capturedType(args: [string, string] | [string, string, string]): string {
		let blob: Blob | undefined;
		vi.stubGlobal('URL', {
			createObjectURL: (b: Blob) => ((blob = b), 'blob:x'),
			revokeObjectURL: () => {}
		});
		vi.stubGlobal('document', {
			createElement: () => ({ click() {}, remove() {} }),
			body: { append() {} }
		});
		downloadText(...(args as [string, string, string?]));
		return blob!.type;
	}

	test('defaults to the CSV type', () => {
		expect(capturedType(['a.csv', 'x'])).toBe('text/csv;charset=utf-8');
	});
	test('a third argument sets the Blob type', () => {
		expect(capturedType(['a.ics', 'x', 'text/calendar;charset=utf-8'])).toBe(
			'text/calendar;charset=utf-8'
		);
	});
});
