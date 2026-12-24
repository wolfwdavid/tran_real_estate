# Phase 29: FMR Data v2 - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-24
**Phase:** 29-fmr-data-v2
**Areas discussed:** Getting the HUD workbooks, SAFMR coverage if too big, Size and stale-data rules, History years and gaps

---

## Getting the HUD workbooks

**Who gets the five extra HUD files**

| Option | Description | Selected |
|--------|-------------|----------|
| Through the owner's Chrome | Downloaded during research in the owner's browser and moved to `../hud-source/`; nothing committed | ✓ |
| Owner downloads them | Owner saves the listed files into `../hud-source/` | |

**If a workbook is missing when building starts**

| Option | Description | Selected |
|--------|-------------|----------|
| Build on invented workbooks, add real data after | Generator, checks and tests proven on invented fixtures; real files generated when the workbooks arrive; phase not complete until then | ✓ |
| Wait for the real files | Nothing built until all five are present | |

**How the one refresh command treats two workbooks**

| Option | Description | Selected |
|--------|-------------|----------|
| One command, all files together | Rewrites all three files together or writes nothing | ✓ |
| One command, files optional | May refresh `fmr.json` alone; `safmr.json` may lag a year | |

**User's choice:** the first option in each case.
**Notes:** none.

---

## SAFMR coverage if too big

**If every ZIP does not fit**

| Option | Description | Selected |
|--------|-------------|----------|
| HUD-designated metros only | Smaller file; other ZIPs fall back to the area figure | ✓ |
| Every ZIP, bigger limit | Keep all ZIPs and raise the limit to fit | |
| Every ZIP, tighter packing first | Squeeze the format harder, then fall back | |

**Size limit for `safmr.json` (compressed)**

| Option | Description | Selected |
|--------|-------------|----------|
| 250 KB | The milestone research figure | |
| 150 KB | No bigger than today's `fmr.json` | |
| 400 KB | Room for every ZIP on the high estimate | ✓ |

**User's choice:** designated metros as the fallback, with a 400 KB limit.
**Notes:** the 400 KB limit replaces the research default of about 250 KB.

---

## Size and stale-data rules

**What the size check enforces**

| Option | Description | Selected |
|--------|-------------|----------|
| A limit per file, plus a total | Unlisted files cannot slip through | ✓ |
| A limit per file only | An unlisted file fails as unlisted | |

**When the new files count as stale**

| Option | Description | Selected |
|--------|-------------|----------|
| Same rule as `fmr.json` | One fiscal year and one rule for all three; they must agree on the year | ✓ |
| SAFMR may lag one year | The two new files may be a year behind | |

**User's choice:** the first option in each case.
**Notes:** none.

---

## History years and gaps

**Which fiscal years**

| Option | Description | Selected |
|--------|-------------|----------|
| FY2023 to FY2027 | Five years, rolling | ✓ |
| FY2025 to FY2027 | Three years | |

**An area HUD renamed or redrew**

| Option | Description | Selected |
|--------|-------------|----------|
| Only the years that match exactly | Code and name must equal today's; other years are gaps | ✓ |
| No history at all for that area | Any change removes the table | |
| Match on code, ignore name changes | More years, some boundary risk | |

**An older workbook that cannot be read**

| Option | Description | Selected |
|--------|-------------|----------|
| Leave that year out as a gap, say so | Other years still ship; the file records its years | ✓ |
| Refuse and write nothing | All five years or no history file | |

**How far to shrink `fmr.json`**

| Option | Description | Selected |
|--------|-------------|----------|
| Claude decides, keep every figure | Repack tightly, record before and after | ✓ |
| Set a target | A specific size as a pass or fail line | |

**User's choice:** the first option in each case.
**Notes:** the per-year gap rule replaces the research default of dropping a changed area entirely.

---

## Claude's Discretion

- Packing format, schema names and versions of the three files.
- Limits for `fmr.json`, `history.json` and the total, set from measured sizes.
- Where the size check lives and which existing step runs it.
- The invented workbook fixtures.
- Loader memoization and loading or failure behaviour.

## Deferred Ideas

None.
