---
phase: 29
slug: fmr-data-v2
status: draft
threats_open: 1
asvs_level: 1
created: 2026-12-25
---

# Phase 29 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Audited against the code at `4f300d4d` (after the nine review-fix commits `f3f79919..4f300d4d`),
not against the plan summaries. `asvs_level` and `block_on` are not configured for this project;
level 1 is the template default.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| downloaded xlsx to parser | Untrusted workbook content (zip bomb, malformed cells) enters the build | HUD workbooks, public federal data, untrusted bytes |
| workbooks to parsers | Untrusted downloaded files read by the generator | Cell text, header names |
| CLI flags to filesystem | Paths come from the owner; outputs are three fixed names in `--out-dir` | File paths |
| generated JSON to committed repo | Real-looking digits (phone, fips) could be committed | Generated `fmr.json`, `safmr.json`, `history.json` |
| real workbooks to committed JSON | Public federal data enters the repo as generated files only | Rents, area names, ZIP lists |
| static file to browser | Served bytes are untrusted until validated | The three JSON files |
| request URL | Must never carry a ZIP, area code or state | Fetch URL |
| core functions to UI (Phase 30) | A wrong state could present a mismatched figure | Lookup result |
| doc and committed files | Recorded digests and numbers must match what is shipped | Refresh document |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation | Status |
|-----------|----------|-----------|-------------|------------|--------|
| T-29-01 | Denial of Service | xlsx-mini caps | mitigate | Caps present: `scripts/lib/xlsx-mini.mjs:9-14` (64 MB entry, 255 columns, 200,000 rows, 2,500,000 cells), enforced at `:63` (declared size), `:67` (inflate `maxOutputLength`), `:127` (column), `:145-146` (rows and cells). Tests assert `/too large/` at `scripts/lib/xlsx-mini.test.ts:142,149,169` and the inflate cap at `:175`. | closed |
| T-29-02 | Tampering | workbook cells | mitigate | Header pins: `scripts/lib/hud-fmr-rules.mjs:68-72` (county, population column by pattern), `:214-217` (Small Area), `:264-265` (prior year, by column name). Cell regexes: fips `:78,273`, rents `:80-83,228,277-279`, ZIP `:223`. 90/110 derivation refusal `:231-236`. Figure agreement `:439-441` and `:594-596`. Census geoid patterns `scripts/gen-hud-fmr.mjs:90,221,227`. Note: area code and area name are only required to be non-empty; they are written as JSON text and pass the text rules of T-29-03. | closed |
| T-29-03 | Information Disclosure | rendered files | mitigate | `openFile` (`hud-fmr-rules.mjs:320-322`) applies the 10-digit-run rule and `findProblems` and is called by all three checkers (`:504`, `:661`, `:842`). Lists are rendered one comma-separated JSON list per line (`:317`, `:479-480`, `:635-637`, `:828-830`). `scripts/lib/real-data-rules.mjs` has no change in the phase (empty diff from `00bf9a7e~1`), so the phone rule is not weakened. Tests `hud-fmr-rules.test.ts:804-815,977`. | closed |
| T-29-04 | Repudiation | stale or mixed-year data | mitigate | `staleness` `hud-fmr-rules.mjs:50-58`; `freshness` `:366-380`, called for each file at `:574`, `:694`, `:883`; same-fiscal-year rule in `checkDataDir` `:954-958`. Tests `gen-hud-fmr.test.ts:674,697,719`. | closed |
| T-29-05 | Tampering | past figure shown for a different area | mitigate | Bootstrap: code, name and county/town set must all be equal or the year is five zeros, `hud-fmr-rules.mjs:736-743`. Roll: code, name and ZIP set equality or five zeros, `:798-803`. Test `hud-fmr-rules.test.ts:1035`. | closed |
| T-29-06 | Tampering | partial refresh | mitigate | Full set checked in memory before any write `gen-hud-fmr.mjs:324-336`; staged `.tmp`, re-check of what was read back, rename with `.bak`, per-file restore `:105-159`; files on disk checked before a roll `:300-309`. `--check` same-year `hud-fmr-rules.mjs:954-958` and alignment `:965-982`. Tests `gen-hud-fmr.test.ts:370,495,512,526,719,728`. | closed |
| T-29-07 | Tampering | path from workbook data | mitigate | Output names are the constant list `gen-hud-fmr.mjs:99,324-328`, joined to the CLI `--out-dir` only (`:107-111`, `:203`). Every `fs` call in the generator takes a CLI path or a fixed name; the rules module imports no `fs` (`hud-fmr-rules.mjs:7-8`). Workbook values reach file content only. | closed |
| T-29-08 | Denial of Service | oversize or stale bundled data | mitigate | `checkDataDir` `hud-fmr-rules.mjs:913-934` (unlisted, per-file limit, total limit), staleness through the checkers `:944`, missing file `:940`. Called by `--check` at `gen-hud-fmr.mjs:386`, which runs in `fixtures:check` and `verify` (`package.json:29,45`). Tests `gen-hud-fmr.test.ts:684,697,706,747`. | closed |
| T-29-09 | Information Disclosure | digits in output | mitigate | The three rendered texts go through `checkDataDir` (so `openFile`) before `writeSet` at `gen-hud-fmr.mjs:329-337`, and again on the temp files at `:117-119`. | closed |
| T-29-10 | Information Disclosure | committed data | mitigate | Generator refusals as T-29-09. Run at audit: `grep -c -E "[0-9]{10,}"` gives 0 for each of the three committed files; `node scripts/guard-real-data.mjs --all` passed (2,617 files). Tests `gen-hud-fmr.test.ts:342,602`. | closed |
| T-29-11 | Tampering | lookup picks wrong area | mitigate | Present: HUD ZIP table only (`packages/core/src/markets/fmr.ts:175-177`); `spans` carries no figure (`:176`); a Small Area file of another fiscal year is never read (`:175`). **Not present as declared:** a fiscal-year mismatch does not yield `not-on-file` when `fmr.json` resolves the ZIP. See Open Threats. | open |
| T-29-12 | Repudiation | past figure for a different area | mitigate | `historyRows` `fmr.ts:207-220`: no rows for a history of another fiscal year (`:212`), a tuple with any zero is `null` (`:218`). Tests `fmr.test.ts:303-320`. | closed |
| T-29-13 | Tampering | poisoned or stale cached file | mitigate | zod schemas with `schema` and `version` literals: `apps/web/src/lib/data/hud/load.ts:26-45`, `loadSafmr.ts:10-17`, `loadHistory.ts:9-16`. Range and shape checks: `load.ts:14-22,50,55,59`, `loadSafmr.ts:22-34`, `loadHistory.ts:21-31`. Decode throws on the first defect, so nothing partial is returned. Version 1 rejected: `load.test.ts:113`. Failure gives `null` for the two new files (`loadSafmr.ts:52-55`, `loadHistory.ts:49-52`); `loadHudFmr` rejects and clears its memo (`load.ts:80-83`), as before this phase. | closed |
| T-29-14 | Information Disclosure | ZIP in URL | mitigate | Constant URLs: `load.ts:74`, `loadSafmr.ts:46`, `loadHistory.ts:43`; the loaders take no ZIP, area or state argument. Exact-string unit assertions: `load.test.ts:34`, `loadSafmr.test.ts:58`, `loadHistory.test.ts:54`. The e2e does not assert this; see the note below. | closed |
| T-29-15 | Denial of Service | precache bloat | mitigate | Directory filter `apps/web/src/lib/precache-filter.ts:11`, used by the service worker (`src/service-worker/index.ts:21,32`). Tests for all three files: `precache-filter.test.ts:16-23`, `scripts/service-worker-guard.test.ts:92-94`. | closed |
| T-29-16 | Information Disclosure | new network host | mitigate | `apps/web/src/lib/csp-policy.js` is not among the files changed since `00bf9a7e~1` (last change `d7a6d924`, phase 10). No added line in `apps/web/src` or `packages/core/src` holds an `http(s)://` URL. The loaders use `asset()`, same origin. | closed |
| T-29-17 | Repudiation | doc drift from generator | mitigate | `scripts/hud-fmr-docs.test.ts:17-38` (flags against the generator source), `:40-42` (Census URLs from the generator), `:60-66` (limits and sizes), `:68-83` (a sha256 per input). Limits and sizes are literals in the test; at audit they equal `DATA_LIMITS`/`TOTAL_LIMIT` (`hud-fmr-rules.mjs:892-897`) and the `--check` output (88,383 / 171,133 / 102,994 / 362,510). The digest test proves a 64-hex value is recorded per row, not that it is the right one. | closed |
| T-29-18 | Information Disclosure | workbooks or secrets committed | mitigate | `git ls-files` lists no `hud-source`, `.xlsx`, `tab20_zcta` or `.env` path; no commit from `00bf9a7e` to `4f300d4d` touches one; `apps/web/static/data` holds only the three JSON files. The source directory sits outside the repository and was not read. | closed |
| T-29-SC | Tampering | package installs | accept | `git diff --stat 00bf9a7e~1..HEAD -- '*package.json' pnpm-lock.yaml pnpm-workspace.yaml .npmrc` is empty. Logged below. | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

