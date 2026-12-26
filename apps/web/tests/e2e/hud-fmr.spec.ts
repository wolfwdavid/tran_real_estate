import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { countRequests } from './helpers/ai-mocks';
import { expectHydrated } from './helpers/hydration';
import {
	INVESTOR_TEST_OPTIONS,
	blockRentCast,
	expect,
	expectNoAxeViolations,
	expectNoHorizontalScroll,
	mockRentCast,
	test,
	useMockedRentCastKey,
	type Net
} from './investor/helpers';
import { rentcastCalls } from './support/network';
import { rentcastFixtures } from './support/rentcast-mocks';
import { precacheFiles } from '../../src/lib/precache-filter';
import {
	FMR_CAVEAT,
	FMR_FALLBACK_NOTE,
	FMR_HISTORY_HIDE,
	FMR_HISTORY_SHOW,
	FMR_RETRY,
	FMR_SMALL_FAILED,
	FMR_NOTE_1,
	FMR_NOTE_2,
	FMR_NOTE_3,
	FMR_NOTE_5,
	FMR_NOTE_LINK,
	FMR_NOTE_LINK_HREF,
	FMR_NOTE_SAMPLE,
	FMR_OVER_HUD,
	FMR_SPANS,
	FMR_UNKNOWN
} from '../../src/lib/features/shared/fmr/copy';

// Phase 26 end to end: the HUD Fair Market Rent block on the renter fair-rent card and in the
// investor analyzer, on the built site. It proves zero RentCast calls, no external request, exactly
// one same-origin GET of data/hud-fmr/fmr.json per page load (none for sample figures and for
// bedrooms 5 or more), every state, the note, and axe plus overflow at 1280, 375 and 320 px.

test.use(INVESTOR_TEST_OPTIONS);

const FILE_PATH = '**/data/hud-fmr/fmr.json';
const REQUEST_MATCH = 'hud-fmr/fmr.json';
const SAMPLE_ID = 'SAMPLE-74201-R017';
const JUDGMENT = /appraisal|apprais|value|overpriced|underpriced|good deal|bargain/i;
// The no-comparison rule of the block (UI-SPEC Checks), scoped to [data-fmr] only.
const COMPARISON = /%|above|below|higher|lower|more than|less than/i;

const LONG_NAME =
	'Extraordinarilylongmunicipalitynamewithoutanyspacestowrapat, ZZ HUD Metro FMR Area';
const STUB_AREA_NAME = 'Stubville, GA HUD Metro FMR Area';
// Version 2 wire shape: areas as rows, ZIPs as deltas (30301, 30302; span 30305).
const STUB_FILE = {
	schema: 'tran-hud-fmr',
	version: 2,
	fiscalYear: 2027,
	areas: [
		['E2E-A', STUB_AREA_NAME, 900, 1000, 1200, 1500, 1800],
		['E2E-B', LONG_NAME, 901, 1001, 1201, 1501, 1801]
	],
	zips: [30301, 1],
	zipArea: [0, 1],
	spanZips: [30305],
	noSmall: [0, 1]
};

interface Stub {
	/** Requests the route answered. */
	count: number;
	status: number;
	body: string;
	/** When set, every answer waits for it (the loading state). */
	gate?: Promise<void>;
}

/** Answers the data file with a tiny deterministic one (or a failure) and counts every request. */
async function stubFmr(page: Page, init: Partial<Stub> = {}): Promise<Stub> {
	const stub: Stub = { count: 0, status: 200, body: JSON.stringify(STUB_FILE), ...init };
	await page.route(FILE_PATH, async (route) => {
		stub.count++;
		if (stub.gate) await stub.gate;
		await route.fulfill({ status: stub.status, contentType: 'application/json', body: stub.body });
	});
	// Phase 30: a ZIP outside the metro file's noSmall list also asks for safmr.json (spans, unknown).
	await stubFile(page, SAFMR_PATH, STUB_SAFMR);
	return stub;
}

const fmr = (page: Page) => page.locator('[data-fmr]');
const fmrState = (page: Page, state: string) =>
	page.locator(`[data-fmr][data-fmr-state="${state}"]`);
const fmrText = async (page: Page) =>
	((await fmr(page).textContent()) ?? '').replace(/\s+/g, ' ').trim();
const fmrLine = async (page: Page) =>
	((await page.locator('[data-fmr] [data-fmr-line]').textContent()) ?? '')
		.replace(/\s+/g, ' ')
		.trim();
const section = (page: Page) => page.locator('[data-fair-rent]');
const sectionText = async (page: Page) =>
	((await section(page).textContent()) ?? '').replace(/\s+/g, ' ');

const dollars = (n: number) => `$${n.toLocaleString('en-US')}`;
const hudLine = (area: string, beds: string, rent: number, fy = 2027) =>
	`HUD Fair Market Rent, FY${fy}, ${area}, ${beds}: ${dollars(rent)} a month including utilities`;

