# Agentastic audit: editor-to-game Ready/import path, bundled Ready override (December 29)

Branch: `dot/local-agentastic-1229-2101`. Test-only; no production source, move data, `dist/` or `assets/` were
changed. Branch base: `6b403099` (`dot/editor-integration`). A temporary editor server was started for a browser
probe and stopped; no server is left running.

## What was audited

The editor-to-game Ready/import path: the editor's `markReady` / `handoffReady` / loopback `readyInbox`, the
game's `loadMatchMoves` bundle-then-replay boot, `MoveImports` / `importStorage` (consent, stale tabs, corrupt,
quota and unavailable storage, history walk-back), and the match menu (`knownMoves`, `matchSpec`, `getMove` /
`findMove`).

Prior Agentastic audits already covered: reloaded multi-version history newest-first with Remove walk-back
(`f216ec39`), a reloaded Ready import for an editor-created ID with no bundled file (`1128cb2f`), a reloaded
Ready import for a built-in 3D move with no file (`efbba4b3`, unmerged), and the catalogue/import/checker/bundle
rules (`0f20881b`). The independent actual-browser receipts cover the real title-screen Import, reload and removal
flows.

## Gap found

Every boot-replay test that reloads a stored import over a **bundled** file used a bundled **Draft**
(`body_slam`). No test reloaded a stored Ready import over a bundled **Ready** file, which is the production state
as soon as a shipped move is promoted to Ready.

That is a real failure mode of the Ready/import path:

- Boot order in `loadMatchMoves` is bundle every file first, then replay stored imports. If that order (or the
  latter-wins `MoveImports`/`knownMoves` de-duplication) regressed, a user's imported Ready edit would silently
  revert to the shipped Ready move after a fresh game boot, and the match menu would offer the wrong name/rules.
- After Remove, `MoveImports` must restore the bundled **Ready** file (not hide it), so the shipped move stays
  selectable instead of disappearing from the menu.

## Regression test

Added one test to `tests/moveMenuLoading.test.ts`:
`a reloaded Ready import overrides a bundled Ready file and Remove restores the shipped Ready`.

It persists a strictly valid stored import (power 7, renamed) over a bundled Ready `body_slam` (power 5), replays
storage into a fresh `MoveImports` mirroring the boot loop (bundle first, then rows), and asserts:

- `matchFiles.get('body_slam')`, `knownMoves` and `getMove('Body Slam')` all use the imported Ready spec,
- `remove('body_slam')` returns `{ removed, restored: bundled, source: 'bundle' }`,
- the catalogue, menu and `getMove` then use the restored shipped Ready spec.

## Verification

`pnpm check` passed: typecheck, oxlint, file-size check, and 846 tests / 154 files (one new test; the touched file
is 10/10). `pnpm format:check` passed (`format ok (1 changed code files)`). A separate disposable-browser probe
of the newly created draft → Ready path also succeeded (no source fault found). Model-free logic evidence only; no
real-roster/phone claim, no merge, `moves/body_slam.json` untouched, `dist/` and `assets/` unstaged.
