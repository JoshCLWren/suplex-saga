# Agentastic audit: editor-to-game Ready/import path, built-in move override (December 29)

Branch: `dot/local-agentastic-1229-1942`. Test-only; no production source, move data, `dist/` or `assets/` were
changed. No server was started. Branch base: `6b403099` (`dot/editor-integration`).

## What was audited

The editor-to-game Ready/import path: the editor's `markReady` / `handoffReady` / loopback `readyInbox`, the
game's `loadMatchMoves` bundle-then-replay boot, `MoveImports` / `importStorage` (consent, stale tabs, corrupt,
quota and unavailable storage, history walk-back), and the match menu (`knownMoves`, `matchSpec`, `getMove` /
`findMove`).

Prior Agentastic audits already covered: reloaded multi-version history newest-first with Remove walk-back
(`f216ec39`), a reloaded Ready import for an editor-created ID with no bundled file (`1128cb2f`), and the
catalogue/import/checker/bundle rules (`0f20881b`). The independent actual-browser receipts cover the real
title-screen Import, reload and removal flows.

## Gap found

Every boot-replay and match-menu test used an ID that is either backed by a file in `moves/` (`body_slam`) or is a
brand-new unbundled ID (`editor_new_slam`). No test covered a Ready import whose ID is one of the **built-in 3D
moves** (`THREE_D_MOVE_IDS`, e.g. `quick_jabs`) with **no file in `moves/`**.

That is a real failure mode of the Ready/import path:

- `knownMoves` builds the menu from the unit's named moves, the built 3D list, then `matchFiles.ready()`. If the
  file (not the built-in) stopped winning the de-duplication, or if the menu filter treated `is3DMove` as enough,
  a Ready import for a built-in ID would be silently ignored and the match would use the old built-in spec.
- After Remove there is no bundled file to restore (`MoveImports.remove` returns no `restored`), so the menu must
  fall back to `is3DMove`/`MOVES`. If it did not, removing the import would leave the built-in move missing from
  the match menu.

## Regression test

Added one test to `tests/moveMenuLoading.test.ts`:
`a reloaded Ready import overrides a built-in 3D move and Remove restores the built-in`.

The test persists a strictly valid Ready `quick_jabs` import (power 9) with no bundled file, replays storage into
a fresh `MoveImports` mirroring the boot loop, and asserts:

- `matchFiles.get('quick_jabs')` is the imported move,
- `knownMoves` offers exactly the imported `matchSpec` (not the built-in), and `getMove('Quick Jabs')` resolves to it,
- `remove('quick_jabs')` returns `{ removed: imported }` with no bundled restoration,
- the catalogue, menu and `getMove` then return the original built-in 3D move unchanged.

## Verification

`pnpm check` passed: typecheck, oxlint, file-size check, and 846 tests / 154 files (one new test; the touched file
is 10/10). `pnpm format:check` passed (`format ok (1 changed code files)`). No source fault was found in the
audited path; this locks in the built-in precedence and restoration behaviour. Model-free logic evidence only; no
real-roster/phone claim, no merge, `moves/body_slam.json` untouched, `dist/` and `assets/` unstaged.
