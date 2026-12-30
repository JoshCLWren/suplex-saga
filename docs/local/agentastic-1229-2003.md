# Agentastic audit: degenerate capsule in PR #638's body separation (December 29, 20:05 CT)

Branch: `dot/local-agentastic-1229-2003`, based on `origin/local/editor-acceptance` (PR #638 head
`6fb3592a`). Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data
change; `moves/body_slam.json` untouched. No server was started.

## Scope

Inspected open PRs and the newest `origin/dot/local-*` branches. The newest unreviewed code path is PR #638
(`local/editor-acceptance`), which adds `segmentClosestPoints` and `bodySeparation` to
`src/data/moveFile/clipping.ts` plus `tools/moves/editorSeparation.ts` and
`tests/editorSeparation.test.ts`. Prior coverage only used two point capsules (`start === end`) for
both wrestlers, so the mixed segment/point case was not exercised.

## Reproduced failure

`segmentClosestPoints` handled two points and a point first segment, but not a point second segment
when the first segment is non-degenerate. In that branch it fell into the general solver, where
`e2 === 0` made `t = (b1 * s + f) / e2` divide by zero (`0 / 0`), leaving `t = NaN`. The returned
second point became `NaN`, and `bodySeparation` returned `depthMetres: NaN` and a `delta` containing
`NaN`. `separatedPose` would then add `NaN` into the defender's hips and corrupt the authored pose.

Reproduced on `6fb3592a` with an attacker chest segment `(0,1.2,0)→(0,1.6,0)` (radius 0.2) and a point
defender chest at `(0.3,1.4,0)` (radius 0.2): expected `depthMetres` 0.1 and `delta[0]` 0.1, but
`segmentClosestPoints` returned a NaN point and `bodySeparation` returned NaN depth/delta.

## Fix and regression

- `src/data/moveFile/clipping.ts`: handle `e2 <= Number.EPSILON` explicitly with `t = 0` and
  `s = clamp(-dot(d1, r) / a1)`, matching Ericson's degenerate-second-segment case. The other branches
  are unchanged.
- `tests/editorSeparation.test.ts`: added one test,
  `a point defender capsule still separates from a segment attacker without NaN`, asserting the finite
  depth 0.1 and sideways delta `(0.1, 0, 0)`.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 4/4 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **136 files / 763 tests** pass (PR #638 baseline
  was 762).
- `pnpm format:check`: pass (`4 changed code files`).
