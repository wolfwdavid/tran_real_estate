---
phase: 22-public-pages-fair-housing-checker-trust-extension-install
plan: 01
subsystem: fair-housing-core
tags: [fair-housing, spike, core, drift-test]
requires: []
provides:
  - "LEXICON_VERSION and LEXICON_ENTRY_COUNT (@tran/core/fair-housing)"
  - "segmentText and Segment in core"
  - "EXAMPLE_AD and EXAMPLE_PHRASES"
  - "@tran/core/fair-housing/* subpath export"
affects: [22-02]
tech-stack:
  added: []
  patterns: ["hash-pinned drift test with mutation proof"]
key-files:
  created:
    - .planning/phases/22-public-pages-fair-housing-checker-trust-extension-install/22-SPIKE.md
    - packages/core/src/fair-housing/version.ts
    - packages/core/src/fair-housing/version.test.ts
    - packages/core/src/fair-housing/segment.ts
    - packages/core/src/fair-housing/segment.test.ts
    - packages/core/src/fair-housing/example.ts
    - packages/core/src/fair-housing/example.test.ts
    - packages/core/src/fair-housing/limits.test.ts
  modified:
    - packages/core/package.json
    - packages/core/src/fair-housing/index.ts
    - apps/web/src/lib/ai/ui/panel-controller.ts
    - apps/web/src/lib/ai/ui/panel-controller.test.ts
    - scripts/banned-terms.test.ts
decisions:
  - "Lazy island confirmed: checker route 47.3 KB gz initial JS (static 53.0), island about 6.2 KB gz"
  - "D-03: example ad lives in packages/core, outside banned-terms SCOPE, proven clean with a non-vacuity test; no allowlist added"
metrics:
  tasks: 2
  completed: 2026-12-09
---

# Phase 22 Plan 01: Spike and core pieces Summary

Measured the checker page on throwaway builds (lazy island confirmed), then added a drift-tested lexicon version and count, a core `segmentText`, and an invented example ad with three expected findings.

## Spike numbers (22-SPIKE.md)

| Measure | Result | Cap |
|---------|--------|-----|
| Checker route initial JS, lazy | 47.3 KB gz | 58 KB |
| Checker route initial JS, static | 53.0 KB gz | 58 KB |
| Island chunk, named import | about 6.2 KB gz (0.47 + 5.68 lexicon) | 12 KB |
| Island chunk, whole barrel | about 8.0 KB gz | 12 KB |

The other eight gated routes moved by at most 0.1 KB. Decision line: `Decision: lazy island confirmed`. Throwaway files and the temporary hub link were removed; `git status --short apps packages` matched the pre-spike snapshot.

## Tasks

| Task | Commit | Notes |
|------|--------|-------|
| 1. JS-size spike | 6e7d72e | 22-SPIKE.md only |
| 2. Core constants, segmentText, example ad, tests | 3c07cf4 | lexicon, allow list and matcher untouched |

## Verification run

- `pnpm exec vitest run packages/core apps/web/src/lib/ai scripts/banned-terms.test.ts`: 128 files, 3542 tests passed
- `pnpm exec vitest run packages/core/src/fair-housing apps/web/src/lib/ai/ui/panel-controller.test.ts scripts/banned-terms.test.ts`: 12 files, 1007 tests passed
- `pnpm check` (core, extension, web): 0 errors; `pnpm exec eslint` on touched files: clean; prettier clean; `pnpm banned`: passed (455 files)

## Deviations from Plan

None - plan executed as written. The mutation proof covers the digest function (changing a pattern or an allow phrase changes it), and the pin test compares the real lexicon to the pinned digest; I did not separately edit the real lexicon to watch the pin fail.

## Known Stubs

None.

## Self-Check: PASSED

Files and commits 6e7d72e, 3c07cf4 verified present.
