import fc from 'fast-check';
import { describe, expect, test } from 'vitest';

import {
	buildIcs,
	escapeText,
	foldLine,
	oneLine,
	previewEvents,
	type BuildIcsInput,
	type IcsItem
} from './ics.js';

const ch = (n: number) => String.fromCharCode(n);
const NEL = ch(0x85);
const LS = ch(0x2028);
const PS = ch(0x2029);
const NUL = ch(0);
const CRLF = '\r\n';

const ALLOWED = new Set([
	'VERSION',
	'PRODID',
	'CALSCALE',
	'UID',
	'DTSTAMP',
	'LAST-MODIFIED',
	'SEQUENCE',
	'DTSTART',
	'DTEND',
	'SUMMARY',
	'DESCRIPTION',
	'TRANSP'
]);

/** Independent strict checker: returns the list of problems found. */
function validateIcs(input: string | Uint8Array): string[] {
	const problems: string[] = [];
	const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return ['invalid UTF-8'];
	}
	if (typeof input === 'string' && !input.isWellFormed()) problems.push('lone surrogate');
	if (text.charCodeAt(0) === 0xfeff) problems.push('BOM');
	if (!text.endsWith(CRLF)) problems.push('no final CRLF');
	if (/[\r\n]/.test(text.split(CRLF).join(''))) problems.push('bare CR or LF');
	const physical = text.split(CRLF);
	physical.pop();
	for (const l of physical) {
		if (new TextEncoder().encode(l).length > 75) problems.push('line over 75 octets');
	}
	const logical = text
		.split(CRLF + ' ')
		.join('')
		.split(CRLF);
	logical.pop();
	if (logical[0] !== 'BEGIN:VCALENDAR') problems.push('first line not BEGIN:VCALENDAR');
	const stack: string[] = [];
	for (const l of logical) {
		const name = l.split(/[;:]/)[0] ?? '';
		if (name === 'BEGIN') stack.push(l.slice(6));
		else if (name === 'END') {
			if (stack.pop() !== l.slice(4)) problems.push('unbalanced END');
		} else if (!ALLOWED.has(name)) problems.push(`property not allowed: ${name}`);
	}
	if (stack.length) problems.push('unclosed BEGIN');
	return problems;
}

const unfold = (t: string) => t.split(CRLF + ' ').join('');
/** Physical lines that end inside an escape pair (an odd run of backslashes at the end). */
const splitPairs = (t: string) => t.split(CRLF).filter((l) => /(?<!\\)(?:\\\\)*\\$/.test(l));
const lineOf = (t: string, prefix: string) =>
	unfold(t)
		.split(CRLF)
		.find((l) => l.startsWith(prefix));

const task = (over: Partial<IcsItem['task']> = {}) => ({
	id: 'task-1',
	title: 'Send lease comps',
	dueDate: '2026-12-15',
	...over
});
const contact = (over: Partial<IcsItem['contact']> = {}) => ({
	id: 'c-1',
	name: 'Dana Lee',
	phone: '555-0100',
	email: 'planted@example.test',
	...over
});
const input = (over: Partial<BuildIcsInput> = {}, items?: IcsItem[]): BuildIcsInput => ({
	items: items ?? [{ task: task(), contact: contact() }],
	includeDetails: false,
	exportedAt: '2026-12-10T12:00:00Z',
	siteUrl: 'https://example.test/tran',
	...over
});

describe('validator', () => {
	test('planted violation: each bad input is rejected', () => {
		const good = buildIcs(input());
		expect(validateIcs(good)).toEqual([]);
		const enc = (s: string) => new TextEncoder().encode(s);
		const cut = new Uint8Array([
			...enc('BEGIN:VCALENDAR' + CRLF + 'X:A'),
			0xc3,
			13,
			10,
			0x20,
			0xa9
		]);
		expect(validateIcs(good.replace('VERSION:2.0' + CRLF, 'VERSION:2.0\n'))).not.toEqual([]);
		expect(validateIcs(good.replace('VERSION:2.0', 'VERSION:' + 'x'.repeat(70)))).not.toEqual([]);
		expect(validateIcs(cut)).toEqual(['invalid UTF-8']);
		expect(validateIcs(good.replace('CALSCALE', 'ATTENDEE'))).not.toEqual([]);
		expect(validateIcs(good.slice(0, -2))).not.toEqual([]);
	});
});

