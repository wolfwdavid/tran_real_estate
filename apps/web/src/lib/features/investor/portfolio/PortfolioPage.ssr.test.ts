// SSR shell of the portfolio page: only the loading line renders before mount (no empty-state flash),
// and no portfolio source file holds network access (D-18).
import { readdirSync, readFileSync } from 'node:fs';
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

	test('no non-test source in the portfolio feature has gateway, rentcast or fetch', () => {
		const dir = new URL('./', import.meta.url);
		const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
			(f) => /\.(ts|svelte)$/.test(f) && !/\.test\.ts$/.test(f)
		);
		expect(files).toContain('PortfolioPage.svelte');
		expect(files).toContain('portfolioRepo.ts');
		for (const f of files) {
			expect(readFileSync(new URL(f, dir), 'utf8'), f).not.toMatch(
				/fetch\(|rentcast|gateway|DataGateway|@html/i
			);
		}
	});
});
