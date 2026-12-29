# Move editor: newest review faults fixed (Dec 29, 11:45)

Branch: `dot/local-agentastic-1229-1145` (worktree with the real wrestler models linked).
Scope: the still-open faults in the newest `docs/local/freebuff-*` review reports before this
branch was cut (`freebuff-1229-1126` doc claims, `freebuff-1229-1106` findings 3, 4 and 6). Every
item was confirmed in the current code first.

## What was still broken and how it was fixed

### 1. Reference clips and draft requests overwrote each other (`freebuff-1229-1106` #3)

- **Reproduced:** `BrowserClipStore` keyed both IndexedDB stores by move ID (`clips/<moveId>`,
  `requests/<moveId>`). Attaching or queueing a second reference for the same move replaced the
  first record, so a returned agent draft for the first request could no longer be imported. A new
  store test failed on the old code: two clips and two requests left one row each.
- **Fix** (`tools/moves/reference/store.ts`, `tools/moves/reference/panel.ts`): clips and requests
  are now append-only records keyed by `clipId` / `requestId` with a `moveId` index. The newest clip
  and request are still returned for display, and a returned draft is now matched by its
  `requestId` and the clip that request used, rather than the single current attachment. Old v1
  records are still read as a fallback.
- **Test:** `tests/editorClipStore.test.ts` (with `tests/support/fakeIdb.ts`) checks both records
  survive, lookups work and an older request's draft still validates. Verified in Chromium against
  real IndexedDB: two attachments and two exported requests leave 2 `clip-records` and
  2 `request-records`.

### 2. Editor version history grew without limit (`freebuff-1229-1106` #4)

- **Reproduced:** `localVersions.save` appended a full snapshot on every commit and nothing ever
  removed old rows (arrow-key retiming can add one per key repeat).
- **Fix** (`tools/moves/editorVersionStore.ts`): `VERSION_LIMIT = 40` revisions per move are kept;
  `revisionsToPrune` returns the oldest readable snapshots beyond the window, always keeping the
  newest `ready` revision and every unreadable row. Pruning runs after a successful save and only
  drops rows it can read; a failed prune never fails the save.
- **Test:** `tests/editorVersionHistory.test.ts` covers the window, the newest-`ready` exception
  and unreadable preservation.

### 3. Imported game moves permanently shadowed bundled ones (`freebuff-1229-1106` #6)

- **Reproduced:** `src/ui/importMoves.ts` loaded bundled moves and then stored imports into the
  same catalogue (which replaces by ID). There was no list or remove control, and a draft import
  could silently hide a ready bundled move.
- **Fix** (`src/ui/importMoves.ts`, `src/data/moveFile/catalogue.ts`, `index.html`, `src/main.ts`):
  the title screen now lists imported moves with a `REMOVE` button that drops the stored import
  and restores the bundled move (or removes the catalogue entry when there is no bundle).
  Importing a draft over a bundled `ready` move asks for confirmation first. `MoveCatalogue` gained
  `remove(id)`, and the title-screen key guard ignores the new list.
- **Test:** `tests/moveImportLoading.test.ts` (with the `suplex:move-folder` vitest alias and
  `tests/support/moveFolder.ts`) covers replace-by-id, removal, the warning/decline path, the
  confirmed shadow and the remove control restoring the bundled move.

### 4. Stale documentation claims (`freebuff-1229-1126` items 1-8)

All eight were still true on this branch and are now corrected:

- `HANDOFF.md`: extraction integrity merge hash `33f86b81` -> `f86b8170`.
- `docs/move-file.md`: the game now loads and plays `moves/*.json` (Ready only; drafts hidden), the
  editor draws ropes/turnbuckle/props, the radius measurement wording matches `measureRadii.ts`
  (every positive influence is summed, a vertex is dropped only below combined weight 0.25 capped
  at 1), and `heldPose` is required for `hold` moves but not enforced for pins.
- `docs/ARCHITECTURE.md`: the `systems/` import boundary wording, the Moves section (build-time
  move bundle, `matchFiles`, `unitRules`, file playback) and the tests-coverage line.
- `AGENTS.md`: move editing is described by `moves/<id>.json` instead of the stale "until #618
  lands" instruction.

## Already fixed before this branch (not re-done)

`docs/editor-local-results.md` favicon 404, phone stage visibility, timeline accessibility and
clipping labels were fixed earlier; the 5 missing `wrestler.glb` animation pairs are an asset gap
and assets cannot be changed here. `docs/review-freebuff.md` findings (timeout, saved-only sources,
bundled choice, Ready export, retime bounds, grip lock, file size) were all already fixed on this
checkout.

## Verification

- `pnpm check`: typecheck, oxlint, file sizes and 127 test files / 711 tests pass.
- `node scripts/check-format.mjs HEAD`: all changed code files match pinned Prettier.
- Browser acceptance (`tools/move-editor/acceptance/browser.mjs` against a local server on a free
  port): passed the full flow, including history restore, create, Ready, export/reimport, dual view,
  phone viewports and import recovery.
- Manual Chromium check of `BrowserClipStore` against IndexedDB: 2 clips / 2 requests retained.
- No server started here is still running (port 8001 already belonged to another process before
  this work). `dist/` and `assets/` were not committed; `moves/body_slam.json` untouched.
