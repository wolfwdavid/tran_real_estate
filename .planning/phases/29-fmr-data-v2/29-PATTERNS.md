# Phase 29: FMR Data v2 - Pattern Map

**Mapped:** 2026-12-24
**Files analyzed:** 22 new/modified
**Analogs found:** 22 / 22 (every new file extends or mirrors an existing Phase 26 file; no file lacks an analog)

All paths relative to the repo root `C:\Users\Mkaru\Documents\Hello_World\hugginface_profile\Websites\Tran\tran_real_estate`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `scripts/gen-hud-fmr.mjs` (modify: 3-file staged generate + set `--check` + size gate) | CLI/build tool | batch + file-I/O | itself (Phase 26 single-file version) | exact (extend) |
| `scripts/lib/hud-fmr-rules.mjs` (modify: v2 renderers/checkers, prior-year parser, history roll, `DATA_LIMITS`) | utility (pure rules) | transform | itself (`buildFmrObject`, `renderFmr`, `checkFmrFile`, `staleness`) | exact (extend) |
| `scripts/lib/xlsx-mini.mjs` (modify: raise `MAX_ROWS`/`MAX_CELLS`) | utility | file-I/O | itself, lines 12-13, 144 | exact |
| `scripts/lib/xlsx-mini.test.ts` (modify) | test | file-I/O | itself, lines 142-167 | exact |
| `scripts/lib/hud-fmr-rules.test.ts` (modify) | test | transform | itself | exact |
| `scripts/gen-hud-fmr.test.ts` (modify: SAFMR + prior-year fixtures, staging/rollback, planted gate failures) | test (spawned CLI) | file-I/O | itself (`setup`, `inputs`, `checkText`, `planted`) | exact |
| `scripts/hud-fmr-docs.test.ts` (modify) | test (text oracle) | file-I/O | itself | exact |
| `docs/HUD-FMR-REFRESH.md` (rewrite for 3 files) | docs | n/a | itself (107 lines, pinned by the docs test) | exact |
| `apps/web/static/data/hud-fmr/fmr.json` (regenerate v2) | data | batch output | committed v1 file | exact |
| `apps/web/static/data/hud-fmr/safmr.json` (new) | data | batch output | `fmr.json` (same dir, same guard) | role-match |
| `apps/web/static/data/hud-fmr/history.json` (new) | data | batch output | `fmr.json` | role-match |
| `packages/core/src/markets/fmr.ts` (modify: `noSmall?`, `SafmrData`, `HistoryData`, `lookupSmallArea`, `needsSafmr`, `historyRows`) | service (pure) | request-response (lookup) | itself: `lookupFmr` lines 101-120 | exact |
| `packages/core/src/markets/fmr.test.ts` (modify) | test | request-response | itself (`DATA` fixture lines 14-26) | exact |
| `packages/core/src/markets/index.ts` (barrel, no change expected: `export * from './fmr.js'`) | config | n/a | line 5 | exact |
| `apps/web/src/lib/data/hud/load.ts` (modify: v2 zod schema + expand to `FmrData`) | service (loader) | request-response (fetch) | itself | exact |
| `apps/web/src/lib/data/hud/loadSafmr.ts` (new) | service (loader) | request-response (fetch) | `load.ts` | exact |
| `apps/web/src/lib/data/hud/loadHistory.ts` (new) | service (loader) | request-response (fetch) | `load.ts` | exact |
| `apps/web/src/lib/data/hud/load.test.ts` (modify) + `loadSafmr.test.ts`, `loadHistory.test.ts` (new) | test | request-response | `load.test.ts` | exact |
| `apps/web/src/lib/data/index.ts` (add exports) | config (barrel) | n/a | line 42 | exact |
| `apps/web/src/lib/precache-filter.test.ts` + `scripts/service-worker-guard.test.ts` (add rows) | test | n/a | lines 16-17 / 92 | exact |
| `apps/web/tests/e2e/hud-fmr.spec.ts` (`STUB_FILE` to v2 wire shape) | test (e2e) | request-response | itself | exact |
| `scripts/assert-budget.mjs` (optional `dataFileErrors(dir)`) | utility | batch | `payloadChunkErrors(root)` lines 313-322; gzip level 9 at lines 60, 174 | role-match |

