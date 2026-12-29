# Agentastic audit: palm-reach inner clamp (December 29, 15:58)

Branch: `dot/local-agentastic-1229-1551`, based on `origin/dot/editor-integration` at `3a9f6c38` (palm-reach
repair `184e42c1` merged to `main` at `8920f30e`). No move data, `dist/` or `assets/` were changed. No server or
browser was started.

## Scope: newest unreviewed code path

Inspected open PRs and the newest `origin/dot` branches after fetching:

- PR #655 `dot/editor-integration` (palm IK reach repair, merged to `main` at `8920f30e`; reviewed in #617).
- PR #653 `capy/loading-644` (cold-load readiness; changes requested by Sol, owned by Capy, no tests).
- PR #638 `local/editor-acceptance` (body separation; has `tests/editorSeparation.test.ts`).
- `dot/game-import-reload-618` (Ready import reload test, same coverage as `dot/local-agentastic-1229-1516`;
  integrated via `cfed72f2`).
- PRs #656–#658 and `dot/local-freebuff-1229-1525` are agent-board/tmux scripts and documentation only.

The newest editor/game code path is the palm-reach repair in `src/scenes/three/fromFile/limbs.ts` (`184e42c1`),
which solves the elbow-to-palm link instead of guessing a wrist offset. Its four focused tests in
`tests/poserPalmReach.test.ts` were read, and the solver was exercised with throwaway fuzz checks over random
targets, all size pairings, bent bind hands, rotated bodies/chests, self and opponent body surface targets,
interpolation between keyframes and authored palm directions. No new solver fault was found; those scratch checks
were deleted.

## Missing regression covered

The commit message promises "measured bone lengths, wrist-based relaxed limbs, palm shaping and reach clamps". The
existing tests exercise only the **outer** reach clamp (target beyond the straight arm). Nothing covered the
**inner** clamp when a planted target is closer than the shortest folded arm: the repair passes the effective
elbow-to-palm length (forearm plus bent hand centre) to `bend`, so the limit is
`|upper arm - elbow-to-palm|`, not the old forearm-only length.

Added one 32-line test to `tests/poserPalmReach.test.ts`: with a stand-in rig, a target 1.5 cm above the shoulder
must leave the palm centre along the shoulder ray at exactly `|upper arm - elbow-to-palm| + 1e-4`, keep all three
measured bone lengths exact, and a reachable target must still place the palm centre on the requested point.

Verified the regression: on the pre-repair `limbs.ts` from `977ad0a0` the new test fails (5.6 cm palm error, plus
the existing palm-only tests fail); on the current tree it passes.

## Verification

- `pnpm check`: **150 files, 828 tests** (up from 827), typecheck, lint and file-size checks pass.
- `pnpm format:check`: pass (`1 changed code files`).
- Only `tests/poserPalmReach.test.ts` and this note changed. `moves/body_slam.json` was not touched.
