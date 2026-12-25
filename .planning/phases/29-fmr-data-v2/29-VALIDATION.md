---
phase: 29
slug: fmr-data-v2
status: complete
nyquist_compliant: true
wave_0_complete: true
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

Source rows are in 29-RESEARCH.md, "Phase Requirements to Test Map".

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 29-01-T1 | 01 | 1 | DATA-14 | T-29-01, T-29-02 | Reader caps raised not removed; strict per-cell regexes and header pin by name | unit | `pnpm vitest run scripts/lib/xlsx-mini.test.ts scripts/lib/hud-fmr-rules.test.ts` | ✅ | ✅ green |
| 29-01-T2 | 01 | 1 | DATA-14, DATA-15 | T-29-03 | 10-digit rule on every rendered file; comma-separated ZIP lists only | unit | `pnpm vitest run scripts/lib/hud-fmr-rules.test.ts` | ✅ | ✅ green |
| 29-01-T3 | 01 | 1 | DATA-14 | T-29-04, T-29-05 | Size, stale, unlisted and same-year gate; past figures only for identical area identity | unit | `pnpm vitest run scripts/lib/hud-fmr-rules.test.ts scripts/lib/xlsx-mini.test.ts` | ✅ | ✅ green |
| 29-02-T1 | 02 | 2 | DATA-14 | T-29-06, T-29-07, T-29-09 | Three files written together or none; staged write with rollback | syntax, spawned CLI | `node --check scripts/gen-hud-fmr.mjs` | ✅ | ✅ green |
| 29-02-T2 | 02 | 2 | DATA-14 | T-29-08 | `--check` is the set and size gate | syntax, spawned CLI | `node --check scripts/gen-hud-fmr.mjs` | ✅ | ✅ green |
| 29-02-T3 | 02 | 2 | DATA-14 | T-29-06, T-29-08 | Planted oversize, stale, unlisted and mixed-year files each red then green | spawned CLI | `pnpm vitest run scripts/gen-hud-fmr.test.ts scripts/lib/hud-fmr-rules.test.ts scripts/hud-fmr-docs.test.ts` | ✅ | ✅ green |
| 29-03-T1 | 03 | 3 | DATA-13 | T-29-11, T-29-12 | Four-state lookup from HUD ZIP table; spans gives no figure; gap is null | unit | `pnpm vitest run packages/core/src/markets/fmr.test.ts` | ✅ | ✅ green |
| 29-04-T1 | 04 | 4 | DATA-13 | T-29-13, T-29-14 | Schema-checked loaders; constant URLs; failure resolves null | unit | `pnpm vitest run apps/web/src/lib/data/hud/load.test.ts apps/web/src/lib/data/hud/loadSafmr.test.ts apps/web/src/lib/data/hud/loadHistory.test.ts` | ✅ | ✅ green |
| 29-04-T2 | 04 | 4 | DATA-14, DATA-15 | T-29-10 | Real files pass `--check` and round-trip; sizes recorded | CLI, unit | `node scripts/gen-hud-fmr.mjs --check && pnpm vitest run apps/web/src/lib/data/hud` | ✅ | ✅ green |
| 29-04-T3 | 04 | 4 | DATA-13 | T-29-15, T-29-16 | New files never precached; no new host | unit, e2e | `pnpm vitest run apps/web/src/lib/precache-filter.test.ts scripts/service-worker-guard.test.ts` | ✅ | ✅ green |
| 29-05-T1 | 05 | 5 | DATA-14, DATA-15 | T-29-17 | Doc pinned to generator flags, digests, limits and sizes | doc test | `pnpm vitest run scripts/hud-fmr-docs.test.ts` | ✅ | ✅ green |
| 29-05-T2 | 05 | 5 | DATA-14, DATA-15 | T-29-18 | Full gate green; no workbook committed | gate | `pnpm test:unit && node scripts/gen-hud-fmr.mjs --check` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `apps/web/src/lib/data/hud/loadSafmr.test.ts`, `loadHistory.test.ts` — DATA-13
- [x] Workbook fixtures built in the test with `makeXlsx` for the Small Area and prior-year layouts — D-02
- [x] Extend `scripts/gen-hud-fmr.test.ts` (set check, size and stale gate, staging and rollback) and `scripts/lib/hud-fmr-rules.test.ts`
- [x] No framework install needed

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] Guards mutation-proven: planted oversize, stale, unlisted and mixed-year files each red, then green
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-24