// ---------------------------------------------------------------- renter helpers

/** A live listing in `zip` with `bedrooms`, cloned from the committed synthetic sample row. */
function liveRow(id: string, zip: string, bedrooms: number): Record<string, unknown> {
	const base = (rentcastFixtures().rentals as unknown as Record<string, unknown>[]).find(
		(r) => r.id === SAMPLE_ID
	);
	if (!base) throw new Error(`fixture ${SAMPLE_ID} missing`);
	return {
		...base,
		id,
		zipCode: zip,
		bedrooms,
		city: 'Testville',
		state: 'GA',
		formattedAddress: `1 Test St, Testville, GA ${zip}`,
		addressLine1: '1 Test St'
	};
}

async function openListing(page: Page, id: string) {
	await page.goto(`renter/listing/?id=${encodeURIComponent(id)}`);
	await expectHydrated(page);
	await expect(page.getByText('Loading listing…')).toHaveCount(0);
}

/** Live mode: mocked key, the listing is brought in with its one "Look it up again" call. */
async function openLive(page: Page, net: Net, rows: Record<string, unknown>[], id: string) {
	await useMockedRentCastKey(page);
	await mockRentCast(page, net, { extraRows: rows });
	const base = rentcastCalls(net);
	await openListing(page, id);
	await page.getByRole('button', { name: 'Look it up again (1 call)' }).click();
	await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Listing not found');
	expect(rentcastCalls(net)).toBe(base + 1);
	return base + 1;
}

// -------------------------------------------------------------- investor helpers

async function openAnalyzer(page: Page) {
	await page.goto('investor/analyze/');
	await expect(page.locator('#analyzer-form[data-restored="true"]')).toBeAttached();
}

/** Types the address and bedrooms; fill leaves focus in the last field. */
async function enter(page: Page, address: string, bedrooms: string) {
	await page.locator('#address').fill(address);
	await page.locator('#bedrooms').fill(bedrooms);
}

const addr = (zip: string) => `1 Test St, Testville, GA ${zip}`;

async function formValues(page: Page, skip: string): Promise<Record<string, string>> {
	return page.locator('#analyzer-form').evaluate(
		(form, omit) =>
			Object.fromEntries(
				Array.from(form.querySelectorAll<HTMLInputElement>('input, select, textarea'))
					.filter((el) => el.id !== omit)
					.map((el) => [el.id || el.name, el.value])
			),
		skip
	);
}

function unbadgedSampleBlocks(page: Page): Promise<number> {
	return page.evaluate(
		() =>
			Array.from(document.querySelectorAll('[data-provenance="sample"]')).filter(
				(block) =>
					block.getClientRects().length > 0 &&
					!Array.from(block.querySelectorAll('[data-provenance-chip="sample"]')).some(
						(chip) => chip.getClientRects().length > 0
					)
			).length
	);
}

/** Axe at 1280 and 375, no sideways scroll at 1280, 375 and 320, and the sample-chip sweep. */
async function expectLayout(page: Page, label: string) {
	for (const width of [1280, 375, 320]) {
		await page.setViewportSize({ width, height: 900 });
		await expectNoHorizontalScroll(page);
		if (width !== 320) await expectNoAxeViolations(page, `${label} at ${width}`);
	}
	expect(await unbadgedSampleBlocks(page), `unbadged sample blocks on ${label}`).toBe(0);
}

// ================================================================ the tests

test('renter sample mode: the Sample line, no HUD wording, no request, no call', async ({
	page,
	net
}) => {
	const requests = countRequests(page, REQUEST_MATCH);
	await openListing(page, SAMPLE_ID);

	const block = section(page).locator('[data-fmr]');
	await expect(block).toHaveAttribute('data-fmr-state', 'figure');
	await expect(block.locator('[data-provenance-chip="sample"]')).toBeVisible();
	await expect(block.locator('[data-hud-tag]')).toHaveCount(0);
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toContainText(
		/^\s*Sample Fair Market Rent,/
	);
	expect(await fmrLine(page)).not.toContain('HUD');
	await expect(block).toHaveAttribute('data-provenance', 'sample');

	expect(await sectionText(page)).not.toMatch(JUDGMENT);
	await block.locator('summary').click();
	await expect(block.locator('[data-fmr-note] p')).toHaveCount(1);
	await expect(block.locator('[data-fmr-note] p')).toHaveText(FMR_NOTE_SAMPLE);
	expect(await sectionText(page)).not.toMatch(JUDGMENT);

	expect(rentcastCalls(net)).toBe(0);
	expect(requests.count).toBe(0);
	expect(net.external).toEqual([]);
});

