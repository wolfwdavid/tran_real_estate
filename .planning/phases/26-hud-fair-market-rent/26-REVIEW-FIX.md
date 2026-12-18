---
phase: 26-hud-fair-market-rent
fixed_at: 2026-12-18T00:00:00Z
review_path: .planning/phases/26-hud-fair-market-rent/26-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 26: Code Review Fix Report

**Source review:** `.planning/phases/26-hud-fair-market-rent/26-REVIEW.md`
**Scope:** WR-01, WR-02, WR-03, WR-04 (narrow part), WR-06. WR-05 and IN-01 to IN-07 were left out on purpose.

## Fixed Issues

### WR-01: `--check` accepted a file the web loader rejects

**Commit:** acbf8401
**Files:** `scripts/lib/hud-fmr-rules.mjs`, `scripts/lib/hud-fmr-rules.test.ts`
**Fix:** `checkFmrFile` now reports a wrong `schema`, a `version` other than 1, a missing or non-string or empty `effective` and `notice`, an empty `areas` and an empty `zips`. No size floors were added.
**Proof:** 7 new cases in `hud-fmr-rules.test.ts`. They failed (7 failed, 103 passed) with the rules file stashed, and pass with the fix (110 passed). The committed `fmr.json` still passes `--check`.

### WR-02: no row or cell cap in the xlsx reader

**Commit:** 18cb341e
**Files:** `scripts/lib/xlsx-mini.mjs`, `scripts/lib/xlsx-mini.test.ts`
**Fix:** column index capped at 255 (was 16383), rows at 100,000, total padded cells at 1,000,000. Each throws a clear error. The real sheet is 14 columns and about 4,800 rows.
**Proof:** two new tests (`r="XFD1"`, 100,001 rows, 4,000 rows of `IV1`). Both failed before the fix and pass after.

### WR-03: untested xlsx guards, duplicate names

**Commit:** 25915dda
**Files:** `scripts/lib/xlsx-mini.mjs`, `scripts/lib/xlsx-mini.test.ts`
**Fix:** a duplicate central-directory name now throws `duplicate zip entry`. Six new tests built with `make-xlsx.mjs` and patched header bytes: usize over cap, inflate output over cap (70 MB of zeros, small declared size), size mismatch, bad local header, truncated data, duplicate name.
**Proof (mutation):** with each guard disabled in turn, exactly the matching test failed (1 failed, 19 passed each time) for all six. All 20 pass with the code restored.

### WR-04 (narrow part): retry showed the not-on-file line

**Commit:** 503e1eac
**Files:** `apps/web/src/lib/features/shared/fmr/FmrBenchmark.svelte`, `FmrBenchmark.browser.test.ts`
**Fix:** `failed = null` when a load starts. The wording shown on failure (D-09) is unchanged and there is no automatic retry.
**Proof:** new browser test "a retry after a failed load shows loading ...". Before the fix: `expected 'unknown' to be 'loading'` (1 failed, 23 passed). After: 24 passed.

### WR-06: data-coverage sentence

**Commit:** 8ea0efb7
**Files:** `apps/web/src/routes/(marketing)/legal/data-coverage/+page.svelte`, `apps/web/tests/e2e/marketing.spec.ts`
**Fix:** the sentence now says ZIPs that span two or more HUD areas, and ZIPs HUD does not cover, show either a "no single figure" line or a "no figure on file" line, instead of a guess. The "about three in four" fraction is gone. `marketing.spec.ts` pinned the old phrase and now pins the new one. `scripts/hud-fmr-docs.test.ts` did not pin it.
**Proof:** the e2e check failed against the old build (1 failed) and passes on the rebuilt site (4 passed, including the banned-terms rendered-copy check).

## Not fixed (by instruction)

- WR-05 (live region): goes to the owner as a decision, because the UI-SPEC chose no announcement on purpose.
- Automatic retry for failed loads (rest of WR-04): open owner question.
- IN-01 to IN-07: out of scope.

---

_Fixer: Claude (gsd-code-fixer)_