Unchanged on purpose (RESEARCH): `FmrBenchmark.svelte`, `FmrView.svelte`, `copy.ts`, `fixtures/fmr.json`, `sample.ts`, `precache-filter.ts` (the `/hud-fmr/` dir filter already covers the new files), `package.json` scripts, `ci.yml`.

## Pattern Assignments

### `scripts/lib/hud-fmr-rules.mjs` (utility, transform) - extend in place

**Analog:** itself. Keep the header contract: pure, no I/O, no clock, `now` injected (lines 1-6).

**Imports** (line 7):
```js
import { SAMPLE_ZIP3, findProblems } from './real-data-rules.mjs';
```

**Staleness rule to reuse for all three files, no second date rule** (lines 36-57):
```js
export const federalFiscalYear = (d) => d.getUTCFullYear() + (d.getUTCMonth() >= 9 ? 1 : 0);
export function staleness(fileFy, now) {
	const cur = federalFiscalYear(now);
	if (fileFy > cur + 1) return { ok: false, reason: 'future' };
	if (fileFy >= cur) return { ok: true };
	const graceEnd = Date.UTC(cur - 1, 9, 1) + GRACE_DAYS * DAY_MS;
	return fileFy === cur - 1 && now.getTime() < graceEnd
		? { ok: true, warn: 'refresh due', deadline: isoDay(graceEnd) }
		: { ok: false, reason: 'stale' };
}
```

**Current-year strict header (keep as is, D-19). Prior years need a NEW name-based parser** (strict version, lines 14-29, 64-90). Header pin is `pop2024`, so every prior year hard-fails today. New prior-year parser pattern, from RESEARCH Code Examples:
```js
const need = ['hud_area_code', 'hud_area_name', 'fmr_0', 'fmr_1', 'fmr_2', 'fmr_3', 'fmr_4'];
const at = Object.fromEntries(need.map((n) => [n, header.indexOf(n)]));
if (Object.values(at).some((i) => i < 0)) throw new Error(`FY${fy}: missing column ...`); // caller drops the year, prints why (D-13)
```
Copy the per-row validation from `parseWorkbook` lines 69-89 (rent regex `/^[1-9]\d*$/`, skip all-empty rows, throw with `workbook row N:` prefix). For SAFMR, collapse header whitespace first: `rows[0].map((h) => h.replace(/\s+/g, ' ').trim())` then pin the 18 names; ZIP col 0, code 1, name 2, figure for bedroom b at `3 + 3*b`.

**Builder/renderer pair** (lines 189-250): `buildFmrObject` returns an object, `renderFmr` returns stable text (sorted, trailing newline, "never run through Prettier"). Mirror this split for `buildSafmrObject`/`renderSafmr` and `buildHistoryObject`/`renderHistory`. For v2, `renderFmr` becomes one area row per line (`[code,name,r0..r4]`), `zips` and `spanZips` as comma-separated delta lists, `zipArea` index list, `noSmall` index list, `version: 2`. Lists must stay comma-separated JSON numbers (D-27: no joined digit strings, the PHONE rule would fire).

**Existing conflict rule to keep** (lines 199-206):
```js
const prev = byCode.get(r.areaCode);
if (prev && (prev.name !== r.areaName || prev.rent.join() !== r.rent.join())) {
	throw new Error(`HUD area ${r.areaCode} has conflicting names or rents across rows`);
}
```
SAFMR variant (Pitfall 3): repeated ZIPs are NOT duplicates; refuse only when rows of one ZIP carry different figures, or when `90%`/`110%` columns differ from `Math.round(0.9x)`/`Math.round(1.1x)`.

