# Agentastic audit: preset edits at a scrubbed time skipped body separation (December 29, 22:56 CT)

Branch: `dot/local-agentastic-1229-2253`, based on the newest unmerged code branch
`origin/dot/local-agentastic-1229-2240` (`ebafee43`, which includes current `origin/main` 0.112.1).
Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Reviewed the newest unmerged branch (`dot/local-agentastic-1229-2240`), its Freebuff review, and
current `origin/main`. Freebuff's Finding 2 was still unfixed and untested: the quick pose preset
callback commits through the shared panel path without passing the key the preset actually edited.
`separate` then looks up the pose from the old playhead time with a `1e-6` tolerance, but
`applyPreset` snaps to an existing key within `1.5 ms` or adds a key rounded to 3 decimals, so the
lookup misses and no body separation runs.

## Reproduced failure

On `ebafee43`, `moves/body_slam.json` result `hit` (medium/medium sizes), applied a
`defender: Standing` quick preset at scrubbed time `0.656742` (between `scoop` 0.65 and `across`
0.95). `applyPreset` returned new key `step_1` at `0.657`; the editor's old lookup
`Math.abs(pose.seconds - 0.656742) < 1e-6` returned `undefined`, so `separate()` returned the move
unchanged. Body capsules at that new key still had 8.8 cm of defender belly inside the attacker's
head (`bodySeparation` depth ~0.0878 m), so the overlap was silently left in place.

## Fix and regression

- `tools/moves/editorSeparation.ts`: added `separationTarget`, which resolves the key the edit
  actually inserted or changed first and otherwise falls back to the exact key at the playhead.
- `tools/moves/editor.entry.ts`: `separate` uses `separationTarget`; `commitPanel` takes an optional
  pose key and the `presetPanel` callback passes the `next.key` the preset edited.
- `tests/editorSeparation.test.ts`: added one focused regression that applies a `defender: Standing`
  preset at `0.656742`, proves the old playhead lookup misses `step_1`, proves the preset key
  resolves, and verifies `separatedPose` clears the measured 8.8 cm overlap while the attacker pose
  is unchanged.

## Verification

- Focused: `pnpm vitest run tests/editorSeparation.test.ts` — 9/9 pass.
- `pnpm check`: typecheck, oxlint, file-size check and **159 files / 881 tests** pass.
- `pnpm format:check`: pass.
