---
phase: 23
slug: renter-price-badges-agent-calendar-export
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-10
---

# Phase 23 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Audited at HEAD `25d3ca9` (after the review fixes `c1f957b` to `202528b` and the test typing fix `1f4e631`).
The register was authored at plan time (`23-01-PLAN.md` to `23-07-PLAN.md`, `<threat_model>` blocks).
Where an id appears in more than one plan it is one threat here, and every mitigation listed for it was checked.
Each mitigation was checked against the code and tests as they are now, not as the plans describe them.
No SUMMARY file has a `## Threat Flags` section.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| stored RentCast history -> badge rules | History comes from an external API and may be partial, reordered or hostile | Prices, dates, status |
| rule output -> renter-facing claim | A wrong output becomes a statement about a real listing | Badge and count text |
| render path -> gateway | Viewing a badge or a saved-search count must never trigger a paid RentCast call | Request budget |
| snapshot / cache / shortlist -> count | Local stored rows decide a number shown next to a saved search | Counts |
| task title / contact fields -> file text | Agent-typed or imported text becomes calendar protocol lines; write caps can be bypassed by import | Free text |
| IndexedDB rows -> export set | Imports can put sample, deleted, orphaned or malformed rows into storage | Task and contact rows |
| stored text -> dialog DOM | Agent-typed and imported strings are rendered in the preview | Free text |
| dialog state -> file bytes | The checkbox decides whether phone and email leave the browser in the file | Phone, email |
| file -> calendar app / link-back | The file may sync to a cloud calendar; the link is read by whoever sees the entry | Names, contact id, optional phone and email |
| CI gates -> release | Budget, CSP, SEO and banned-term oracles stop regressions | Gate results |

---

## Threat Register

Evidence basis: **R** = verified by reading the code or test at the cited lines; **X** = also executed in this audit;
**I** = partly inferred (see Audit Notes).

