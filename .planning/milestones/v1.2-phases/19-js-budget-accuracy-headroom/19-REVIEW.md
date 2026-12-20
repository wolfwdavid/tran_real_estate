---
phase: 19-js-budget-accuracy-headroom
reviewed: 2026-12-02T02:17:52Z
depth: standard
files_reviewed: 23
files_reviewed_list:
  - scripts/assert-budget.mjs
  - scripts/assert-budget.d.mts
  - scripts/assert-budget.test.ts
  - scripts/lib/transfer-compare.mjs
  - scripts/lib/transfer-compare.d.mts
  - scripts/transfer-compare.test.ts
  - scripts/dependabot-config.test.ts
  - scripts/supply-chain.test.ts
  - .github/dependabot.yml
  - pnpm-workspace.yaml
  - apps/web/vite.config.ts
  - apps/web/src/routes/+error.svelte
  - apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte
  - packages/core/src/finance/cents.ts
  - packages/core/src/finance/parse.ts
  - packages/core/src/finance/money.ts
  - packages/core/src/format/base.ts
  - packages/core/src/format/more.ts
  - packages/core/src/format/index.ts
  - apps/web/tests/e2e/helpers/js-transfer.ts
  - apps/web/tests/e2e/budget-transfer.spec.ts
  - apps/web/tests/e2e/budget-transfer.configured.spec.ts
  - docs/RUNBOOK.md
findings:
  critical: 0
  warning: 6
  info: 6
  total: 12
status: issues_found
---

# Phase 19: Code Review Report

**Reviewed:** 2026-12-02T02:17:52Z
**Depth:** standard
**Files Reviewed:** 23
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

The phase diff (`dac9e51..HEAD`) was read file by file, the oracle was run against the two builds on
disk (`apps/web/build`, `apps/web/build-configured`, both built 2026-12-01), and nine synthetic
fixtures were run through `initialJs` / `checkBudget` to test the guards. Formatting churn from
`be3bef4` was ignored.

No Critical finding. The oracle is right on today's build (the cross-check difference is 0 B on all
nine routes on both builds), the finance/format split keeps the public export set identical with no
cycle, and `+error.svelte` uses `resolve()` correctly with the exact ButtonLink primary classes (the
focus ring comes from the global `:focus-visible` rule in `app.css:88`).

The concerns are all about how the gate behaves when something changes:

- The oracle's "fail closed" guard only fires once `entry/app.js` has been found. Two shapes of Kit
  boot HTML make it return a low figure with no error (WR-01).
- The 1,024 B tolerance is pure slack: both sides are gzip-9 of the same bodies, the observed
  difference is 0 B, and the phase's own mutant test showed a 902 B undercount passing (WR-02).
- The 58 KB headroom line is asserted on a figure that excludes the tracker, and only on nine
  hard-coded routes. On the shipping build the tightest route really transfers 59,505 B, over the
  59,392 B line (WR-03, WR-04).
- The `shell` group's correctness rests on undocumented rolldown ordering, with an E2E test as the
  only guard, when a build-level check is available (WR-05).

What was not checked: no Playwright run, no fresh build (figures come from the builds on disk), and
the advisory IDs in `pnpm-workspace.yaml` were not verified against the advisory database.

## Warnings

### WR-01: The oracle fails open when the Kit boot shape is not recognised

**File:** `scripts/assert-budget.mjs:79-80, 86-87, 99`
**Classification:** WARNING
**Issue:** The "Kit layout not recognised" guard (line 93) sits inside `if (app)`, so it only fires
after `entry/app.js` was found among the refs. Two verified fixtures return a low figure with
`errors: []`:

1. Boot script imports written with backticks (`import(\`…/entry/app.js\`)`): the regex on line 79
   accepts only `"` and `'`, so no ref is collected, `app` is undefined, and the whole node closure
   is skipped. `initialJs` returned **0** for a page whose route node was 200 KB, and `checkBudget`
   reported PASS.
2. A quoted or minified key (`{"node_ids":[0,2]}`): the regex on line 99 does not match, the `?? []`
   fallback silently yields only nodes 0 and 1, and the route's own 200 KB node was not counted
   (returned 198 B, PASS).

The node-loader regex on line 89 has the same dependency on backticks, but that one does fail closed
(a double-quoted loader throws "node 2 has no loader"), so the asymmetry is clearly unintended. Line
99 also takes the first `node_ids: [` anywhere in the HTML, including visible page text.

