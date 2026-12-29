# Agentastic audit: editor-to-game Ready/import reload history (December 29)

Branch: `dot/local-agentastic-1229-1718`, based on `9828b4a9`. Claimed on
[#618](https://github.com/JoshCLWren/suplex-saga/issues/618#issuecomment-8203248247) before work. No production
source, move data, `dist/` or `assets/` were changed. No server was started.

## What was audited

The path a move takes from the editor's Ready/export to the game's Import button and match menu:

- `src/data/moveFile/imports.ts` (`MoveImports`: bundle, prepare/consent, accept history, remove/restore).
- `src/data/moveFile/importStorage.ts` (localStorage read/write, stale compare, corrupt recovery).
- `src/ui/importMoves.ts` (boot replay: bundled files first, then saved imports in stored order; UI actions).
- `src/data/moveFile/catalogue.ts`, `src/data/moves/index.ts`, `src/scenes/battle/unitRules.ts` (ready selection).

The existing tests already cover: consent for a Draft over a Ready, Ready-over-Ready replacement, nested
Replace/Remove history in one session, corrupt/unavailable/quota storage, stale tabs, late file reads, the
single-import reload, and the real bundled inventory. They did **not** cover what happens on a fresh game boot when
the stored import history holds more than one version of the same move.

## Failure mode locked in

A real session stores more than one version of a move: for example the owner imports a polished Draft, later marks a
newer version Ready and imports it too, then reloads the game. On boot the game must replay the stored history in
order so the **newest** version becomes the effective move, and **REMOVE / RESTORE** must step back through the
earlier imported versions before falling back to the bundled file (a Draft, hidden from matches). If boot replay
used the oldest row, or Remove skipped straight to the bundle, a reload would silently downgrade Josh's Ready move
back to an old Draft or reveal the pre-import bundle.

## Regression test

Added one test to `tests/moveMenuLoading.test.ts`:

`a reloaded multi-version import history applies the newest version and Remove walks back through imports`

It persists `[draft, ready]` for `body_slam`, builds a fresh `MoveImports`, bundles the Draft file, replays the
stored rows the way `loadMatchMoves` does, then asserts:

- `knownMoves` offers the **newest** (Ready) import after reload, not the earlier Draft.
- The first `remove` restores the earlier imported Draft and hides the move from the match menu.
- The second `remove` restores the bundled Draft; a third returns `undefined`.

The behaviour passed against the current implementation; the test fails if reload order or walk-back changes.

## Evidence

- `pnpm check` passed: typecheck, lint, file-size check, and 836 tests across 152 files (up from 835 / 152).
- `pnpm format:check` passed (`format ok`, 1 changed code file).
- Only `tests/moveMenuLoading.test.ts` was modified; no move JSON, `dist/` or `assets/` files were staged or
  committed. This is model-free logic evidence; it does not claim real-roster or physical-phone verification.