**Checker pattern (twin of the web parser)** (lines 261-356). Structure to copy for `checkSafmrFile` and `checkHistoryFile`: collect `problems[]`, raw-text rules first, then `findProblems(PATH, text)`, then JSON.parse with early return, then schema/version/shape checks, then `source.workbook` FY-in-name check, then `staleness(fy, now)`:
```js
if (/\d{10,}/.test(text)) problems.push('file holds a run of 10 or more digits (fips?)');
problems.push(...findProblems(FMR_FILE_PATH, text));
...
if (d.schema !== 'tran-hud-fmr') problems.push('schema is not "tran-hud-fmr"');
if (d.version !== 1) problems.push('version is not 1');   // becomes 2 for fmr.json
...
if (fy !== null) {
	const s = staleness(fy, now);
	if (!s.ok) { problems.push(s.reason === 'stale' ? `FY${fy} data is stale: refresh it (docs/HUD-FMR-REFRESH.md)` : `FY${fy} is more than one year ahead of ${isoDay(now.getTime())}`); }
	else if (s.warn) warning = `FY${federalFiscalYear(now)} is in effect and the file is FY${fy}; refresh before ${s.deadline}, when this check starts failing`;
}
```
Return shape `{ problems, warning, fiscalYear }`. New file-set functions to add here (pure): `DATA_LIMITS = { 'hud-fmr/fmr.json': 100_000, 'hud-fmr/safmr.json': 400_000, 'hud-fmr/history.json': 120_000 }`, `TOTAL_LIMIT = 450_000` (D-26), `checkDataDir(files, now)` returning unlisted / over-size / over-total / per-file / same-FY / alignment problems. Use `gzipSync(buf, { level: 9 })` to match `assert-budget.mjs`; comment that 1 KB = 1,000 bytes.

**Twin-validator comment to preserve** (line 285): "Same gate as parseHudFmr in apps/web/src/lib/data/hud/load.ts: a file it rejects must fail here." Add the same pair for safmr and history, plus a test parsing the committed real files with both.

---

### `scripts/gen-hud-fmr.mjs` (CLI, batch + file-I/O) - extend in place

**Analog:** itself.

**Imports** (lines 16-32): `node:crypto`, `node:fs`, `node:path`, `node:url`, `node:util parseArgs`, then rules module, `findProblems`, `readXlsxRows`. Add `gzipSync` from `node:zlib`, `renameSync`/`readdirSync`/`unlinkSync`/`statSync` from `node:fs`.

**CLI/arg pattern** (lines 194-224): `parseArgs({ strict: true, options })`, usage on error returns 2, `--now` validated returns 2, `main(argv)` returns exit code, guard `import.meta.url === pathToFileURL(process.argv[1]).href`. Add options: `'safmr-xlsx'`, `'out-dir'` (replaces `--out`), `'history-xlsx'` (`multiple: true`, bootstrap only), `'data-dir'` (for `--check`; Pitfall 8, planted failures go in a temp copy).

**Input validation order to extend** (lines 75-96): require flags else print USAGE return 2; `--fy` must equal `FYyy` in the workbook name (apply the same rule to `FY27_safmrs.xlsx`); `existsSync` each input; read buffers once.

**Refusal + write flow** (lines 129-170):
```js
const coverage = coverageProblems(stats);
if (coverage.length) { for (const p of coverage) console.error(`refusing to write: ${p}`); return 1; }
...
// A just-generated file is judged on its own integrity (now = its effective date), not the wall clock.
const checked = checkFmrFile(text, new Date(`${effective}T00:00:00Z`));
const problems = [...checked.problems, ...findProblems(FMR_FILE_PATH, text)];
if (problems.length) { for (const p of problems) console.error(`refusing to write: ${p}`); return 1; }
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, text);
```
Extend: build all three texts in memory, run the full set check with `now` = effective date, and only then stage: write `*.tmp` into the destination dir, re-check, rename old to `*.bak`, rename temps into place, delete backups, roll back on any rename failure (D-04, Pitfall 7). Nothing is written when any rule fails.

**Digest printing pattern to extend** (lines 166-169, `sha256` line 72): print workbook, SAFMR workbook, both Census files, with `basename`. Also print per-year D-12/D-23 gap counts and D-13 "year X omitted: reason".

