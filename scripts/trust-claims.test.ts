// Drift gate for the /trust/ page: every evidence path exists, and the destinations table lists
// exactly the hosts the CSP allows (connect-src plus img-src), in both directions.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
	ANALYTICS_ROW,
	CLAIMS,
	DESTINATIONS,
	REPO_BLOB
} from '../apps/web/src/lib/content/trust/claims.ts';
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

	test('analytics row is built from the configured host', () => {
		expect(ANALYTICS_ROW('https://count.example.test/').host).toBe('count.example.test');
	});
});
