# Phase 22: Public Pages - Pattern Map

**Mapped:** 2026-12-09
**Files analyzed:** 22 new/modified (grouped below)
**Analogs found:** 20 / 22 (2 with no direct analog)

All paths relative to the repo root `Websites/Tran/tran_real_estate`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/core/src/fair-housing/segment.ts` | utility | transform | `apps/web/src/lib/ai/ui/panel-controller.ts` L173-191 (move, not copy) | exact (move) |
| `packages/core/src/fair-housing/version.ts` (+ `version.test.ts`) | utility/config | transform | `packages/core/src/fair-housing/allow.ts`, `mutation.test.ts` | role-match |
| `packages/core/src/fair-housing/example.ts` | utility (data) | transform | `packages/core/src/fair-housing/suite.ts` (test data in core, outside banned-terms SCOPE) | role-match |
| `packages/core/src/fair-housing/index.ts` (modify) | barrel | n/a | itself (add 3 `export *` lines) | exact |
| `apps/web/src/lib/ai/ui/panel-controller.ts` (modify) | utility | transform | itself (replace body with re-export) | exact |
| `apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte` | route page | request-response (static) + lazy island | `routes/(marketing)/tools/cap-rate/+page.svelte` + `lib/components/tools/ToolPage.svelte` | role-match |
| `apps/web/src/lib/components/tools/FairHousingChecker.svelte` (lazy island) | component | event-driven (button click, in-memory) | `lib/ai/ui/FairHousingText.svelte` (marks) + `features/shared/affordability/AffordabilityResult.svelte` L36-45 (lazy `import()`) | role-match |
| `apps/web/src/routes/(marketing)/trust/+page.svelte` | route page | static prose | `routes/(marketing)/legal/privacy/+page.svelte` + `lib/components/legal/LegalPage.svelte` | exact |
| `apps/web/src/lib/content/trust/claims.ts` | content/config | static data | `lib/content/tools/hub.ts`, `lib/content/tools/shared.ts` | role-match |
| `apps/web/src/routes/(marketing)/extension/+page.svelte` | route page | static prose | `legal/privacy/+page.svelte` (+ `LegalPage`) | role-match |
| `apps/web/src/lib/content/extension/install.ts` | content/config | static data | `lib/content/tools/hub.ts` | role-match |
| `apps/web/src/lib/build-info.ts`, `apps/web/vite.config.ts`, `apps/web/src/app.d.ts` (modify) | config | build-time define | existing `__BUILD_YEAR__` wiring | exact |
| `scripts/capture-extension-install-shots.mjs` | script | file-I/O | `apps/extension/e2e/capture-store-shots.capture.ts` + `playwright.capture.config.ts` | role-match |
| `scripts/trust-claims.test.ts` | test | transform | `scripts/provider-hosts.test.ts` | exact |
| `scripts/extension-install-page.test.ts` | test | file-I/O (source scan) | `scripts/extension-docs.test.ts` | exact |
| `apps/web/tests/e2e/fair-housing-checker.spec.ts` | test | event-driven | `apps/web/tests/e2e/tools.spec.ts` L52-105 | exact |
| `apps/web/tests/e2e/routes.ts` (modify) | config | registry | itself | exact |
| `scripts/assert-csp.mjs` `EXPECTED_PAGES`, `scripts/assert-budget.mjs` `HARD`, `apps/web/tests/e2e/helpers/js-transfer.ts` `GATED`, `scripts/launch-audit.mjs` (modify) | config | registry | themselves | exact |
| `apps/web/src/lib/components/layout/SiteFooter.svelte` (modify) | component | static | itself | exact |
| `apps/web/src/routes/(marketing)/tools/+page.svelte`, `lib/content/tools/hub.ts` (modify) | route/content | static | themselves | exact |
| `scripts/assert-seo.mjs` / `assert-seo.test.ts` (modify, TOOL_PAGE decision) | config/test | transform | themselves | exact |
| `README.md`, `docs/LAUNCH-AUDIT.md`, `docs/RUNBOOK.md` (modify) | docs | n/a | themselves | exact |

## Pattern Assignments

### Core: `segment.ts` (utility, transform) - MOVE, then re-export

**Analog:** `apps/web/src/lib/ai/ui/panel-controller.ts` lines 173-191. Move verbatim; keep import path `./panel-controller` working via re-export.

```typescript
export type Segment = { kind: 'text'; value: string } | { kind: 'finding'; finding: Finding };

