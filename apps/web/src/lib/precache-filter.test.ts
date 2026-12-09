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

	test('the dotfile rule still holds', () => {
		expect(isPrecacheable('.nojekyll')).toBe(false);
		expect(isPrecacheable('sub/.hidden')).toBe(false);
		expect(isPrecacheable('manifest.webmanifest')).toBe(true);
	});
});
