// Text oracle for docs/RUNBOOK.md (13-08, LIVE-09). The runbook is the owner's one document for
// operating the live site, so its section order is load-bearing and every number it quotes (smoke
// workers and budget, smoke.mjs exit codes, the live-smoke artifact and its retention, the
// Dependabot ignore list) is read back from the real file it describes. ci.yml is deliberately not
// read here: the deploy gate and the Pages artifact are pinned by scripts/workflow-gate.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { LIVE_REQUEST_CEILING } from './smoke.mjs';

const ROOT = join(import.meta.dirname, '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const DOC = read('docs/RUNBOOK.md');
/** The doc with every whitespace run collapsed, for prose that Prettier may re-wrap. */
const FLAT = DOC.replace(/\s+/g, ' ');
const SMOKE_CONFIG = read('apps/web/playwright.smoke.config.ts');
const SMOKE_MJS = read('scripts/smoke.mjs');
const LIVE_SMOKE = read('.github/workflows/live-smoke.yml');
const DEPENDABOT = read('.github/dependabot.yml');

const HEADINGS = [
	'# Runbook: Tran Real Estate Tools on GitHub Pages',
	'## Variables',
	'## Redeploy',
	'## Roll back',
	'## Read a live-smoke result',
	'## Run the suites locally',
	'## Fresh-profile rule',
	'## Dependabot policy',
	'## Analytics: synthetic pageviews',
	'## Launch proof screenshots',
	'## Release the extension',
	'## First deploy facts'
];

/** The eight repository variables the workflows read (13-RESEARCH "Runbook facts"). */
const VARIABLES = [
	'PAGES_ENABLED',
	'PUBLIC_SITE_URL',
	'BASE_PATH',
	'PUBLIC_ANALYTICS_HOST',
	'PUBLIC_ANALYTICS_WEBSITE_ID',
	'PUBLIC_WEB3FORMS_KEY',
	'PUBLIC_CONTACT_EMAIL',
	'EXTENSION_RELEASES_ENABLED'
];

/** A `## ` section: its heading line up to (not including) the next `## ` heading. */
function section(title: string): string {
	const start = DOC.indexOf(`\n${title}\n`);
	if (start === -1) throw new Error(`no heading ${title}`);
	const next = DOC.indexOf('\n## ', start + 1);
	return DOC.slice(start + 1, next === -1 ? undefined : next);
}

/** Cells of every table row whose first cell is a code span, keyed by that span's text (Prettier pads cells). */
function tableRows(text: string): Map<string, string[]> {
	const rows = new Map<string, string[]>();
	for (const m of text.matchAll(/^\| `([^`]+)`\s*\|(.*)\|$/gm)) {
		rows.set(
			m[1],
			m[2].split('|').map((c) => c.trim())
		);
	}
	return rows;
}

/** `dependency-name` entries of the npm `ignore:` list in dependabot.yml. */
function dependabotIgnores(): string[] {
	const start = DEPENDABOT.indexOf('ignore:');
	const end = DEPENDABOT.indexOf('groups:', start);
	if (start === -1 || end === -1) throw new Error('dependabot.yml has no npm ignore list');
	return [...DEPENDABOT.slice(start, end).matchAll(/dependency-name: '([^']+)'/g)].map((m) => m[1]);
}

describe('structure', () => {
	test('the twelve headings appear in the locked order and nothing else is a heading', () => {
		const found = DOC.split('\n').filter((l) => /^#{1,2} /.test(l));
		expect(found).toEqual(HEADINGS);
	});

	test('names only the real origin', () => {
		expect(DOC).not.toMatch(/tranrealestate/);
		expect(DOC).toMatch(/https:\/\/wolfwdavid\.github\.io\/tran_real_estate\//);
	});
});

describe('Variables', () => {
	const rows = tableRows(section('## Variables'));

	test('one table row per variable, exactly the eight', () => {
		expect([...rows.keys()].sort()).toEqual([...VARIABLES].sort());
	});

	test('every row says which workflow or leg reads the variable', () => {
		for (const name of VARIABLES) {
			const cells = rows.get(name) ?? [];
			expect(cells, name).toHaveLength(2);
			expect(cells[1], name).toMatch(/\bci\b|live-smoke|extension-release|root leg/);
		}
	});

	test('PUBLIC_SITE_URL is the origin only and BASE_PATH is set with MSYS_NO_PATHCONV', () => {
		expect(rows.get('PUBLIC_SITE_URL')?.[0]).toBe('`https://wolfwdavid.github.io`');
		expect(rows.get('BASE_PATH')?.[0]).toBe('`/tran_real_estate`');
		expect(section('## Variables')).toMatch(/MSYS_NO_PATHCONV=1/);
	});
});