/** Splits text around findings (non-overlapping after mergeFindings) for <mark> rendering. */
export function segmentText(text: string, findings: readonly Finding[]): Segment[] {
	const sorted = [...findings].sort((a, b) => a.start - b.start);
	const out: Segment[] = [];
	let cursor = 0;
	for (const finding of sorted) {
		if (finding.start < cursor) continue;
		if (finding.start > cursor)
			out.push({ kind: 'text', value: text.slice(cursor, finding.start) });
		out.push({ kind: 'finding', finding });
		cursor = finding.end;
	}
	if (cursor < text.length || out.length === 0) {
		out.push({ kind: 'text', value: text.slice(cursor) });
	}
	return out;
}
```

In core, `import type { Finding } from './types.js'` (core barrel style uses `.js` suffixes). Barrel pattern (`packages/core/src/fair-housing/index.ts`):

```typescript
export * from './types.js';
export * from './pattern.js';
export * from './allow.js';
export * from './lexicon.js';
export * from './check.js';
export * from './apply.js';
export * from './suite.js';
// add: './segment.js', './version.js', './example.js'
```

In `panel-controller.ts` replace the body with `export { segmentText, type Segment } from '@tran/core/fair-housing';`. Move/duplicate the `segmentText` cases from `panel-controller.test.ts` into `packages/core/src/fair-housing/segment.test.ts`.

Caution for the island: importing the barrel pulls `suite.ts` test data (7.4 KB gz vs 5.6 KB tree-shaken). Import named symbols only (`checkFairHousing`, `CATEGORY_LABELS`, `STATE_SCOPE_NOTE`, `LEXICON`, `LEXICON_VERSION`, `segmentText`) and measure in the D-17 spike.

### Core: `version.ts` + `version.test.ts` (drift test)

No existing `LEXICON_VERSION`. Shape from RESEARCH (mutation-prove it like `packages/core/src/fair-housing/mutation.test.ts`):

```typescript
export const LEXICON_VERSION = '2026-12-09.1'; // bump with any LEXICON or ALLOW_PHRASES change
// test: sha256(JSON.stringify([LEXICON, ALLOW_PHRASES])) pinned next to the version
```

### Core: `example.ts` (invented ad)

Analog `suite.ts` (BAD_PHRASES test data lives in core, outside `scripts/lib/banned-terms-rules.mjs` SCOPE of `apps/web/src/routes`, `lib/components`, `lib/content`, `lib/seo`). Keeping `EXAMPLE_AD` in core avoids needing the D-03 exemption mechanism (none exists: "There is deliberately no allowlist"). If the planner keeps D-03 literal (string in a route), a path-scoped exemption plus a non-vacuity test in `scripts/banned-terms.test.ts` is required. Either way: a unit test that every example phrase yields a finding via `checkFairHousing`, and that the text avoids banned words (guarantee, risk-free, trusted by, testimonial, thousands of).

---

### `apps/web/src/lib/components/tools/FairHousingChecker.svelte` (component, event-driven)

**Analog 1 (marks, copy classes, do not import):** `apps/web/src/lib/ai/ui/FairHousingText.svelte`. ESLint bans `lib/ai/**` imports from marketing; `lib/components/tools/**` is already in `MARKETING_SAFE`. Drop the `FindingPopover`; D-02 wants read-only marks plus a findings list.

Imports pattern (L6-9, minus popover):
```typescript
import OctagonAlert from '@lucide/svelte/icons/octagon-alert';
import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
import { segmentText, type Finding } from '@tran/core/fair-housing';
```

Mark classes and non-color cues (L34-62), copy as constants:
```typescript
const PREFIX = { block: 'Fair Housing problem, must fix: ', warn: 'Fair Housing caution, review: ' } as const;
const MARK = {
	block: 'finding finding--block bg-accent-surface text-foreground [box-decoration-break:clone]',
	warn: 'finding finding--warn bg-surface text-foreground [box-decoration-break:clone]'
} as const;
const ICON = {
	block: 'mr-0.5 inline-block align-[-0.125em] text-destructive',
	warn: 'mr-0.5 inline-block align-[-0.125em] text-foreground'
} as const;
```

Render loop (L65-67, text nodes only, never `{@html}`):
```svelte
<span class="whitespace-pre-wrap">
	{#each segments as seg, i (seg.kind === 'finding' ? seg.finding.id : `t${i}`)}{#if seg.kind === 'text'}{seg.value}{:else}{@const f = seg.finding}<mark class={MARK[f.severity]}>
		{#if f.severity === 'block'}<OctagonAlert size={16} aria-hidden="true" class={ICON.block} />{:else}<TriangleAlert size={16} aria-hidden="true" class={ICON.warn} />{/if}<span class="sr-only">{PREFIX[f.severity]}</span>{f.phrase}
	</mark>{/if}{/each}
</span>
```
D-04: replace the PREFIX wording with neutral labels ("Listed as discriminatory wording" / "Listed as wording to review"); no verdict words. Never use pass/compliant/clear/safe anywhere (aria-labels and live region included).

**Analog 2 (lazy dynamic import):** `apps/web/src/lib/features/shared/affordability/AffordabilityResult.svelte` L36-45:
```typescript
let Slider = $state<typeof SliderComponent | null>(null);
let sliderFailed = $state(false);
let sliderRequested = false; // plain on purpose: one attempt per lifetime
$effect(() => {
	if (result === null || sliderRequested) return;
	sliderRequested = true;
	import('#lib/components/ui/slider/index.js')
		.then((m) => (Slider = m.Slider))
		.catch(() => (sliderFailed = true));
});
```
For the checker page use `onMount` + `import('#lib/components/tools/FairHousingChecker.svelte')` (CONTEXT: "as `LazyMap.svelte` does"), then render `<Island />` with a static shell (h1, scope text, version) so the prerendered HTML is meaningful. Load at mount, not on click (RESEARCH pitfall 3). Single polite `role="status"` live region announced once per check (D-01). No `fetch` (ESLint ban), no localStorage, no URL state. `<textarea maxlength>` cap (discretion) bounds regex work.

---

### `apps/web/src/routes/(marketing)/tools/fair-housing-checker/+page.svelte` (route page)

**Analog:** `routes/(marketing)/tools/cap-rate/+page.svelte` (thin wrapper) and `lib/components/tools/ToolPage.svelte` (head + FAQ section the SEO oracle demands).

Head pattern (ToolPage L63-72):
```svelte
<SeoHead
	title={tool.docTitle}
	description={tool.description}
	ogImage={tool.slug}   <!-- checker: ogImage="default" per RESEARCH -->
	ogAlt={tool.ogAlt}
	jsonLd={[ webApplication({ name: tool.h1, description: tool.description, url }), faqPage(tool.faq) ]}
/>
```
Imports: `import SeoHead from '#lib/seo/SeoHead.svelte'; import { faqPage, webApplication } from '#lib/seo/jsonld.ts'; import { SITE_URL } from '#lib/site.ts';` with `const url = SITE_URL + '/tools/fair-housing-checker/'`.

Layout shell (ToolPage L74-85): `<div class="mx-auto max-w-page space-y-12 px-6 md:space-y-16 md:px-8">`, `<Breadcrumb current=... />`, header with `font-display text-display font-semibold [text-wrap:balance]` h1.

FAQ section required by `assert-seo.mjs` `TOOL_PAGE = /^tools\/[^/]+\/index\.html$/` (L30) unless the regex is narrowed (decision for planner; research recommends satisfying it):
```svelte
<section id="questions" aria-labelledby="questions-heading" class="max-w-reading space-y-6">
	<h2 id="questions-heading" class="font-display text-heading font-semibold">Questions</h2>
	<!-- h3 per question, equal to faqPage() question names (same source array, so no drift) -->
```
Do NOT add to `TOOL_ROUTES` (breaks `disclaimers.spec` `toHaveLength(4)` and `tools.spec` calculator interactions).

---

### `apps/web/src/routes/(marketing)/trust/+page.svelte` and `extension/+page.svelte` (static prose)

**Analog:** `routes/(marketing)/legal/privacy/+page.svelte` using `LegalPage`.

Imports (privacy L1-4):
```svelte
<script lang="ts">
	import LegalPage from '#lib/components/legal/LegalPage.svelte';
	import ExternalLink from '#lib/components/legal/ExternalLink.svelte';
	import { ANALYTICS, SITE_BASE, SITE_ORIGIN } from '#lib/site.ts';
```
Core pattern (privacy L26-35, L52-56):
```svelte
<LegalPage title="Privacy policy" docTitle="Privacy policy: Tran Real Estate Tools" {description} updated="8 December 2026">
	<h2>The short version</h2>
	<p>...</p>
	<ul>{#each policies as policy (policy.href)}<li><ExternalLink href={policy.href}>{policy.label}</ExternalLink></li>{/each}</ul>
```
`LegalPage` supplies SeoHead, the single h1, "Last updated" and a legal-notice line ("It is not legal advice."). It prints that notice on every page; for the trust and extension pages decide whether that notice fits, or write a sibling frame reusing the `.legal :global(...)` styles (LegalPage L33-60). Outbound links: `ExternalLink` (rel external, no target) for `github.com/wolfwdavid/tran_real_estate/{releases,blob/main/...}`; `github.com` is already in `EXTERNAL_HOSTS`. Use `resolve()` for internal links; tables (trust "what leaves the browser") need real `<table>` with `<th scope>`.

Analytics statement caution: privacy page branches on `ANALYTICS.host` (L66+); the trust page must reconcile with it (RESEARCH A4).

Extension version: render `EXTENSION_VERSION` from `#lib/build-info.ts`; link to the Releases list (not `releases/latest`); non-affiliation sentence exactly `Not affiliated with or endorsed by Zillow Group.`

---

### `apps/web/src/lib/build-info.ts` + `vite.config.ts` + `app.d.ts` (build-time define)

**Analog:** the `__BUILD_YEAR__` wiring.
```typescript
// build-info.ts (whole file)
// The Vite define is read only here: .svelte files fail ESLint no-undef on __BUILD_YEAR__ (Pitfall 11).
export const BUILD_YEAR: number = __BUILD_YEAR__;
```
`vite.config.ts` L70-71 (`define` block):
```typescript
__BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
__SITE_URL__: JSON.stringify(resolveSiteUrl()),
```
`app.d.ts` L3-5: `const __BUILD_YEAR__: number; ... const __SITE_URL__: string;`
Add `__EXTENSION_VERSION__: JSON.stringify(JSON.parse(readFileSync('../extension/package.json','utf8')).version)`, a `const __EXTENSION_VERSION__: string;` declaration, and `export const EXTENSION_VERSION: string = __EXTENSION_VERSION__;`. Test equals `apps/extension/package.json` `.version`.

---

### `apps/web/src/lib/content/{trust/claims.ts,extension/install.ts}` (content)

**Analog:** `lib/content/tools/hub.ts` (typed const objects, copy kept out of shared modules so other pages do not ship it; header comment explains why). Pattern:
```typescript
// Copy for the /tools/ hub only (cards and head). Kept out of ./shared so the calculator pages do not ship it.
export const TOOLS_HUB = { h1: '...', docTitle: '...: Tran Real Estate Tools', description: '...', lead: '...' };
```
`claims.ts` exports `CLAIMS: {text, evidence: string[]}[]` and `DESTINATIONS` rows (host, sent, to whom, when, how to see it). Evidence paths must exist (candidates in RESEARCH Pitfall 7).

---

### `scripts/trust-claims.test.ts` (test, transform)

**Analog:** `scripts/provider-hosts.test.ts` (whole file, 23 lines):
```typescript
import { describe, expect, test } from 'vitest';
import { PROVIDERS } from '../packages/core/src/providers.ts';
import { CONNECT } from './assert-csp.mjs';

describe('provider hosts vs CSP connect-src', () => {
	test.each(PROVIDERS.map((p) => [p.id, p.host] as const))(
		'%s host %s is allowed by connect-src',
		(_id, host) => { expect(CONNECT).toContain(`https://${host}`); }
	);
	test('the check is not vacuous: an unlisted host is rejected', () => {
		expect(CONNECT).not.toContain('https://evil.example');
	});
});
```
For the trust page: import `CONNECT` (and the `img-src` exact list from `assert-csp.mjs`) plus the new `DESTINATIONS`; assert both directions plus a non-vacuity case; `existsSync(join(ROOT, path))` for every evidence path.

### `scripts/extension-install-page.test.ts` (test, source scan)

**Analog:** `scripts/extension-docs.test.ts`. Reuse:
```typescript
const ROOT = join(import.meta.dirname, '..');
const read = (path: string): string => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const collapse = (s: string): string => s.replace(/\s+/g, ' ');
const BANNED = /\b(block|blocks|blocker|ad-free|remove|removes|official)\b|Zillow['’]s/i;
const NOT_AFFILIATED = 'Not affiliated with or endorsed by Zillow Group.';
```
plus `section(markdown, heading)` helper (L38-44). Parity (shared facts, not full-text): permissions `storage` and `*://*.zillow.com/*`, `Get-FileHash -Algorithm SHA256`, `shasum -a 256`, `sha256sum -c SHA256SUMS.txt`, `sponsored-listing-filter-<version>-chrome.zip`. Note `OTHER_BROWSERS` applies to the Edge listing only; do not apply it to the site page (Chrome and Edge both appear by D-08). Also assert: every `<img>` has alt, no "zillow" in image names/alts, `releases/latest` absent.

### `apps/web/tests/e2e/fair-housing-checker.spec.ts` (e2e zero-network)

**Analog:** `apps/web/tests/e2e/tools.spec.ts` L52-105. Copy `recordOffending`/`offending` helpers (L49-58) and the non-vacuity control:
```typescript
async function recordOffending(page: Page): Promise<string[]> {
	const seen: string[] = [];
	page.on('request', (req) => { if (offending(page, req)) seen.push(`${req.resourceType()} ${req.url()}`); });
	return seen;
}
test(`zero network on ${route}`, async ({ page }) => {
	await open(page, route);
	await page.waitForLoadState('networkidle');   // lazy chunk loaded by here
	const seen = await recordOffending(page);
	/* exercise */
	await page.waitForTimeout(1000);
	expect(seen).toEqual([]);
});
test('zero-network recorder is not vacuous: a same-origin fetch is caught', async ({ page }) => { /* L95-105 */ });
```
Exercise: fill textbox (name /ad copy/i), click "Check copy", assert `getByRole('status')` text; "Try an example"; assert no "Use alternative" or "Copy" buttons (D-02); scan page text for pass/compliant/clear/safe; axe in the findings state.

### `scripts/capture-extension-install-shots.mjs`

**Analog:** `apps/extension/e2e/capture-store-shots.capture.ts` and `apps/extension/playwright.capture.config.ts` (not read in detail; planner should read before writing). Capture only `chrome://extensions` / `edge://extensions`; manual-capture fallback if headless fails (RESEARCH A3).

