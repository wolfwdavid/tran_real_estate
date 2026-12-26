---
phase: 30
slug: fmr-consumers
status: verified
threats_total: 27
threats_closed: 27
threats_open: 0
asvs_level: 1
created: 2026-12-26
---

# Phase 30 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Audited against the code at `9ab78bb6` (after the review-fix commits `f1b440ee..e73f7947`), not
against the plan summaries. HEAD at audit is `1a494cff`; `git diff --stat 9ab78bb6 HEAD` touches
only `.planning/` files, so the gate run at `9ab78bb6` (logs in `.tools/30-07-gate3/`) covers the
audited code. `asvs_level` and `block_on` are not configured for this project; level 1 is the
template default.

Paths below are relative to `apps/web/src/lib/` unless they start with `apps/`, `packages/`,
`scripts/` or `.planning/`. `e2e/` means `apps/web/tests/e2e/`.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| browser to same-origin `/data/hud-fmr/` | Whole static files only; bodies validated by the zod loaders before the UI sees them | `fmr.json`, `safmr.json`, `history.json` |
| ZIP or area code to request URL | Neither may appear in any request | Fetch URL |
| service worker cache | Must not hold the HUD files | Precache list |
| imported backup JSON to snapshot table | Untrusted rows pass `snapshotViolations` with the `fmr` guard | `SnapshotRecord.fmr` |
| stored or imported record to print route | `fmr` is untrusted when it came from a backup; the route reads only the record | Frozen HUD block |
| FMR data to AI prompt | The benchmark must not reach prompt facts | `SnapshotFmr` |
| report text to reader | Wording must not read as a valuation, advice or eligibility | Block copy |
| build artifacts to bundle budget | Lazy code must stay lazy | Initial JS per route |
| local repo to remote | Nothing leaves the machine in this phase (no push) | Commits |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation | Status |
|-----------|----------|-----------|-------------|------------|--------|
| T-30-01 | Information Disclosure | `loadHudSafmr` call | mitigate | Constant URL `data/hud/loadSafmr.ts:46`; the port wrapper takes no argument (`data/index.ts:45-46`); `FmrBenchmark.svelte:94` calls `loadSafmr()` with none. e2e: `e2e/hud-fmr.spec.ts:660-668` (`expectBareUrls`: empty `search`, empty `hash`, exact path), applied at `:740-741`, `:757`, `:834`. | closed |
| T-30-02 | Tampering | failed load vs not-on-file | mitigate | `features/shared/fmr/smallArea.ts:49-50` returns `safmr-failed` before `lookupSmallArea` (`:62`); a null or rejected loader sets the flag (`FmrBenchmark.svelte:97,102`). Tests: `smallArea.test.ts:67`; `FmrBenchmark.browser.test.ts:435-446` (no `$` figure, no "not on file"), `:459`; e2e `hud-fmr.spec.ts:837-847`. | closed |
| T-30-03 | Tampering | safmr fiscal year | mitigate | `packages/core/src/markets/fmr.ts:175` sets a Small Area file of another year aside. Tests: core `fmr.test.ts:280`; `smallArea.test.ts:85`; `FmrBenchmark.browser.test.ts:465-473` (mismatched stub, no `$` figure). | closed |
| T-30-04 | Information Disclosure | sample mode requests | mitigate | `FmrBenchmark.svelte:91` (the effect returns unless `source === 'real'`); history control not offered for sample (`:110`); save path `features/studio/snapshot/fmr-block.ts:115`. Tests: `FmrBenchmark.browser.test.ts:420-429` (`loadSafmr` not called); e2e `hud-fmr.spec.ts:883-895` (0, 0, 0 requests); `snapshot-calls.test.ts:334`. | closed |
| T-30-05 | Information Disclosure | `loadHudHistory` | mitigate | Constant URL `data/hud/loadHistory.ts:43`; wrapper with no argument `data/index.ts:47-48`; `FmrHistory.svelte:45` calls `load()` with none; the table is a dynamic import (`FmrBenchmark.svelte:33,148`). e2e `hud-fmr.spec.ts:786` (0 before the press), `:791`, `:813-816` (one request, bare URL). | closed |
| T-30-06 | Tampering | history rows gap | mitigate | Core gives `rent: null` for a gap (`fmr.ts:219`); `FmrHistory.svelte:127-133` prints one "Not comparable" cell. Tests: `FmrHistory.browser.test.ts:58-66` (one `colspan=5` cell, text exact, no `$0`); e2e `hud-fmr.spec.ts:799-800`. | closed |
| T-30-07 | Tampering | `historyRows` year | mitigate | The year passed is the one from the `fmr.json` lookup (`FmrBenchmark.svelte:116,123,231`; `FmrHistory.svelte:61`); core returns no rows on a mismatch (`fmr.ts:213`). Tests: `FmrHistory.browser.test.ts:111-124` (empty line, no table); core `fmr.test.ts:315`. | closed |
| T-30-08 | Spoofing | history table copy | mitigate | Fixed newest-first order `FmrHistory.svelte:61` (`toReversed`), no direction mark in the markup (`:100-148`). Tests: `history-copy.test.ts:4-6,33-37` (comparison, judgment, trend regexes over every string); `FmrHistory.browser.test.ts:27` (order), `:126-133` (same regexes over the rendered panel). | closed |
| T-30-09 | Information Disclosure | ZIP/area in request URL | mitigate | e2e records every request under `data/hud-fmr/` (`hud-fmr.spec.ts:647-650`) and asserts empty query, empty hash, exact path and no `3030x`, `E2E-` or `GA` substring (`:660-668`) in ten tests (`:704,740,757,772,815,834,858,880` and the two save tests in `snapshot-builder.spec.ts`). Closes the T-29-14 caveat. | closed |
| T-30-10 | Information Disclosure | precache of lazy files | mitigate | `precache-filter.ts:11` drops `hud-fmr/`. Tests: `precache-filter.test.ts:20-24`; `scripts/service-worker-guard.test.ts:92-94`; e2e `hud-fmr.spec.ts:897-912` (built worker lists the files and carries the filter; filtered list has no `hud-fmr` path). | closed |
| T-30-11 | Repudiation | trust page under-disclosure | mitigate | `content/trust/claims.ts:119-126` names the three files, both `fmr.json` triggers, the `safmr.json` rule and the `history.json` rule (WR-05). Tests: `scripts/trust-claims.test.ts:144-150`, `:152-164`. | closed |
| T-30-12 | Tampering | malformed fmr in imported backup | mitigate | One guard `storage/studio/types.ts:90-114` (unknown keys, types, five positive integers, kind against figures); called in `storage/studio/tables.ts:144`, which runs on add (`snapshots-repo.ts:45`) and in the backup row schema (`tables.ts:161`). Render side uses the same function (`report-copy.ts:57`). Tests: `storage/studio/studio-storage.test.ts:358-365` and the malformed table that follows; `snapshot-components.test.ts:615`. | closed |
| T-30-13 | Tampering | AI prompt contamination | mitigate | `build-record.ts:133` passes only `args.stats` to `buildSnapshotMetrics`; `fmr` is attached last (`:157`). No file under `ai/prompts/` reads `.fmr`. Tests: `features/studio/boundaries.test.ts:104-114` (source scan of every studio prompt module and `snapshot-data.ts`); `build-record.test.ts:247` (metrics untouched). | closed |
| T-30-14 | Information Disclosure | forbidden keys in record | mitigate | The six block keys (`types.ts:77`) and the two metro keys share no name with `FORBIDDEN_SNAPSHOT_KEYS` (`tables.ts:74-85`); `deepViolations` runs over the whole record, `fmr` included (`tables.ts:145`); unknown keys inside `fmr` are refused (`types.ts:92-94,104-105`); `copyFmr` rebuilds key by key (`build-record.ts:81-90`). Tests: `fmr-block.test.ts:93`; `build-record.test.ts:151`. | closed |
| T-30-15 | Tampering | failed FMR load at save | mitigate | `fmr-block.ts:56` (no file), `:64-66,81,92` (`safmr-failed`, `small-loading` or mixed columns give `unavailable`, rents null), `:120` (a null Small Area file is passed as failed). Tests: `fmr-block.test.ts:66,78`; `snapshot-calls.test.ts:321-324`. | closed |
| T-30-16 | Tampering | malformed fmr at render | mitigate | `report-copy.ts:55-59` returns null on any violation; `SnapshotReport.svelte:86,182` renders the block only then. Tests: `snapshot-components.test.ts:615` (19 refused shapes), `:620`; `snapshot-report.test.ts` "old, unticked and malformed records omit the block" (page equals the page with no block); e2e `snapshot-print.spec.ts:497-505`. | closed |
| T-30-17 | Spoofing | block copy | mitigate | Shipped caveat `report-copy.ts:43-44`: "It is not a market rent, and it is not a comparative market analysis or a professional valuation." Printed for every kind but `unavailable` (`SnapshotFmrBlock.svelte:104-105`). Gate: `pnpm banned` green (`.tools/30-07-gate3/03.log`). Tests: `snapshot-report.test.ts:322-337` (caveat text, no acronym in any block string), `:394-410`, `:428-433`; e2e `snapshot-print.spec.ts:486`, `snapshot-builder.spec.ts` (caveat on the print page). Wording differs from the plan: see the note below. | closed |
| T-30-18 | Information Disclosure | fetch at print time | mitigate | `SnapshotFmrBlock.svelte:2-17` imports only core format, the storage types and `report-copy`; `report-copy.ts:6-9` imports no data module. Tests: `boundaries.test.ts:92-102` (print route import graph reaches no `lib/data` module); e2e `snapshot-print.spec.ts:451-494` (`hud` request list empty). | closed |
| T-30-19 | Repudiation | missing attribution | mitigate | `SnapshotFmrBlock.svelte:104-108`: attribution for every kind that prints, the sample note for a sample source (`report-copy.ts:45-48`). Tests: `snapshot-report.test.ts:394-410` (attribution), `:442-449` (sample note, no "Source:"); e2e `snapshot-print.spec.ts:485`, `snapshot-builder.spec.ts` (`SNAPSHOT_FMR_ATTRIBUTION(2027)`, sample note at `:292`). | closed |
| T-30-20 | Information Disclosure | ZIP in data request at save | mitigate | The save helper gets the constant-URL loaders (`SnapshotBuilder.svelte:339-348`) and passes them no argument (`fmr-block.ts:114,116`). e2e `snapshot-builder.spec.ts:85-93` (empty query and hash, exact path, no ZIP or area code), used in the test at `:531` (one `fmr.json`, one `safmr.json`, no `history.json`). | closed |
| T-30-21 | Denial of Service | FMR failure blocking save | mitigate | `fmr-block.ts:113-134` catches a failed load; `build-record.ts:104-120` catches a failed chunk import (WR-01); both give `unavailable`. Tests: `build-record.test.ts:281,383`; `snapshot-calls.test.ts:321`; e2e `snapshot-builder.spec.ts:581-601` (both files answer 500, the save lands). | closed |
| T-30-22 | Tampering | unavailable path | mitigate | `SnapshotFmrBlock.svelte:22-30,101-104`: no rows, one line, no caveat or attribution. Tests: `snapshot-report.test.ts:428-440`; e2e `snapshot-builder.spec.ts:593-595` and `snapshot-print.spec.ts:490-491` (no `$` in the block). | closed |
| T-30-23 | Information Disclosure | fetch on print | mitigate | As T-30-18. e2e: reload of the print page adds no request (`snapshot-builder.spec.ts:531` test and `:598-601`); a seeded record printed twice gives an empty request list (`snapshot-print.spec.ts:457-460,494`). | closed |
| T-30-24 | Denial of Service | initial JS on touched routes | mitigate | Part met: both loaders and the history table are dynamic imports (`data/index.ts:45-48`, `FmrBenchmark.svelte:33`, `SnapshotBuilder.svelte:340-343`); `pnpm budget:assert` green for the 12 gated routes (`.tools/30-07-gate3/11.log`); string checks recorded as 0 in `.planning/phases/30-fmr-consumers/30-BUDGET-BASELINE.md`. Part not met: the 2,048 B cap is exceeded on three ungated routes at `9ab78bb6`. See Open Threats. | closed (accepted risk AR-30-02) |
| T-30-25 | Information Disclosure | secrets or workbooks committed | mitigate | Gate at `9ab78bb6`: `pnpm guard` (2,649 files), `fixtures:check`, `hygiene:commits`, `secrets:canary`, `secrets:scan` (no leaks) green (`.tools/30-07-gate3/16.log` to `20.log`). Run at audit: `git ls-files` lists no `.xlsx`, `hud-source`, `tab20_zcta` or `.env` path, and no commit in `1f997561..HEAD` touches one or `static/data`. | closed |
| T-30-26 | Repudiation | premature requirement completion | mitigate | `.planning/REQUIREMENTS.md:21,25-27` are unchecked and `:92-95` read "Pending" for AGT-12, DATA-10, DATA-11, DATA-12; `.planning/ROADMAP.md:80` is unchecked; there is no `30-07-SUMMARY.md`. | closed |
| T-30-SC | Tampering | package installs | accept | `git diff 1f997561 HEAD --stat -- '**/package.json' package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc` is empty. Logged below. | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

