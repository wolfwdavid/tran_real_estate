// Stale-record guards (plan 21-02, DOCS-03). Three specific records must say what the repository
// does: the minimatch audit exception (GHSA-g3hv-75wg-m249) is deleted once no vulnerable minimatch
// is locked (the deepmerge exception is NOT checked here), the lane-manifest imports in the Vitest
// and Vite configs carry extensions, and three files do not cite Vitest 4.1.12.
// Files are read as text on purpose so no YAML parser joins the dependency graph.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { AUDIT_EXCEPTIONS } from './lib/audit-exceptions.mjs';

const ROOT = join(import.meta.dirname, '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

describe('stale audit exception (D-12)', () => {
	const MINIMATCH_ID = 'GHSA-g3hv-75wg-m249'; // minimatch < 11.0.1
	// Keys may be quoted and carry a peer suffix (`minimatch@10.2.6(x):`) or a prerelease tag.
	const KEY = /^ {2}'?minimatch@(\d+)\.(\d+)\.(\d+)(-[^:(']*)?[^:\n]*:/gm;
	const resolved = (lock: string) =>
		[...lock.matchAll(KEY)].map((m) => ({
			v: [Number(m[1]), Number(m[2]), Number(m[3])],
			pre: m[4] !== undefined
		}));
	// Below 11.0.1; a prerelease of 11.0.1 sorts below the release, so it counts as below.
	const isVulnerable = (lock: string) =>
		resolved(lock).some(
			({ v: [a, b, c], pre }) => a < 11 || (a === 11 && b === 0 && (c < 1 || (c === 1 && pre)))
		);
	const lock = read('pnpm-lock.yaml');

	test('the lockfile resolves minimatch (non-vacuity)', () => {
		expect(resolved(lock).length).toBeGreaterThan(0);
	});

	test('the version matcher sees peer-suffixed, quoted and prerelease keys', () => {
		expect(isVulnerable('  minimatch@10.2.6(foo@1.0.0):\n')).toBe(true);
		expect(isVulnerable("  'minimatch@10.2.6(foo@1.0.0)':\n")).toBe(true);
		expect(isVulnerable('  minimatch@11.0.1-rc.1:\n')).toBe(true);
		expect(isVulnerable('  minimatch@11.0.1:\n')).toBe(false);
		expect(isVulnerable('  minimatch@11.0.10(foo@1.0.0):\n')).toBe(false);
	});

	test('no exception for minimatch while no resolved version is below 11.0.1', () => {
		const listed = [
			...AUDIT_EXCEPTIONS.filter((e) => e.ghsa === MINIMATCH_ID || e.package === 'minimatch').map(
				(e) => `AUDIT_EXCEPTIONS ${e.ghsa}`
			),
			...(read('pnpm-workspace.yaml').includes(MINIMATCH_ID) ? ['pnpm-workspace.yaml'] : [])
		];
		// While a vulnerable version is locked an exception is legitimate (supply-chain.test.ts ties the
		// lists), so nothing is required; otherwise none may remain. Always exactly one assertion.
		expect(isVulnerable(lock) ? [] : listed).toEqual([]);
	});
});

describe('lane manifest imports (D-13)', () => {
	// Tracked files only: untracked copies exist under .tools/.
	const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
		.split('\n')
		.filter((f) => /(^|\/)(vite\.config|vitest[^/]*\.config)\.ts$/.test(f));
	const specifiers = tracked.flatMap((f) =>
		[...read(f).matchAll(/from '([^']*tooling\/vitest\/lanes[^']*)'/g)].map((m) => ({
			file: f,
			spec: m[1]
		}))
	);

	test('at least 12 lane imports are found (non-vacuity)', () => {
		expect(specifiers.length).toBeGreaterThanOrEqual(12);
	});

	// Vite's native config loader warns about extensionless relative imports of the lane manifest.
	test('every lane import ends in .ts', () => {
		expect(specifiers.filter((s) => !s.spec.endsWith('.ts'))).toEqual([]);
	});

	// The serial configs import their sibling base config; the same warning fires there.
	test('every relative import in a config file carries an extension', () => {
		const bare = tracked.flatMap((f) =>
			[...read(f).matchAll(/^import\b[^;]*?from '(\.{1,2}\/[^']*)'/gm)]
				.filter((m) => !/\.(?:ts|js|mjs)$/.test(m[1]))
				.map((m) => `${f}: ${m[1]}`)
		);
		expect(bare).toEqual([]);
	});
});

describe('Vitest version citations (D-14)', () => {
	test.each(['vitest.config.ts', 'tooling/vitest/lanes.ts', 'scripts/lib/test-lane-rules.mjs'])(
		'%s does not cite Vitest 4.1.12',
		(file) => {
			expect(read(file)).not.toContain('Vitest 4.1.12');
		}
	);
});