test('renter live listing in a real ZIP: HUD tag, line from the file, one request per load, no spend', async ({
	page,
	net
}) => {
	const stub = await stubFmr(page);
	const calls = await openLive(
		page,
		net,
		[liveRow('E2E-LIVE-30301', '30301', 2)],
		'E2E-LIVE-30301'
	);

	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-hud-tag]')).toHaveText('HUD benchmark');
	await expect(page.locator('[data-fmr] [data-provenance-chip]')).toHaveCount(0);
	expect(await fmrLine(page)).toBe(hudLine(STUB_AREA_NAME, '2 bedrooms', 1200));
	await expect(page.locator('[data-fmr] [data-fmr-caveat]')).toHaveText(FMR_CAVEAT);
	expect(stub.count).toBe(1);

	// The block spent nothing and the card text has no judgment word with the note closed and open.
	expect(rentcastCalls(net)).toBe(calls);
	expect(await sectionText(page)).not.toMatch(JUDGMENT);
	await page.locator('[data-fmr] summary').click();
	expect(await sectionText(page)).not.toMatch(JUDGMENT);
	expect(await fmrText(page)).not.toMatch(COMPARISON);

	// A reload (cached listing) is one more page load: exactly one more request, still no spend.
	await page.reload();
	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(stub.count).toBe(2);
	expect(rentcastCalls(net)).toBe(calls);
});

test('the real committed file: area and rent read verbatim, one same-origin request, nothing external', async ({
	page,
	net
}) => {
	const file = JSON.parse(
		readFileSync(new URL('../../static/data/hud-fmr/fmr.json', import.meta.url), 'utf8')
	) as { fiscalYear: number; areas: (string | number)[][]; zips: number[]; zipArea: number[] };
	const SAMPLE_PREFIX = ['742', '702', '858'];
	// Version 2: ZIPs are deltas, areas are [code, name, five rents].
	let acc = 0;
	const zips = file.zips.map(
		(d, i) => [String((acc += d)).padStart(5, '0'), file.zipArea[i]!] as const
	);
	const areaOf = (index: number) => {
		const row = file.areas[index]!;
		return { name: row[1] as string, rent: row.slice(2) as number[] };
	};
	const tulsa = areaOf(zips.find(([zip]) => zip === '74103')![1]);
	expect(tulsa.name).toContain('Tulsa');

	// Phase 30: almost every real area needs the Small Area file, so the ZIP line reads from safmr.json.
	const small = JSON.parse(
		readFileSync(new URL('../../static/data/hud-fmr/safmr.json', import.meta.url), 'utf8')
	) as { fiscalYear: number; zips: number[]; rents: number[]; multi: number[] };
	let zacc = 0;
	const smallZips = small.zips.map((d) => String((zacc += d)).padStart(5, '0'));
	let macc = 0;
	const multi = new Set(small.multi.map((d) => smallZips[(macc += d)]!));
	// Rents are five per ZIP: the first absolute, the rest successive steps.
	const smallRent = (zip: string, column: number) => {
		const at = smallZips.indexOf(zip) * 5;
		return small.rents.slice(at, at + column + 1).reduce((a, b) => a + b, 0);
	};
	const smallLine = (zip: string) =>
		`HUD Small Area Fair Market Rent, FY${small.fiscalYear}, ZIP ${zip}, 2 bedrooms: ${dollars(smallRent(zip, 2))} a month including utilities`;
	const first = zips.find(
		([zip]) =>
			!SAMPLE_PREFIX.includes(zip.slice(0, 3)) && smallZips.includes(zip) && !multi.has(zip)
	)!;
	const area = areaOf(first[1]);

	const requests = countRequests(page, REQUEST_MATCH);
	const smallRequests = countRequests(page, 'hud-fmr/safmr.json');
	const historyRequests = countRequests(page, 'hud-fmr/history.json');
	const blocked = await blockRentCast(page);
	await openAnalyzer(page);
	await enter(page, addr(first[0]), '2');

	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(await fmrLine(page)).toBe(smallLine(first[0]));
	await expect(page.locator('[data-fmr] [data-fmr-area-line]')).toContainText(area.name);
	await expect(page.locator('[data-fmr] [data-hud-tag]')).toBeVisible();

	await enter(page, addr('74103'), '2');
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toContainText('ZIP 74103');
	expect(await fmrLine(page)).toBe(smallLine('74103'));
	await expect(page.locator('[data-fmr] [data-fmr-area-line]')).toContainText(tulsa.name);

	expect(requests.count).toBe(1);
	expect(smallRequests.count).toBe(1);
	expect(historyRequests.count).toBe(0);
	expect(net.external).toEqual([]);
	expect(blocked.count()).toBe(0);
});

