// Pins the literal gate strings in .github/workflows/ci.yml that a careless edit would silently
// drop. The file is read as text on purpose: .github/ is Prettier-ignored so every `if:` stays on
// one line, and actionlint (pnpm lint:workflows) already covers structural validity.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { OWNER_KEYS, targetEnv } from './lib/build-targets.mjs';

const WORKFLOW = join(import.meta.dirname, '../.github/workflows/ci.yml');
const PLAYWRIGHT_CONFIG = join(import.meta.dirname, '../apps/web/playwright.config.ts');

const text = readFileSync(WORKFLOW, 'utf8');
const playwright = readFileSync(PLAYWRIGHT_CONFIG, 'utf8');

const GATE =
	"github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.PAGES_ENABLED == 'true'";
const GITLEAKS_DOWNLOAD = 'gitleaks_${GITLEAKS_VERSION}_linux_x64';
const GATED_BASE_PATH = "BASE_PATH: ${{ matrix.target == 'root' && vars.BASE_PATH || '' }}";
const ACTIONLINT_SHA256 = '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8';
const GITLEAKS_SHA256 = '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb';

function count(haystack: string, needle: string): number {
	return haystack.split(needle).length - 1;
}

// Splits the `jobs:` section into { jobId -> body } so assertions can target one job.
function jobs(): Map<string, string> {
	const start = text.indexOf('\njobs:\n');
	expect(start).toBeGreaterThan(-1);
	const section = text.slice(start + '\njobs:\n'.length);
	const out = new Map<string, string>();
	for (const m of section.matchAll(/^ {2}([a-z_]+):\n([\s\S]*?)(?=^ {2}[a-z_]+:\n|(?![\s\S]))/gm)) {
		out.set(m[1], m[2]);
	}
	return out;
}

function job(name: string): string {
	const body = jobs().get(name);
	expect(body, `job "${name}" missing from ci.yml`).toBeDefined();
	return body as string;
}

describe('deploy gate', () => {
	test("deploy job's if: requires a main push AND vars.PAGES_ENABLED == 'true'", () => {
		expect(job('deploy')).toContain(`if: ${GATE}`);
	});

	test('the artifact upload step carries the same gate plus the root target', () => {
		expect(job('quality')).toContain(`if: matrix.target == 'root' && ${GATE}`);
	});

	test('the PAGES_ENABLED gate appears exactly twice, each on a single if: line', () => {
		expect(count(text, "vars.PAGES_ENABLED == 'true'")).toBe(2);
		const singleLine = text.match(/^ +if: .*vars\.PAGES_ENABLED == 'true'$/gm) ?? [];
		expect(singleLine).toHaveLength(2);
	});

	test('deploy needs both hygiene and quality', () => {
		expect(job('deploy')).toContain('needs: [hygiene, quality]');
	});

	test('deploy uses the pages concurrency group without cancel-in-progress', () => {
		expect(job('deploy')).toContain(
			'concurrency:\n      group: pages\n      cancel-in-progress: false'
		);
	});

	test('deploy is the only job with pages/id-token write and runs deploy-pages', () => {
		const deploy = job('deploy');
		expect(deploy).toContain('pages: write');
		expect(deploy).toContain('id-token: write');
		expect(deploy).toContain('uses: actions/deploy-pages@');
		expect(job('hygiene')).not.toContain('id-token: write');
		expect(job('quality')).not.toContain('id-token: write');
	});
});

