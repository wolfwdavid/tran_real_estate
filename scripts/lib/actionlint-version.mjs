// Decides what an actionlint version mismatch means (D-07): fatal under CI, a warning locally.
// Pure on (version, pinned, env) so it is unit-testable on any platform without a stub binary.

/**
 * @param {string} version first stdout line of `actionlint -version`
 * @param {string} pinned
 * @param {Record<string, string | undefined>} env
 * @returns {{ level: 'ok' | 'warn' | 'fail', message: string }}
 */
export function versionVerdict(version, pinned, env) {
	if (version === pinned) return { level: 'ok', message: '' };
	const message = `actionlint ${version} found; pinned version is ${pinned}`;
	// Unset, empty, `false` and `0` mean "not CI"; GitHub Actions sets exactly `CI=true`.
	const ci = !/^(|false|0)$/i.test((env.CI ?? '').trim());
	return { level: ci ? 'fail' : 'warn', message };
}
