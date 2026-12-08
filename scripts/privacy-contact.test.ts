// Plan 21-01 (DOCS-01, EXT-11): the privacy contact route, the extension Releases links, the footer
// anchor and the e2e external-host allowlist. Text oracle over the sources.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const WEB = join(ROOT, 'apps', 'web');
const read = (...p: string[]): string => {
	const path = join(...p);
	return existsSync(path) ? readFileSync(path, 'utf8') : '';
};
const collapse = (s: string): string => s.replace(/\s+/g, ' ');

const ISSUES = 'https://github.com/wolfwdavid/tran_real_estate/issues';
const RELEASES = 'https://github.com/wolfwdavid/tran_real_estate/releases';
const LAUNCH = /before public launch/i;

const privacy = collapse(
	read(WEB, 'src', 'routes', '(marketing)', 'legal', 'privacy', '+page.svelte')
);
const footer = collapse(read(WEB, 'src', 'lib', 'components', 'layout', 'SiteFooter.svelte'));
const routes = read(WEB, 'tests', 'e2e', 'routes.ts');
const guide = read(ROOT, 'docs', 'EXTENSION-INSTALL.md');

describe('privacy page contact (D-01, D-02, D-03)', () => {
	test('links the public issue tracker', () => {
		expect(privacy).toContain(`href="${ISSUES}"`);
	});

	test('the launch placeholder is gone', () => {
		expect(privacy).not.toMatch(LAUNCH);
		expect(privacy).not.toContain('Contact details will be posted');
	});

	test('publishes no email and reads no contact env', () => {
		expect(privacy).not.toContain('mailto:');
		expect(privacy).not.toContain('PUBLIC_CONTACT_EMAIL');
	});

	test('says the tracker is public and asks for no personal details or API keys', () => {
		expect(privacy).toMatch(/issue tracker is public/i);
		expect(privacy).toMatch(/personal details or API keys/);
	});

	test('the placeholder matcher is not vacuous', () => {
		expect('Contact details will be posted here before public launch.').toMatch(LAUNCH);
	});
});

describe('extension Releases links (D-04, D-05, D-07, D-08)', () => {
	test('privacy #browser-extension section links Releases after the pinned paragraphs', () => {
		const at = privacy.indexOf(`href="${RELEASES}"`);
		expect(at).toBeGreaterThan(privacy.indexOf('id="browser-extension"'));
		expect(at).toBeGreaterThan(privacy.indexOf('Not affiliated with or endorsed by Zillow Group.'));
		expect(at).toBeLessThan(privacy.indexOf('</LegalPage>'));
	});

	test('footer has a literal Releases anchor, rel=external, no target', () => {
		const m = /<a\b[^>]*tran_real_estate\/releases[^>]*>/.exec(footer);
		expect(m, 'footer Releases anchor').not.toBeNull();
		expect(m![0]).toContain(`href="${RELEASES}"`);
		expect(m![0]).toContain('rel="external"');
		expect(m![0]).not.toContain('target=');
	});

	test('github.com is an allowed external host', () => {
		expect(routes).toContain("'github.com'");
	});

	test('install guide names the Releases URL', () => {
		expect(guide).toContain(RELEASES);
	});
});