describe('artifact', () => {
	test('upload-pages-artifact includes hidden files so .nojekyll ships', () => {
		const quality = job('quality');
		const upload = quality.indexOf('uses: actions/upload-pages-artifact@');
		expect(upload).toBeGreaterThan(-1);
		expect(quality.slice(upload)).toContain('include-hidden-files: true');
		expect(quality.slice(upload)).toContain('path: apps/web/build');
	});

	// The Upload Pages artifact step alone: from its `- ` line to the next step at step indentation.
	function uploadStep(body: string): string {
		const at = body.indexOf('uses: actions/upload-pages-artifact@');
		expect(at).toBeGreaterThan(-1);
		const start = body.lastIndexOf('\n      - ', at) + 1;
		const next = body.indexOf('\n      - ', at);
		return body.slice(start, next === -1 ? undefined : next);
	}

	test('upload-pages-artifact keeps the artifact 7 days so a deploy-only re-run works for a week', () => {
		expect(uploadStep(job('quality'))).toMatch(/^\s+retention-days: 7$/m);
	});

	test('the retention pin is scoped to the upload step: the line on another step does not count', () => {
		const quality = job('quality');
		const upload = uploadStep(quality);
		const stripped = upload.replace(/^\s+retention-days: 7\n?/m, '');
		expect(stripped).not.toBe(upload);
		const other =
			'      - name: Other\n        run: true\n        with:\n          retention-days: 7\n';
		// moved to a step after the upload step, and to one before it
		const after = quality.replace(upload, stripped) + other;
		const before = quality.replace(upload, other + stripped);
		for (const mutant of [after, before]) {
			expect(mutant).toContain('retention-days: 7');
			expect(uploadStep(mutant)).not.toMatch(/retention-days: 7/);
		}
	});
});

describe('supply chain', () => {
	test('every uses: is pinned to a 40-character commit SHA, at least 7 of them', () => {
		const refs = [...text.matchAll(/uses: \S+@(\S+)/g)].map((m) => m[1]);
		expect(refs.length).toBeGreaterThanOrEqual(7);
		for (const ref of refs) expect(ref).toMatch(/^[0-9a-f]{40}$/);
	});

	test('gitleaks-action is never used (license-encumbered for org repos)', () => {
		expect(text).not.toContain('gitleaks-action');
	});

	test('gitleaks version and tarball SHA-256 are pinned in env', () => {
		expect(text).toContain('GITLEAKS_VERSION: 8.30.1');
		expect(text).toContain(`GITLEAKS_SHA256: ${GITLEAKS_SHA256}`);
	});

	test('the checksum-verified gitleaks install exists in BOTH hygiene and quality', () => {
		expect(count(text, GITLEAKS_DOWNLOAD)).toBeGreaterThanOrEqual(2);
		expect(count(text, 'sha256sum -c -')).toBeGreaterThanOrEqual(2);
		expect(job('hygiene')).toContain(GITLEAKS_DOWNLOAD);
		expect(job('quality')).toContain(GITLEAKS_DOWNLOAD);
	});

	test('quality installs gitleaks BEFORE pnpm test:unit (precommit suite is fail-closed)', () => {
		const quality = job('quality');
		const install = quality.indexOf(GITLEAKS_DOWNLOAD);
		const unit = quality.indexOf('run: pnpm test:unit');
		expect(install).toBeGreaterThan(-1);
		expect(unit).toBeGreaterThan(-1);
		expect(install).toBeLessThan(unit);
	});

	test('checkouts never persist the token in the working tree', () => {
		expect(count(text, 'uses: actions/checkout@')).toBe(2);
		expect(count(text, 'persist-credentials: false')).toBe(2);
	});
});

