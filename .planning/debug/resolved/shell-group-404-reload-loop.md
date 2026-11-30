---
status: resolved
trigger: "Reload loop on the SPA 404 fallback page that appears only when the rolldown `shell` chunk group is enabled in apps/web/vite.config.ts"
created: 2026-11-30
updated: 2026-11-30
---

## Current Focus

hypothesis: none yet
test: reproduce with the grouped config, capture network + console on /does-not-exist/deeper/
expecting: the request or exception that precedes each reload
next_action: apply .tools/p19/vite.config.grouped.ts, pnpm build:root, run a Playwright probe from the scratchpad

## Symptoms

expected: unknown URL serves 404.html, the app hydrates the error page, `nav[data-hydrated]` appears
actual: 404.html reloads itself in a loop (repeated requests for the same URL), nav never hydrates
errors: no page error logged
reproduction: grouped build, open /does-not-exist/deeper/ (a11y.spec.ts:57 "axe on the 404 page")
started: only with the `shell` codeSplitting group; ungrouped build passes

## Eliminated

- hypothesis: the `@sveltejs/kit/src/(...)` segment of the pattern alone is the cause
  evidence: dropping it gave the same sizes and the same failure (prior session, 19-04-ATTRIBUTION.md section 6)
  timestamp: 2026-11-30

## Evidence

- checked: grouped root build, Playwright probe on /does-not-exist/deeper/ (scratchpad probe.mjs, Navigation API stack)
  found: no failed chunk request, no exception. Each cycle: document 404 -> chunks 200 -> fetch /_app/version.json -> location.replace(same URL) from Kit's native_navigation, called from navigate() at client.js:2072 `status >= 400 && await updated.check()`
  implication: Kit believes a new deploy exists (updated.check() is true), so the error page is reloaded natively; not a path/base or chunk-load problem
- checked: minified updated.check() and `version` in the grouped chunk CQcFY0PN.js vs ungrouped
  found: check() returns `data.version !== version`; `version` is `var Ic=e.version` at module top level, where `e` is Kit's payload (`var e={}; function t(t){e=t}`), in the SAME chunk that entry/start.js imports statically. Ungrouped: start.js imports only entry/payload.js and the reader is in a chunk loaded by `import('./client-entry.js')` after init().
  implication: with the group, `version` is evaluated before kit.init(payload) runs, so it is undefined forever
- checked: route-patched the chunk to log the payload at that statement (probe2.mjs log)
  found: `{}` on every load; 91 document requests in 3 s
  implication: direct observation of the uninitialised read
- checked: counter-experiment, route-patched check() to compare against the boot global's version at call time (probe2.mjs lazy)
  found: 1 document request, nav[data-hydrated] present, h1 "404: Page not found"
  implication: the stale `version` is the whole cause of the loop
- checked: rolldown 1.2.15 CodeSplittingGroup types
  found: `includeDependenciesRecursively` defaults to true: a group also takes every dependency of the modules its `test` captures
  implication: SiteHeader/SeoHead import $app/state and $app/paths, whose dependency chain reaches runtime/client/payload.js, so the payload module, the Svelte runtime and the Kit client were all pulled into `shell`; that is why dropping the Kit segment of the pattern changed nothing. `base`/`assets` are read from the payload the same way, so the sub-path build would also get an empty base

- checked: group option `includeDependenciesRecursively: false`
  found: build fails, INVALID_OPTION: it conflicts with `preserveEntrySignatures: "strict"`, which Kit sets (exports/vite/build/index.js:248)
  implication: recursion cannot be turned off from inside the group
- checked: group option `entriesAware: true`
  found: payload stays out, but the client output equals the ungrouped build (231 chunks, tool pages 60.1 to 60.6 KB): no saving
  implication: not usable
- checked: `name` as a function sending payload.js (now also matched by `test`) to its own name, everything else to 'shell'
  found: with the name 'payload' start.js imports only entry/payload.DSmR2FwN.js (same file as ungrouped) and sizes are within 0.1 KB of the original group; with the name 'zz-payload' the payload is back inside the shell chunk and start.js imports it
  implication: rolldown cuts same-priority chunks of one group in name order and removes their modules from later ones, so the payload chunk's name must sort before 'shell'. Undocumented ordering; the 404 E2E test is the guard

## Resolution

root_cause: A rolldown group also takes every dependency of its captured modules (includeDependenciesRecursively defaults to true). The shell components import $app/state and $app/paths, so the group pulled in Kit's runtime/client/payload.js together with the modules that read the payload at module load (`export const version = payload.version` in runtime/app/env/client.js). entry/start.js imports the payload module statically to call set_payload(), so in the merged chunk those readers ran before kit.init(): `version` was undefined, updated.check() (`data.version !== version`) was always true, and Kit's navigate() reloads natively whenever status >= 400 and an update is detected. Every 404/error page therefore reloaded forever.
fix: apps/web/vite.config.ts, same single group: `test` also matches runtime/client/payload and `name` is a function that returns 'kit-payload' for that module and 'shell' for the rest, so the payload keeps its own chunk and start.js imports nothing else from the group.
verification: see the final report of the session (builds, budget table, unit, check, seo, csp, E2E, portal-leak)
files_changed: [apps/web/vite.config.ts]
