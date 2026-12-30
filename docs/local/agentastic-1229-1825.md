# Agentastic audit: editor-created Ready move through the game import replay (December 29)

Branch: `dot/local-agentastic-1229-1825`. Added one regression test; no production source, move data, `dist/` or
`assets/` were changed. No server was started. Issue: #618 (claimed 18:25 CT, comment 8204691109).

## What was audited

The editor-to-game Ready/import path on the current tree:

- Editor: `markReady`, `exportMove` and the local `handoffReady` queue (`tools/moves/editorTimelinePanel.ts`,
  `tools/moves/editorEdit.ts`, `tools/moves/editorReadyHandoff.ts`, `tools/move-editor/ready-inbox.mjs`) share
  `readMove` with the game.
- Game: `loadMatchMoves` bundles `moves/*.json`, replays `suplex.move-imports.v1` rows, and wires the Import Move
  button (`src/ui/importMoves.ts`, `src/data/moveFile/imports.ts`, `src/data/moveFile/importStorage.ts`).
- Match menu: `knownMoves`, `findMove`, `matchSpec` and the `MoveStage`/`modelMove` dispatch
  (`src/scenes/battle/unitRules.ts`, `src/data/moves/index.ts`, `src/data/moveFile/catalogue.ts`).

Existing tests already cover consent for a Draft over Ready, stale tabs, corrupt/quota/unavailable storage, late
file reads, Remove walking back single and multi-version histories, and a reloaded Ready import for a bundled ID
(`body_slam`).

## Failure mode not covered

Every existing boot-replay and match-menu test imports an ID that already has a file in `moves/` (`body_slam`).
A move **created in the editor** has a brand-new ID with no bundled file. On reload, the stored row must still be
replayed into `matchFiles`, offered by `knownMoves` (the only source of a new move is `matchFiles.ready()`), and
removal must drop it from the catalogue entirely (there is no bundled file to restore) rather than leaving a
stale selectable move or restoring a built-in 2D move.

## Test added

One regression test in `tests/moveMenuLoading.test.ts`:
`a reloaded Ready import for a move created in the editor is selectable and fully removed`.

It stores a strictly valid Ready move `editor_new_slam` (no bundled file), replays storage on a fresh
`MoveImports` as `loadMatchMoves` does, and asserts the move is in `matchFiles`, is offered by `knownMoves` as its
`matchSpec`, that `MoveImports.remove` returns it with no restoration, that the catalogue and match menu drop it,
and that persisting the empty history clears its storage rows.

## Verification

- `pnpm check` passed: typecheck, lint, file-size check, **837 tests / 152 files** (up from 836), including the
  focused `tests/moveMenuLoading.test.ts` run (9/9).
- `pnpm format:check` passed (`format ok (1 changed code files)`).

No source fault was found in the audited path; the test locks in the new-ID boot replay and removal behaviour.
Model-free logic evidence only; no real-roster/phone claim, no merge.
