# Review: `dot/local-review-freebuff` vs `origin/feat/opengame-wrestlers`

Reviewer: Buffy, model DeepSeek V4.1 Flash Fast (Freebuff). Date: 2026-12-29.
Branch reviewed: `dot/local-review-freebuff` (a copy of `dot/editor-integration`), commit `e6e0d77`.

Scope: the move file editor, move-file/tool loading, saving (IndexedDB history and export), the new
`src/` move-file modules, and `pnpm check`. No code was changed. No merge was done.

## Findings

### 1. `pnpm check` fails: `tests/moveClipping.test.ts` times out

- File: `tests/moveClipping.test.ts:35` (slow path in `tools/moves/clipDiagnostics.ts:30-39` and
  `src/scenes/three/fromFile/pose.ts:100-112`)
- What goes wrong: `pnpm check` exits nonzero on this checkout. The test
  "the model-free solver samples all outcomes, honours authored size overrides and is repeatable"
  exceeds vitest's default 5000 ms timeout and is killed at ~9.5 s (17.2 s in the full suite).
  `scanMove` calls `poseAt` for every 1/30 s sample. `poseAt` re-runs the loose-limb physics from
  t = 0 up to that sample on every call, so a scan is roughly quadratic in move length. Longer moves
  and `pnpm move:clips` will be slower still.
- How to reproduce: run `pnpm check`. Output:
  `tests/moveClipping.test.ts (6 tests | 1 failed) ... TestTimeoutError: Test timed out in 5000ms`.
  With `npx vitest run tests/moveClipping.test.ts --testTimeout=60000`, the same 6 tests pass in
  ~11.3 s, so this is a timeout/performance failure, not a hanging test.

### 2. Locally saved moves cannot be loaded as source, rules or library poses

- File: `tools/moves/editorCreatePanel.ts:140-153` (`load`), `:154-157` (`existing`), `:254-255`
  (`build`), and `tools/moves/editorPoseLibrary.ts:58-68`
- What goes wrong: `bindMovePicker` adds every id from `store.ids()` to `#move`
  (`tools/moves/editorDom.ts:28-31`), so locally created moves appear in `existing()`. The New move
  studio puts those ids into the Source move, Use rules and Pose library lists. Its `load` only
  understands `@current` or an HTTP fetch of `/moves/<id>.json`; it never reads IndexedDB. Selecting
  a local-only move therefore fails with `Could not load <id>`, and the pose library reports it in
  "Some source moves could not be read:". Also `build()` loads `catalog.value` before checking the
  mode, so Copy is not the only mode affected: Join pieces and Pose library fail if Source move points
  at a local-only id, even though `source` is unused there.
- How to reproduce:
  1. In `/file-editor`, create/copy a move with a new id (for example `my_move`) or edit it so it is
     in local history. It appears in the Move picker.
  2. Click `New move`.
  3. Choose the local-only id in `Source move` (or `Use rules from`): status shows
     `Could not load my_move`.
  4. Switch to `Pose library`: the status reports `Some source moves could not be read: my_move`.

### 3. Opening a catalog move silently replaces it with the old IndexedDB version

- File: `tools/moves/editorDom.ts:36-50` (`loadMove`) and `tools/moves/editorTimelinePanel.ts:85-96`
  (`opened`)
- What goes wrong: selecting a catalog move first opens the newest local IndexedDB revision and
  returns before fetching `/moves/<id>.json`; even on the fetch path, `opened(doc, catalog=true, ...)`
  restores the newest local revision. There is no timestamp or content comparison and no conflict
  message. If a move file changed in the repo since the local edit (for example a new clip extraction),
  the editor still shows the older local draft and Export writes that older data over the new file.
- How to reproduce:
  1. Edit `moves/body_slam.json` in the editor (any edit auto-saves to IndexedDB; wait for
     `Draft saved`).
  2. Change `moves/body_slam.json` on disk (or pull a commit that changes it).
  3. Reload `/file-editor`. The picker opens the local revision, not the changed file.
  4. Export JSON: the downloaded file contains the local revision. The only warning is
     `Reopened version #N`, and re-selecting `body_slam` does not offer to load the file.

### 4. Exporting a Ready move writes `status: "ready"`, not a draft

