---
phase: 24
slug: investor-sensitivity-sliders
status: verified
threats_total: 22
threats_closed: 22
threats_open: 0
asvs_level: 1
created: 2026-12-13
---

# Phase 24 - Security

Register taken from the `<threat_model>` blocks of `24-01-PLAN.md` to `24-07-PLAN.md` (T-24-01 to T-24-22, no duplicates). Each mitigation was checked against the code as it is now. Paths below are relative to `apps/web/src/lib/features/investor/analyzer/` (called `A/`) unless they start with `packages/` or `scripts/`.
No SUMMARY file has a `## Threat Flags` section.

Plan 07 (final regression gate and UAT) has no SUMMARY yet. T-24-20 to T-24-22 were verified from the code and tests that exist; the plan 07 gate run and UAT rows 4 and 6 are still pending (see Observations).

## Threat verification

| ID | Category | Disposition | Status | Evidence |
|----|----------|-------------|--------|----------|
| T-24-01 | Tampering | mitigate | CLOSED | `packages/core/src/finance/sensitivity.ts:39-40` (`RATE_MAX_MILLI = 25_000`, `BPS_MAX = 10_000`); `leverBounds` :97-110 caps rate, vacancy and rent (`MAX_CENTS`); `clampToBounds` :127-136. Finite-output property test `sensitivity.test.ts:55` and `:388`. |
| T-24-02 | Info disclosure | accept | CLOSED | Accepted: levers are plain function arguments in `sensitivity.ts`; no storage or network references in the file (grep for fetch, import(, storage: none). Logged below. |
| T-24-03 | DoS | mitigate | CLOSED | `crossUp`/`crossDown` `sensitivity.ts:177-194` are bounded integer bisection, no recursion. Rent search is capped at `MAX_CENTS - otherIncomeCents` (:216), rate at 25000, vacancy at 10000. The 200-call ceiling test is at `sensitivity.test.ts:428`. |
| T-24-04 | Tampering | mitigate | CLOSED | `sensitivity.ts:216` (rent upper bound keeps `mulBps` exact), :239 and :252 (`BPS_MAX`, `RATE_MAX_MILLI`). The all-outputs-finite test is at `sensitivity.test.ts:388`. |
| T-24-05 | Info disclosure | accept | CLOSED | Accepted: `breakEvens` is a pure function with no I/O. Logged below. |
| T-24-06 | Tampering | mitigate | CLOSED | `A/sensitivity-state.svelte.ts:192-221` (`commitText`): the text goes through `parseMoneyInput`/`parseRateInput`/`parsePercentInput`, then `clampToBounds` (:214) before `#store`. A parse failure returns `invalid` and stores nothing (:208-211). `too-large` or `out-of-range` becomes +Infinity and is clamped, so NaN or Infinity is never stored. Test: `sensitivity-state.svelte.test.ts:109`. |
| T-24-07 | Info disclosure | mitigate | CLOSED | `SensitivityState` is a separate class (`sensitivity-state.svelte.ts:1-6`). `grep` finds no `sens` reference in `draftRepo.ts` or `deal-data.ts`. The page only holds a `generation` counter (`A/analyzer-page.svelte.ts:42`). A source-scan test (`sensitivity-state.svelte.test.ts:500`, `readFileSync` at :3) and a draft/snapshot equality test (:36-47) guard it. The mutation C result is recorded in `24-VERIFICATION.md:43`. |
| T-24-08 | Tampering | mitigate | CLOSED | `undo()` `sensitivity-state.svelte.ts:303-334` restores a field only when `form.x === u.wrote.x` (:310, :316, :323). Test `sensitivity-state.svelte.test.ts:390`. |
| T-24-09 | Tampering | mitigate | CLOSED | `A/SensitivityLever.svelte:59` calls only `sens.commitText(lever, typed)` (the parse, clamp path from T-24-06). Typed text is never used directly. Browser tests are in `SensitivityLever.browser.test.ts`. |
| T-24-10 | Info disclosure | accept | CLOSED | Accepted: `grep` finds no `{@html}`, fetch or storage in any Sensitivity* file or `sensitivity-format.ts`. Strings are rendered as Svelte-escaped text. Logged below. |
| T-24-11 | Repudiation / copy | mitigate | CLOSED | All copy is in `A/sensitivity-format.ts`. The sweep test is `sensitivity-format.test.ts:23-25` and :192 (banned words regex). `pnpm banned` passed over 474 files (`24-REVIEW-FIX.md:225`). |
| T-24-12 | Tampering | mitigate | CLOSED | `apply()` `sensitivity-state.svelte.ts:256-300` writes only from `this.effective`, which is the clamped, parsed lever state. Rent goes through `centsToText`, vacancy through `bpsToText`, rate is `String(rateMilli/1000)`. The round-trip test is in the plan 03 suite. |
| T-24-13 | DoS | mitigate | CLOSED | `A/SensitivityPanel.svelte:106` (`loadRequested`, one attempt only), :115-120 (`.catch` sets `sliderFailed` and announces). The number boxes do not depend on the slider chunk. |
| T-24-14 | Info disclosure | accept | CLOSED | Accepted: announcements come from `announce()` with text built from on-screen figures; no network or storage. Logged below. |
| T-24-15 | Repudiation / copy | mitigate | CLOSED | Same as T-24-11: copy comes from `sensitivity-format.ts` (imported at `SensitivityPanel.svelte:18-35`), swept by the test and `pnpm banned`. |
| T-24-16 | Info disclosure | mitigate | CLOSED | Same structural isolation as T-24-07. E2E `apps/web/tests/e2e/investor/sensitivity.spec.ts:108` (positive control) and :120 (no IndexedDB writes during drag and typing). :157 (memo and print untouched). Mutation C E2E recorded (`24-06-SUMMARY.md:56-60`: counter 4 to 5 failed, then reverted). |
| T-24-17 | Tampering | mitigate | CLOSED | `apply()` writes form fields only (`form.rent`, `form.rate`, `vac.amount`, `sensitivity-state.svelte.ts:277-290`), so the normal validation and autosave path applies. `AnalyzerPage.svelte:118-119` also retires Undo on any form input. E2E apply and Undo round trip at `sensitivity.spec.ts:175`. |
| T-24-18 | DoS | mitigate | CLOSED | Zero IndexedDB writes during interaction: `sensitivity.spec.ts:120`, verified by the write counter with a positive control at :108. |
| T-24-19 | Repudiation | mitigate | CLOSED | `A/ResultsPanel.svelte:197-199` keeps `id="results"` and `tabindex="0"`. Layout rerun coverage is in `sensitivity.spec.ts:353` and the unchanged analyze spec. |
| T-24-20 | Info disclosure | accept | CLOSED | Accepted, and supported by facts F1 to F5 below (no new network call, storage, or dependency). Logged below. |
| T-24-21 | Tampering | mitigate | CLOSED | The same zero-write and memo-untouched E2E tests as T-24-16 (`sensitivity.spec.ts:120`, :157) exist. The plan 07 rerun on root and sub builds is pending (Observation O1). |
| T-24-22 | Repudiation / copy | mitigate | CLOSED | `pnpm banned` (`package.json:15`, `node scripts/banned-terms.mjs`) passed after the review fixes (`24-REVIEW-FIX.md:225`). UAT row 4 is pending (Observation O1). |

## Accepted risks log

| ID | Risk | Rationale |
|----|------|-----------|
| T-24-02 | Lever state could be disclosed. | Levers are function arguments only; fact F2. |
| T-24-05 | Break-even solver could disclose data. | Pure function; no I/O. |
| T-24-10 | Lever UI could disclose data. | No storage, network or `{@html}`; F3. |
| T-24-14 | Announcements could disclose data. | They repeat the user's own on-screen figures to a local live region. |
| T-24-20 | Phase adds no exfiltration path. | Held by F1 to F5; the E2E no-network harness and `pnpm csp:assert` remain the gate. |

## Confirmed facts

| # | Fact | Evidence |
|---|------|----------|
| F1 | No new network call or `connect-src` host. | `grep -n "fetch\|XMLHttp\|WebSocket\|sendBeacon"` over all Sensitivity* files, `sensitivity-state.svelte.ts`, `sensitivity-format.ts`, `load-slider.ts` and `sensitivity.ts` finds nothing. `git diff --name-only ea8adb15 HEAD` lists no CSP, `app.html`, hooks or config file. |
| F2 | No new storage table or write path. Lever state never reaches Dexie, backups, the URL or logs. | `grep` for `localStorage`, `sessionStorage`, `indexedDB`, `db.`, `console.`, `location`, `history.` over the same files finds nothing. No `db` or `draftRepo`/`deal-data` change in the diff list. The only crossing is `apply()` writing three form strings. |
| F3 | Typed number-box input is parsed and clamped, and never rendered as HTML. | `commitText` (`sensitivity-state.svelte.ts:192-221`). `grep -rn "@html"` over `apps/web/src/lib/features/investor/analyzer` returns no match. |
| F4 | No new dependency. | `git diff --stat ea8adb15 HEAD` over every `package.json` and `pnpm-lock.yaml` is empty. The changed-file list contains none of them. |
| F5 | The dynamic import targets a static in-repo module. | `A/load-slider.ts:4`: `import('#lib/components/ui/slider/index.js')`, a literal specifier, the only dynamic import of the chunk. |

## Unregistered flags

None.

## Observations (not declared threats)

- O1: Plan 07 (final regression gate, `pnpm csp:assert`, root and sub reruns, UAT rows 4 and 6) has no SUMMARY. T-24-20 to T-24-22 rest on the tests and facts above, not on a recorded gate run. Re-check that the gate ran when plan 07 completes. `24-REVIEW-FIX.md:281` says the E2E, unit, `pnpm banned` and `pnpm ui:guard` were not re-run after the last review-fix commit.
- O2: `apply()` writes into the live form with no confirm step. This is the designed route (Undo exists), not a new risk.