---

### Registries (modify in one commit)

**`apps/web/tests/e2e/routes.ts`** L3-19: add a new constant spread into `MARKETING_ROUTES`, not `TOOL_ROUTES`:
```typescript
export const PUBLIC_PAGE_ROUTES = ['tools/fair-housing-checker/', 'trust/', 'extension/'] as const;
export const MARKETING_ROUTES = ['', 'for-renters/', ..., ...TOOL_ROUTES, ...PUBLIC_PAGE_ROUTES, 'feedback/'] as const;
```
`EXTERNAL_HOSTS` (L126-146) needs no change (github.com present). `LIVE_THIRD_PARTY_SAMPLE` unchanged.

**`scripts/assert-budget.mjs`** L18-23: `tools/fair-housing-checker/index.html` is already matched by `/^tools\/[^/]+\/index\.html$/`; add `/^trust\/index\.html$/` and `/^extension\/index\.html$/` to `HARD`.

**`apps/web/tests/e2e/helpers/js-transfer.ts`** L73-83 `GATED`: add `'trust/'`, `'extension/'`; do NOT add the checker route (lazy chunk is counted by browser transfer but not the oracle; tolerance 1,024 B). Add a dedicated chunk-cap e2e instead.

**`scripts/assert-csp.mjs`** L33+ `EXPECTED_PAGES`: add the three `.../index.html` entries (CSP host lists `CONNECT`/`EXACT` untouched).

