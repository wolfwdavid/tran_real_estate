# Phase 27: Gates and Records Foundation - Research

**Researched:** 2026-12-19
**Domain:** build/CI gate hardening (Node scripts + Vitest + Playwright), planning-record hygiene, Dependabot triage. No new runtime features, no new packages.
**Confidence:** HIGH on code facts (all read from the repo this session); MEDIUM on the two "will it pass" predictions (tolerance 0 and the tracker headroom), because e2e was not run.

## Summary

Most of DEBT-10 is not in `scripts/assert-budget.mjs`. WR-01 and WR-05 are (parser fail-open; shell split check). But WR-02 (1,024 B tolerance), WR-03 (tracker excluded from the headroom figure) and WR-04 (hard-coded nine-route list; now eleven) live in the Playwright helper `apps/web/tests/e2e/helpers/js-transfer.ts` and `scripts/lib/transfer-compare.mjs`. That helper only runs in e2e, so "the build fails" for those three needs a build-level check that `pnpm budget:assert` (and CI's two budget steps) can run without Playwright. The recommended design is below.

Two predictions the planner must plan around, both measured from the build output on disk (2026-12-18):
1. If the headroom rule counts the tracker (WR-03 fix as written), four configured-build tool pages fail the 58 KB line: affordability by 594 B, cap-rate 59 B, cash-on-cash 235 B, dscr 202 B. The hard 60 KB limit is not at risk (tightest 1,454 B under). CONTEXT says to trim first, and report to the owner if the trim is not small.
2. DEBT-14 cannot be proven by the existing browser test: its own header says the mocker caches a failed module so "the once-per-lifetime guard itself cannot be counted here". Removing `sliderRequested` would leave that test green. A new seam is needed (extract a `loadOnce` helper; see Pattern 3).

**Primary recommendation:** order the work as (1) oracle hardening with planted failures, (2) record/ledger/README/IN fixes, (3) slider seam + mutation proof, (4) Dependabot merges one at a time on the hardened gate, each behind owner approval.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** The phase decides every Dependabot PR open at phase start, not only the ones named when the requirement was written. As of 2026-12-19 that is #29 (npm-minor-patch group, 22 updates, checks green), #25 (`actions/setup-node` 7.1.0 to 7.2.0, checks failing), #21 (`tailwind-variants` 3.3.1 to 4.1.0, failing), #13 (`@sveltejs/adapter-static` 3.0.10 to 3.0.11, failing, targets a major the repo has left) and #11 (`pnpm/action-setup` 6.1.0 to 6.1.1, green). #23 was closed on 2026-12-10; record it as already closed. Re-list open PRs when the plan runs.
- **D-02:** #29 is handled whole: rebase it, run the full gates (three builds, unit, e2e, budget, `pnpm audit:deps`), and merge if all are green. If any gate fails, close it, add a Dependabot ignore for the failing package, and let Dependabot regroup. Do not split it by hand.
- **D-03:** A failing, stale or obsolete PR is closed with a recorded reason. A major version bump is merged only if it passes every gate with no code change; otherwise it is closed and noted as future work. No phase time goes into fixing forward.
- **D-04:** One owner approval per PR. Show the gate results for that PR and wait for the go-ahead before each merge. Each merge changes `main` and triggers a deploy, so watch ci and the chained live-smoke after each one before starting the next.
- **D-05:** Svelte stays at 5.58.0 or lower (existing hold). If #29 moves Svelte past it, that package is the one to ignore under D-02.

### Claude's Discretion (defaults are the starting point)
- **Budget gate tightening (DEBT-10):** the 60 KB limit is never raised. If tightening the 1,024 B tolerance (WR-02) fails a route that was passing on slack, first try to trim that route in this phase; if the trim is not small, stop and report the measured figure to the owner instead of loosening the gate. Each of WR-01..WR-05 is proven by a planted failure, and all three builds are rebuilt after any mutation check before a gate run.
- **UAT evidence rule (DEBT-16):** evidence is a pointer the check can see in the row: a file path under `docs/launch-proof/`, a CI run ID, or a commit SHA. Existing passed rows without a pointer are backfilled where the evidence exists in the records; a row with no findable evidence is reported to the owner, never silently downgraded and never grandfathered by an allowlist that would hide new violations. Only the owner sets a row's status.
- **Phase 26 review items (DEBT-11):** IN-05: move the one-line non-endorsement sentence beside the caveat so it is visible without opening the note (keep the tag). IN-06: reword to "HUD generally sets this figure at about the 40th percentile". IN-01, IN-02 and IN-07 are fixed as the review suggests. IN-03 and IN-04 touch the FMR generator, which Phase 29 rewrites: close them here with the recorded reason "folded into Phase 29" rather than fixing them twice. Any changed copy passes `pnpm banned`.
- **Records (DEBT-12, DEBT-13, DEBT-14):** the README Routes table is pinned to the route registry by a test in the existing readme test; the Phase 18, 20 and 21 items are record edits only; the slider guard is proven by removing it and watching a test fail.
- **Order and pushes:** oracle hardening before Dependabot merges, so the merges run on the hardened gate. Push in small batches, each with owner approval and a fresh `pnpm audit:deps`.

### Deferred Ideas (OUT OF SCOPE)
None raised. Phase 26 IN-03 and IN-04 are folded into Phase 29 (FMR Data v2).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DEBT-10 | Oracle fails closed; covers tracker, derived route list, tighter tolerance, shell split (WR-01..WR-05) | Sections "Budget oracle" and Patterns 1-2; measured headroom table |
| DEBT-11 | Phase 26 IN-01..IN-07 fixed or closed with recorded reason | Table "Phase 26 IN items" with files, smallest fix, pinned tests |
| DEBT-12 | README Routes table lists every route; test pins it to the registry | "README Routes pin": 48 routes, 35 rows, 13 missing, list below |
| DEBT-13 | Phase 18, 20, 21 record items closed | Table "Record items" |
| DEBT-14 | Slider once-only guard mutation-proven | Pattern 3 and Pitfall 3 (existing test cannot detect removal) |
| DEBT-15 | Every open Dependabot PR merged or closed with reason on fresh gates | Section "Dependabot" |
| DEBT-16 | Ledger check rejects a "passed" row with no evidence pointer, proven by planting one | Section "UAT ledger" |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Plain `pnpm` (pnpm 12.18.0, Node 24, `engines >=24 <25`). TypeScript pinned `~6.0.3`. Svelte pinned exactly `5.58.0` (root and `apps/web`).
- Never commit real RentCast data or CoStar-derived data; pre-commit runs `gitleaks staged` and `guard-real-data --staged`.
- Commit messages describe the change only; never mention AI assistants (`commit-hygiene.mjs` enforces on commit-msg and in CI `--history`). No Co-Authored-By trailer in this repo (project memory).
- Copy must never imply brokerage, appraisal or investment advice; `pnpm banned` scans `apps/web/src/lib/features/shared/fmr/`, `.../data/hud/`, `packages/core/src/markets/fmr.ts` under the global, renter and investor lists plus FMR_BANNED (`scripts/lib/banned-terms-rules.mjs:168-179`).
- Work through GSD; each push needs owner approval and a fresh `pnpm audit:deps` (project memory); run e2e one Playwright project at a time with `--workers=2`.
- Svelte hold: Dependabot ignores `svelte >=5.58.1` (Phase 19 D-01, about 4 KB gz on every route).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Budget oracle, route lists, shell/tracker checks | Build tooling (Node scripts over `apps/web/build*`) | CI workflow (`ci.yml` budget steps) | Pure file reads of prerendered output; no runtime |
| Browser cross-check (tolerance, headroom) | E2E (Playwright, `helpers/js-transfer.ts`) | Node (`transfer-compare.mjs`) | Needs a real Chromium fetch; must consume lists exported from the Node side |
| UAT ledger evidence rule | Planning-doc test (`scripts/human-uat-ledger.test.ts`) | `.planning/HUMAN-UAT.md` | Text oracle over a markdown table |
| README Routes pin | Doc test (`scripts/readme.test.ts`) | `apps/web/tests/e2e/routes.ts` (registry) | Test reads both as text/TS import |
| Slider once-only guard | Browser component (Svelte) | Node unit test on an extracted helper | Dynamic-import counts are not observable in a browser test |
| Dependabot triage | GitHub (PRs, ci, live-smoke) | `.github/dependabot.yml` + pinning tests | Owner-gated merges |

## Standard Stack

No new packages. Everything uses the existing toolchain. [VERIFIED: package.json, lockfile read]

| Tool | Version | Role |
|------|---------|------|
| Vitest | 5.1.2 | `scripts` project (`scripts/vitest.config.ts`, `include **/*.test.ts`), serial companions per `tooling/vitest/lanes.ts` |
| Playwright | 1.65.1 (3 projects: `root`, `sub`, `configured`; CI `workers: 2`, `retries: 1`, `--fail-on-flaky-tests`) | budget-transfer specs |
| Node / pnpm | 24.18.0 / 12.18.0 (local, checked) | scripts |
| gh CLI | authenticated (read-only calls worked) | PR inspection |

**Package Legitimacy Audit:** no external packages are installed by this phase. Dependabot PR #29/#21 bump existing dependencies, they do not introduce new names. slopcheck not applicable. Packages removed: none. Flagged: none.

## Budget Oracle (DEBT-10): what is where

[VERIFIED: read `scripts/assert-budget.mjs`, `assert-budget.test.ts`, `scripts/lib/transfer-compare.mjs`, `apps/web/tests/e2e/helpers/js-transfer.ts`, `budget-transfer*.spec.ts`, `apps/web/vite.config.ts`, `docs/RUNBOOK.md` L360-392; 19-REVIEW.md WR text]

| Item | Where it lives | Current state (unchanged since the 19-REVIEW) |
|------|----------------|---------------------------------------------|
| WR-01 fail-open | `assert-budget.mjs`: boot-import regex `import\(\s*["']...` (no backtick); `if (app) {...}` wraps the "Kit layout not recognised" guard; `node_ids:` regex `/node_ids:\s*\[([^\]]*)\]/` with `?? []` fallback and first-match-anywhere | Still fail-open. Real Kit 3.4.1 output is `kit.start(app, element, { node_ids: [0, 5, 49], ...})` after `import("../../_app/immutable/entry/start.X.js").then(...)` (double quotes, unquoted key), so a hardened parser stays compatible |
| WR-02 tolerance | `TRANSFER_TOLERANCE_BYTES = 1024` in `scripts/lib/transfer-compare.mjs`, passed explicitly from `js-transfer.ts`; pinned by `scripts/transfer-compare.test.ts` ("tolerance is 1024 bytes", "accepts a 900 B skew") | Both sides are gzip-9 of the same decoded bodies, so the expected diff is 0 B (19-VERIFICATION recorded 0 B on all routes both builds) |
| WR-03 tracker | `js-transfer.ts`: tracker (`chunks/CJG5g8Gp.js`, 859 B gz in the current configured build; found by the string `/api/send`) is subtracted from the browser figure, then headroom is asserted on the oracle figure only | Real transfer is oracle + 859 B on the configured (shipping) build |
| WR-04 route list | `js-transfer.ts` `GATED` literal, 11 routes; oracle `HARD` is a pattern (12 routes in the build: GATED + `tools/fair-housing-checker/`, which is deliberately excluded) | Nothing asserts GATED equals the build's gated set |
| WR-05 shell split | `apps/web/vite.config.ts` `codeSplitting.groups[0]` with an unanchored `test` regex and a `name()` that cuts `kit-payload` first; only guard is the "axe on the 404 page" e2e | Build check is cheap: in current build `entry/payload.DSmR2FwN.js` exists and `entry/start.DJqc3lNO.js` contains `./payload.DSmR2FwN.js` |

### Measured headroom (bytes gz of initial JS, oracle figure, builds dated 2026-12-18, `checkBudget` run this session)

Limit 61,440 B (60 KB). Headroom line 59,392 B (58 KB, from `headroomBytes = 2048`). Tracker 859 B on the configured build only; the root build ships no tracker.

| Route | root oracle | under 58 KB line | configured oracle | + tracker (859) | under 58 KB line incl. tracker |
|-------|------------:|-----------------:|------------------:|----------------:|-------------------------------:|
| tools/affordability/ | 58,918 | 474 | 59,127 | 59,986 | **-594 (fails)** |
| tools/cap-rate/ | 58,403 | 989 | 58,592 | 59,451 | **-59 (fails)** |
| tools/cash-on-cash/ | 58,580 | 812 | 58,768 | 59,627 | **-235 (fails)** |
| tools/dscr/ | 58,546 | 846 | 58,735 | 59,594 | **-202 (fails)** |
| for-investors/ | 57,576 | 1,816 | 57,806 | 58,665 | 727 |
| for-renters/ | 57,559 | 1,833 | 57,790 | 58,649 | 743 |
| for-agents/ | 57,452 | 1,940 | 57,682 | 58,541 | 851 |
| feedback/ | 56,591 | 2,801 | 56,815 | 57,674 | 1,718 |
| trust/ | 54,678 | 4,714 | 54,872 | 55,731 | 3,661 |
| tools/ | 52,633 | 6,759 | 52,843 | 53,702 | 5,690 |
| extension/ | 52,782 | 6,610 | 52,969 | 53,828 | 5,564 |
| tools/fair-housing-checker/ (not cross-checked) | 53,338 | 6,054 | 53,521 | 54,380 | 5,012 |

All twelve gated routes are under the hard 60 KB limit on both builds; the tightest including the tracker is affordability at 59,986 B (1,454 B of margin). Landing `index.html` is REPORT-only at 58.9 / 59.1 KB. Build output exists on disk (built 2026-12-18); no build was run for this research.

### Recommended design (smallest change that makes the failures build-level)

1. **Put the route lists in Node, not in the e2e helper.** Add to `assert-budget.mjs` (or a small `scripts/lib/gated-routes.mjs`, with a `.d.mts` per repo convention) `CROSS_CHECK_EXEMPT = ['tools/fair-housing-checker/']`. In the CLI path (`pnpm budget:assert`) fail when the set of HARD rows is not exactly `CROSS_CHECK_ROUTES ∪ EXEMPT`, with a message naming the missing/extra route. `js-transfer.ts` then derives its loop from `checkBudget(dir).rows.filter(r => r.budget !== null)` minus the exempt list instead of the literal `GATED`. This satisfies "fails when a route is missing from its list" at the cheapest tier (WR-04).
2. **Tracker (WR-03):** add `findTrackerGz(dir)` to the Node side (string `/api/send` in `_app/immutable/chunks/*.js`; the same rule `findTracker` uses) and have the CLI fail when the tracker exceeds 1,024 B gz, and when `--configured`/a tracker is present report `oracle + tracker` per route against the 60 KB limit. Headroom: choose between (a) trimming (CONTEXT default), or (b) stating in the RUNBOOK that the 2,048 B headroom excludes the tracker and asserting 2,048 B on `oracle` plus 1,024 B on the tracker file. Option (b) is the review's own fallback ("state in the RUNBOOK that the headroom figure excludes the tracker") but contradicts CONTEXT's "never loosen", so under the locked default, (a) is to be attempted first and the planner must include an owner checkpoint when the trim is not small (594 B on affordability is about 1% of the page's JS; whether it is "small" is a judgement for the executor with the 19-04-ATTRIBUTION.md table).
3. **Tolerance (WR-02):** `js-transfer.ts` passes `tolerance: 0`; keep the parameter in `compareTransfer` (unit tests keep their cases, but "tolerance is 1024 bytes" and "accepts a 900 B skew" pins must change: the exported default becomes 0 or the constant is removed). Fix the header comment (no CDN skew; both figures are deterministic gzip-9). Prediction: diff is 0 on all eleven routes on both builds (recorded in 19-VERIFICATION); this is the one gate step that can only be confirmed by running `pnpm test:e2e` budget-transfer specs on the `root` and `configured` projects, which this research did not do.
4. **WR-01:** implement exactly the 19-REVIEW fix: `isKit = /__sveltekit_\w+\s*=/.test(html)`; throw when `isKit && !app`; accept backtick in the `import(` and static-import character classes (`["'`]`); require `/\bnode_ids["']?\s*:\s*\[([^\]]*)\]/` and throw when absent (no `?? []`); anchor the `node_ids` search to the boot `<script>` body rather than the whole HTML. Add `attr()` single-quote support only if cheap (IN-02, not required by DEBT-10).
5. **WR-05:** add to `assert-budget.mjs` a build-level check (CLI and exported function so a fixture test can plant a failure): `entry/payload.*.js` must exist and `entry/start.*.js` must statically reference `./payload.<hash>.js`; else throw "Kit payload module is not its own chunk (see vite.config.ts shell group)". Anchor the `test` regex alternatives in `vite.config.ts` (`\.svelte`, `\.(ts|js)`, trailing `/`), then verify `pnpm budget:assert` numbers are unchanged after a rebuild (the regex tightening could move bytes; rebuild all three builds and diff the table).

### Planted-failure proofs (one test each, in `scripts/assert-budget.test.ts`, fixtures under `os.tmpdir()` per the file's pattern)

| WR | Plant | Expected |
|----|-------|----------|
| WR-01 | page with backtick `import(\`.../app.js\`)`; page with `{"node_ids":[0,5]}` quoted key; page with Kit boot script but no `entry/app` | `initialJs` / `checkBudget` throws or reports an error, never a low PASS |
| WR-02 | `compareTransfer({oracle: 1000, measured: 1902})` with the default | `ok: false` (a 902 B undercount, the Phase 19 mutant, now fails) |
| WR-03 | configured fixture whose tracker chunk is 2 KB; route at oracle 59,000 + tracker | checker fails on tracker size and on oracle+tracker headroom |
| WR-04 | fixture with an extra `tools/new/index.html` (HARD pattern match) not in the cross-check list | CLI exit 1 naming `tools/new/` |
| WR-05 | fixture where `start.*.js` does not reference the payload chunk (merged into shell) | check throws the named error |

Also add the two fixtures the review lists as missing (import cycle, `export * from` edge) only if cheap (IN-06, not a DEBT-10 requirement).

CI note: budget steps in `ci.yml` run `node scripts/assert-budget.mjs <dir> --require-tools` on the root leg (`build`) and the configured leg (`build-configured`). Any new CLI check must work on both and must not require the tracker to exist on the root build (root has none).

## Phase 26 IN items (DEBT-11)

[VERIFIED: 26-REVIEW.md read, current files read]

| IN | File(s) | Smallest fix | Pinned tests / checks touched |
|----|---------|--------------|-------------------------------|
| IN-01 `heading: 'label'` renders a `<p>`; fixed id | `FmrView.svelte` (prop type, `{#if heading === 'h3'}`), `FmrBenchmark.svelte:29` (prop type), `AnalyzerForm.svelte:53` (`heading="label"` caller) | Rename `'label'` to `'text'`; derive id with `$props.id()` | `fmr.ssr.test.ts:13,213-217` (uses `'label'` and literal `id="fmr-heading"` / `aria-labelledby="fmr-heading"` at 57,109,213-217), `AnalyzerForm.fmr.browser.test.ts:123` (`#fmr-heading`). A `$props.id()` change breaks those literals; renaming the prop alone is the minimal fix and the id derivation is optional (only one block per page today) |
| IN-02 `zipFromAddress` trailing country / wrong ZIP | `packages/core/src/markets/fmr.ts:72-76` | Strip optional `, USA\|US\|United States` before the regex; optionally require a two-letter state before the ZIP | `packages/core` fmr tests (add two cases); no copy |
| IN-03 `--now` local time | `scripts/gen-hud-fmr.mjs:200-206` | **Close: "folded into Phase 29"** (generator rewritten there) | none |
| IN-04 workbook row numbers | `scripts/lib/hud-fmr-rules.mjs:70-72`, `xlsx-mini.mjs` | **Close: "folded into Phase 29"** | none |
| IN-05 non-endorsement only inside `<details>` | `FmrView.svelte` (note block, `FMR_NOTE_5`) and `copy.ts` | Render `FMR_NOTE_5` as its own `<p>` directly under the caveat (outside `<details>`), remove it from the note list, drop the Landmark icon only if the owner prefers (CONTEXT says keep the tag) | **Pinned:** `fmr.ssr.test.ts:86-97` (note paragraph order includes "This site is not affiliated with"), `hud-fmr.spec.ts:407-414` (`note.locator('div > p')` list ends with `FMR_NOTE_5`), `FmrBenchmark.browser.test.ts`, DOM-order test (heading, tag, line, caveat, note) at `fmr.ssr.test.ts:~104-116`, `marketing.spec.ts:143` (data-coverage page, unaffected). Sample state (`FMR_NOTE_SAMPLE`) has no non-endorsement line; decide whether sample mode shows it (it never says HUD in the tag line) |
| IN-06 "about the 40th percentile" for all areas | `copy.ts:92-93` (`FMR_NOTE_1`) | Reword to "HUD generally sets this figure at about the 40th percentile ..." | **Pinned:** `copy.test.ts:76` (`/^HUD sets this figure at about the 40th percentile/`), `fmr.ssr.test.ts:93` (substring), `hud-fmr.spec.ts` imports `FMR_NOTE_1` (uses the constant, no literal). Update both literals |
| IN-07 `TAG` hand copy of ProvenanceChip `BASE` | `FmrView.svelte:~66` and `ProvenanceChip.svelte:28` (`const BASE` inside the component) | Export the base class string from a `.ts` module both import (Pitfall: `<script module>` export from the `.svelte` file is also fine) | `ui-class-guard` (`pnpm ui:guard`) scans class strings; keep the string identical |

`pnpm banned` must pass after IN-05/IN-06 (files are in FMR scope). IN-05 adds a sentence on every real-data state, so check it does not contain FMR_BANNED or comparison words (the `copy.test.ts` "no judgment/comparison wording" tests iterate every exported string, which will include it automatically if the constant stays exported).

Review warnings WR-01..WR-06 of Phase 26 are out of DEBT-11's scope; WR-05 (live region) is already fixed in the current `FmrView.svelte` (it announces through the shared announcer). Not verified whether WR-01..04/06 were closed in Phase 26 close-out; do not assume.

## README Routes pin (DEBT-12)

[VERIFIED: ran a node check this session]

- Registry: `apps/web/tests/e2e/routes.ts` exports `ROUTES` (48 entries, build-relative with trailing slash, `''` for landing). `scripts/deploy-checklist.test.ts` and `smoke.test.ts` already import from it, so the `scripts` Vitest project can import it (`'../apps/web/tests/e2e/routes.ts'`, no deps in that file).
- README Routes table (`README.md` L172-214) has 35 rows of the form ``| `/path/` | Group |``. Missing 13: `/tools/`, `/tools/affordability/`, `/tools/cap-rate/`, `/tools/cash-on-cash/`, `/tools/dscr/`, `/feedback/`, `/setup/rentcast/`, `/agent/studio/`, `/agent/studio/listing/`, `/agent/studio/social/`, `/agent/studio/reel/`, `/agent/studio/snapshot/`, `/print/snapshot/`. No extra rows.
- Add to `scripts/readme.test.ts` (existing `read`, `readme` helpers): parse rows with `/^\| `\/([^`]*)` \|/gm` inside the `## Routes` section only, then assert `rowsSet == new Set(ROUTES)` in both directions with named differences, and no duplicates. Plant proof: a test that mutates the README text (remove a row, add a bogus one) and runs the same comparison function, matching the repo's planted-defect style.
- Edit the paragraph under the table: it says the table lists "the app, marketing and legal pages" and that gated pages join `HARD`; update it to say the table is exact and pinned, and to name the new cross-check list location chosen in DEBT-10.
- Related Phase 21 IN-05 (`pnpm check` row wording at README L82) is a one-line README edit that fits this plan; the Commands table is pinned by `readme.test.ts` by script name only, so wording is free.
- Prettier: the table is column-aligned; run `pnpm format` (or `prettier --write README.md`) after editing, since `pnpm lint` runs `prettier --check .`.

## UAT ledger (DEBT-16)

[VERIFIED: parsed `.planning/HUMAN-UAT.md` this session]

- Row format: `| L01 | origin | title | class | result | evidence |` (L01..L99) plus `| P13-n | Phase 13 | ... |` (P13-1..P13-4+). 99 L rows, class vocabulary `smoke|human|owner-decision|cut`, result prefixes `pending|passed|failed|carried|decided|cut|not applicable`.
- Existing rule in `ledgerProblems` (`scripts/human-uat-ledger.test.ts`): a `passed` row needs evidence not in `{'', '—', '-'}`; a `smoke` row that passed needs `/actions/runs/`. So today any non-empty text counts as evidence ("looked fine" passes for a human row). The new rule must require a pointer.
- Count: 18 rows start with `passed` (L01, L02, L03, L06, L26, L36, L64, L83, L85, L87, L88, L90, L91, L94, L96, L98, P13-1, P13-2). Pending 67, decided 11, carried 2, cut 5 (L-rows).
- Pointer forms present today: `docs/launch-proof/...` (L01, L83, L85, P13-1, P13-2), `/actions/runs/<id>` (L01, L02, L06, L64, L87, L94, L96, L98, P13-2), commit SHA (many).
- **Passed rows with no CONTEXT-style pointer (need backfill or owner report): L03, L26, L36, L88, L91** (evidence is only `13-21-SUMMARY.md` or a prose note), and **L90** (its only hex token is the zip SHA256 `ec756e6d…`, not a commit SHA; a naive `\b[0-9a-f]{7,40}\b` check would wrongly accept it). `13-21-SUMMARY.md` exists under `.planning/milestones/v1.1-phases/13-.../`; it records the probe results in prose and cites commits `a0ed201` (13-13 metadata), `f070c74`, `79f82bc` and the plan-complete commit `74c799e0` (verified via `git log --grep=13-21`). Backfill candidates: L03/L26/L36/L88 -> `74c799e0` (plan complete commit holding 13-21-SUMMARY.md) is a real SHA pointing at the evidence record; L91 -> the same session as L90, whose record names the run https://github.com/wolfwdavid/tran_real_estate/actions/runs/44534979713 (cited in L96 for the same ext-v0.1.0 draft) but that run is the release draft, not the zero-network capture, so it is **not** evidence for L91 and L91 should be reported to the owner. Whether a "SUMMARY.md path" is an acceptable pointer is a decision for the owner; CONTEXT limits pointers to the three forms.
- Recommended check (in `ledgerProblems`, applied to `passed` rows only): a pointer is any of (a) `docs/launch-proof/<path>` where the file or directory exists on disk (add `existsSync`), (b) `/actions/runs/\d{6,}`, (c) `commit <sha>` / a bare `\b[0-9a-f]{7,40}\b` that is not preceded by `SHA256` and (cheap, optional) resolves with `git cat-file -e <sha>^{commit}` (git is already a dependency of `stale-records.test.ts`). The check must fail closed with the row id in the message, in the style of the existing `L04: passed without evidence` string.
- Plant proof: add to the existing "planted ledger defects" describe: `{ ...row, result: 'passed 2026-12-19', evidence: 'looked fine' }` -> expect exactly `['L04: passed without an evidence pointer']`. The existing "passed row with an empty evidence cell" test expects the single message `L04: passed without evidence`; keep or fold the message so both plants produce one problem each (do not emit two problems for the empty-cell case or the existing exact-array assertion breaks).
- Do **not** add an allowlist for the 5-6 failing rows (CONTEXT). Order matters: backfill the rows first, or the committed ledger turns the existing "holds every origin id once ... evidence" test red. Rows that cannot be backfilled are listed to the owner, who sets the status; the plan must not edit a row's result.
- Update the `## Classes and results` paragraph in `HUMAN-UAT.md` to state the pointer rule (the "header states..." test only checks the counting rule text, so adding text is safe).

## Record items (DEBT-13)

[VERIFIED: v1.2-MILESTONE-AUDIT.md, 18-VERIFICATION.md, 18-05-SUMMARY.md, 20-REVIEW.md, 21-REVIEW.md read; records live under `.planning/milestones/v1.2-phases/`]

| Phase | Item | Field / file | Action |
|-------|------|--------------|--------|
| 18 | SMOKE-08 not in any SUMMARY `requirements-completed` | `18-05-SUMMARY.md` frontmatter line 30 `requirements-completed: [SMOKE-07]` | Change to `[SMOKE-07, SMOKE-08]` with a comment citing the 18-VERIFICATION superseded drill (run 45464746530; `v1.2-REQUIREMENTS.md` already ticks SMOKE-08 and says "Not listed in any SUMMARY frontmatter") |
| 18 | `nyquist_compliant: false`, `status: draft` | `18-VALIDATION.md` frontmatter lines 4-5 and unticked Approval rows (L78-85) | Set `nyquist_compliant: true` only if the verification evidence supports it, or record why not; do not flip it blindly. 18-VERIFICATION (rows 2, 4) shows the automated verification exists; W1/W2/W3/W5 stay open warnings |
| 18 | No 18-REVIEW.md; W1, W2, W3, W5 open; 1,535 live-request figure is a projection | `18-VERIFICATION.md` | Close each with a recorded reason ("carried, not worth fixing" or "deferred") in a short close-out note; no code |
| 19 | Records still list WR-01..05 / IN | `v1.2-MILESTONE-AUDIT.md` | After DEBT-10, note closure; Phase 19 IN-01..IN-06 remain unlisted by DEBT-10: record each as open-info or closed with reason (Dependabot IN-03 and IN-04 matter here: see Pitfall 6) |
| 20 | `20-REVIEW.md` IN-01..IN-04 | IN-01 `extension-release-checks.mjs:95` repo regex accepts `..`; IN-02 token-redaction test vacuous (already marked "Status: OPEN"); IN-03 design limit (tag push runs tagged workflow); IN-04 shellcheck drift | Record disposition per item. IN-01 is a one-line regex; the rest are design limits or need a redaction step. "Record edits only" per CONTEXT, so close IN-02/03/04 with reasons and either fix IN-01 or close it with a reason (runner-supplied value, not exploitable) |
| 21 | `21-REVIEW.md` IN-01..IN-07 | IN-01 repo URL literal (`site.ts` `REPO_URL`), IN-02 footer external-link cue, IN-03 e2e missing `rel` assertion, IN-04 runbook pins brittle (already noted partly fixed in 5276d62), IN-05 README `pnpm check` row, IN-06 long comment lines + stale-citation sweep, IN-07 sweep fragility | Record disposition per item; IN-05 folds into the README edit of DEBT-12; the rest closed with reasons or deferred |

Where to record: append a "Disposition (Phase 27)" section to each review file, and update the carried-debt lines in `v1.2-MILESTONE-AUDIT.md`. `scripts/stale-records.test.ts` guards three specific stale records only (minimatch exception, lane-manifest import extensions, Vitest 4.1.12 citation); editing review files does not touch it.

## Slider once-only guard (DEBT-14)

[VERIFIED: read `AffordabilityResult.svelte` L36-45 and `AffordabilityResult.browser.test.ts`]

Current guard (commit e88d511): `let sliderRequested = false` (plain variable) and `$effect(() => { if (result === null || sliderRequested) return; sliderRequested = true; import('#lib/components/ui/slider/index.js').then(...).catch(() => (sliderFailed = true)); })`.

The only test, `AffordabilityResult.browser.test.ts`, mocks the module to throw and asserts no `unhandledrejection` across four result changes. Its header states the guard itself "cannot be counted here". Removing `sliderRequested` leaves that test green (the failure path has no visible difference: each retry rejects and sets `sliderFailed = true` again). Deleting the `.catch` would fail it (WR-06 proof), but the once-only property is untested. A success-path test cannot count either: the browser module map dedupes `import()` of the same URL.

**Recommendation (Pattern 3):** extract the guard into a tiny pure helper, e.g. `loadOnce<T>(loader: () => Promise<T>)` in `#lib/` (a `.ts`, no Svelte), that returns a function which calls `loader` at most once per instance and reports failure. The component calls it from the effect. Unit-test it in the Node `web` project with a counting loader: called 3 times -> loader invoked once; rejection -> caught and reported. Mutation proof: remove the once-guard in the helper, watch the count test fail; restore. Keep the existing browser test. Note the bundle: the helper must be tiny (the affordability route is the tightest page on the budget); rebuild and re-run `pnpm budget:assert` after the change (it adds bytes to initial JS if it lands in the route's static closure, and it is the same route that fails the headroom prediction above).

## Dependabot (DEBT-15)

[VERIFIED: read-only `gh pr list/view/diff`, `gh run view --log-failed`, 2026-12-19; `main` == `origin/main` at 33dd67fe]

| PR | Change | Checks now | Mergeable | Why / reading |
|----|--------|-----------|-----------|---------------|
| #29 | npm-minor-patch group, 22 updates across root, `apps/web`, `apps/extension`: includes `@sveltejs/kit` 3.4.1 -> 3.5.3, `vite` 8.4.0 -> 8.4.4, `@sveltejs/vite-plugin-svelte` 7.3.2 -> 7.3.3, `@playwright/test`/`playwright` 1.65.1 -> 1.66.0, `bits-ui` 2.22.0 -> 2.24.1, `layerchart` 2.13.0 -> 2.17.0, `@lucide/svelte` 1.82 -> 1.93, `eslint` 10.16 -> 10.17, `prettier` 3.10.1 -> 3.10.3, `typescript-eslint` 8.74 -> 8.76, `svelte-check` 4.7.8 -> 4.8.1, fonts 5.3.0 -> 5.3.2, `tw-animate-css` 1.4 -> 1.5, `tailwind-merge`, `@types/node`, others | all green (3 legs + hygiene; created 2026-12-19) | MERGEABLE/CLEAN | **Svelte is not moved**: the lockfile keeps `svelte@5.58.0` and root/`apps/web` pins are not in the diff (D-05 satisfied; verified by grepping the diff). Kit, Vite (rolldown) and bits-ui bumps can change chunking and bundle bytes and the shell group: rerun budget (hardened) and the three budget-transfer specs after rebase. CI is green but ran on the pre-hardening gate |
| #25 | `actions/setup-node` 7.1.0 -> 7.2.0 (pinned SHA `8fccf151e…`) in `ci.yml`, `extension-release.yml`, `live-smoke.yml` | root leg failed at **`Run pnpm audit:deps`** on 2026-12-10 (advisory table in log, "Vulnerable versions >=…<8.1.0"); sub/configured green | MERGEABLE/UNSTABLE | Failure is the dependency audit, unrelated to the action. `pnpm audit:deps` passes now ("No known vulnerabilities found", run locally this session). Likely passes on a fresh run; needs rebase/rerun, not a close. Per D-03 it is "failing" at the moment, so the plan must re-run before deciding |
| #21 | `tailwind-variants` 3.3.1 -> 4.1.0 (major; devDependency in `apps/web`) | all 3 legs failed at `pnpm check` | MERGEABLE/UNSTABLE | svelte-check error: `'twMergeConfig' does not exist in type 'TVConfig'` in 3 files (API change). Needs code changes -> D-03: close with reason, add a Dependabot ignore for the major, note as future work |
| #13 | `@sveltejs/adapter-static` 3.0.10 -> 3.0.11 in `apps/web` | failed at `pnpm install --frozen-lockfile` (all legs) | CONFLICTING/DIRTY | Targets 3.x; repo is on `@sveltejs/adapter-static` 4.0.1 (Kit 3). Obsolete -> close with reason. Dependabot should stop proposing it because the repo is past it; no ignore needed |
| #11 | `pnpm/action-setup` 6.1.0 -> 6.1.1 in the same three workflow files | all green | MERGEABLE/CLEAN | Stale base (2026-11-12); rebase and re-run. Merge-order hazard: #11 and #25 both edit adjacent `uses:` lines in the same three workflow files; the second to merge will likely conflict and need `@dependabot rebase`, which is a comment action (owner-approved) |
| #23 | closed 2026-12-10 | n/a | n/a | record as already closed (not in `gh pr list --state open`) |

Open PR list at research time matches D-01 exactly (#29, #25, #21, #13, #11).

Config: `.github/dependabot.yml` npm ecosystem (weekly, limit 5): ignores `pnpm` major, `@types/node` major, `svelte versions ['>=5.58.1']`, group `npm-minor-patch`; github-actions ecosystem weekly. **Adding any ignore entry breaks existing pins:** `scripts/supply-chain.test.ts:~158-161` asserts `majorIgnores(npm)` equals `TOOLCHAIN_MAJOR_IGNORES` and that the count of `- dependency-name:` lines is `TOOLCHAIN_MAJOR_IGNORES.length + 1`; `scripts/dependabot-config.test.ts` checks the `ignore:`..`groups:` block. An ignore for `tailwind-variants` (semver-major) or a failed #29 package must be added in step with `TOOLCHAIN_MAJOR_IGNORES` (find it in `supply-chain.test.ts` / `scripts/lib`) and its "says why" comment test. Also tighten the dependabot-config assertion (Phase 19 IN-03) as one regex while there.

Merge procedure (D-04): per PR show the fresh gate results, get owner go-ahead, merge, then watch `ci` -> `live-smoke` (chained; `_app/version.json` carries the deployed SHA) before the next. Rebase of a Dependabot PR is done by the owner or an owner-approved `@dependabot rebase` comment; this research made no comment, merge, close or rebase.

## Gate commands (as the repo runs them)

[VERIFIED: `package.json` scripts, `.github/workflows/ci.yml`]

| Gate | Command |
|------|---------|
| Builds | `pnpm build:root` (`apps/web/build`), `pnpm build:sub` (`build-sub`), `pnpm build:configured` (`build-configured`); each wraps `scripts/build-web.mjs` |
| Static type check | `pnpm check` (`pnpm -r --if-present check`) |
| Lint / banned / ui | `pnpm lint` (prettier --check . and eslint .), `pnpm banned`, `pnpm ui:guard` |
| Fixtures | `pnpm fixtures:check` (gen-fixtures and gen-hud-fmr `--check`) |
| Unit (all Vitest projects) | `pnpm test:unit` (`vitest run`; projects: `apps/web`, `packages/core`, `packages/brand`, `scripts`, `apps/web` browser, `apps/extension`, plus four `*serial` lanes) |
| Oracles | `pnpm csp:assert`, `pnpm seo:assert`, `pnpm budget:assert` (root `build` and `build-configured`, `--require-tools`) |
| E2E | `pnpm --filter web exec playwright test --project=<root|sub|configured> --fail-on-flaky-tests` (CI workers 2, retries 1); locally one project at a time with `--workers=2` |
| Local smoke | `pnpm smoke:local` (CI: `node scripts/smoke.mjs --local --target <t>`) |
| Audit | `pnpm audit:deps` (`pnpm audit --audit-level low`; passes today) |
| Other | `pnpm guard`, `pnpm hygiene:commits`, `pnpm secrets:canary`, `pnpm secrets:scan`, `pnpm lint:workflows`, `pnpm ext:build && pnpm ext:assert`, `pnpm ext:test:browser`, `pnpm ext:e2e` |
| Full chain | `pnpm verify` (order in `package.json`) |

## Common Pitfalls

### Pitfall 1: mutation checks leave stale builds
Planting a failure in `vite.config.ts` or in a build file and then running the gate on the old `build*` dirs proves nothing. CONTEXT already says to rebuild all three builds after any mutation; plant failures against `os.tmpdir()` fixtures in unit tests wherever possible so no build needs mutating. The WR-05 shell check is the exception: prove it once by deliberately merging the payload module into `shell` in `vite.config.ts`, running `pnpm build:root` and `pnpm budget:assert`, and then reverting and rebuilding.

### Pitfall 2: tolerance 0 flakes on an unexpected file
`measureJs` counts every `.js` the browser fetches until network idle. The Fair Housing checker is excluded because it fetches its island from `onMount`. Any tool page whose behaviour fetches a lazy chunk before idle (the affordability slider is imported from an `$effect` only after a non-null result, so an untouched page is fine) would produce a non-zero diff. Confirm with the e2e run before locking tolerance 0.

### Pitfall 3: the slider mutation proof silently passes
See DEBT-14: with only the existing browser test, "remove the guard and watch a test fail" does not happen. Do not claim the proof without a failing run.

### Pitfall 4: ledger rule turns the committed ledger red
The new pointer rule applies to the live ledger on the next test run. Backfill L03, L26, L36, L88, L90 (pointer) and report L91 before or in the same commit as the rule.

### Pitfall 5: README pin vs Prettier alignment
Adding 13 rows to a column-aligned table requires reformatting the whole table; `prettier --check .` fails otherwise. The longest new route (`/agent/studio/snapshot/`) is shorter than `/tools/fair-housing-checker/`, so column 1 width is unchanged.

### Pitfall 6: Dependabot ignore changes trip pinning tests
See Dependabot section. Also the `supply-chain.test.ts` plants a GHSA id at the end of `pnpm-workspace.yaml` (Phase 19 IN-04): a PR that adds keys after `audit:` there turns that test red for an unrelated reason.

### Pitfall 7: IN-05 changes pinned DOM order and the note list
The e2e test reads `note.locator('div > p')` and expects exactly five items ending in `FMR_NOTE_5`; after moving the sentence out of `<details>` the expected list has four. Update `fmr.ssr.test.ts`, `hud-fmr.spec.ts`, and the DOM-order test together; run `hud-fmr.spec.ts` on the projects that include it.

## Code Examples

### Pattern 1: WR-01/WR-05 fail-closed checks
```js
// Source: 19-REVIEW.md WR-01/WR-05 fixes, adapted to the current file
const isKit = /__sveltekit_\w+\s*=/.test(html);
if (isKit && !app) throw new Error(`${page}: Kit boot script found but entry/app.js was not`);
// inside `if (app)`:
const m = /\bnode_ids["']?\s*:\s*\[([^\]]*)\]/.exec(html);
if (!m) throw new Error(`${page}: Kit layout not recognised (no node_ids in the boot script)`);

// shell split (build level)
const entry = join(root, '_app/immutable/entry');
const payload = readdirSync(entry).find((f) => /^payload\..*\.js$/.test(f));
const start = readdirSync(entry).find((f) => /^start\..*\.js$/.test(f));
if (!payload || !start || !readFileSync(join(entry, start), 'utf8').includes(`./${payload}`))
	throw new Error('Kit payload module is not its own chunk (see vite.config.ts shell group)');
```

### Pattern 2: derive the cross-check list from the build
```ts
// js-transfer.ts: replaces the GATED literal; CROSS_CHECK_EXEMPT lives next to HARD in assert-budget.mjs
const GATED = checkBudget(dir)
	.rows.filter((r) => r.budget !== null)
	.map((r) => r.route.replace(/index\.html$/, ''))
	.filter((r) => !CROSS_CHECK_EXEMPT.includes(r));
```

### Pattern 3: testable once-only loader
```ts
// #lib/.../load-once.ts (no Svelte): the component keeps `$effect` but delegates the guard
export function loadOnce<T>(loader: () => Promise<T>) {
	let started = false;
	return (onOk: (v: T) => void, onFail: () => void) => {
		if (started) return;
		started = true;
		loader().then(onOk, onFail);
	};
}
// load-once.test.ts: call the returned function 3x with a counting loader; expect 1 call.
```

### Pattern 4: README route pin
```ts
// Source: scripts/readme.test.ts style
import { ROUTES } from '../apps/web/tests/e2e/routes.ts';
const section = readme.slice(readme.indexOf('\n## Routes'));
const listed = [...section.matchAll(/^\| `\/([^`]*)` \|/gm)].map((m) => m[1]);
expect(ROUTES.filter((r) => !listed.includes(r))).toEqual([]);
expect(listed.filter((r) => !ROUTES.includes(r))).toEqual([]);
```

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Route list for the cross-check | A second literal in the e2e helper | Derive from `checkBudget(dir).rows` plus a named exempt list | Drift is the whole WR-04 bug |
| Evidence pointer syntax in the ledger | A new evidence column or YAML | A regex over the existing `Evidence` cell with `existsSync`/`git cat-file` | Format already stable, 99 rows, a test parses it |
| Dependabot rebase | Manual rebase of bot branches | `@dependabot rebase` (owner-approved) or owner's own action | Branch is bot-owned; D-04 puts approval with the owner |
| Dynamic-import counting | Monkey-patching `import()` | A `loadOnce` helper with a counting loader | Module map and Vitest mocker both dedupe |

## State of the Art

| Old | Current | Impact |
|-----|---------|--------|
| 1,024 B tolerance "for CDN skew" | Both sides gzip-9 of the same bytes; skew is 0 | Tolerance can be 0 |
| Headroom asserted on oracle only | Tracker (859 B) is part of what the shipping build transfers | Four configured tool pages are over the 58 KB line when counted |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The browser diff is 0 B on all eleven routes on both builds today (taken from 19-VERIFICATION, not re-measured; e2e not run) | Budget Oracle | Tolerance 0 would fail routes; planner needs the e2e run before locking it |
| A2 | #25's 2026-12-10 `audit:deps` failure no longer reproduces (local `pnpm audit:deps` passes now; CI log showed an advisory table) | Dependabot | #25 fails again on a fresh run and must be closed or fixed |
| A3 | Whether SUMMARY-path references count as a ledger "pointer" is an owner call; the plan uses the three forms in CONTEXT | UAT ledger | More rows may need owner reports |
| A4 | `74c799e0` is an acceptable commit-SHA pointer for the 13-21 rows (commit contains the 13-21 summary) | UAT ledger | Owner may want proof files instead |
| A5 | Trimming 59-594 B from four tool pages is "small" (not measured; needs the 19-04 attribution table) | Budget Oracle | If not small, owner checkpoint per CONTEXT |
| A6 | `$props.id()` change in FmrView is optional for IN-01 | Phase 26 IN | If the owner wants it fixed fully, more pinned literals change |

## Open Questions

1. **Headroom with the tracker: trim or restate?** Four configured tool pages exceed the 58 KB line by 59-594 B when the tracker is counted. CONTEXT's default is to trim first; the plan needs a measured trim attempt (likely a shared chunk shaved by about 600 B) and an owner checkpoint if it is not small. Recommendation: plan one trim task with a stop condition and an explicit owner decision task.
2. **Sample-mode non-endorsement line (IN-05).** The sample state never says "HUD" in its tag. Recommend showing the non-endorsement sentence in real-data states only (it names HUD), matching current note behaviour.
3. **L91 evidence.** No pointer exists in the records; report to the owner (CONTEXT forbids downgrading).
4. **Phase 20/21 info items that are code (20 IN-01, 21 IN-01/02/03/05/06/07).** CONTEXT says record edits only; recommend fixing 21 IN-05 (README, folds into DEBT-12) and closing the rest with reasons.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all scripts | yes | 24.18.0 | none needed |
| pnpm | all gates | yes | 12.18.0 | none needed |
| gh CLI (authenticated) | Dependabot read/merge steps | yes (read-only calls worked) | not recorded | owner uses the web UI |
| Existing builds | measured headroom | yes (`apps/web/build`, `build-configured`, `build-sub`, dated 2026-12-18) | n/a | rebuild with `pnpm build:*` |
| Playwright browsers / gitleaks | e2e, `test:unit` precommit test | not probed (e2e not run per constraints) | n/a | `pnpm --filter web exec playwright install chromium` ; CI installs gitleaks |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (root `vitest.config.ts` with 10 projects); Playwright 1.65.1 for e2e |
| Config files | `vitest.config.ts`, `scripts/vitest.config.ts`, `scripts/vitest.serial.config.ts`, `apps/web/vitest.browser.config.ts`, `apps/web/playwright.config.ts` |
| Quick run (scripts project) | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts scripts/transfer-compare.test.ts scripts/human-uat-ledger.test.ts scripts/readme.test.ts scripts/dependabot-config.test.ts scripts/supply-chain.test.ts` |
| Quick run (FMR component set) | `pnpm exec vitest run --project web apps/web/src/lib/features/shared/fmr` and `--project web-browser` for `*.browser.test.ts` |
| Full suite | `pnpm test:unit` (plus `pnpm lint`, `pnpm banned`, `pnpm ui:guard`, `pnpm check`) |
| E2E | one project at a time: `pnpm --filter web exec playwright test --project=root --workers=2 apps/web/tests/e2e/budget-transfer.spec.ts` (and `configured` with `budget-transfer.configured.spec.ts`, plus `hud-fmr.spec.ts`, `a11y.spec.ts` 404 test on root and sub) |

(The `--project` names for Vitest come from the project `name:` fields: `scripts`, `web`, `web-browser`, `core`, etc.; confirm the exact CLI form against `scripts/test-lanes.test.ts` before writing task commands.)

### Phase Requirements -> Test Map
| Req | Behavior | Test type | Automated command | File exists? |
|-----|----------|-----------|-------------------|--------------|
| DEBT-10 WR-01 | backtick import, quoted `node_ids`, missing app fail closed | unit (fixture) | `pnpm exec vitest run --project scripts scripts/assert-budget.test.ts` | file yes, cases Wave 0 |
| DEBT-10 WR-02 | 902 B undercount fails with default tolerance | unit | `... scripts/transfer-compare.test.ts` | file yes, pins change |
| DEBT-10 WR-03 | tracker size/headroom failure | unit (fixture) + e2e `configured` | assert-budget test; `playwright test --project=configured budget-transfer.configured.spec.ts` | cases Wave 0 |
| DEBT-10 WR-04 | extra HARD route not in list fails CLI | unit | assert-budget test (CLI function) | Wave 0 |
| DEBT-10 WR-05 | payload not own chunk fails | unit (fixture) + one real mutation build | assert-budget test; `pnpm build:root && pnpm budget:assert` | Wave 0 |
| DEBT-11 | IN-01/02/05/06/07 fixed, 03/04 closed | unit + ssr + browser + e2e | `vitest run` FMR dirs; `hud-fmr.spec.ts`; `pnpm banned` | files yes; edits |
| DEBT-12 | README routes == `ROUTES`, both directions | unit | `... scripts/readme.test.ts` | file yes, test Wave 0 |
| DEBT-13 | records edited, dispositions present | manual-only (doc edits) + `pnpm lint` (prettier) and `stale-records.test.ts` stays green | `pnpm lint` | n/a |
| DEBT-14 | once-only guard removal fails a test | unit (node, `loadOnce`) + recorded mutation run | `pnpm exec vitest run --project web <load-once test>`; mutate, expect red, restore | Wave 0 |
| DEBT-15 | each PR merged or closed with reason on fresh gates | manual, owner-gated (`gh pr view`, ci + live-smoke run IDs recorded) | `pnpm verify` subset per PR | n/a |
| DEBT-16 | passed row without pointer fails | unit (planted) | `... scripts/human-uat-ledger.test.ts` | file yes, test Wave 0 |

### Sampling Rate
- **Per task commit:** the quick-run scripts command (seconds) plus `pnpm banned` and `pnpm lint` when copy or markdown changed.
- **Per wave merge:** `pnpm test:unit`, `pnpm check`, then rebuild all three builds, `pnpm csp:assert && pnpm seo:assert && pnpm budget:assert`.
- **Phase gate:** the full CI-equivalent set per target (`root`, `sub`, `configured`) including e2e one project at a time, `pnpm audit:deps`, and a live-smoke watch after each merge.

### Wave 0 Gaps
- [ ] New cases in `scripts/assert-budget.test.ts` (WR-01..05 plants).
- [ ] Update `scripts/transfer-compare.test.ts` (default tolerance pins).
- [ ] `loadOnce` helper plus test file (check `tooling/vitest/lanes.ts` / `scripts/test-lanes.test.ts` rules for any new test file's lane classification).
- [ ] Plants in `human-uat-ledger.test.ts` and `readme.test.ts`.
- [ ] `.d.mts` updates for any new `assert-budget.mjs` exports (the file's header says keep in step).

## Security Domain

`security_enforcement` is not set to false in `.planning/config.json`, so this section is included. The phase changes no runtime surface and no network path.

| ASVS Category | Applies | Control |
|---------------|---------|---------|
| V5 Input validation | yes (build tooling) | Oracle parsers fail closed; refs validated against the build root (`resolveRef`, T-19-01) and stay so |
| V14 Config / supply chain | yes | Dependabot triage with `pnpm audit:deps` before every push; SHA-pinned actions (#25, #11 change pinned SHAs: verify the new SHA matches the tag in the PR) |
| V2/V3/V4/V6 | no | no auth, session, access control or crypto change |

| Threat | STRIDE | Mitigation |
|--------|--------|-----------|
| Unreviewed bot PR merges a malicious dependency/action | Tampering | Owner approval per PR (D-04), fresh gates, SHA pin check, audit |
| Oracle passes a bloated bundle (fail-open parsing) | Tampering/DoS | WR-01..05 fixes with planted failures |
| Ledger "passed" without proof | Repudiation | Pointer rule (DEBT-16) |
| Real data in test fixtures | Information disclosure | Fixtures are synthetic in `os.tmpdir()`; `guard-real-data` runs pre-commit |

## Sources

### Primary (HIGH confidence, read in this session)
- Repo files: `scripts/assert-budget.mjs`, `assert-budget.test.ts`, `assert-budget.d.mts`, `scripts/lib/transfer-compare.mjs`, `scripts/transfer-compare.test.ts`, `apps/web/tests/e2e/helpers/js-transfer.ts`, `budget-transfer*.spec.ts`, `apps/web/vite.config.ts`, `scripts/human-uat-ledger.test.ts`, `.planning/HUMAN-UAT.md`, `scripts/readme.test.ts`, `README.md`, `apps/web/tests/e2e/routes.ts`, `scripts/assert-csp.mjs`, `FmrView.svelte`, `copy.ts`, `fmr.ts`, `AffordabilityResult.svelte` and its browser test, `.github/dependabot.yml`, `.github/workflows/ci.yml`, `package.json`, `vitest.config.ts`, `docs/RUNBOOK.md`.
- Planning: 27-CONTEXT.md, 19-REVIEW.md, v1.2-MILESTONE-AUDIT.md, 26-REVIEW.md, 20-REVIEW.md, 21-REVIEW.md, 18-VERIFICATION.md, 18-05-SUMMARY.md, 18-VALIDATION.md, REQUIREMENTS.md.
- Tool output this session: `checkBudget` on both builds, `gh pr list/view/diff`, `gh run view --log-failed` (runs 48555860143, 46790248889, 43539794057), `pnpm audit:deps`, README-vs-`ROUTES` comparison, ledger pointer scan.

### Secondary / not consulted
- No external docs were needed (no new library). `.planning/research/PITFALLS.md` and `SUMMARY.md` were not read in this session; the planner should skim them for the gate-order and false-UAT pitfalls CONTEXT cites.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (no change).
- Architecture (where each WR lives, design): HIGH on locations, MEDIUM on the recommended design (a design choice, not verified by running).
- Pitfalls: HIGH for items read from code; MEDIUM for tolerance-0 and #25 predictions.

**Research date:** 2026-12-19
**Valid until:** about 7 days for the Dependabot and CI facts (PR states change); the code facts hold until the next commit to `main`.