**`--check` pattern** (lines 173-192): resolves file, existence check, `checkFmrFile`, prints `HUD FMR file problem: ...` per problem plus the refresh hint, warning on stderr, OK line on stdout. Extend to walk `--data-dir` (default `apps/web/static/data`), report per file (one bad file must not hide the others), exit 1 on any problem. Existing tests match `/HUD FMR file OK: FY2027, N areas, N ZIPs/` and `/warning: FY2028 is in effect.../`; keep those message shapes (or update the tests in the same plan).

**Notice text** (lines 47-48) keeps the non-endorsement sentence; reuse `noticeFor(fy)` for safmr and history `notice`.

---

### `scripts/lib/xlsx-mini.mjs` + test (utility, file-I/O)

**Analog:** itself.
```js
const MAX_ROWS = 100_000;      // line 12 -> about 200_000
const MAX_CELLS = 1_000_000;   // line 13 -> about 2_500_000
...
if (rows.push(cells) > MAX_ROWS || total > MAX_CELLS) throw new Error('xlsx sheet is too large');  // line 144
```
Tests at `xlsx-mini.test.ts` lines 142-167 assert `/too large/`. Raise the numbers, then re-aim the oversize-fixture tests so they still exceed the new caps (they must still throw). Raise, do not remove (zip-bomb defense, Security Domain).

---

### `scripts/gen-hud-fmr.test.ts` (test, spawned CLI)

**Analog:** itself.

**Fixture builders to copy** (lines 17-24, 31-110): `cli(args)` spawns `process.execPath scripts/gen-hud-fmr.mjs` with `cwd: repoRoot`; `wrow(...)` builds a 14-column county row; `inputs(opts)` builds invented areas `G1`, `G2`, `NE-xx`, sample-prefix ZIP `74201`, unresolved ZIPs; `setup(opts, fy, workbook)` writes xlsx via `makeXlsx(rows)` plus the two Census text files into `join(root, 'case-N')` and returns `{ dir, out, args }`.
```js
writeFileSync(join(dir, workbook), makeXlsx(i.rows));
```
Add parallel helpers `safmrRows()` (18 columns, header cells containing `\n`, about 8 invented ZIPs per RESEARCH "Invented workbook fixtures") and `priorYearRows(fy, variant)` (FY23 with the real reordered header; one unreadable year missing `fmr_3`). No committed binaries, no real data; names like `Area one`, ZIPs `30001`.

**Planted-failure pattern** (lines 120-136, 274-337):
```js
function checkText(text, now) { const file = join(root, `plant-${n++}.json`); writeFileSync(file, text); return cli(['--check', '--file', file, '--now', now]); }
const planted = (fn) => { const o = JSON.parse(fy27Text); fn(o); return JSON.stringify(o, null, 2) + '\n'; };
...
const r = checkText(planted((o) => (o.zips['74201'] = 0)), '2027-01-15');
expect(r.code).toBe(1);
expect(r.err).toMatch(/sample-prefix ZIP 74201/);
```
For D-10 use a temp copy of the whole data dir passed as `--data-dir`: plant an oversize `safmr.json` (valid JSON with an incompressible hex string) -> exit 1 naming file and both sizes; remove -> exit 0. Plant stale `history.json` (`fiscalYear` two behind, with `--now`) -> red then green. Plant `extra.json` -> "unlisted". Plant mixed fiscal years -> red. Never plant in the real dir; never read the real clock.

**Spawn-time warning**: tests in `gen-hud-fmr.test.ts` are listed as a heavy serial lane in `tooling/vitest/lanes.ts`; keep fixtures tiny.

---

### `scripts/lib/hud-fmr-rules.test.ts` (test, transform)

**Analog:** itself. Conventions (lines 1-40): injected `at(y,m,d)` date helper with ISO `toString`, synthetic tables only, parity check against core (`federalFiscalYear`, `SAMPLE_ZIP3` imported from `../../packages/core/src/markets/fmr.ts`), `makeXlsx` + `readXlsxRows` round trip. Add: prior-year parse by name (FY23 reorder), D-12 gap on code or name difference, D-23 county/town-set difference, D-13 unreadable year omitted, history roll (drop oldest, append, identity reset), SAFMR figure-disagreement refusal, 90/110 derivation refusal, `checkDataDir` cases, twin parity with the web parsers.

---

