import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
	chromium,
	expect,
	test,
	type BrowserContext,
	type Locator,
	type Page
} from '@playwright/test';

/**
 * Screenshots for the /extension/ install page: the browser's OWN extensions page only (Developer
 * mode switch, Load unpacked, the loaded card). The only URLs ever navigated are chrome://extensions/
 * and edge://extensions/, and the page URL must equal that exact address before every screenshot.
 * The context starts offline, so no page can reach the network from the moment it exists; the one
 * start-up page must still be about:blank when the recorder attaches, and any http(s) request a
 * page or extension worker attempts after that fails the run. The browser's own background traffic
 * (update checks and the like) is not visible to Playwright and is not covered by this.
 * No third-party site, logo or listing is opened or captured.
 * Re-run with `pnpm ext:build` then `pnpm --filter extension capture:install`, then review the PNGs.
 * Files are written only after all three shots of a browser succeed, so a failed run never
 * overwrites or deletes existing images. Set CAPTURE_OUT_DIR to write somewhere else (a dry run
 * that leaves the committed images alone).
 */

const EXT_DIR = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const OUT_DIR = path.resolve(
	process.env.CAPTURE_OUT_DIR ||
		path.join(import.meta.dirname, '../../web/static/extension-install')
);
const MAX_BYTES = 80 * 1024;

type Shots = {
	devMode: Locator;
	loadUnpacked: Locator;
	card: Locator;
	enable: () => Promise<void>;
};

type Target = {
	name: 'chrome' | 'edge';
	channel: 'chromium' | 'msedge';
	url: string;
	shots: (page: Page) => Shots;
};

const TARGETS: Target[] = [
	{
		name: 'chrome',
		channel: 'chromium',
		url: 'chrome://extensions/',
		// Chrome's page is open shadow DOM, which Playwright locators pierce.
		shots: (page) => ({
			devMode: page.locator('extensions-toolbar'),
			loadUnpacked: page.locator('extensions-toolbar #buttonStrip'),
			card: page.locator('extensions-item').first(),
			enable: async () => {
				const toggle = page.locator('#devMode');
				if ((await toggle.getAttribute('aria-checked')) !== 'true') await toggle.click();
				await expect(toggle).toHaveAttribute('aria-checked', 'true');
			}
		})
	},
	{
		name: 'edge',
		channel: 'msedge',
		url: 'edge://extensions/',
		// Edge's page is fluent web components (open shadow DOM). Edge keeps its own dark theme here.
		shots: (page) => {
			const sw = page.locator('#dev-switch:visible').first();
			const load = page.locator('fluent-button:visible', { hasText: 'Load unpacked' });
			return {
				devMode: page.locator('developer-mode-switch:visible').first(),
				loadUnpacked: load.locator('xpath=..'),
				card: page.locator('extension-card').first(),
				enable: async () => {
					await sw.click();
					await expect(load).toBeVisible();
				}
			};
		}
	}
];

function checklist(t: Target): string {
	const f = (n: number, s: string) => `${t.name}-${n}-${s}.png`;
	return [
		`Manual capture checklist for ${t.name}:`,
		` 1. Open ${t.url} in a clean profile (no other tabs or windows in frame, light theme).`,
		' 2. Turn on Developer mode.',
		` 3. Screenshot the Developer mode switch, save as ${f(1, 'developer-mode')}.`,
		` 4. Screenshot the Load unpacked button, save as ${f(2, 'load-unpacked')}.`,
		' 5. Load the unzipped extension folder with Load unpacked.',
		` 6. Screenshot the extension's card, save as ${f(3, 'loaded')}.`,
		` 7. Put the three files in ${OUT_DIR}, each 80 KB or less.`
	].join('\n');
}

async function launch(t: Target, headless: boolean): Promise<BrowserContext> {
	return chromium.launchPersistentContext('', {
		channel: t.channel,
		headless,
		// Offline from creation: nothing a page does can reach the network, start-up included.
		offline: true,
		colorScheme: 'light',
		viewport: { width: 1280, height: 800 },
		deviceScaleFactor: 1,
		reducedMotion: 'reduce',
		args: [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`]
	});
}

for (const t of TARGETS) {
	test(`capture ${t.name} install shots`, async () => {
		if (!existsSync(path.join(EXT_DIR, 'manifest.json'))) {
			throw new Error(`No production build at ${EXT_DIR}. Run pnpm ext:build first.`);
		}
		if (path.basename(EXT_DIR).endsWith('-dev')) {
			throw new Error(`Refusing to capture a dev build (${EXT_DIR}).`);
		}

		let ctx: BrowserContext | undefined;
		try {
			ctx = await launch(t, true);
			const httpSeen: string[] = [];
			ctx.on('request', (r) => {
				if (/^https?:/i.test(r.url())) httpSeen.push(r.url());
			});
			await ctx.route(/^https?:/i, (route) => route.abort());
			// Nothing was navigated before the recorder attached: the only page is the blank start page.
			expect(ctx.pages().map((p) => p.url())).toEqual(['about:blank']);
			const page = ctx.pages()[0]!;
			await page.goto(t.url);
			expect(ctx.pages(), 'no other tab or window opened').toHaveLength(1);

			const s = t.shots(page);
			await s.enable();
			const grab = async (el: Locator, file: string) => {
				expect(page.url(), 'only the extensions page is ever captured').toBe(t.url);
				return { file, buf: await el.screenshot({ type: 'png' }) };
			};
			const out = [
				await grab(s.devMode, `${t.name}-1-developer-mode.png`),
				await grab(s.loadUnpacked, `${t.name}-2-load-unpacked.png`),
				await grab(s.card, `${t.name}-3-loaded.png`)
			];
			expect(httpSeen, 'no http(s) request may happen').toEqual([]);
			for (const o of out) {
				expect(o.buf.length, `${o.file} must be at most 80 KB`).toBeLessThanOrEqual(MAX_BYTES);
			}
			mkdirSync(OUT_DIR, { recursive: true });
			for (const o of out) writeFileSync(path.join(OUT_DIR, o.file), o.buf);
		} catch (err) {
			const list = checklist(t);
			console.error(list);
			throw new Error(
				`${t.name} capture failed (${(err as Error).message.split('\n')[0]}). Use the manual checklist printed above.\n${list}`,
				{ cause: err }
			);
		} finally {
			await ctx?.close();
		}
	});
}
