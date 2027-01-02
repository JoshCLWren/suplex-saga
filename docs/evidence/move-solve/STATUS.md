# move:solve: status on branch claude/move-solve-wip (Jan 1 2027, night)

WIP, not reviewed, not in a PR. Written by Sonnet 5.5. Nothing here is a gate; the gate is still `pnpm move:gate`.

## What is on this branch
- `tools/moves/solve*.ts`: the solver (`pnpm move:solve <move>`), cost from the gate's own readings, stage 1 (floor, resting,
  plant drift by root height and limb targets) and stage 2 (penetration separation along the crossing direction).
- `tools/moves/fastSkin.ts`, `fastPenetration.ts`: typed-array skinning and penetration (also offered as its own PR).
- `tools/native/pen` (Rust, no dependencies) and `tools/moves/nativePenetration.ts`: a native penetration process the
  solver uses to screen candidates (`pnpm move:native` builds it). The gate never uses it.
- `tests/moveSolve.test.ts`.

## Unproven, and known problems
1. **Neither target move is fixed.** anchor_armbar is still blocked after a full solve (penetration 80 to 64 failing, floor
   6 to 6 failing in Kojiro on Tane). northern_lights was never run. No proof exists.
2. **Stage 2 is too slow.** One full anchor_armbar solve took about an hour on 2 cores (about 55 accepted edits, many of
   them a few millimetres). Do not run it as is.
3. **Native vs TypeScript disagreement.** On 14 anchor_armbar poses the top depths matched, but at `first_pull` one region
   pair differed by 4.7 mm (0.00466 m) between the Rust and TypeScript readings, and crossing counts differ by a few
   (different triangle pairing at exact contact). Unexplained. Native numbers are screening only; never cite them.
4. **Stage 1 hinge problem.** Lifting a sunk lying man by his hips raises hinge failures (35 to 38-40 in the hit outcome),
   which the solver treats as a hard limit, so the move is rejected. Carrying his own limb targets up with him did not help:
   the attacker's contacts stay where they were.
5. The earlier "after: 0 failing" output was a bug (output file name did not match the move id, so every check read
   unknown). Fixed in `solve.ts` (the new id is the output file's name) but not re-proven.
6. Crossing-direction conversion: the hips axes are not unit length (about 0.95); `toAuthoring` divides by the squared column length.
   Uncalibrated for moves whose hips are not `from: start`.
7. three-mesh-bvh 0.10 indirect `refit` returned wrong pairs after large moves; the fast reading rebuilds the tree each
   sample.
8. Tests on this branch were last run before the final edit to `stageOne` (type fix only); `pnpm check` was not run.

## Next session (Josh's plan)
Stage 1 only. Lift the attacker and the defender together, with their contact points (treat the pair as one cluster), so
contacts stay within tolerance. Prove it on northern_lights first, then anchor_armbar. If stage 1 on one move takes more
than about 10 minutes, stop and report; do not optimize. No stage 2 until stage 1 clears a real move.