Today the browser cross-check would catch both, but `pnpm budget:assert` is documented as the gate
and runs alone in the CI budget steps.
**Fix:** Fail closed on gated routes when a Kit page is not fully recognised:

```js
const isKit = /__sveltekit_\w+\s*=/.test(html);
if (isKit && !app) throw new Error(`${page}: Kit boot script found but entry/app.js was not`);
// inside `if (app)`:
const m = /\bnode_ids["']?\s*:\s*\[([^\]]*)\]/.exec(html);
if (!m) throw new Error(`${page}: Kit layout not recognised (no node_ids in the boot script)`);
```

Also accept a backtick in the line 79 character classes, and add both fixtures as tests.

### WR-02: The 1,024 B tolerance hides real undercounts; the measured difference is 0 B

**File:** `scripts/lib/transfer-compare.mjs:3-8`, `apps/web/tests/e2e/helpers/js-transfer.ts:37, 132-138`
**Classification:** WARNING
**Issue:** The header comment justifies the tolerance as "CDN gzip skew (about 0.25 KB)". That skew
cannot occur in this test: `measureJs` does not read wire bytes, it gzips each decoded body at level 9
(line 37), exactly as the oracle does. The two figures are deterministic functions of the same files,
so any non-zero difference means the file sets differ. `19-VERIFICATION.md:106` records 0 B on all
nine routes on both builds, and `19-VERIFICATION.md:120` / `19-05-SUMMARY.md:41` record that a mutant
oracle that drops nodes 0 and 1 (902 B) passes the cross-check. Concrete failure: a new eagerly
loaded chunk under 1 KB gz (for example a small `import()` in the root layout) is never counted and
never flagged; three of them can use up the whole 2 KB headroom, one test run at a time, as long as
each lands with the oracle re-baselined by other changes.
**Fix:** Pass `tolerance: 0` from `js-transfer.ts` (keep the parameter for unit tests), and correct
the comment to say both sides are gzip-9 of decoded bodies so the expected difference is zero. If a
non-zero allowance is wanted, make it a named file list like the tracker, not a byte budget.

### WR-03: The 58 KB headroom is asserted on a figure that excludes the tracker; the shipping build is over the line

