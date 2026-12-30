# Agentastic audit: editor-to-game Ready import rules gate (December 30)

Branch: `dot/local-agentastic-1230-0402`. Test-only; no production source, move data (`moves/body_slam.json`
untouched), `dist/` or `assets/` were changed. No server was started and no merge was made.

## What was audited

The editor-to-game Ready/import path: the editor's Ready validation and handoff
(`tools/moves/editorTimelinePanel.ts`, `editorReadyHandoff.ts`), the loopback Ready inbox
(`tools/move-editor/ready-inbox.mjs`), the game's boot bundle-then-replay (`loadMatchMoves`), `MoveImports`,
`importStorage`, and the match menu (`knownMoves`, `matchSpec`, `findMove`/`getMove`) plus the match rules gate
(`src/systems/moveRules.ts` `whyNot`).

Existing tests already cover consent for Draft-over-Ready and same-status replacements, multi-version import
walk-back, unbundled editor-created IDs, a stored Ready import over a bundled Draft, damaged stored rows,
corrupt/quota/unavailable storage, stale tabs, and late file reads. None of them checked the **rules gate** that
turns a menu entry into a playable move.

## Failure mode covered

`whyNot` refuses a move whose active `matchFiles` entry is still `draft` ("Not ready for matches"). A regression in
boot replay order, `MoveImports.remove` restoration, or status selection could leave an imported Ready move visible
in the menu while the rules gate silently blocks it, or allow a restored bundled Draft after Remove. Both paths
would break the Ready-to-match flow without failing the existing menu-only assertions.

## Regression test

Added one test in `tests/moveMenuLoading.test.ts`, `a reloaded Ready import passes the match rules gate and Remove
blocks the restored Draft`:

1. Persists a Ready override for `body_slam` over a bundled Draft, boots a fresh `MoveImports`, and replays it.
2. Asserts `whyNot(matchSpec(imported))` is `null` (the imported Ready move is playable).
3. Calls `remove('body_slam')`, asserts the bundled Draft is restored, and asserts `whyNot` returns
   `'Not ready for matches'` for both the old imported spec and the restored bundle.

No source fault was found on this path; the test locks the rule gate to the same status rules as the match menu.

## Evidence

- Focused: `pnpm exec vitest run tests/moveMenuLoading.test.ts` — 10/10 passed.
- `pnpm check` — passed (typecheck, lint, file-size; 154 files, 846 tests, up from 845).
- `pnpm format:check` — passed (1 changed code file).
- Model-free logic evidence only; no real-roster or phone claim.