test('investor without a key: appears while typing, one request, goes away, 5 bedrooms is a line', async ({
	page,
	net
}) => {
	const stub = await stubFmr(page);
	const requests = countRequests(page, REQUEST_MATCH);
	const blocked = await blockRentCast(page);
	await openAnalyzer(page);

	// Inputs other than the address, and the results panel, before the block appears.
	await page.locator('#price').fill('250000');
	await page.locator('#rent').fill('1800');
	await enter(page, '1 Test St, Testville, GA', '2');
	await expect(fmr(page)).toHaveCount(0);
	const valuesBefore = await formValues(page, 'address');
	const resultsBefore = await page.locator('#results').innerText();

	await page.locator('#address').fill(addr('30301'));
	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(await fmrLine(page)).toBe(hudLine(STUB_AREA_NAME, '2 bedrooms', 1200));
	await expect(page.locator('#address')).toBeFocused();
	expect(await formValues(page, 'address')).toEqual(valuesBefore);
	expect(await page.locator('#results').innerText()).toBe(resultsBefore);

	// Many edits, bedrooms 0 to 4: the memoised file is fetched once.
	for (const edit of [
		'1 Test St, Testville, GA 30301',
		'12 Test St, Testville, GA 30301',
		addr('30302')
	]) {
		await page.locator('#address').fill(edit);
	}
	for (const [beds, label] of [
		['0', 'studio'],
		['1', '1 bedroom'],
		['3', '3 bedrooms'],
		['4', '4 bedrooms']
	] as const) {
		await page.locator('#bedrooms').fill(beds);
		await expect(page.locator('[data-fmr] [data-fmr-line]')).toContainText(`${label}:`);
	}
	await expect(page.locator('#bedrooms')).toBeFocused();
	expect(stub.count).toBe(1);

	// Bedrooms 5: the over line, no number, no extra request.
	await page.locator('#bedrooms').fill('5');
	await expect(fmrState(page, 'over')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(FMR_OVER_HUD);
	expect(await fmrText(page)).not.toContain('$');
	expect(stub.count).toBe(1);

	// Remove the ZIP: nothing of the block is left.
	await page.locator('#bedrooms').fill('2');
	await expect(fmrState(page, 'figure')).toBeVisible();
	await page.locator('#address').fill('1 Test St, Testville, GA');
	await expect(fmr(page)).toHaveCount(0);

	expect(requests.count).toBe(1);
	expect(stub.count).toBe(1);
	expect(blocked.count()).toBe(0);
	expect(net.external).toEqual([]);
});

test('states: spans, not on file, a failed or invalid file; the next change retries', async ({
	page
}) => {
	const stub = await stubFmr(page, { status: 500, body: '{}' });
	await openAnalyzer(page);

	// A failed file reads as not on file, with no error text, then retries on the next change.
	await enter(page, addr('30301'), '2');
	await expect(fmrState(page, 'unknown')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(FMR_UNKNOWN);
	expect(await fmrText(page)).not.toMatch(/error|failed|try again|500/i);
	expect(stub.count).toBe(1);

	stub.status = 200;
	stub.body = '{"schema":';
	await page.locator('#bedrooms').fill('3');
	await expect.poll(() => stub.count).toBe(2);
	await expect(fmrState(page, 'unknown')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(FMR_UNKNOWN);

	stub.body = JSON.stringify(STUB_FILE);
	await page.locator('#bedrooms').fill('2');
	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(stub.count).toBe(3);
	expect(await fmrLine(page)).toBe(hudLine(STUB_AREA_NAME, '2 bedrooms', 1200));

	// With the file in hand: a spanning ZIP, an absent ZIP, and back, with no further request.
	await page.locator('#address').fill(addr('30305'));
	await expect(fmrState(page, 'spans')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(FMR_SPANS);
	await expect(page.locator('[data-fmr] [data-hud-tag]')).toHaveCount(0);
	await page.locator('#address').fill(addr('30399'));
	await expect(fmrState(page, 'unknown')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(
		'No HUD Fair Market Rent on file for this ZIP.'
	);
	await page.locator('#address').fill(addr('30302'));
	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(stub.count).toBe(3);
});

test('the note: closed by default, Enter opens it, four items in order, an ordinary HUD link', async ({
	page
}) => {
	await stubFmr(page);
	await openAnalyzer(page);
	await enter(page, addr('30301'), '2');
	await expect(fmrState(page, 'figure')).toBeVisible();

	const note = page.locator('[data-fmr] [data-fmr-note]');
	await expect(note).not.toHaveAttribute('open', /.*/);
	await note.locator('summary').focus();
	await page.keyboard.press('Enter');
	await expect(note).toHaveAttribute('open', '');
	await expect(note.locator('summary')).toBeFocused();

	const items = (await note.locator('div > p').allTextContents()).map((t) =>
		t.replace(/\s+/g, ' ').trim()
	);
	expect(items.map((t) => t.replace('(opens external site)', ''))).toEqual([
		FMR_NOTE_1,
		FMR_NOTE_2,
		FMR_NOTE_3,
		FMR_NOTE_LINK
	]);

	const endorsement = page.locator('[data-fmr] [data-fmr-endorsement]');
	await expect(endorsement).toHaveText(FMR_NOTE_5);
	await expect(endorsement).toBeVisible();

	const link = note.locator('[data-fmr-link] a');
	await expect(link).toHaveAttribute('href', FMR_NOTE_LINK_HREF);
	expect(FMR_NOTE_LINK_HREF).toBe('https://www.huduser.gov/portal/datasets/fmr.html');
	expect(await link.getAttribute('rel')).toContain('external');
	expect(await link.getAttribute('target')).toBeNull();
});

test('renter card layout and accessibility on both widths, every state', async ({ page, net }) => {
	const stub = await stubFmr(page);
	const rows = [
		liveRow('E2E-FIG', '30302', 2),
		liveRow('E2E-OVER', '30302', 5),
		liveRow('E2E-SPANS', '30305', 2),
		liveRow('E2E-UNKNOWN', '30399', 2)
	];
	await useMockedRentCastKey(page);
	await mockRentCast(page, net, { extraRows: rows });

	for (const [id, state] of [
		['E2E-FIG', 'figure'],
		['E2E-OVER', 'over'],
		['E2E-SPANS', 'spans'],
		['E2E-UNKNOWN', 'unknown']
	] as const) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await openListing(page, id);
		await page.getByRole('button', { name: 'Look it up again (1 call)' }).click();
		await expect(fmrState(page, state)).toBeVisible();
		await expectLayout(page, `renter ${state}`);
		if (state === 'figure') {
			await expect(page.locator('[data-fmr] [data-fmr-line]')).toContainText(LONG_NAME);
			await page.locator('[data-fmr] summary').click();
			await expectLayout(page, 'renter figure with the note open');
		}
	}
	expect(stub.count).toBeGreaterThan(0);
});

test('renter card loading state, then the figure', async ({ page, net }) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	await stubFmr(page, { gate });
	try {
		await openLive(page, net, [liveRow('E2E-LOAD', '30301', 2)], 'E2E-LOAD');
		await expect(fmrState(page, 'loading')).toBeVisible();
		await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveAttribute('aria-busy', 'true');
		await expectLayout(page, 'renter loading');
	} finally {
		release();
	}
	await expect(fmrState(page, 'figure')).toBeVisible();
});

test('renter card sample figure: layout and accessibility', async ({ page }) => {
	await openListing(page, SAMPLE_ID);
	await expect(fmrState(page, 'figure')).toBeVisible();
	await expectLayout(page, 'renter sample figure');
});

test('investor analyzer layout and accessibility, every state', async ({ page }) => {
	await stubFmr(page);
	await openAnalyzer(page);

	for (const [address, beds, state] of [
		[addr('30302'), '2', 'figure'],
		[addr('30302'), '5', 'over'],
		[addr('30305'), '2', 'spans'],
		[addr('30399'), '2', 'unknown']
	] as const) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await enter(page, address, beds);
		await expect(fmrState(page, state)).toBeVisible();
		await expectLayout(page, `investor ${state}`);
		if (state === 'figure') {
			await page.locator('[data-fmr] summary').click();
			await expectLayout(page, 'investor figure with the note open');
			await page.locator('[data-fmr] summary').click();
		}
	}
});

test('investor analyzer loading state, then the figure', async ({ page }) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	await stubFmr(page, { gate });
	await openAnalyzer(page);
	try {
		await enter(page, addr('30301'), '2');
		await expect(fmrState(page, 'loading')).toBeVisible();
		await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveAttribute('aria-busy', 'true');
		await expectLayout(page, 'investor loading');
	} finally {
		release();
	}
	await expect(fmrState(page, 'figure')).toBeVisible();
});

test('investor analyzer sample figure: layout, accessibility and the Sample chip', async ({
	page
}) => {
	const requests = countRequests(page, REQUEST_MATCH);
	await openAnalyzer(page);
	await enter(page, addr('74201'), '2');
	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-provenance-chip="sample"]')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-hud-tag]')).toHaveCount(0);
	expect(await fmrLine(page)).toMatch(/^Sample Fair Market Rent, FY\d{4},/);
	expect(await fmrLine(page)).not.toContain('HUD');
	await expectLayout(page, 'investor sample figure');
	expect(requests.count).toBe(0);
});