### `scripts/hud-fmr-docs.test.ts` + `docs/HUD-FMR-REFRESH.md` (text oracle + docs)

**Analog:** itself. Oracle conventions (lines 9-14): `read()` normalises CRLF; `FLAT` collapses whitespace for re-wrapped prose; `GENERATOR` is the source text.
```js
for (const flag of ['--xlsx', '--zcta-county', '--zcta-cousub', '--fy']) {
	expect(DOC, flag).toContain(flag);
	expect(GENERATOR, flag).toContain(flag);
}
test('every --flag the doc mentions exists in the generator source', ...)  // lines 26-30
const row = DOC.split('\n').find((l) => l.startsWith('|') && l.includes(name));
expect(row, name).toMatch(/`[0-9a-f]{64}`/);                                  // lines 54-56
```
Extend: add `--safmr-xlsx` (and `--out-dir`) to the flag list; add `FY27_safmrs.xlsx` and the four prior-year workbook names to the digest-row loop (D-03); pin the limits table and the recorded before/after sizes (156,007 -> 88,444 gzip default; 152,312 -> 87,901 level 9) and the measured `safmr.json` figure and the "every ZIP shipped" choice (D-07/D-21). Keep the existing pins (`2027-11-29`, `2027-11-30`, `65 percent`, fips sentence, "huduser.gov blocks scripted requests", "in a normal browser"). The `--check`-scope sentences (lines 43-46) must be reworded in the doc AND the test together if the scope changes (now: three files plus the size gate). Do not run Prettier on the data files (`.prettierignore` lists `apps/web/static/data/hud-fmr/`).

---

### `packages/core/src/markets/fmr.ts` (service/pure, lookup)

**Analog:** itself, `lookupFmr` (lines 101-120) and types (lines 15-45).

**Core pattern to copy** (type-guard helper, `Object.hasOwn`, never guess):
```ts
const isRent = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;

export function lookupFmr(data: FmrData | null, zip: string, column: FmrColumn): FmrLookup {
	if (!data) return { kind: 'unknown' };
	if (Object.hasOwn(data.zips, zip)) {
		const area = data.areas[data.zips[zip]];
		const rent = area?.rent.length === 5 ? area.rent[column] : undefined;
		if (!area || !isRent(rent)) return { kind: 'unknown' };
		return { kind: 'area', fiscalYear: data.fiscalYear, areaCode: area.code, areaName: area.name, bedrooms: column, rentDollars: rent };
	}
	return data.spanZips.includes(zip) ? { kind: 'spans' } : { kind: 'unknown' };
}
```
New types follow the discriminated-union style of `FmrLookup` (line 35): `SmallAreaLookup` with `kind: 'safmr' | 'metro-fmr-only' | 'spans' | 'not-on-file'`, carrying `fiscalYear` into every figure result. `FmrData` gains `noSmall?: readonly number[]` (optional, default `[]`) so `sampleFmrData` (lines 128-137) and every existing test builder keep compiling. Decision table is RESEARCH Pattern 2 (order: multi-area `spans` first, then `safmr`, then `metro-fmr-only`, else `not-on-file`; `null` data -> `not-on-file`). `needsSafmr(fmr, zip)` false only when `fmr.zips[zip]` indexes into `noSmall`. `historyRows(history, areaCode)` maps the stored all-zero tuple to `null` (a gap), rejects partial-zero tuples.

**Constraints:** core stays pure (no DOM, no clock, no user-facing strings; header comment lines 1-6), imports use `.js` suffixes (`from './watched-zips.js'`, line 7). Barrel `index.ts` line 5 `export * from './fmr.js'` already exports anything new.

---

### `packages/core/src/markets/fmr.test.ts` (test)

**Analog:** itself. Import list and `DATA` fixture (lines 1-26): vitest `describe/expect/it`, inline `FmrData` constant with invented `A1/B2/C3` areas and `'74103'`-style sample ZIPs, `it.each` tables. Add `SAFMR`/`HISTORY` constants of the same style and cover four states, `needsSafmr`, `historyRows` gaps, null data.

---

### `apps/web/src/lib/data/hud/load.ts` (loader, modify)

