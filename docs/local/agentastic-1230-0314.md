# Agentastic audit: false stale conflict after an unavailable history list

Written December 30, 2026, 03:17 CST. Branch: `dot/local-agentastic-1230-0314`.

Base: `origin/dot/local-agentastic-1230-0218` (`f27db193`, which includes main 0.112.1 and the
`0200`/`0110` Ready-session fixes). Test plus a two-file production fix; no move data
(`moves/body_slam.json` untouched), `dist/`, `assets/` or version changed. No server started. No merge.

## Scope

Inspected the newest unmerged production code: `dot/local-agentastic-1230-0218`
(`tools/moves/editorMoveSource.ts`, `editorHistoryNotice.ts`, `editorTimelinePanel.ts`,
`editorVersionWriter.ts`) and the Freebuff review of it (`docs/local/freebuff-1230-0228.md`, 02:35 CT).
The review reported two still-open faults; I reproduced and fixed Finding 1.

## Real fault reproduced

After a transient `store.list()` failure at move open, `editorMoveSource` opened the bundled move but
recorded the source revision as `null` — the same value as a *verified empty* history. The editor then
called `writer.observe(doc, null)`, and the next save passed `expected: null` to the compare-and-append
store. When storage recovered and already had revision 1, `save` threw `StaleVersionError`, the writer
permanently marked the session stale, and every later edit or Ready failed with "Another tab changed this
move" even though no other tab had changed it.

Reproduced first on `f27db193` with a fake store (first `list` throws, later `list` returns revision 1,
`save` compares the expected head): the new regression test in `tests/editorVersionWriter.test.ts` failed
(`expected false to be true`) because `write` resolved `false` with `expected: null`.

## Fix

- `tools/moves/editorMoveSource.ts`: `sourceRevision` now returns `undefined` (head unknown) when the
  source could not list local history, and `null` only when a successful list proved the history empty.
- `tools/moves/editorVersionWriter.ts`: an unresolved session (`revision === undefined`) reads the
  recovered head before writing or before a Ready check, instead of treating it as an "another tab"
  conflict. An unseen import (new ID) still conflicts if a head now exists.
- Updated the existing failed-list assertion in `tests/editorMoveSource.test.ts` to expect `undefined`.

## Regression test

`tests/editorVersionWriter.test.ts`: `a recovered history list after an unavailable open saves with the
actual head instead of conflicting`.

It opens `body_slam` through `editorMoveSource` while `list` throws, adopts the source history, observes
the writer with `sourceRevision(opened)`, recovers storage with revision 1 already present, and asserts the
next `write` succeeds and appends revision 2. It fails before the fix and passes after.

## Verification

- Focused: `pnpm exec vitest run tests/editorVersionWriter.test.ts tests/editorMoveSource.test.ts` — 13/13.
- `pnpm check` — typecheck, oxlint, file-size and tests passed (159 files / 881 tests, up from 880).
- `pnpm format:check` — format ok (6 changed code files).

Model-free logic evidence only; not seen in a real browser, real roster or phone. Finding 2 (history
warnings keyed by move id staying after a successful list or non-catalog open) remains open.
