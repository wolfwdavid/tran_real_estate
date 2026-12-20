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

Chosen option: owner approved a spike of "Try the preload helper" (2026-12-19).

## Preload-helper spike (REJECTED, no source change)

Investigated before building anything (Vite 8.4.0, Kit 3.4.1; apps/web/vite.config.ts unchanged, `git diff` empty).

- The helper is chunk `DUTjbZNf.js` (885 B, `__vitePreload`). It is NOT pulled in only by the layout tracker import. Kit's `entry/app.js` wraps all 57 route-node loaders in it (`e(()=>import(...))` plus a `__vite__mapDeps` table of 15 route CSS files), `entry/start.js` uses it, and `nodes/0.js` (layout) uses it. app.js is in every page's initial closure, so the helper stays there even if the layout's tracker import were changed.
- Vite 8.4 (vite:build-import-analysis) wraps every dynamic `import()` in `__vitePreload` for any non-SSR, non-lib build. `build.modulePreload: false` does not remove the wrapper: it only filters the dependency list to CSS. The existing `resolveDependencies` filter already drops JS deps from app.js. There is no config switch to disable the helper.
- The helper also injects `<link rel=stylesheet>` for lazy route/chunk CSS and handles `vite:preloadError`. Removing it, or bypassing it for app.js, would drop lazy CSS (criterion 5). Bypassing it only for the layout's tracker import saves nothing, because app.js still needs it.

Result: the saving cannot be realised through build config. Criteria 1 to 6 were not run as there was nothing to measure. DEBT-10 remains open; STATE and ROADMAP not advanced.

Remaining options: trim-larger (split the AffordabilityResult.svelte post-result body behind loadOnce, plus a shared saving of at least 235 B for the other three pages, no candidate yet) or defer-trim (halt before 27-10).
