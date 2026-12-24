---
phase: 29-fmr-data-v2
plan: 02
subsystem: data
tags: [hud-fmr, generator, cli, atomic-write, data-gate]
requires: [29-01]
provides:
  - three-file staged generate (fmr.json, safmr.json, history.json) with rollback
  - bootstrap (--history-xlsx) and roll history modes
  - --check as the data-directory gate (--data-dir) plus single-file --file
affects: [29-04, 29-05]
tech-stack:
  added: []
  patterns: [temp file + re-check + rename with .bak rollback, spawned-CLI tests over invented workbooks]
key-files:
  created: []
  modified:
    - scripts/gen-hud-fmr.mjs
    - scripts/gen-hud-fmr.test.ts
key-decisions:
  - "--out is replaced by --out-dir (default apps/web/static/data/hud-fmr); --data-dir (default apps/web/static/data) is check only"
  - "Roll mode reads fmr.json and history.json from --out-dir; a bootstrap (--history-xlsx) ignores any old files"
  - "A just-generated set is checked with now = its effective date; --check uses the real clock unless --now"
requirements-completed: []
duration: 25min
completed: 2026-12-24
---

# Phase 29 Plan 02: Generator and data gate Summary

One command now reads the county, Small Area and two Census inputs plus the history on file (or the FY23-FY26 bootstrap workbooks), validates all three finished texts in memory, and writes them together or not at all; `--check` walks the data directory and enforces unlisted, size, stale, same-year and alignment rules.

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1-2. Generate path and `--check` gate | a9e4bd6b | `--safmr-xlsx`, `--out-dir`, `--history-xlsx` (repeatable), `--data-dir`; staged write with `.tmp`/`.bak` rollback; `HUD data OK` line with gzip sizes and the 157,000 baseline delta |
| 3. Spawned-CLI tests | 8e6313be | 28 tests over invented workbooks; planted failures shown red then green in temp copies |

Tasks 1 and 2 touch the same file and were written together, so they share one commit.

## Verification

- `pnpm vitest run scripts/gen-hud-fmr.test.ts scripts/lib/hud-fmr-rules.test.ts scripts/hud-fmr-docs.test.ts`: 3 files, 235 tests passed.
- Prettier check and ESLint clean on both files.
- `grep -c "new Date()" scripts/lib/hud-fmr-rules.mjs` prints 0; the generator has no `fetch(` or download.
- Real-directory `--check` and `pnpm fixtures:check` were deliberately not run (red until plan 04 Task 2 generates the real files).

## Deviations from Plan

None in design. The Small Area workbook name must carry `FYyy` (for example `FY27_safmrs.xlsx`), as in the research notes; a name such as `fy2027_safmrs.xlsx` would read as FY20 and be refused.

## Interface facts for plans 03-05

- Generate: `--xlsx --safmr-xlsx --zcta-county --zcta-cousub --fy [--out-dir] [--history-xlsx ...]`. Check: `--check [--data-dir <dir> | --file <fmr.json>] [--now]`.
- Check paths are relative to the data dir (`hud-fmr/fmr.json`); `--data-dir` is the parent of `hud-fmr`.
- Messages: `refusing to write: <problem>`, `write failed, old files restored: <reason>`, `history: FY<y> left out: <reason>`, `history: FY<y>: N areas are gaps for a different code or name, M for a different county or town set`, `history: rolled to years ...`, `HUD data problem: <text>` (stderr, then the docs hint), `warning: <text>`, and `HUD data OK: FY.., N areas, N ZIPs, safmr N ZIPs, history y,y,..; gzip fmr a safmr b history c total d; fmr vs v1.3 baseline 157000: <delta>`.
- Single-file `--check --file` keeps `HUD FMR file OK: FY, N areas, N ZIPs` (ZIPs = `zipArea.length`).
- `docs/HUD-FMR-REFRESH.md` still shows the old `--xlsx` command and passes its test only because that substring remains; plan 05 rewrites it.
- `DEFAULT_OUT` export was replaced by `DEFAULT_OUT_DIR` and `DEFAULT_DATA_DIR`.

## Known Stubs

None.

## Threat Flags

None. T-29-06 to T-29-09 mitigations are in place and tested (staged write with rollback, fixed output names, gate in `--check`, digit and guard rules on all three texts).

## Self-Check: PASSED

Commits a9e4bd6b and 8e6313be exist; both modified files are committed.
