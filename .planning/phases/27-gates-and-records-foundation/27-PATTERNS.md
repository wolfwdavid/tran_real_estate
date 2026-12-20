# Phase 27: Gates and Records Foundation - Pattern Map

**Mapped:** 2026-12-19
**Files analyzed:** 16 (modified or new)
**Analogs found:** 14 / 16 (the other two are record edits with no code analog)

Nearly every file here is a modification of an existing file, so the analog is usually the file itself plus a sibling test. Excerpts below come from files read this session; paths are relative to the repo root.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `scripts/assert-budget.mjs` (WR-01, WR-04, WR-05, tracker) | utility (build oracle) | batch / file-I/O | itself (`resolveRef` and the `app` guard) | exact |
| `scripts/assert-budget.d.mts` | config (types) | n/a | itself; update with every new export | exact |
| `scripts/assert-budget.test.ts` (plants WR-01..05) | test | file-I/O (tmpdir fixtures) | itself (`build()`, `page()`, `golden()`) | exact |
| `scripts/lib/transfer-compare.mjs` (WR-02) | utility | transform | itself | exact |
| `scripts/transfer-compare.test.ts` | test | transform | itself | exact |
| `apps/web/tests/e2e/helpers/js-transfer.ts` (WR-02, WR-03, WR-04) | test helper | request-response (Playwright) | itself | exact |
| `apps/web/vite.config.ts` (shell group regex, WR-05) | config | n/a | itself | exact |
| `scripts/human-uat-ledger.test.ts` (DEBT-16) | test | parse / validate | itself (`ledgerProblems`) | exact |
| `.planning/HUMAN-UAT.md` (backfill + rule text) | record | n/a | itself | exact |
| `scripts/readme.test.ts` (Routes pin) | test | parse / validate | itself (Commands table rows test) | exact |
| `README.md` (Routes table, `pnpm check` row) | doc | n/a | itself | exact |
| `apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte` + new `load-once.ts` + test | component + utility | event-driven (effect, lazy import) | the existing `sliderRequested` guard | role-match |
| `FmrView.svelte`, `copy.ts`, `FmrBenchmark.svelte`, `AnalyzerForm.svelte`, `ProvenanceChip.svelte`, `packages/core/src/markets/fmr.ts` (DEBT-11) | component / copy | request-response | themselves; pinned tests listed in RESEARCH | exact |
| `.github/dependabot.yml`, `scripts/supply-chain.test.ts`, `scripts/dependabot-config.test.ts` (DEBT-15 ignore) | config + test | n/a | `TOOLCHAIN_MAJOR_IGNORES` pin | exact |
| Phase 18/20/21 review and summary records (DEBT-13) | record | n/a | no code analog | none |
| Dependabot PR triage (DEBT-15) | process | n/a | no code analog | none |

## Pattern Assignments

### `scripts/assert-budget.mjs` (utility, file-I/O)

**Analog:** itself. New checks follow the existing throw-by-name style and are exported so a fixture test can plant a failure.

**Fail-closed ref validation to imitate** (lines 36-50): throw with `${page}:` prefix, never return a low number.
```js
function resolveRef(root, base, page, ref) {
	if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('/')) {
		throw new Error(`${page}: cannot measure non-relative ref ${ref}`);
	}
	...
	if (!existsSync(file) || !statSync(file).isFile()) {
		throw new Error(`${page}: referenced file ${ref} does not exist`);
	}
	return file;
}
```

**WR-01 sites to change** (lines 81-82, 88-102): boot import regex lacks backtick; `if (app)` wraps the layout guard; `?? []` fallback hides a missing `node_ids`.
```js
for (const [, target] of body.matchAll(/import\(\s*["']([^"']+\.js)["']\s*\)/g))   // add backtick
const app = [...files].find((f) => /entry[\\/]app(\.[^\\/]*)?\.js$/.test(f));
if (app) { ... }                                                                     // add: isKit && !app => throw
...(/node_ids:\s*\[([^\]]*)\]/.exec(html)?.[1].match(/\d+/g) ?? []).map(Number)    // require match, throw if absent
```
RESEARCH Pattern 1 gives the replacement snippet.

