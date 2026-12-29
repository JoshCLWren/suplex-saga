# Agentastic audit: editor-to-game Ready/import path (December 29, 15:44)

Branch: `dot/local-agentastic-1229-1516`, based on `d29449a4`. No move data, `dist/` or `assets/` were changed.
Every server started for a browser check was stopped afterwards; nothing was merged or pushed to another branch.

## Scope

I read and exercised the full editor-to-game Ready/import path:

- Editor Ready/export: `tools/moves/editorTimelinePanel.ts`, `editorTransport.ts`, `editorEdit.ts`, `editorTimeline.ts`
  (`markReady`), `editorReadyHandoff.ts`.
- Local queue: `tools/move-editor/ready-inbox.mjs`, `local-editor-request.mjs`, `serve.mjs`.
- Game load/import: `src/ui/importMoves.ts`, `src/data/moveFile/imports.ts`, `importStorage.ts`, `catalogue.ts`,
  `check.ts`.
- Match selection and playback after import: `src/data/moves/index.ts`, `src/scenes/battle/unitRules.ts`
  (`knownMoves`), `src/scenes/stage/modelMove.ts`, `src/scenes/three/fromFile/matchPlayback.ts`.

The pure catalogue, import-history, storage-recovery, Ready client and Ready server modules already have high
coverage (`imports.ts` 100% lines, `importStorage.ts` 100%, `ready-inbox.mjs` ~96% in focused runs) and
existing tests cover consent, history restore, stale tabs, corrupt storage backup/reset and quota. I found no new
source fault in those modules after reading them against the documented behaviour.

## What was verified in real Chromium

All checks used a disposable Google Chrome profile and reference geometry where stated; the real model packs were
present in `assets/3d/packs`, and no production move was edited.

- `tools/move-editor/acceptance/ready-handoff.mjs` against a temporary `SUPLEX_READY_INBOX`: **PASS** — Ready
  saves, queues the exact exported snapshot, is idempotent, refuses to queue after a failed save, retries, and
  keeps the queued snapshot after reload.
- `tools/playtest/game-import-history.mjs` against the built game on a local port: **PASS** — stale-tab refusal,
  same-status consent, four-version history, stepwise restore, malformed-row preservation, raw backup/reset consent
  and quota distinction.
- `tools/move-editor/acceptance/browser.mjs` + `check-playback.ts`: **PASS** — editor editing/new move/Ready/export/
  reimport, plus the two exported Ready files played through the game catalogue and production `filePlayback`
  (3 outcomes × 3 size pairings).
- End-to-end Ready export → game title-screen Import → match menu (`body_slam`): exported the editor's Ready
  `body_slam.json`, imported it into the game, confirmed `Body Slam is available in matches.`, saw
  `[data-menu="move:body_slam"]` in a fresh 1v1 match, selected it, and observed the file poser run to 4000 ms
  (`Probe Play hits the BODY SLAM! 16 DMG!`) with zero page errors.
- End-to-end **new move**: created `probe_new_slam` in the editor's New move studio, clicked Ready (queued),
  exported Ready JSON, imported into the game, saw `Probe New Slam is available in matches.`, and saw
  `move:probe_new_slam` in the match menu. After a page reload the stored import was still listed
  (`Probe New Slam (Ready)`) and still selectable in a new match.

## Untested failure mode covered

No reload regression test existed for the **editor-derived Ready import surviving a game reload**: the pure tests
imported into one live catalogue/book, and the browser import test did not assert the match menu after a reload.
If boot ever applied bundled files after stored imports, or stopped replaying stored imports through
`MoveImports.accept`, the import list would still show the move in storage while the match menu silently lost it.

Added one regression test to `tests/moveMenuLoading.test.ts`: persist a Ready `body_slam` import over a bundled
Draft, rebuild the catalogue/book the way a reload does (bundle files first, then replay storage rows), assert
`knownMoves` offers the imported specification, then `remove` and assert the bundled Draft returns and the move
leaves the menu.

## Verification

- `pnpm check`: **148 files, 820 tests** (up from 819), typecheck/lint/file-size checks pass.
- `pnpm format:check`: pass (`1 changed code files`).
- Only `tests/moveMenuLoading.test.ts` and this note changed.