| Threat ID | Category | Component | Disposition | Mitigation (evidence) | Basis | Status |
|-----------|----------|-----------|-------------|-----------------------|-------|--------|
| T-23-01 | Spoofing (misleading claim) | `delistedEvidence`, `DelistedBadge` copy, count copy | mitigate | Evidence only from stored status, `removedDate` or a delisted event in the current episode, no absence input, undated evidence gets `on: null` (`packages/core/src/renter/price-badge.ts:63-74`); tests `price-badge.test.ts:114-139` (never borrows `lastSeenDate` `:118`, Active relisted gives null `:129`). Hedge is one constant (`DelistedBadge.svelte:17`, printed `:40`); wording scan over all SSR outputs, "rented" only inside the hedge (`price-badges.test.ts:74-81`); dated and stamped cases `:51-70`. Never on search cards: `ListingCard.svelte` does not import `DelistedBadge`, test `results-ui.test.ts:140-151`. Count copy always says "shortlisted" for the delisted part (`copy/provenance.ts:65-76`, table test `since-counts.test.ts:8-18`); no "rented" in the count text | R, X | closed |
| T-23-02 | Tampering | `latestEpisodeDrop` floor and window | mitigate | Integer inclusive floor `price-badge.ts:46`; positive finite rent guard `:45`; window and future-date guard `:59-60`; delisted episode returns null `:39`. Tests `price-badge.test.ts:24-37` (exactly 1%, 0.95%, day 30, day 31, future date), `:63`, `:79-101`. Mutation proof recorded in `23-01-SUMMARY.md` (not re-run) | R, X, I | closed |
| T-23-03 | Information Disclosure / budget | Badge hosts, `saved-searches.ts`, `CalendarExport` | mitigate | Hosts derive from rows in memory with `$derived` only, no new effect and no gateway call added (`ListingCard.svelte:109`, `ListingHeader.svelte:29`, `ShortlistCard.svelte:135-137`; phase diff of the three hosts adds imports, deriveds and markup only). `saved-searches.ts` uses only `peek` (`:154`) and `peekListingById` (`:201`), type-limited at `:46`; unit `saved-searches.test.ts:468-482` and `:484-492` (spend never called). e2e: `renter-badges.spec.ts:62,79,86,130,162-163`; `renter-saved.spec.ts:300-309,337-352,378`; deny-all teardown `tests/e2e/support/network.ts:95`. Agent: no fetch, gateway or storage API in `CalendarExport.svelte`, `calendar-export.ts`, `TaskRow.svelte`, `TodayQueue.svelte` (grep empty); tripwire on every calendar test `agent-calendar.spec.ts:79-85` (`agent-helpers.ts:11-18`) | R | closed |
| T-23-04 | Tampering (file injection) | `oneLine` / `escapeText` / `foldLine` | mitigate | Strip `ics.ts:20-27` (CR, LF, U+0085, U+2028, U+2029 to a space, C0 controls and DEL removed), escape `:30-36`, fold `:39-59`; order strip then escape then fold: `oneLine` on title, name, phone, email, siteUrl (`:64,83,84,88`), task id reduced to `[A-Za-z0-9._-]` (`:76`), contact id through `encodeURIComponent` (`:79`), `escapeText` on SUMMARY and DESCRIPTION (`:120-121`), `foldLine` on every line (`:127`). Tests `ics.test.ts`: independent validator `:37-71` with planted-violation controls `:103-120`; per-field injection over title, name, phone, email, id, siteUrl `:273-278`; no U+2028/2029/0085 `:280`; no raw CR/LF `:287`; no NUL `:298`; `oneLine` unit `:302`; escape-pair folding `:224-245` | R, X | closed |
| T-23-05 | Information Disclosure | Phone and email opt-in (core, export module, dialog, downloaded bytes) | mitigate | Written only inside `if (input.includeDetails)` (`ics.ts:82-85`), the only place phone or email is read; notes, stage and property are not in `IcsContact` (`:7`). One input object feeds text and preview (`calendar-export.ts:56-67`). Dialog: one derived `result` feeds list, `<pre>` and download (`CalendarExport.svelte:47-53,158-169,209,92`); box unticked on every open (`:28,56-58`); no storage API in the component; `save()` is the only download path and ignores a second press (`:88-94`). Tests: `ics.test.ts:308-323`; `calendar-export.test.ts:129-136` (also no private note), `:90-102`; `CalendarExport.browser.test.ts:53-68,70-78,80-93,95-112,114-122`; real downloaded bytes `agent-calendar.spec.ts:112-113` (absent by default), `:155-158` (present after ticking), reset after download `:161-164` and after Cancel `:167-174` | R, X, I | closed |
| T-23-06 | Denial of Service / corruption | `foldLine` | mitigate | Byte count per code point (`ics.ts:44-45`, `for...of` iterates code points), 75 then 74 octet limits (`:46`), escape pair kept whole (`:48-52`). Tests `ics.test.ts:214-222` (CJK, emoji, accented), `:224-245`, fast-check property over arbitrary Unicode, 300 runs (`:326-349`); validator rejects any line over 75 octets (`:53`) and invalid UTF-8 (`:41-45,117`) | R, X | closed |
| T-23-07 | Information Disclosure | Contact link-back | mitigate | Link carries only the contact id through `encodeURIComponent`; no name or contact field in the URL (`ics.ts:79`); the next note says it opens only in the browser that holds the contact (`:80`). Test `ics.test.ts:161-170` | R, X | closed |
| T-23-08 | Tampering (script injection) | Badge text, preview list, file text | mitigate | No `{@html` in `PriceDropBadge.svelte`, `DelistedBadge.svelte`, `SavedSearchRow.svelte`, `CalendarExport.svelte`, `TaskRow.svelte`, `TodayQueue.svelte` (grep empty). Text interpolation only: `CalendarExport.svelte:161,168`; file text as text in a `<pre>` (`:207-209`) | R | closed |
| T-23-09 | Information Disclosure (overclaim) | `countsSince`, `countsFor` | mitigate | Never visited gives zero (`price-badge.ts:97`); strictly after the visit day and not in the future (`:101`); delisted counted only when the caller flags it and the evidence is dated (`:107`). `countsFor`: no snapshot or never visited gives zero (`saved-searches.ts:185-186`); `countDelisted: false` for cached rows (`:191`), `true` only for shortlisted rows (`:210`); no absence input (`:179`). Sample searches show no line (`SavedSearchRow.svelte:51-53`). Tests `price-badge.test.ts:161-203`; `saved-searches.test.ts:323-334,336-345,347-353` ("absent from the cache"), `:376,398-426,468`; `since-counts.test.ts:47-51` | R, X, I | closed |
| T-23-10 | Repudiation (stale calendar copy) | No cancel semantics; re-import note | mitigate (plan 06), accept (plans 02, 07) | Note in the dialog: "Importing the same file again updates these events in most calendar apps. Finishing or deleting a task here does not change the copy in your calendar." (`CalendarExport.svelte:213-216`). No METHOD, ORGANIZER or ATTENDEE written (`ics.ts:105-126`; test `ics.test.ts:138`). Residual risk: AR-23-01 | R, X | closed |
| T-23-11 | Tampering / Information Disclosure | `eligibleItems` | mitigate | Open, live, non-sample task with a valid date (`calendar-export.ts:34`); contact present, live, non-sample (`:37`); explicit field allow-list (`:39-42`). Tests `calendar-export.test.ts:59-78` (done, tombstoned, sample task, sample contact, tombstoned contact, orphan, invalid date), allow-list equality `:80-87`, private note absent from the file `:133`. A date that passes here but cannot be written (9999-12-31) throws in `ics.ts:74-75` and nothing downloads (`CalendarExport.svelte:47-53,90`). Mutation proofs recorded in `23-05-SUMMARY.md` (not re-run) | R, I | closed |
| T-23-12 | Tampering / Denial of Service | Shared code growth, banned wording | mitigate | Re-run in this audit on the existing builds: `pnpm banned` (466 files), `pnpm budget:assert` (12 gated routes within 60 KB), `pnpm csp:assert` (48 pages x 3 builds), `pnpm seo:assert` (47 pages x 3 builds), all passed. `git diff 42869bb..HEAD` is empty for `scripts/`, `csp-policy.js`, `renter/format.ts`, `renter/dates.ts`, `renter/history.ts` and both core barrels; `price-badge` and `ics` are not exported from a barrel | R, X, I | closed |
| T-23-SC (23-01) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |
| T-23-SC (23-02) | Tampering | npm/pip/cargo installs | accept | AR-23-02. `fast-check` was already a core devDependency; no calendar library added | R, X | closed |
| T-23-SC (23-03) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |
| T-23-SC (23-04) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |
| T-23-SC (23-05) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |
| T-23-SC (23-06) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |
| T-23-SC (23-07) | Tampering | npm/pip/cargo installs | accept | AR-23-02 | R, X | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-23-01 | T-23-10 | The file has no cancel semantics by design (D-20). Finishing or deleting a task does not remove the copy already in a calendar, and the dialog says so. Whether a second import updates or duplicates events depends on the calendar app; no vendor documents it. The copy promises updates only "in most calendar apps". Owner UAT row 1 in `23-HUMAN-UAT.md` records each app's behaviour and is not yet checked. | Plan dispositions, `23-02-PLAN.md` and `23-07-PLAN.md` | 2026-12-10 |
| AR-23-02 | T-23-SC (all seven plans) | No package was added. `git diff 42869bb..HEAD` is empty for every `package.json`, `pnpm-lock.yaml` and `pnpm-workspace.yaml`, and none of them has an uncommitted change. Icons and `fast-check` were already installed. | Plan dispositions, `23-01` to `23-07` | 2026-12-10 |

