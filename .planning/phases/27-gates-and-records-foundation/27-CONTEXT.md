# Phase 27: Gates and Records Foundation - Context

**Gathered:** 2026-12-19
**Status:** Ready for planning

<domain>
## Phase Boundary

Make the gates that guard every later v1.4 phase fail closed, and close or honestly defer the debt records carried from v1.2 and v1.3, before any feature work lands. Covers DEBT-10 through DEBT-16: budget oracle hardening (WR-01..WR-05), Phase 26 review items IN-01..IN-07, the README Routes table and its pin, the Phase 18, 20 and 21 record items, the affordability slider mutation proof, the open Dependabot PRs, and an evidence-required rule for the UAT ledger.

Not in this phase: any new user-facing feature, the extension tag proof (Phase 33), the owner UAT recipes (Phase 33), FMR data changes (Phase 29).

</domain>

<decisions>
## Implementation Decisions

### Dependabot PR policy (DEBT-15)
- **D-01:** The phase decides every Dependabot PR open at phase start, not only the ones named when the requirement was written. As of 2026-12-19 that is #29 (npm-minor-patch group, 22 updates, checks green), #25 (`actions/setup-node` 7.1.0 to 7.2.0, checks failing), #21 (`tailwind-variants` 3.3.1 to 4.1.0, failing), #13 (`@sveltejs/adapter-static` 3.0.10 to 3.0.11, failing, targets a major the repo has left) and #11 (`pnpm/action-setup` 6.1.0 to 6.1.1, green). #23 was closed on 2026-12-10; record it as already closed. Re-list open PRs when the plan runs.
- **D-02:** #29 is handled whole: rebase it, run the full gates (three builds, unit, e2e, budget, `pnpm audit:deps`), and merge if all are green. If any gate fails, close it, add a Dependabot ignore for the failing package, and let Dependabot regroup. Do not split it by hand.
- **D-03:** A failing, stale or obsolete PR is closed with a recorded reason. A major version bump is merged only if it passes every gate with no code change; otherwise it is closed and noted as future work. No phase time goes into fixing forward.
- **D-04:** One owner approval per PR. Show the gate results for that PR and wait for the go-ahead before each merge. Each merge changes `main` and triggers a deploy, so watch ci and the chained live-smoke after each one before starting the next.
- **D-05:** Svelte stays at 5.58.0 or lower (existing hold). If #29 moves Svelte past it, that package is the one to ignore under D-02.

### Budget rule with the tracker (DEBT-10, owner decision 2026-12-19 at the 27-04 checkpoint)
- **D-06:** The tracker chunk is counted against the hard 60 KB limit only. Two rules per gated route: (a) page code (the oracle figure, tracker excluded) stays under the headroom line, 60 KB minus 2,048 B, as in v1.3; (b) page code plus the tracker chunk stays at or under 60 KB. The tracker size cap (1,024 B gz) stays. This replaces the 27-02 rule that counted the tracker against the headroom line. Reason: with the tracker counted against the margin, four configured tool pages were 59 to 627 B over (all 1.4 to 2.0 KB under 60 KB); no small trim exists, and the preload-helper spike was rejected because SvelteKit needs the helper on every page. The 60 KB limit itself is unchanged.

### Claude's Discretion
The owner chose not to discuss these; the defaults below are the planner's starting point and may be refined by research.

