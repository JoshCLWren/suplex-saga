# Agentastic audit: unchecked drags kept a stale size override (December 30, 12:01 AM CT)

Branch: `dot/local-agentastic-1229-2358`, based on the newest unmerged editor branch
`origin/dot/local-agentastic-1229-2342` (`59a54ab7`, which includes current `origin/main` 0.112.1).
Issue: #619 (claimed before work). No merge, no `dist/`, `assets/`, version or move-data change;
`moves/body_slam.json` untouched. No server was started.

## Scope

Reviewed the newest local branch's body-separation work and current main for an untested editor or
move-loading fault. The 2342 fix clears defender overrides inside `separatedPose`, but the other
unchecked pose-edit paths use the same common-edit convention without clearing the edited actor's
existing `sizeOverrides`:

- `tools/moves/editorEdit.ts` (`dragPoint`)
- `tools/moves/editorHandPose.ts` (`applyDetail`)
- `tools/moves/editorBlend.ts` (`putMan`, used by `blendPointEdit`, `turnEdit` and `editMan`)

With `Pair only` unchecked, these write the shared base `pose[who]` but leave an existing override
for that actor/pose in place. The renderer and `selectionAt` for a selected pairing read through
`manFor`, so the override shadows the edit and the visible pairing does not move. `applyPreset` and
`separatedPose` already clear those overrides for an unchecked edit.

Existing Agentastic coverage did not cover unchecked edits when a matching override already existed:
the drag/detail tests only used moves without overrides or used `Pair only` on.

## Reproduced failure

On `origin/dot/local-agentastic-1229-2342` (merged with current main), took `moves/body_slam.json`
result `hit`, first pose `stand` (base `defender.hips.forward = 0.3`). Added a `huge`/`small`
defender `sizeOverride` at `hips.forward = 0`, then called:

```ts
dragPoint(move, { result: 'hit', pose: 'stand', who: 'defender', handle: 'hips',
  sizes: ['huge', 'small'], pairingOnly: false }, [0.5, 1, 0], { spread: 1, height: 1, corner: -1.5 }, false)
```

- before the fix: the base pose moved to `0.5`, but the `huge`/`small` override stayed at `0`;
  `manFor(..., 'defender', 'huge', 'small').hips.forward` returned `0`, so the drag appeared to do
  nothing for the visible pairing. The new regression failed with
  `expected +0 to be close to 0.5, received difference is 0.5`.
- the same stale override path applies to an unchecked head/hand detail edit and to turn/blend edits
  through `putMan`.

## Fix and regression

- `tools/moves/editorEdit.ts`: added `clearActorOverrides(move, resultId, poseId, who)` and applied it
  after an unchecked base pose write in `dragPoint`.
- `tools/moves/editorHandPose.ts`: applied the same clear after an unchecked detail edit.
- `tools/moves/editorBlend.ts`: applied it in `putMan` for unchecked base writes.
- `tests/moveEditorEdit.test.ts`: added the focused regression
  `an unchecked drag clears the actor override so the visible pairing follows the edit`. It asserts
  the base and `manFor` huge/small defender both move to `0.5`, and the stale defender override is
  gone.

## Verification

- Focused: `pnpm vitest run tests/moveEditorEdit.test.ts tests/editorBlend.test.ts tests/editorDraftDetail.test.ts tests/editorClippingControls.test.ts tests/editorSizePairGeometry.test.ts tests/editorSeparation.test.ts`
  — 6 files / 32 tests pass.
- `pnpm check`: typecheck, oxlint, file-size check and **159 files / 883 tests** pass.
- `pnpm format:check`: pass.
- Model-free logic evidence only; no real-roster or phone claim.
