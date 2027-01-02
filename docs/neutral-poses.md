# Neutral wrestler pose data
One editable [neutral.json](../poses/neutral.json) file defines the generic named standing support poses for all wrestler models. Its [JSON Schema](../poses/neutral.schema.json) is generated from the same typed definition and runtime validator in `src/data/neutralPose.ts`. Do not edit the generated schema or copy these numbers into a second TypeScript pose.

## Edit a neutral pose
- `stand`: standing/selector support. `idle`: staggered low match guard. `exhausted`: tired standing support.
- `breathLeanOffsets`: four successive lean offsets (degrees) added to the idle lean. Other idle limbs remain unchanged, so breathing does not lift the feet or create a new arm gesture.
- `lean`: trunk pitch forward, in degrees; negative leans back. `yaw`: body turn from facing right, degrees; omit it to use the existing shared solver default. `nod`: head pitch, positive forward; optional. `headWatch`: gaze counterturn fraction from 0 to 1.
- `armL`, `armR`, `legL`, `legR`: two fixed-length vectors per limb: upper bone then lower bone. Each vector is `[forward, up, outward]` in the wrestler's **own** space (outward from that limb's side, not absolute world right). The solver normalizes the direction, so numbers are components, not metres or degrees. `[0,-1,0]` points directly down. Components range −1 to +1; vectors cannot be zero.
- Neutral always uses the existing planted-foot, relaxed-hand and clavicle solver. Those invariants, the actual skinned sole measurement, IK and anatomy are engine code, not per-model authored numbers. This is not the move-file schema: no pair contacts, attacks, held loops, or timeline edits here. Legacy fallback keeps sharing the idle leg directions as before; other legacy action poses, walk/run and move files remain untouched.

## Check, view and publish
```sh
pnpm pose:check
pnpm check
```
The checker accepts an optional JSON path, names malformed fields and rejects unknown keys, wrong tuple dimensions, invalid directions, out-of-range angles/fractions and a breathing lean outside the allowed range. For an intentional schema change, update the single typed definition and regenerate its checked snapshot with `pnpm exec vitest run tests/neutralPoseAsset.test.ts -u`.

Numeric changes to named support poses affect selector portraits, standing support, live sheets and cached curated gym support frames. Keep actual body shape/materials and use the shared game poser. Inspect a real source-quality pair and a different-sized/non-pair wrestler before accepting. After an intentional *visual* change, run the existing neutral-only generator:

```sh
node tools/roster/faces.mjs --neutral-only --model=kojiro-sakamoto
node tools/roster/faces.mjs --neutral-only --model=tane-whakatau
# After representative review, repeat neutral-only generation for the other source-quality gym models.
```

Follow the generator's exact content-addressed sheet names and update `src/data/sourceQualityModels.json` only for changed cached bytes. Do not regenerate every model or edit unrelated move/rig/camera data to disguise a stance issue. See [the original approved neutral pose proof](evidence/neutral-stance-783/README.md), and [the no-behavior-change JSON extraction proof](evidence/neutral-pose-804/README.md). If no actual pose value changes, as in the extraction itself, do not regenerate caches.

## Guard elbow check (author-time, #1022)
`src/systems/guardValidator.ts` measures where each elbow sits against the torso (forward and up in upper-arm lengths, spread in half shoulder widths) and compares it with the envelope of the approved grounded guard: `idle` and its breathing frames (`src/systems/guardReference.ts`). The envelope is measured per body from that rig's bone lengths, so wearer height, body yaw and side do not matter, and there is no global elbow angle. Shoulder angle, elbow bend and wrist position are reported as measured.
- Only context `neutral` (guard, idle, a standing endpoint) is judged. `strike`, `lift`, `block`, `gesture`, `celebration`, `recovery` (get-up foot plant and crouch: a lunge, not a guard) and `unknown` are measured and allowed, so raised arms stay legal wherever a move means them.
- `APPROVAL_SLACK` is the tolerance around the approved pose. The chicken-wing fixture misses by several times it.
- `referenceProblems` lists any approved pose that falls outside the reference, judged on the requested limb directions only. It reports `exhausted` on forward placement; the solved-skeleton check below does not, because the poser tips that torso less than the directions suggest. Neither result is tuned away.
- It changes no pose, gates no release and is not wired into any move. Tests: `tests/guardValidator.test.ts`; fixtures in `tests/support/guardFixtures.ts`. Rendered proof is still needed before any default pose changes.

### On the solved skeleton (advisory)
`pnpm guard:check [--out report.json]` poses the real Kojiro, Tane and Lazaro models with the game's poser and measures the **solved** joints (`src/systems/guardSkeleton.ts`), so pose data, clavicle solving and body shape all count. The torso frame comes from the actual pelvis, neck and shoulder joints, and each model is judged against its own solved idle. A missing, non-finite or degenerate joint set is `unknown`, never a pass. Use `node tools/poses/guard-render.mjs report.json out.png` for a picture of the control and the worst failures (needs Chrome; keep the image out of git). Receipt and reading: [guard-skeleton-1022](evidence/guard-skeleton-1022/README.md).
