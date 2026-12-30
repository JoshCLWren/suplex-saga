# Agentastic audit: crossing solid capsules skipped by body separation (December 29, 20:30 CT)

Branch: `dot/local-agentastic-1229-2019`, based on the newest branch `origin/dot/local-agentastic-1229-2003`
(PR #638 head `6fb3592a` plus the earlier Agentastic point-defender fix). Issue: #619 (claimed before work).
No merge, no `dist/`, `assets/`, version or move-data change; `moves/body_slam.json` untouched. No server was
started.

## Scope

Reviewed the newest `origin/dot/local-*` branch and current `main` editor / move-loading code. The newest
unreviewed path is still PR #638's body separation (`src/data/moveFile/clipping.ts`, `tools/moves/editorSeparation.ts`,
`tools/moves/editor.entry.ts`). The earlier Agentastic report covered the point-defender NaN; this audit looks at
the next untested branch: solid capsule pairs whose closest points coincide (`dist <= 1e-9`).

## Reproduced failure

`bodySeparation` skipped every pair with `dist <= 1e-9`. Two crossing or fully coincident solid capsules (for
example two torsos crossing at right angles) have identical closest points, so `dist` is exactly 0 and the
pair was silently dropped. When that is the deepest overlap there is no other pair to pick, `bodySeparation`
returns `null` and the editor's "Keep bodies apart" toggle leaves the whole body sink in place.

Reproduced at `dd999c7f` with an attacker chest `[0,1.4,-0.2]→[0,1.4,0.2]` (radius 0.15 m) and a defender chest
`[-0.2,1.4,0]→[0.2,1.4,0]` (radius 0.15 m): `bodySeparation` returned `null` instead of a 0.3 m depth and a
horizontal nudge. The new regression failed on the old code before the fix.

## Fix and regression

- `src/data/moveFile/clipping.ts`: when the closest points coincide, use a horizontal normal across the
  defender capsule (falling back to the attacker's axis, then `+x`) and nudge by `min(0.4, depth)`; a pair whose
  capsule midpoints are vertically separated (a stack) is still left alone. Non-coincident pairs keep the
  existing closest-point direction and magnitude.
- `tests/editorSeparation.test.ts`: added one test covering both the reported depth/delta and `separatedPose`
  actually clearing the crossing within its three attempts.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 5/5 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **136 files / 764 tests** pass (the branch baseline was
  763 tests).
- `pnpm format:check`: pass.