describe('quality matrix', () => {
	test('matrix lists the root, sub and configured targets with their build dirs', () => {
		const quality = job('quality');
		expect(quality).toContain('- target: root\n            build_dir: build\n');
		expect(quality).toContain('- target: sub\n            build_dir: build-sub\n');
		expect(quality).toContain('- target: configured\n            build_dir: build-configured\n');
		// build-targets.mjs owns BASE_PATH; the matrix must not carry a second copy.
		expect(quality).not.toContain('base_path');
	});

	test('the Build step runs the build-targets script for the matrix target', () => {
		const quality = job('quality');
		expect(quality).toContain('run: pnpm run build:${{ matrix.target }}');
		// BASE_PATH is the owner knob (D-02): gated to the root leg in the five matrix env blocks.
		expect(count(quality, GATED_BASE_PATH)).toBe(5);
		expect(quality).not.toContain('BUILD_DIR:');
	});

	test('build-targets.mjs maps each target to its BASE_PATH and BUILD_DIR', () => {
		const pick = (name: string) => {
			const t = targetEnv(name, {});
			return [t.BASE_PATH, t.BUILD_DIR];
		};
		expect(pick('root')).toEqual(['', 'build']);
		expect(pick('sub')).toEqual(['/tran_real_estate', 'build-sub']);
		expect(pick('configured')).toEqual(['', 'build-configured']);
		expect(targetEnv('root', { BASE_PATH: '/tran_real_estate' }).BASE_PATH).toBe(
			'/tran_real_estate'
		);
		expect(targetEnv('sub', { BASE_PATH: '/x' }).BASE_PATH).toBe('/tran_real_estate');
		expect(targetEnv('configured', { BASE_PATH: '/x' }).BASE_PATH).toBe('');
	});

	test('owner variables reach only the root leg, in every env block', () => {
		const quality = job('quality');
		const blocks = count(quality, '\n        env:\n');
		// Build, CSP oracle, SEO oracle, E2E and smoke carry every owner setting and BASE_PATH; the
		// sixth block, the extension build, carries the site origin and BASE_PATH (D-04).
		expect(blocks).toBe(6);
		const ownerBlocks = 5;
		for (const name of OWNER_KEYS) {
			const gated = `${name}: \${{ matrix.target == 'root' && vars.${name} || '' }}`;
			expect(count(quality, gated), name).toBe(ownerBlocks);
			// No other use of the variable anywhere in the workflow.
			expect(count(text, `vars.${name}`), name).toBe(ownerBlocks);
		}
		expect(count(quality, 'PUBLIC_SITE_URL: ${{ vars.PUBLIC_SITE_URL }}')).toBe(blocks);
		expect(count(text, 'vars.PUBLIC_SITE_URL')).toBe(blocks);
		// BASE_PATH: gated in the five matrix blocks, plain in the root-only extension step.
		expect(count(quality, GATED_BASE_PATH)).toBe(5);
		expect(count(text, 'vars.BASE_PATH')).toBe(6);
	});

	test('the CSP oracle and E2E run for the matching target', () => {
		const quality = job('quality');
		expect(quality).toContain(
			'run: node scripts/assert-csp.mjs apps/web/${{ matrix.build_dir }} --target ${{ matrix.target }}'
		);
		expect(quality).toContain('playwright test --project=${{ matrix.target }}');
	});

	test('E2E fails on a test that passes only on retry (TEST-03)', () => {
		const quality = job('quality');
		expect(quality).toContain(
			'run: pnpm --filter web exec playwright test --project=${{ matrix.target }} --fail-on-flaky-tests'
		);
		// Exactly one run line carries the flag (the comment above the step names it once more).
		expect(quality.match(/^ +run: .*--fail-on-flaky-tests.*$/gm)).toHaveLength(1);
		expect(count(quality, '--fail-on-flaky-tests')).toBe(2);
		// The unit line is pinned unchanged (Phase 15 criterion 1).
		expect(count(text, 'run: pnpm test:unit')).toBe(1);
	});

	test('the SEO oracle runs on every leg for the matching target, after the build', () => {
		const quality = job('quality');
		const seo =
			'run: node scripts/assert-seo.mjs apps/web/${{ matrix.build_dir }} --target ${{ matrix.target }}';
		expect(count(quality, seo)).toBe(1);
		// No `if:` on the SEO step: it must run on root, sub and configured alike.
		const step = quality.slice(quality.lastIndexOf('- name:', quality.indexOf(seo)));
		expect(step.slice(0, step.indexOf(seo))).not.toContain('if:');
		expect(quality.indexOf(seo)).toBeGreaterThan(
			quality.indexOf('run: pnpm run build:${{ matrix.target }}')
		);
		expect(quality.indexOf(seo)).toBeLessThan(quality.indexOf('name: E2E + axe'));
	});

	test('the JS budget gates the deploy build (root leg) and the analytics-on build (configured leg)', () => {
		const quality = job('quality');
		expect(quality).toContain(
			"if: matrix.target == 'root'\n        run: node scripts/assert-budget.mjs apps/web/build --require-tools\n"
		);
		expect(quality).toContain(
			"if: matrix.target == 'configured'\n        run: node scripts/assert-budget.mjs apps/web/build-configured --require-tools --expect-tracker\n"
		);
		expect(count(quality, 'scripts/assert-budget.mjs')).toBe(2);
		// Never on the sub leg and never via matrix.build_dir (that would include build-sub).
		expect(quality).not.toMatch(/assert-budget\.mjs apps\/web\/\$\{\{ matrix\.build_dir \}\}/);
	});

	test('the JS budget steps carry no env block (assert-budget reads only the build dir)', () => {
		const quality = job('quality');
		const names = [...quality.matchAll(/- name: JS budget/g)].map((m) => m.index);
		expect(names).toHaveLength(2);
		for (const at of names) {
			const next = quality.indexOf('- name:', at + 1);
			const step = quality.slice(at, next === -1 ? undefined : next);
			expect(step).toContain('scripts/assert-budget.mjs');
			expect(step).not.toContain('env:');
		}
	});

	test('the full dependency audit runs once, on the root leg, right after pnpm install', () => {
		const quality = job('quality');
		const step = "- if: matrix.target == 'root'\n        run: pnpm audit:deps\n";
		expect(count(quality, 'pnpm audit:deps')).toBe(1);
		expect(quality).toContain(step);
		expect(quality.indexOf(step)).toBeGreaterThan(
			quality.indexOf('run: pnpm install --frozen-lockfile')
		);
		expect(quality.indexOf(step)).toBeLessThan(quality.indexOf('run: pnpm check'));
		// pnpm audit:deps must stay the full audit (prod + dev, low and up).
		const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
		expect(pkg.scripts['audit:deps']).toBe('pnpm audit --audit-level low');
	});

	test('no third-party action: exactly 8 uses: lines', () => {
		expect(count(text, 'uses: ')).toBe(8);
	});

	test('a failed or flaky E2E uploads its traces, and only on failure', () => {
		const quality = job('quality');
		const e2e = quality.indexOf('name: E2E + axe');
		const upload = quality.indexOf('name: Upload E2E traces on failure');
		expect(e2e).toBeGreaterThan(-1);
		expect(upload).toBeGreaterThan(e2e);
		const step = quality.slice(upload, quality.indexOf('- name:', upload + 1));
		expect(step).toContain('if: failure()');
		expect(step).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} /);
		expect(step).toContain('path: apps/web/test-results/');
	});

	describe('smoke gate (CI-01)', () => {
		const NAME = 'name: Smoke (local Pages emulator)';
		const stepAt = (quality: string, start: number) =>
			quality.slice(start, quality.indexOf('- name:', start + 1));
		const envLines = (step: string) => step.split('\n').filter((l) => /^ {10}[A-Z0-9_]+: /.test(l));

		test('exactly one smoke step runs the local emulator for the matrix target', () => {
			const quality = job('quality');
			expect(count(quality, NAME)).toBe(1);
			expect(count(text, 'scripts/smoke.mjs --local --target')).toBe(1);
			expect(stepAt(quality, quality.indexOf(NAME))).toContain(
				'run: node scripts/smoke.mjs --local --target ${{ matrix.target }}'
			);
		});

		test('smoke runs after E2E and before the Pages artifact upload', () => {
			const quality = job('quality');
			const smoke = quality.indexOf(NAME);
			expect(smoke).toBeGreaterThan(quality.indexOf('name: E2E + axe'));
			expect(smoke).toBeLessThan(quality.indexOf('name: Upload Pages artifact'));
			expect(smoke).toBeLessThan(quality.indexOf('uses: actions/upload-pages-artifact@'));
		});

		test('smoke is blocking: no if, continue-on-error, || true, flaky or retry flag', () => {
			const quality = job('quality');
			const step = stepAt(quality, quality.indexOf(NAME));
			expect(step).not.toMatch(/^\s*(- )?if:/m);
			expect(step).not.toContain('continue-on-error');
			expect(step).not.toMatch(/\|\|\s*true/);
			expect(step).not.toContain('fail-on-flaky');
			expect(step).not.toMatch(new RegExp('--re' + 'tr(y|ies)'));
			expect(quality).not.toContain('continue-on-error');
		});

		test('smoke env equals the Build env, line for line', () => {
			const quality = job('quality');
			const build = stepAt(quality, quality.indexOf('- name: Build\n'));
			const smoke = stepAt(quality, quality.indexOf(NAME));
			expect(envLines(smoke)).toHaveLength(6);
			expect(envLines(smoke)).toEqual(envLines(build));
		});

		test('a red quality job blocks deploy', () => {
			expect(job('deploy')).toContain('needs: [hygiene, quality]');
		});
	});

	test('quality runs check, lint and unit before the build', () => {
		const quality = job('quality');
		const order = [
			'run: pnpm check',
			'run: pnpm lint',
			'run: pnpm test:unit',
			'run: pnpm run build:${{ matrix.target }}'
		];
		const idx = order.map((s) => quality.indexOf(s));
		for (const i of idx) expect(i).toBeGreaterThan(-1);
		expect([...idx].sort((a, b) => a - b)).toEqual(idx);
	});

	test('quality installs Chromium BEFORE pnpm test:unit (browser component tests)', () => {
		// pnpm test:unit includes the web-browser Vitest project, which launches real Chromium.
		const quality = job('quality');
		const deps = quality.indexOf('run: pnpm install --frozen-lockfile');
		const chromium = quality.indexOf('playwright install --with-deps chromium');
		const unit = quality.indexOf('run: pnpm test:unit');
		expect(deps).toBeGreaterThan(-1);
		expect(chromium).toBeGreaterThan(deps);
		expect(unit).toBeGreaterThan(chromium);
		expect(count(quality, 'playwright install --with-deps chromium')).toBe(1);
	});

	test('quality runs the fixture drift check after pnpm install (it needs Prettier)', () => {
		const quality = job('quality');
		const install = quality.indexOf('run: pnpm install --frozen-lockfile');
		const fixtures = quality.indexOf('run: node scripts/gen-fixtures.mjs --check');
		expect(install).toBeGreaterThan(-1);
		expect(fixtures).toBeGreaterThan(install);
	});

	test('quality runs the HUD Fair Market Rent check after install and after the fixture drift step, and fixtures:check chains both', () => {
		const quality = job('quality');
		const install = quality.indexOf('run: pnpm install --frozen-lockfile');
		const fixtures = quality.indexOf('run: node scripts/gen-fixtures.mjs --check');
		const hud = quality.indexOf('run: node scripts/gen-hud-fmr.mjs --check');
		expect(install).toBeGreaterThan(-1);
		expect(fixtures).toBeGreaterThan(install);
		expect(hud).toBeGreaterThan(fixtures);
		expect(count(quality, 'gen-hud-fmr.mjs --check')).toBe(1);
		const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8')) as {
			scripts: Record<string, string>;
		};
		expect(pkg.scripts['fixtures:check']).toContain('node scripts/gen-fixtures.mjs --check');
		expect(pkg.scripts['fixtures:check']).toContain('node scripts/gen-hud-fmr.mjs --check');
		// The chain adds a command to an existing script, never a new script key.
		expect(Object.keys(pkg.scripts).filter((k) => /hud/i.test(k))).toEqual([]);
	});

	test('Playwright readiness probe targets the always-on attacker listener', () => {
		// Each quality leg builds ONE target; the root listener never starts on the sub leg, so a
		// root-URL probe would time out. The attacker listener always answers 200 (plan 01-05).
		expect(playwright).toContain('url: `http://127.0.0.1:${ATTACKER}/`');
		expect(count(playwright, 'webServer:')).toBe(1);
	});
});