**`SiteFooter.svelte`** edits (exact current lines):
- L20-34 `tools` array: insert before "All calculators":
  `{ href: resolve('tools/fair-housing-checker/'), label: 'Fair Housing checker', id: '/(marketing)/tools/fair-housing-checker' }`; change `label: 'All calculators'` to `'All tools'` (L33).
- L35-48 `legal` array: add `{ href: resolve('trust/'), label: 'What Tran never does', id: '/(marketing)/trust' }`.
- L101-109: delete the external `<li><a href="https://github.com/wolfwdavid/tran_real_estate/releases" rel="external" ...>Sponsored Listing Filter extension</a></li>`; add to `learn` (L15-19) `{ href: resolve('extension/'), label: 'Sponsored Listing Filter extension', id: '/(marketing)/extension' }`.
- Tests to rewrite: `apps/web/tests/e2e/layout.spec.ts` ("footer links the extension Releases page"), `scripts/privacy-contact.test.ts` ("footer has a literal Releases anchor"). Privacy page keeps its own Releases link. Check `tools.spec.ts` and `content/tools/shared.ts` "All calculators" hits before renaming.
- Re-measure all nine gated routes after the footer commit (footer is in the shared `shell` chunk; routes sit at 59.7-59.9 KB in LAUNCH-AUDIT).

