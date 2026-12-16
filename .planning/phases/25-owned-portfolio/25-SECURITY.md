---
phase: 25-owned-portfolio
audited: 2026-12-16
base_commit: 1d8db441
asvs_level: 1
threats_total: 37
threats_closed: 37
threats_open: 0
---

# Phase 25 Security Audit: Owned portfolio

Method: every `mitigate` threat was traced to code and to the test that exercises it. `accept` threats are in the log below. Paths are under `apps/web/src/lib/features/investor/portfolio/` (written `P/`) unless stated. Only `schema.test.ts` was re-run here (12 of 12 passed). Other cited tests were read, not re-run; builds, Playwright and the full unit suite were not run, so e2e evidence is by reading the spec.

Result: 37 threat IDs (T-25-01 to T-25-37; T-25-SC repeats in all 11 plans and is counted once as `accept`). 32 mitigate and 5 accept, all verified. 0 open.

## Mitigate

| ID | Code | Test |
|----|------|------|
| T-25-01 | `packages/core/src/finance/portfolio.ts:15-16` (MAX_OWNED_UNITS 50, MAX_UNIT_RENT_CENTS 1e8) | `packages/core/src/finance/portfolio.test.ts:337` worst-case rent stays within MAX_CENTS and is finite |
| T-25-02 | `portfolio.ts:112` DSCR only when `payment > 0` | `portfolio.test.ts:137`, `:420` every numeric output finite or null |
| T-25-04 | `P/tables.ts:27-31` registry `schema: portfolioRecordSchema`; `storage/backup.ts:174-178` throws `invalid` on any failing row | `storage/backup.test.ts` vacancy line and negative cents both `expectCode 'invalid'` |
| T-25-05 | `P/schema.ts:68` `lte(MAX_CENTS)`, `:107` unit rent cap, `:128` 1..50 units, `:17-21` length caps, `:129` expenses max 50 | `P/schema.test.ts` (rejects cents above MAX_CENTS, rent above 1e8, 0 and 51 units, over-length name and notes) |
| T-25-06, T-25-15, T-25-20 | `P/schema.ts:45-59` no tenant, contact or income field (header `:3-4`); `P/copy.ts:126` unit label helper "not a person's name"; `P/copy.ts:160` notes helper "Leave out personal details about other people" | `P/copy.test.ts` copy checks; `P/portfolio-form.test.ts:127` data schema accepts the form shape with no extra fields |
| T-25-09 | `P/portfolioRepo.ts:75` `portfolioRecordSchema.parse(rec)` before every put; `:56-66` `pickData` allowlist; create `:98` and update `:124` both go through `save` | `P/portfolioRepo.test.ts` |
| T-25-10 | `P/portfolioRepo.ts:99-101` writes `META.firstRecordAt` in create, once | `P/portfolioRepo.test.ts:91-101` |
| T-25-11, T-25-33 | `P/fixtures/sample-portfolio.ts` synthetic; `package.json` `guard` runs `scripts/guard-real-data.mjs --all` over `git ls-files`, so the fixtures are scanned | `P/fixtures/sample-portfolio.test.ts:12-13,30-43` sample ZIP3 only, no email or phone |
| T-25-12, T-25-30 | `P/owned.ts:6-12` `ownedDealIds` counts only rows with `deletedAt === undefined` | `P/owned.test.ts` (mutation 10 recorded in 25-03-SUMMARY) |
| T-25-13, T-25-16 | no `{@html` anywhere under `P/` or the route (grep, 0 hits in `.svelte`); text interpolation only | `P/copy.test.ts:184` scans every portfolio `.svelte` for `{@html`; `P/cards.ssr.test.ts:158-161` renders `<b>x</b>` and asserts it is escaped; `P/PortfolioPage.ssr.test.ts:25` |
| T-25-14, T-25-18, T-25-31, T-25-37 | all strings from `P/copy.ts` | `P/copy.test.ts` (banned fragments, `checkAdviceLanguage`); `pnpm banned` is a gate (not run here); UAT row 3 still pending |
| T-25-17, T-25-27 | `P/portfolio-view.ts:122-131` `pickVisible` is the only source of rendered rows; sample set built in memory and never passed to the repo (`PortfolioPage.svelte` imports only `listProperties` and friends, no sample write) | `P/portfolio-view.test.ts`; e2e sample versus real rule in `tests/e2e/investor/portfolio.spec.ts` |
| T-25-19 | `P/portfolio-form.ts:162,174,185` `parseMoneyInput` and `parsePercentInput`, caps from `MAX_UNIT_RENT_CENTS`, `MAX_OWNED_UNITS`; repo re-validates (T-25-09) | `P/portfolio-form.test.ts` |
| T-25-21 | `P/copy.ts:160` "never paste API keys"; backstop is the export key scan, `storage/backup.ts:89` `findKeyMaterial` over every registered table (no exemption added for `portfolio`) | `storage/backup.test.ts` export test; key-scan suite in core |
| T-25-22 | `P/portfolio-form.ts:3-4,149-152` price goes only to `atPurchase` and `notices`, value estimate stays blank | `P/portfolio-form.test.ts:146` prefill leaves value null |
| T-25-23 | `P/PropertyDialog.svelte:181` `onInteractOutside` calls `preventDefault` | `P/PropertyDialog.browser.test.ts:67` (browser test, not re-run) |
| T-25-24 | `P/PortfolioPage.svelte:191-196` `from` is used only as the `getDeal(from)` key (`dealsRepo.ts:103` returns null for unknown); unknown id shows `data-from-missing` (`:228-229`). The stored `sourceDealId` is `deal.id` from the DB row (`portfolio-form.ts:149`), never the query value, and the schema checks `uuid` (`schema.ts:134`). Stripped via `replaceState(resolve(...))` (`:120-125`, called at `:197` on miss and after the dialog closes). Value is never rendered | e2e `portfolio.spec.ts:335-342` (URL loses `from=`, reload does not reopen), `:376-377` unknown id shows the not-found line |
| T-25-25 | `lib/analytics/beacon.ts:53` payload is `pathname` and `hostname` only, so no query leaves the page; no console logging or fetch in the portfolio files (grep) | `P/PortfolioPage.ssr.test.ts:25` |
| T-25-26, T-25-32 | `PortfolioPage.svelte` imports no gateway or RentCast client (only `../data/investor-port` for `useModeSource`) | `PortfolioPage.ssr.test.ts:25` source scan; e2e `portfolio.spec.ts:421-440` zero RentCast calls in sample and live mode; mutation 9 in `25-10-SUMMARY.md:55` |
| T-25-29 | `routes/(marketing)/legal/privacy/+page.svelte:40-41` names rents, loan balances, value estimates and lease dates and says they are not sent to Tran | `tests/e2e/privacy-shared-origin.spec.ts` and `marketing.spec.ts` updated in this phase |
| T-25-35 | no figures in `25-HUMAN-UAT.md` (all rows `[pending]`, owner instructed not to paste figures) | `pnpm guard` is in the gate |
| T-25-36 | `git diff 1d8db441 HEAD` touches no `package.json` or `pnpm-lock.yaml`. `storage/db.ts` diff is additions only (v8 block at the end, versions 1 to 7 untouched) | see open item below for `audit:deps` |

