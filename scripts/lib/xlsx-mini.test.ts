// Tests for the dependency-free xlsx reader. Every workbook is built in memory by make-xlsx.mjs;
// the real HUD workbook is never read here.
import { describe, expect, it } from 'vitest';
import { makeXlsx, makeZip } from './make-xlsx.mjs';
import { readXlsxRows } from './xlsx-mini.mjs';

const SHEET = (rows: string) =>
	`<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`;

describe('readXlsxRows', () => {
	it('round-trips strings, numbers, entities, non-ASCII and a blank middle cell', () => {
		const rows = [
			['name', 'note', 'rent'],
			['Smith, Jane', 'A & B <ok> "q" \'s\'', '1180'],
			['Zoë Müller', '', '0911001080'],
			['plain', 'x', '947']
		];
		expect(readXlsxRows(makeXlsx(rows))).toEqual(rows);
	});

	it('keeps a leading-zero value as text and a number as its digits', () => {
		expect(readXlsxRows(makeXlsx([['0911001080', '4014399999', '7']]))).toEqual([
			['0911001080', '4014399999', '7']
		]);
	});

	it('reads a deflated sheet beside a stored string table', () => {
		const zip = makeZip([
			{ name: 'xl/sharedStrings.xml', data: '<sst><si><t>hi</t></si></sst>', method: 0 },
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET('<row r="1"><c r="A1" t="s"><v>0</v></c></row>'),
				method: 8
			}
		]);
		expect(readXlsxRows(zip)).toEqual([['hi']]);
	});

	it('reads a stored (method 0) sheet', () => {
		const zip = makeZip([
			{ name: 'xl/sharedStrings.xml', data: '<sst><si><t>a</t></si></sst>', method: 8 },
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>5</v></c></row>'),
				method: 0
			}
		]);
		expect(readXlsxRows(zip)).toEqual([['a', '5']]);
	});

	it('reads inline strings, rich-text runs and skips phonetic runs', () => {
		const zip = makeZip([
			{
				name: 'xl/sharedStrings.xml',
				data: '<sst><si><r><t>Tul</t></r><r><t>sa</t></r><rPh sb="0" eb="1"><t>ignored</t></rPh></si></sst>'
			},
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET(
					'<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>in &amp; line</t></is></c></row>'
				)
			}
		]);
		expect(readXlsxRows(zip)).toEqual([['Tulsa', 'in & line']]);
	});

	it('places cells by column letter and fills gaps, self-closing cells and rows', () => {
		const zip = makeZip([
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET(
					'<row r="1"><c r="C1"><v>3</v></c></row><row r="2"/><row r="3"><c r="A3" s="1"/><c r="B3"><v>2</v></c></row>'
				)
			}
		]);
		expect(readXlsxRows(zip)).toEqual([['', '', '3'], [], ['', '2']]);
	});

	it('decodes numeric character references once, without double decoding', () => {
		const zip = makeZip([
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET('<row><c t="inlineStr"><is><t>&#65;&#x42; &amp;lt;</t></is></c></row>')
			}
		]);
		expect(readXlsxRows(zip)).toEqual([['AB &lt;']]);
	});

	it('throws on a buffer that is not a zip', () => {
		expect(() => readXlsxRows(Buffer.from('definitely not a zip file at all, just text'))).toThrow(
			/not a zip/
		);
		expect(() => readXlsxRows(Buffer.alloc(0))).toThrow(/not a zip/);
	});

	it('throws when sheet1.xml is missing', () => {
		const zip = makeZip([{ name: 'xl/workbook.xml', data: '<workbook/>' }]);
		expect(() => readXlsxRows(zip)).toThrow(/sheet1\.xml/);
	});

	it('throws on a truncated central directory', () => {
		const good = makeXlsx([['a']]);
		const eocd = good.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
		const cdOffset = good.readUInt32LE(eocd + 16);
		// Keep the end record but point it into the middle of the archive.
		const broken = Buffer.from(good);
		broken.writeUInt32LE(cdOffset + 3, eocd + 16);
		expect(() => readXlsxRows(broken)).toThrow(/central directory/);
		// Cut the archive short so the directory runs past the end.
		expect(() => readXlsxRows(good.subarray(0, cdOffset + 10))).toThrow(/not a zip/);
	});

	it('throws on a shared string index that does not exist', () => {
		const zip = makeZip([
			{ name: 'xl/sharedStrings.xml', data: '<sst><si><t>a</t></si></sst>' },
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET('<row><c r="A1" t="s"><v>9</v></c></row>')
			}
		]);
		expect(() => readXlsxRows(zip)).toThrow(/shared string 9/);
	});

	it('throws on an unsupported compression method', () => {
		const zip = makeZip([{ name: 'xl/worksheets/sheet1.xml', data: SHEET(''), method: 0 }]);
		const cd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
		zip.writeUInt16LE(12, cd + 10);
		expect(() => readXlsxRows(zip)).toThrow(/unsupported zip method 12/);
	});

	it('rejects a column reference far beyond any real sheet', () => {
		const zip = makeZip([
			{ name: 'xl/worksheets/sheet1.xml', data: SHEET('<row><c r="XFD1"><v>1</v></c></row>') }
		]);
		expect(() => readXlsxRows(zip)).toThrow(/column out of range/);
	});

	it('rejects too many rows, and too many padded cells', () => {
		const rows = makeZip([
			{ name: 'xl/worksheets/sheet1.xml', data: SHEET('<row/>'.repeat(200_001)) }
		]);
		expect(() => readXlsxRows(rows)).toThrow(/too large/);
		const cells = makeZip([
			{
				name: 'xl/worksheets/sheet1.xml',
				data: SHEET('<row><c r="IV1"><v>1</v></c></row>'.repeat(10_000))
			}
		]);
		expect(() => readXlsxRows(cells)).toThrow(/too large/);
	});

	it('accepts a sheet the size of the real Small Area workbook (933,696 cells)', () => {
		const row = `<row>${'<c><v>1</v></c>'.repeat(18)}</row>`;
		const zip = makeZip([{ name: 'xl/worksheets/sheet1.xml', data: SHEET(row.repeat(51_872)) }]);
		const out = readXlsxRows(zip);
		expect(out).toHaveLength(51_872);
		expect(out[0]).toHaveLength(18);
	});

	describe('zip guards', () => {
		const sheetZip = (data: string | Buffer = SHEET('<row><c r="A1"><v>1</v></c></row>')) =>
			makeZip([{ name: 'xl/worksheets/sheet1.xml', data }]);
		// Offsets inside the one central-directory record: csize +20, usize +24.
		const cdAt = (zip: Buffer) => zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));

		it('rejects an entry whose declared size is over the cap', () => {
			const zip = sheetZip();
			zip.writeUInt32LE(0xffffffff, cdAt(zip) + 24);
			expect(() => readXlsxRows(zip)).toThrow(/too large/);
		});

		it('stops inflating at the output cap even when the declared size is small', () => {
			const zip = sheetZip(Buffer.alloc(70 * 1024 * 1024));
			zip.writeUInt32LE(100, cdAt(zip) + 24);
			expect(() => readXlsxRows(zip)).toThrow(/larger than|too large|maxOutputLength/i);
		});

		it('rejects a declared size that differs from the data', () => {
			const zip = sheetZip();
			const cd = cdAt(zip);
			zip.writeUInt32LE(zip.readUInt32LE(cd + 24) + 1, cd + 24);
			expect(() => readXlsxRows(zip)).toThrow(/size mismatch/);
		});

		it('rejects a bad local header signature', () => {
			const zip = sheetZip();
			zip.writeUInt32LE(0, 0);
			expect(() => readXlsxRows(zip)).toThrow(/bad local header/);
		});

		it('rejects data that runs past the end of the archive', () => {
			const zip = sheetZip();
			zip.writeUInt32LE(0x7fffffff, cdAt(zip) + 20);
			expect(() => readXlsxRows(zip)).toThrow(/truncated data/);
		});

		it('rejects two central-directory entries with the same name', () => {
			const zip = makeZip([
				{ name: 'xl/worksheets/sheet1.xml', data: SHEET('<row><c r="A1"><v>1</v></c></row>') },
				{ name: 'xl/worksheets/sheet1.xml', data: SHEET('<row><c r="A1"><v>2</v></c></row>') }
			]);
			expect(() => readXlsxRows(zip)).toThrow(/duplicate zip entry/);
		});
	});
});
