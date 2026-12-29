# Agentastic audit: limb-to-ring pose targets (December 29, 16:20)

Branch: `dot/local-agentastic-1229-1606`, based on `origin/dot/editor-integration` at `3c6300ee` (current main
`369b3c41` plus the adopted palm-clamp test). No move data, `dist/`, `assets/` or `moves/body_slam.json` were
changed. No server or browser was started.

## Scope: newest unreviewed code path

Inspected open PRs and the newest `origin/dot` branches after fetching:

- PR #663 `dot/editor-integration` (`3c6300ee`) — docs and the adopted inner palm-clamp test; no new runtime code.
- PR #653 `capy/loading-644` (`5d30dc27`) — cold-load readiness, changes requested by Sol, claimed by Capy on #644.
- PR #638 `local/editor-acceptance` (`6fb3592a`) — body separation; unmerged, based on the older `492274c1` main.
- Newest merged source commit on main: `3e0d5dc2` (clip-only preview) — its `referenceIndex` logic is covered by
  `tests/editorClipReference.test.ts`, and the MP4/WebM parsers were cross-checked against real `ffmpeg` output.
- `origin/codex/*` PRs #656–#662 are agent-board scripts only.

Ran a v8 coverage pass over `src/data/moveFile`, `src/scenes/three/fromFile` and `tools/moves` (coverage tool was used
only locally; nothing was added to `package.json`). The largest untested branch in the posing code was the
`target.kind === 'ring'` path in `poseLimb` (`src/scenes/three/fromFile/limbs.ts` line 130, feeding `ringAt`).
`ringAt` itself is only checked in metadata/stage tests; no test ever poses a limb to a ring part. Yet
`moves/top_rope_splash.json` places **both attacker feet on the top turnbuckle** in every outcome's `perch` and
`coil` poses — a production move that relies entirely on this untested branch.

## Missing regression covered

Added `tests/limbRingTargets.test.ts` (30 lines): pose the real `top_rope_splash` `hit` `perch` and `coil` keys with
the reference rig and assert, for both feet, that the ankle sits at the diving corner (`x = -1.5`), at the authored
`right` offsets (`-0.12` / `+0.12`), and that the sole contact height (ankle minus its bind-pose height) is exactly
the top turnbuckle pad `y = 1.3`. That exercises `point()` -> `ringAt()` and the grounded-foot solver.

Verified the regression is meaningful: temporarily changing `ringAt('top_turnbuckle')` from `1.3` to `1.25` makes
the new test fail; the unmodified source passes. (Source was restored immediately; nothing else changed.)

## Verification

- `pnpm check`: **151 files, 831 tests** (up from 150/830), typecheck, lint and file-size checks pass.
- `pnpm format:check`: pass (`1 changed code files`).
- Only `tests/limbRingTargets.test.ts` and this note changed. `moves/body_slam.json` was not touched.