describe('buildIcs', () => {
	test('one all-day event with the expected lines', () => {
		const t = buildIcs(input());
		expect(validateIcs(t)).toEqual([]);
		expect(t.startsWith('BEGIN:VCALENDAR' + CRLF)).toBe(true);
		expect(t.endsWith('END:VCALENDAR' + CRLF)).toBe(true);
		expect(t.split('BEGIN:VEVENT').length - 1).toBe(1);
		for (const l of [
			'SUMMARY:Send lease comps (Dana Lee)',
			'DTSTART;VALUE=DATE:20261215',
			'DTEND;VALUE=DATE:20261216',
			'UID:task-1@tran-real-estate',
			'TRANSP:TRANSPARENT'
		])
			expect(unfold(t)).toContain(CRLF + l + CRLF);
		expect(t).not.toMatch(/METHOD|ORGANIZER|ATTENDEE|VALARM|RRULE/);
	});

	test.each([
		['2026-12-31', '20270101'],
		['2028-02-28', '20280229'],
		['2027-02-28', '20270301']
	])('rollover: due %s ends %s', (due, end) => {
		const t = buildIcs(input({}, [{ task: task({ dueDate: due }), contact: contact() }]));
		expect(t).toContain(`DTEND;VALUE=DATE:${end}`);
	});

	test('an overdue date is written as is', () => {
		const t = buildIcs(input({}, [{ task: task({ dueDate: '2020-01-02' }), contact: contact() }]));
		expect(t).toContain('DTSTART;VALUE=DATE:20200102');
	});

	test('escapes commas, semicolons and backslashes but not colons', () => {
		expect(escapeText('a,b;c\\d:e')).toBe('a\\,b\\;c\\\\d:e');
		const t = buildIcs(input({}, [{ task: task({ title: 'x,y;z\\w:v' }), contact: contact() }]));
		expect(lineOf(t, 'SUMMARY:')).toBe('SUMMARY:x\\,y\\;z\\\\w:v (Dana Lee)');
	});

	test('notes carry the encoded absolute link and the browser sentence', () => {
		const t = buildIcs(
			input({ siteUrl: 'https://example.test/tran//' }, [
				{ task: task(), contact: contact({ id: 'a b/c' }) }
			])
		);
		const d = lineOf(t, 'DESCRIPTION:') ?? '';
		expect(d).toContain('https://example.test/tran/agent/contact/?id=a%20b%2Fc');
		expect(d).toContain('opens only in the browser where this contact is saved');
	});

	test('items are ordered by due date, then title, then id', () => {
		const mk = (id: string, title: string, dueDate: string): IcsItem => ({
			task: task({ id, title, dueDate }),
			contact: contact()
		});
		const ev = previewEvents(
			input({}, [
				mk('2', 'b', '2026-12-02'),
				mk('3', 'a', '2026-12-02'),
				mk('1', 'z', '2026-12-01')
			])
		);
		expect(ev.map((e) => e.uid.split('@')[0])).toEqual(['1', '3', '2']);
	});

	test('invalid due date, unusable id or bad exportedAt throw RangeError', () => {
		const one = (t: Partial<IcsItem['task']>) => input({}, [{ task: task(t), contact: contact() }]);
		expect(() => buildIcs(one({ dueDate: '2026-02-30' }))).toThrow(RangeError);
		expect(() => buildIcs(one({ id: '@@' }))).toThrow(RangeError);
		expect(() => buildIcs(input({ exportedAt: 'nope' }))).toThrow(RangeError);
	});

	test('a due date whose next day has a five-digit year throws instead of writing a bad DTEND', () => {
		const one = (dueDate: string) => input({}, [{ task: task({ dueDate }), contact: contact() }]);
		expect(lineOf(buildIcs(one('9999-12-30')), 'DTEND')).toBe('DTEND;VALUE=DATE:99991231');
		expect(() => buildIcs(one('9999-12-31'))).toThrow(RangeError);
	});

	test('SEQUENCE rises with exportedAt, UID stays, same call is byte-identical', () => {
		const a = buildIcs(input({ exportedAt: '2026-12-10T12:00:00Z' }));
		const b = buildIcs(input({ exportedAt: '2026-12-10T12:01:00Z' }));
		expect(buildIcs(input({ exportedAt: '2026-12-10T12:00:00Z' }))).toBe(a);
		expect(lineOf(a, 'UID:')).toBe(lineOf(b, 'UID:'));
		const seq = (t: string) => Number(lineOf(t, 'SEQUENCE:')?.slice(9));
		expect(seq(b)).toBe(seq(a) + 1);
		expect(lineOf(a, 'DTSTAMP:')).toBe('DTSTAMP:20261210T120000Z');
		expect(lineOf(b, 'DTSTAMP:')).toBe('DTSTAMP:20261210T120100Z');
		expect(lineOf(b, 'LAST-MODIFIED:')).toBe('LAST-MODIFIED:20261210T120100Z');
	});
});

