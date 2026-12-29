# Agentastic audit: remaining untested editor and move-loading behaviour (December 29, 14:20)

Branch: `dot/local-agentastic-1229-1420`. Only test files and this report changed; no move data, `dist/` or
`assets/` were changed and no server was started.

## How the gaps were chosen

I temporarily installed the Vitest v8 coverage provider, ran the whole suite against `tools/moves/**`,
`src/data/moveFile/**` and `src/ui/importMoves.ts`, then removed the provider and restored `package.json` and
`pnpm-lock.yaml`. The move-file core was already about 99% covered; the remaining real gaps were editor gestures,
preset geometry, draft seeding, arena geometry, and the uncovered validation/error branches. Buttons that need a
real DOM or IndexedDB remain covered only by the existing reference-browser acceptance scripts.

## Tests added

Move loading and validation:

- `tests/moveFile.test.ts` — numeric bounds, ID patterns, and an unknown `kind` are rejected before a move can
  load; a planted foot rolling from sole to toes is accepted while a real slide is still rejected; the `hit` and
  `miss` impact defaults, full-timeline refusal, and Ready idempotence are in `tests/editorTimeline.test.ts`.
- `tests/moveImportRecovery.test.ts` — a brand-new browser import store reads as an empty list, malformed and
  unrelated stored rows are ignored when comparing one move's history while real order changes are refused, and
  an object without an ID survives `replaceStored`.
- `tests/movePose.test.ts` — a limb pole in line with its reach still chooses a finite, deterministic bend plane
  instead of producing NaN.
- `tests/moveClipping.test.ts` — a negative or non-finite clipping tolerance is refused instead of hiding
  overlaps.

Editor:

- `tests/editorPosePresets.test.ts` — Standing with one planted and one airborne foot preserves the planted foot
  and puts the other foot on the mat (`slides: "yes"`), covering the previously untested single-foot branch.
- `tests/editorBlend.test.ts` — out-of-range and non-finite turns are refused, a second pairing-only edit updates
  its existing size override rather than duplicating it, and a size override on the selected step stops a base
  edit from softening neighbours.
- `tests/editorTimeline.test.ts` — impacts on miss/blocked get `whoosh`/`hit` defaults when none exists.
- `tests/editorCreate.test.ts` — seeding a miss releases a hand that was gripping the opponent while planted
  feet stay untouched.
- `tests/editorSticky.test.ts` — dropping on a turned-away torso names `upper_back`, not `chest`.
- `tests/editorStagePreview.test.ts` — the 3D arena places the active corner post and pad at the runtime target
  height for diving/toprope moves and hides them for other categories.
- `tests/editorMoveSource.test.ts` — a missing bundle with no local history reports the bundle error, and a
  bundle returning a different move ID is refused.
- `tests/editorContacts.test.ts` and `tests/editorProps.test.ts` — invalid actor/body-part/holder/hand and
  unknown outcomes are refused by the authoring validators instead of being written into a draft.
- `tests/editorDualView.test.ts` — fitting an empty posed result keeps the default finite camera.

## Verification

`pnpm check` passes: 144 files, 805 tests (up from 144/791), with typecheck, lint and file-size checks.
`pnpm format:check` passes.