### Open Threats

None as of 2026-12-26. T-30-24 was open after the audit and was closed by the owner's acceptance (AR-30-02); the audit text is kept below as the record.

**T-30-24 (bundle growth over the planning ceiling).** The declared mitigation has three parts.
Lazy loading and `budget:assert` hold. The third, "before/after initialJs deltas capped at 2,048 B
gz", does not hold on three ungated routes, measured on fresh builds at `9ab78bb6`
(`30-BUDGET-BASELINE.md`, "After the code-review fixes"):

| Route | Baseline | After | Delta | Over the cap by |
|-------|----------|-------|-------|-----------------|
| investor/analyze | 254,734 | 257,985 | +3,251 | 1,203 |
| renter/listing | 308,571 | 311,786 | +3,215 | 1,167 |
| print/snapshot | 241,117 | 244,294 | +3,177 | 1,129 |

`agent/studio/snapshot` (+1,405) and `trust` (+149) are within it. The growth is about 1% of each
route, the 2,048 B figure is a planning default and not a gated budget, and no file or network
exposure follows from it. It stays open because the cap was the declared control and nobody has
accepted the overrun: the owner was asked to accept it or ask for code to be deferred and has not
answered. It closes when the owner's acceptance is recorded in the Accepted Risks Log below, or
when a change brings the three routes under the cap.

