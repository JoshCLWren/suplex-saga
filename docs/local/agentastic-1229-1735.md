# Agentastic audit: selector face-paint loading regression (December 29, 17:39)

Branch: `dot/local-agentastic-1229-1735`. No move data, `moves/body_slam.json`, `dist/`, `assets/` or version
changes. No server was started.

## Scope

Inspected the open PR list and the newest `origin/dot/*` branches. The newest unreviewed code path was
PR #666 (`capy/selector-645`, commit `39463b38`): the selector tiles now cache each face-sheet load and
mark a tile `.painted` once its sheet arrives. Existing selector coverage (the Chromium
`tools/playtest/character-selector.mjs` run and Dot's tests) checks tile navigation, search, Escape/Back
and the preview's background image, but nothing covered `paintFace`'s sheet cache or the `.painted`
loading state.

## Reproduction

Added `tests/wrestlerFacePaint.test.ts` and ran it against `HEAD`'s old `paintFace` (no sheet tracking):
all 3 tests failed (no `Image` request, no `.painted` class). With PR #666's `paintFace` present the same
3 tests pass. Our branch carries PR #666's exact `39463b38` change in `index.html` and
`src/ui/wrestlerFaces.ts` so the regression test runs; PR #666 remains the review home for that change.

## Regression test

- `paintFace(50)` sets `sheet1.webp`, `800% 600%` and the cell-2 background position, and stays unpainted
  until the sheet image reports loaded, then becomes `.painted`.
- Two tiles on the same sheet share one `Image` request (sheet cache).
- A late load for an old sheet does not mark a tile that was repainted to a different sheet, while the
  newer sheet does.

## Verification

`pnpm check` passes: typecheck, lint, file-size check and 153 test files / 838 tests (up from 152/835).
`pnpm format:check` passes. Only `index.html`, `src/ui/wrestlerFaces.ts`, the new test and this report
changed.
