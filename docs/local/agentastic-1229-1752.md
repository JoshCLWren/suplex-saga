# Agentastic audit: local-history visibility in the editor move loader (December 29, 17:55)

Branch: `dot/local-agentastic-1229-1752`, based on current main `d288e9da` (`7731a44f` merge included).
No move data (including `moves/body_slam.json`), `dist/`, `assets/`, or version changes. No server was started.

## Scope

Reviewed the newest `origin/dot/local-*` branches and current main for an untested editor or move-loading
fault. The newest branch (`dot/local-agentastic-1229-1735`, selector face-sheet caching) is unrelated to
editor/move loading, and the sibling `dot/local-freebuff-1229-1734` was docs-only. The outstanding
editor move-loading lane was the Agentastic repair on `dot/local-agentastic-1229-1631` (`aef991d6`),
which Sol reviewed with changes requested on issue #620: the list/read fallback itself was safe, but a
listed draft/ready row whose `store.read` throws was silently skipped, an all-throwing local-only history
indistinguishable from a missing bundle, and the open/reopen notice never mentioned the unread row.

I claimed the follow-up on issue #620 before changing code.

## Reproduced first

Against current main, three focused reproduction tests in `tests/editorMoveSource.repro.test.ts` failed:

1. A `VersionStore` whose `list` throws rejected the load before the bundled `/moves/<id>.json` move
   could open (`storage unavailable`).
2. A throwing newest revision (`#2`) rejected the whole load instead of falling back to readable `#1`.
3. An all-throwing local history with no bundle rejected with only `Move unavailable` instead of saying
   saved versions could not be read.

The temporary reproduction file was removed after the failures were confirmed.

## Fix

- `tools/moves/editorMoveSource.ts`: treat a rejected `store.list` as unavailable history and continue to
  the bundle; skip a row whose `store.read` throws while retaining the newest raw revision for
  compare-and-append; record those read revisions as `unreadableReads` on the resolved snapshot. A
  missing bundle now reports whether local history was unavailable, whether stored unreadable/unsafe
  history was preserved, or how many saved versions could not be read.
- `tools/moves/editorHistoryNotice.ts` (new, one job): shared notice builder that reports preserved
  stored statuses and the specific saved revision numbers whose reads failed.
- `tools/moves/editorTimelinePanel.ts`: the open/reopen loop collects failed read revisions (including
  those reported by the source) and appends the notice to `Reopened local version #N` and to the
  available-file/bundled-version messages. An unavailable history list still shows its distinct
  `Local history unavailable:` state instead of looking like verified empty history.

This branch carries the earlier `aef991d6` fallback as the base for the changes-requested successor; it
replaces that unmerged branch rather than adding another copy of the fix.

## Regression tests

Added to `tests/editorMoveSource.test.ts`:

- Unavailable local history still opens the bundled move; a throwing row falls back to an older
  readable revision, keeps the newest raw head, and records the unread row.
- Unreadable local history is distinguished from verified empty history (all rows throwing, list
  throwing, and empty list produce different failures).
- The history notice names preserved statuses and unread saved versions, deduplicating revision numbers.

## Verification

- `pnpm check`: typecheck, lint, file-size check pass; 152 files, 839 tests (up from 836).
- `pnpm format:check`: pass (`4 changed code files`).
- No `moves/` production data, `dist/`, or `assets/` changed.