**Row/error collection (extend for WR-04 route-set check and tracker)** (lines 150-183): `checkBudget` returns `{ rows, errors }`; errors are strings pushed per route. Add the route-set and payload-chunk errors here so the CLI exits 1 through the existing path.

**CLI exit handling (add any new check before this)** (lines 215-222):
```js
const hardRows = rows.filter((r) => r.budget !== null).length;
if (requireTools && hardRows === 0) errors.push(`${dir}: no tools pages found (--require-tools)`);
if (errors.length) {
	console.error(`Budget assertion failed (${errors.length}):\n- ` + errors.join('\n- '));
	process.exit(1);
}
```
Constraint: the root build has no tracker, so the tracker check must be conditional on a tracker existing. Export new names also in `assert-budget.d.mts`.

### `scripts/assert-budget.test.ts` (test, file-I/O fixtures)

**Analog:** itself. Plants go beside the existing planted 200 KB chunk test.

**Fixture builder** (lines 20-28), `os.tmpdir()` only:
```ts
function build(files: Files): string {
	const dir = mkdtempSync(join(tmpdir(), 'tran-budget-'));
	roots.push(dir);
	for (const [rel, content] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, rel)), { recursive: true });
		writeFileSync(join(dir, rel), content);
	}
	return dir;
}
```
**Kit-shaped page** (lines 33-62): `page(prefix, extraPreload, nodeIds)` already emits `node_ids: [...]` and `import("...entry/app.js")`; derive the WR-01 plants (backtick import, quoted `"node_ids"`, missing app) by string-replacing its output. `golden(chunk)` (line 83) is the full fixture; for WR-05 add `entry/payload.<hash>.js` and make `start.js` reference or omit `./payload...js`.

### `scripts/lib/transfer-compare.mjs` and `scripts/transfer-compare.test.ts` (WR-02)

**Analog:** itself. Header comment (lines 1-7) claims CDN skew; rewrite it. Change default (line 8, 14):
```js
export const TRANSFER_TOLERANCE_BYTES = 1024;
export function compareTransfer({ oracle, measured, tolerance = TRANSFER_TOLERANCE_BYTES }) {
```
Tests to change: `'tolerance is 1024 bytes'` (line 6-8) and `'accepts a 900 B skew'` (line 24-26) which pass `tolerance: 1024` explicitly. Add the plant `compareTransfer({ oracle: 1000, measured: 1902 })` expecting `{ ok: false, diff: 902 }` with the default. The "rejects an overcount" test (line 28) uses the default and still holds.

### `apps/web/tests/e2e/helpers/js-transfer.ts` (test helper, Playwright)

**Analog:** itself.
- WR-04: replace the `GATED` literal (lines 77-89) with a list derived from `checkBudget(dir).rows`, minus the exempt list exported from `assert-budget.mjs` (RESEARCH Pattern 2). Keep the comment about `tools/fair-housing-checker/` with the exempt export.
- WR-02: lines 138-142 pass `tolerance: TRANSFER_TOLERANCE_BYTES`; pass 0 (or drop the import and the argument).
- WR-03: lines 132-137 subtract the tracker, then line 145 asserts headroom on the oracle only:
```ts
measured -= gz!;
...
expect(oracle, `${route} headroom`).toBeLessThanOrEqual(BUDGET_BYTES - headroomBytes);
```
Change to include the tracker (`oracle + gz`) when a tracker exists. `findTracker` (lines 58-61, string `/api/send`) is the rule to port into the Node side.

### `scripts/human-uat-ledger.test.ts` (DEBT-16)

