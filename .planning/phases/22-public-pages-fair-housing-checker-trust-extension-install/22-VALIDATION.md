---
phase: 22
slug: public-pages-fair-housing-checker-trust-extension-install
status: ready
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-09
---

# Phase 22 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: `22-RESEARCH.md` → "Validation Architecture". Script names below were read from files, not run; Wave 0 confirms them against root `package.json`.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 (unit: root `scripts/*.test.ts`, `apps/web/src/**/*.test.ts`, `packages/core`), Playwright 1.65.1 + `@axe-core/playwright` 4.14.1 (e2e) |
| **Config file** | `vitest.config.ts` (root), `scripts/vitest.config.ts`, `apps/web/vite.config.ts` (`test` block), `apps/web/playwright*.config.ts` |
| **Quick run command** | `pnpm exec vitest run <touched test file(s)>` |
| **Full suite command** | `pnpm test:unit`, then `pnpm build:root && pnpm budget:assert && pnpm csp:assert && pnpm seo:assert`, then the Playwright root project |
| **Estimated runtime** | ~100 seconds warm for the composed verify (Phase 2 measured 102 s) |

---

## Sampling Rate

- **After every task commit:** Run the touched unit test file(s) plus `eslint` on touched files
- **After every plan wave:** Run `pnpm test:unit` plus a root build with `budget:assert`, `csp:assert`, `seo:assert` and the banned-terms gate
- **Before `/gsd:verify-work`:** Full unit and Playwright root project green; the nine existing gated routes re-measured (the footer changes on every page)
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

Task IDs are `{plan}-T{n}`, assigned from the final plans 22-01..22-07 (waves 1 to 7, serial).

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 22-01-T2 (core), 22-02-T1 (island) | 22-01 | 1 | PUB-01 | — | Check returns marked phrases, reason and alternative; read-only (no apply/copy buttons) | e2e | `playwright test fair-housing-checker.spec.ts` | ❌ W0 | ⬜ pending |
| 22-03-T1 (spec, W3) | 22-03 | 3 | PUB-01 | — | Zero network requests during a check, with a non-vacuity control | e2e | `playwright test fair-housing-checker.spec.ts` | ❌ W0 | ⬜ pending |
| 22-01-T2 | 22-01 | 1 | PUB-01 | — | `segmentText` in core behaves as before the move | unit | `pnpm exec vitest run packages/core/src/fair-housing/segment.test.ts` | ❌ W0 | ⬜ pending |
| 22-03-T1, 22-03-T2 | 22-03 | 3 | PUB-02 | — | Version and entry count render from constants; zero findings reads "no listed phrases found"; page text has none of pass/compliant/clear/safe | e2e + built-HTML scan | spec above + `pnpm exec vitest run scripts/public-pages.test.ts` | ❌ W0 | ⬜ pending |
| 22-01-T2 | 22-01 | 1 | PUB-02 | — | Lexicon content change without a version bump fails (mutation-proven) | unit | `pnpm exec vitest run packages/core/src/fair-housing/version.test.ts` | ❌ W0 | ⬜ pending |
| 22-04-T1 | 22-04 | 4 | PUB-03 | — | Every claim has an evidence path and every path exists | unit | `pnpm exec vitest run scripts/trust-claims.test.ts` | ❌ W0 | ⬜ pending |
| 22-04-T1 | 22-04 | 4 | PUB-03 | — | Destinations table equals `CONNECT` plus img-src hosts, both directions, non-vacuous | unit | `pnpm exec vitest run scripts/trust-claims.test.ts` | ❌ W0 | ⬜ pending |
| 22-06-T3 | 22-06 | 6 | PUB-04 | — | Install page facts match `docs/EXTENSION-INSTALL.md`; version equals `apps/extension/package.json`; Releases list link (not `latest`); non-affiliation sentence; Chrome and Edge lists; image alt text | unit (source scan) | `pnpm exec vitest run scripts/extension-install-page.test.ts` | ❌ W0 | ⬜ pending |
| 22-06-T3, 22-02-T2, 22-04-T2 | 22-06 | 6 | PUB-05 | — | Footer has the three links; Releases anchor gone from footer, still on the privacy page | unit + e2e | `privacy-contact.test.ts`, `layout.spec.ts` | ✅ needs edit | ⬜ pending |
| 22-03-T2, 22-06-T3 | 22-03 | 3 | PUB-05 | — | In sitemap, indexable, unique head tags | build oracle + e2e | `pnpm seo:assert`, `seo.spec.ts` | ✅ | ⬜ pending |
| 22-03-T1 (checker states), 22-07-T3 | 22-03 | 3 | PUB-05 | — | axe WCAG 2.2 AA on the three routes and on the checker-with-findings state | e2e | `a11y.spec.ts` + new state test | ✅ partial | ⬜ pending |
| 22-03-T1 (60 KB total), 22-07-T3 | 22-03 | 3 | PUB-05 | — | JS under 60 KB gz per route; CSP host list unchanged | build oracles | `pnpm budget:assert`, `pnpm csp:assert`, `provider-hosts.test.ts` | ✅ needs edit | ⬜ pending |
| 22-02-T2, 22-04-T2, 22-06-T3 | 22-02 | 2 | PUB-05 | — | Route list has no drift | e2e | `routes-drift.spec.ts` | ✅ needs edit | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Spike: throwaway build measuring the checker route static versus lazy, plus the nine existing gated routes before the footer edit (baseline)
- [ ] Confirm the exact root `package.json` script names used in this file
- [ ] `packages/core/src/fair-housing/{version,segment,example}.ts` and their tests
- [ ] `apps/web/tests/e2e/fair-housing-checker.spec.ts` — zero-network, findings, announce-once, axe state
- [ ] `scripts/trust-claims.test.ts`, `scripts/extension-install-page.test.ts`, `scripts/public-pages.test.ts` (forbidden words, `releases/latest` absent)
- [ ] `assert-seo.test.ts` case for the checker slug
- [ ] Only if a banned-terms exemption is built: a non-vacuity case in `banned-terms.test.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Chrome and Edge load-unpacked screenshots match the written steps | PUB-04 | `chrome://extensions` and `edge://extensions` may not be capturable headless | Follow the install page in each browser on a clean profile; confirm each screenshot matches the step it sits beside |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** planner-approved pending checker re-run
