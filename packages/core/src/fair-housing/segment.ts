import type { Finding } from './types.js';

export type Segment = { kind: 'text'; value: string } | { kind: 'finding'; finding: Finding };

/** Splits text around findings (non-overlapping after mergeFindings) for <mark> rendering. */
export function segmentText(text: string, findings: readonly Finding[]): Segment[] {
	const sorted = [...findings].sort((a, b) => a.start - b.start);
	const out: Segment[] = [];
	let cursor = 0;
	for (const finding of sorted) {
		if (finding.start < cursor) continue;
		if (finding.start > cursor)
			out.push({ kind: 'text', value: text.slice(cursor, finding.start) });
		out.push({ kind: 'finding', finding });
		cursor = finding.end;
	}
	if (cursor < text.length || out.length === 0) {
		out.push({ kind: 'text', value: text.slice(cursor) });
	}
	return out;
}