describe('folding', () => {
	test.each([
		['CJK', '漢'.repeat(200)],
		['emoji', '😀'.repeat(60)],
		['accented', 'é'.repeat(150)]
	])('%s title folds within 75 octets and unfolds to the escaped input', (_n, title) => {
		const t = buildIcs(input({}, [{ task: task({ title }), contact: contact() }]));
		expect(validateIcs(t)).toEqual([]);
		expect(lineOf(t, 'SUMMARY:')).toBe('SUMMARY:' + escapeText(`${title} (Dana Lee)`));
	});

	test('a title with an escaped comma on the 75-octet boundary keeps the pair on one line', () => {
		// "SUMMARY:" is 8 octets, so 66 letters put the backslash of the escaped comma at octet 75.
		const title = 'a'.repeat(66) + ',';
		const t = buildIcs(input({}, [{ task: task({ title }), contact: contact() }]));
		const physical = t.split(CRLF);
		const first = physical.findIndex((l) => l.startsWith('SUMMARY:'));
		expect(physical[first]).toBe('SUMMARY:' + 'a'.repeat(66));
		expect(physical[first + 1]!.startsWith(' \\,')).toBe(true);
		expect(splitPairs(t)).toEqual([]);
		expect(validateIcs(t)).toEqual([]);
		expect(lineOf(t, 'SUMMARY:')).toBe('SUMMARY:' + escapeText(`${title} (Dana Lee)`));
	});

	test.each([',', ';', '\\'])('no fold splits an escape pair for %s at any offset', (c) => {
		for (let n = 0; n <= 160; n++) {
			const title = 'a'.repeat(n) + c.repeat(8) + 'é'.repeat(40) + c;
			const t = buildIcs(input({}, [{ task: task({ title }), contact: contact() }]));
			expect(splitPairs(t), `n=${n}`).toEqual([]);
			expect(validateIcs(t), `n=${n}`).toEqual([]);
			expect(lineOf(t, 'SUMMARY:')).toBe('SUMMARY:' + escapeText(`${title} (Dana Lee)`));
		}
	});

	test('foldLine leaves a short line alone', () => {
		expect(foldLine('abc')).toBe('abc');
	});
});

