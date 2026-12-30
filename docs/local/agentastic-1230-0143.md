# Agentastic audit: reloaded Draft + Ready promotion over a bundled Ready (December 30, 2026)

Branch: `dot/local-agentastic-1230-0143`. Test-only; no production source, move data (`moves/body_slam.json`
untouched), `dist/` or `assets/` changed. No server was started. No merge. Written December 30, 2026, 01:49 CST.

## Audit

Audited the editor-to-game Ready/import path: the editor's Ready handoff and loopback inbox
(`tools/moves/editorTimelinePanel.ts`, `tools/moves/editorReadyHandoff.ts`, `tools/move-editor/ready-inbox.mjs`),
the game's `loadMatchMoves` bundle-then-replay boot, `MoveImports`/`importStorage`
(`src/data/moveFile/imports.ts`, `importStorage.ts`), and the match menu (`knownMoves`, `matchSpec`, `findMove`/`getMove`).

Existing tests on this tree already cover: a single stored Ready import over a bundled Draft after reload,
multi-version walk-back over a bundled Draft, an unbundled editor-created Ready ID, consent for Draft/Ready
overrides, stale-tab refusal, and corrupt/quota/unavailable storage.

## Gap found

No test covered the actual owner loop once a shipped move is **Ready**: shipped Ready -> import a Draft to polish
-> import the polished Ready promotion -> reload -> Remove walks back. On this path the menu must show the
promotion, hide the move when Remove reveals the older imported Draft, and put the **shipped Ready** back into
`knownMoves` when Remove exhausts the imports. A regression in boot replay ordering, `MoveImports.remove`'s
import-vs-bundle restoration, or `knownMoves`'s file-status filter would either keep the shipped Ready hidden
after rollback or make the Draft visible in matches.

## Regression test added

`tests/moveMenuLoading.test.ts`:
`a reloaded Draft and Ready promotion over a bundled Ready walks back through the Draft to the bundle`.

It persists a `[Draft, Ready promotion]` history for `body_slam` over a bundled Ready `body_slam`, replays storage
into a fresh `MoveImports` in the same order as `loadMatchMoves`, and asserts:

- the newest stored promotion is the catalogue entry and the one `knownMoves` offers;
- the first Remove restores the earlier imported Draft and hides the id from matches;
- the second Remove restores the bundled Ready and puts its `matchSpec` back in the menu;
- a third Remove returns `undefined`.

## Verification

- Focused: `pnpm exec vitest run tests/moveMenuLoading.test.ts` — 10/10 passed.
- `pnpm check` — typecheck, lint, file-size and tests passed (154 files, 846 tests, up from 845).
- `pnpm format:check` — format ok (1 changed code file).

No source fault was found on this path; the test locks the intended reload/Remove walk-back behaviour in place.
Model-free logic evidence only, not a real-roster/phone claim.
