# Agentastic audit: duplicated unreadable-history notice on open (December 29, 19:05)

Branch: `dot/local-agentastic-1229-1856`, based on main `b37d7f16` with the two unmerged #620 follow-up
commits from `dot/local-agentastic-1229-1840` cherry-picked (`8d8a6c7b`, `04196725`) so this audit can
exercise that branch's new notice code. No move data (including `moves/body_slam.json`), `dist/`, `assets/`
or version changes. No server was started.

## Scope

Reviewed the newest unmerged `origin/dot` branch, `dot/local-agentastic-1229-1840` at `04196725`, and
current main `b37d7f16`, focusing on the new failed-read history notice and the editor/move-loading paths.
Existing Agentastic coverage already exercises the ID-keyed failed-read set, fallback from unreadable rows,
unavailable history versus empty history, the unbundled editor-created move replay/removal, and multi-version
import restoration. This audit does not repeat those.

I claimed issue #620 (comment `8205521867`) before changing code.

## Reproduced first

The new `editorTimelinePanel.opened` code paints the source-known unreadable warning synchronously:

```
state.textContent = knownUnread.length ? unavailableNotice(undefined, knownUnread) : '';
```

After the awaited history list/read, when no readable version is restored, it did:

```
state.textContent = (state.textContent || 'Showing available file') + notice();
```

When the newest row still cannot be read and a bundled file is shown, the synchronous warning and the final
notice describe the same failed read, so the output repeated it:

    ; 1 saved version(s) could not be read (#2).; 1 saved version(s) could not be read (#2).

Added a focused regression in `tests/editorMoveSource.test.ts` for the exact synchronous-then-refresh
composition. It failed first (`withHistoryNotice is not a function`) because the composition had no seam that
preserved an unrelated save-failure message while replacing the duplicate warning.

## Fix

- `tools/moves/editorHistoryNotice.ts`: added `withHistoryNotice(text, initial, notice)`. If the status still
  holds only the synchronous unreadable notice, it is replaced by `Showing available file` plus the final
  notice; any unrelated message (for example a failed save) is kept and the final notice appended once.
- `tools/moves/editorTimelinePanel.ts`: remember the initial text and use `withHistoryNotice` when the final
  list/read notice is applied. A successful re-read also removes that revision from the local failed set so a
  refreshed notice cannot claim a revision just read successfully is still unreadable.

## Verification

- Focused: `pnpm exec vitest run tests/editorMoveSource.test.ts` — 9/9 pass (the new regression was failing
  before the helper existed).
- `pnpm check` passes: typecheck, lint, file-size checks and **153 files / 847 tests**.
- `pnpm run format:check` passes (4 changed code files).
- No `moves/` production data, `dist/`, `assets/` or version changes.