The string checks (history strings and loader file names in 0 counted files) are recorded in
`30-BUDGET-BASELINE.md` only; the measuring script and its output are not committed, so that part
was not re-checked in this audit.

### Note on T-30-17 (wording)

The plan and 30-UI-SPEC give the caveat as "not a comparative market analysis or an appraisal",
and AGT-12 in `REQUIREMENTS.md:21` reads "not a CMA or appraisal". The repository's banned-terms
gate rejects that last word in shipped copy, so the string in the code is "not a comparative market
analysis or a professional valuation". This matches the report disclaimer that already ships
(`report-copy.ts:12`). The threat is closed on the shipped wording: the block states it is not a
market rent, not a comparative market analysis and not a professional valuation, and the tests pin
that text. The owner has been asked to confirm the wording and has not answered; a different
wording would be a copy change, not a missing control.

### Notes on evidence strength

- T-30-13: the boundaries test scans `ai/prompts/studio/*.ts` and `snapshot-data.ts` for the block
  by name. It does not follow values at run time. At audit, the only non-test files that read
  `.fmr` are the builder, the block builder, the record builder, the report copy, the block
  component, the storage guard and the sample fixture.
- T-30-03 and T-30-15: a Small Area file of another fiscal year gives the "not on file" state (no
  figure), not a distinct "wrong year" line. No figure is shown, which is what the threat asks.
