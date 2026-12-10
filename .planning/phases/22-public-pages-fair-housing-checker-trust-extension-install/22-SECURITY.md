---
phase: 22
slug: public-pages-fair-housing-checker-trust-extension-install
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-10
---

# Phase 22 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Audited at HEAD `aa4dca5` (after the review fixes ending `cc08aec` and the `css-what` override `8557837`).
The register was authored at plan time (`22-01-PLAN.md` to `22-07-PLAN.md`, `<threat_model>` blocks).
Each mitigation was checked against the code and tests as they are now, not as the plans describe them.
No SUMMARY file has a `## Threat Flags` section.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| visitor paste -> matcher / island | Untrusted text is regex-matched and rendered in the page | Free text typed or pasted by a visitor |
| island -> network | Must stay closed: nothing the visitor types may leave the tab | Pasted ad copy |
| repo -> built page | Lexicon version and count, and the extension version, are shown as facts | Build-time constants |
| page copy -> visitor trust | Checker and trust-page statements are read as promises about scope, privacy and data flow | Public claims |
| repo links -> visitor | Trust-page evidence links go to files on a public repository host | Outbound links |
| test recorder -> claim | The "sends nothing" trust statement rests on the checker browser spec | Test evidence |
| capture script -> browser | Script drives a real browser with the extension loaded | Browser UI state |
| committed images -> public site | Anything visible in a screenshot becomes public | PNG content |
| site page -> visitor installing software | The page tells visitors to load an unpacked extension from a download | Install instructions, checksum steps |
| CI gates -> release | Budget, CSP and seo oracles stop a regression reaching the live site | Gate lists |
| footer change -> every page | Shared shell code grows on every route, including those near the budget | JS bytes |

---

## Threat Register

Evidence basis: **R** = verified by reading the code or test at the cited lines; **X** = also executed in this audit;
**I** = partly inferred (see Audit Notes).