CSP: `git diff 1d8db441 HEAD` leaves `app.html`, `svelte.config.js` and the CSP policy unchanged. The only CSP-related change is `scripts/assert-csp.mjs` and its test adding `investor/portfolio/index.html` to `EXPECTED_PAGES`, which makes the build assertion cover the new route (52 pages). The assertion itself was not run here.

D-27: `storage/backup.test.ts` "replace import ... clears the local portfolio (D-27)" and e2e `portfolio.spec.ts:539-553` (preview shows "Changes if you replace").

## Accepted risks log

| ID | Risk | Why accepted |
|----|------|--------------|
| T-25-03 | Information disclosure in the core module | Pure functions, no I/O and no logging (`portfolio.ts`). |
| T-25-07 | Key pasted into notes | The export key scan refuses such a file (`backup.ts:89`); no exemption added. Residual: the key stays in local IndexedDB until the user deletes it. |
| T-25-08, T-25-34 | Replace import wipes the local portfolio | Same behaviour as every table; the import preview warns; D-27 is tested at unit and e2e level. |
| T-25-28 | Deal id in a link | Local random uuid, no PII; analytics sends the path without the query. |
| T-25-SC (x11) | Package installs | None installed in this phase (no `package.json` or lockfile diff against `1d8db441`). |

## Unregistered flags

None. No `## Threat Flags` section exists in any `25-0N-SUMMARY.md`.

## Open items (not phase threats)

### `pnpm audit:deps` fails on GHSA-rfgr-cjwv-66j6 (moderate)

`semver` 7.8.5 is flagged (needs >=7.8.6). The audit reports 9 paths, all of the form `.>typescript-eslint>...>@typescript-eslint/typescript-estree>semver`. `pnpm why semver -r` finds exactly one `semver` version, 7.8.5, reached through three parents: `@typescript-eslint/typescript-estree@8.74.0` (via `typescript-eslint`) and `eslint-plugin-svelte@3.24.1`, both root `devDependencies`, and `svelte-eslint-parser@1.10.1` under `eslint-plugin-svelte`. Every path begins at the root `devDependencies` (`typescript-eslint`, `eslint-plugin-svelte`), so it is lint tooling only. No path comes from `apps/web` runtime dependencies or from the extension workspace, so nothing reaches the shipped web bundle or the extension. This was not confirmed by inspecting a built bundle, since builds were out of scope. No package manifest changed in this phase, so it is not introduced by Phase 25. No dependency or lockfile was changed. It needs a decision (a `semver` override to >=7.8.6 or a typescript-eslint bump) before the `pnpm verify` gate can pass.

### Pending owner UAT

`25-HUMAN-UAT.md` rows are all `[pending]`. T-25-37 (UAT row 3, wording) and the real-device rows are not yet evidenced by a human.

### Not re-run

`.planning/config.json` has an uncommitted change that was left alone.
