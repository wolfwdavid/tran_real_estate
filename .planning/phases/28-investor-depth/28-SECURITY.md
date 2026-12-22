---
phase: 28
slug: investor-depth
status: verified
threats_total: 28
threats_closed: 28
threats_open: 0
asvs_level: 1
audited: 2026-12-21
---

# Phase 28 - Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Saved deal to rate and rent grid | The grid reads only the saved deal's inputs, never the what-if sliders, and writes nothing | Deal inputs (read only) |
| Browser storage to print summary | The print page reads the owner's properties from local IndexedDB at load time | Property names, addresses, unit labels, rent and loan figures |
| Print page to URL, title and printout | The only URL flag is `?sample=1`; the title is the date only; hide-addresses state is local component state | Addresses and names (must not cross when hidden or into URL or title) |
| Page to network | The grid and print page make no outbound requests | None |
| Build to hosting (CSP) | Tailwind classes only, no inline style attributes; one component style block | Page markup |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|-------------|-----------------------|--------|
| T-28-01 | Tampering | sensitivityGrid inputs | mitigate | Pure function, no I/O, builds new inputs through applySensitivity (`packages/core/src/finance/sensitivity-grid.ts:50-102`); test "inputs are not mutated" (`sensitivity-grid.test.ts:131`) | closed |
| T-28-02 | Tampering | cell arithmetic | mitigate | Every cell is `analyze(applySensitivity(...))` (`sensitivity-grid.ts:77-79`), no second formula; centre-equality and >3-decimal rate tests (`sensitivity-grid.test.ts:24,33`) | closed |
| T-28-03 | Denial of service | out-of-range steps | mitigate | Steps outside `leverBounds` filtered before any analyze call (`sensitivity-grid.ts:59-64`); bounds-drop test (`sensitivity-grid.test.ts:63`) | closed |
| T-28-04 | Tampering | grid vs saved deal | mitigate | Component takes only `inputs` and imports no storage code (`SensitivityGrid.svelte:6-34`); e2e "writes nothing" compares IndexedDB write count and rows before and after (`sensitivity-grid.spec.ts:222-243`) | closed |
| T-28-05 | Repudiation / Info | advice or ranking wording | mitigate | `grid-copy.test.ts` runs `checkAdviceLanguage` over every string (`:102-104`) and banned fragments (`:68,95`); e2e "no ranking words in the open section" (`sensitivity-grid.spec.ts:431`) | closed |
| T-28-06 | Elevation | CSP inline styles (grid) | mitigate | No `style=` attribute in `SensitivityGrid.svelte` (grep: none); `ui:guard` and `csp:assert` scripts defined (`package.json:16,22`). The scripts were not run in this audit | closed |
| T-28-07 | Tampering | grid reads slider overrides | mitigate | Gate returns `unsaved` when `s.unsaved`, inputs taken from `s.parsed.inputs` (`AnalyzerPage.svelte:138-156`); e2e "what-if sliders do not change the grid" (`sensitivity-grid.spec.ts:176-204`) | closed |
| T-28-08 | Info disclosure | network calls | mitigate | e2e collects RentCast and AI-host requests and expects none (`sensitivity-grid.spec.ts:223,242`) | closed |
| T-28-09 | Denial of service | eager bundle growth | mitigate | Only dynamic import in `load-grid.ts:3`; grid reached via module path and the barrel exports types only (`finance/index.ts:11`); e2e asserts zero chunk requests before open and exactly one after (`sensitivity-grid.spec.ts:206-220`); recorded growth is under the 2,048 B ceiling (`28-BUDGET-MEASURE.md:26`). The separate structural check of the initial file set was not independently re-run | closed |
| T-28-10 | Info disclosure | hide addresses | mitigate | One label map (`summary-model.ts:43-48`); hide mode numbers properties and replaces unit labels by position, including in the lease list (`summary-model.ts:66-70`, the fix for review finding CR-01, commit 6a2512c2, present in current code); notes never read; tests: `PortfolioSummary.browser.test.ts:20`, e2e hide test checks lease rows for "Property N, Unit N" and absence of invented street names (`portfolio-print.spec.ts:210-260`) | closed |
| T-28-11 | Tampering (XSS) | name, address, unit labels | mitigate | No `{@html` in the investor or print route source (grep: only test files mention it); SSR test with angle-bracket names (`PortfolioSummary.ssr.test.ts:31`) and no-`{@html` test (`:70`) | closed |
| T-28-12 | Info disclosure | hide state in URL or storage | mitigate | Hide choice is local state (`PortfolioSummary.svelte:3-4`); e2e asserts URL unchanged and no hide flag (`portfolio-print.spec.ts:246-250`) | closed |
| T-28-13 | Info disclosure | real-data fixtures | mitigate | Large fixture uses invented street and city names, no emails, phones or people (`fixtures/large-sample-portfolio.ts:1-14`); `fixtures:check` script defined (`package.json:29`), not run here | closed |
| T-28-14 | Info disclosure | property data in URL or title | mitigate | Link adds only `?sample=1` for sample rows (`PortfolioPage.svelte:246`); title is `c.documentTitle(now)` (`print/portfolio/+page.svelte:49`); e2e asserts empty query and dated title (`portfolio-print.spec.ts:130-168`) | closed |
| T-28-15 | Info disclosure | search indexing of the printout | mitigate | `(print)` layout sets `<meta name="robots" content="noindex">` (`routes/(print)/+layout.svelte:11`); route listed in `assert-csp.mjs:80`; `seo:assert` defined (`package.json:23`), not run here | closed |
| T-28-16 | Spoofing | sample banner vs real rows | mitigate | `sample` is set only when the sample branch built the rows (`+page.svelte:40,47-48`); e2e: no chip or sample row on real rows (`portfolio-print.spec.ts:137-139`) | closed |
| T-28-17 | Elevation | CSP inline style (print) | mitigate | One unlayered `@media print` rule in a component style block, no inline style attributes (`PortfolioSummary.svelte:136-142`); `csp:assert` covers `print/portfolio/index.html` (`assert-csp.mjs:80`). Not run here | closed |
| T-28-18 | Tampering | automatic print on load | mitigate | `window.print` only in `printNow` / `print()` button handlers (`+page.svelte:29-32`, `PrintReport.svelte:66-72`); e2e: 0 print calls on load, 1 after one click (`portfolio-print.spec.ts:140-143`) | closed |
| T-28-19 | Info disclosure | address or name leak when hidden | mitigate | e2e scans body text and title in screen and print media for all 25 seeded names, addresses and street fragments (`portfolio-print.spec.ts:210-240`). The mutation proof is claimed in the plan and was not re-run | closed |
| T-28-20 | Info disclosure | property data in URL | mitigate | e2e asserts query is empty on real rows and URL has no hide or address text (`portfolio-print.spec.ts:168,247-249`) | closed |
| T-28-21 | Repudiation | sample figures passed off as real | mitigate | e2e sample test checks chip, sample row and sentence on screen and in print media (`portfolio-print.spec.ts:110-128`); real rows show none (`:137-139`) | closed |
| T-28-22 | Tampering | row split across pages | mitigate | e2e asserts every row `break-inside: avoid`, header group repeats, totals avoid break, and PDF has 2 to 10 pages (`portfolio-print.spec.ts:174-208`); real-printer check deferred and recorded in `28-HUMAN-UAT.md` | closed |
| T-28-SC (plan 01) | Tampering | package installs | accept | See Accepted Risks Log | closed |
| T-28-SC (plan 02) | Tampering | package installs | accept | See Accepted Risks Log | closed |
| T-28-SC (plan 03) | Tampering | package installs | accept | See Accepted Risks Log | closed |
| T-28-SC (plan 04) | Tampering | package installs | accept | See Accepted Risks Log | closed |
| T-28-SC (plan 05) | Tampering | package installs | accept | See Accepted Risks Log | closed |
| T-28-SC (plan 06) | Tampering | package installs | accept | See Accepted Risks Log | closed |

*Status: open, closed*
*Disposition: mitigate (implementation required), accept (documented risk), transfer (third-party)*

Note: the register has 28 rows. Each of the six plans repeats the row ID T-28-SC (package installs), so the unique IDs are 22 numbered threats plus six plan-scoped T-28-SC rows.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-28-01 | T-28-SC (plans 01 to 06) | Each plan states that no package was installed, so no new supply-chain exposure was introduced by this phase. | Plan authors (per plan threat models) | 2026-12-21 |

Verification of the stated reason: the six plans record "No package installed". This audit did not diff the lockfile.

---

## Unregistered Flags

None. All six summaries list no new threat flags.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-21 | 28 | 28 | 0 | Security audit (code and test inspection, no builds or test runs) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-21