### Open Threats

**T-29-11: a Small Area file of another fiscal year gives the metro figure, not `not-on-file`.**

- Declared mitigation: "fiscal-year mismatch yields not-on-file".
- Code: `packages/core/src/markets/fmr.ts:175` skips a Small Area file whose year differs from
  `fmr.json`. Line `:192` returns `not-on-file` only when the file is absent (`!safmr`). A
  present file of the wrong year falls through to `:193` and returns `metro-fmr-only` with the
  metro figure. `fmr.test.ts:283` pins that result.
- Effect: for a ZIP that needs the Small Area file, or one HUD lists under several areas, the
  answer is the metro figure during a mismatch. This is the same outcome review finding WR-02
  removed for a missing file. The figure is the right metro area's own figure for the `fmr.json`
  year; no figure of another year or another area is returned.
- Reach: `--check` refuses committed files of different years, so a mismatch needs a cached old
  `safmr.json` beside a new `fmr.json`. No app code calls `lookupSmallArea` yet (Phase 30 is the
  first caller).
- To close: either treat a wrong-year file like a missing one at `fmr.ts:192`, or record the
  fall-through as an accepted risk in the log below. The plan's own behaviour line
  (`29-03-PLAN.md:61`, "not-on-file for the safmr branch") describes the fall-through, so the
  register wording and the plan text disagree; the owner should say which one stands.

