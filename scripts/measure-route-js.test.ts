// scripts/measure-route-js.mjs fails with one line and a non-zero exit, never a stack trace, when the
// page path is a directory or the page points at a file the build does not hold.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, expect, test } from 'vitest';

const script = fileURLToPath(new URL('./measure-route-js.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'tran-measure-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, 'a'), { recursive: true });
writeFileSync(join(dir, 'a/index.html'), '<link rel="modulepreload" href="./missing.js">');

const run = (page: string) =>
	spawnSync(process.execPath, [script, dir, page], { encoding: 'utf8' });

test('a directory path is reported in one line with exit 1', () => {
	const r = run('a');
	expect(r.status).toBe(1);
	// One line: no EISDIR stack trace.
	expect(r.stderr.trim()).toMatch(/^[^\n]*a: not a page file in the build$/);
});

test('an unresolved reference is reported in one line with exit 1', () => {
	const r = run('a/index.html');
	expect(r.status).toBe(1);
	expect(r.stderr.trim()).toBe('a/index.html: referenced file ./missing.js does not exist');
	expect(r.stdout).toBe('');
});