describe('injection', () => {
	const planted = `a${CRLF}ATTENDEE:mailto:x@y.z${LS}b${PS}c${NEL}d${NUL}e\nf\rg\tATTENDEE:q`;
	const fields = ['title', 'name', 'phone', 'email', 'id', 'siteUrl'] as const;
	const build = (field: (typeof fields)[number]) => {
		const t = task({
			...(field === 'title' ? { title: planted } : {}),
			...(field === 'id' ? { id: 'x' + planted } : {})
		});
		const c = contact({
			...(field === 'name' ? { name: planted } : {}),
			...(field === 'phone' ? { phone: planted } : {}),
			...(field === 'email' ? { email: planted } : {}),
			...(field === 'id' ? { id: 'x' + planted } : {})
		});
		return buildIcs(
			input({ includeDetails: true, ...(field === 'siteUrl' ? { siteUrl: planted } : {}) }, [
				{ task: t, contact: c }
			])
		);
	};

	test.each(fields)('injection via %s adds no property or event', (f) => {
		const t = build(f);
		expect(validateIcs(t)).toEqual([]);
		expect(t.split('BEGIN:VEVENT').length - 1).toBe(1);
		expect(t.split(CRLF).some((l) => l.startsWith('ATTENDEE'))).toBe(false);
	});

	test('no U+2028, U+2029 or U+0085 in output', () => {
		for (const f of fields) {
			const t = build(f);
			for (const c of [LS, PS, NEL]) expect(t.includes(c), f).toBe(false);
		}
	});

	test('no raw CR or LF except CRLF terminators in output', () => {
		for (const f of fields) {
			const t = build(f);
			expect(/[\r\n]/.test(t.split(CRLF).join('')), f).toBe(false);
			expect(
				t.split(CRLF).some((l) => l.startsWith('ATTENDEE')),
				f
			).toBe(false);
		}
	});

	test('no NUL in output', () => {
		for (const f of fields) expect(build(f).includes(NUL), f).toBe(false);
	});

	test('oneLine collapses breaks and drops controls', () => {
		expect(oneLine(`a${CRLF}${LS}b${NUL}c\td`)).toBe('a bc\td');
	});
});

describe('includeDetails', () => {
	test('false: neither phone nor email appears', () => {
		const t = buildIcs(input({ includeDetails: false }));
		expect(t).not.toContain('555-0100');
		expect(t).not.toContain('planted@example.test');
	});

	test('true: both appear as note lines; an empty one is omitted alone', () => {
		const t = unfold(buildIcs(input({ includeDetails: true })));
		expect(t).toContain('Phone: 555-0100');
		expect(t).toContain('Email: planted@example.test');
		const e = previewEvents(
			input({ includeDetails: true }, [{ task: task(), contact: contact({ phone: ' ' }) }])
		)[0]!;
		expect(e.notes.some((n) => n.startsWith('Phone:'))).toBe(false);
		expect(e.notes.some((n) => n.startsWith('Email:'))).toBe(true);
	});
});

describe('property', () => {
	const unit = fc.oneof(
		fc.constantFrom('\r', '\n', LS, PS, NEL, NUL, '\\', ',', ';', ':', ' ', 'é', '漢', '😀', 'a'),
		fc
			.integer({ min: 0, max: 0x10ffff })
			.filter((n) => n < 0xd800 || n > 0xdfff)
			.map((n) => String.fromCodePoint(n))
	);
	const text = fc.string({ unit, maxLength: 120 });

	test('arbitrary Unicode titles and names stay valid and round-trip', () => {
		fc.assert(
			fc.property(text, text, (title, name) => {
				const t = buildIcs(input({}, [{ task: task({ title }), contact: contact({ name }) }]));
				expect(validateIcs(t)).toEqual([]);
				expect(splitPairs(t)).toEqual([]);
				expect(t.split('BEGIN:VEVENT').length - 1).toBe(1);
				expect(lineOf(t, 'SUMMARY:')).toBe(
					'SUMMARY:' + escapeText(oneLine(title) + ' (' + oneLine(name) + ')')
				);
			}),
			{ numRuns: 300 }
		);
	});
});
