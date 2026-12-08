// CI-03 / D-09: every command the CI hygiene job runs must also be in the local `pnpm verify` chain,
// so a hygiene step added to ci.yml cannot be forgotten locally. Comparison is by script body: a
// verify chain entry `pnpm <name>` stands for scripts[name].
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const ci = readFileSync(join(import.meta.dirname, '../.github/workflows/ci.yml'), 'utf8');
const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8')) as {
	scripts: Record<string, string>;
};

// The one command mismatch: CI calls the gitleaks binary directly, the package script wraps it.
const PAIRING: Record<string, string> = {
	'gitleaks git --no-banner --redact --config .gitleaks.toml .': 'secrets:scan'
};

function hygieneSteps(text: string): string[][] {
	const start = text.indexOf('\n  hygiene:\n');
	expect(start).toBeGreaterThan(-1);
	const rest = text.slice(start + 1);
	const end = rest.search(/\n {2}[a-z_]+:\n/g);
	const body = rest.slice(rest.indexOf('\n') + 1, end < 0 ? undefined : end + 1);
	const steps: string[][] = [];
	for (const line of body.split('\n')) {
		if (/^ {6}- /.test(line)) steps.push([line]);
		else if (steps.length) steps[steps.length - 1].push(line);
	}
	return steps;
}

/** Commands of the non-install hygiene steps, plus steps that cannot be compared. */
function hygieneCommands(text: string): { commands: string[]; problems: string[] } {
	const commands: string[] = [];
	const problems: string[] = [];
	for (const step of hygieneSteps(text)) {
		const name = /^ {6}- name: (.*)$/.exec(step[0])?.[1] ?? step[0].trim();
		// `- run:` (unnamed step) and `  run:` (under a named step) are both a hygiene command.
		const run = step.map((l) => /^ {6}- run: ?(.*)$|^ {8}run: ?(.*)$/.exec(l)).find(Boolean);
		if (!run || /^Install /.test(name)) continue;
		const cmd = run[1] ?? run[2];
		if (/^[|>]/.test(cmd) || cmd === '') problems.push(`${name}: block run cannot be compared`);
		else commands.push(cmd.trim());
	}
	return { commands, problems };
}

function unmatched(commands: string[], verify: string, scripts: Record<string, string>): string[] {
	const named = new Set([...verify.matchAll(/pnpm ([\w:.-]+)/g)].map((m) => m[1]));
	return commands.filter((c) => {
		const paired = PAIRING[c];
		return paired ? !named.has(paired) : ![...named].some((n) => scripts[n] === c);
	});
}

describe('verify parity with the CI hygiene job', () => {
	const { commands, problems } = hygieneCommands(ci);

	test('extractor is non-vacuous and finds the known steps', () => {
		expect(commands.length).toBeGreaterThanOrEqual(7);
		expect(commands).toContain('node scripts/commit-hygiene.mjs --history');
		expect(commands).toContain('node scripts/actionlint.mjs');
		expect(problems).toEqual([]);
	});

	test('every hygiene command is in the verify chain', () => {
		expect(unmatched(commands, pkg.scripts.verify, pkg.scripts)).toEqual([]);
	});

	test('hygiene:commits is pinned and sits once before secrets:canary', () => {
		expect(pkg.scripts['hygiene:commits']).toBe('node scripts/commit-hygiene.mjs --history');
		const v = pkg.scripts.verify;
		const i = v.indexOf('pnpm hygiene:commits');
		expect(i).toBeGreaterThan(-1);
		expect(v.indexOf('pnpm hygiene:commits', i + 1)).toBe(-1);
		expect(i).toBeLessThan(v.indexOf('pnpm secrets:canary'));
	});

	test('mutant: extra hygiene step is reported', () => {
		const mutant = ci.replace(
			'      - name: Lint workflows\n',
			'      - name: New gate\n        run: node scripts/new-gate.mjs\n      - name: Lint workflows\n'
		);
		expect(mutant).not.toBe(ci);
		const m = hygieneCommands(mutant);
		expect(unmatched(m.commands, pkg.scripts.verify, pkg.scripts)).toEqual([
			'node scripts/new-gate.mjs'
		]);
	});

	test('mutant: an unnamed `- run:` hygiene step is reported', () => {
		const mutant = ci.replace(
			'      - name: Lint workflows\n',
			'      - run: node scripts/x.mjs\n      - name: Lint workflows\n'
		);
		expect(mutant).not.toBe(ci);
		const m = hygieneCommands(mutant);
		expect(unmatched(m.commands, pkg.scripts.verify, pkg.scripts)).toEqual(['node scripts/x.mjs']);
	});

	test('mutant: verify without hygiene:commits is reported', () => {
		const v = pkg.scripts.verify.replace('pnpm hygiene:commits && ', '');
		expect(unmatched(commands, v, pkg.scripts)).toEqual([
			'node scripts/commit-hygiene.mjs --history'
		]);
	});

	test('mutant: changed hygiene:commits body is reported', () => {
		const scripts = { ...pkg.scripts, 'hygiene:commits': 'node scripts/commit-hygiene.mjs' };
		expect(unmatched(commands, pkg.scripts.verify, scripts)).toEqual([
			'node scripts/commit-hygiene.mjs --history'
		]);
	});

	test('mutant: gitleaks pairing target missing from verify is reported', () => {
		const v = pkg.scripts.verify.replace('pnpm secrets:scan && ', '');
		expect(unmatched(commands, v, pkg.scripts)).toEqual([
			'gitleaks git --no-banner --redact --config .gitleaks.toml .'
		]);
	});

	test('mutant: lint:workflows missing from verify is reported', () => {
		const v = pkg.scripts.verify.replace('pnpm lint:workflows && ', '');
		expect(unmatched(commands, v, pkg.scripts)).toEqual(['node scripts/actionlint.mjs']);
	});

	test('a non-install step with a block run fails closed', () => {
		const mutant = ci.replace(
			'        run: node scripts/banned-terms.mjs\n',
			'        run: |\n          node scripts/banned-terms.mjs\n'
		);
		expect(mutant).not.toBe(ci);
		expect(hygieneCommands(mutant).problems).toHaveLength(1);
	});
});
