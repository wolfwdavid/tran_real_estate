// TEST SUPPORT ONLY: builds a minimal xlsx (and a generic zip) in memory so tests never need the
// real HUD workbook. Nothing in the CLI imports this file.
import { crc32, deflateRawSync } from 'node:zlib';

/**
 * A zip from entries; method 0 stores, method 8 deflates.
 * @param {Array<{ name: string, data: string | Buffer, method?: 0 | 8 }>} entries
 * @returns {Buffer}
 */
export function makeZip(entries) {
	const locals = [];
	const centrals = [];
	let offset = 0;
	for (const { name, data, method = 8 } of entries) {
		const nameBuf = Buffer.from(name, 'utf8');
		const plain = Buffer.from(data);
		const body = method === 8 ? deflateRawSync(plain) : plain;
		const crc = crc32(plain);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(method, 8);
		local.writeUInt32LE(crc, 14);
		local.writeUInt32LE(body.length, 18);
		local.writeUInt32LE(plain.length, 22);
		local.writeUInt16LE(nameBuf.length, 26);
		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(20, 4);
		central.writeUInt16LE(20, 6);
		central.writeUInt16LE(method, 10);
		central.writeUInt32LE(crc, 16);
		central.writeUInt32LE(body.length, 20);
		central.writeUInt32LE(plain.length, 24);
		central.writeUInt16LE(nameBuf.length, 28);
		central.writeUInt32LE(offset, 42);
		locals.push(local, nameBuf, body);
		centrals.push(central, nameBuf);
		offset += local.length + nameBuf.length + body.length;
	}
	const cd = Buffer.concat(centrals);
	const eocd = Buffer.alloc(22);
	eocd.writeUInt32LE(0x06054b50, 0);
	eocd.writeUInt16LE(entries.length, 8);
	eocd.writeUInt16LE(entries.length, 10);
	eocd.writeUInt32LE(cd.length, 12);
	eocd.writeUInt32LE(offset, 16);
	return Buffer.concat([...locals, cd, eocd]);
}

const esc = (s) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colLetters = (i) => {
	let s = '';
	for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26))
		s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
	return s;
};
// Plain numbers only when no leading zero would be lost; everything else is a shared string.
const isNumeric = (s) => /^(?:0|[1-9]\d{0,14})$/.test(s);

/**
 * A minimal xlsx: one sheet, strings through the shared string table, numeric-looking cells as
 * plain numbers, empty strings left out (a blank gap).
 * @param {string[][]} rows
 * @returns {Buffer}
 */
export function makeXlsx(rows) {
	const strings = [];
	const index = new Map();
	const sst = (s) => {
		if (!index.has(s)) index.set(s, strings.push(s) - 1);
		return index.get(s);
	};
	const sheetRows = rows.map((row, r) => {
		const cells = row
			.map((v, c) => {
				if (v === '') return '';
				const ref = `${colLetters(c)}${r + 1}`;
				return isNumeric(v)
					? `<c r="${ref}"><v>${v}</v></c>`
					: `<c r="${ref}" t="s"><v>${sst(v)}</v></c>`;
			})
			.join('');
		return `<row r="${r + 1}">${cells}</row>`;
	});
	const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows.join('')}</sheetData></worksheet>`;
	const sstXml = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${strings.length}" uniqueCount="${strings.length}">${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`;
	return makeZip([
		{
			name: '[Content_Types].xml',
			data: '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'
		},
		{
			name: 'xl/workbook.xml',
			data: '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Sheet1" sheetId="1"/></sheets></workbook>'
		},
		{ name: 'xl/sharedStrings.xml', data: sstXml, method: 0 },
		{ name: 'xl/worksheets/sheet1.xml', data: sheet, method: 8 }
	]);
}
