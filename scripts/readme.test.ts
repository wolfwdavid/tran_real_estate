// DOCS-02: README.md must keep describing the repository as it is. Each check reads a source of
// truth (package.json, the root Vitest config, build-targets.mjs) and fails when the README drifts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { TARGETS } from './lib/build-targets.mjs';

const root = join(import.meta.dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const readme = read('README.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

/** The paragraph (up to the next blank line) that starts at `marker`. */
function paragraph(marker: string): string {
	const start = readme.indexOf(marker);
	expect(start, `README is missing "${marker}"`).toBeGreaterThanOrEqual(0);
	const end = readme.indexOf('\n\n', start);
	return readme.slice(start, end === -1 ? undefined : end);
}

/** Project names declared by the root Vitest config, read from each project's own config. */
function vitestProjects(): string[] {
	const list = /projects:\s*\[([^\]]*)\]/.exec(read('vitest.config.ts'))?.[1] ?? '';
	const paths = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
	return paths.map((p) => {
		const isFile = /\.config\.ts$/.test(p);
		const files = isFile
			? [p]
			: ['vitest.config.ts', 'vite.config.ts']
					.map((f) => join(p, f))
					.filter((f) => existsSync(join(root, f)));
		const src = read(files[0]);
		const lane = /serialTest\('([^']+)'\)/.exec(src)?.[1];
		const name = lane ? `${lane}-serial` : /name:\s*'([^']+)'/.exec(src)?.[1];
		expect(name, `no project name in ${files[0]}`).toBeTruthy();
		return name as string;
	});
}

describe('README matches the repository', () => {
	test('the verify chain lists exactly the steps of scripts.verify, in order', () => {
		const chain = [...pkg.scripts.verify.matchAll(/pnpm ([\w:.-]+)/g)].map((m) => m[1]);
		const listed = [
			...paragraph('The `verify` chain, in order:').matchAll(/`pnpm ([\w:.-]+)`/g)
		].map((m) => m[1]);
		expect(chain.length).toBeGreaterThan(20);
		expect(listed).toEqual(chain);
	});

	const rows = [...readme.matchAll(/^\| `(?:corepack )?pnpm ([\w:.-]+)`/gm)].map((m) => m[1]);

	test('the Commands table has a row for every script except prepare', () => {
		const expected = Object.keys(pkg.scripts).filter((s) => s !== 'prepare');
		expect(rows.filter((r) => !expected.includes(r))).toEqual([]);
		expect(expected.filter((s) => !rows.includes(s))).toEqual([]);
	});

	test('the Commands table has no duplicate rows', () => {
		expect(rows.filter((r, i) => rows.indexOf(r) !== i)).toEqual([]);
	});

	test('the build count equals the number of build targets and names each one', () => {
		const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
		expect(readme).toContain(`${words[TARGETS.length]} builds`);
		// a Commands-table row, not a mention anywhere in the file (line 117 names them in prose)
		for (const t of TARGETS) expect(rows, `build:${t}`).toContain(`build:${t}`);
		expect(readme).not.toMatch(/two builds|both builds|two-leg|two Playwright projects/i);
	});

	test('every project of the root Vitest config is named, and extension-browser runs under ext:test:browser', () => {
		const projects = vitestProjects();
		expect(projects).toHaveLength(10);
		const prose = paragraph('| `pnpm test:unit`').split('\n')[0];
		for (const p of projects) expect(prose, `project ${p}`).toContain(`\`${p}\``);
		expect(readme).toMatch(/`extension-browser`[^.]*`ext:test:browser`/);
	});

	test('the README no longer claims there is no remote or no Pages deploy', () => {
		expect(readme).not.toMatch(/Not wired yet|No remote|No Pages deploy/);
		expect(readme).toContain('https://wolfwdavid.github.io/tran_real_estate/');
		expect(readme).toContain('docs/RUNBOOK.md');
	});
});
