# Agentastic audit: unchecked body separation left a stale defender override (December 29, 23:45 CT)

Branch: `dot/local-agentastic-1229-2342`, based on the newest unmerged code branch
`origin/dot/local-agentastic-1229-2253` (`97951a81`, which includes current `origin/main` 0.112.1).
Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Inspected open PRs and the newest `origin/dot/*` branches. The newest unmerged production code is
still the body-separation work on `dot/local-agentastic-1229-2253`; the newest branch
`dot/local-agentastic-1229-2325` (`32386a7c`) is test-only and `dot/local-freebuff-1229-2328`
(`58e47d21`) is a review. Freebuff's 23:34 review left an unfixed defect: with "Pair only" unchecked
(`pairingOnly = false`), `separatedPose` takes the defender's existing `sizeOverride` for the chosen
pairing (`defenderMan`), adds the nudge to it, and writes the result to the shared base `pose.defender`
but never updates or removes that override. `manFor` still prefers the override, so the selected
pairing stays exactly as sunk as before while the base pose moved.

Existing coverage only checked:
- pair-only separation creating an override (`pairingOnly = true`),
- unchecked separation with no overrides present.

No test exercised unchecked separation when a stale defender override already existed.

## Reproduced failure

On `97951a81`, took `moves/body_slam.json` result `hit`, first pose: base `defender.hips.forward = 0`
and a `huge`/`small` defender `sizeOverride` at `hips.forward = 0.3`. An attacker chest capsule at
`[0, 1.4, 0]` and the selected pairing's defender chest capsule at its overridden hips (radius 0.2
each, 0.10 m sink). Calling
`separatedPose(move, result.id, pose.id, ['huge', 'small'], 1, capsulesAt, false)`:

- before the fix: the `huge`/`small` override stayed at `0.3`, so `manFor` still returned the
  overlapping man and `bodySeparation` was still non-null; the regression failed with
  `expected [ { result: 'hit', …(5) } ] to have a length of +0 but got 1`;
- the shared base pose was nudged to `0.4` while the visible pairing stayed at `0.3`.

This is the root cause behind Finding 1 and Finding 2 in the 23:34 Freebuff report.

## Fix and regression

- `tools/moves/editorSeparation.ts`: the unchecked (`pairingOnly = false`) branch now, after writing
  the nudged man to the base pose, drops the defender `sizeOverrides` for that result and pose — the
  same "a common edit applies to all pairings" rule `applyPreset` already applies for unchecked
  edits. The chosen pairing then actually uses the nudged base man, and other pairings cannot keep
  stale overrides.
- `tests/editorSeparation.test.ts`: added one focused regression,
  `unchecked separation clears a stale defender override for the chosen pairing`, asserting the
  override is gone, `manFor` returns the nudged `0.4` for the chosen pairing, and `bodySeparation`
  is null afterwards.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 10/10 pass (9/10 fail before the fix).
- `pnpm check`: typecheck, oxlint, file-size check and **159 files / 882 tests** pass.
- `pnpm format:check`: pass.
- Model-free logic evidence only; no real-roster or phone claim.
