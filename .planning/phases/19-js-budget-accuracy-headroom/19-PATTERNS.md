# Phase 19: JS Budget Accuracy & Headroom - Pattern Map

**Mapped:** 2026-11-29
**Files analyzed:** 13 (6 modified, 7 new)
**Analogs found:** 12 / 13 (the code-size trim in option 3 has no file-level analog; it needs the measured spike)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `scripts/assert-budget.mjs` (modify) | utility (build oracle) | batch / file-I/O transform | itself (extend `initialJs`/`gzSum`) | exact |
| `scripts/assert-budget.test.ts` (modify) | test | file-I/O (tmpdir fixtures) | itself (`build()`, `page()`, `golden()` helpers) | exact |
| `scripts/lib/transfer-compare.mjs` (new) | utility | transform (pure) | `scripts/lib/windows-path.mjs` / `build-targets.mjs` (small pure lib) | role-match |
| `scripts/lib/transfer-compare.d.mts` (new) | config (types) | n/a | `scripts/assert-csp.d.mts` | exact |
| `scripts/transfer-compare.test.ts` (new) | test | transform | `scripts/assert-budget.test.ts` (pure assertions) | role-match |
| `scripts/dependabot-config.test.ts` (new) | test | file-I/O (read YAML as text) | `scripts/workflow-gate.test.ts` | exact |
| `.github/dependabot.yml` (modify) | config | n/a | itself (existing `ignore:` list) | exact |
| `apps/web/tests/e2e/helpers/js-transfer.ts` (new) | utility (test helper) | request-response (browser network) | `apps/web/tests/e2e/helpers/beacons.ts` | role-match |
| `apps/web/tests/e2e/budget-transfer.spec.ts` (new) | test (e2e) | request-response | `apps/web/tests/e2e/perf.spec.ts` (root-only measurement spec) | role-match |
| `apps/web/tests/e2e/budget-transfer.configured.spec.ts` (new) | test (e2e) | request-response | `apps/web/tests/e2e/analytics.configured.spec.ts` | role-match |
| `apps/web/src/routes/+error.svelte` (modify) | component (route error) | request-response | `AffordabilityResult.svelte` inline-anchor CTA | exact |
| `apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte` (modify) | component | event-driven (lazy import) | itself (`onMount` import to `$effect`) | exact |
| Tool-page app code trims (`packages/core` tools shared, `apps/web/src/lib/components/tools`, seo, layout) | component/utility | transform | none (spike first) | none |
| `scripts/workflow-gate.test.ts` (modify only if CI steps change) | test | file-I/O | itself | exact |

## Pattern Assignments

### `scripts/assert-budget.mjs` (utility, batch)

**Analog:** the file itself. Keep the exports (`BUDGET_BYTES`, `HARD`, `REPORT`, `initialJs`, `initialCss`, `checkBudget`, `formatRows`) and the CLI block unchanged.

**Imports** (lines 12-15) - already has what the closure walk needs (`existsSync, readFileSync, statSync`, `dirname, join, relative, resolve`, `gzipSync`).