*Accepted risks do not resurface in future audit runs.*

---

## Audit Notes

Not open threats. Recorded so the closures above are not read as stronger than they are.

1. **T-23-05, reset ordering.** The box is reset by an effect that runs after `open` turns true (`CalendarExport.svelte:56-58`), not before. After a ticked export the flag stays true until that effect runs on the next open. No download can happen in that gap (`save()` needs a click on the rendered dialog) and the reopen tests pass, but the order is fragile. This is review finding IN-04, left unfixed.
2. **T-23-05, T-23-08, T-23-03 browser evidence.** The browser component tests and the Playwright specs were read, not re-run (memory limit on this machine). Their last recorded green runs are in `23-REVIEW-FIX.md` (root project only; the `sub` and `configured` projects were not run after the review fixes).
3. **T-23-02, T-23-04, T-23-05, T-23-06, T-23-11, mutation proofs.** The plans name mutation proofs as part of the mitigation. They are recorded in the SUMMARY files and were not repeated here. For T-23-04, `23-02-SUMMARY.md` notes that the "no raw CR or LF" test does not fail when a strip step is removed; the discriminating tests are the U+2028/2029/0085 test, the NUL test and the `oneLine` unit test.
4. **T-23-04, task id.** The task id is not passed through `oneLine`; it is reduced to an allow-list of characters, which is stricter. Two ids that reduce to the same string share a UID (review IN-02, unfixed). That merges two events in a calendar app; it does not add a line or property.
5. **T-23-03, renter specs.** `rentcastCalls(net)` counts only requests a mock answered. In the sample-mode tests no mock is registered, so the count is 0 by construction; what fails the test on a stray request there is the deny-all teardown (`support/network.ts:95`). The live-mode cases do count real mocked calls.
6. **T-23-01 / T-23-09, changed rule.** Review fix CR-01 changed which shortlisted listings belong to a saved search: membership is now the stored shortlist row being in the search location and matching the saved filters, not presence in the latest snapshot (`saved-searches.ts:195-199`). Absence is still never evidence and the evidence must still be stored and dated after the visit. The owner has not yet confirmed this rule (UAT row 9).
7. **T-23-01, wording scan.** The scan's word list (`price-badges.test.ts:78`) was not compared item by item with the renter banned-phrase list; `pnpm banned` passed on the whole tree.
8. **T-23-11, fail closed.** A task due 9999-12-31 makes the whole bulk export show the error line instead of skipping that one task. Nothing is written or disclosed.
9. **T-23-12, build freshness.** The oracles were run on the builds already on disk. The three build directories are dated after the last production source commit of the phase; they were not rebuilt in this audit. `pnpm verify`, the full unit suite and the full e2e suite were not run.

Executed in this audit: `vitest run packages/core/src/agent/ics.test.ts --maxWorkers=2` (33 passed), `vitest run packages/core/src/renter/price-badge.test.ts --maxWorkers=2` (31 passed), `pnpm banned`, `pnpm budget:assert`, `pnpm csp:assert`, `pnpm seo:assert` (all passed), and the dependency diff for AR-23-02 (empty).

### Unregistered Flags

None. No SUMMARY file has a `## Threat Flags` section.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-10 | 19 (12 numbered + 7 T-23-SC) | 19 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-10. Owner UAT rows 1 (calendar re-import, AR-23-01) and 9 (saved-search count rule) are still outstanding.
