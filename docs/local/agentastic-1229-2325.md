# Agentastic audit: bundled Ready move restored to matches after Draft removal (December 29)

Branch: `dot/local-agentastic-1229-2325` (based on `dot/editor-integration` at `6b403099`). Test-only; no
production source, move data (`moves/body_slam.json` untouched), `dist/` or `assets/` changed. No server was
started. No merge.

## Audit

Reviewed the editor-to-game Ready/import path: the editor's Ready handoff (`handoffReady`, `markReady`,
`exportMove`) and loopback inbox (`readyInbox`, `localEditorRequest`), the game's `loadMatchMoves`
bundle-then-replay boot, `MoveImports`/`importStorage`, and the match menu (`knownMoves`, `matchSpec`,
`findMove`/`getMove`). Prior audits and tests cover reloaded multi-version walk-back, a reloaded unbundled
new-ID Ready import, a Ready import over a built-in 3D move with no file, a Ready import over a bundled Draft or
bundled Ready file, restoring an earlier imported Ready after removing a Draft, consent/stale/corrupt/quota
storage and the browser Import/remove flows.

## Real failure mode not covered

Once a shipped move is promoted to Ready, a user can import a work-in-progress **Draft** over it (with consent;
the move disappears from matches). Clicking **REMOVE** on that Draft must restore the *bundled* Ready move and
put it back in the match menu. No test asserted the menu across this cycle: the catalogue-level consent test
checks `catalogue.ready()` but not `knownMoves`, the bundled-Ready reload test restores a Ready after a *Ready*
import, and the multi-version test restores a bundled *Draft*. A regression in `knownMoves`' file-status filter
or in `MoveImports.remove`'s bundle restoration would leave the shipped Ready move invisible in matches until
reload.

## Regression test

Added one test to `tests/moveMenuLoading.test.ts`:
`a stored Draft import hides a bundled Ready file from matches and Remove restores it`.

It persists a Draft import for `body_slam` over a bundled Ready `body_slam`, replays storage into a fresh
`MoveImports` (the same order as `loadMatchMoves`), asserts `knownMoves` hides the id, asserts Remove returns
the bundled Ready with `source: 'bundle'` and the menu offers exactly its `matchSpec`, then asserts a second
Remove is undefined.

No source fault was found in this path; the test locks in the hide/restore behaviour.

## Observation (not changed)

`MoveImports.prepare` only sets `hides` from the catalogue, so a Draft imported over a built-in 3D move with no
bundled file would hide that move without the "It will disappear from matches" confirmation. Current `moves/`
has a file for every built-in 3D move, so this is a latent inconsistency, not a present failure; no production
source was changed here.

## Verification

- `pnpm vitest run tests/moveMenuLoading.test.ts`: 10/10 passed.
- `pnpm check`: typecheck, lint, file-size and 846 tests / 154 files passed (up from 845 / 154).
- `pnpm format:check`: format ok (1 changed code file).
- Model-free logic evidence only; no real-roster or phone claim.
