# Move editor: newest review faults (Dec 29, 12:55 CST)

Branch: `dot/local-agentastic-1229-1251`, cut from `6bd337cd` (`origin/dot/editor-integration`), with the real
wrestler models linked. No server was started. `dist/`, `assets/` and `moves/body_slam.json` were not changed.

## Sources checked

Review/result documents on `origin/dot/local-*` branches, newest first:

- `origin/dot/local-freebuff-1229-1242:docs/local/freebuff-1229-1242.md` (12:48) — 7 stale documentation claims.
- `origin/dot/local-agentastic-1229-1232:docs/local/agentastic-1229-1232.md` (12:36) — tests only, no faults.
- `origin/dot/local-freebuff-1229-1213:docs/local/freebuff-1229-1213.md` (12:27) — 5 findings.
- `origin/dot/local-freebuff-1229-1242:docs/editor-review-reproductions.md` (10:37) — all reproduced findings listed as fixed.
- `origin/dot/local-checks-agy:docs/editor-local-results.md` (10:22) — browser/check results.
- `origin/dot/local-checks-agy:docs/extraction-results.md` (11:44) — extraction notes.
- `origin/dot/local-review-freebuff:docs/review-freebuff.md` (10:19) — 7 findings.

Already fixed on this checkout (verified, not re-done):

- `docs/review-freebuff.md` findings 1-7: clipping test passes in the suite; saved-first sources resolve local IDs;
  **Open bundled version** exists; Ready export downgrades to a draft; retime uses integer ticks; `editorEdit.locked`
  and `editorBlend.locked` share the grip predicate; `editor.entry.ts` is 400 lines.
- `docs/editor-local-results.md`: favicon 404 (now served by `tools/move-editor/serve.mjs`); phone stage, timeline and
  clipping-label fixes landed earlier; the 5 missing `wrestler.glb` clip pairs are an asset gap that cannot be fixed
  here (the GLB still has 53 animations and none of the 5).
- `docs/local/freebuff-1229-1213.md` findings 1, 2 and 4: local-only rule-broken drafts reopen
  (`editorMoveSource` + `readEditableMove`); keyboard auto-repeat and pending-save close warning are fixed;
  `BrowserClipStore` is append-only per `clipId`/`requestId`.

## Reproduced and fixed

### 1. Replacing an imported game move was silent and unrecoverable (`freebuff-1229-1213` #3)

- **Reproduced:** `MoveImports.prepare` only warned for a Draft over a Ready move, and `accept` replaced the previous
  import in place. Accepting a Ready import over another Ready, or a Draft over a Draft, replaced it with no
  confirmation, no history and no undo; Remove restored the bundled file instead of the previous import.
- **Fix:** `MoveImports` now keeps every accepted version per move ID. `prepare` reports `replaces` for any existing
  imported override, the import UI asks before replacing it, Remove/Restore pops the newest import and restores the
  previous imported version (falling back to the bundled move when the history is empty). `replaceStored` accepts the
  whole per-ID history row list.
- **Tests:** `tests/moveImportHistory.test.ts` (replacement consent + Remove/Restore + history order);
  `tests/moveImportRecovery.test.ts` updated for the new restore semantics.

### 2. Damaged stored imports were treated as unavailable browser storage (`freebuff-1229-1213` #5)

- **Reproduced:** an invalid or non-array value in `suplex.move-imports.v1` made every new import report
  “browser storage is unavailable”, did not update storage and offered no way to see, back up or reset the value.
- **Fix:** new `src/data/moveFile/importStorage.ts` distinguishes `ok` / `corrupt` / `unavailable` / `quota` /
  `changed`. The title-screen importer reports unreadable stored data explicitly, offers **Back up raw imports**
  (downloads the exact raw value) and **Reset import storage** (only after backup, writing the current session’s
  import history), and never rewrites a value that changed since the backup. The UI also shows the number of saved
  versions per move and keeps the session-only wording for real quota/unavailable failures.
- **Tests:** `tests/moveImportHistory.test.ts` covers corrupt reads, refused writes, recovery and changed-raw
  refusal, plus the unavailable path.

### 3. Stale documentation claims (`freebuff-1229-1242` items 1-7)

All seven were still true on this checkout and are corrected:

- `HANDOFF.md`: compact workspace is integrated on main (not “Dot branch only”); the Do-next line no longer says the
  retime/nearest-key repair, test audit and compact workspace are pending, and the unchecked line says the five
  moves have no extracted clip in `wrestler.glb` rather than “no animation”.
- `docs/move-file.md`: the game now loads and plays Ready `moves/*.json` at startup; props and the top turnbuckle
  are drawn, ropes are not.
- `docs/ARCHITECTURE.md`: the `systems/` import boundary is stated accurately with the current `scenes/`/`ui/`
  imports listed; the Moves section describes `moves/*.json`, `loadMatchMoves`, `matchFiles` and `matchSpec`; the
  checks list includes lint.
- `tools/move-editor/FILE-EDITOR.md`: removed the stale “First slice only” paragraph and listed what the editor has
  now.
- `docs/editor-clip-drafting.md`: Load local result refuses without a matching request and shows “No returned draft
  yet.” only for a pending request whose result endpoint answers 202.

## Verification

- `pnpm check`: typecheck, oxlint, file-size check, 136 test files / 760 tests pass.
- `pnpm format:check`: pass.
- No server was started; `dist/`, `assets/` and `moves/body_slam.json` untouched.
- Overlap note: `origin/dot/game-import-history-618` (`24cbe2ca`, unmerged) also proposes an import-history and
  storage-recovery fix for `freebuff-1229-1213` #3/#5; the integrator should keep one of the two.
