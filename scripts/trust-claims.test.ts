// Drift gate for the /trust/ page: every evidence path exists, and the destinations table lists
// exactly the hosts the CSP allows (connect-src plus img-src), in both directions.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
	ANALYTICS_ROW,
	CLAIMS,
	DESTINATIONS,
	HUD_FILE_ROW,
	REPO_BLOB
} from '../apps/web/src/lib/content/trust/claims.ts';
import { CONFIRM_ABOVE } from '../packages/core/src/alerts/schedule.ts';
import { CONNECT, EXACT } from './assert-csp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const missingPaths = (paths: readonly string[]) => paths.filter((p) => !existsSync(join(ROOT, p)));
const httpsHosts = (list: readonly string[]) =>
	list.filter((s) => s.startsWith('https://')).map((s) => new URL(s).host);
/** Hosts in exactly one of the two lists. */
const symmetricDiff = (a: readonly string[], b: readonly string[]) => [
	...a.filter((h) => !b.includes(h)),
	...b.filter((h) => !a.includes(h))
];

const BANNED_PHRASES = [
	/no tracking/i,
	/no analytics/i,
	/never stores/i,
	/never collects/i,
	/private by design/i,
	/guarantee|trusted|testimonial|appraisal/i
];

describe('trust claims', () => {
	test('between 6 and 8 statements, each with evidence', () => {
		expect(CLAIMS.length).toBeGreaterThanOrEqual(6);
		expect(CLAIMS.length).toBeLessThanOrEqual(8);
		for (const c of CLAIMS) expect(c.evidence.length).toBeGreaterThan(0);
	});

	test('every evidence path exists', () => {
		expect(missingPaths(CLAIMS.flatMap((c) => c.evidence))).toEqual([]);
	});

	test('non-vacuous: a bogus path is reported', () => {
		expect(missingPaths(['scripts/does-not-exist.mjs'])).toEqual(['scripts/does-not-exist.mjs']);
	});

	test('links are public blob URLs', () => {
		expect(REPO_BLOB).toMatch(/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/$/);
	});

	test('no over-claiming phrases in any claim or destination text', () => {
		const text = JSON.stringify([
			CLAIMS,
			DESTINATIONS,
			ANALYTICS_ROW('https://count.example.test')
		]);
		for (const re of BANNED_PHRASES) expect(text).not.toMatch(re);
	});
});

describe('statements say no more than their evidence', () => {
	const src = (p: string) => readFileSync(join(ROOT, p), 'utf8');
	const claim = (evidence: string) => CLAIMS.find((c) => c.evidence.includes(evidence))!;

	test('the fetch rule statement counts every place the rule is switched off', () => {
		const off = [
			...src('eslint.config.js').matchAll(
				/files: \[([^\]]*)\],\s*rules: \{ 'no-restricted-syntax': 'off' \}/g
			)
		].flatMap((m) => m[1].match(/`[^`]+`/g) ?? []);
		// Five adapter folders and one exact file (the service worker).
		expect(off.filter((f) => f.endsWith('/**`'))).toHaveLength(5);
		expect(off.filter((f) => !f.endsWith('/**`'))).toEqual(['`${WEB}/service-worker/index.ts`']);
		const c = claim('eslint.config.js');
		expect(c.statement).toMatch(/five adapter folders/);
		expect(c.statement).toMatch(/and the service worker file/);
		// The rule bans fetch calls only, and the text must say so.
		expect(c.context).toMatch(/fetch calls only/);
		expect(JSON.stringify(c)).not.toMatch(/cannot make a request/);
	});

	test('a statement that says CI cites the workflow, and the workflow runs that check', () => {
		const ci = src('.github/workflows/ci.yml');
		const saysCi = CLAIMS.filter((c) => /\bCI\b/.test(c.statement + c.context));
		expect(saysCi.length).toBeGreaterThan(0);
		for (const c of saysCi) expect(c.evidence, c.statement).toContain('.github/workflows/ci.yml');
		for (const [script, step] of [
			['scripts/gitleaks-canary.mjs', 'node scripts/gitleaks-canary.mjs'],
			['scripts/gitleaks-canary.mjs', 'gitleaks git '],
			['scripts/banned-terms.mjs', 'node scripts/banned-terms.mjs'],
			['scripts/assert-extension.mjs', 'pnpm ext:assert']
		] as const) {
			expect(claim(script).evidence, script).toContain('.github/workflows/ci.yml');
			expect(ci, step).toContain(step);
		}
		// These checks are CI steps, not part of the site build.
		expect(JSON.stringify(CLAIMS)).not.toMatch(/\b(every|the) build\b/i);
		// The drift test itself runs with the unit tests in CI.
		expect(ci).toContain('pnpm test:unit');
		const page = src('apps/web/src/routes/(marketing)/trust/+page.svelte').replace(/\s+/g, ' ');
		expect(page).toContain('a test fails in CI');
		expect(page).not.toMatch(/the build fails/);
	});

	test('the checker statement matches what its browser test records', () => {
		const spec = src('apps/web/tests/e2e/fair-housing-checker.spec.ts');
		expect(spec).toContain('const SETTLE_MS = 1000;');
		expect(spec).toContain("page.on('websocket'");
		// The recorder has no resource-type or origin filter beyond data: and blob: URLs.
		expect(spec).toMatch(/if \(!\/\^\(data\|blob\):\/\.test\(req\.url\(\)\)\) seen\.push/);
		const c = claim('apps/web/tests/e2e/fair-housing-checker.spec.ts');
		expect(c.statement).toMatch(/^Pressing Check copy/);
		expect(c.context).toMatch(/waits one second/);
	});
});