test('a key and stored rows change nothing: no RentCast call, the call meter is unchanged', async ({
	page,
	net
}) => {
	const stub = await stubFmr(page);
	const rc = await mockRentCast(page, net);
	await useMockedRentCastKey(page);
	const meter = page.getByRole('region', { name: 'Data source' });

	await openAnalyzer(page);
	await expect(meter).toContainText('RentCast calls:');
	const meterBefore = ((await meter.textContent()) ?? '').replace(/\s+/g, ' ');
	const callsBefore = rc.count();

	for (let i = 0; i < 3; i++) {
		await openAnalyzer(page);
		await enter(page, addr('30301'), '2');
		await expect(fmrState(page, 'figure')).toBeVisible();
		expect(rc.count()).toBe(callsBefore);
		expect(((await meter.textContent()) ?? '').replace(/\s+/g, ' ')).toBe(meterBefore);
	}
	expect(stub.count).toBe(3);
	expect(net.external).toEqual([]);
});

// ============================================================ Phase 30: safmr.json and history.json
// The Small Area file and the history file on the built site (D-03, D-05, D-07, D-08, D-19, D-22):
// exact request URLs with an empty query string, the lazy timing, failure and retry, and layout.

const SAFMR_PATH = '**/data/hud-fmr/safmr.json';
const HISTORY_PATH = '**/data/hud-fmr/history.json';
const DATA_DIR = 'data/hud-fmr/';
// Area A (30301) has no Small Area figures; area B (30302) has them; 30305 spans two areas.
const STUB_FILE_SMALL = { ...STUB_FILE, noSmall: [0] };
// ZIPs 30302 and 30305 (delta 3); each ZIP is five rents, the first absolute and the rest steps:
// 30302 reads 950, 1000, 1100, 1300, 1600. Multi lists index 1 (30305).
const STUB_SAFMR = {
	schema: 'tran-hud-safmr',
	version: 1,
	fiscalYear: 2027,
	zips: [30302, 3],
	rents: [950, 50, 100, 200, 300, 1000, 1, 1, 1, 1],
	multi: [1]
};
// Fiscal years 2025 to 2027; area A has a gap year (all zeros), area B is complete.
const STUB_HISTORY = {
	schema: 'tran-hud-history',
	version: 1,
	fiscalYear: 2027,
	years: [2025, 2026, 2027],
	codes: ['E2E-A', 'E2E-B'],
	rents: [
		...[0, 0, 0, 0, 0],
		...[880, 980, 1180, 1480, 1780],
		...[900, 1000, 1200, 1500, 1800],
		...[881, 981, 1181, 1481, 1781],
		...[890, 990, 1190, 1490, 1790],
		...[901, 1001, 1201, 1501, 1801]
	]
};