describe('extension (Phase 11)', () => {
	const BUILD = 'run: pnpm ext:build && pnpm ext:assert';
	const BROWSER = 'run: pnpm ext:test:browser && pnpm ext:e2e';

	// The `if:` line directly above a run line, within the same step.
	const ifAbove = (quality: string, run: string): string => {
		const at = quality.indexOf(run);
		const step = quality.slice(quality.lastIndexOf('- name:', at), at);
		return step.match(/^ +if: (.*)$/m)?.[1] ?? '';
	};

	test('the root leg builds the extension and runs the manifest/zero-network oracle', () => {
		const quality = job('quality');
		expect(count(quality, BUILD)).toBe(1);
		expect(ifAbove(quality, BUILD)).toBe("matrix.target == 'root'");
	});

	test('the extension build step carries only the site URL variables', () => {
		const quality = job('quality');
		const name = '- name: Extension build + manifest/zero-network oracle';
		const start = quality.indexOf(name);
		expect(start).toBeGreaterThan(-1);
		const next = quality.indexOf('- name:', start + name.length);
		const step = quality.slice(start, next === -1 ? undefined : next);
		expect(step).toContain(BUILD);
		expect(step).toContain(
			'\n        env:\n          PUBLIC_SITE_URL: ${{ vars.PUBLIC_SITE_URL }}\n          BASE_PATH: ${{ vars.BASE_PATH }}\n'
		);
		for (const key of OWNER_KEYS) expect(step, key).not.toContain(key);
		// Exactly two expressions in the step: the site origin and its base path (D-04).
		expect(count(step, '${{')).toBe(2);
	});

	test('the root leg runs the popup axe suite and the runtime E2E', () => {
		const quality = job('quality');
		expect(count(quality, BROWSER)).toBe(1);
		expect(ifAbove(quality, BROWSER)).toBe("matrix.target == 'root'");
	});

	test('extension steps run after Chromium install and web E2E, before the Pages upload', () => {
		const quality = job('quality');
		const chromium = quality.indexOf('playwright install --with-deps chromium');
		const webE2e = quality.indexOf('name: E2E + axe');
		const build = quality.indexOf(BUILD);
		const browser = quality.indexOf(BROWSER);
		const upload = quality.indexOf('uses: actions/upload-pages-artifact@');
		expect(chromium).toBeGreaterThan(-1);
		expect(build).toBeGreaterThan(chromium);
		expect(build).toBeGreaterThan(webE2e);
		expect(browser).toBeGreaterThan(build);
		expect(upload).toBeGreaterThan(browser);
	});

	test('root package.json wires the ext:* scripts into the end of verify', () => {
		const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
		expect(pkg.scripts['ext:build']).toBe('pnpm --filter extension zip');
		expect(pkg.scripts['ext:assert']).toBe(
			'node scripts/assert-extension.mjs apps/extension/.output/chrome-mv3 --zip-dir apps/extension/.output'
		);
		expect(pkg.scripts['ext:test:browser']).toBe('pnpm --filter extension test:browser');
		expect(pkg.scripts['ext:e2e']).toBe('pnpm --filter extension e2e');
		expect(pkg.scripts.verify).toMatch(
			/ && pnpm ext:build && pnpm ext:assert && pnpm ext:test:browser && pnpm ext:e2e$/
		);
	});

	test('verify runs the local smoke right after the E2E suite', () => {
		const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
		const verify: string = pkg.scripts.verify;
		expect(pkg.scripts['smoke:local']).toBe('node scripts/smoke.mjs --local');
		expect(verify.split('pnpm smoke:local').length - 1).toBe(1);
		expect(verify).toContain(' && pnpm test:e2e && pnpm smoke:local && pnpm audit:deps && ');
		const smoke = verify.indexOf('pnpm smoke:local');
		expect(smoke).toBeGreaterThan(verify.indexOf('pnpm build:configured'));
		expect(smoke).toBeGreaterThan(verify.indexOf('pnpm test:e2e'));
		expect(smoke).toBeLessThan(verify.indexOf('pnpm ext:build'));
	});
});