| Threat ID | Category | Component | Disposition | Mitigation (evidence) | Basis | Status |
|-----------|----------|-----------|-------------|-----------------------|-------|--------|
| T-22-01 | Denial of Service | `checkFairHousing` on a long paste | mitigate | `packages/core/src/fair-housing/limits.test.ts:6-22` runs six 5,000-char inputs, each asserted exactly 5,000 long and under 1,000 ms; `pattern.ts:51,118` applies `assertSafePattern` when patterns compile; textarea cap in T-22-07; test pinned to the serial lane (`tooling/vitest/lanes.ts:32`, `scripts/test-lanes.test.ts:54`) | R | closed |
| T-22-02 | Tampering | Lexicon edited without a version bump | mitigate | `packages/core/src/fair-housing/version.test.ts:13,20-22` pins `LEXICON_VERSION` plus a SHA-256 of `[LEXICON, ALLOW_PHRASES]`; mutation controls at `:24-31` | R | closed |
| T-22-03 | Information Disclosure | Spike build leaves a throwaway route | mitigate | Commit `6e7d72e` touches only `22-SPIKE.md`; `git diff --stat 4f8d7ef HEAD` lists no spike or throwaway path; `routes/(marketing)/` and `tools/` hold only the intended routes | R | closed |
| T-22-04 | Repudiation | Scope statement claims a wrong count | mitigate | `version.test.ts:16-18` asserts `LEXICON_ENTRY_COUNT === LEXICON.length`; `scripts/public-pages.test.ts:140-149` forbids a hard-coded count or version in the page and island | R, X | closed |
| T-22-05 | Tampering (XSS) | Rendering pasted text in marks | mitigate | `FairHousingChecker.svelte:190-203,211` renders `seg.value` and `finding.phrase` as text interpolation only; no `{@html` in island or page (`public-pages.test.ts:47,126-132`); e2e payload test `fair-housing-checker.spec.ts:227-236` | R | closed |
| T-22-06 | Information Disclosure | Pasted text leaving the browser | mitigate | Source scan `public-pages.test.ts:46-47,126-132` bans fetch, beacon, XHR, storage, history, location and raw HTML in the island and page script, with non-vacuity samples at `:84-97`; textarea has no `name` (`FairHousingChecker.svelte:104-116`); zero-request recorder and controls in T-22-10 | R, X | closed |
| T-22-07 | Denial of Service | Large paste into the matcher | mitigate | `FairHousingChecker.svelte:24,109` (`MAX_CHARS = 5000`, `maxlength={MAX_CHARS}`) plus T-22-01 | R | closed |
| T-22-08 | Repudiation / over-claiming | Page implies compliance or approval | mitigate | `content/tools/fair-housing-checker.ts:61` (`'No listed phrases found.'`), `:71` and `:94` (not a legal opinion, does not mean the wording follows the law), `:20` disclaimer; forbidden-word gate `public-pages.test.ts:42-45,115-124`; rendered scan `fair-housing-checker.spec.ts:238-261` | R, X | closed |
| T-22-09 | Tampering | Lazy chunk fails to load or is stale | accept | See Accepted Risks Log (AR-22-01). Acceptance still true: `tools/fair-housing-checker/+page.svelte:27-31,66-73` single import, `role="alert"`, no retry; e2e at `fair-housing-checker.spec.ts:288-312` | R | closed |
| T-22-10 | Information Disclosure | Pasted text sent by a later edit | mitigate | `fair-housing-checker.spec.ts:58-65` records every request of any type and origin (only `data:`/`blob:` ignored) plus websockets; test `:72-84` with a 1,000 ms settle; four non-vacuity controls `:88-125` (fetch, beacon, image, deferred beacon); source scan as T-22-06; recorder shape pinned by `scripts/trust-claims.test.ts:109-118` | R | closed |
| T-22-11 | Tampering (XSS) | Markup in pasted text | mitigate | `fair-housing-checker.spec.ts:227-236`: `<img onerror>` and `<script>` payloads render as text, `window.__xss` undefined, no `img`/`script` element in results | R | closed |
| T-22-12 | Repudiation | Page drifts to "pass" language | mitigate | Source scan `public-pages.test.ts:42-45,105-124` with non-vacuity cases `:50-82` (including hyphenated forms); rendered scan `fair-housing-checker.spec.ts:22-23,238-261` in the empty and zero-findings states | R, X, I | closed |
| T-22-13 | Denial of Service | Island grows past its cap unnoticed | mitigate | `fair-housing-checker.spec.ts:19-21,404-410` caps: shell 58 KB, lazy island plus its chunks 12 KB, total 72 KB; unmeasured file fails `:344`; island not in shell `:387`; no `.js` after Check copy `:412-419` | R | closed |
| T-22-14 | Repudiation (over-claiming) | Statements stronger than their evidence | mitigate | `claims.ts:23-80` (8 statements); `trust-claims.test.ts:37-41` count 6 to 8, `:27-34,55-63` banned phrases, `:65-119` wording pinned to the lint rule, the CI workflow and the checker recorder; `public-pages.test.ts:195-212` single conditional analytics sentence, no "only places" | R, X, I | closed |
| T-22-15 | Information Disclosure (misleading) | Destinations table omits or misstates a destination | mitigate | `trust-claims.test.ts:121-137` hosts equal CSP `CONNECT` plus `img-src` both ways with non-vacuity; `:143-170` analytics row from the configured host and every trigger named; `trust/+page.svelte:9` builds the row from `ANALYTICS.host` | R, X, I | closed |
| T-22-16 | Spoofing | Evidence links point to missing or wrong files | mitigate | `trust-claims.test.ts:18,43-49` existence test with bogus-path control; `trust/+page.svelte:41-46` builds links from the same `CLAIMS` data; all 15 paths confirmed present in this audit | R, X | closed |
| T-22-17 | Tampering | Outbound links open arbitrary hosts | mitigate | `ExternalLink.svelte:9` (`rel="external"`, no `target`); `claims.ts:6` fixed `REPO_BLOB`; `trust-claims.test.ts:51-53`; `github.com` in `EXTERNAL_HOSTS` (`tests/e2e/routes.ts:148`, enforced by `routing.spec.ts:77`); no CSP host added (T-22-28) | R | closed |
| T-22-18 | Information Disclosure | Screenshot shows profile, tabs, other extensions or accounts | mitigate | `capture-install-shots.capture.ts:101` empty user data dir, `:110` only this extension loaded, `:141` element screenshots only, `:132,135` single blank start page and no second tab; owner review recorded in `22-05-SUMMARY.md` (Checkpoint); all six PNGs viewed in this audit | R, X | closed |
| T-22-19 | Tampering / legal | Zillow page, logo or UI in an image | mitigate | `capture-install-shots.capture.ts:52,68,134,140` only the two extensions pages, exact URL asserted before each shot; `:105` context offline, `:127-130,148` any http(s) request fails the run; file names and alt text scanned in `scripts/extension-install-page.test.ts:135,138`; all six PNGs viewed in this audit | R, X | closed |
| T-22-20 | Denial of Service | Large images inflate the service-worker install | mitigate | `apps/web/src/lib/precache-filter.ts:5-7` excludes `extension-install/`, used by `service-worker/index.ts:21,32`; test `precache-filter.test.ts:5-13`; 80 KB cap in `capture-install-shots.capture.ts:32,150` and `extension-install-page.test.ts:134,141-144`; largest file is 14,687 B | R, X | closed |
| T-22-21 | Spoofing | Visitor installs a tampered zip | mitigate | `extension/+page.svelte:53,58-68` links the Releases list and prints three checksum commands against `SHA256SUMS.txt`; no hash printed (`extension-install-page.test.ts:29,99`); parity with the guide `:55-61` | R, X | closed |
| T-22-22 | Tampering | Page links a wrong or "latest" release | mitigate | `install.ts:5` (`.../releases`); absence asserted in `extension-install-page.test.ts:98` and `public-pages.test.ts:151-155,204-206` | R, X | closed |
| T-22-23 | Repudiation (over-claiming) | Copy makes claims about Zillow or implies endorsement | mitigate | `install.ts:6` exact sentence, printed at `extension/+page.svelte:37,124`; `extension-install-page.test.ts:28,63-69,92-95,103-106`; image names and alt text `:135,138` | R, X | closed |
| T-22-24 | Information Disclosure | Page makes a GitHub API call or third-party request | mitigate | No fetch in `extension/+page.svelte`; `extension-install-page.test.ts:100`; `third-party.spec.ts:52,73` loops `ROUTES`, which includes `PUBLIC_PAGE_ROUTES` (`routes.ts:12,19`); CSP host list unchanged (T-22-28) | R, X | closed |
| T-22-25 | Tampering | Build reads a malformed extension package.json | mitigate | `apps/web/vite.config.ts` `readExtensionVersion()` throws when `version` is not a string; `build-info.test.ts:18-29` semver and changelog heading | R | closed |
| T-22-26 | Denial of Service | Footer or shared growth pushes a gated route over 60 KB | mitigate | `scripts/assert-budget.mjs:17-24` limit unchanged at 60 KB, `HARD` gains trust and extension; oracle re-run in this audit on `apps/web/build`: 12 gated routes pass, largest `tools/affordability` 57.5 KB (under the 58 KB planning ceiling) | R, X | closed |
| T-22-27 | Tampering | A gate list silently loses or gains a route | mitigate | `assert-budget.test.ts:278-296`; `launch-audit.test.ts:227-229`; `public-pages.test.ts:258-280` (GATED has trust and extension, not the checker; HARD matches all three) | R, X | closed |
| T-22-28 | Elevation / Information Disclosure | CSP host list drifts while adding pages | mitigate | `git diff 4f8d7ef HEAD -- scripts/assert-csp.mjs` adds three `EXPECTED_PAGES` lines only; `apps/web/src/lib/csp-policy.js` not in the phase diff; `trust-claims.test.ts:121-137` ties the table to `CONNECT` and `EXACT`; `scripts/provider-hosts.test.ts` present | R, X | closed |
| T-22-29 | Repudiation | Generated audit document claims rows not measured | accept | See Accepted Risks Log (AR-22-02). `docs/LAUNCH-AUDIT.md` is not in the phase diff | R | closed |
| T-22-SC (22-01) | Tampering | npm/pip/cargo installs | accept | AR-22-03. `packages/core/package.json` gained one `exports` entry only | R | closed |
| T-22-SC (22-02) | Tampering | npm/pip/cargo installs | accept | AR-22-03 | R | closed |
| T-22-SC (22-03) | Tampering | npm/pip/cargo installs | accept | AR-22-03 | R | closed |
| T-22-SC (22-04) | Tampering | npm/pip/cargo installs | accept | AR-22-03 | R | closed |
| T-22-SC (22-05) | Tampering | npm/pip/cargo installs | accept | AR-22-03. `apps/extension/package.json` gained one script only; no image-compression dependency | R | closed |
| T-22-SC (22-06) | Tampering | npm/pip/cargo installs | accept | AR-22-03 | R | closed |
| T-22-SC (22-07) | Tampering | npm/pip/cargo installs | accept | AR-22-03, with the post-phase exception recorded there | R | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-22-01 | T-22-09 | A failed or stale lazy chunk leaves the checker unavailable until reload. The shell shows a `role="alert"` message that says to reload and that nothing was sent. No retry loop, by design. | Plan disposition, `22-02-PLAN.md` | 2026-12-10 |
| AR-22-02 | T-22-29 | `docs/LAUNCH-AUDIT.md` is a generated file and was not hand-edited. It still reports 14 sitemap URLs (there are 17) until the owner runs `pnpm audit:launch`, which is a recorded pre-push step in `22-RESUME.md`. | Plan disposition, `22-07-PLAN.md` | 2026-12-10 |
| AR-22-03 | T-22-SC (all seven plans) | No package was added by any plan commit: between `4f8d7ef` and `cc08aec` the only `package.json` changes are one `exports` entry (core) and one script (extension). **Exception after the phase:** commit `8557837` added a pnpm override, `css-what@>=8.0.0 <8.1.0` to `^8.1.0`, to clear three moderate advisories (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff). The lockfile change is that one transitive package, 8.0.0 to 8.1.0, reached through `wxt > linkedom > css-select` (extension build toolchain). No direct dependency was added or changed. The unit suite and the three Playwright projects were run before the override; builds, smoke and extension gates after it. | Plan dispositions, `22-01` to `22-07`; the override needs the owner's acknowledgement | 2026-12-10 |