/** Answers one data file with a deterministic body (or a failure) and counts the route's requests. */
async function stubFile(page: Page, glob: string, body: unknown, init: Partial<Stub> = {}) {
	const stub: Stub = { count: 0, status: 200, body: JSON.stringify(body), ...init };
	await page.route(glob, async (route) => {
		stub.count++;
		if (stub.gate) await stub.gate;
		await route.fulfill({ status: stub.status, contentType: 'application/json', body: stub.body });
	});
	return stub;
}

/** The three data files, all stubbed; every request to data/hud-fmr/ is recorded. */
async function stubAll(
	page: Page,
	init: { fmr?: Partial<Stub>; safmr?: Partial<Stub>; history?: Partial<Stub> } = {}
) {
	const urls: string[] = [];
	page.on('request', (r) => {
		if (r.url().includes(DATA_DIR)) urls.push(r.url());
	});
	return {
		urls,
		fmr: await stubFile(page, FILE_PATH, STUB_FILE_SMALL, init.fmr),
		safmr: await stubFile(page, SAFMR_PATH, STUB_SAFMR, init.safmr),
		history: await stubFile(page, HISTORY_PATH, STUB_HISTORY, init.history)
	};
}

/** D-22 and D-19: every recorded data request is the bare file URL, no query, no hash, no ZIP or area. */
function expectBareUrls(urls: string[]) {
	for (const raw of urls) {
		const u = new URL(raw);
		expect(u.search, raw).toBe('');
		expect(u.hash, raw).toBe('');
		expect(u.pathname, raw).toMatch(/\/data\/hud-fmr\/(fmr|safmr|history)\.json$/);
		expect(raw, raw).not.toMatch(/3030\d|E2E-|GA/);
	}
}
const urlsOf = (urls: string[], file: string) =>
	urls.filter((u) => new URL(u).pathname.endsWith(`/${DATA_DIR}${file}.json`));

const historyToggle = (page: Page) => page.locator('[data-fmr] [data-fmr-history-toggle]');
// The wrapper the toggle's aria-controls names (always present); the lazy table reports its state inside it.
const historyPanel = (page: Page) => page.locator('[data-fmr] #fmr-history');
const historyState = (page: Page) => historyPanel(page).locator('[data-fmr-history-state]');
const areaLine = (page: Page) => page.locator('[data-fmr] [data-fmr-area-line]');

/** No judgment or comparison wording anywhere in the block, whatever state it is in. */
async function expectNeutral(page: Page) {
	const text = await fmrText(page);
	expect(text).not.toMatch(JUDGMENT);
	expect(text).not.toMatch(COMPARISON);
}

async function openAnalyzerHydrated(page: Page) {
	await openAnalyzer(page);
	await expectHydrated(page);
}

