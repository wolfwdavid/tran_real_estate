# Phase 22 Spike: checker page JS size (static vs lazy island)

Date: 2026-12-09

Commands: `pnpm build:root`, then `node scripts/assert-budget.mjs apps/web/build`, run for three states: baseline, a throwaway static checker route, and a throwaway lazy island (`onMount(() => import(...))`). All throwaway files and the temporary hub link were removed afterwards; `git status --short apps packages` matched the pre-spike snapshot.

Values are initial JS in gz KB (gzip level 9, per `assert-budget.mjs`).

| Route | Baseline | Static checker | Lazy checker |
|-------|----------|----------------|--------------|
| tools/index.html | 50.8 | 50.8 | 50.8 |
| tools/affordability/ | 57.2 | 57.2 | 57.2 |
| tools/cap-rate/ | 56.7 | 56.7 | 56.7 |
| tools/cash-on-cash/ | 56.8 | 56.9 | 56.9 |
| tools/dscr/ | 56.8 | 56.8 | 56.8 |
| for-agents/ | 55.9 | 55.9 | 55.9 |
| for-investors/ | 56.0 | 56.0 | 56.0 |
| for-renters/ | 56.0 | 56.0 | 56.0 |
| feedback/ | 55.1 | 55.1 | 55.1 |
| tools/fair-housing-checker/ (new) | n/a | 53.0 | 47.3 |
| REPORT: index.html | 58.7 | 58.8 | 58.8 |
| REPORT: legal/data-coverage | 50.3 | 50.3 | 50.3 |
| REPORT: legal/fair-housing | 50.5 | 50.5 | 50.5 |
| REPORT: legal/privacy | 52.1 | 52.1 | 52.1 |
| REPORT: legal/terms | 48.6 | 48.6 | 48.6 |

Lexicon chunk (contains "no kids"): 20,956 B raw, 5.68 KB gz. In the static variant it is in the route's initial set; in the lazy variant it is not.

Island chunk (lazy, gz level 9, island file plus the lexicon chunk it pulls in):

| Import style | Island file | Lexicon chunk | Total |
|--------------|-------------|---------------|-------|
| Named symbols from `@tran/core/fair-housing` | 0.47 KB | 5.68 KB | about 6.2 KB |
| Whole barrel (`import * as`, no tree-shaking) | 0.53 KB | 7.49 KB | about 8.0 KB |

Notes: the island in this spike is minimal markup, so the real island will be larger (marking, copy, example) but starts about 4 to 6 KB under the 12 KB cap. The page cap is 58 KB (60 KB budget minus 2,048 B transfer headroom); lazy initial JS is 47.3 KB. Even the static route fits (53.0 KB), but the lazy island keeps the page shell off the 23 KB lexicon per D-17.

Recommended island cap: 12 KB gz.

Decision: lazy island confirmed
