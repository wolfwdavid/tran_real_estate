import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { EXTENSION_VERSION } from './build-info.ts';

const EXT = join(import.meta.dirname, '..', '..', '..', 'extension');
const SRC = join(import.meta.dirname, '..');

function svelteFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return svelteFiles(path);
		return path.endsWith('.svelte') ? [path] : [];
	});
}

describe('EXTENSION_VERSION', () => {
	test('equals the extension package version and is plain semver', () => {
		const pkg = JSON.parse(readFileSync(join(EXT, 'package.json'), 'utf8')) as { version: string };
		expect(EXTENSION_VERSION).toBe(pkg.version);
		expect(EXTENSION_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
	});

	// A heading is all this proves. Whether a GitHub release for the version is published is not
	// checked anywhere (no API call, D-18), so the install page must not say that it is.
	test('the changelog has a heading for this version', () => {
		const changelog = readFileSync(join(EXT, 'CHANGELOG.md'), 'utf8');
		expect(changelog).toContain(`## [${EXTENSION_VERSION}]`);
	});

	test('no svelte file hand-types the version', () => {
		const literal = new RegExp(`(?<![\\d.])${EXTENSION_VERSION.replaceAll('.', '\\.')}(?![\\d.])`);
		const offenders = svelteFiles(SRC).filter((f) => literal.test(readFileSync(f, 'utf8')));
		expect(offenders).toEqual([]);
		expect(literal.test(`Version ${EXTENSION_VERSION}`)).toBe(true);
	});
});
