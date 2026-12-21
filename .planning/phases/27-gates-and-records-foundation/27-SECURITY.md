---
phase: 27
slug: gates-and-records-foundation
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-21
---

# Phase 27 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Register authored at plan time (all 14 plans carry a `<threat_model>` block). The audit verified that each
mitigation exists; it did not scan for new threats. `asvs_level` and `block_on` are not set in the project
config, so the defaults (1, high) applied.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| build output to oracle | prerendered HTML and JS are parsed as untrusted text by the gate | build artifacts |
| build output to tracker detection | tracker chunk located by a content string | build artifacts |
| browser transfer to oracle figure | two independent measurements of the same bytes must agree | byte counts |
| gate thresholds | constants that decide pass or fail | limits |
| lazy chunk fetch | the slider chunk is fetched at runtime and may fail | same-origin JS |
| user-typed address to ZIP lookup | free text is reduced to a 5-digit key | user input, stays in the browser |
| public copy to visitors | wording must not imply HUD endorsement, advice or comparison | public text |
| documentation to registry | the README is public and must not drift from the real routes | public paths |
| owner UAT ledger | the record that says what a human verified | verification records |
| planning records to future readers | records are what later audits trust | verification records |
| fixture files to repo | test fixtures are synthetic and live in os.tmpdir() | synthetic data only |
| local commits to public main | a push deploys to production Pages | source, commit messages |
| gh write actions | closing PRs and pushing change shared state | repository state |
| bot PR to repository | Dependabot branches are bot-owned input to main | dependency and workflow changes |
| third-party GitHub Action to CI | a pinned action runs with repo and deploy permissions | CI credentials |
| 22 third-party package updates | supply chain input to the build and the deployed site | npm packages |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|-------------|-----------------------|--------|
| T-27-01 | Tampering | assert-budget.mjs boot parser | mitigate | Throws on a Kit page with no app chunk or no `node_ids` (`scripts/assert-budget.mjs:98,105-111`); four `WR-01:` tests | closed |
| T-27-02 | Tampering | route list drift | mitigate | `routeSetErrors` (`assert-budget.mjs:292-305`) run under `--require-tools`, which both CI budget steps pass (`ci.yml:140,143`); planted extra and missing route tests | closed |
| T-27-03 | Denial of Service | shell split regression | mitigate | `payloadChunkErrors` (`assert-budget.mjs:313-322`) always run by the CLI; four `WR-05:` tests. Real-build mutation is a record (27-01-SUMMARY, `a9d5fbb1`) | closed |
| T-27-04 | Information Disclosure | test fixtures | accept | See AR-27-01 | closed |
| T-27-05 | Tampering | transfer tolerance | mitigate | `TRANSFER_TOLERANCE_BYTES = 0` (`scripts/lib/transfer-compare.mjs:7`); 902 B undercount test | closed |
| T-27-06 | Tampering | tracker and headroom rule | mitigate | Rule as restated by owner decision D-06: page code at or under limit minus 2,048 B, page code plus tracker at or under 61,440 B (`routeLimitErrors`, `assert-budget.mjs:192-209`); exactly one tracker chunk via `findTrackerGz` and `--expect-tracker` (`ci.yml:143`, pinned by `workflow-gate.test.ts:243-254`) | closed |
| T-27-07 | Denial of Service | tracker chunk growth | mitigate | `TRACKER_MAX_GZ = 1024` enforced in `checkBudget` (`assert-budget.mjs:238-240`); 2 KB tracker test | closed |
| T-27-08 | Repudiation | limits silently loosened | mitigate | `BUDGET_BYTES` identical at base `a4fb5ee1` and HEAD; `HEADROOM_BYTES` and `TRACKER_MAX_GZ` added once (`71d73d25`), never edited; only restatement is D-06 (`47c4568f`) | closed |
| T-27-09 | Denial of Service | repeated failing chunk requests | mitigate | `started` guard in `load-once.ts:3-6`; "exactly once" and "does not retry" tests; guard-removal mutation recorded in 27-VERIFICATION | closed |
| T-27-10 | Tampering | import literal moved into the helper | mitigate | `import()` literal stays in `AffordabilityResult.svelte:40`; `AffordabilityResult.loadonce-pin.test.ts` (14 tests) | closed |
| T-27-11 | Tampering | loosening limits to pass | mitigate | Same constant evidence as T-27-08; owner decision D-06 in 27-CONTEXT | closed |
| T-27-12 | Repudiation | stale build used for measurement | mitigate | Process control, record only: three builds before `budget:assert` (27-DEPENDABOT-LOG:24-29); CI builds each leg before its budget step | closed |
| T-27-13 | Denial of Service | trim breaks a tool page | mitigate | No trim was made (D-06 replaced it); unit and e2e budget specs green on ci 50725237767 | closed |
| T-27-14 | Repudiation | README routes drift | mitigate | Two-way `routeRowProblems` (`scripts/readme.test.ts:42-53`); planted missing, extra and duplicate rows | closed |
| T-27-15 | Information Disclosure | README text | accept | See AR-27-02 | closed |
| T-27-16 | Repudiation | passed row without proof | mitigate | `human-uat-ledger.test.ts:238-242` fails closed with the row id; plants at `:436-441`, `:467-471` | closed |
| T-27-17 | Spoofing | fake evidence pointer | mitigate | `isProofFile` (file under `docs/launch-proof/`), run URL pinned to this repo with 6+ digits, commit pointer needs keyword, letter and digit, `cat-file -e` in a full clone; negative tests `:473-554`. Residual below | closed |
| T-27-18 | Tampering | executor changing a status | mitigate | Cell diff of HUMAN-UAT.md from `a4fb5ee1`: one result change, L91 passed to pending, owner-directed; other edits are evidence cells only | closed |
| T-27-19 | Tampering | zipFromAddress wrong ZIP | mitigate | Trailing country stripped (`packages/core/src/markets/fmr.ts:72-77`); planted cases in `fmr.test.ts:69-74` | closed |
| T-27-20 | Information Disclosure | request URLs | accept | See AR-27-03 | closed |
| T-27-21 | Spoofing | missing non-endorsement | mitigate | `FmrView.svelte:162` renders it in `[data-fmr-endorsement]` beside the caveat; SSR tests | closed |
| T-27-22 | Information Disclosure | "HUD sets" claim | mitigate | "HUD generally sets this figure…" (`fmr/copy.ts:27`, `72b64da3`) | closed |
| T-27-23 | Tampering | banned-terms regression | mitigate | `pnpm banned` clean over 497 files; `copy.test.ts` iterates every export | closed |
| T-27-24 | Repudiation | closure without evidence | mitigate | Disposition tables cite commits that exist or a later phase; `18-VALIDATION.md` keeps `nyquist_compliant: false` with its reason | closed |
| T-27-25 | Tampering | stale-records pins disturbed | mitigate | `scripts/stale-records.test.ts` passes at HEAD | closed |
| T-27-26 | Tampering | unreviewed push | mitigate | Record only: owner approval per push in 27-DEPENDABOT-LOG and 27-10-SUMMARY | closed |
| T-27-27 | Information Disclosure | assistant mention or real data in a commit | mitigate | `pnpm hygiene:commits` clean over 2,027 commits; pre-commit gitleaks, real-data guard and message check (`package.json:63-66`); CI hygiene job pinned | closed |
| T-27-28 | Tampering | vulnerable dependency shipped | mitigate | `pnpm audit:deps` in CI after the frozen install (`ci.yml:93-96`) and before each push; clean on 2026-12-21 | closed |
| T-27-29 | Tampering | unreviewed bot PR merged | mitigate | Plan 27-11 merged nothing (#21, #13 closed unmerged); the three merges were by the owner with per-PR approval logged | closed |
| T-27-30 | Tampering | ignore entry without pin update | mitigate | `031eb305` changes `dependabot.yml` and `supply-chain.test.ts` together; exact-equality test `:155-165` | closed |
| T-27-31 | Repudiation | PR closed without reason | mitigate | Owner close comments with reasons on #21 and #13; log rows | closed |
| T-27-32 | Tampering | mispinned action SHA | mitigate | Re-checked against the GitHub API: `pnpm/action-setup` v6.1.1 and `actions/setup-node` v7.2.0 tags match the SHAs in `ci.yml`; every `uses:` is a 40-character SHA (pinned by test) | closed |
| T-27-33 | Tampering | merge without review | mitigate | Owner rebase comment and owner merge on #11 and #25; approvals recorded in the log | closed |
| T-27-34 | Denial of Service | broken workflow reaches deploy | mitigate | ci and live-smoke green after #11 (50673910613, 50677208658) and #25 (50686390068, 50688851793), each before the next PR started | closed |
| T-27-35 | Tampering | malicious or broken dependency update | mitigate | ci 50709884058 green on `e70b7abe`, the exact head squash-merged as `ae17e500`; post-merge ci and live-smoke green; owner merge | closed |
| T-27-36 | Denial of Service | bundle growth from updates | mitigate | Budget oracle steps and budget-transfer specs green in ci 50709884058 and 50716552991 | closed |
| T-27-37 | Tampering | Svelte past the hold | mitigate | `svelte` 5.58.0 in both `package.json` files; lockfile has only `svelte@5.58.0`; `>=5.58.1` ignore pinned by `dependabot-config.test.ts` | closed |
| T-27-38 | Tampering | ignore without pin update | mitigate | Plan 27-14 added no ignore; existing list pinned exactly by two tests | closed |
| T-27-SC | Tampering | npm installs in the PR worktree | mitigate | `ae17e500` adds no new direct dependency names; frozen-lockfile install; audit clean | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

T-27-32, T-27-33 and T-27-34 are declared in both plan 27-12 (PR #11) and plan 27-13 (PR #25); each was
verified for both PRs and is listed once.

### Residuals (not open threats)

- **T-27-17:** a shallow clone, which is what the CI build job uses, checks a commit pointer's shape only.
  Any one valid pointer satisfies a row; nothing binds a pointer to its row.
- **T-27-06:** the page-plus-tracker rule only trips if the tracker cap is already broken.
- **Record-only controls:** T-27-12, T-27-26 and the approval half of T-27-29, T-27-33 and T-27-35 rest on the
  phase log and summaries. GitHub shows only who commented and merged.
- **T-27-SC:** the lockfile was not checked for new transitive package names.
- **Out of scope:** the landing `index.html` is report-only in the budget gate and sits 165 B under 60 KB with
  the tracker on the analytics-on build.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-27-01 | T-27-04 | Budget test fixtures are synthetic and created under `os.tmpdir()` (`assert-budget.test.ts:35`); the pre-commit hook still runs gitleaks and the real-data guard | Owner (plan-time disposition, confirmed at the audit gate) | 2026-12-21 |
| AR-27-02 | T-27-15 | The README Routes table lists public paths only; no secrets or data added | Owner (plan-time disposition, confirmed at the audit gate) | 2026-12-21 |
| AR-27-03 | T-27-20 | Unchanged this phase: the HUD lookup fetches one same-origin whole file (`apps/web/src/lib/data/hud/load.ts:41`), so no ZIP appears in a URL | Owner (plan-time disposition, confirmed at the audit gate) | 2026-12-21 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-21 | 39 | 39 | 0 | gsd-security-auditor |

Audit scope: 15 targeted unit test files (466 tests) passed, plus `pnpm banned`, `pnpm hygiene:commits` and
`pnpm audit:deps`. Cross-checked with `git` (limit constants against base `a4fb5ee1`, ledger status cells,
cited commits) and `gh` (five PR states, 15 run ids, both upstream action tags). Not run: builds, e2e,
browser-mode tests, mutation re-runs.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-21
