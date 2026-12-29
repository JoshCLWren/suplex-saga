# Agentastic audit: untested editor and move loading behaviour (December 29)

Branch: `dot/local-agentastic-1229-1232`. Added tests only; no production source, move data, `dist/` or `assets/`
were changed. No server was started.

## What was found untested

Editor:

- `tools/moves/editorMix.ts` (`manBetween`) had no direct tests even though step insertion, size-aware copies and
  drags use it. Its start/corner world-space conversion, same-part body and ring grip interpolation, nearest-grip
  selection for different parts, null direction handling and copy semantics were uncovered.
- The drag-start path (`captureGesture`, `beginPointGesture`, `dragTargetWorld`) had no tests for creating a step at
  an unkeyed moment or for resolving authored points against the active corner (diving vs. toprope) and body height.
- `dragKeyAt` snapping within the timeline's 1.5 ms resolution, `removeKey` shrinking contact/prop spans to the
  neighbours (and removing prop angles and size overrides for the deleted step), and the `heldPose` deletion guard
  were untested.
- `editorDraftRead` (`navigable`, `historySafe`) had no direct test of the boundary: a draft that breaks move rules
  stays reopenable, while duplicate pose IDs, dangling contact poses and invalid Ready files are unsafe.

Move loading:

- `MoveCatalogue` preservation of a prior valid entry when an invalid or misnamed file arrives, plus
  `matchStance`, `resultOf` and `matchSpec` (hit ending and the `up` fallback) were only partly covered.
- `MoveImports.prepare` consent semantics (draft-over-Ready hides; Ready-over-Ready does not), invalid bundle
  handling, `replaceStored` preservation of primitive and malformed rows.
- `src/data/moves` lookup of a Ready file move through `matchFiles` by name and id, and restoring the built-in
  move after removal, was not tested end to end.
- `scripts/move-bundle.mjs`, the esbuild plugin that builds the game's `suplex:move-folder` list, had no test.
- Checker branches for malformed props/angles, duplicate prop/result/override IDs and dangling size-override poses
  lacked regression tests.

## Tests added

- `tests/editorMixGesture.test.ts` (8 tests): interpolation and copy behaviour, space targets crossing origins,
  corner-aware drag targets, auto-inserted drag steps, key snapping, span shrinking on delete, protected keys, and
  draft navigability/history safety.
- `tests/moveLoadingCatalogue.test.ts` (7 tests): stance/result/ending mapping, catalogue and import preservation,
  consent boundaries, malformed-file diagnostics, and selectable Ready file moves via `findMove`/`getMove`.
- `tests/moveBundle.test.ts` (1 test): bundles a temporary moves folder and checks sorting, schema exclusion and
  parsed move contents.

All 755 tests (135 files), typecheck, lint, file-size check and Prettier pass. No source fault was found in the
covered paths; the tests lock in the intended behaviour so regressions surface before a match loads bad data.