**Analog:** itself. Add the pointer rule inside the existing loop (lines 143-147):
```ts
const passed = r.result.startsWith('passed');
if (passed && isEmptyEvidence(r.evidence)) problems.push(`${r.id}: passed without evidence`);
if (passed && parts.includes('smoke') && !r.evidence.includes('/actions/runs/')) {
	problems.push(`${r.id}: smoke row passed without a live-smoke run link`);
}
```
Emit the new `passed without an evidence pointer` problem only when evidence is non-empty, so the empty-cell plant still yields exactly one problem. Pointer forms: `docs/launch-proof/<path>` (use `existsSync`), `/actions/runs/\d{6,}`, a commit SHA not preceded by `SHA256` (L90 trap).

**Plant style to copy** (lines 336-341):
```ts
test('a passed row with an empty evidence cell fails', () => {
	const rows = parseLedger(readLedger()).map((r) =>
		r.id === 'L04' ? { ...r, result: 'passed 2026-10-30', evidence: '—' } : r
	);
	expect(ledgerProblems(rows, originIds)).toEqual(['L04: passed without evidence']);
});
```
Note the smoke plant (lines 327-334) uses L01 with `evidence: 'looked fine'` and expects exactly one problem; a new pointer rule would add a second problem there, so give that plant a pointer-bearing, run-link-less evidence or update its expected array. Backfill HUMAN-UAT.md rows (L03, L26, L36, L88, L90; report L91) in the same commit as the rule.

### `scripts/readme.test.ts` (Routes pin, DEBT-12)

**Analog:** the Commands table test (lines 50-60), same row-regex-then-two-way-diff shape:
```ts
const rows = [...readme.matchAll(/^\| `(?:corepack )?pnpm ([\w:.-]+)`/gm)].map((m) => m[1]);
test('the Commands table has a row for every script except prepare', () => {
	const expected = Object.keys(pkg.scripts).filter((s) => s !== 'prepare');
	expect(rows.filter((r) => !expected.includes(r))).toEqual([]);
	expect(expected.filter((s) => !rows.includes(s))).toEqual([]);
});
test('the Commands table has no duplicate rows', () => {
	expect(rows.filter((r, i) => rows.indexOf(r) !== i)).toEqual([]);
});
```
Import the registry like the file imports `TARGETS` (line 6): `import { ROUTES } from '../apps/web/tests/e2e/routes.ts';`. Scope the regex to the `## Routes` section (RESEARCH Pattern 4). Add a planted-defect case that runs the same comparison function on mutated README text.

### `AffordabilityResult.svelte` + new `load-once.ts` (DEBT-14)

**Analog:** the current guard, `AffordabilityResult.svelte` lines 36-45:
```svelte
let Slider = $state<typeof SliderComponent | null>(null);
let sliderFailed = $state(false);
let sliderRequested = false; // plain on purpose: one attempt per lifetime, never re-runs the effect
$effect(() => {
	if (result === null || sliderRequested) return;
	sliderRequested = true;
	import('#lib/components/ui/slider/index.js')
		.then((m) => (Slider = m.Slider))
		.catch(() => (sliderFailed = true));
});
```
Extract the once-only part into a `.ts` helper (RESEARCH Pattern 3) and keep the `import()` literal inside the component so the chunk stays out of the initial closure. The existing `AffordabilityResult.browser.test.ts` cannot detect guard removal; the new Node unit test with a counting loader is the mutation proof. Keep the helper tiny: this route has 59-594 B of slack at best. Check `tooling/vitest/lanes.ts` / `scripts/test-lanes.test.ts` for lane rules before adding the test file.

### `scripts/supply-chain.test.ts` + `scripts/dependabot-config.test.ts` + `.github/dependabot.yml` (DEBT-15)