### Note on T-29-14 (what the e2e proves)

`apps/web/tests/e2e/hud-fmr.spec.ts` counts requests whose URL contains the substring
`hud-fmr/fmr.json` (`:40`, helper `tests/e2e/helpers/ai-mocks.ts:306-316`) and asserts the count
and that no external request was made (`:216,293,357,564`). It does not compare the URL with the
fixed path, so a request such as `fmr.json?zip=30301` would still count as one and pass. It has no
coverage of `safmr.json` or `history.json`, which nothing in the app fetches until Phase 30. The
"e2e no-ZIP assertion" named in the plan therefore does not exist as an assertion. The threat is
closed on the constant URLs in the three loaders and the exact-string unit assertions alone.
Review finding IN-04 asks Phase 30 to assert the exact URL with an empty query string.

### Unregistered Flags

None. The Threat Flags sections of 29-01 to 29-04 SUMMARY say "None". 29-05-SUMMARY.md has no
Threat Flags section.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-29-01 | T-29-SC | No package was installed, removed or re-pinned in this phase: no `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` or `.npmrc` change between `00bf9a7e~1` and `4f300d4d`. The supply-chain surface is the one already audited by `pnpm audit:deps`. | Plan-time threat register (29-01 to 29-05 PLAN) | 2026-12-25 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-25 | 19 | 18 | 1 | phase security audit |

Run at audit (read-only): `node scripts/gen-hud-fmr.mjs --check` (exit 0), `node
scripts/guard-real-data.mjs --all` (passed), the 10-digit grep on the three data files, the git
diffs and listings cited above, and `pnpm vitest run` on the eleven phase test files (448 tests
passed). Not run: any build, Playwright, `pnpm verify`.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [ ] `threats_open: 0` confirmed
- [ ] `status: verified` set in frontmatter

**Approval:** pending
