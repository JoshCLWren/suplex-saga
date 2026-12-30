# Agentastic audit: stale local-history warning after a successful list (December 30, 2026)

Branch: `dot/local-agentastic-1230-0328`. Base: `origin/main` `1e4fd817` (0.112.1) merged with the newest
`origin/dot/local-agentastic-1230-0314` (`a8d4623b`). No move data (`moves/body_slam.json` untouched), `dist/`,
`assets/` or `package.json` changes. No server was started.

Issue claimed and updated: #680.

## Fault found and fixed

`tools/moves/editorMoveSource.ts` kept `listUnavailable` (and per-id `unread`) in module maps that only
`adoptSourceHistory()` cleared. A transient list failure therefore left `; local history is unavailable.` painted
even after `store.list()` succeeded again. This was still present on the newest local branch (`0314`) and on main.

Reproduced with a fake store (first `list()` throws, later returns `[]`): after `editorMoveSource` +
`adoptSourceHistory`, `historyUnavailable` stayed true and `unavailableNotice(rows, [], true)` still reported
`; local history is unavailable.` even though `store.list()` had just succeeded.

Fix:

- `editorMoveSource.ts` now exports `historyListed(id, rows)` (clears the failed-list flag and drops unreadable-read
  warnings for revisions that are no longer listed) and `listHistory(store, id)` (calls `store.list` and records the
  successful listing).
- `editorTimelinePanel.ts` now lists via `listHistory`, so the timeline panel's own `show()` and the version writer's
  post-save `show()` both clear a stale failure. Its `opened()` path also clears the stale initial notice when the
  list turns out to succeed.

## Regression coverage

- `tests/editorMoveSource.test.ts`: a successful `listHistory` clears `historyUnavailable` and yields no notice;
  a successful listing drops unreadable-read warnings for revisions no longer present.
- `tests/editorVersionWriter.test.ts`: a non-catalog import after an unavailable open ends with `Draft saved`
  instead of `Draft saved; local history is unavailable.` once the save's list succeeds.

With the clearing logic temporarily removed, those 4 new assertions fail (`Draft saved; local history is unavailable.`
and the stale notice); with the fix they pass.

## Verification

`pnpm check` passes: 159 files, 884 tests, typecheck, oxlint and file-size checks included. `pnpm format:check`
passes. Not checked: browser UI/real-model rendering (pure store logic and fake-store tests only).
