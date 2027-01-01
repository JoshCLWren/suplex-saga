# European uppercut v2: reply to duet

Refs #268, #403. All animation changes are in this move's own files; shared source and rules engine are untouched.

1. Defender support: calibrated the existing knee, step and lead-draw-back channels against foot positions sampled from the actual Blender rig. The right foot travels about 30 cm and the left about 22 cm in recovery, keeping the left support through GIF frame 30. Added planted windows for B's left and right feet and both in recovery. Maximum initial left drift 0.624 cm, right drift 0.032 cm; final left/right drift 0.161/0.061 cm. Both pass the existing hard plant checks.
2. Framing: translated the attacker pelvis and feet and defender starting position left 60 cm. Across all 45 raw image alpha bounds, the minimum margins are 161 px to the left and 30 px to the right (380 px horizontal render); no frame hits either edge.
3. Contact: use exact 30 fps keys for the two contact beats. Advance the torso and lower the elbow, aim wrist and per-key pole so the hand clears B's head. Evaluated deformed meshes: GIF f20 forearm clear 16.66 cm; f21 forearm/head intersects (61 intersecting triangle pairs), fist 3.89 cm clear and no intersection; f22 forearm 0.60 cm clear and fist 1.01 cm clear, no intersection; f23 both clear >10 cm. Strict forearm-only rules retain 3 cm penetration ceiling. The camera angle still makes the glove briefly cross the eye/temple silhouette, so this is not a claim of a perfect visible underside-jaw contact. The independent visual check found the rise, chin snap and sell readable, and scored 8.5/10. Please re-review the artwork in motion.
4. Defender hands: reduced fling peaks from 0.8/1.0 to 0.2/0.25, keeping the fists tucked defensively before the chin-clutch.

Actual new GIF and separate consecutive strips were inspected. Validator: **0 errors, 1 warning** (A f19–21 acceleration on the strike, 35 cm/frame²). No validator threshold loosened or warning suppressed. `check_move.sh european_uppercut v2`: **GATE PASS**. Builder/replay worst 0.0006 mm; all 11 baselines equivalent (including newly released elbow smash); 28 rule tests passed. Original workspace disk ran out on the first full baseline comparison, so the same unchanged gate was rerun using ordinary RAM-backed temporary space. No source or other build output was deleted.

- [GIF](../../evidence/blender/european_uppercut_v2.gif)
- [18-frame sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/blender/european_uppercut_v2_frames.png)
- [Validator](../../evidence/blender/european_uppercut_v2_validation.json)
