# Agentastic audit: restored Ready import re-offered in the match menu (December 29)

Branch: `dot/local-agentastic-1229-2220` (based on `dot/editor-integration` at `6b403099`). Test-only; no
production source, move data (`moves/body_slam.json` untouched), `dist/` or `assets/` changed. No server was
started. No merge.

## Audit

Reviewed the editor-to-game Ready/import path: the editor Ready handoff and loopback inbox, the game's
`loadMatchMoves` bundle-then-replay boot, `MoveImports`/`importStorage` and the match menu (`knownMoves`,
`matchSpec`, `findMove`/`getMove`). Prior audits already cover reloaded multi-version walk-back, a reloaded
unbundled new-ID Ready import, a reloaded Ready import over a bundled Draft, a Ready import over a built-in 3D
move with no file, a Ready import over a bundled Ready file, consent/stale/corrupt/quota storage and the real
browser Import/remove flows.

## Real failure mode not covered

A user can import a Ready export and later import a work-in-progress **Draft** over it (consent: "it will
disappear from matches"). In that state `knownMoves` hides the move. Clicking **REMOVE / RESTORE** on the Draft
must put the earlier imported Ready version back in the match menu. No test asserted the menu after that
restore: the existing multi-version menu test restores a Draft (still hidden), and the browser history test
checks only the status text after restoring a Ready. A regression that failed to re-insert a restored import into
the catalogue (or to re-check an import's Ready status in `knownMoves`) would leave the move invisible in matches
until a reload.

## Regression test

Added one test to `tests/moveMenuLoading.test.ts`:
`removing a stored Draft import restores the earlier imported Ready to the match menu`.

It persists a history `[Ready, Draft]` over a bundled Draft `body_slam`, replays it into a fresh `MoveImports`,
asserts the menu hides the Draft-shadowed id, then asserts Remove restores the Ready import and `knownMoves`
offers exactly its `matchSpec`, and that removing the last import falls back to the bundled Draft (hidden).

No source fault was found; the test locks in the restore-to-menu behaviour.

## Verification

- `pnpm vitest run tests/moveMenuLoading.test.ts`: 10/10 passed.
- `pnpm check`: typecheck, lint, file-size and 846 tests / 154 files passed (up from 845 / 154).
- `pnpm format:check`: format ok.
- Model-free logic evidence only; no real-roster or phone claim.
