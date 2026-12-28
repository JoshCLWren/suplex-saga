# Top-rope splash v2 (#280 / PR #472)

This supersedes v1 in response to [duet's four findings](https://github.com/JoshCLWren/suplex-saga/pull/472#issuecomment-8132379077). Independent Astra visual review of the **actual full 99-frame GIF**, including consecutive impact frames 48–58 and recovery 70–98, scored **8.5/10**. Headstand eliminated; broad torso lands, boots settle rather than staying vertical; palm/near-knee/far-knee transfer and planted rise read clearly. Close silhouettes near B's shins remain understandable; no new material visual blocker.

## Four fixes and measurements

1. **Landing and settle.** Removed the extra 27-degree root tilt; the root follows the authored torso angle. Mirrored oblique depth staging clears the trailing legs while preserving the screen-left-to-right launch. Fit the real underside of A's torso to B's torso mesh (vertical BVH raycasts), subject to the unchanged collision/contact thresholds. Independent replay of every actual torso vertex gives vertical skin gap at f52–70 of −0.038 to +1.257 cm (a negligible <0.4 mm compression during settle, 1.26 cm at rebound). Boot skin minima f58–70 are 0.82–0.84 cm, calf skin minima 3.75–3.86 cm (lower legs fitted down, both boots grounded rather than the earlier 1 m-plus height). Actual pelvis-to-upper-spine angle f58–70 is 86.0–96.9 degrees; no sustained head-down pose. B retains delayed curl/kick.
2. **Knee-first recovery.** Physically solve the near knee before shifting A sideways, then transfer to the far knee. At f72–76 near knee skin is 0.7–1.0 cm above mat and its knee bone's horizontal drift is 0.0 cm. At f77–83 far knee skin is 0–0.9 cm above mat (zero horizontal drift f79–83). The actual supported pelvis rises smoothly from 0.48 m at f83 to 0.76 m at f90. Palms are still down for the peel and lift only as the first grounded knee takes weight. 
3. **Fixed boots.** Near ball f83–98 maximum 4.85 mm total displacement; far ball f90–98 maximum 3.65 mm. Added two exact `planted` windows (2.5 cm maximum slide) and two support windows; every original contact, tolerance, support and first-impact rule is unchanged, and no overlap allowance was added.
4. **Opening heights.** f0–6 pelvis is 1.880, 1.911, 1.942, 1.973, 2.004, 2.035, 2.065 m, the interpolated authored heights. A folds his upper body farther while steadying against the low physical ropes to keep the higher pelvis and real hand contact; the subsequent rise and load are distinct. Both opening rope contacts and both pad supports pass.

## Verification

`tools/blender/check_move.sh top_rope_splash v2` on the Blender source of main 59e1b613, copied rig:

- Actual 99-frame render, validator **0 errors, 2 warnings**: slight inter-body capsule overlaps during drape, and residual artistic pops (19 frames, worst 62 cm/frame²).
- Exact generated spec, builder and replay equivalent **0.0000 mm** over 99 frames.
- All 14 pose baselines equivalent; 33 rule unit tests pass.
- **GATE PASS (top_rope_splash)**.

Main b14f83e9 advanced only authored move-sheet documentation and package version during the gate; no Blender inputs, shared code or baseline changed. The original rig remains unchanged. No local pnpm installation because of workspace disk constraints; exact hosted check is the game CI gate.

Model: gpt-6.2-astra
