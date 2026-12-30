# Agentastic audit: unreadable revision visibility through edits (December 29, 18:45)

Branch: `dot/local-agentastic-1229-1840`, based on main `b37d7f16` (PR #675 merged) with the unmerged
changes-requested `#620` fix `a68dde75` (`dot/local-agentastic-1229-1752`) cherry-picked as its base.
No move data (including `moves/body_slam.json`), `dist/`, `assets/` or version changes. No server was started.

## Scope

Inspected the open pull requests and the newest `origin/dot` branches. The newest unreviewed dot code path was
the changes-requested follow-up on issue #620 (`dot/local-agentastic-1229-1752`, head `a68dde75`), which had a
bounded missing regression noted in Terra's #620 review: the failed-read revision set was keyed to the exact
`Move` snapshot in a `WeakMap`, so an ordinary edit (`markReady`, `addKey`, drag/Undo, a Ready save) derived a
new snapshot whose `unreadableReads` was empty. The reopen/save notice then lost the "could not be read" revision
and the editor could show only its preserved/unsafe counts, or the warning could disappear entirely after an
immediate edit during the delayed list/read.

I claimed issue #620 (comment `8205143115`) before changing code.

## Reproduced first

Added one focused reproduction to `tests/editorMoveSource.test.ts` and ran it against the cherry-picked
`a68dde75` tree:

- `editorMoveSource` resolved a move from a fake store where revision #2's `read` throws and #1 is readable, so
  `unreadableReads(opened)` was `[2]`.
- A derived snapshot (`{ ...opened, name: ... }`, the shape every edit produces) returned `unreadableReads` `[]`,
  failing `expect(unreadableReads(edited)).toEqual([2])`.

That is the snapshot-keyed loss the review described; without a fix the failed revision is lost on the next edit
and the writer's `unavailableNotice(rows)` has no way to mention it.

## Fix

- `tools/moves/editorMoveSource.ts`: key the failed-read set by move ID instead of snapshot identity so an edited
  snapshot keeps the known failures until a fresh verified read succeeds. Added `recordUnreadableRead` and
  `resolvedUnreadableRead`; a new source resolution replaces the set (or clears it when no rows failed).
- `tools/moves/editorTimelinePanel.ts`: the writer's notice closure now includes `unreadableReads` for the active
  move, a freshly resolved snapshot paints its unreadable notice synchronously before pending writes/list
  refresh, and each successful `store.read` clears that revision while a throwing read records it.
  The existing `editorHistoryNotice` formatting is unchanged.

## Regression tests

- New in `tests/editorMoveSource.test.ts`: an unreadable saved revision (#2) stays reported after an edit derives
  a new snapshot, the notice names `#2`, and a fresh source resolution where #2 is readable clears the failure.
- The existing 3 tests added by `a68dde75` remain (list/read fallback, unavailable vs empty history, notice
  formatting).

## Verification

- Focused: `pnpm exec vitest run tests/editorMoveSource.test.ts` — 8 cases pass (1 reproduction added).
- `pnpm check`: typecheck, lint and file-size checks pass; **153 files / 846 tests** pass.
- `pnpm format:check`: pass (4 changed code files).
- No `moves/` production data, `dist/`, `assets/` or version changes.

The remaining review request (a DOM-level fake-store timeline/writer sequence) is not covered by a headless test;
the writer closure now reads the ID-keyed set, so the saved/Ready message keeps the failed revision.