**Tools hub** (`routes/(marketing)/tools/+page.svelte`, `lib/content/tools/hub.ts`): typed `Record<ToolSlug, ...>` maps `hrefs` (L15-20) and `TOOL_CARDS` (hub.ts L8-30) are pinned by `content/tools.test.ts` (`toEqual` four calculators). Add the checker as a separate card entry rendered after the `{#each slugs}` loop (same `<li><ToolCard .../></li>` shape, L41-47), not a new `ToolSlug`; `ToolCard` CTA text "Open the calculator" is hard-coded, so add a prop. h1 "Free real estate calculators" (L36) and `TOOLS_HUB` copy likely need a "tools" wording tweak.

## Shared Patterns

### Marketing import boundary
**Source:** `eslint.config.js` marketing block. Marketing routes may import only `lib/components/tools/**`, `lib/content/**`, `lib/seo/**`, core. Not `lib/ai/**`, storage, data, portal features. No `fetch`.
**Apply to:** all new routes and the island.

### Internal links and prerender
**Source:** `SiteFooter.svelte` (`resolve('tools/dscr/')` with trailing slash; `satisfies FooterLink[]`). Every internal link uses `resolve()`; every route prerendered with `trailingSlash: 'always'`; `handleUnseenRoutes: 'fail'` means each new page must be linked (footer satisfies this).
**Apply to:** all three pages, images (`resolve()`/`asset()` under `BASE_PATH`).