describe('Redeploy', () => {
	test('is an empty commit pushed to main; a dispatch of ci deploys nothing', () => {
		const s = section('## Redeploy');
		expect(s).toContain('git commit --allow-empty -m "chore: redeploy"');
		expect(s).toContain('git push');
		expect(s).toMatch(/workflow_dispatch/);
		expect(s).toMatch(/deploys nothing/);
	});
});

describe('Roll back', () => {
	const s = section('## Roll back');

	test('prefers git revert + push', () => {
		expect(s).toMatch(/git revert <bad-sha>/);
		expect(s.indexOf('git revert')).toBeLessThan(s.indexOf('Re-run all jobs'));
	});

	test('a multi-commit migration is rolled back as a range, between the revert and the re-run', () => {
		expect(s).toContain('git revert --no-commit');
		expect(s).toContain('<first-sha>^..<last-sha>');
		expect(s).toContain('pnpm install --frozen-lockfile');
		const range = s.indexOf('<first-sha>^..<last-sha>');
		expect(range).toBeGreaterThan(s.indexOf('git revert <bad-sha>'));
		expect(range).toBeLessThan(s.indexOf('Re-run all jobs'));
	});

	test('names the re-run alternative with its two windows', () => {
		expect(s).toContain('Re-run all jobs');
		expect(s).toContain('retention-days: 7');
		expect(s).toMatch(/30 days/);
		expect(s).toMatch(/7 days/);
		expect(s).toMatch(/original actor/);
	});

	test('the fast rollback re-runs only the deploy job of a previous green run', () => {
		const flat = s.replace(/\s+/g, ' ');
		expect(s).toMatch(/gh run rerun <run-id> (--repo \S+ )?--job <deploy-job-id>/);
		expect(flat).toMatch(/no rebuild/);
		// the qualifying-run rule and its two windows
		expect(flat).toMatch(/--event push --status success/);
		expect(flat).toMatch(/push to `main`/);
		expect(flat).toMatch(/`deploy` job succeeded/);
		expect(flat).toMatch(/7 days for runs built after the retention change of 2026-12-08/);
		expect(flat).toMatch(/1 day for older runs/);
		expect(flat).toMatch(/actions\/runs\/<run-id>\/artifacts --jq .{0,60}expired/);
		expect(s).toContain('_app/version.json');
		// the version check: one concrete curl, and it admits the CDN ignores the query
		expect(s).toMatch(
			/curl -s -H 'Cache-Control: no-cache' "\S+_app\/version\.json\?_=\$\(date \+%s\)"/
		);
		expect(flat).toMatch(/Pages CDN ignores it/);
		expect(flat).toMatch(
			/Repeat the check until it reports the rolled-back SHA or 10 minutes have passed/
		);
		expect(flat).toMatch(/rolled-back SHA/);
		// the window sits after the mechanism, never before the revert path
		expect(s.indexOf('gh run rerun')).toBeGreaterThan(s.indexOf('<first-sha>^..<last-sha>'));
	});

	test('says what is not a rollback: Re-run all jobs rebuilds and re-audits, a dispatch never deploys', () => {
		const flat = s.replace(/\s+/g, ' ');
		expect(flat).toMatch(/Re-run all jobs[^.]*rebuilds/);
		expect(s).toContain('pnpm audit:deps');
		expect(flat).toMatch(/advisor(y|ies)/);
		expect(flat).toMatch(/`workflow_dispatch` of `ci` never deploys/);
	});

	test('the safety rules: no other ci run, superseded is not proof, roll forward after the smoke', () => {
		const flat = s.replace(/\s+/g, ' ');
		expect(flat).toMatch(/no other `ci` run is queued or running on `main`/);
		expect(flat).toMatch(/not superseded/);
		expect(flat).toMatch(/superseded result is not proof/);
		// a superseded result during a rollback means a newer deploy replaced it
		expect(flat).toMatch(
			/superseded result during a rollback means .{0,120}newer deploy replaced the rollback/
		);
		// the dispatch fallback carries both inputs
		expect(s).toMatch(
			/gh workflow run live-smoke\.yml --repo \S+ -f base_url=\S+ -f expect_version=<rolled-back-sha>/
		);
		expect(flat).toMatch(/runs the tip's smoke suite against the old build/);
		expect(flat).toMatch(/Roll forward only after/);
		expect(flat).toMatch(/Never leave the old build live/);
	});

	describe('Rollback drill record (21-07, D-18)', () => {
		const start = s.indexOf('\n### Rollback drill\n');
		const drill =
			start === -1
				? ''
				: s.slice(
						start,
						s.indexOf('\n### ', start + 1) === -1 ? undefined : s.indexOf('\n### ', start + 1)
					);
		const flatDrill = drill.replace(/\s+/g, ' ');
		const flat = s.replace(/\s+/g, ' ');
		/** Value of a `- **Label:** value` field (continuation lines joined). */
		const field = (label: string): string => {
			const m = new RegExp(
				`^- \\*\\*${label}:\\*\\* ([\\s\\S]*?)(?=\\n- \\*\\*|\\n\\n|$)`,
				'm'
			).exec(drill);
			return (m?.[1] ?? '').replace(/\s+/g, ' ').trim();
		};
		const SHA_FIELDS = ['Rolled back to \\(SHA\\)', 'Rolled forward to \\(SHA\\)'];
		const ID_FIELDS = [
			'Rollback ci run',
			'Rollback deploy job',
			'Rollback live-smoke run',
			'Roll-forward ci run',
			'Roll-forward deploy job',
			'Roll-forward live-smoke run'
		];

		test('the subsection sits under Roll back, after the fast rollback steps, with every labelled field', () => {
			expect(start).toBeGreaterThan(s.indexOf('### Fast rollback'));
			for (const label of [
				'Date',
				'Time the old build was live',
				'Deviations',
				...SHA_FIELDS,
				...ID_FIELDS
			])
				expect(field(label), label).not.toBe('');
		});

		test('SHA fields are full SHAs, id fields are digits, nothing is a placeholder', () => {
			for (const label of SHA_FIELDS) expect(field(label), label).toMatch(/^`[0-9a-f]{40}`$/);
			for (const label of ID_FIELDS) expect(field(label), label).toMatch(/^`?\d{9,}`?\b/);
			expect(field(SHA_FIELDS[0])).toBe('`4ee9176a1538e7c52f72bc5b8b1bd5110bc71d3a`');
			expect(field(SHA_FIELDS[1])).toBe('`dfd76154c6802f1bcfb10c34deba4f87b16ef7c3`');
			expect(field('Rollback ci run')).toMatch(/^`48185498606`/);
			expect(field('Roll-forward ci run')).toMatch(/^`48192295287`/);
			expect(drill).not.toMatch(/TBD|TODO|placeholder|<[^>]+>/);
			expect(field('Rolled back to \\(SHA\\)')).not.toBe(field('Rolled forward to \\(SHA\\)'));
		});

		test('records the measured outage and the outcome', () => {
			expect(field('Time the old build was live')).toMatch(/5 minutes 46 seconds/);
			expect(flatDrill).toMatch(/ended on .{0,40}with a green live smoke/);
		});

		test('the unverified-chaining marker is gone and the observed chaining is stated', () => {
			expect(DOC).not.toMatch(/verif\w* on the first drill/);
			expect(flat).toMatch(
				/A re-run of `ci` does chain `live-smoke`, with the old SHA as the expected version/
			);
		});

		test('a failed re-run with a 5xx changes nothing: check the attempt number, retry once', () => {
			expect(flat).toMatch(/failed `gh run rerun` with a 5xx changes nothing/);
			expect(flat).toMatch(/retry once/);
			expect(field('Deviations')).toMatch(/HTTP 502/);
		});

		test('each re-run is a new attempt; --job takes the deploy job id of the attempt being re-run', () => {
			expect(flat).toMatch(/new attempt with a new deploy job id/);
			expect(flat).toMatch(/deploy job id of the attempt being re-run/);
		});

		test('gh run list shows the default-branch tip as the head SHA of the chained live-smoke', () => {
			expect(flat).toMatch(/`gh run list` shows .{0,60}head SHA as the default-branch tip/);
			expect(flat).toMatch(/expected version in the log is what proves which commit was tested/);
		});
	});
});

describe('Read a live-smoke result', () => {
	const s = section('## Read a live-smoke result');

	test('names the artifact and retention from live-smoke.yml and the trace viewer', () => {
		const upload = LIVE_SMOKE.slice(LIVE_SMOKE.indexOf('actions/upload-artifact'));
		const artifact = /name: (\S+)/.exec(upload)?.[1];
		const retention = /retention-days: (\d+)/.exec(upload)?.[1];
		expect(artifact).toBe('live-smoke-traces');
		expect(retention).toBeDefined();
		expect(s).toContain(`--name ${artifact}`);
		expect(s).toContain(`${retention} days`);
		expect(s).toContain('playwright show-trace');
	});

	test('has a table row for each exit code 0-4', () => {
		const codes = [...s.matchAll(/^\| ([0-9])\s*\|/gm)].map((m) => Number(m[1]));
		expect(codes).toEqual([0, 1, 2, 3, 4]);
	});

	test('exit-code wording matches the smoke.mjs header', () => {
		const header = SMOKE_MJS.slice(0, SMOKE_MJS.indexOf('import '));
		for (const phrase of ['precondition', 'not propagated', '5-minute budget']) {
			expect(header, phrase).toContain(phrase);
			expect(s, phrase).toContain(phrase);
		}
		expect(s).toMatch(/10 minutes/);
	});

	test('explains a skipped run and the hand dispatch', () => {
		expect(FLAT).toMatch(/skipped run means Pages is off/);
		expect(s).toContain(
			'gh workflow run live-smoke.yml --repo wolfwdavid/tran_real_estate -f base_url=https://wolfwdavid.github.io/tran_real_estate/'
		);
		expect(s).toContain('--workflow live-smoke.yml');
		expect(s).toContain('--log-failed');
	});

	test('the CDN note measures propagation and never raises the poll', () => {
		expect(s).toContain('smoke: <sha> live at <url> after <n> s');
		expect(FLAT).toMatch(/Never raise the poll/);
	});
});

/**
 * Problems with the "Live smoke request volume" table (columns: spec, before, after, note): every
 * count is an integer, the after column sums to the bold total row, and the total is within the
 * ceiling. An empty list means the table is sound.
 */
function volumeProblems(text: string, ceiling: number): string[] {
	const problems: string[] = [];
	const int = (cell: string) => {
		const c = cell.trim().replace(/\*\*/g, '');
		return /^(\d{1,3}(,\d{3})+|\d+)$/.test(c) ? Number(c.replace(/,/g, '')) : NaN;
	};
	let sum = 0;
	let total = NaN;
	let rows = 0;
	for (const m of text.matchAll(/^\| ([^|]+?)\s*\|([^|]*)\|([^|]*)\|/gm)) {
		const [, name, before, after] = m;
		if (name === 'Spec' || /^-+$/.test(name)) continue; // header and separator; every other row counts
		if (!Number.isInteger(int(before)) || !Number.isInteger(int(after))) {
			problems.push(`${name}: before and after must be integers`);
			continue;
		}
		if (name === '**Total**') total = int(after);
		else {
			sum += int(after);
			rows += 1;
		}
	}
	if (rows === 0) problems.push('no spec rows');
	if (Number.isNaN(total)) problems.push('no total row');
	else {
		if (sum !== total) problems.push(`after column sums to ${sum}, total row says ${total}`);
		if (total > ceiling) problems.push(`total ${total} is over the ceiling ${ceiling}`);
	}
	return problems;
}

describe('Live smoke request volume', () => {
	const s = section('## Read a live-smoke result');
	const start = s.indexOf('\n### Live smoke request volume\n');
	const volume = s.slice(start, s.indexOf('\n#### ', start));

	test('the subsection exists, with the proof-run rule after it', () => {
		expect(start).toBeGreaterThan(-1);
		expect(s).toContain('\n#### Proof runs (SMOKE-07)\n');
		expect(volume).toMatch(/[0-9a-f]{40}/); // the build SHA of the measurement
		expect(volume).toContain('SERVE_PAGES_COUNT_FILE');
	});

	test('the table is integers, sums to its total, and the total is within the ceiling', () => {
		expect(LIVE_REQUEST_CEILING).toBeLessThanOrEqual(2000);
		expect(volumeProblems(volume, LIVE_REQUEST_CEILING)).toEqual([]);
	});

	test('states the ceiling exported by scripts/smoke.mjs', () => {
		expect(volume.replace(/\s+/g, ' ')).toContain(`stays under ${LIVE_REQUEST_CEILING} requests`);
	});

	test('the checker is not vacuous: a raised value, an over-ceiling total and a non-integer fail', () => {
		expect(volumeProblems('', LIVE_REQUEST_CEILING)).toEqual(['no spec rows', 'no total row']);
		const raised = volume.replace('| 576 ', '| 2,576 ');
		expect(raised).not.toBe(volume);
		expect(volumeProblems(raised, LIVE_REQUEST_CEILING)).toEqual([
			'after column sums to 3535, total row says 1535'
		]);
		expect(volumeProblems(raised.replace('**1,535**', '**3,535**'), LIVE_REQUEST_CEILING)).toEqual([
			`total 3535 is over the ceiling ${LIVE_REQUEST_CEILING}`
		]);
		expect(
			volumeProblems(volume.replace('| 421 ', '| about 421 '), LIVE_REQUEST_CEILING)
		).toContain('pwa: before and after must be integers');
	});

	test('the superseded outcome is prose, chained runs only, and never proof', () => {
		expect(FLAT).toMatch(/only possible for chained runs \(the run event is `workflow_run`/);
		expect(FLAT).toMatch(/A compare failure never produces this outcome/);
		expect(FLAT).toMatch(/not evidence that the suite passed/);
		expect(s).toContain('a 429 on any smoke request');
		expect(s).not.toContain('429 on a smoke navigation');
	});
});

describe('Run the suites locally', () => {
	const s = section('## Run the suites locally');

	test('web E2E worker counts: dev machine 4, CI 2', () => {
		expect(s).toContain('--workers=4');
		expect(s).toMatch(/2 workers/);
		expect(s).toContain('pnpm --filter web exec playwright test --project=root --workers=4');
	});

	test('the smoke worker line and budget are the ones in playwright.smoke.config.ts', () => {
		const workers = /workers: process\.env\.CI \? \d+ : \d+/.exec(SMOKE_CONFIG)?.[0];
		const budget = /globalTimeout: (\d+)_000/.exec(SMOKE_CONFIG)?.[1];
		expect(workers).toBeDefined();
		expect(budget).toBeDefined();
		expect(s).toContain(workers);
		expect(s).toContain(`${budget} s`);
	});

	test('names the four local commands', () => {
		for (const cmd of ['pnpm test:unit', 'pnpm smoke:local', 'pnpm verify']) {
			expect(s).toContain(cmd);
		}
		expect(s).toContain('MSYS_NO_PATHCONV=1 BASE_PATH=/tran_real_estate');
	});

	test('Vitest worker cap and serial lane match tooling/vitest/lanes.ts (TEST-04)', () => {
		const lanes = read('tooling/vitest/lanes.ts');
		const cap = /MAX_WORKERS = process\.env\.CI \? \d+ : \d+/.exec(lanes)?.[0];
		expect(cap).toBeDefined();
		expect(s).toContain(cap);
		for (const p of ['core-serial', 'web-serial', 'web-browser-serial', 'scripts-serial'])
			expect(s).toContain(p);
		expect(s).toContain('VITEST_MAX_WORKERS');
	});

	test('web E2E worker and flaky-gate lines match apps/web/playwright.config.ts (TEST-03/04)', () => {
		const cfg = read('apps/web/playwright.config.ts');
		const workers = /workers: process\.env\.CI \? \d+ : \d+/.exec(cfg)?.[0];
		expect(workers).toBeDefined();
		expect(s).toContain(workers);
		expect(s).toContain('failOnFlakyTests');
		expect(s).toContain('--fail-on-flaky-tests');
	});
});

describe('Fresh-profile rule', () => {
	test('new private window after every redeploy, with the two reasons', () => {
		const s = section('## Fresh-profile rule');
		expect(s).toMatch(/InPrivate/);
		expect(s).toMatch(/Incognito/);
		expect(s).toMatch(/after every redeploy/);
		expect(s).toContain('max-age=600');
		expect(s).toMatch(/cache-first/);
	});
});

describe('Dependabot policy', () => {
	const s = section('## Dependabot policy');
	const ignores = dependabotIgnores();

	test('names every major-ignored dependency from dependabot.yml', () => {
		expect(ignores.length).toBeGreaterThanOrEqual(2); // non-vacuity
		for (const name of ignores) expect(s, name).toContain(`\`${name}\``);
		expect(s).toMatch(/Phase 16/);
	});

	test('@types/node follows owner decision B', () => {
		if (ignores.includes('@types/node')) {
			expect(s).toMatch(/decision B/);
		} else {
			expect(s).toMatch(/closed by hand/);
		}
	});

	test('minor/patch PRs go through the audit gate and actions PRs need green CI', () => {
		expect(s).toContain('pnpm audit');
		expect(s).toMatch(/never merged blind/);
		expect(s).toMatch(/github-actions/);
		expect(s).toMatch(/green/);
	});
});

describe('Analytics: synthetic pageviews', () => {
	test('one GPC-off spec, at most one pageview, counts are a lower bound', () => {
		const s = section('## Analytics: synthetic pageviews');
		expect(s).toContain('at most one');
		expect(s).toMatch(/lower bound/);
	});
});

describe('Launch proof screenshots', () => {
	test('the proof-shot script sends GPC, writes checks.json, and the bundle stays small', () => {
		const s = section('## Launch proof screenshots');
		expect(s).toContain('tests/smoke/proof-shots.mjs');
		expect(s).toContain('--base-url https://wolfwdavid.github.io/tran_real_estate/');
		expect(s).toContain('Sec-GPC: 1');
		expect(s).toContain('checks.json');
		expect(s).toMatch(/redact/i);
		expect(s).toContain('5 MB');
	});
});

describe('First deploy facts', () => {
	test('is the go-live placeholder or a measured list with a propagation line', () => {
		const body = section('## First deploy facts').split('\n').slice(1).join('\n').trim();
		expect(body.length).toBeGreaterThan(0);
		const placeholder = body === 'Recorded at go-live (plan 13-19).';
		const measured = /after \d+ s/.test(body);
		expect(placeholder || measured, body).toBe(true);
	});
});
