// SSR shell of the portfolio page: only the loading line renders before mount (no empty-state flash),
// and the page source holds no network access (D-18).
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, test, vi } from 'vitest';

vi.mock('#lib/data/index.ts', () => ({ getDataRuntime: () => ({ mode: null }) }));
vi.mock('$app/navigation', () => ({ replaceState: () => undefined }));

const { default: PortfolioPage } = await import('./PortfolioPage.svelte');

const body = render(PortfolioPage, {} as never).body.replace(/<!--[\s\S]*?-->/g, '');

describe('PortfolioPage SSR', () => {
	test('shows the heading and the loading line only', () => {
		expect(body).toContain('Portfolio');
		expect(body).toContain('Loading your investor data…');
		expect(body).not.toContain('No properties yet');
		expect(body).not.toContain('Add a property you own');
		expect(body).not.toContain('data-property-card');
	});

	test('source has no gateway, rentcast or fetch', () => {
		const src = readFileSync(new URL('./PortfolioPage.svelte', import.meta.url), 'utf8');
		expect(src).not.toMatch(/fetch\(|rentcast|gateway|DataGateway|@html/i);
	});
});