describe('destinations table vs CSP', () => {
	const cspHosts = [...httpsHosts(CONNECT), ...httpsHosts(EXACT['img-src'])];

	test('hosts equal connect-src plus img-src hosts, both directions', () => {
		expect(
			symmetricDiff(
				DESTINATIONS.map((d) => d.host),
				cspHosts
			)
		).toEqual([]);
	});

	test('non-vacuous: an extra or removed host is reported', () => {
		const hosts = DESTINATIONS.map((d) => d.host);
		expect(symmetricDiff([...hosts, 'evil.example'], cspHosts)).toEqual(['evil.example']);
		expect(symmetricDiff(hosts.slice(1), cspHosts)).toEqual([hosts[0]]);
	});

	test.each(DESTINATIONS.map((d) => [d.host, d] as const))('%s has every cell', (_h, d) => {
		for (const v of [d.who, d.sent, d.when, d.seeIt]) expect(v.trim()).not.toBe('');
	});

	test('the same-origin HUD file row says nothing goes to HUD and stays out of the CSP comparison', () => {
		expect(HUD_FILE_ROW.sent).toMatch(/nothing is sent to HUD/i);
		expect(HUD_FILE_ROW.seeIt).toContain('fmr.json');
		expect(HUD_FILE_ROW.seeIt).toContain('safmr.json');
		expect(HUD_FILE_ROW.seeIt).toContain('history.json');
		expect(DESTINATIONS).not.toContain(HUD_FILE_ROW);
	});

	test('the HUD file row names every action that loads a file', () => {
		const sentences = HUD_FILE_ROW.when.split('. ');
		const about = (file: string) => sentences.find((s) => s.startsWith(`${file} loads`)) ?? '';
		// Both triggers: a tool's benchmark line, and saving a Market Snapshot with the HUD section.
		expect(about('fmr.json')).toContain('benchmark line');
		expect(about('fmr.json')).toMatch(
			/save a Market Snapshot with the HUD Fair Market Rent section/
		);
		// safmr.json follows fmr.json by default (also for a ZIP fmr.json does not list); the only
		// exception is an area with no ZIP-level figures (needsSafmr in packages/core markets/fmr.ts).
		expect(about('safmr.json')).toMatch(/in both cases, unless .*no ZIP-level figures/);
		expect(about('history.json')).toContain('only when you open past years');
	});

	test('analytics row is built from the configured host', () => {
		expect(ANALYTICS_ROW('https://count.example.test/').host).toBe('count.example.test');
	});

	test('analytics row names the software and does not say who runs the host', () => {
		const row = ANALYTICS_ROW('https://count.example.test/');
		expect(row.who).toBe('Umami usage counter');
		expect(JSON.stringify([row, CLAIMS])).not.toMatch(/first-party|site’s own usage|our own/i);
		// Every field of the payload is named (lib/analytics/payload.ts: website, hostname, url,
		// referrer, screen, data.portal).
		for (const part of ['host name', 'counter id', 'page path', 'portal', 'linked you', 'screen'])
			expect(row.sent, part).toContain(part);
	});

	test('"When" cells name every trigger: key tests, and saved searches that run on open', () => {
		const when = (host: string) => DESTINATIONS.find((d) => d.host === host)!.when;
		const ai = DESTINATIONS.filter((d) => /draft button/.test(d.when));
		expect(ai).toHaveLength(4);
		for (const d of ai) {
			expect(d.when, d.host).toMatch(/or test your key/);
			expect(d.sent, d.host).toMatch(/key test sends your key/);
		}
		expect(when('api.rentcast.io')).toMatch(/or test your key/);
		expect(when('api.rentcast.io')).toMatch(/Saved searches that are due also run when you open/);
		// "asks first when more than three are due" is the scheduler's confirm threshold.
		expect(CONFIRM_ABOVE).toBe(3);
		expect(when('api.rentcast.io')).toMatch(/more than three are due/);
	});
});
