# Agentastic audit: failed local history reads must not block opening a move (December 30, 2026)

Branch: `dot/local-agentastic-1230-0218`. Issue #620 claimed before work. Based on the newest branch
`dot/local-agentastic-1230-0200` (`ff005b22`, current main 0.112.1 `1e4fd817` plus the Ready-session fixes).
No production move data (`moves/body_slam.json` untouched), `dist/`, `assets/` or `package.json` version
changes. No server was started. No merge.

## Scope

- Newest unmerged code: `origin/dot/local-agentastic-1230-0200` + current main `origin/main` (`1e4fd817`).
- Freebuff's [02:10 review](docs/local/freebuff-1230-0210.md) still lists Finding 2 as present in this tree:
  `editorMoveSource.ts` did not catch `store.list` / `store.read` failures.

## Real failure reproduced

`tools/moves/editorMoveSource.ts` awaited `store.list` and every listed `store.read` unguarded:

- With a transient `store.list` error, opening `body_slam` rejected with `IndexedDB read failed` instead of
  loading the bundled move, so the editor could not open the move at all.
- With revisions `[2, 1]` where reading #2 throws and #1 is a valid older move, opening rejected instead of
  showing #1. The old snapshot was not lost, but unavailable storage made the move unopenable.

Both were reproduced first in `tests/editorMoveSource.test.ts` (2 failed / 4 passed before the fix).

## Fix

- `tools/moves/editorMoveSource.ts`: catch local-history list/read failures. A failed list still loads the
  bundle; a failed row read is skipped so older readable versions or the bundle can open. The raw history
  head (`rows[0]?.revision`) is still kept as the compare-and-append expected revision. Specific recovery
  errors now name unavailable history, preserved unreadable/unsafe rows, and unreadable revisions. History
  problems are stored on the resolved snapshot and only published when the editor adopts it
  (`adoptSourceHistory`), so a stale source resolution cannot overwrite the active move's warning.
  Failed-read revisions are keyed by move id, so derived edits keep the warning until a verified read clears it.
- `tools/moves/editorHistoryNotice.ts` (new, small): formats preserved/unreadable/unavailable history notices
  and composes the final notice without duplicating the synchronous one.
- `tools/moves/editorTimelinePanel.ts`: shows the source-known history notice synchronously on open, carries
  failed-read revisions through edits/saves/Ready via the writer notice, and only clears a failed-read marker
  after the read is confirmed for the current snapshot (a delayed stale read can no longer erase it).

## Regression tests added (`tests/editorMoveSource.test.ts`)

- a failed local history listing still opens the bundled move and flags history unavailable;
- a failed read of the newest row falls back to the older readable revision while retaining raw head #2 and
  the failed-read warning;
- a failed source resolution never overwrites an adopted history warning, and adoption clears it;
- a failed re-read stays reported for later derived documents until a verified read clears it;
- history notice text and non-duplication.

## Verification

- Focused before fix: `tests/editorMoveSource.test.ts` 2 failed / 4 passed.
- After fix: `pnpm exec vitest run tests/editorMoveSource.test.ts` — 9/9 pass.
- `pnpm check`: typecheck, oxlint, file-size and **159 files / 880 tests** pass.
- `pnpm format:check`: format ok (6 changed code files).

Model-free logic evidence only; not seen in a real browser or phone.
