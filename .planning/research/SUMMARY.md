# Research Summary: v1.4 Debt Closure and Depth

**Synthesized:** 2026-12-19
**Sources:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md (this directory)
**Overall confidence:** MEDIUM

## Headline

No new npm dependency is needed for anything in v1.4. The work is new pure functions in `packages/core`, one new print route, two new lazy static data files, an extension of the existing `.ics` writer and the existing analytics tracker, and gate hardening.

## Resolved conflicts between the research files

1. **FMR delivery: whole files, no ZIP3 or state shards.** `26-CONTEXT.md` D-19 is locked: one committed file, because a shard URL would reveal the first three digits of the user's ZIP. v1.4 extends it: keep `fmr.json` and do not grow it; add lazy whole files `safmr.json` and `history.json` with no ZIP or area in the URL. Store SAFMR as deltas against the metro FMR, derive the 90%/110% columns at render time, cap history at 5 fiscal years, drop areas whose code or name changed, and flag areas with `safmr: true` so other users never fetch the file. The shard layout and the "about 1 KB per lookup" claim in ARCHITECTURE.md are discarded. SAFMR size is unmeasured (estimate 120 to 330 KB gzip): measure in the first plan; above about 250 KB gzip, restrict to HUD-designated metros.
2. **Calendar reminders.** The written requirement (AGT-V2-03) is on the agent follow-up export. The only `.ics` code is `packages/core/src/agent/ics.ts` (all-day events, no VALARM). There is no renter viewing export and the shortlist has no date. A renter viewing export is new scope (owner decision D1).
3. **Usage counts.** The beacon exists and posts to Umami Cloud. That host is NOT in `connect-src` today: `apps/web/src/lib/csp-policy.js` adds it only when `PUBLIC_ANALYTICS_HOST` and `PUBLIC_ANALYTICS_WEBSITE_ID` are set at build time. Turning it on adds a named third party; it must never be called "first-party". CSP, the fetch allowlist, trust and privacy copy and two pinned tests change in one commit (owner decision D2).
4. **Budget oracle.** `scripts/assert-budget.mjs` counts only JS over 12 gated routes. Static JSON is not counted, so the FMR data phase adds a static-data size gate with a planted-failure test.

## Owner decisions

| ID | Decision | Default |
|----|----------|---------|
| D1 | Reminders on the agent export only, or also a new renter viewing date and export | Agent export only |
| D2 | Usage-count receiver: Umami Cloud Hobby ($0, third party) or device-local counts plus GitHub figures | Owner choice |
| D3 | Whole-file lazy FMR files and the 5-year history cap | Whole files, 5 years (D-19) |
| D4 | Sample-mode portfolio print | Visible "Sample data" banner |
| D5 | Extension proof tag: real release or dry run | Dry run first; tags need owner approval |

Owner-only items no phase can complete: the nine device or account UAT rows (22/2, 23/1, 23/2, 23/6, 23/8, 24/9, 25/15, 26/7, 26/16), the HUD terms read, downloading the HUD workbooks, the Umami account if chosen, all pushes and tags.

## Key findings

**Stack.** Rejected: `ics`/`ical-generator`, SheetJS, the HUD API, pdfmake, chart libraries. VALARM rules: exactly one `VALARM` per event, `ACTION:DISPLAY` with a `DESCRIPTION`, a negative-duration trigger. Existing events are all-day, so `-PT15M` fires at 23:45 the day before; use an hour-of-day offset. Google Calendar handling of imported alarms is unproven; never promise a notification.

**Features.** Grid: baseline cell equals `analyze(saved)` exactly; a real `<table>` with caption and scoped headers; text plus icon, never colour alone; no "best cell" or verdict wording. Portfolio summary: print route reusing the memo pattern, dated, disclaimer top and bottom, rows do not split across pages. FMR: SAFMR as a separate caveated line with metro fallback; history as a plain per-year table with gaps, no trend wording; the snapshot block repeats attribution and "not a CMA or appraisal". Do not build: FMR scoring of listings, voucher-eligibility wording, AI text on the new surfaces.

**Architecture.** No Dexie bump. One new route, `/print/portfolio/` (seven-registry change). Snapshot record gets one optional frozen `fmr` key (`SNAPSHOT_RECORD_KEYS`, `snapshotViolations`), kept out of the AI prompt facts; old rows read `fmr: null`. The grid reads saved inputs, never slider overrides (D-17). `track()` call sites on portal routes only. Extract the ICS helpers to a shared core module under the existing pins, agent output byte-identical. Keyless calendar demo builds from `buildSampleData()` in memory, never written to Dexie.

**Pitfalls.** A false UAT pass is the top process risk: add a ledger oracle that rejects `passed` without an evidence pointer and mutation-prove it. SAFMR geography: a ZIP is not a ZCTA, a ZIP can sit under several metros; use HUD's ZIP-keyed table, never a majority rule; lookup states `safmr`, `metro-fmr-only`, `spans`, `not-on-file`. Harden the budget oracle before feature phases; tightening the 1,024 B tolerance may fail routes riding the slack; never raise 60 KB. Decide each Dependabot PR on fresh three-build gates (Svelte held at 5.58.0 or lower). The first real `ext-v*` tag is public and not undoable.

## Roadmap implications (phases continue at 27)

| Phase | Content | Research |
|-------|---------|----------|
| 27 Gates and Records Foundation | Oracle WR-01..05; Phase 26 IN-01, 02, 05, 06, 07; README routes table plus pin; Phase 18, 20, 21 record items; slider mutation proof; evidence-required UAT ledger oracle; Dependabot PRs | Skip |
| 28 Investor Depth | Rate-by-rent grid, portfolio printout | Skip |
| 29 FMR Data v2 | `safmr.json` and `history.json` generator, `--check` rewrite, Phase 26 IN-03, IN-04, static-data size gate, refresh doc, discriminated lookup | **Needs phase research**; owner downloads workbooks |
| 30 FMR Consumers | SAFMR line, history table (first to cut), snapshot FMR block | Skip |
| 31 Calendar Depth | `ics-core` extraction, VALARM, keyless demo (W2); renter export per D1 | Skip |
| 32 Usage Counts | Per D2 | Skip |
| 33 Release Proof and Closing Records | `ext-v*` proof, final deploy, regenerate `docs/LAUNCH-AUDIT.md`, UAT packs | Skip |

## Gaps

- Real compressed sizes of `safmr.json` and `history.json`.
- The FY2027 SAFMR workbook name and layout, and whether prior-year workbooks keep a compatible layout (HUD blocks scripted fetch).
- Whether the two analytics repo variables are set today.
- Google, Apple and Outlook alarm behaviour (owner rows only).
- JS headroom on `/investor/analyze/`.
