# Phase 19: JS Budget Accuracy & Headroom - Context

**Gathered:** 2026-11-29
**Status:** Ready for planning
**Source:** Owner decisions taken after research (no discuss-phase was run)

<domain>
## Phase Boundary

Correct the JS size oracle (`scripts/assert-budget.mjs`) so it counts what a route really loads under SvelteKit 3, bring every gated route under 58 KB gzipped (60 KB limit, 2 KB headroom), and get the Dependabot group PR merged green on both budget steps.

</domain>

<decisions>
## Implementation Decisions

### Svelte version
- D-01: Hold Svelte at 5.58.0 or lower. Add a Dependabot `ignore` entry for `svelte` versions `>=5.58.1` so the remaining grouped updates can merge. Svelte 5.58.1 and later add about 4 KB to every route (measured in 19-RESEARCH.md); upgrading Svelte is out of scope for this phase.

### Landing page
- D-02: The landing page stays report-only in the budget script (it does not join the gated routes), but the phase must bring its corrected figure under 60 KB on both builds so the launch audit passes.

### Fixed by the requirements
- D-03: The 60 KB limit does not change. Headroom of at least 2 KB is required on every gated route by the corrected count.

### Claude's Discretion
- Which cuts are used to reach 58 KB on the four calculator pages, in the order research ranks them (measure before committing to option 3).
- Tolerance between oracle and measured transfer (research recommends 1 KB).
- Test layout and file names.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/phases/19-js-budget-accuracy-headroom/19-RESEARCH.md` — root cause, corrected figures, ranked cuts, PR status, test design
- `.planning/REQUIREMENTS.md` — BUDGET-01, BUDGET-02, BUDGET-03
- `docs/RUNBOOK.md` — live smoke rules that judge every push

</canonical_refs>

<specifics>
## Specific Ideas

- Dependabot PR #18 is closed; PR #19 is its successor. It fails at lint (Prettier drift), before the budget steps run.
- Every push, PR merge, PR comment, workflow re-run and Dependabot command needs the owner's explicit approval each time.

</specifics>

<deferred>
## Deferred Ideas

- Upgrading Svelte past 5.58.0 (needs its own size work).
- Gating the landing page at 58 KB.

</deferred>

---

*Phase: 19-js-budget-accuracy-headroom*
*Context gathered: 2026-11-29 from owner decisions*
