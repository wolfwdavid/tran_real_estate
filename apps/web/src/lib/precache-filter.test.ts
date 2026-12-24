import { describe, expect, test } from 'vitest';
import { isPrecacheable } from './precache-filter';

describe('isPrecacheable', () => {
	test('install screenshots are not precached, with or without a leading slash', () => {
		expect(isPrecacheable('/extension-install/chrome-1-developer-mode.png')).toBe(false);
		expect(isPrecacheable('extension-install/edge-3-loaded.png')).toBe(false);
	});

	test('a similarly named path is still precached', () => {
		expect(isPrecacheable('/icons/extension-install.png')).toBe(true);
		expect(isPrecacheable('icons/my-extension-install/x.png')).toBe(true);
	});

	test('the HUD fair market rent file is not precached, with or without a leading slash', () => {
		expect(isPrecacheable('data/hud-fmr/fmr.json')).toBe(false);
		expect(isPrecacheable('/data/hud-fmr/fmr.json')).toBe(false);
	});

	test('the Small Area and history files are not precached either', () => {
		for (const f of ['safmr', 'history']) {
			expect(isPrecacheable(`data/hud-fmr/${f}.json`)).toBe(false);
			expect(isPrecacheable(`/data/hud-fmr/${f}.json`)).toBe(false);
		}
	});

	test('a similarly named hud-fmr path is still precached', () => {
		expect(isPrecacheable('data/hud-fmr-notes.png')).toBe(true);
		expect(isPrecacheable('icons/my-hud-fmr/x.png')).toBe(true);
	});

	test('the dotfile rule still holds', () => {
		expect(isPrecacheable('.nojekyll')).toBe(false);
		expect(isPrecacheable('sub/.hidden')).toBe(false);
		expect(isPrecacheable('manifest.webmanifest')).toBe(true);
	});
});