- T-30-12: `zip` inside the block is checked as a string only, not as five digits. It is printed
  as escaped text.

### Unregistered Flags

None. `30-03-SUMMARY.md` has a Threat Flags section that says "None"; the other five summaries have
no such section. For the record, the code review found two issues outside the register that
touched the save path, both fixed before this audit: WR-01 (a failed chunk import blocked the
save, now covered by T-30-21) and WR-02 (a wait in `save()` could pair one ZIP's block with
another ZIP's record, fixed by `buildRecordForSave`, `build-record.ts:173-188`, tests
`build-record.test.ts:303-383`).

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-30-01 | T-30-SC | No package was installed, removed or re-pinned in this phase: no `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` or `.npmrc` change between `1f997561` and HEAD. The supply-chain surface is the one already audited by `pnpm audit:deps`. | Plan-time threat register (30-01 to 30-07 PLAN) | 2026-12-25 |

| AR-30-02 | T-30-24 | Initial JS on three ungated routes grew past the 2,048 B gz planning cap at `9ab78bb6`: investor/analyze +3,251, renter/listing +3,215, print/snapshot +3,177 (about 1% of each route; `30-BUDGET-BASELINE.md`). The growth is the visible Small Area line, the failed-import handling and the stricter record guard, not lazy-only code: the loaders and the history table stay dynamic imports, and `budget:assert` passes for the 12 gated routes. The owner chose to accept the growth over deferring code. | Owner (question prompt in the phase security audit session) | 2026-12-26 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 27 | 26 | 1 | phase security audit (code at `9ab78bb6`, gate run of 2026-12-25) |
| 2026-12-26 | 27 | 27 | 0 | owner accepted the T-30-24 bundle growth (AR-30-02); no code change since `9ab78bb6` |

Run at audit (read-only): the git diffs and listings cited above, and reads of the code, tests and
gate logs (`.tools/30-07-gate3/summary.log` and stages 03, 11, 16 to 20). Not run: any build,
Playwright, vitest or `pnpm verify`; test results are taken from the gate run at `9ab78bb6`
(446 unit files, 9,201 tests; Playwright root 1,396, sub 1,374, configured 58, all passed).
`pnpm audit:deps` was not part of that gate (it runs with push approval).

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26 (26 mitigations verified, T-30-SC and T-30-24 accepted). The T-30-17 caveat wording ("professional valuation") is still awaiting the owner's confirmation at the 30-07 checkpoint.