- File: `tools/moves/editor.entry.ts:392-394` (with `exportMove` in `tools/moves/editorEdit.ts:91-95`)
- What goes wrong: the handler calls `exportMove(doc)`, which validates the move and returns
  `JSON.stringify({ ...move, status: 'draft' }, null, 2) + '\n'`. It then ignores that result when
  `doc.status === 'ready'` and writes raw `JSON.stringify(doc, null, 2) + '\n'`. This contradicts the
  export contract (`FILE-EDITOR.md`: "Export downloads checked move-format JSON as a draft" and
  `exportMove`'s own draft-only output) and lets an exported file stay Ready without the draft
  downgrade.
- How to reproduce: open a move that already has hit/miss/blocked results, click `Ready`, then click
  `Export JSON`. The downloaded file contains `"status": "ready"`. Do the same with a draft: it
  contains `"status": "draft"`.

### 5. `retime` rejects valid retimes when the next pose's seconds round up on `* 1000`

- File: `tools/moves/editorTimeline.ts:11-12`
- What goes wrong: `hi` is `(Math.ceil(after * 1000) - 1) / 1000`, and the guard rejects when
  `hi >= after`. For values where `after * 1000` is slightly above an integer in binary floating point,
  `Math.ceil` adds one, `hi` becomes exactly `after`, and `retime` returns the document unchanged for
  every requested time on the previous key. Example: `after = 2.007` gives `after * 1000 =
  2007.0000000000002`, `hi = 2.007`, so `hi >= after` is true.
- How to reproduce: take a move whose result has a pose immediately after the key you want to move at
  `seconds: 2.007` (for example after an earlier edit or a file with that value), then call
  `retime(doc, resultId, previousKeyId, 1.5)`. It returns `doc` unchanged. The same applies to
  `2.011, 2.015, 2.019, ...` and other values of that form; a table loop from `i = 1` to `30000` over
  `i / 1000` hits many.
- Note: none of the checked-in `moves/*.json` files currently contain such a `seconds` value, so this
  is reachable through editing/drag/import rather than the checked-in files.

### 6. Two different `locked` rules disagree about grip hands

- File: `tools/moves/editorEdit.ts:20-28` and `tools/moves/editorBlend.ts:53-62`
- What goes wrong: `editorBlend.locked` treats a hand with `shape === 'grip'` as locked; the
  `editorEdit.locked` used by the UI markers, drag start and `dragPoint` does not. A hand with
  `shape: "grip"` and a `space` target is schema-valid (`body.ts` does not require a grip to have a
  body target). The editor marks it unlocked and lets the drag happen, but `blendPointEdit` then sees
  `locked(from)`/`locked(to)` and returns the single-key edit unchanged, so the requested blend range
  is silently ignored. It also allows dragging a hand whose authored shape says it is gripping.
- How to reproduce: in a pose, set a hand to `shape: "grip"` with a `space` target, set Blend after
  to e.g. `0.5`, and drag that hand at a key. The selected key moves, neighboring compatible keys do
  not, and no error explains why the blend did nothing.

### 7. Source/tool file size note

- File: `tools/moves/editor.entry.ts` (454 lines)
- What goes wrong: no `src/` file is over 400 lines (`node scripts/check-file-size.mjs` passes; the
  script only walks `src/`). However `tools/moves/editor.entry.ts` is 454 lines, over the 400-line
  guideline, and `pnpm check` will not flag it. This is a maintainability issue rather than a runtime
  bug.

## Check results

- `pnpm check`: **failed** (1 test timeout, finding 1). `pnpm typecheck`, `pnpm lint`,
  `node scripts/check-file-size.mjs`, `pnpm format:check`, and `pnpm move:check` each passed.
- `git diff --check origin/feat/opengame-wrestlers...HEAD`: one trailing-whitespace warning in
  `docs/move-file.md:47` (minor, not a code bug).
- `src/` files over 400 lines: none. `src/data/moveFile/*` and `src/scenes/three/fromFile/*` new/changed
  files are all under 400 lines.
- `pnpm move:check`: all 25 moves pass.
- No game-side loader for `moves/*.json` exists on this branch yet (docs say #618 game playback is
  pending), so game loading was reviewed through the editor/tool loading paths above.
