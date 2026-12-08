// Stale-record guards (plan 21-02, DOCS-03). Records must say what the repository does:
// an audit exception whose vulnerable version is gone from the lockfile is deleted, not kept.
// Files are read as text on purpose so no YAML parser joins the dependency graph.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { AUDIT_EXCEPTIONS } from './lib/audit-exceptions.mjs';

const ROOT = join(import.meta.dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

describe('stale audit exception (D-12)', () => {
	const MINIMATCH_ID = 'GHSA-g3hv-75wg-m249'; // minimatch < 11.0.1
	const versions = [...read('pnpm-lock.yaml').matchAll(/^ {2}minimatch@(\d+)\.(\d+)\.(\d+):/gm)].map(
		(m) => [Number(m[1]), Number(m[2]), Number(m[3])]
	);

	test('the lockfile resolves minimatch (non-vacuity)', () => {
		expect(versions.length).toBeGreaterThan(0);
	});

	test('no exception for minimatch while no resolved version is below 11.0.1', () => {
		const vulnerable = versions.some(([a, b, c]) => a < 11 || (a === 11 && b === 0 && c < 1));
		if (vulnerable) return; // exception would be legitimate; supply-chain.test.ts ties the lists
		expect(AUDIT_EXCEPTIONS.map((e) => e.ghsa)).not.toContain(MINIMATCH_ID);
		expect(AUDIT_EXCEPTIONS.map((e) => e.package)).not.toContain('minimatch');
		expect(read('pnpm-workspace.yaml')).not.toContain(MINIMATCH_ID);
	});
});
