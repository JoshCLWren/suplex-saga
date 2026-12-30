# Agentastic audit: game boot replay of a damaged stored move import

Branch: `dot/local-agentastic-1230-0032`. Test-only; no production source, move data, `dist/` or `assets/`
changed. No server was started. No merge.

## Scope

Audited the editor-to-game Ready/import path: the editor's Ready export and loopback inbox
(`tools/moves/editorTimelinePanel.ts`, `tools/moves/editorReadyHandoff.ts`, `tools/move-editor/ready-inbox.mjs`),
the game's boot replay (`src/ui/importMoves.ts`, `MoveImports`, `importStorage`), and the match menu
(`knownMoves`, `matchSpec`, `findMove`/`getMove`).

Existing tests already cover: multi-version reload walk-back, an unbundled editor-created Ready ID
reload/removal, a Ready import over a built-in 3D move with no file, a Ready import over a bundled Draft or
bundled Ready, a stored Draft hiding a bundled Ready and Remove restoring it, restoring an earlier imported Ready
after Draft removal, consent on same-status replacement, stale-tab/consent races, corrupt/quota/unavailable
storage, and the real browser Import/remove/reload flows.

## Gap found

No test booted the game with a **damaged stored import row for a shipped move**. `MoveImports.accept` validates
each stored row through `readMove`, and `loadMatchMoves` replays stored rows after the bundled files. If replay
ever applied an invalid stored row over the bundle, or threw while replaying it, the shipped Ready move would
disappear from matches or the game would fail to start after a damaged import is saved. The corrupted row must
also stay untouched in storage when the user later imports a valid replacement, so its bytes remain recoverable.

## Regression test added

`tests/moveMenuLoading.test.ts`: `a damaged stored import does not replace the shipped move at boot and stays
beside a later valid import`.

It boots a fresh `MoveImports` with a bundled Ready `body_slam` and a stored row whose `results` are empty for the
same id (plus `null`). It asserts:

- boot replay skips the damaged rows and the catalogue, `matchFiles` and `knownMoves` still offer the shipped
  Ready move;
- a later valid Ready import for `body_slam` persists with `persistImportHistory`, leaves the damaged row and
  `null` in place, and the match menu then offers the imported move.

The test fails if stored-row replay starts applying invalid imports, throws, silently drops the damaged row, or
stops re-checking Ready status in the menu.

## Verification

- Focused: `pnpm exec vitest run tests/moveMenuLoading.test.ts` — 10/10 passed.
- `pnpm check` — typecheck, lint, file-size and tests passed (154 files, 846 tests, up from 845).
- `pnpm format:check` — format ok (1 changed code file).

No source fault was found in this path; the test locks the intended boot-replay behaviour in place. Model-free
logic evidence only, not a real-roster/phone claim.
