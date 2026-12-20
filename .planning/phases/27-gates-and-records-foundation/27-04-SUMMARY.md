---
phase: 27-gates-and-records-foundation
plan: 04
status: checkpoint-pending-owner-decision
requirements: [DEBT-10]
---

# Phase 27 Plan 04: Tracker-headroom trim (STOPPED at owner decision)

No source change was committed. DEBT-10 is NOT complete: `pnpm budget:assert` still fails on the configured build. No limit constant, gated route list, tolerance or exemption was touched.

## Measured (configured build, fresh, gz bytes; headroom line 59392, limit 61440)

| Route | Oracle | Tracker | Total | Over line | Margin to 60 KB |
| ----- | ------ | ------- | ----- | --------- | --------------- |
| tools/affordability/ | 59160 | 859 | 60019 | 627 | 1421 |
| tools/cash-on-cash/ | 58768 | 859 | 59627 | 235 | 1813 |
| tools/dscr/ | 58735 | 859 | 59594 | 202 | 1846 |
| tools/cap-rate/ | 58592 | 859 | 59451 | 59 | 1989 |

Root build passes all 12 gated routes (no tracker there).

## Why the trim is not small

The four pages share only the framework closure (Svelte/Kit runtime chunk 42.3 KB gz, entry/app.js 1.8 KB, preload helper 0.9 KB, layout/error nodes, ToolPage 2.1 KB, shared content 1.5 KB). The affordability page has its own 5.4 KB calculator chunk. The needed saving is 627 B on affordability but only 59 to 235 B on the others, so no single affordability-only change helps the other three, and no single shared change was found that saves 627 B.

## Attempts

| Attempt | Result |
| ------- | ------ |
| Add ToolPage, CalculatorShell, NumberField and content/tools/shared to the existing `shell` chunk group in apps/web/vite.config.ts | Worse: affordability +376 B (59536), and for-agents, for-investors, for-renters (60.2-60.3 KB) and trust went over. Reverted by hand. |
| Inspect the tracker chunk (859 B) for dead code | Only test-injection params (nav, win, fetchImpl) and consent/payload logic; shortening is estimated under 100 B and touches consent-bearing code. Not applied. |
| Inspect shared closure for dedupable modules | Preload helper (885 B) is pulled in by the layout tracker import, cannot be removed without a build-config change. 19-04 already took the safe cuts. |

## Options for the owner

- trim-larger: (1) split the post-result body of AffordabilityResult.svelte into a new component loaded through the existing loadOnce lazy boundary (est. about 1 KB saved on affordability only; new file, test and pin changes; a short placeholder before the first result); plus (2) a shared saving of at least 235 B for the other three pages, for which no candidate has been identified yet (tracker internals plus build-config changes are the only leads). Total at least 4 non-test files, so it is not small.
- defer-trim: halt the phase before 27-10; nothing is pushed while the gate is red.

Chosen option: pending.