**File:** `apps/web/tests/e2e/helpers/js-transfer.ts:125-131, 139`
**Classification:** WARNING
**Issue:** Line 139 asserts `oracle <= BUDGET_BYTES - headroomBytes`. On the configured build (the
one that ships) the tracker chunk loads on every page, is not in the oracle, and is subtracted from
the measured figure before comparison. Measured on the build on disk: `tools/affordability/` oracle
58,646 B, tracker `chunks/CJG5g8Gp.js` 859 B gz, real JS transfer **59,505 B**. The line is 59,392 B,
so the real headroom is 1,935 B, not the 2,048 B the test and `docs/RUNBOOK.md` ("every gated route
must sit at least 2,048 B under the limit") claim. Worst case the arithmetic allows: oracle 59,392 +
tolerance 1,024 + tracker allowance 1,024 = 61,440 B, exactly the limit with zero headroom.
D-03 says headroom "by the corrected count", so this follows the letter of the decision, but the
count is still uncorrected by 859 B for the production build.
**Fix:** Assert the headroom on what the browser fetched, which is already in hand:

```ts
expect(bytes, `${route} headroom`).toBeLessThanOrEqual(BUDGET_BYTES - headroomBytes);
```

(`bytes` is the unsubtracted total.) That fails today on configured `tools/affordability/` by 113 B,
so either trim that route or state in the RUNBOOK that the headroom figure excludes the tracker.

### WR-04: The cross-check and the headroom rule cover nine hard-coded routes, not the gated set

**File:** `apps/web/tests/e2e/helpers/js-transfer.ts:73-83, 116`
**Classification:** WARNING
**Issue:** `GATED` is a literal list. The oracle gates by pattern (`HARD` in
`scripts/assert-budget.mjs:18-23`, e.g. `tools/[^/]+/index.html`). A fifth tool page, or a fourth
`for-*/` page, is gated at 60 KB by the script but gets no browser cross-check and no headroom
assertion, because the headroom rule exists only in this loop. A new tool at 59.9 KB passes every
check in the repo. Nothing asserts that `GATED` equals the gated routes in the build.
**Fix:** Derive the list from the build (the directory is already known to exist at this point):

```ts
const GATED = checkBudget(dir).rows.filter((r) => r.budget !== null).map((r) => r.route.replace(/index\.html$/, ''));
```

or keep the literal and add one test asserting it equals that derived list.

### WR-05: The `shell` group depends on undocumented rolldown ordering, and only an E2E test guards it

**File:** `apps/web/vite.config.ts:57-61`
**Classification:** WARNING
**Issue:** Three things must all hold or every error page reloads forever (and a sub-path build gets
an empty `base`), per `.planning/debug/resolved/shell-group-404-reload-loop.md`:

1. Kit keeps the module at a path containing `runtime/client/payload` (line 59, `id.includes`). A Kit
   bump that renames or inlines it makes the function return `'shell'` for everything, with no build
   error.
2. rolldown keeps cutting same-group chunks in name order (`'kit-payload' < 'shell'`). The debug
   record calls this "undocumented ordering".
3. The experimental `codeSplitting` API keeps its meaning.

The only guard is the "axe on the 404 page" E2E test. The comment tells a maintainer what to re-run,
which is good, but a deterministic build-level check exists and is not used: the built output has
`_app/immutable/entry/payload.<hash>.js`, and `entry/start.<hash>.js` statically imports it (verified
on both builds: `static: ./payload.DSmR2FwN.js, ../chunks/DUTjbZNf.js`).

Secondary: the `test` string is an unanchored regex. `SiteHeader` also matches a future
`SiteHeaderMenu.svelte`, `content/tools/meta` matches `content/tools/metadata…`, and
`@sveltejs/kit/src/(…|utils|…)` takes the whole `utils/` directory. Each silent extra match moves
bytes into a chunk every gated page loads.
**Fix:** Add the check to `assert-budget.mjs` (it already reads `entry/`), or to a small build test:

```js
const entry = join(root, '_app/immutable/entry');
const payload = readdirSync(entry).find((f) => /^payload\..*\.js$/.test(f));
const start = readdirSync(entry).find((f) => /^start\..*\.js$/.test(f));
if (!payload || !readFileSync(join(entry, start), 'utf8').includes(`./${payload}`))
	throw new Error('Kit payload module is not its own chunk (see vite.config.ts shell group)');
```

Anchor the pattern alternatives with `\.svelte` / `\.(ts|js)` suffixes or a trailing `/`.

### WR-06: A failed slider import is an unhandled rejection and is retried on every result change

**File:** `apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte:37-41`
**Classification:** WARNING
**Issue:** `void import(...).then(...)` has no rejection handler. If the chunk fetch fails (offline
before the service worker has precached it, or a stale tab after a deploy replaced the hashed chunk),
the promise rejects unhandled and `Slider` stays `null`. The effect depends on `result`, which is a
new object on each recalculation, so every keystroke in the income field then starts another
`import()` and another unhandled rejection. The same re-run happens while a first import is still
pending; that case is harmless because the module map dedupes it. The user is left with a permanent
blank 44 px gap. The number input still works, so no function is lost, which is why this is not
higher. The missing `catch` predates the phase (the old `onMount` version had it too); the
repeat-on-every-change behaviour is new.

No focus or announcement problem was found: the slider replaces an `aria-hidden` placeholder of the
same height while focus is in another field, and the paired number input carries the label.
**Fix:** Start the import once and swallow the failure, leaving the number input as the fallback:

```ts
let requested = false;
$effect(() => {
	if (result === null || requested) return;
	requested = true;
	import('#lib/components/ui/slider/index.js').then(
		(m) => (Slider = m.Slider),
		() => (requested = false) // shortcut: no retry UI; the number input stays usable
	);
});
```

(`requested` is a plain variable so the reset does not re-run the effect; the next result change
retries once.)

## Info

### IN-01: Eager dynamic imports are invisible to the oracle; the Kit client chunk is counted only because it is modulepreloaded

**File:** `scripts/assert-budget.mjs:106-114`
**Issue:** `entry/start.*.js` loads the Kit client with a dynamic `import("../chunks/Dr-Wgyhw.js")`
on every page. The closure walk skips it by design; it is counted only because the HTML carries a
`modulepreload` link for it. A fixture with an unconditional `import("../chunks/big.js")` in
`start.js` (200 KB) returned 223 B and PASS. The cross-check covers this today (subject to WR-02 and
WR-04), but the header comment (lines 3-7) reads as if dynamic imports never load up front.
**Fix:** Say so in the header comment: "eager dynamic imports are counted only when modulepreloaded;
the browser cross-check is the guard". Optionally follow dynamic imports found in `entry/start.*.js`.

### IN-02: Small parsing and containment gaps in the oracle

**File:** `scripts/assert-budget.mjs:31, 41, 110`
**Issue:** Verified with fixtures, none reachable with today's Kit output:
- Line 31: `attr` reads double-quoted attributes only. `<link rel='modulepreload' href='…'>` for a
  200 KB chunk returned 0.
- Line 110: only `.js` specifiers are followed. A static `import "../chunks/big.mjs"` was not counted.
- Line 41: `rel.startsWith('..')` is the containment test. On Windows a UNC ref
  (`\\\\host\\share\\x.js`) passes the scheme check on line 36, `relative()` returns the absolute UNC
  path, and the file is read. Only its gzip size is exposed and the input is the repo's own build.
- Line 110 can also match prose inside a string (`"use import './thing.js' instead"`); that case
  throws "referenced file does not exist", so it fails closed, but the message is misleading.
**Fix:** Use `["']` in `attr`, `\.m?js` on line 110, and `rel.startsWith('..') || isAbsolute(rel)` on
line 41.

### IN-03: The Dependabot test checks two substrings independently

**File:** `scripts/dependabot-config.test.ts:10-13`
**Issue:** `toContain("dependency-name: 'svelte'")` and `toContain("versions: ['>=5.58.1']")` do not
require the `versions` line to belong to the svelte entry. A file where `versions` sits under
`@types/node` and svelte is a bare ignore (all svelte updates blocked) passes this file and the
`+ 1` count in `supply-chain.test.ts:160`. Note the hold itself does not rely on Dependabot alone:
`svelte` is pinned to exactly `5.58.0` in `package.json` and `apps/web/package.json`.
**Fix:** One assertion:
`expect(ignoreBlock).toMatch(/- dependency-name: 'svelte'\n\s+versions: \['>=5\.58\.1'\]/)`.

### IN-04: `supply-chain.test.ts` requires the `audit:` block to be last in `pnpm-workspace.yaml`

**File:** `scripts/supply-chain.test.ts:94`, `docs/RUNBOOK.md` ("Audit overrides" bullet)
**Issue:** The planted-id check appends `    - GHSA-…` to the end of the file and expects the helper
to read it as part of `audit.ignore`. pnpm does not care about key order, so any key added after
`audit:` turns the test red for a reason unrelated to what it checks. The phase placed `overrides:`
above `audit:` and documented the constraint in the RUNBOOK instead of removing it.
**Fix:** Plant inside the block: `yaml.replace(/^(  ignore:\n)/m, '$1    - GHSA-pxg6-pf52-xh8x\n')`,
then delete the RUNBOOK sentence about ordering.

### IN-05: Unicode escapes became literal look-alike characters in the split

**File:** `packages/core/src/finance/parse.ts:15`, `packages/core/src/format/base.ts:7`, `packages/core/src/format/more.ts:7`
**Issue:** `dac9e51` had `/^[-−]/`, `'−'` and `'—'`. The new files hold the literal
characters. The bytes were checked (E2 88 92 and E2 80 94) and behaviour is unchanged, but
`/^[-−]/` now reads as a duplicated hyphen, and an editor or a "fix dashes" pass can change it
without any visible diff. The post-check parser depends on these exact code points.
**Fix:** Restore the `−` / `—` escapes.

Otherwise the split is clean: `money.ts` and `format/index.ts` re-export the same ten names each as
before, bodies are byte-for-byte moves, and the import graph is acyclic (`parse -> cents`,
`base -> cents`, `more -> base, cents`).

### IN-06: Minor robustness and duplication

**File:** `apps/web/tests/e2e/helpers/js-transfer.ts:65`, `apps/web/src/routes/+error.svelte:33`, `apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte:217`
**Issue:**
- `js-transfer.ts:65`: `find(...)!` on the entry file. A partial build (`_app/` present, no
  `entry/app.*`) throws a `TypeError` from `join` at collection time in every project, instead of the
  clear "not built" test from line 95.
- The ButtonLink primary class string is now copied in three places (ButtonLink, `+error.svelte`,
  AffordabilityResult). A restyle of ButtonLink will leave the two copies behind.
- `assert-budget.test.ts` has no fixture for an import cycle or an `export * from` edge, although the
  comment on `assert-budget.mjs:106-107` claims both are handled (they are, by reading).
**Fix:** Throw a named error when the entry file is missing; export the class string from one module
both components import (a string constant costs no icon set); add the two fixtures.

---

_Reviewed: 2026-12-02T02:17:52Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Disposition (Phase 27)

Recorded 2026-12-19 under DEBT-13. Commits are in this repository and were read for what they changed.

| Item | Disposition | Evidence or reason |
| ---- | ----------- | ------------------ |
| WR-01 oracle fails open on an unrecognised Kit boot shape | Fixed in Phase 27 (plan 27-01) | `d5e38870`: backtick imports followed, quoted `"node_ids"` parsed, a missing app chunk or missing `node_ids` throws; 4 planted tests, run red against the old code. |
| WR-02 1,024 B tolerance hides undercounts | Fixed in Phase 27 (plan 27-02) | `4819a886`: `TRANSFER_TOLERANCE_BYTES` is 0, the 902 B undercount is rejected, stale prose rewritten. Measured diff is 0 B on all 11 cross-checked routes. |
| WR-03 headroom asserted on a figure that excludes the tracker | Fixed in Phase 27 (plans 27-02, 27-04), under owner decision D-06 | `71d73d25` first counted the tracker chunk inside the 58 KB line (stricter than the final rule). `7632de42` replaced it with the rule that landed: the 2,048 B headroom applies to page code (tracker excluded) and page code plus the tracker chunk must be at or under 60 KB, in one exported `routeLimitErrors` used by the Node gate and the browser specs. The tracker chunk is capped at 1,024 B gz. On the configured build the tightest route (`tools/affordability/`) is 232 B under the headroom line and 1,421 B under 60 KB. Not the review's suggested rule (headroom on the full browser figure), which D-06 rejected. |
| WR-04 nine hard-coded routes | Fixed in Phase 27 (plans 27-01, 27-02) | `432eb1db` adds `routeSetErrors` (the gated set must equal the cross-check list plus the recorded exempt routes); `ea11d0ee` derives the browser loop from the build and shares one list with `public-pages.test.ts`. |
| WR-05 shell chunk split depends on rolldown ordering | Fixed in Phase 27 (plan 27-01) | `432eb1db` adds `payloadChunkErrors` (the Kit payload must be its own chunk, imported by `start.*.js`), run by `pnpm budget:assert`; `a9d5fbb1` anchors the shell regex to real file names. Mutation-proven against a real build in the 27-01 summary. |
| WR-06 failed slider import (not in the Phase 27 list; noted for completeness) | Fixed before Phase 27 and hardened in it | `e88d511f` (2026-12-08) loads the slider once; plan 27-03 moved the guard into `loadOnce` with a unit test, a source pin and a mutation proof (`e834e700`, `adb4ec85`). |
| IN-01 eager dynamic imports invisible to the oracle | Open-info | Not changed. The browser cross-check (now tolerance 0) is the guard and covers it today. The oracle header comment was not reworded. |
| IN-02 oracle parsing and containment gaps | Open-info | Unreachable with today's Kit output (verified by the reviewer); the new fail-closed guards in `d5e38870` cover the shapes most likely to appear. Quote and `.mjs` handling remain as reviewed. |
| IN-03 Dependabot test checks two substrings independently | Fixed in 27-11 (`b8f109f6`) | It was a one-line change: `dependabot-config.test.ts` now asserts one regex that ties the `versions: ['>=5.58.1']` line to the `svelte` entry. Mutation-checked: moving the line off the svelte entry turns the test red. |
| IN-04 `supply-chain.test.ts` needs `audit:` last in `pnpm-workspace.yaml` | Open-info | No Phase 27 plan changes it (27-11 only notes the constraint as a pitfall). A change that adds keys after `audit:` turns that test red for an unrelated reason; the RUNBOOK documents the ordering. |
| IN-05 look-alike characters in the format split | Open-info | Behaviour unchanged (bytes were verified by the reviewer); restoring the escapes is a code change this records-only plan does not make. |
| IN-06 minor robustness and duplication | Open-info | Not changed; none is reachable as a defect today. |
