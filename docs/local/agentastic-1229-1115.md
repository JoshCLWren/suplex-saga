# Move editor and move loading: untested behaviour audit (Dec 29)

Branch: `dot/local-agentastic-1229-1115` (worktree with real wrestler models linked).
Goal: find untested behaviour in the editor and move loading, and add tests that catch real faults.

## What I checked

- Editor pure logic: `editorEdit`, `editorBlend`, `editorCreate`, `editorPoseLibrary`,
  `editorStageData`, `editorBounds`, `editorMoveSource`, `editorBundledChoice`, `editorSelection`.
- Move loading and validation: `MoveCatalogue`, `matchSpec`, `readMove`, `momentAt`, `plants`,
  `src/ui/importMoves.ts` (folder load and local import picker).
- Existing tests in `tests/editor*.test.ts`, `tests/move*.test.ts`.

## Untested behaviour found and covered

- **Local import loader** (`src/ui/importMoves.ts`) had no tests: corrupt or non-array
  `suplex.move-imports.v1` storage, ignored invalid entries, the picker button opening the file
  input, valid imports persisting as ready/draft, replacement by id without duplicates, and
  malformed/invalid files leaving prior state untouched. A test-only Vite alias maps the build's
  `suplex:move-folder` virtual module (which embeds `moves/`) to `tests/support/moveFolder.ts`.
- **Saved-version shadowing** (`editorMoveSource`): a damaged saved revision must surface its
  validation error instead of silently reusing the bundled move, and invalid IDs, wrong-ID bundles
  and malformed bundles must be rejected.
- **Match stance mapping** (`matchSpec`): `turned_away`/`down`/`on_top_rope` -> `back`/`down`/`top`,
  `leaves` taken from the hit's defender ending, `up` fallback when no hit exists.
- **Move file validation**: prop angle poses outside the prop's span, backward prop spans, a missing
  `heldPose` target, and `toprope`/`foe: on_top_rope` agreement in both directions.
- **Playback sampling** (`momentAt`): each authored ease (e.g. `slow_down` at half time is 0.75,
  `speed_up` is 0.25), clamping before the first and after the last pose, single-pose results.
- **Prop placement** (`propAt`): left/right hand ownership and holding the last angle past the
  prop span (existing tests only checked `both` hands).
- **Editor drags**: dragging a corner-start `diving` move keeps corner scaling and reproduces the
  requested world pelvis position; repeated pairing-only drags replace the single size override
  and leave the base pose untouched; missing poses are rejected.
- **Blend/turn guard rails**: negative/NaN blend ranges throw; a zero-degree turn is a no-op; a
  turn that would exceed 1080° throws without mutating the input; blending a raised foot downward
  does not plant a neighbouring foot.
- **Draft authoring**: empty/zero-join assemblies, backwards piece ranges and blank copy names are
  rejected with named errors; the library search matches across underscores and case.
- **Framing and measurement**: the result envelope samples intermediate times between keys;
  `meshMeasure` returns the eight corners of real Three geometry and rejects a missing `Box3`.
- **Planted feet** (`plants`): rolling between sole/toes within the roll allowance is allowed,
  lifting then replanting elsewhere resets the plant, and creeping the same part by 6 cm is flagged.

## Result

No production fault was found in the covered paths; the new tests pin down behaviours that were
previously unguarded. No `src/`, `moves/`, `dist/` or `assets/` file was changed.

- `pnpm check`: typecheck, lint, file sizes and 695 tests across 120 files pass.
- `pnpm format:check`: passes for all changed code files.
- No server was left running.
