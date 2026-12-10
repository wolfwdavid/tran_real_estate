# Phase 22 — resume notes

Written 2026-12-10. Phase 22 (public pages: Fair Housing checker, trust page, extension install page) is built, reviewed and review-fixed. It is **not** formally completed and **nothing is pushed**.

## Where things stand

- All 7 plans executed, one per wave. Summaries: `22-01-SUMMARY.md` … `22-07-SUMMARY.md`.
- All five PUB requirements are marked complete in `REQUIREMENTS.md`.
- Verifier: 5/5 must-haves, status `human_needed` (`22-VERIFICATION.md`).
- Code review: 1 critical, 10 warnings, 6 info (`22-REVIEW.md`). The critical and all 10 warnings are fixed (`22-REVIEW-FIX.md`). The 6 info findings are untouched.
- `main` is 57+ commits ahead of `origin/main`. Review-fix work ends at `cc08aec`.
- ROADMAP already shows Phase 22 ticked, but `gsd-sdk query phase.complete 22` has not been run.

## Owner decisions already made

| Decision | Choice |
|---|---|
| D-03, example ad | Lives in `packages/core`, outside the banned-terms gate's scope. No path-scoped exemption. |
| JS budget for the checker page | 60 KB covers the initial shell only. The lazy checker island is capped separately at 12 KB gz. Total to network idle: 72 KB. |
| Install screenshots | All six approved as they are. |

## Verification after the review fixes (2026-12-10)

| Gate | Result |
|---|---|
| Unit suite (`vitest run --maxWorkers=2`) | 391 files, 7,754 tests passed |
| `pnpm check`, `lint`, `banned`, `ui:guard` | pass |
| `build:root`, `build:sub`, `build:configured` | pass |
| `csp:assert`, `seo:assert`, `budget:assert` | pass (12 gated routes within 60 KB) |
| Playwright `root` | 1,265 passed |
| Playwright `sub` | 1,245 passed, 16 skipped |
| Playwright `configured` | 56 passed |
| Extension build, assert, browser tests, e2e | pass (e2e 7 passed), re-run after the css-what override |
| `smoke:local`, `guard`, `fixtures:check`, `hygiene:commits`, secrets scans, `lint:workflows` | pass |
| `pnpm audit:deps` | pass after overriding `css-what` to 8.1.0 (commit `8557837`); re-run before any push |

## Waiting on the owner

Human checks (`22-HUMAN-UAT.md`, all three pending):

1. Look at `/tools/fair-housing-checker/`, `/trust/` and `/extension/` in a real browser, light and dark, at 375 and 1280 wide.
2. Follow the install steps on live Chrome and Edge with a real release zip.
3. After pushing, click every evidence link on `/trust/` (they point at `main` and 404 until pushed).

Open decisions:

1. Trust table analytics row says "Umami usage counter". The production analytics host and operator are not confirmed.
2. Trust statement 5 was narrowed to "Pressing Check copy on the Fair Housing checker sends nothing." Confirm the wording.
3. Is the `ext-v0.1.0` release published? The install page links to it.
4. `/extension/` bullet lists lost their 8px spacing in a fix. Restore or leave.
5. Push approval.

## Next steps, in order

1. (Done 2026-12-10: every gate in the table above is green.)
2. (Done 2026-12-10: `22-SECURITY.md` written, 36 of 36 threats closed. AR-22-03, the post-phase `css-what` override, still needs the owner's acknowledgement.)
3. (2026-12-10: owner approved human check 1 on the local dev server. Checks 2 and 3 are still pending; check 3 needs the push first.)
4. (Done 2026-12-10: phase marked complete; ROADMAP, STATE and PROJECT.md updated.)
5. Before a push: `pnpm audit:launch` (the launch audit still says 14 sitemap URLs; there are 17), then `pnpm audit:deps`, then ask the owner.
6. Next phase: `/gsd-discuss-phase 23`.

## Things that will bite

- **Low memory.** Full `pnpm test:e2e`, `pnpm verify` and default `pnpm test:unit` get killed by the OS on this machine. Run Playwright one project at a time: `pnpm --filter web exec playwright test --project=<root|sub|configured> --workers=2`. Run unit tests with `pnpm exec vitest run --maxWorkers=2`. Dozens of instant failures usually mean a kill, not real failures.
- **Island headroom.** The checker island is about 11.3 KB against a 12 KB cap. Adding phrases or icons will likely trip it.
- **Stale builds.** Local gates read `apps/web/build*`. Rebuild after any source change before running them.
- **Line endings.** `prettier --write` can leave files showing as modified with an empty diff. Restore with `git checkout -- <file>`.
- `gsd-sdk query roadmap.update-plan-progress` wants the unpadded phase number (`22`).
- `.planning/config.json` has an uncommitted trailing-newline change that predates this phase. Left alone on purpose.

## Results added later

- 2026-12-10: all gates in the table re-run and green. Unit tests and the three Playwright projects ran before the `css-what` override; the builds, smoke and extension gates ran after it. The override only changes a build-time dependency of the extension toolchain.
- `smoke:local` refuses to run when the build stamp is behind HEAD, so any commit (docs included) needs a rebuild first.
- The 16 skipped `sub` tests were not investigated; the run exited clean.
