# Phase 26 (HUD Fair Market Rent) security audit

Audited at HEAD 083df224 against base 6a8cd4fd. Threat registers: 26-01..26-13 PLAN `<threat_model>`.
Result: 59 of 59 threat entries closed (46 numbered T-26-01..46, 13 T-26-SC), 0 open, 0 unregistered flags.
Single-file checks run: `vitest run scripts/lib/xlsx-mini.test.ts scripts/lib/hud-fmr-rules.test.ts` (115 pass); `node scripts/gen-hud-fmr.mjs --check --now 2026-12-18` (OK, FY2027, 2423 areas, 24963 ZIPs).
Not re-run here: full unit suite, builds, Playwright, `pnpm banned`, `pnpm secrets:scan`, `pnpm audit:deps` (per audit constraints; earlier results rely on plan summaries). No 26-13-SUMMARY.md exists yet, so the phase-gate results for T-26-43..45 are not recorded; the underlying mitigations were verified directly in the code.

## Cross-cutting facts verified
- Dependencies: `git diff 6a8cd4fd HEAD` on pnpm-lock.yaml, apps/web/package.json, packages/*/package.json is empty. Root package.json changes only `fixtures:check` (adds the HUD check).
- CSP: `apps/web/src/lib/csp-policy.js` and `scripts/assert-csp.mjs` have no diff from base; no HUD host exists (fmr file is same-origin).
- Fetch allowlist: eslint.config.js adds `lib/data/hud/**` to the fetch-allowed folders and both messages (diff lines +15,+21,+179); scripts/eslint-rules.test.ts:137,151 test it.
- Data file apps/web/static/data/hud-fmr/fmr.json: `grep -cE "[0-9]{10,}"` = 0; no key/secret/token/email strings (0 matches); only tracked file in hud-fmr/.
- No xlsx/Census files tracked (`git ls-files` shows none); generator takes paths as arguments and never downloads.
- `{@html`: none in features/shared/fmr, renter/fair-rent, investor/analyzer, data-coverage page, or lib/data.

## Register
| ID | Disposition | Status | Evidence |
|---|---|---|---|
| T-26-01 | mitigate | closed | packages/core/src/markets/fmr.ts strict zips/spanZips lookup (+ fmr.test.ts, 398 lines added in packages/) |
| T-26-02 | mitigate | closed | fmrSource sample-prefix rule in packages/core/src/markets/fmr.ts; tests in fmr.test.ts; SAMPLE_ZIP3 enforced in hud-fmr-rules.mjs:34,124 |
| T-26-03 | accept | closed | accepted in 26-01-PLAN threat_model (anchored regex, short form field); recorded here |
| T-26-04 | mitigate | closed | hud-fmr-rules.mjs:66-68 exact header, :74 10-digit fips, :76-79 positive-integer rent; gen-hud-fmr.mjs:129-133 coverage floor/per-state rule (COVERAGE_FLOOR 0.65, :10) |
| T-26-05 | mitigate | closed | hud-fmr-rules.mjs:110-151 strict single-area join; ambiguity becomes spanning/unresolved and is omitted |
| T-26-06 | mitigate | closed | fips never stored (hud-fmr-rules.mjs:73-85 slices only for join); checkFmrFile :270 rejects `\d{10,}`; gen-hud-fmr.mjs:155-160 refuses to write on problems; file has 0 matches |
| T-26-07 | accept | closed | accepted in 26-02-PLAN; hardening beyond acceptance is present: xlsx-mini.mjs:9 64 MiB cap, :56 usize check, :60 inflate maxOutputLength, :62 size mismatch, :29-35,:51-55 bounds checks, :119 column cap; entries looked up by exact name only (:49,:109,:111), nothing extracted to disk, no recursion; xlsx-mini.test.ts:101 truncated directory test; accepted-risk noted in 26-02-SUMMARY:113 |
| T-26-08 | mitigate | closed | gen-hud-fmr.mjs:173-192 `--check` exit 1 on problems/stale; ci.yml adds `node scripts/gen-hud-fmr.mjs --check`; package.json fixtures:check chains it; scripts/workflow-gate.test.ts:382-391 |
| T-26-09 | mitigate | closed | findProblems before write (gen-hud-fmr.mjs:156) and in check (hud-fmr-rules.mjs:271) |
| T-26-10 | mitigate | closed | source block (workbook name, Census URLs) in file head; sha256 printed at gen-hud-fmr.mjs:166-169; digest table in docs/HUD-FMR-REFRESH.md:74 |
| T-26-11 | mitigate | closed | digests in docs/HUD-FMR-REFRESH.md:34,74 and 26-04-SUMMARY; `--check` integrity verified passing |
| T-26-12 | mitigate | closed | no 10-digit run (0 matches); guard/secrets scan recorded in 26-04-SUMMARY:70 |
| T-26-13 | mitigate | closed | apps/web/src/lib/precache-filter.ts:10 excludes `hud-fmr/`; precache-filter.test.ts, service-worker-guard.test.ts changed. Note: file is 803,814 bytes raw (bound was 600 KB), disclosed in 26-04-SUMMARY:86; exclusion makes install cost nil |
| T-26-14 | accept | closed | accepted in 26-04-PLAN; secrets:scan clean per 26-04-SUMMARY:70; no allowlist added (no gitleaks config in diff) |
| T-26-15 | mitigate | closed | apps/web/src/lib/data/hud/load.ts:10-35 zod/mini schema + index bound check; :44-50 failure clears memo and throws (caller shows unknown) |
| T-26-16 | mitigate | closed | claims.ts line 26 says "five adapter folders" incl. HUD; eslint.config.js allowlist; scripts/trust-claims.test.ts and eslint-rules.test.ts changed in same phase |
| T-26-17 | mitigate | closed | load.ts:41 single static URL `data/hud-fmr/fmr.json` via `asset()`, no ZIP in URL, no third-party host; CSP unchanged |
| T-26-18 | mitigate | closed | load.ts and sample.ts import no gateway/Provenance/key (grep for rentcast/apiKey/X-Api-Key/gateway/scheduler: only comments); e2e hud-fmr.spec.ts:214 `rentcastCalls(net)` = 0 |
| T-26-19 | mitigate | closed | sample figures get no "HUD" label (fmr.ssr.test.ts, copy.test.ts, hud-fmr.spec.ts:201); fmrSource routing in core |
| T-26-20 | mitigate | closed | real-data-rules.mjs:31-44 findFixtureProblems (zipCodes), :120 applied to fixtures; gen-fixtures.mjs --check extended |
| T-26-21 | mitigate | closed | scripts/gen-fixtures.mjs/test changed for fmr.json byte comparison; ci.yml runs it |
| T-26-22 | mitigate | closed | non-endorsement sentence in gen-hud-fmr.mjs:47-48 and data-coverage page; banned-terms-rules.mjs and banned-terms.test.ts extended; copy.test.ts |
| T-26-23 | mitigate | closed | scripts/banned-terms.test.ts + lib/banned-terms-rules.mjs changed (non-vacuity/scope pin) |
| T-26-24 | mitigate | closed | copy.test.ts asserts no "HUD" in sample lines |
| T-26-25 | mitigate | closed | no `{@html` anywhere in HUD UI; FmrView.svelte renders area as text; fmr.ssr.test.ts:220-223 asserts markup name is escaped |
| T-26-26 | mitigate | closed | own `data-hud-tag` ("HUD benchmark"), ProvenanceChip only in FmrView sample states (FmrView.svelte:28); fmr.ssr.test.ts:65; hud-fmr.spec.ts:201,232 |
| T-26-27 | mitigate | closed | subtree no-verdict regex tests in fmr.ssr.test.ts / FmrBenchmark.browser.test.ts; no delta/percent in FmrView |
| T-26-28 | mitigate | closed | FmrBenchmark.svelte imports only `loadHudFmr, loadSampleFmr` from the data barrel; FmrView takes props; hud-fmr.spec.ts:214 zero RentCast calls |
| T-26-29 | mitigate | closed | sibling placement in FairRentCheck/ZipMedianTier; FairRentCheck.browser.test.ts changed |
| T-26-30 | mitigate | closed | no gateway import in fmr components; zero-spend assertions in renter-fair-rent.spec.ts and hud-fmr.spec.ts |
| T-26-31 | mitigate | closed | lib/testing/AnalyzerFmrHarness.svelte and FairRentHarness stub fmrLoad; no real fetch in tests |
| T-26-32 | mitigate | closed | zipFromAddress tail-only rule in core fmr.ts with table tests in fmr.test.ts |
| T-26-33 | mitigate | closed | AnalyzerForm.fmr.browser.test.ts covers inputs unchanged; FmrBenchmark is props-only |
| T-26-34 | mitigate | closed | AnalyzerForm.svelte imports only `../data/investor-port` (line 19), no `#lib/data`; eslint-rules.test.ts:151 rejects features/shared importing hud/load.ts |
| T-26-35 | mitigate | closed | scripts/workflow-gate.test.ts:382-391 asserts gate in ci.yml quality job and in fixtures:check |
| T-26-36 | mitigate | closed | figures/names unchanged (renderFmr); join labelled as site's work in notice (gen-hud-fmr.mjs:48); data-coverage page; routes banned-terms gate |
| T-26-37 | accept | closed | accepted in 26-11-PLAN (by requirement DATA-09); dates documented docs/HUD-FMR-REFRESH.md:5,11-14 |
| T-26-38 | mitigate | closed | docs/HUD-FMR-REFRESH.md uses public URLs and local paths only; scripts/hud-fmr-docs.test.ts; no token strings |
| T-26-39 | mitigate | closed | hud-fmr.spec.ts:131-135,214 RentCast call meter assertions |
| T-26-40 | mitigate | closed | load.ts single static URL; hud-fmr.spec.ts comments :33-40 assert one same-origin GET and no external request |
| T-26-41 | mitigate | closed | hud-fmr.spec.ts real-file comparison and sample line without HUD |
| T-26-42 | mitigate | closed | no-verdict regex assertions in hud-fmr.spec.ts / fmr.ssr.test.ts |
| T-26-43 | mitigate | closed | verified directly: lockfile/package.json diff empty, CSP files diff empty (see cross-cutting) |
| T-26-44 | mitigate | closed | banned-terms rules cover the folder (banned-terms-rules.mjs, banned-terms.test.ts); `pnpm banned` not re-run here |
| T-26-45 | mitigate | closed | 0 ten-digit runs, no secrets strings, guard rules in checkFmrFile; `pnpm guard`/`secrets:scan` not re-run here (clean at 26-04) |
| T-26-46 | accept | closed | accepted in 26-13-PLAN (by requirement); dates in docs/HUD-FMR-REFRESH.md |
| T-26-SC (x13, plans 01-13) | accept | closed | no dependency change in phase: lockfile and package.json diffs empty |

## External link attributes
ExternalLink.svelte:9 renders `<a href rel="external">` with no `target`, so links open in the same tab (UI-SPEC); no `window.opener` exposure exists. HUD links: data-coverage/+page.svelte:57 and FmrView.svelte:163 (FMR_NOTE_LINK_HREF = https://www.huduser.gov/portal/datasets/fmr.html, copy.ts:32), both via ExternalLink.

## Observations (not threats)
- xlsx-mini trusts central-directory `usize` only for a pre-check; actual inflate is hard-capped, so a lying header cannot exceed 64 MiB.
- 26-13-SUMMARY.md absent: phase-gate evidence for the final gate chain is not yet recorded.
- Accepted risks are recorded in the originating PLAN threat_model blocks and above.

## Unregistered flags
None found in SUMMARY threat flag sections.