test('a ZIP whose area has no Small Area figures: one fmr.json request, no safmr.json, no history.json, the fallback note', async ({
	page
}) => {
	const s = await stubAll(page);
	await openAnalyzerHydrated(page);
	await enter(page, addr('30301'), '2');

	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr]')).toHaveAttribute('data-fmr-kind', 'metro-fallback');
	await expect(page.locator('[data-fmr] [data-fmr-fallback]')).toHaveText(FMR_FALLBACK_NOTE);
	expect(await fmrLine(page)).toBe(hudLine(STUB_AREA_NAME, '2 bedrooms', 1200));
	await expectNeutral(page);

	expect([s.fmr.count, s.safmr.count, s.history.count]).toEqual([1, 0, 0]);
	expectBareUrls(s.urls);
	expect(urlsOf(s.urls, 'fmr')).toHaveLength(1);
	await expectLayout(page, 'investor metro fallback');
});

test('a ZIP that needs Small Area figures: the area line first, then the Small Area line, one safmr.json request', async ({
	page
}) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const s = await stubAll(page, { safmr: { gate } });
	await openAnalyzerHydrated(page);
	await enter(page, addr('30302'), '2');

	try {
		await expect(fmrState(page, 'small-loading')).toBeVisible();
		await expect(areaLine(page)).toContainText(LONG_NAME);
		await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveAttribute('aria-busy', 'true');
		await expectLayout(page, 'investor small-loading');
	} finally {
		release();
	}

	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr]')).toHaveAttribute('data-fmr-kind', 'safmr');
	expect(await fmrLine(page)).toBe(
		'HUD Small Area Fair Market Rent, FY2027, ZIP 30302, 2 bedrooms: $1,100 a month including utilities'
	);
	await expect(areaLine(page)).toContainText(LONG_NAME);
	await expect(areaLine(page)).toContainText('$1,201 a month');
	await expectNeutral(page);

	// More edits and bedroom changes reuse the held file.
	await page.locator('#bedrooms').fill('3');
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toContainText('3 bedrooms: $1,300');
	expect([s.fmr.count, s.safmr.count, s.history.count]).toEqual([1, 1, 0]);
	expectBareUrls(s.urls);
	expect(urlsOf(s.urls, 'safmr')).toHaveLength(1);
	await expectLayout(page, 'investor Small Area line');
});

test('renter live listing in a needing ZIP: the Small Area line, one request each for fmr.json and safmr.json', async ({
	page,
	net
}) => {
	const s = await stubAll(page);
	await openLive(page, net, [liveRow('E2E-LIVE-30302', '30302', 2)], 'E2E-LIVE-30302');

	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr]')).toHaveAttribute('data-fmr-kind', 'safmr');
	expect(await fmrLine(page)).toContain('ZIP 30302, 2 bedrooms: $1,100 a month');
	expect(await sectionText(page)).not.toMatch(JUDGMENT);
	expect([s.fmr.count, s.safmr.count, s.history.count]).toEqual([1, 1, 0]);
	expectBareUrls(s.urls);
	expect(net.external).toEqual([]);
	await expectLayout(page, 'renter Small Area line');
});