**Analog:** itself. Keep the in-memory `FmrData` shape; change only the wire format (RESEARCH Pattern 1).

**Imports** (lines 4-6):
```ts
import { asset } from '$app/paths';
import * as z from 'zod/mini';
import type { FmrData } from '@tran/core/markets';
```
**Schema + validation pattern** (lines 10-35): `zip5`/`rentDollars` helpers, `z.object({ schema: z.literal('tran-hud-fmr'), version: z.literal(1), ... })`, then `parseHudFmr(raw)` does `schema.parse(raw)`, cross-checks index ranges, returns the typed object. For v2: `version: z.literal(2)`, zod arrays for the rows/deltas, decode ZIPs with `String((acc += d)).padStart(5, '0')`, then run the existing range check. Keep rejecting v1 via the literal.

**Memo + fetch pattern** (lines 37-56), copy verbatim into `loadSafmr.ts` and `loadHistory.ts` with the constant URL:
```ts
let memo: Promise<FmrData> | null = null;
export function loadHudFmr(fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<FmrData> {
	memo ??= fetchFn(asset('data/hud-fmr/fmr.json'))
		.then((r) => { if (!r.ok) throw new Error(`HUD FMR file: HTTP ${r.status}`); return r.json() as Promise<unknown>; })
		.then(parseHudFmr)
		.catch((e: unknown) => { memo = null; throw e; });
	return memo;
}
export function resetHudFmrMemo(): void { memo = null; }
```
Deviation for the new loaders (CONTEXT discretion, RESEARCH Pattern 3): resolve `null` on any HTTP/parse/network failure (still clear the memo so a later call retries) rather than throwing. `fetch` is lint-allowed only in `apps/web/src/lib/data/hud/`, so the new loaders must live there. URL is a literal constant (`data/hud-fmr/safmr.json`, `data/hud-fmr/history.json`): no ZIP/area in any URL (DATA-13). Export from `apps/web/src/lib/data/index.ts` next to line 42: `export { loadHudFmr, type HudFmr } from './hud/load';`. Do not import them from any route module (stays out of the 60 KB route budget).

---

### `apps/web/src/lib/data/hud/load.test.ts` and new `loadSafmr.test.ts`, `loadHistory.test.ts` (test)

**Analog:** `load.test.ts`.

**Fake-fetch helper and URL assertion** (lines 8-37):
```ts
function fakeFetch(body: unknown, status = 200) {
	return vi.fn<(...args: [string | URL | Request, RequestInit?]) => Promise<Response>>(
		async () => new Response(JSON.stringify(body), { status }));
}
const asFetch = (f: unknown) => f as typeof fetch;
afterEach(() => resetHudFmrMemo());
...
expect(f.mock.calls[0]![0]).toBe('/data/hud-fmr/fmr.json');
```
Reuse the structure: one-fetch memo, retry after failure, HTTP 404, malformed file, import calls no fetch; the `test.each(cases)` mutation table (lines 86-103) for schema rejection; and the committed-file test (lines 117-127) reading `../../../../static/data/hud-fmr/*.json` and asserting counts. Required edits in `load.test.ts`: the "wrong version" mutation (line 98) uses `version = 2`, which becomes the VALID version, so flip it (`1` or `3`) and rewrite `good()` (lines 8-18) to the v2 wire shape. New loader tests assert failures resolve `null` (not reject) and the exact constant URLs. Add a real-file round trip (decode equals source rows).

---

### `apps/web/src/lib/precache-filter.test.ts` + `scripts/service-worker-guard.test.ts`

**Analog:** itself. Add rows next to `isPrecacheable('data/hud-fmr/fmr.json')` (lines 16-17) and `{ path: 'data/hud-fmr/fmr.json' }` (line 92) for `safmr.json` and `history.json`. `precache-filter.ts` itself needs no logic change (line 12 `!/(^|[\\/])hud-fmr[\\/]/.test(path)` already excludes the whole dir); only update its size comment (line 5, "about 800 KB raw (about 154 KB gzipped)").

---

### `scripts/assert-budget.mjs` (optional `dataFileErrors(dir)`)

