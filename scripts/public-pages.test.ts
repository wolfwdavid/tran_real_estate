// Phase 22 (PUB-01, PUB-02): source-scan copy and purity gate for the public pages. Reads sources
// only. Plans 04 and 06 append blocks for the trust and extension pages to PAGES and below.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from '../packages/core/src/fair-housing/version.ts';

const ROOT = join(import.meta.dirname, '..');
const WEB = join(ROOT, 'apps', 'web');
const read = (...p: string[]): string => {
	const path = join(...p);
	return existsSync(path) ? readFileSync(path, 'utf8') : '';
};
const collapse = (s: string): string => s.replace(/\s+/g, ' ');
/** Drops comments so a header note that names the banned words does not trip the gate. */
const code = (s: string): string =>
	s
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/(^|[\s;{}])\/\/.*$/gm, '$1');

const PAGES = {
	checker: {
		page: read(
			WEB,
			'src',
			'routes',
			'(marketing)',
			'tools',
			'fair-housing-checker',
			'+page.svelte'
		),
		island: read(WEB, 'src', 'lib', 'components', 'tools', 'FairHousingChecker.svelte'),
		content: read(WEB, 'src', 'lib', 'content', 'tools', 'fair-housing-checker.ts')
	}
} as const;

// (?<!-) skips Tailwind variants such as motion-safe: in class strings.
const FORBIDDEN =
	/(?<!-)\b(pass|passes|passed|compliant|clear|safe|safely|approved|verified|certified)\b/i;
const SIDE_EFFECTS =
	/\bfetch\(|sendBeacon|XMLHttpRequest|localStorage|sessionStorage|\{@html|\bhistory\.|\blocation\./;

describe('scan regexes are not vacuous', () => {
	test('forbidden words each match', () => {
		for (const w of [
			'pass',
			'passes',
			'passed',
			'compliant',
			'clear',
			'safe',
			'safely',
			'approved',
			'verified',
			'certified'
		]) {
			expect(`This copy is ${w} now.`, w).toMatch(FORBIDDEN);
		}
	});

	test('side-effect patterns each match', () => {
		for (const s of [
			'fetch("/x")',
			'navigator.sendBeacon(u)',
			'new XMLHttpRequest()',
			'localStorage.setItem(a, b)',
			'sessionStorage.x',
			'{@html raw}',
			'history.replaceState()',
			'window.location.href'
		]) {
			expect(s, s).toMatch(SIDE_EFFECTS);
		}
	});

	test('comment stripping keeps code and drops comments', () => {
		expect(code('a // clear\nb /* safe */ c <!-- pass -->')).not.toMatch(FORBIDDEN);
		expect(code('const u = "https://x.test";')).toContain('https://x.test');
	});
});

describe('fair housing checker page', () => {
	const { page, island, content } = PAGES.checker;
	const all = collapse(code([page, island, content].join('\n')));

	test('all three sources exist', () => {
		for (const [name, src] of Object.entries(PAGES.checker)) expect(src, name).not.toBe('');
	});

	test('no pass-state words and no "no violations"', () => {
		expect(all).not.toMatch(FORBIDDEN);
		expect(all).not.toMatch(/no violations/i);
	});

	test('the word compliance appears only inside "it is not a compliance review"', () => {
		const rest = all.replace(/it is not a compliance review/gi, '');
		expect(rest).not.toMatch(/\bcompliance\b/i);
		expect(all).toMatch(/it is not a compliance review/i);
	});

	test('island and page script make no request and use no storage, history, location or raw html', () => {
		expect(code(island)).not.toMatch(SIDE_EFFECTS);
		const pageScript = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(code(page))?.[1] ?? '';
		expect(pageScript).not.toBe('');
		expect(pageScript).not.toMatch(SIDE_EFFECTS);
		expect(code(page)).not.toContain('{@html');
	});

	test('the island is a dynamic import and never statically imported', () => {
		expect(page).toContain("import('#lib/components/tools/FairHousingChecker.svelte')");
		expect(page).not.toMatch(/^\s*import\s[^;]*FairHousingChecker/m);
		expect(page).not.toMatch(/^\s*import\s[^;]*@tran\/core\/fair-housing\/check/m);
	});

	test('the phrase list version and count are never hard-coded in a .svelte file', () => {
		for (const [name, src] of [
			['page', page],
			['island', island]
		] as const) {
			const body = code(src);
			expect(body, name).not.toContain(LEXICON_VERSION);
			expect(body, name).not.toMatch(new RegExp(`\\b${LEXICON_ENTRY_COUNT}\\b`));
		}
	});

	test('no releases/latest link in any public page source', () => {
		for (const [name, src] of Object.entries(PAGES.checker)) {
			expect(src, name).not.toContain('releases/latest');
		}
	});

	test('routes.ts lists the checker as a public page, not a tool route', () => {
		const routes = read(WEB, 'tests', 'e2e', 'routes.ts');
		const pub = /PUBLIC_PAGE_ROUTES\s*=\s*\[([^\]]*)\]/.exec(routes)?.[1] ?? '';
		const tool = /TOOL_ROUTES\s*=\s*\[([^\]]*)\]/.exec(routes)?.[1] ?? '';
		expect(pub).toContain('tools/fair-housing-checker/');
		expect(tool).not.toContain('fair-housing-checker');
	});

	test('the CSP oracle expects the checker page', () => {
		expect(read(ROOT, 'scripts', 'assert-csp.mjs')).toContain(
			"'tools/fair-housing-checker/index.html'"
		);
	});
});
