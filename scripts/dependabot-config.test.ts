// Pins the Dependabot ignore entries (read as text, like workflow-gate.test.ts). The svelte hold
// (Phase 19 D-01) must not be dropped silently: 5.58.1+ adds about 4 KB gzip to every route.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const text = readFileSync(join(import.meta.dirname, '../.github/dependabot.yml'), 'utf8');
const ignoreBlock = text.slice(text.indexOf('ignore:'), text.indexOf('groups:'));

test('svelte >=5.58.1 is ignored', () => {
	expect(ignoreBlock).toContain("dependency-name: 'svelte'");
	expect(ignoreBlock).toContain("versions: ['>=5.58.1']");
});

test('the svelte entry sits inside the npm ignore block', () => {
	expect(text.indexOf('ignore:')).toBeGreaterThan(-1);
	expect(text.indexOf('ignore:')).toBeLessThan(text.indexOf("dependency-name: 'svelte'"));
	expect(text.indexOf("dependency-name: 'svelte'")).toBeLessThan(text.indexOf('groups:'));
});

test('the pnpm and @types/node entries remain', () => {
	expect(ignoreBlock).toContain("dependency-name: 'pnpm'");
	expect(ignoreBlock).toContain("dependency-name: '@types/node'");
});