**Analog:** `payloadChunkErrors(root)` (lines 313-322) returns an `errors[]` list that the CLI aggregates (line 360: `errors.push(...payloadChunkErrors(dir))`), and gzip level 9 sizing (`gzipSync(readFileSync(f), { level: 9 })`, lines 60, 174). Add `dataFileErrors(dir)` checking the BUILT `<dir>/data/**` against the limits imported from `hud-fmr-rules.mjs`. Optional; `--check` alone satisfies DATA-14.

---

### `apps/web/tests/e2e/hud-fmr.spec.ts`

**Analog:** itself. Only `STUB_FILE` changes to the v2 wire shape; the "one `fmr.json` GET, no ZIP in any URL" assertions stay. Also update `AnalyzerFmrHarness` data builders only if they construct wire JSON (they construct `FmrData`, which does not change).

---

## Shared Patterns

### Staleness and freshness (one rule for all three files)
**Source:** `scripts/lib/hud-fmr-rules.mjs` lines 36-57 (`federalFiscalYear`, `staleness`). Apply to every file in `checkSafmrFile`, `checkHistoryFile`, `checkFmrFile`. Same-FY rule (D-09) is new: compare the three `fiscalYear` values and `history.years` ends at that year.

### Real-data guard and digit-run rule
**Source:** `hud-fmr-rules.mjs` lines 270-271 and `findProblems` from `real-data-rules.mjs`. Apply to all three renderers/checkers. All ZIP lists are comma-separated JSON numbers (D-27); no joined digit strings, no space-separated digit text.
```js
if (/\d{10,}/.test(text)) problems.push('file holds a run of 10 or more digits (fips?)');
problems.push(...findProblems(FMR_FILE_PATH, text));
```

### Twin validators (script and web must agree)
**Source:** comment at `hud-fmr-rules.mjs` line 285 and `load.ts` `parseHudFmr`. Apply to fmr, safmr, history. Add a test parsing each committed real file with both.

### Injected clock
**Source:** `gen-hud-fmr.mjs` lines 218-223 (`--now` parsed, exit 2 on invalid) and tests' `at()` helper. No Vitest test reads the real clock; the date rule lives only in `--check`.

### Mutation-proven guards
**Source:** `gen-hud-fmr.test.ts` `planted()` / `checkText()` (lines 274-337). Every new guard gets a planted failure test: red, then removal, then green. Plant only in temp dirs (`--data-dir`, `--out-dir`).

### Fetch only in `lib/data/hud`, fixed URLs via `asset()`
**Source:** `load.ts` line 41. Apply to `loadSafmr.ts`, `loadHistory.ts`.

### Generator refusals (keep)
**Source:** `gen-hud-fmr.mjs` lines 129-133 and `coverageProblems` (rules lines 170-183): below 65 percent ZIP match or zero matches in a New England state refuses, nothing written (D-19).

## No Analog Found

None. Closest to "new" with no direct precedent (use RESEARCH.md patterns for the logic, the analogs above for style):

| Piece | Reason |
|---|---|
| Cross-file staged write with `.bak` rollback in `gen-hud-fmr.mjs` | Phase 26 writes a single file with `writeFileSync`; design is RESEARCH "Refresh command" steps 1-5 |
| History roll (drop oldest, identity reset against old `fmr.json`) | No prior history data; RESEARCH Pitfall 4 |
| Size/unlisted/total gate (`checkDataDir`) | Nearest style analog is `assert-budget.mjs` gzip level 9 sizing and `payloadChunkErrors`; no existing static-JSON gate |

## Metadata

**Analog search scope:** `scripts/`, `scripts/lib/`, `packages/core/src/markets/`, `apps/web/src/lib/data/hud/`, `apps/web/src/lib/precache-filter*`, `docs/`, `package.json`
**Files read:** hud-fmr-rules.mjs, gen-hud-fmr.mjs, fmr.ts, load.ts, load.test.ts, hud-fmr-docs.test.ts, gen-hud-fmr.test.ts (targeted), plus targeted greps of xlsx-mini, assert-budget, precache-filter, index barrels
**Pattern extraction date:** 2026-12-24
