# Agentastic audit: unchecked separation dropped preset size overrides (December 30, 00:55 CT)

Branch: `dot/local-agentastic-1230-0055`, based on the newest unmerged editor branch
`origin/dot/local-agentastic-1229-2358` (`b6701ae2`, which includes current `origin/main` 0.112.1).
Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Reviewed the newest unreviewed code path — `tools/moves/editorSeparation.ts` and its callers on
`2358` — and reproduced Freebuff's 00:32 Finding 1 from
`docs/local/freebuff-1230-0024.md`: an unchecked body separation after an unchecked quick pose
preset deleted the preset's rig-adapted defender `sizeOverrides`.

`applyPreset(..., pairingOnly = false)` writes the shared base pose and creates a defender
`sizeOverride` for each other size pairing whose rig-adapted variant differs. The editor then
commits the preset through `separatedPose`. Its unchecked branch replaced the shared base with the
selected pairing's man and filtered out **every** defender override for that result/pose, so the
other eight pairings fell back to the selected pairing's variant (wrong foot plants and hand
targets for their body sizes).

## Reproduced failure

On `moves/body_slam.json`, result `hit`, `men = { attacker: rig(0.85), defender: rig(1.15) }`,
sizes `['medium', 'medium']`, scrubbed time `0.656742`, defender quick preset `Standing`,
`pairingOnly = false`:

- `applyPreset` returned `step_1` with **8** defender `sizeOverrides` for `step_1`.
- `bodySeparation` found an overlap at that key, so `separatedPose(..., false)` nudged it.
- Before the fix: `0` defender overrides remained for `step_1`; the new regression failed with
  `expected [] to have a length of 8 but got +0`.

## Fix and regressions

- `tools/moves/editorSeparation.ts`: the unchecked branch now applies the same hips delta (world
  metres / spread) to the shared base `pose.defender` and to every defender `sizeOverride` for
  that result/pose, keeping the overrides instead of deleting them.
- `tests/editorSeparation.test.ts`: added the focused regression
  `unchecked separation keeps the preset defender overrides for the other pairings and nudges them too`
  (8 overrides survive, each moved by the base's hips delta, and the chosen pairing separates).
- Updated the 2342 regression `unchecked separation clears a stale defender override...` to
  `unchecked separation nudges a stale defender override so the chosen pairing separates`: it now
  asserts the base moves to `0.1`, the chosen override moves to `0.4` and stays present, and the
  chosen pairing is separated.

Freebuff's 00:32 Finding 2 (a failed first save still poisons a newly created/imported Ready
session through `editorVersionWriter.fresh`) is real but was left untouched here.

## Verification

- Focused: `pnpm exec vitest run tests/editorSeparation.test.ts` — 11/11 passed.
- `pnpm check` — typecheck, oxlint, file-size check and **159 files / 884 tests** pass.
- `pnpm format:check` — format ok (10 changed code files).

Model-free logic evidence only; no real-roster or phone claim.