describe('hygiene job', () => {
	test('runs the canary self-test, the full-history scan and the real-data guard', () => {
		const hygiene = job('hygiene');
		expect(hygiene).toContain('run: node scripts/gitleaks-canary.mjs');
		expect(hygiene).toContain('run: gitleaks git --no-banner --redact --config .gitleaks.toml .');
		expect(hygiene).toContain('run: node scripts/guard-real-data.mjs --all');
		expect(hygiene).toContain('fetch-depth: 0');
	});

	test('runs the banned marketing/legal terms gate', () => {
		expect(job('hygiene')).toContain('run: node scripts/banned-terms.mjs');
	});

	test('runs the commit-message hygiene check over the full history', () => {
		const hygiene = job('hygiene');
		const step = 'run: node scripts/commit-hygiene.mjs --history';
		expect(hygiene).toContain(step);
		expect(hygiene).toContain('fetch-depth: 0');
		const at = hygiene.indexOf(step);
		expect(at).toBeGreaterThan(hygiene.indexOf('uses: actions/checkout@'));
		expect(at).toBeLessThan(
			hygiene.indexOf('run: gitleaks git --no-banner --redact --config .gitleaks.toml .')
		);
	});
});

describe('actionlint in hygiene', () => {
	const INSTALL = '- name: Install actionlint (pinned, checksum-verified)';
	const LINT = 'run: node scripts/actionlint.mjs';

	test('the workflow version equals PINNED_VERSION and the sha256 is a full digest', () => {
		const pinned = /PINNED_VERSION = '([^']+)'/.exec(
			readFileSync(join(import.meta.dirname, 'actionlint.mjs'), 'utf8')
		)?.[1];
		expect(pinned).toBeDefined();
		expect(text).toContain(`ACTIONLINT_VERSION: ${pinned}\n`);
		const sha = /ACTIONLINT_SHA256: (\S+)/.exec(text)?.[1];
		expect(sha).toMatch(/^[0-9a-f]{64}$/);
		expect(sha).toBe(ACTIONLINT_SHA256);
	});

	test('hygiene installs the checksum-verified binary before the Lint workflows step', () => {
		const hygiene = job('hygiene');
		expect(job('quality')).not.toContain('actionlint');
		expect(hygiene).toContain('actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz');
		expect(hygiene).toContain('rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/');
		expect(hygiene).toContain(
			'echo "${ACTIONLINT_SHA256}  $RUNNER_TEMP/actionlint.tgz" | sha256sum -c -'
		);
		expect(hygiene).toContain('>> "$GITHUB_PATH"');
		expect(hygiene).toContain('- name: Lint workflows\n');
		const install = hygiene.indexOf(INSTALL);
		expect(install).toBeGreaterThan(-1);
		const lint = hygiene.indexOf(LINT);
		expect(lint).toBeGreaterThan(install);
		expect(count(hygiene, LINT)).toBe(1);
		// sha256sum -c must sit between the download and the extraction.
		const sum = hygiene.indexOf('sha256sum -c -', install);
		expect(sum).toBeGreaterThan(install);
		expect(sum).toBeLessThan(hygiene.indexOf('tar -xzf "$RUNNER_TEMP/actionlint.tgz"'));
	});

	test('no action is used for actionlint', () => {
		expect(text).not.toMatch(/uses: \S*(actionlint|rhysd)/i);
	});
});

describe('no remote side effects', () => {
	test('the workflow never pushes, creates a repo, or hard-codes a repository URL', () => {
		expect(text).not.toContain('git push');
		expect(text).not.toContain('gh repo create');
		expect(text).not.toContain('git@github.com:');
		expect(text).not.toMatch(/tranrealestate\.github\.io|wolfwdavid/i);
		// The only github.com URLs allowed are the pinned gitleaks and actionlint release downloads.
		const urls = [...text.matchAll(/https:\/\/github\.com\/\S+/g)].map((m) => m[0]);
		for (const url of urls) {
			expect(url).toMatch(
				/^https:\/\/github\.com\/(gitleaks\/gitleaks|rhysd\/actionlint)\/releases\/download\//
			);
		}
	});

	test('workflow-level permissions are read-only', () => {
		expect(text).toContain('\npermissions:\n  contents: read\n');
	});
});