### Head tags
**Source:** `SeoHead` (`#lib/seo/SeoHead.svelte`; `ogImage: 'default' | 'tools' | ToolSlug`). Use `ogImage="default"`; unique title and description per page; exactly one h1; no robots meta (e2e `seo.spec.ts`).

### Banned-terms copy gate
**Source:** `scripts/lib/banned-terms-rules.mjs` (SCOPE: `apps/web/src/routes`, `lib/components`, `lib/content`, `lib/seo`; no allowlist). Avoid appraisal, guarantee(d), risk-free, testimonial, "trusted by", "thousands of", star glyphs in all three pages' copy (including explaining the advertising category).

### Zero-network oracle
**Source:** `tools.spec.ts` L52-58, L95-105 (see e2e section above).

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| Banned-terms exemption (only if D-03 is kept in a route file) | config | transform | `banned-terms-rules.mjs` has "deliberately no allowlist"; either put `EXAMPLE_AD` in core (no exemption needed) or design a path-scoped exemption with a non-vacuity test in `scripts/banned-terms.test.ts` |
| Lexicon version drift test | test | transform | No `LEXICON_VERSION` anywhere; closest style is `mutation.test.ts` (mutation-proving) |

## Metadata

**Analog search scope:** `apps/web/src/{routes/(marketing),lib/components,lib/content,lib/ai/ui,lib/features}`, `apps/web/tests/e2e`, `packages/core/src/fair-housing`, `scripts/`.
**Files read:** about 14 directly (FairHousingText, SiteFooter, routes.ts, tools hub page, privacy page head, LegalPage, ToolPage, provider-hosts.test, extension-docs.test head, tools.spec excerpts, build-info, assert-budget/csp/seo excerpts, js-transfer excerpt, hub.ts head, panel-controller excerpt).
**Not read (planner to confirm):** `apps/extension/e2e/capture-store-shots.capture.ts`, `eslint.config.js` marketing block, `layout.spec.ts`, `privacy-contact.test.ts`, `launch-audit.mjs`/`launch-audit.test.ts`, `readme.test.ts`, `ToolCard.svelte`.
**Pattern extraction date:** 2026-12-09
