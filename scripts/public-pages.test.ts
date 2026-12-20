// Phase 22 (PUB-01, PUB-02): source-scan copy and purity gate for the public pages. Reads sources
// only. Plans 04 and 06 append blocks for the trust and extension pages to PAGES and below.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { LEXICON_ENTRY_COUNT, LEXICON_VERSION } from '../packages/core/src/fair-housing/version.ts';
import { CROSS_CHECK_EXEMPT, CROSS_CHECK_ROUTES } from './assert-budget.mjs';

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
	trust: {
		page: read(WEB, 'src', 'routes', '(marketing)', 'trust', '+page.svelte'),
		claims: read(WEB, 'src', 'lib', 'content', 'trust', 'claims.ts')
	},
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

const FORBIDDEN =
	/\b(pass|passes|passed|compliant|clear|safe|safely|approved|verified|certified)\b/i;
/** The Tailwind variant motion-safe: is class syntax, not copy; it is the only thing removed. */
const noVariants = (s: string): string => s.replace(/\bmotion-safe:(?=[\w[-])/g, '');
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

	test('hyphenated pass-state wording is caught; only the motion-safe: variant is ignored', () => {
		for (const s of [
			'Fair Housing-compliant copy',
			'The all-clear for your ad',
			'pre-approved wording',
			'FHA-approved',
			'fail-safe',
			're-verified',
			'This is motion-safe: wording in a sentence.'
		]) {
			expect(noVariants(s), s).toMatch(FORBIDDEN);
		}
		const cls = 'ease-out motion-safe:active:translate-y-px sm:w-auto';
		expect(cls).toMatch(FORBIDDEN);
		expect(noVariants(cls)).not.toMatch(FORBIDDEN);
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
	// page + island + content module hold every string the route can show or emit: the meta
	// description, ogAlt and JSON-LD text, and the loading, noscript, failed and findings copy.
	const all = collapse(noVariants(code([page, island, content].join('\n'))));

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

describe('trust page source', () => {
	const { page, claims } = PAGES.trust;
	const ONLY_SENTENCE = 'This site has no analytics switched on at the moment.';
	const checks = [
		['caption', /<caption/],
		['column headers', /scope="col"/],
		['row headers', /scope="row"/],
		['analytics gate', /ANALYTICS\.host/],
		['claims import', /content\/trust\/claims/]
	] as const;

	test.each(checks)('page has %s', (_n, re) => {
		expect(page).toMatch(re);
	});

	test('non-vacuity: the checks reject an empty page', () => {
		for (const [, re] of checks) expect('<main></main>').not.toMatch(re);
	});

	test('the h1 is exactly the page name', () => {
		expect(/<h1\b[^>]*>([^<]*)<\/h1>/.exec(page)?.[1]).toBe('What Tran never does');
	});

	test('no tracking or analytics claim outside the single conditional sentence', () => {
		const re = /no tracking|no analytics/i;
		const stripped = collapse(code(page)).replace(ONLY_SENTENCE, '');
		expect(page).toContain(ONLY_SENTENCE);
		expect(stripped).not.toMatch(re);
		expect(code(claims)).not.toMatch(re);
		expect(re.test('We do no tracking')).toBe(true);
	});

	test('no releases/latest link', () => {
		expect(page + claims).not.toContain('releases/latest');
	});

	test('the table intro accounts for the site host and claims no "only places"', () => {
		const text = collapse(code(page));
		expect(text).toContain("from this site's own address");
		expect(text).not.toMatch(/only places/i);
	});

	test('routes, footer and CSP oracle know the page', () => {
		expect(read(WEB, 'tests', 'e2e', 'routes.ts')).toMatch(/PUBLIC_PAGE_ROUTES[^\]]*'trust\/'/);
		expect(read(WEB, 'src', 'lib', 'components', 'layout', 'SiteFooter.svelte')).toContain(
			"id: '/(marketing)/trust'"
		);
		expect(read(ROOT, 'scripts', 'assert-csp.mjs')).toContain("'trust/index.html'");
	});
});

describe('extension install page source', () => {
	const page = read(WEB, 'src', 'routes', '(marketing)', 'extension', '+page.svelte');
	const hasOrderedLists = (src: string) => (src.match(/<ol\b/g) ?? []).length;

	test('the chrome and edge sections are separate headings with their own list', () => {
		expect(page).toMatch(/<h2 id=\{b\.id\}>/);
		expect(page).toContain("id: 'chrome'");
		expect(page).toContain("id: 'edge'");
		// One <ol> inside the per-browser loop, one for Updating.
		expect(hasOrderedLists(page)).toBe(2);
		expect(hasOrderedLists('<main></main>')).toBe(0);
	});

	test('LegalPage list spacing added for the steps is scoped to ol, so legal pages keep their ul spacing', () => {
		const legal = read(WEB, 'src', 'lib', 'components', 'legal', 'LegalPage.svelte');
		expect(legal).toContain('.legal :global(ol > li + li)');
		expect(legal).not.toMatch(/:global\(li \+ li\)/);
	});

	test('the h1 comes from the content module and is exact', () => {
		expect(page).toContain('title={PAGE.h1}');
		expect(read(WEB, 'src', 'lib', 'content', 'extension', 'install.ts')).toContain(
			"h1: 'Install the Sponsored Listing Filter extension'"
		);
	});

	test('routes, footer and CSP oracle know the page', () => {
		expect(read(WEB, 'tests', 'e2e', 'routes.ts')).toMatch(/PUBLIC_PAGE_ROUTES[^\]]*'extension\/'/);
		expect(read(WEB, 'src', 'lib', 'components', 'layout', 'SiteFooter.svelte')).toContain(
			"id: '/(marketing)/extension'"
		);
		expect(read(ROOT, 'scripts', 'assert-csp.mjs')).toContain("'extension/index.html'");
	});
});

describe('budget gate lists (PUB-05, D-19)', () => {
	const hard =
		/export const HARD = \[([\s\S]*?)\];/.exec(read(ROOT, 'scripts', 'assert-budget.mjs'))?.[1] ??
		'';

	test('transfer cross-check gates trust and extension but not the lazy checker', () => {
		expect(CROSS_CHECK_ROUTES).toContain('trust/');
		expect(CROSS_CHECK_ROUTES).toContain('extension/');
		expect(CROSS_CHECK_ROUTES).not.toContain('tools/fair-housing-checker/');
		expect(CROSS_CHECK_EXEMPT).toContain('tools/fair-housing-checker/');
		// non-vacuity: the list is not empty
		expect(CROSS_CHECK_ROUTES).toContain('tools/dscr/');
	});

	test('the oracle HARD list matches trust, extension and the checker', () => {
		const patterns = [...hard.matchAll(/\/(.+)\/,?\s*$/gm)].map((m) => new RegExp(m[1]));
		const gatedRoute = (r: string) => patterns.some((p) => p.test(r));
		expect(gatedRoute('trust/index.html')).toBe(true);
		expect(gatedRoute('extension/index.html')).toBe(true);
		expect(gatedRoute('tools/fair-housing-checker/index.html')).toBe(true);
		expect(gatedRoute('legal/privacy/index.html')).toBe(false);
	});
});
