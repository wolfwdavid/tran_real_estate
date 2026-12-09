# Phase 22: Public Pages (Fair Housing Checker, Trust, Extension Install) - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-09
**Phase:** 22-Public Pages (Fair Housing Checker, Trust, Extension Install)
**Areas discussed:** Checker behaviour, Trust page claims, Install page content, URLs/names/footer

---

## Checker behaviour

| Question | Options | Selected |
|----------|---------|----------|
| When is the text checked? | On a "Check copy" button / Live as you type / You decide | On a "Check copy" button |
| What can the visitor do with a finding? | Read-only marks, reason, alternative / One-click "Use alternative" plus "Copy text" / Read-only plus "Copy text" | Read-only marks, reason, alternative |
| Offer a sample ad? | "Try an example" button / Empty box only | "Try an example" button |
| How to show the two severity levels? | Two levels, neutral labels / One level "Listed phrase" / You decide | Two levels, neutral labels |

**Notes:** All recommended options taken.

---

## Trust page claims

| Question | Options | Selected |
|----------|---------|----------|
| Which "never" statements? | Only claims with an existing gate / Broader list, add tests / You decide | Only claims with an existing gate |
| How does the test binding appear? | Public link to the test on GitHub / Name the check, no links / Internal only | Public link to the test on GitHub |
| Detail of the "what leaves your browser" table | One row per destination with trigger and verify step / Grouped summary / You decide | One row per destination |

**Notes:** All recommended options taken.

---

## Install page content

| Question | Options | Selected |
|----------|---------|----------|
| How are the steps shown? | Text-only numbered steps (recommended) / Steps with screenshots / Tabs Chrome and Edge | Steps with screenshots |
| Version and checksum | Version from the package, checksum on GitHub / No version / Version and SHA-256 on the page | Version from the package, checksum on GitHub |
| How much about Zillow? | Behaviour and permissions only / Add a "why" paragraph | Behaviour and permissions only |
| Screenshot source (follow-up) | Scripted capture of the extensions page only / Owner captures by hand / Include a Zillow results screenshot | Scripted capture of the extensions page only |

**Notes:** The owner chose screenshots over the recommended text-only steps; a follow-up settled that a repo script captures them and no Zillow UI is shown.

---

## URLs, names and footer

| Question | Options | Selected |
|----------|---------|----------|
| Paths | /tools/fair-housing-checker/, /trust/, /extension/ / .../never/... / .../legal/trust/, /extension/install/ | /tools/fair-housing-checker/, /trust/, /extension/ |
| Footer placement | Checker in Tools, Trust in Legal, Extension replaces the external link / Same but keep the external link / New "Trust" column | Checker in Tools, Trust in Legal, Extension replaces the external link |
| Tools hub card | Card plus relabel "All tools" / Card, keep "All calculators" / Footer link only | Card plus relabel "All tools" |

**Notes:** All recommended options taken.

---

## Claude's Discretion

Checker label and empty-state wording, input length limit, trust page tone and last-updated date, which gates the statements cite, whether the transfer spec counts the lazy chunk, page titles and share cards.

## Deferred Ideas

None.
