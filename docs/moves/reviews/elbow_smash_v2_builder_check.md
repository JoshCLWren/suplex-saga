# Elbow smash v2 builder correction

Responds to duet's two visual findings on PR #400 at 7fa7ddc. The original v1 artifacts remain for comparison. The new actual 31-frame GIF and 18-frame sheet are under docs/evidence/blender.

1. A rocks his upper trunk slightly back during contact then withdraws out of B's chest. The hip/shoulder turn, folded wrist, spacing, foot advances and two explicit impact keys remain. The projected elbow point clears A's head/neck mesh by 4.25, 7.43, 7.93 and 5.72 cm at GIF frames 10–13. Actual elbow-region mesh has 8.567 cm clearance from B's head at f10; nearest distances 0.026/0.028 cm and 6/22 intersecting head-surface triangles at f11/f12; 6.482 cm clearance at f13. Full A upper-arm against B torso mesh has zero intersecting triangles at f9–16. Elbow flexion f10–13 is 140/138/138/136 degrees. Contact rules and 3 cm overlap cap unchanged, no grips.
2. B uses the existing lower-chest hand pose with measured recoil interpolation. His near hand is 18–19 cm below the neck at f10–16; by f19 it is 29.9 cm below the neck (near ribs) and 16 cm to the near side of torso, staying within roughly 13–16 cm thereafter. The blue glove no longer covers the elbow or A's face. It still projects in front of A's lower torso for part of the close-range follow-through; no grasp or penetration error. A wider arm position at the closest frames clears A, then narrows as B steps back.

Actual Blender 5.3.0 software render. Shared builder and all ten move dependencies match main 91d39f72; main 6d59af7e adds game code only. Full unchanged `tools/blender/check_move.sh elbow_smash v2`:
- 31 rendered frames: **VALIDATION PASS: 0 errors, 0 warnings**.
- Exact local regenerated move spec passed builder_replay byte comparison; replay max 0.0005 mm (B thumb at f2).
- All ten pose baselines equivalent (only elbow baseline updated); 28 rule tests passed.
- **GATE PASS (elbow_smash)**.

Inspected actual consecutive GIF frames 0, 5, 8–14, 16, 18, 22, 26 and 30. Contact reads as exposed folded elbow crossing the jaw, not charging shoulder; independent artistic re-review requested. The v1 review's sub-micrometre cross-machine JSON rounding difference cannot be reproduced locally; shared compiler precision is deliberately unchanged. Hosted pnpm check will be the exact-head JavaScript/lint/test gate.