**Analog:** the pin at `supply-chain.test.ts` lines 70, 154-163:
```ts
const TOOLCHAIN_MAJOR_IGNORES = ['pnpm', '@types/node'];
...
expect(majorIgnores(npm)).toEqual(TOOLCHAIN_MAJOR_IGNORES);
expect(npm.match(/^ {6}- dependency-name: /gm)?.length).toBe(TOOLCHAIN_MAJOR_IGNORES.length + 1);
```
A new ignore for `tailwind-variants` (#21) must use the exact YAML shape the helper parses (line 57-59): `      - dependency-name: 'x'` followed by `        update-types: ['version-update:semver-major']`, and `TOOLCHAIN_MAJOR_IGNORES` must gain the same name in the same commit. The count assertion then still equals the list length plus the svelte hold.

### DEBT-11 files (FmrView and friends)

**Analog:** the files themselves; the planner should take the pinned-test list from RESEARCH "Phase 26 IN items" (`fmr.ssr.test.ts`, `copy.test.ts:76`, `hud-fmr.spec.ts:407-414`, `AnalyzerForm.fmr.browser.test.ts:123`). Not re-excerpted here to avoid stale line copies; read each target before editing. IN-03 and IN-04 are closed as "folded into Phase 29" in the review record only.

## Shared Patterns

### Planted-failure proof
**Source:** `scripts/assert-budget.test.ts`, `scripts/human-uat-ledger.test.ts` lines 287-342, `scripts/transfer-compare.test.ts`.
**Apply to:** every DEBT-10, DEBT-12, DEBT-14 and DEBT-16 change. Pattern: build a synthetic bad input (tmpdir fixture, or `parseLedger(...).map` with one row altered), run the same function the gate runs, assert the exact problem list with `toEqual`, not `toContain`.

### Named, fail-closed errors
**Source:** `scripts/assert-budget.mjs` lines 36-50, `ledgerProblems` messages of the form `L04: passed without evidence`.
**Apply to:** all new checks: prefix with the route or row id, say what is wrong, throw or push rather than defaulting to a passing value.

### Mutation proof requires rebuild
**Source:** CONTEXT "Established Patterns" and RESEARCH Pitfall 1.
**Apply to:** the WR-05 mutation in `vite.config.ts`: mutate, `pnpm build:root`, `pnpm budget:assert`, revert, rebuild all three builds before any gate run.

### Prettier-aligned markdown tables
**Source:** README Routes table; `pnpm lint` runs `prettier --check .`. Run `prettier --write README.md` after edits.
**Apply to:** README and any planning markdown that `lint` covers.

### Commit and push discipline
**Source:** CLAUDE.md and project memory: commit messages describe the change only, no AI mention, no Co-Authored-By trailer; `pnpm audit:deps` and owner approval before each push; e2e one Playwright project at a time with `--workers=2`.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| Phase 18/20/21 record dispositions (DEBT-13) | record | n/a | Planning-doc edits; append a "Disposition (Phase 27)" section to each review file and update carried-debt lines in `v1.2-MILESTONE-AUDIT.md` |
| Dependabot merge/close loop (DEBT-15) | process | n/a | Owner-gated GitHub actions, not code; follow D-01..D-05 and the RUNBOOK merge-and-watch steps |
| `loadOnce` helper | utility | event-driven | No existing once-only loader helper in `#lib`; use RESEARCH Pattern 3 |

## Metadata

**Analog search scope:** `scripts/`, `scripts/lib/`, `apps/web/tests/e2e/helpers/`, `apps/web/src/lib/features/shared/affordability/`
**Files read this session:** `assert-budget.mjs` (full), `assert-budget.test.ts` (1-90), `transfer-compare.mjs`, `transfer-compare.test.ts`, `readme.test.ts`, `human-uat-ledger.test.ts` (90-155, 284-354), `js-transfer.ts`, `AffordabilityResult.svelte` (1-60), grep of `supply-chain.test.ts`. Line numbers for other files are taken from 27-RESEARCH.md and should be re-checked by the executor.
**Pattern extraction date:** 2026-12-19
