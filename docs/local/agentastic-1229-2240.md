# Agentastic audit: Pair-only body separation wrote the shared base pose (December 29, 22:42 CT)

Branch: `dot/local-agentastic-1229-2240`, based on the newest unmerged code branch
`origin/dot/local-agentastic-1229-2135` (`56faf7b8`, which includes current `origin/main` 0.112.1).
Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Inspected open PRs and the newest `origin/dot/*` branches. The newest unmerged production code remains the
body-separation work on `dot/local-agentastic-1229-2135`. Freebuff's 22:26 review reported a concrete
uncovered failure there: with "Pair only" checked, body separation calls `separatedPose`, which falls back to
`pose.defender` when the chosen size pairing has no `sizeOverrides` entry. The nudge therefore writes the
shared base defender pose, silently moving every other size pairing.

## Reproduced failure

On `56faf7b8`, took the `body_slam` `hit`/first pose, set `defender.hips.forward = 0.3`, and simulated an
overlapping huge/small pairing with no existing `sizeOverrides`. Calling `separatedPose` for that pairing
mutated the base `pose.defender.hips.forward` to `0.6` (the separation loop ran twice). A medium/medium
or any other pairing therefore moved as well.

The focused regression failed before the fix with `expected 0.6000000000000001 to be close to 0.3`.

## Fix and regression

- `tools/moves/editorSeparation.ts`: `separatedPose` now accepts a `pairingOnly` flag and, when true, writes or
  updates a `defender` `sizeOverride` for the chosen size pairing instead of mutating the base pose. The base
  pose is never touched when Pair only is selected.
- `tools/moves/editor.entry.ts`: passes the `#pairing` checkbox state into `separatedPose`.
- `tests/editorSeparation.test.ts`: added one focused regression asserting that huge/small separation creates
  a single override while the base pose and the medium/medium pairing stay at `0.3`.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 8/8 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **159 files / 880 tests** pass.
- `pnpm format:check`: pass.