- **Budget gate tightening (DEBT-10):** the 60 KB limit is never raised. If tightening the 1,024 B tolerance (WR-02) fails a route that was passing on slack, first try to trim that route in this phase; if the trim is not small, stop and report the measured figure to the owner instead of loosening the gate. Each of WR-01..WR-05 is proven by a planted failure, and all three builds are rebuilt after any mutation check before a gate run.
- **UAT evidence rule (DEBT-16):** evidence is a pointer the check can see in the row: a file path under `docs/launch-proof/`, a CI run ID, or a commit SHA. Existing passed rows without a pointer are backfilled where the evidence exists in the records; a row with no findable evidence is reported to the owner, never silently downgraded and never grandfathered by an allowlist that would hide new violations. Only the owner sets a row's status.
- **Phase 26 review items (DEBT-11):** IN-05: move the one-line non-endorsement sentence beside the caveat so it is visible without opening the note (keep the tag). IN-06: reword to "HUD generally sets this figure at about the 40th percentile". IN-01, IN-02 and IN-07 are fixed as the review suggests. IN-03 and IN-04 touch the FMR generator, which Phase 29 rewrites: close them here with the recorded reason "folded into Phase 29" rather than fixing them twice. Any changed copy passes `pnpm banned`.
- **Records (DEBT-12, DEBT-13, DEBT-14):** the README Routes table is pinned to the route registry by a test in the existing readme test; the Phase 18, 20 and 21 items are record edits only; the slider guard is proven by removing it and watching a test fail.
- **Order and pushes:** oracle hardening before Dependabot merges, so the merges run on the hardened gate. Push in small batches, each with owner approval and a fresh `pnpm audit:deps`.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope
- `.planning/ROADMAP.md` — Phase 27 goal and five success criteria
- `.planning/REQUIREMENTS.md` — DEBT-10..DEBT-16
- `.planning/research/SUMMARY.md` — v1.4 research, pitfalls on gate order and false UAT passes
- `.planning/research/PITFALLS.md` — Dependabot, oracle and ledger pitfalls in full

### Budget oracle (DEBT-10)
- `.planning/milestones/v1.2-phases/19-js-budget-accuracy-headroom/19-REVIEW.md` — WR-01..WR-05 as written
- `.planning/milestones/v1.2-MILESTONE-AUDIT.md` — carried debt list and what `e88d511` already fixed

### Phase 26 review items (DEBT-11)
- `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-REVIEW.md` — IN-01..IN-07
- `.planning/milestones/v1.3-phases/26-hud-fair-market-rent/26-CONTEXT.md` — locked FMR copy and data decisions (D-19 whole-file rule)

### Records (DEBT-12, DEBT-13, DEBT-16)
- `.planning/milestones/v1.2-phases/18-live-smoke-stability/` — SMOKE-08 frontmatter and `nyquist_compliant` items
- `.planning/milestones/v1.2-phases/20-ci-release-gates/` and `21-site-docs-rollback-drill/` — review info findings
- `.planning/HUMAN-UAT.md` — the owner ledger the evidence rule applies to
- `docs/RUNBOOK.md` — redeploy, rollback and smoke reading for the merge-and-watch loop

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/assert-budget.mjs` with `scripts/assert-budget.test.ts`: the oracle to harden; it counts only JS over the gated routes.
- `scripts/human-uat-ledger.test.ts`: the existing ledger check to extend with the evidence rule.
- `scripts/launch-audit.mjs` and its test: pattern for pinning a doc to a registry.
- `apps/web/src/lib/features/shared/fmr/FmrView.svelte` and `copy.ts`: where IN-05, IN-06 and IN-07 land.

### Established Patterns
- Gates are proven by planted failures and mutation checks, not by a green run alone.
- Vitest projects `scripts` and `scripts-serial`; e2e runs one Playwright project at a time with `--workers=2`.
- Pre-commit hooks run a secret scan and a real-data guard; commit messages describe the change only.

### Integration Points
- CI chain `ci` to deploy to `live-smoke`; `_app/version.json` carries the deployed SHA.
- Dependabot config under `.github/` for ignore rules (D-02, D-05).

</code_context>

<specifics>
## Specific Ideas

- The requirement text for DEBT-15 named #23, #21, #13 and #11; it is updated to "every Dependabot PR open at phase start" per D-01.

</specifics>

<deferred>
## Deferred Ideas

None raised. Phase 26 IN-03 and IN-04 are folded into Phase 29 (FMR Data v2).

</deferred>

---
*Phase: 27-gates-and-records-foundation*
*Context gathered: 2026-12-19*
