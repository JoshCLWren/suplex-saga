# Agentastic audit: reloaded Draft over a bundled Ready move (December 30, 2026)

Branch: `dot/local-agentastic-1230-0256`. Test-only; no production source, move data (`moves/body_slam.json`
untouched), `dist/` or `assets/` changed. No server was started. No merge. Written December 30, 2026, 03:03 CST.

## Scope

Audited the editor-to-game Ready/import path:

- the editor's Ready save/handoff and loopback inbox (`tools/moves/editorTimelinePanel.ts`,
  `tools/moves/editorVersionWriter.ts`, `tools/moves/editorReadyHandoff.ts`,
  `tools/move-editor/ready-inbox.mjs`);
- the game's bundle-then-replay boot (`src/ui/importMoves.ts`, `src/data/moveFile/imports.ts`,
  `src/data/moveFile/importStorage.ts`, `src/data/moveFile/catalogue.ts`);
- the match menu (`src/scenes/battle/unitRules.ts` `knownMoves`, `matchSpec`, `findMove`/`getMove`).

The current tree's tests already cover a stored Ready import over a bundled Draft after reload, a multi-version
`[Draft, Ready]` walk-back over a bundled Draft, an unbundled editor-created ID, a Ready import over a bundled
Ready (once), and invalid/damaged replacement handling.

## Gap found

No test ran a **stored Draft import over a bundled Ready move across a reload**. Once a shipped move is promoted
to Ready, the owner's edit loop is: import a Draft to polish it (the confirmation says it will disappear from
matches), close the game, reopen it, and later Remove the import. On boot the bundled Ready file must not
re-expose the move while the stored Draft override is active, and Remove must bring the shipped Ready back into
the match menu. A regression in bundle-then-replay order, the `knownMoves` file-status filter, or
`MoveImports.remove`'s bundle restoration would silently re-enable the unpolished move or leave the shipped
move hidden after Remove.

## Regression test added

`tests/moveMenuLoading.test.ts`: `a stored Draft hides a bundled Ready move after reload and Remove restores the
shipped Ready`.

It persists a Draft override for `body_slam`, simulates the real boot order (bundle the shipped Ready file
first, then replay the stored row into a fresh `MoveImports`), and asserts:

- `matchFiles.get('body_slam')` is the stored Draft and `knownMoves` does not offer it;
- Remove restores the bundled Ready with `source: 'bundle'`, and the menu offers exactly its `matchSpec`;
- a second Remove returns `undefined`.

The test fails if boot replay lets the bundle win over the stored Draft, if the match menu exposes a file whose
active status is Draft, or if Remove fails to restore the bundled Ready.

## Verification

- Focused: `pnpm exec vitest run tests/moveMenuLoading.test.ts` — 10/10 passed.
- `pnpm check` — typecheck, oxlint, file-size and tests passed (154 files, 846 tests, up from 845).
- `pnpm format:check` — format ok (1 changed code file).

No source fault was found on this path; the test locks the boot-order and Remove behavior in place. Model-free
logic evidence only, not a real-roster or phone claim.
