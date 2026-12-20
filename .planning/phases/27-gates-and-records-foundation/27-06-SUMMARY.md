---
phase: 27-gates-and-records-foundation
plan: 06
subsystem: docs-gate
tags: [human-uat, ledger, evidence-pointer]
requirements: [DEBT-16]
key-files:
  modified:
    - scripts/human-uat-ledger.test.ts
    - .planning/HUMAN-UAT.md
metrics:
  completed: 2026-12-19
---

# Phase 27 Plan 06: UAT ledger rejects a passed row with no evidence pointer

`scripts/human-uat-ledger.test.ts` now fails any `passed` row whose Evidence cell has no checkable pointer. DEBT-16 complete. Commit: `409cf002`.

## The rule

`hasPointer(evidence, git)`: a pointer is any of an existing `docs/launch-proof/...` path, an `/actions/runs/<6+ digits>` link, or a 7-40 hex commit SHA that exists (`git cat-file -e`). Existence of the SHA is only checked in a full clone; a shallow clone (the CI build job, depth 1) accepts the shape. A SHA256 or bare 64-hex token is not a commit pointer. No allowlist, no per-row exception. Failure text: `Lxx: passed without an evidence pointer`. The rule is also stated in the ledger's "Classes and results" section.

Planted tests (injectable git probe): prose, missing proof path, short run id fail; existing proof path and long run id pass; SHA256 / 64-hex rejected; real commit passes and a well-shaped missing one fails in a full clone; shallow clone skips the existence check.

## Owner decisions (verbatim, 2026-12-19)

1. Backfill: "Confirm all five". Append these pointers to the Evidence cells (keep the existing cell text, add the pointer):
   - L03, L26, L36, L88: `commit 74c799e0`
   - L90: `commit f1dd1607` and the release build run `https://github.com/wolfwdavid/tran_real_estate/actions/runs/44534979713`
   Do not change the Result cell of any of these five rows.
2. Row L91: the owner chose "Set it back to pending" and instructed that the change be applied for him. This is the owner's own status decision, relayed; apply exactly this and nothing more: change L91's Result from passed to pending, in the same form other pending rows use; keep the existing evidence text and add a short note saying: reset to pending by owner decision 2026-12-19 because the only record is a written note in commit f1dd1607, with no capture; re-run with a capture (prepared with the Phase 33 owner rows). No other Result cell may change.

## Ledger diff (`.planning/HUMAN-UAT.md`)

- Evidence cells appended: L03, L26, L36, L88 (`; commit 74c799e0`), L90 (`; commit f1dd1607 and release build run <url>`). Result cells of these five unchanged.
- L91: Result `passed 2026-11-19` -> `pending (owner)`; evidence kept, note "Reset to pending by owner decision 2026-12-19: ..." appended. This is the only Result change (checked with `git diff` before commit).
- "Classes and results": pointer-rule bullet added.
- Tally section: `passed 16` -> `passed 15` (L91 removed from the list), `pending 67` -> `pending 68 origin rows (L91 reset from passed 2026-12-19)`.

## Counts

| | before | after |
|---|---|---|
| origin rows passed | 16 | 15 |
| origin rows pending | 67 | 68 |
| decided / cut / carried | 9 / 5 / 2 | unchanged |
| Phase 13 rows passed / decided | 2 / 2 | unchanged |

Row counts were re-derived from the ledger table (16 passed, 67 pending origin-row Result cells before the edit). No test pins passed/pending counts: `human-uat-ledger.test.ts` pins only 99 origin rows and per-phase counts; `launch-audit.mjs`, `launch-audit.test.ts` and `docs/LAUNCH-AUDIT.md` reference the per-phase HUMAN-UAT files, not these tallies. `docs/LAUNCH-AUDIT.md` was not regenerated (Phase 33).

## Verification

- `pnpm exec vitest run --project scripts scripts/human-uat-ledger.test.ts`: 29 passed.
- `pnpm exec vitest run --project scripts`: 54 files, 1735 passed. `--project scripts-serial`: 11 files, 262 passed.
- `pnpm exec prettier --check .planning/HUMAN-UAT.md scripts/human-uat-ledger.test.ts`: clean.
- `pnpm lint`: 0 errors, 1 pre-existing warning (`GenerationPanel.svelte:83` unused eslint-disable), not touched here.

### Planted failure on the real ledger (by hand, reverted by hand)

Removed `; commit 74c799e0` from L88: `pnpm exec vitest run --project scripts scripts/human-uat-ledger.test.ts` -> `+ "L88: passed without an evidence pointer"` (the ledger test and the eight planted-defect tests that run on the real ledger all went red: 9 failed, 20 passed). Restored by hand: `git diff` for the ledger empty, 29 passed.

## Deviations

- [Rule 1] The existing planted test "a passed smoke row without a run link fails" used evidence `looked fine`, which now (correctly) also trips the pointer rule. Its evidence was changed to an existing proof path so the test still isolates the smoke-link rule. In the same commit as the rule.
- SDK: `roadmap update-plan-progress 27 27-06 complete` and `requirements mark-complete DEBT-16` worked with positional args. STATE.md decisions and the deferred row were edited by hand (not via `state add-decision`) to keep the wording exact.

## Stale mentions (not edited)

- `.planning/STATE.md` v1.2 carried table said "67 owner rows pending": annotated "(68 since L91 reset 2026-12-19)".
- `.planning/milestones/v1.1-phases/17-extension-release-edge-add-ons-submission/17-VERIFICATION.md:153` recounts the ledger at the 2026-11 tallies (archived; left as is).
- `.planning/PROJECT.md` was grepped for the old counts and L91: no mention.
- `.planning/config.json` has an unrelated uncommitted change; never staged.

## Self-Check: PASSED

Commit `409cf002` exists; both files committed together; ledger green on the committed tree.
