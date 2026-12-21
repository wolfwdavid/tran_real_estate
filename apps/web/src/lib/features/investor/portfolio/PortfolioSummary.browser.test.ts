// Real-browser check of the hide-addresses wiring (28-UI-SPEC "Surface 2"): ticking #hide-addresses
// numbers the row headers and the lease rows, and no name, address or unit label is left on the page.
import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { buildSampleProperties } from './fixtures/sample-portfolio';
import PortfolioSummary from './PortfolioSummary.svelte';
import type { ViewProperty } from './portfolio-view';

const TODAY = '2026-12-21';
const secret = (p: ViewProperty): ViewProperty => ({
	...p,
	name: `Secret Name ${p.id}`,
	address: `1 Secret Address ${p.id}`,
	units: p.units.map((u, i) => ({ ...u, label: `9 Larkspur Way #${i + 1}` }))
});
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const lines = (el: HTMLElement) => el.innerText.trim().split(/\r?\n/);

test('ticking Hide addresses numbers properties and units and removes every free-text label', async () => {
	const properties = buildSampleProperties(TODAY).map(secret);
	await render(PortfolioSummary, { props: { properties, today: TODAY, sample: false } });
	const box = document.querySelector<HTMLInputElement>('#hide-addresses')!;
	expect(box.checked).toBe(false);
	expect(document.body.innerText).toContain('1 Secret Address');
	expect(document.body.innerText).toContain('Larkspur');

	await userEvent.click(box);
	expect(box.checked).toBe(true);

	const rows = all('[data-summary-row] th[scope="row"]');
	expect(rows).toHaveLength(properties.length);
	rows.forEach((r, i) => expect(lines(r)[0]).toBe(`Property ${i + 1}`));
	const leaseRows = all('[data-lease-row]');
	expect(leaseRows.length).toBeGreaterThan(0);
	for (const l of leaseRows) expect(l.innerText).toMatch(/^Property \d+, Unit \d+(\D|$)/);
	const body = document.body.innerText;
	for (const needle of ['Secret', 'Larkspur']) expect(body).not.toContain(needle);

	await userEvent.click(box);
	expect(document.body.innerText).toContain('1 Secret Address');
});