test('a spanning ZIP shows the spans line and offers no history control', async ({ page }) => {
	const s = await stubAll(page);
	await openAnalyzerHydrated(page);
	await enter(page, addr('30305'), '2');

	await expect(fmrState(page, 'spans')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toHaveText(FMR_SPANS);
	await expect(historyToggle(page)).toHaveCount(0);
	expect(s.history.count).toBe(0);
	await expectNeutral(page);
	expectBareUrls(s.urls);
	await expectLayout(page, 'investor spans');
});

test('past years: nothing before the press, one request on the first open, none after hide and show', async ({
	page
}) => {
	const s = await stubAll(page);
	await openAnalyzerHydrated(page);
	await enter(page, addr('30301'), '2');
	await expect(fmrState(page, 'figure')).toBeVisible();

	await expect(historyToggle(page)).toHaveText(FMR_HISTORY_SHOW);
	await expect(historyToggle(page)).toHaveAttribute('aria-expanded', 'false');
	expect(s.history.count).toBe(0);

	await historyToggle(page).click();
	await expect(historyState(page)).toHaveAttribute('data-fmr-history-state', 'table');
	await expect(historyToggle(page)).toHaveText(FMR_HISTORY_HIDE);
	expect(s.history.count).toBe(1);

	const panel = historyPanel(page);
	await expect(panel.locator('caption')).toContainText(STUB_AREA_NAME);
	await expect(
		panel.getByRole('columnheader', { name: /2 bedrooms \(selected size\)/ })
	).toBeVisible();
	await expect(panel.getByRole('columnheader', { name: /Studio$/ })).toBeVisible();
	const gapRow = panel.locator('tr', { has: page.getByRole('rowheader', { name: 'FY2025' }) });
	await expect(gapRow.locator('td')).toHaveText('Not comparable');
	await expect(page.locator('[data-fmr] [data-fmr-history-gap]')).toBeVisible();
	await expect(
		panel.locator('tr', { has: page.getByRole('rowheader', { name: 'FY2027' }) })
	).toContainText('$1,200');
	await expectNeutral(page);
	await expectLayout(page, 'investor history open with a gap row');

	await historyToggle(page).click();
	await expect(historyToggle(page)).toHaveText(FMR_HISTORY_SHOW);
	await expect(panel).toBeHidden();
	await historyToggle(page).click();
	await expect(panel).toBeVisible();
	expect(s.history.count).toBe(1);

	expectBareUrls(s.urls);
	expect(urlsOf(s.urls, 'history')).toHaveLength(1);
});

test('past years for a Small Area line name the HUD area, and every data request stays bare', async ({
	page
}) => {
	const s = await stubAll(page);
	await openAnalyzerHydrated(page);
	await enter(page, addr('30302'), '2');
	await expect(fmrState(page, 'figure')).toBeVisible();
	await historyToggle(page).click();
	await expect(historyState(page)).toHaveAttribute('data-fmr-history-state', 'table');
	await expect(historyPanel(page).locator('caption')).toContainText(LONG_NAME);
	await expect(historyPanel(page).locator('[data-fmr-history-gap]')).toHaveCount(0);

	// All three files were fetched, each once, by their bare URL (D-22, D-19).
	expect(s.urls).toHaveLength(3);
	for (const file of ['fmr', 'safmr', 'history']) expect(urlsOf(s.urls, file)).toHaveLength(1);
	expectBareUrls(s.urls);
});

test('safmr.json answering 404: the could-not-be-loaded line, no figure, and Try again recovers', async ({
	page
}) => {
	const s = await stubAll(page, { safmr: { status: 404, body: '{}' } });
	await openAnalyzerHydrated(page);
	await enter(page, addr('30302'), '2');

	await expect(fmrState(page, 'safmr-failed')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-fmr-failed]')).toHaveText(FMR_SMALL_FAILED);
	expect(await fmrText(page)).not.toMatch(/\$|No HUD Fair Market Rent on file/);
	await expect(historyToggle(page)).toHaveCount(0);
	expect(s.safmr.count).toBe(1);
	await expectLayout(page, 'investor Small Area failed');

	s.safmr.status = 200;
	s.safmr.body = JSON.stringify(STUB_SAFMR);
	await page.getByRole('button', { name: FMR_RETRY }).click();
	await expect(fmrState(page, 'figure')).toBeVisible();
	expect(await fmrLine(page)).toContain('ZIP 30302, 2 bedrooms: $1,100 a month');
	await expect(page.locator('[data-fmr] [data-fmr-line]')).toBeFocused();
	expect(s.safmr.count).toBe(2);
	expectBareUrls(s.urls);
});

test('history.json answering 404: the panel says so with Try again, then the table appears', async ({
	page
}) => {
	const s = await stubAll(page, { history: { status: 404, body: '{}' } });
	await openAnalyzerHydrated(page);
	await enter(page, addr('30301'), '2');
	await expect(fmrState(page, 'figure')).toBeVisible();

	await historyToggle(page).click();
	await expect(historyState(page)).toHaveAttribute('data-fmr-history-state', 'failed');
	await expect(historyPanel(page).getByRole('button', { name: FMR_RETRY })).toBeVisible();
	expect(s.history.count).toBe(1);
	await expectLayout(page, 'investor history failed');

	s.history.status = 200;
	s.history.body = JSON.stringify(STUB_HISTORY);
	await historyPanel(page).getByRole('button', { name: FMR_RETRY }).click();
	await expect(historyState(page)).toHaveAttribute('data-fmr-history-state', 'table');
	expect(s.history.count).toBe(2);
	expectBareUrls(s.urls);
});

test('sample figures request neither safmr.json nor history.json and offer no history control', async ({
	page
}) => {
	const s = await stubAll(page);
	await openAnalyzerHydrated(page);
	await enter(page, addr('74201'), '2');

	await expect(fmrState(page, 'figure')).toBeVisible();
	await expect(page.locator('[data-fmr] [data-provenance-chip="sample"]')).toBeVisible();
	await expect(historyToggle(page)).toHaveCount(0);
	expect([s.fmr.count, s.safmr.count, s.history.count]).toEqual([0, 0, 0]);
	expect(s.urls).toEqual([]);
});

test('the service worker does not precache safmr.json or history.json', async ({ page }) => {
	const res = await page.request.get('service-worker.js');
	expect(res.ok()).toBe(true);
	const worker = await res.text();
	// The built worker lists every static file, then drops the HUD directory with the shared filter.
	const listed = [...worker.matchAll(/\{path:`([^`]+)`\}/g)].map((m) => ({ path: m[1]! }));
	for (const file of ['fmr', 'safmr', 'history'])
		expect(
			listed.some((e) => e.path === `${DATA_DIR}${file}.json`),
			file
		).toBe(true);
	expect(worker).toContain('hud-fmr[');
	const kept = precacheFiles(listed);
	expect(kept.length).toBeGreaterThan(10);
	expect(kept.filter((p) => p.includes('hud-fmr'))).toEqual([]);
});
