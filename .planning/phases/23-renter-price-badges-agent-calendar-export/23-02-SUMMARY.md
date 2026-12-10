---
phase: 23-renter-price-badges-agent-calendar-export
plan: 02
subsystem: agent-core
tags: [agent, calendar, rfc5545, injection, mutation-proof]
requires: []
provides:
  - "@tran/core/agent/ics: buildIcs, previewEvents, foldLine, escapeText, oneLine"
affects: [23-06, 23-07]
requirements: [AGT-08, AGT-09]
key-files:
  created:
    - packages/core/src/agent/ics.ts
    - packages/core/src/agent/ics.test.ts
  modified: []
decisions:
  - "previewEvents is the single source of event content for the file and the preview dialog"
  - "Order is strip (oneLine), escape (escapeText), fold (foldLine) on every value; phone and email only when includeDetails is true"
  - "SEQUENCE is floor(exportedAt ms / 60000); DTSTAMP and LAST-MODIFIED come only from the injected instant"
metrics:
  tasks: 2
  tests: 28
  completed: 2026-12-10
---

# Phase 23 Plan 02: Calendar file serializer Summary

Dependency-free RFC 5545 all-day-event serializer in core, proven with an independent strict validator (with planted-violation controls), per-field injection tests, a fast-check round-trip property and mutation proofs.

phase_base: 42869bb7e257335229c7636a8950ecd03c13c58f

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | ics.ts serializer, strict validator and tests (28 tests) | 996e66a |
| 2 | Mutation proof of five guards (no file change, evidence below) | none (file restored, `git status` clean) |

## Mutation proofs

Each edit applied alone via a script that restores the saved original after each run; final tree has no diff in ics.ts.

| Guard | Edit | Red tests |
| ----- | ---- | --------- |
| Line-break strip | deleted the CR/LF/U+0085/U+2028/U+2029 replacement in oneLine | "no U+2028, U+2029 or U+0085 in output", "oneLine collapses breaks and drops controls" |
| C0 control strip | deleted the control deletion in oneLine | "no NUL in output", "oneLine collapses breaks and drops controls" |
| Opt-in exclusion | `if (input.includeDetails)` to `if (true)` | "includeDetails > false: neither phone nor email appears" |
| Continuation limit | 74 to 75 | 12 tests, including "planted violation" and the fold and property tests (line over 75 octets) |
| Byte-accurate fold | `encoder.encode(ch).length` to `ch.length` | CJK, emoji and accented fold tests |

Finding: the plan expected "no raw CR or LF except CRLF terminators in output" to go red for guards 1 and 2. It does not: with either strip step removed the other plus escapeText still prevent a raw CR/LF (LF becomes a literal backslash-n, CR is removed or replaced). That test is defense in depth, not the discriminating test; the discriminators are the U+2028/2029/0085 test (guard 1), the NUL test and the oneLine unit test (guard 2). No further test added since the guards are each proven load-bearing.

## Deviations from Plan

- Added an `oneLine` unit test and a `siteUrl` field to the per-field injection loops (six fields instead of five); the plan's three named tests loop over title, name, phone, email, id and siteUrl.
- One `eslint-disable-next-line no-control-regex` with a reason on the control-character class (the rule fires on the intended pattern).
- Task 2 produced no commit (restored edits to a committed file).

## Verification

- `pnpm exec vitest run packages/core/src/agent/ics.test.ts --maxWorkers=2`: 28 passed.
- eslint and prettier clean on both files; `pnpm banned` passed; no Date.now, no sync, no METHOD/ATTENDEE/ORGANIZER/VALARM/RRULE in ics.ts code; core package.json and agent/index.ts untouched.
- Not run: the full unit suite and verify (low-memory machine, per repo rules).

## Self-Check: PASSED