*Accepted risks do not resurface in future audit runs.*

---

## Audit Notes

Not open threats. Recorded so the closures above are not read as stronger than they are.

1. **T-22-12, rendered scan.** The browser scan has no control of its own. Its regex (`fair-housing-checker.spec.ts:22-23`) is a second copy of the one whose non-vacuity is proven in `public-pages.test.ts:50-82`; the two literals are identical today but nothing ties them. The same browser test asserts visible text inside `main`, so the scanned text is not empty.
2. **T-22-01.** Six input shapes and a 1,000 ms bound. `check()` relies on `maxlength` and does not slice the text itself. Both are review finding IN-01, left unfixed.
3. **T-22-13.** The plan set a 60 KB total. The owner's later decision is 58 KB shell plus 12 KB lazy island, 72 KB total; the test enforces that. The island is at about 11.3 KB of 12 KB.
4. **T-22-14.** Tests pin the wording of statements 1, 4, 5, 6 and 8 to their evidence. Statements 2, 3 and 7 are held only by the existence test and the banned-phrase list. Statement 5 is the narrowed form ("Pressing Check copy ... sends nothing"); owner confirmation of that wording is still pending.
5. **T-22-15.** Tests fix the host set and the trigger wording. That each "what is sent" cell matches the adapter code was established by the code review (WR-05), not re-derived here. The analytics host and operator in production are not confirmed.
6. **T-22-16.** Evidence links point at `main` on the public host and return 404 until the phase is pushed.
7. **T-22-18 / T-22-19.** The capture script was not re-run. The two "loaded" screenshots show the extension's own name and description, which contain the word "Zillow" as text; no Zillow page, logo or listing appears, and no profile, account, tab or other extension is visible.
8. **Browser tests** (T-22-05, 10, 11, 12, 13, 24) were verified by reading the specs and by the recorded green runs in `22-RESUME.md`; they were not re-run in this audit (memory limit on this machine).

Executed in this audit: `vitest run scripts/trust-claims.test.ts scripts/public-pages.test.ts scripts/extension-install-page.test.ts --maxWorkers=2` (3 files, 69 tests passed) and `node scripts/assert-budget.mjs apps/web/build` (12 gated routes pass).

### Unregistered Flags

None. No SUMMARY file has a `## Threat Flags` section.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-10 | 36 (29 numbered + 7 T-22-SC) | 36 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-10. Owner acknowledgement of the `css-what` override (AR-22-03) is still outstanding.
