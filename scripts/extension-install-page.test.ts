// Plan 22-06 (PUB-04): /extension/ is held to docs/EXTENSION-INSTALL.md. Reads sources and the
// committed screenshots only; mirrors the helpers in extension-docs.test.ts.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
	BEHAVIOUR,
	checksumCommands,
	NOT_AFFILIATED,
	PAGE,
	PERMISSIONS,
	RELEASES_URL,
	SHOTS,
	STEPS,
	SUMS_NAME,
	UPDATING_STEPS,
	zipName
} from '../apps/web/src/lib/content/extension/install.ts';

const ROOT = join(import.meta.dirname, '..');
const WEB = join(ROOT, 'apps', 'web');
const read = (...p: string[]): string => {
	const path = join(...p);
	return existsSync(path) ? readFileSync(path, 'utf8') : '';
};
const collapse = (s: string): string => s.replace(/\s+/g, ' ');

const BANNED = /\b(block|blocks|blocker|ad-free|remove|removes|official)\b|Zillow['’]s/i;
const HEX64 = /\b[0-9a-f]{64}\b/i;
const guide = collapse(read(ROOT, 'docs', 'EXTENSION-INSTALL.md'));
const installSrc = read(WEB, 'src', 'lib', 'content', 'extension', 'install.ts');
const pageSrc = read(WEB, 'src', 'routes', '(marketing)', 'extension', '+page.svelte');
const SHOT_DIR = join(WEB, 'static', 'extension-install');
const all = [...SHOTS.chrome, ...SHOTS.edge];

/** Every string the page can print, flattened. */
const copy = collapse(
	JSON.stringify([PAGE, UPDATING_STEPS, BEHAVIOUR, PERMISSIONS, STEPS, SHOTS]) +
		// class strings hold the Tailwind utility `block`, which is not copy
		pageSrc.replace(/class=("[^"]*"|\{[^}]*\})/g, '')
);

describe('non-vacuity', () => {
	test('each scan regex matches a sample', () => {
		for (const w of ['block', 'remove', 'official', "Zillow's"]) expect(`a ${w} b`).toMatch(BANNED);
		expect('a'.repeat(64)).toMatch(HEX64);
		expect(guide.length).toBeGreaterThan(500);
		expect(pageSrc.length).toBeGreaterThan(500);
	});
});

describe('parity with docs/EXTENSION-INSTALL.md', () => {
	const v = '1.2.3';

	test('the three checksum commands match the guide', () => {
		for (const { command } of checksumCommands(v)) {
			// The guide carries <version>; the page substitutes the real one.
			expect(guide).toContain(command.replace(v, '<version>'));
		}
		expect(checksumCommands(v)).toHaveLength(3);
	});

	test('file names, Releases URL and the non-affiliation sentence match', () => {
		expect(guide).toContain(zipName('<version>'));
		expect(guide).toContain(SUMS_NAME);
		expect(guide).toContain(RELEASES_URL);
		expect(guide).toContain(NOT_AFFILIATED);
		expect(NOT_AFFILIATED).toBe('Not affiliated with or endorsed by Zillow Group.');
	});

	test('permissions match the guide', () => {
		expect(PERMISSIONS.map((p) => p.name)).toEqual(['storage', '*://*.zillow.com/*']);
		// The guide describes the two permissions in words; the manifest owns the match pattern.
		expect(guide).toContain('extension storage');
		expect(guide).toContain('It runs only on zillow.com pages.');
	});

	test('browser pages and Developer mode placement match the guide', () => {
		expect(guide).toContain('chrome://extensions');
		expect(guide).toContain('edge://extensions');
		expect(guide).toContain('top right in Chrome and Brave, left side in Edge');
		expect(JSON.stringify(STEPS.chrome)).toContain('chrome://extensions');
		expect(JSON.stringify(STEPS.chrome)).toContain('at the top right');
		expect(JSON.stringify(STEPS.edge)).toContain('edge://extensions');
		expect(JSON.stringify(STEPS.edge)).toContain('on the left side');
		expect(STEPS.chrome).toHaveLength(6);
		expect(STEPS.edge).toHaveLength(6);
	});
});

describe('copy policy', () => {
	test('no banned words anywhere on the page or its module', () => {
		expect(copy).not.toMatch(BANNED);
		expect(installSrc).not.toMatch(BANNED);
	});

	test('no releases/latest, no printed hash, no fetch', () => {
		expect(copy + installSrc).not.toContain('releases/latest');
		expect(copy + installSrc).not.toMatch(HEX64);
		expect(pageSrc).not.toMatch(/\bfetch\(|api\.github\.com/);
	});

	test('the page links the Releases list and prints the exact non-affiliation line', () => {
		expect(pageSrc).toContain('href={RELEASES_URL}');
		expect(pageSrc).toContain('{NOT_AFFILIATED}');
	});

	test('the page does not say a release for the built version exists', () => {
		const text = collapse(pageSrc);
		expect(text).not.toMatch(/ext-v\{EXTENSION_VERSION\}/);
		expect(text).toContain('the newest release listed there');
		expect(text).toContain('If the newest release on the list has a different version number');
	});

	test('the page takes the version from build-info and images through asset()', () => {
		expect(pageSrc).toContain("import { EXTENSION_VERSION } from '#lib/build-info.ts'");
		expect(pageSrc).toContain('asset(');
	});
});

describe('screenshots', () => {
	test('three per browser', () => {
		expect(SHOTS.chrome).toHaveLength(3);
		expect(SHOTS.edge).toHaveLength(3);
	});

	test.each(all.map((s) => [s.file, s] as const))('%s', (file, s) => {
		const path = join(SHOT_DIR, file);
		expect(existsSync(path), 'file exists').toBe(true);
		const buf = readFileSync(path);
		expect(buf.subarray(1, 4).toString('latin1')).toBe('PNG');
		expect(buf.readUInt32BE(16)).toBe(s.width);
		expect(buf.readUInt32BE(20)).toBe(s.height);
		expect(statSync(path).size).toBeLessThanOrEqual(80 * 1024);
		expect(file.toLowerCase()).not.toContain('zillow');
		expect(s.alt.length).toBeGreaterThan(0);
		expect(s.alt.length).toBeLessThan(125);
		expect(s.alt.toLowerCase()).not.toContain('zillow');
	});

	test('all six total at most 480 KB', () => {
		const total = all.reduce((n, s) => n + statSync(join(SHOT_DIR, s.file)).size, 0);
		expect(total).toBeLessThanOrEqual(480 * 1024);
	});

	test('every step that points at a screenshot has one for its browser', () => {
		for (const b of ['chrome', 'edge'] as const) {
			const shots = STEPS[b]
				.map((s) => ('shot' in s ? s.shot : undefined))
				.filter((n) => n !== undefined);
			expect(shots).toEqual([0, 1, 2]);
		}
	});
});
