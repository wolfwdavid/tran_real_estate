// D-07: an actionlint version mismatch is fatal under CI and a warning locally. The verdict is a
// pure helper so this runs identically on win32 and POSIX.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { versionVerdict } from './lib/actionlint-version.mjs';

describe('versionVerdict', () => {
	test('matching version is ok, even under CI', () => {
		expect(versionVerdict('1.7.12', '1.7.12', { CI: 'true' }).level).toBe('ok');
	});

	test('mismatch without CI warns', () => {
		const v = versionVerdict('1.7.11', '1.7.12', {});
		expect(v.level).toBe('warn');
		expect(v.message).toBe('actionlint 1.7.11 found; pinned version is 1.7.12');
	});

	test('mismatch with CI set to an empty string warns', () => {
		expect(versionVerdict('1.7.11', '1.7.12', { CI: '' }).level).toBe('warn');
	});

	test.each(['false', 'FALSE', '0', ' false '])('mismatch with CI=%j warns', (ci) => {
		expect(versionVerdict('1.7.11', '1.7.12', { CI: ci }).level).toBe('warn');
	});

	test.each(['true', 'TRUE', '1'])('mismatch with CI=%s fails', (ci) => {
		const v = versionVerdict('1.7.11', '1.7.12', { CI: ci });
		expect(v.level).toBe('fail');
		expect(v.message).toContain('1.7.11');
		expect(v.message).toContain('1.7.12');
	});
});

describe('actionlint.mjs wiring', () => {
	const src = readFileSync(join(import.meta.dirname, 'actionlint.mjs'), 'utf8');

	test('imports the helper and exits 1 on a fail verdict', () => {
		expect(src).toContain('versionVerdict');
		expect(src).toMatch(/verdict\.level === 'fail'[\s\S]{0,120}process\.exit\(1\)/);
	});
});
