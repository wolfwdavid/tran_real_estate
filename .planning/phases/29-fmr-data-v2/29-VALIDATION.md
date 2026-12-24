---
phase: 29
slug: fmr-data-v2
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-24
---

# Phase 29 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (scripts, core and web projects); Playwright 1.65.1 for e2e |
| **Config file** | `scripts/vitest.config.ts`, `scripts/vitest.serial.config.ts`, `tooling/vitest/lanes.ts` |
| **Quick run command** | `pnpm vitest run` on the touched file group (`scripts/lib/hud-fmr-rules.test.ts`, `scripts/gen-hud-fmr.test.ts`, `scripts/hud-fmr-docs.test.ts`, `packages/core/src/markets/fmr.test.ts`, `apps/web/src/lib/data/hud`) |
| **Full suite command** | `pnpm test:unit` then `pnpm fixtures:check`; phase gate `pnpm verify` |
| **Estimated runtime** | quick about 30 seconds; full unit about 5 minutes |

---

## Sampling Rate

- **After every task commit:** the quick command for the touched file group
- **After every plan wave:** `pnpm test:unit` and `node scripts/gen-hud-fmr.mjs --check`
- **Before `/gsd:verify-work`:** `pnpm verify` green (e2e one Playwright project at a time, `--workers=2`)
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

Filled by the planner. Source rows are in 29-RESEARCH.md, "Phase Requirements to Test Map".

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| — | — | — | DATA-13 | — | No ZIP or area in any request URL; a failed load resolves to not on file | unit, e2e | `pnpm vitest run apps/web/src/lib/data/hud` | ❌ W0 | ⬜ pending |
| — | — | — | DATA-14 | — | Oversize, stale, unlisted or mixed-year data fails the build; refresh writes all three files or none | spawned CLI | `pnpm vitest run scripts/gen-hud-fmr.test.ts` | ✅ extend | ⬜ pending |
| — | — | — | DATA-15 | — | N/A | CLI, doc test | `node scripts/gen-hud-fmr.mjs --check` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/web/src/lib/data/hud/loadSafmr.test.ts`, `loadHistory.test.ts` — DATA-13
- [ ] Workbook fixtures built in the test with `makeXlsx` for the Small Area and prior-year layouts — D-02
- [ ] Extend `scripts/gen-hud-fmr.test.ts` (set check, size and stale gate, staging and rollback) and `scripts/lib/hud-fmr-rules.test.ts`
- [ ] No framework install needed

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] Guards mutation-proven: planted oversize, stale, unlisted and mixed-year files each red, then green
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
