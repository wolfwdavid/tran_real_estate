// Minimal xlsx reader for the HUD FMR generator, Node built-ins only (D-17, D-23).
// Reads ONLY the first worksheet (xl/worksheets/sheet1.xml) and returns it as rows of strings;
// it is not a general xlsx library. The layout is the one verified for HUD's County Level Data
// workbook: shared strings (t="s"), inline strings, plain numbers, no formulas needed.
// The file is untrusted: sizes come from the zip central directory, inflate output is capped,
// and anything unexpected throws a clear Error.
import { inflateRawSync } from 'node:zlib';

const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
// Above the real HUD sheets (county: 14 columns, about 4,800 rows; Small Area: 933,696 cells, 51,873
// rows); they bound memory, not the format.
const MAX_COLUMN = 255;
const MAX_ROWS = 200_000;
const MAX_CELLS = 2_500_000;

/**
 * Central-directory entries of a zip, by name.
 * @param {Buffer} buf
 * @returns {Map<string, { method: number, csize: number, usize: number, local: number }>}
 */
function zipEntries(buf) {
	let eocd = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
		if (buf.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd === -1) throw new Error('not a zip file (no end-of-central-directory record)');
	const count = buf.readUInt16LE(eocd + 10);
	let off = buf.readUInt32LE(eocd + 16);
	const entries = new Map();
	for (let n = 0; n < count; n++) {
		if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) {
			throw new Error(`truncated or bad zip central directory at ${off}`);
		}
		const nameLen = buf.readUInt16LE(off + 28);
		const extraLen = buf.readUInt16LE(off + 30);
		const commentLen = buf.readUInt16LE(off + 32);
		if (off + 46 + nameLen > buf.length) throw new Error('truncated zip central directory');
		const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
		if (entries.has(name)) throw new Error(`duplicate zip entry ${name}`);
		entries.set(name, {
			method: buf.readUInt16LE(off + 10),
			csize: buf.readUInt32LE(off + 20),
			usize: buf.readUInt32LE(off + 24),
			local: buf.readUInt32LE(off + 42)
		});
		off += 46 + nameLen + extraLen + commentLen;
	}
	return entries;
}

/** Text of one zip entry, or null when the archive has no such entry. */
function readEntry(buf, entries, name) {
	const e = entries.get(name);
	if (!e) return null;
	if (e.local + 30 > buf.length || buf.readUInt32LE(e.local) !== 0x04034b50) {
		throw new Error(`bad local header for ${name}`);
	}
	const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
	if (start + e.csize > buf.length) throw new Error(`truncated data for ${name}`);
	if (e.usize > MAX_ENTRY_BYTES) throw new Error(`${name} is too large`);
	const raw = buf.subarray(start, start + e.csize);
	let data;
	if (e.method === 0) data = raw;
	else if (e.method === 8) data = inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
	else throw new Error(`unsupported zip method ${e.method} for ${name}`);
	if (data.length !== e.usize) throw new Error(`size mismatch for ${name}`);
	return data.toString('utf8');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Decodes the five XML entities and numeric references in one pass (no double decoding). */
function decode(s) {
	return s.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(amp|lt|gt|quot|apos));/g, (m, hex, dec, name) => {
		if (name) return ENTITIES[name];
		const code = hex ? parseInt(hex, 16) : Number(dec);
		return code <= 0x10ffff ? String.fromCodePoint(code) : m;
	});
}

/** Text of every <t> in a fragment (rich-text runs are joined; phonetic runs are skipped). */
function textOf(xml) {
	const clean = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
	return [...clean.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)]
		.map((m) => decode(m[1] ?? ''))
		.join('');
}

function parseSharedStrings(xml) {
	if (xml === null) return [];
	return [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textOf(m[1] ?? ''));
}

const attr = (attrs, name) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1];

/** Column letters of a cell reference ("AB7" gives 27), or -1 when there is none. */
function columnIndex(ref) {
	const letters = /^([A-Z]+)/.exec(ref ?? '')?.[1];
	if (!letters) return -1;
	let n = 0;
	for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
	return n - 1;
}

/**
 * First worksheet of an xlsx file as rows of strings. Cells sit at their column letter; a blank
 * gap stays an empty string. Rows are returned in file order.
 * @param {Buffer} buf
 * @returns {string[][]}
 */
export function readXlsxRows(buf) {
	const entries = zipEntries(buf);
	const sheet = readEntry(buf, entries, 'xl/worksheets/sheet1.xml');
	if (sheet === null) throw new Error('xlsx has no xl/worksheets/sheet1.xml');
	const shared = parseSharedStrings(readEntry(buf, entries, 'xl/sharedStrings.xml'));
	const rows = [];
	let total = 0;
	for (const row of sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
		const cells = [];
		let next = 0;
		for (const c of (row[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
			const col = columnIndex(attr(c[1], 'r'));
			const at = col >= 0 ? col : next;
			if (at > MAX_COLUMN) throw new Error('xlsx cell column out of range');
			const inner = c[2] ?? '';
			const t = attr(c[1], 't');
			let value;
			if (t === 'inlineStr') value = textOf(inner);
			else {
				const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
				if (v === undefined) value = '';
				else if (t === 's') {
					value = shared[Number(v)];
					if (value === undefined) throw new Error(`shared string ${v} is missing`);
				} else value = decode(v);
			}
			while (cells.length < at) cells.push('');
			cells[at] = value;
			next = at + 1;
		}
		total += cells.length;
		if (rows.push(cells) > MAX_ROWS || total > MAX_CELLS)
			throw new Error('xlsx sheet is too large');
	}
	return rows;
}