**Ref collection to extend** (lines 62-79): today it only builds `refs` from modulepreload, `<script src>` and boot-script `import("...")`. Add after that loop: node 0, node 1 and the `node_ids` of the boot script, resolved via the `nodes` array in `entry/app.js`, then expand to the static-import closure.
```js
export function initialJs(dir, page) {
	const html = readFileSync(join(dir, page), 'utf8');
	const refs = [];
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const href = attr(tag, 'href');
		if (/^modulepreload$/i.test(attr(tag, 'rel') ?? '') && href) refs.push(decode(href));
	}
	for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
		const src = attr(attrs, 'src');
		if (src) { refs.push(decode(src)); continue; }
		for (const [, target] of body.matchAll(/import\(\s*["']([^"']+\.js)["']\s*\)/g))
			refs.push(target);
	}
	return gzSum(dir, page, refs);
}
```
New regexes to add (from 19-RESEARCH Pattern 1): nodes loaders ``import\(`\.\./nodes/(\d+)\.([^`]+)`\)`` over the `entry/app.*.js` source; `node_ids:\s*\[([^\]]*)\]` over the html; closure walk with ``(?:from|import)\s*["'`]([^"'`]+\.js)["'`]`` (never matches `import(`).

**Containment and fail-closed pattern to reuse for every closure file** (`gzSum`, lines 35-54): keep the non-relative-ref check, the `rel.startsWith('..')` containment check and the "referenced file does not exist" error. Closure imports must pass through the same checks (resolve relative to the importing file, not the page). Add a new throw "Kit layout not recognised" when `entry/app.js` is referenced but yields no node loaders.
```js
if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('/')) {
	throw new Error(`${page}: cannot measure non-relative ref ${ref}`);
}
const file = resolve(base, ref.split(/[?#]/)[0]);
const rel = relative(root, file);
if (rel.startsWith('..') || rel === '') {
	throw new Error(`${page}: ref ${ref} resolves outside the build directory`);
}
if (!existsSync(file) || !statSync(file).isFile()) {
	throw new Error(`${page}: referenced file ${ref} does not exist`);
}
sum += gzipSync(readFileSync(file), { level: 9 }).length;
```
Count each distinct file once (`new Set`), by absolute path, since closure files are reached from several importers.

**Error message format to keep** (line 140): `${route}: initial JS ${kb(jsGz)} KB gz exceeds the ${kbLimit(limit)} KB budget`. Existing tests regex against it.

**Headroom (BUDGET-02):** `checkBudget` takes `{ limit = BUDGET_BYTES }` (line 111). The 58 KB assertion can be a test or a new option reading `BUDGET_BYTES - 2 * 1024`; the limit constant itself must not change (test at assert-budget.test.ts line 127 pins it).

---

### `scripts/assert-budget.test.ts` (test, file-I/O fixtures)

**Analog:** itself. Reuse `build(files)` (lines 20-28), `gz` (line 30), `page(prefix, extraPreload)` (lines 33-62), `golden(chunk)` (lines 70-84).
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
**Pitfall 2 (must handle):** `APP` fixture (line 66) is `export const nodes = [];` and `page()` has no `node_ids`. A fail-closed oracle will throw on all 13 existing tests. Extend the helpers to emit a Kit-3-shaped `entry/app.js` containing ``() => import(`../nodes/0.x.js`)`` style loaders, a boot script with `node_ids: [0, 5]`, nodes 0 and 1 files, and keep the existing expectations (they sum `START + RUNTIME + chunk + FRAME + APP`, so add the node files to those expected sums).

**Planted-undercount mutant** (copy the shape of the 200 KB test, lines 131-143): put `randomBytes(200 * 1024)` in a chunk imported statically only by node 1 and NOT modulepreloaded; assert `errors` has one entry matching `/^tools\/x\/index\.html: initial JS 2\d\d\.\d KB gz exceeds the 60 KB budget/`.
```ts
const dir = build(golden(randomBytes(200 * 1024)));
const { rows, errors } = checkBudget(dir);
expect(errors).toHaveLength(1);
expect(errors[0]).toMatch(/^tools\/x\/index\.html: initial JS 2\d\d\.\d KB gz exceeds the 60 KB budget/);
```
**Fail-closed case:** copy the "missing file is an error" test (lines 103-110): `expect(() => initialJs(dir, 'index.html')).toThrow(/Kit layout not recognised/)`.

---

### `scripts/lib/transfer-compare.mjs` + `.d.mts` + `scripts/transfer-compare.test.ts` (utility, pure transform)

**Analog for the types file:** `scripts/assert-csp.d.mts` (exact; same reason, a typed `apps/web` spec imports an untyped `.mjs`):
```ts
// Types for assert-csp.mjs, so typed consumers ... can import ... without type-checking the whole untyped oracle.
export const CONNECT: string[];
export function checkHtml(relPath: string, html: string, opts?: { analyticsHost?: string }): string[];
```
Write `export function compareTransfer(a: { oracle: number; measured: number; tolerance: number }): { ok: boolean; diff: number };` (name the `.d.mts` next to the `.mjs`; note `assert-csp.d.mts` sits in `scripts/`, while `pnpm-cmd.d.mts` and `windows-path.d.mts` sit in `scripts/lib/`, so `scripts/lib/transfer-compare.d.mts` follows the lib precedent).
**Test:** the three assertions from 19-RESEARCH "Mutant B" (3 KB undercount rejected, equality ok, 900 B skew ok). Tolerance constant 1024.

---

### `scripts/dependabot-config.test.ts` (test, file-I/O)

**Analog:** `scripts/workflow-gate.test.ts` (read-as-text pattern, lines 1-12):
```ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
const WORKFLOW = join(import.meta.dirname, '../.github/workflows/ci.yml');
const text = readFileSync(WORKFLOW, 'utf8');
```
Point at `../.github/dependabot.yml`; assert the text contains `dependency-name: 'svelte'` and `versions: ['>=5.58.1']`. No YAML parser is needed (the repo reads text deliberately; `.github/` is Prettier-ignored).

---

### `.github/dependabot.yml` (config)

**Analog:** itself, `ignore:` block lines 10-15. Add an entry in the same single-quote style with a one-line why-comment (precedent: the `@types/node` comment on line 13):
```yaml
    ignore:
      - dependency-name: 'pnpm'
        update-types: ['version-update:semver-major']
      # @types/node majors: owner decision B (Phase 13), re-evaluated in Phase 14/16.
      - dependency-name: '@types/node'
        update-types: ['version-update:semver-major']
```
New: `- dependency-name: 'svelte'` / `versions: ['>=5.58.1']` with a comment that 5.58.1+ adds about 4 KB to every route (Phase 19, D-01). Do not write NAME=value style strings in the comment (secret-scan hook). Also resolve the Prettier drift (research step 2) as a separate mechanical commit; that is not an analog task.

---

### `apps/web/tests/e2e/helpers/js-transfer.ts` (test helper)

**Analog:** `apps/web/tests/e2e/helpers/beacons.ts` (plain module, not a spec, header comment explaining scope, typed Playwright imports):
```ts
// Shared reader for the first-party beacon collector ... A plain module, not a spec.
import type { APIRequestContext } from '@playwright/test';
export const beaconTag = (label: string): string => `tran-${label}-${process.pid}-...`;
```
Body from 19-RESEARCH "Measuring real JS transfer": fresh context with `serviceWorkers: 'block'`, `page.on('response')` collecting `.js` pathnames, `res.body()` then `gzipSync(b, { level: 9 }).length`, `goto` then `networkidle` then a fixed 2,500 ms settle, no retries and no `toPass` (repo forbids them; see `playwright.config.ts` line 23 comment). Needs `import { gzipSync } from 'node:zlib'`.

---

### `apps/web/tests/e2e/budget-transfer.spec.ts` (e2e, root project only)

**Analog:** `apps/web/tests/e2e/perf.spec.ts` (measured once on the root build):
```ts
test.beforeEach(() => {
	test.skip(test.info().project.name !== 'root', 'measured once, on the root build');
});
```
Note the `root` project runs every spec without the `.configured.spec.ts` suffix, and `sub` also runs it. Either skip `sub` the same way as perf.spec.ts, or add `testIgnore` (do not edit playwright.config.ts unless needed). Use `page.goto('tools/cash-on-cash/')` style relative URLs (baseURL has a trailing slash, config lines 58-64). Oracle side: import `initialJs` from `../../../../scripts/assert-budget.mjs` and `compareTransfer` from `../../../../scripts/lib/transfer-compare.mjs` (relative-path style as in `analytics.configured.spec.ts` line 12: `'../../../../scripts/lib/build-targets.mjs'`). Resolve the build directory from the repo root (`apps/web/build`). Nine gated routes: feedback, for-agents, for-investors, for-renters, tools, and the four calculators (affordability, cap-rate, cash-on-cash, dscr). Affordability only passes once the slider import is deferred.

### `apps/web/tests/e2e/budget-transfer.configured.spec.ts` (e2e, configured project)

**Analog:** `apps/web/tests/e2e/analytics.configured.spec.ts` (header comment explaining the configured build, `import { siteEnv } from './site-env'`, `test.use({ userAgent: ... TAG })`). Every configured page load sends a beacon, so tag the user agent with `beaconTag('budget')` and clean up with `resetBeacons` like the analytics spec, to avoid polluting other specs. The analytics tracker adds about 0.84 KB measured; the 1 KB tolerance covers it. Oracle dir is `apps/web/build-configured`.

---

### `apps/web/src/routes/+error.svelte` (component)

**Analog:** `AffordabilityResult.svelte` lines 212-220 (inline anchor carrying ButtonLink's primary classes, with the eslint-disable pair for `svelte/no-navigation-without-resolve`):
```svelte
<!-- eslint-disable svelte/no-navigation-without-resolve -- searchHref is resolve() output -->
<a
	href={searchHref}
	class="inline-flex min-h-12 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-md bg-primary px-6 text-body font-semibold text-primary-foreground transition-colors duration-150 ease-out hover:bg-primary-hover motion-safe:active:translate-y-px"
>
```
**Change:** current file (lines 6 and 31) imports `ButtonLink` and renders `<ButtonLink href={resolve('/(marketing)')} variant="primary">Go to the home page</ButtonLink>`. Replace with the plain anchor above (no icon, so no `ToolIcon` import either; the icon chunk is what costs 1.7 KB). Keep `SiteHeader` and `SiteFooter` (they are in every tool page already). Keep the `href={resolve('/(marketing)')}` expression and add the eslint-disable comment pair if the lint rule fires. Verify the mapping in the 19-RESEARCH ranked option 1 by remeasuring with `pnpm build:configured`.

### `AffordabilityResult.svelte` (component, lazy import)

**Analog:** itself, lines 13 and 37-40:
```svelte
import { onMount } from 'svelte';
...
let Slider = $state<typeof SliderComponent | null>(null);
onMount(() => {
	void import('#lib/components/ui/slider/index.js').then((m) => (Slider = m.Slider));
});
```
**Change:** replace the `onMount` block with an `$effect` that imports once `result !== null && Slider === null` (shape in 19-RESEARCH "Slider deferral"); drop the `onMount` import if unused elsewhere (grep first). Update the header comment lines 7-12 (it claims "imported after mount"). The component is shared with the renter portal, so `renter-affordability.spec.ts` must stay green. The slider mount site is line 178 (`{#if Slider}`), already guarded.

---

## Shared Patterns

### Fail-closed build parsing
**Source:** `scripts/assert-budget.mjs` `gzSum` lines 35-54. **Apply to:** every new file read in the closure walk. A missing, absolute or escaping reference is an error, never a silent 0.

### Fixtures under tmpdir, cleaned in `afterAll`
**Source:** `scripts/assert-budget.test.ts` lines 15-28. **Apply to:** any new oracle fixture.

### Read-as-text config tests
**Source:** `scripts/workflow-gate.test.ts` lines 1-12 and 213-224. **Apply to:** `dependabot-config.test.ts`. If `ci.yml` is touched, that file pins both `assert-budget.mjs` steps exactly (`count(quality, 'scripts/assert-budget.mjs')` is 2, no `env:` block). The research plan adds no CI step (the cross-check rides the existing E2E step), so leave it alone.

### Relative imports of `.mjs` scripts from typed e2e specs
**Source:** `analytics.configured.spec.ts` line 12. **Apply to:** both new specs; pair each `.mjs` import with a `.d.mts` (`assert-budget.mjs` has none today; add `scripts/assert-budget.d.mts` for `initialJs`, since the spec imports it and `svelte-check` runs with checkJs).

### Measure on the build that ships
**Source:** tasks/lessons.md rule cited in 19-RESEARCH. **Apply to:** every cut task: rebuild with `pnpm build:configured` and `pnpm build:root`, then `pnpm budget:assert`, before claiming a saving.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| Tool-page code trims (option 3: `tools/shared.ts`, `finance/money.ts`, `tool-inputs.ts`, SeoHead/jsonld runtime, footer/PortalSwitcher markup) | component/utility | transform | A byte-saving refactor, not a pattern copy. Planner should schedule a sourcemap-attribution spike first (19-RESEARCH, option 3) and decide per module. Hydration safety of removing client JSON-LD is verified by `seo.spec.ts`. |

## Metadata

**Analog search scope:** `scripts/`, `scripts/lib/`, `.github/`, `apps/web/tests/e2e/` and `helpers/`, `apps/web/playwright.config.ts`, `apps/web/src/routes/+error.svelte`, `apps/web/src/lib/features/shared/affordability/`
**Files scanned:** about 14 read in full or in part
**Pattern extraction date:** 2026-11-29
